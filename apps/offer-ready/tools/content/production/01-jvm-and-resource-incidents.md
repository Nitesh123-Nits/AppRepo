title: JVM and Resource Incidents
blurb: CPU, memory, leaks, GC, crashes, pool exhaustion and deadlocks, each worked through the same 10-step template.
group: Scenarios

<!-- roadmap:start -->
### Production roadmap
Work down the core path in order. Finish the **must know** topics on the left of each step before moving on; the **go deeper** topics on the right are what separates a good answer from a senior one. Tap the roadmap to enlarge it.

![Production roadmap: core path down the middle, must-know topics on the left, go-deeper topics on the right](illus:roadmap-production)

1. **Toolkit first** · [[observability-and-debugging|Observability and Debugging Toolkit]]: Metrics, logs, traces, Thread & heap dumps, Linux commands. *Go deeper:* JFR & GC logs, Docker & K8s debug.
2. **The 10-step template** · [[jvm-and-resource-incidents|JVM and Resource Incidents]]: Symptoms → dashboards, Narrow down, Evidence → fix. *Go deeper:* Prevention, Telling the story.
3. **JVM & resources** · [[jvm-and-resource-incidents|JVM and Resource Incidents]]: High CPU, Memory leaks, GC pauses, Pool exhaustion. *Go deeper:* Deadlocks, Crashes.
4. **Data & latency** · [[distributed-system-incidents|Distributed System and Platform Incidents]]: Slow queries, Latency spikes, Timeouts. *Go deeper:* Network latency, Cache inconsistency.
5. **Messaging** · [[distributed-system-incidents|Distributed System and Platform Incidents]]: Kafka consumer lag, Duplicates, Processing failures. *Go deeper:* Redis outage.
6. **Platform** · [[distributed-system-incidents|Distributed System and Platform Incidents]]: Pod restarts, OOMKilled, Bad deploys. *Go deeper:* Disk exhaustion, Traffic spikes.
<!-- roadmap:end -->

Every scenario follows the same template: problem → symptoms → dashboards → logs → commands → narrowing down → evidence → fix → prevention → what to say in the interview. For a deeper, symptom-first guided version of these investigations, see the Production Mastery app.

![Every incident in this module follows this cycle](illus:incident-cycle)

## High CPU usage
id: prod-high-cpu
level: Medium
time: 15
type: scenario
tags: high cpu, profiling, thread dump, gc, hot loop
related: heap-thread-dumps-jfr, prod-frequent-full-gc

### Quick
Confirm whether CPU is application threads or GC, then find the hot threads (`top -H` → thread dump `nid`) or profile (JFR/async-profiler). Typical causes: GC thrash, a hot loop or pathological regex, expensive serialization, a sudden traffic increase, or a bad deploy.

### Explanation
High CPU means the process is doing a lot of computation, or the **garbage collector** is working hard on its behalf. The first question is always **"which threads are using the CPU?"**, because the answer splits the problem into two very different paths:
- **GC threads** busy → it's really a **memory** problem (heap nearly full, high allocation rate, leak). Fix memory, CPU follows.
- **Application threads** busy → some code path is expensive: an infinite or very long loop, catastrophic **regex backtracking**, huge JSON serialisation, inefficient algorithms on growing data (O(n²) over a list that grew), excessive logging, tight retry loops, or simply more traffic.

**A worked example**: after a release, CPU on all pods jumps from 30% to 95%, and p99 latency triples. `top -H -p <pid>` shows a few native threads at 99% each. Converting their thread ids to hex and finding the matching `nid` in a thread dump shows `http-nio-8080-exec-*` threads inside `java.util.regex.Pattern$Loop.match` called from a new input validator. A user-supplied string with a long run of characters triggers exponential backtracking in a pattern like `(a+)+$`. The fix: rewrite the regex (possessive quantifiers/atomic groups, or simple string checks), add input length limits, and roll back the release immediately to restore service. Prevention: performance tests with adversarial inputs and CPU alerts per release.

**Mindset**: mitigate first (roll back, scale out, rate-limit the hot endpoint), then find the root cause with evidence (thread dumps, JFR CPU profiling, async-profiler flame graphs).

### What is the problem?
One or more instances run at 90–100% CPU, increasing latency and timeouts.

### Symptoms
- p95/p99 latency up, throughput flat or falling; CPU throttling in containers; health checks slow.

### Dashboards and metrics
- `process.cpu.usage`, `system.cpu.usage`, container CPU throttling (`container_cpu_cfs_throttled_seconds_total`), `jvm.gc.pause` and GC CPU, request rate per endpoint, deploy markers.

### Logs to check
- Deploy logs around the start time, GC logs, slow request logs, repeated exceptions (exception storms burn CPU on stack traces).

### Commands
```bash
top -H -p <pid>                         # per-thread CPU, note the hot TID
printf '%x\n' <tid>                     # convert to hex nid
jcmd <pid> Thread.print > td.txt        # find "nid=0x<hex>" in the dump
jcmd <pid> JFR.start duration=60s filename=/tmp/cpu.jfr settings=profile
jstat -gcutil <pid> 1000 10             # is GC eating the CPU?
```

### Narrowing down the root cause
- GC threads hot + high old gen → memory problem, not CPU code.
- Same application frames hot across dumps → code hotspot (regex backtracking, JSON of huge payloads, tight retry loop).
- CPU rose with traffic → capacity; rose after deploy → regression.

### Evidence that confirms it
- JFR/async-profiler flame graph showing the dominant method; correlation with deploy or traffic graph.

### Fix
- Roll back a regressing deploy; fix the hot code path; add caching for repeated expensive work; scale out if it's genuine load; raise CPU limits if throttled.

### Prevention
- Load tests with profiling in CI, CPU and throttling alerts, performance budgets on critical endpoints.

### What to say in the interview
"I separate GC CPU from application CPU first, then use thread-level CPU plus thread dumps or a profiler to find the exact frames, correlate with deploys and traffic, mitigate (rollback/scale), then fix and add a regression test."

### Key points
- GC vs application CPU
- top -H + nid mapping or profiler
- Deploy/traffic correlation
- Mitigate then fix

## High memory usage
id: prod-high-memory
level: Medium
time: 12
type: scenario
tags: memory, heap, native memory, container memory
related: jvm-memory-areas, prod-memory-leak, prod-k8s-oomkilled

### Quick
Distinguish heap from non-heap (metaspace, threads, direct buffers, code cache) and from the container's view (RSS). High heap usage alone isn't a problem if post-GC usage is stable; a rising post-GC floor or RSS approaching the container limit is.

### Explanation
"High memory" can mean very different things, so first **locate which memory** is high:
- **JVM heap** (visible in heap metrics): high *after* GC means objects are being retained (big caches, large in-flight requests, a leak); high only *before* GC is normal (the GC cleans it periodically).
- **Non-heap / native**: metaspace (many classes), thread stacks (thousands of threads), direct buffers (Netty, NIO), code cache, native libraries, glibc arena fragmentation. These show up as **process RSS / container memory** growing while heap looks fine.
- **Container view**: Kubernetes compares total process memory to the pod limit; exceeding it means **OOMKilled**, even if the heap is healthy.

**A worked example**: pods are OOMKilled every few hours though heap usage stays at 60% of `-Xmx`. The container limit is 2 GiB and `-Xmx` was set to 1.8 GiB, leaving only 200 MB for metaspace, ~200 threads × 1 MB stacks, Netty direct buffers and the code cache. Native Memory Tracking (`-XX:NativeMemoryTracking=summary`, `jcmd <pid> VM.native_memory summary`) shows threads and direct memory using 500 MB. Fix: use `-XX:MaxRAMPercentage=70` instead of a fixed `-Xmx`, cap direct memory, reduce thread pool sizes, and raise the limit slightly. Prevention: size containers for total JVM memory, not just heap.

**Mindset**: separate heap from native, look at trends (growing vs stable but too high), and compare memory with traffic before concluding there's a leak.

### What is the problem?
Memory usage is high or growing, risking OutOfMemoryError or OOMKilled.

### Symptoms
- More frequent/longer GCs, latency spikes, OOM errors, pod restarts with exit code 137.

### Dashboards and metrics
- `jvm.memory.used` by area (heap/nonheap), post-GC heap (`jvm.gc.live.data.size`), container `memory.working_set`, thread count, direct buffer pools.

### Logs to check
- GC logs, OOM errors, Kubernetes events (`OOMKilled`).

### Commands
```bash
jcmd <pid> GC.heap_info
jcmd <pid> VM.native_memory summary      # needs -XX:NativeMemoryTracking=summary
jcmd <pid> GC.class_histogram | head -30
kubectl top pod <pod> ; kubectl describe pod <pod>
```

### Narrowing down the root cause
- Heap floor rising → leak or growing cache ([[prod-memory-leak]]).
- Heap fine, RSS growing → native: threads, direct buffers (Netty), metaspace, glibc arenas.
- Sized wrong → `-Xmx` too close to container limit.

### Evidence that confirms it
- Class histogram growth between two snapshots; NMT diff; heap dump dominator.

### Fix
- Bound caches, fix leaks, size heap with `MaxRAMPercentage`, limit threads, release buffers; raise limits only with justification.

### Prevention
- Alerts on post-GC heap and RSS vs limit, soak tests, NMT in staging.

### What to say in the interview
"I check whether it's heap or native and whether the post-GC baseline grows; then I use histograms, NMT and heap dumps to find the owner before resizing anything."

### Key points
- Heap vs non-heap vs RSS
- Post-GC floor matters
- NMT for native memory

## Memory leak
id: prod-memory-leak
level: Hard
time: 15
type: scenario
tags: memory leak, heap dump, mat, dominator tree
related: memory-leaks-oom, prod-high-memory, jvm-slow-after-days

### Quick
A leak shows as a post-GC heap floor that climbs until GC runs constantly and the JVM dies with OOM. Capture heap dumps (two, hours apart, or on OOM), compare in Eclipse MAT, follow the dominator tree to the retaining GC root, and fix the code that keeps references.

### Explanation
A memory leak in Java is when objects that are no longer needed **stay reachable**, so the GC can't free them. The signature is unmistakable on a dashboard: **heap used after each GC keeps rising** over hours or days (a rising floor in a sawtooth graph), GC runs more often and takes longer, and eventually the app slows down and dies with `OutOfMemoryError` or gets OOMKilled.

**Typical culprits**: a static `Map` used as a cache with no eviction; listeners or callbacks registered and never removed; `ThreadLocal`s not cleared in thread pools; sessions never expiring; metrics with unbounded label values (user ids as tags); caching query results keyed by unbounded input; unclosed resources.

**A worked example**: an order service's heap-after-GC climbs ~150 MB per day; pods restart every 4 days. Two heap dumps taken 6 hours apart are compared in Eclipse MAT: the `ConcurrentHashMap` inside `CurrencyRateCache` grew from 2 million to 3.5 million entries. The dominator tree and path to GC roots show the key includes the **request timestamp**, so every request creates a new entry and nothing is ever evicted. Fix: key by currency pair and use Caffeine with `maximumSize` and `expireAfterWrite`. Verify after deploy that heap-after-GC flattens. Prevention: alert on heap-after-GC slope, ban unbounded caches in code review.

**Mindset**: prove it's a leak (trend after GC, not just high usage), find **what grows** (heap dump diff) and **who holds it** (path to GC roots), fix the retention, and verify with the same metric.

### What is the problem?
Objects that are no longer needed stay reachable and accumulate.

### Symptoms
- Gradual latency degradation over hours/days, rising GC time, eventual `OutOfMemoryError: Java heap space`, restarts "fix" it temporarily.

### Dashboards and metrics
- Post-GC old-gen usage trend over days, GC pause time/frequency, allocation rate, restarts.

### Logs to check
- GC logs (Full GCs freeing little), OOM stack traces, application logs for growth-related messages (cache sizes).

### Commands
```bash
jcmd <pid> GC.heap_dump /dumps/h1.hprof      # then again later: h2.hprof
jmap -histo:live <pid> | head -40            # quick class counts (triggers full GC)
# JVM flags: -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps
```

### Narrowing down the root cause
- MAT → Leak Suspects → Dominator Tree → Path to GC Roots: typical culprits are static maps, unbounded caches, listeners never removed, `ThreadLocal` in pools, sessions, query result accumulation.

### Evidence that confirms it
- One retainer owns most of the heap and its size grows between dumps; code review confirms no eviction.

### Fix
- Bounded cache with eviction (Caffeine `maximumSize`, `expireAfterWrite`), remove listeners, `ThreadLocal.remove()` in `finally`, stream large results instead of collecting.

### Prevention
- Alerts on post-GC heap trend, soak tests, code review rules for static collections, heap dump on OOM always enabled.

### What to say in the interview
"I prove it's a leak with the post-GC trend, capture heap dumps, use the dominator tree and GC-root paths to find the retainer, fix the reference lifecycle, and add monitoring so it can't silently return."

### Key points
- Rising post-GC floor
- Two dumps and compare
- Dominator tree, path to GC roots
- Bound every cache

## Frequent Full GC
id: prod-frequent-full-gc
level: Hard
time: 12
type: scenario
tags: full gc, g1, humongous, promotion, gc tuning
related: gc-logs, g1-zgc-shenandoah, prod-memory-leak

### Quick
Frequent Full GCs mean the old generation fills faster than concurrent collection can clean it: a leak, a heap too small for the live set, premature promotion, humongous allocations, or explicit `System.gc()` calls. Read GC logs for the cause and how much each Full GC frees.

### Explanation
A **full GC** collects the entire heap and (for most collectors) pauses all application threads, sometimes for seconds. In G1, full GCs should be **rare**; frequent ones mean the collector can't keep up with normal concurrent/mixed collections.

**Why it happens**
- **Old generation nearly full** of live data: a leak, an oversized cache, or a heap simply too small for the working set.
- **Allocation rate too high**: objects are created faster than concurrent marking can finish, causing "to-space exhausted"/evacuation failures that fall back to a full GC.
- **Humongous allocations**: very large arrays/strings (≥ half a G1 region) fill the old generation directly.
- **Explicit `System.gc()`** calls (from code or libraries like RMI).
- **Metaspace** filling up triggers full GCs too.

**A worked example**: a reporting endpoint loads entire result sets (500K rows) into lists and builds large JSON strings. GC logs show `Pause Full (G1 Compaction Pause)` every few minutes taking 2–4 seconds, with humongous regions growing; latency for **all** endpoints spikes during each pause. Fix: stream the export (JDBC fetch size + streaming JSON writer), paginate, move reporting to an async job; temporarily raise the heap. Verify that full GCs disappear from logs and p99 latency recovers.

**Mindset**: read the GC logs to see *why* the full GC happened (allocation failure, humongous, explicit, metaspace), then reduce live data or allocation rate; tuning flags comes last.

### What is the problem?
Long stop-the-world pauses repeat, causing latency spikes and timeouts.

### Symptoms
- Periodic multi-second freezes, health check failures, p99 spikes aligned with GC events.

### Dashboards and metrics
- `jvm.gc.pause{cause}`, old-gen usage before/after GC, allocation and promotion rate, humongous allocation count.

### Logs to check
- `Pause Full (G1 Compaction Pause)`, `to-space exhausted`, `G1 Humongous Allocation`, `System.gc()` causes.

### Commands
```bash
jstat -gcutil <pid> 1000          # O (old) column near 100% after GCs?
grep -E "Pause Full|Humongous|to-space" gc.log | tail
jcmd <pid> VM.flags | tr ' ' '\n' | grep -i -E "heap|gc"
```

### Narrowing down the root cause
- Full GC frees little → live set too large (leak or undersized heap).
- Humongous allocations → huge arrays/buffers (large JSON, byte[] uploads).
- Promotion spikes → objects surviving young GC (big batches held in memory).

### Evidence that confirms it
- GC log causes + heap dump or allocation profile (JFR) showing the source.

### Fix
- Fix leaks; stream large payloads; raise heap with container headroom; tune `G1HeapRegionSize` for humongous objects; remove `System.gc()` (`-XX:+DisableExplicitGC`); consider ZGC for low-pause needs.

### Prevention
- GC pause SLO alerts, allocation profiling in load tests, guardrails on request payload sizes.

### What to say in the interview
"Full GC is a symptom; I read the cause and reclaim amount in GC logs, then tie it to allocation sources with JFR or heap dumps before touching GC flags."

### Key points
- Causes of Full GC
- Reclaim amount distinguishes leak vs sizing
- Fix allocation behaviour first

## Application crashing
id: prod-application-crashing
level: Medium
time: 12
type: scenario
tags: crash, exit code, hs_err, oom, startup failure
related: prod-k8s-oomkilled, prod-pod-restarts

### Quick
Identify how the process dies: Java exception exit (stack trace in logs), `OutOfMemoryError` with `ExitOnOutOfMemoryError`, kernel OOM kill (exit 137, no Java trace), JVM fatal error (`hs_err_pid*.log`, exit 134), or failed health checks causing restarts. The exit code and last log lines tell you which.

### Explanation
"The application keeps crashing" needs one key distinction: **how did the process die?** Each cause leaves different evidence:
- **`OutOfMemoryError`** inside the JVM → logs show the error; with `-XX:+HeapDumpOnOutOfMemoryError` you get a dump. (Often the JVM keeps running in a broken state; `-XX:+ExitOnOutOfMemoryError` makes it exit cleanly so the orchestrator restarts it.)
- **Container OOMKilled** → no Java error at all; Kubernetes shows `Reason: OOMKilled`, exit code 137. Total process memory exceeded the limit.
- **Liveness probe failure** → Kubernetes restarted a healthy-but-slow app (events show "Liveness probe failed"). Common when the probe has too short a timeout, checks dependencies, or the app is in a long GC pause.
- **JVM native crash** → an `hs_err_pid.log` file (segfault in native code, JNI, rare JVM bugs).
- **Application exits itself** → `System.exit`, startup failure (bad config, missing secret, failing migration) → CrashLoopBackOff with errors in the previous container's logs (`kubectl logs --previous`).
- **Killed by the node** → node pressure eviction, spot instance reclaimed, deployment.

**A worked example**: pods restart every ~20 minutes under peak load. `kubectl describe pod` shows "Liveness probe failed: timeout"; GC logs show 3-second pauses at the same times; the liveness endpoint couldn't respond during pauses, so Kubernetes killed pods, which pushed more load onto the remaining pods (a restart cascade). Fixes: increase probe timeout/failure threshold, move the dependency check out of liveness, fix the allocation-heavy code causing long pauses. Prevention: alert on restarts and their reasons.

**Mindset**: get the exit reason and the logs **from before** the crash before changing anything.

### What is the problem?
The service process terminates unexpectedly, causing restarts and dropped requests.

### Symptoms
- Pods in `CrashLoopBackOff` or restarts increasing, 502/503 at the load balancer, lost in-flight work.

### Dashboards and metrics
- Restart count, exit reasons, memory vs limit before death, error rate.

### Logs to check
- `kubectl logs --previous`, `hs_err_pid` files, Kubernetes events, startup logs (bean creation failures, missing config).

### Commands
```bash
kubectl get pod <pod> -o jsonpath='{.status.containerStatuses[0].lastState}'
kubectl logs <pod> --previous | tail -100
kubectl describe pod <pod> | sed -n '/Events/,$p'
dmesg -T | grep -i -E "killed process|oom"     # on the node
```

### Narrowing down the root cause
- Exit 137 + OOMKilled → memory limit. Exit 1 at startup → configuration/dependency failure. Exit 134 → JVM crash (native library, JNI). Liveness failure → app hung, not crashed.

### Evidence that confirms it
- Termination reason + previous container logs + memory graph.

### Fix
- Fix config/secrets, increase limits or reduce memory, patch native libs/JDK, correct probe settings.

### Prevention
- Startup validation (`@ConfigurationProperties` + `@Validated`), canary deploys, alerting on restarts, preserving crash artifacts on a volume.

### What to say in the interview
"I start from the termination reason and previous logs because they separate OOM kills, config errors, JVM crashes and probe-driven restarts, which need completely different fixes."

### Key points
- Exit codes and termination reasons
- Previous container logs
- Startup vs runtime crashes

## Thread pool exhaustion
id: prod-thread-pool-exhaustion
level: Hard
time: 15
type: scenario
tags: thread pool, tomcat threads, executor, saturation, slow dependency
related: thread-pool-executor, thread-dumps-analysis, timeouts

### Quick
All worker threads (Tomcat or an executor) are busy, so new requests queue or get rejected while CPU stays low. Thread dumps show most threads blocked on the same thing: usually a slow downstream call without a timeout, DB connection waits, or lock contention. Add timeouts and bulkheads, fix the slow dependency, and bound queues.

### Explanation
A thread pool (Tomcat's request threads, an executor for async work) has a fixed number of threads. If tasks **hold threads for a long time**, new work waits in the queue or is rejected; the service looks "hung" even though CPU is low.

**Usual causes**
- A **slow downstream** (database, HTTP API) without proper timeouts: every request waits, threads pile up in `socketRead`.
- **Lock contention**: threads BLOCKED on a shared monitor.
- **Connection pool exhaustion** upstream of the thread pool: threads wait in `getConnection`.
- **Blocking calls in the wrong pool**: blocking I/O inside the ForkJoin common pool or Netty event loop threads.
- **Traffic spike** beyond capacity, or retries amplifying traffic.
- **Thread leaks**: tasks that never complete (missing timeouts, infinite waits on futures).

**A worked example**: the checkout API's latency jumps to 30 s and returns 503s, while CPU is at 15%. A thread dump shows 200 of 200 Tomcat threads RUNNABLE in `SocketInputStream.read` inside `RestTemplate` calls to a fraud-check service that started responding slowly. The `RestTemplate` had no read timeout. Immediate mitigation: enable the circuit breaker's fallback (skip fraud check for low-value orders, queue for later review). Fix: set connect/read timeouts (300 ms/1 s), add a bulkhead limiting concurrent fraud calls to 30 so other endpoints keep working, and a circuit breaker. Prevention: alert on pool saturation (`tomcat.threads.busy` near max) and downstream latency.

**Mindset**: the pool is a symptom; find **what the busy threads are waiting on**, then add timeouts and isolation so one dependency can't consume every thread.

### What is the problem?
The service can't accept or process more work because its thread pool is saturated.

### Symptoms
- Latency jumps to the timeout value, requests time out at the gateway, CPU is low, `RejectedExecutionException` or connection refused at the LB.

### Dashboards and metrics
- `tomcat.threads.busy` vs max, `executor.active`, `executor.queued`, `executor.rejected`, downstream latency, Hikari pending.

### Logs to check
- Timeout exceptions, rejected executions, slow downstream warnings.

### Commands
```bash
for i in 1 2 3; do jcmd <pid> Thread.print > td$i.txt; sleep 5; done
grep -h -A 12 '"http-nio' td*.txt | grep -E "at (java.net|com.zaxxer|sun.nio)" | sort | uniq -c | sort -rn | head
```

### Narrowing down the root cause
- Threads in `SocketInputStream.read` / HTTP client → slow downstream without timeout.
- Threads in `HikariPool.getConnection` → DB pool exhaustion ([[prod-connection-pool-exhaustion]]).
- Threads `BLOCKED` on a monitor → lock contention.

### Evidence that confirms it
- Thread dump signature + downstream latency spike at the same time.

### Fix
- Immediate: shed load, scale out, open circuit breakers. Permanent: timeouts on every client, bulkheads per dependency, async/virtual threads for I/O-bound waits, bounded queues with rejection handling.

### Prevention
- Saturation alerts on busy threads and queue depth; chaos tests that slow dependencies.

### What to say in the interview
"Low CPU with high latency means threads are waiting, so I take thread dumps, find what they wait on, and fix it with timeouts, bulkheads and circuit breakers rather than just adding threads."

### Key points
- Low CPU + high latency = waiting
- Thread dump signatures
- Timeouts, bulkheads, breakers

## Connection pool exhaustion
id: prod-connection-pool-exhaustion
level: Hard
time: 15
type: scenario
tags: hikaricp, connection pool, database, transactions, leaks
related: hikaricp-connection-pooling, db-transactions-service, prod-database-slow-queries

### Quick
Requests wait for a database connection (`Connection is not available, request timed out after 30000ms`). Causes: slow queries, long transactions (often a remote call inside `@Transactional`), connection leaks, pool too small for concurrency, or the database itself saturated. Find what the threads *holding* connections are doing.

### Explanation
The application can only run as many concurrent database operations as its pool has connections (HikariCP, default 10). When all connections are **held** and more requests arrive, threads queue in `HikariPool.getConnection` until `connectionTimeout` (30 s by default) and then fail with `SQLTransientConnectionException`.

The key insight: **look at who is holding connections, not at who is waiting.** Waiters are victims; holders are the cause. Common holders:
- **Long transactions** that include slow non-DB work, typically an HTTP call or message publish inside `@Transactional`. The connection is idle in the database ("idle in transaction") but unavailable to others.
- **Slow queries** (missing index, lock waits).
- **Connection leaks**: manual JDBC without closing, streams over result sets not closed.
- **Nested `REQUIRES_NEW`** transactions needing a second connection per request.
- **Open Session in View** holding a connection for the whole web request.
- A pool sized far below the request concurrency, or the database itself saturated.

**A worked example**: during a sale, orders fail with "Connection is not available". Hikari metrics: active = 20/20, pending = 180, usage (hold time) p99 = 4 s. `pg_stat_activity` shows 18 sessions "idle in transaction" for several seconds. Traces reveal `placeOrder()` is `@Transactional` and calls the payment provider inside the transaction. Fix: split the flow: reserve and create the order in a short transaction, call payment outside it, then update status in a second short transaction (or use a saga/outbox). Hold time drops to 30 ms and pending to 0. Prevention: alert on pending connections, set `idle_in_transaction_session_timeout`, leak detection in staging.

### What is the problem?
The JDBC pool has no free connections, so requests block and fail.

### Symptoms
- `SQLTransientConnectionException`, latency spikes to the `connectionTimeout`, threads parked in `HikariPool.getConnection`.

### Dashboards and metrics
- `hikaricp.connections.active`, `.pending`, `.acquire` (time), `.usage` (hold time), DB CPU, active sessions, lock waits.

### Logs to check
- Hikari leak detection warnings (`leakDetectionThreshold`), slow query log, transaction timeouts.

### Commands
```sql
-- PostgreSQL: who holds connections and what are they doing?
SELECT pid, state, now() - xact_start AS tx_age, wait_event_type, left(query, 80)
FROM pg_stat_activity WHERE datname = 'orders' ORDER BY tx_age DESC NULLS LAST LIMIT 20;
```
```bash
jcmd <pid> Thread.print | grep -B2 -A15 "HikariPool.getConnection" | head -60
```

### Narrowing down the root cause
- `idle in transaction` sessions → transactions spanning remote calls.
- Long-running active queries → slow SQL ([[prod-database-slow-queries]]).
- Leak warnings with stack traces → unclosed connections (manual JDBC).

### Evidence that confirms it
- High `usage` (hold time) metric pointing to specific endpoints; matching `pg_stat_activity` rows.

### Fix
- Move remote calls out of transactions, fix slow queries/indexes, close resources, right-size the pool (fleet-wide math), add query timeouts.

### Prevention
- Alerts on pending connections and acquire time; `spring.jpa.open-in-view=false`; leak detection in non-prod.

### What to say in the interview
"Pool exhaustion is almost never fixed by a bigger pool; I look at connection hold time and what the holders are doing, usually slow queries or transactions wrapping network calls."

### Key points
- Holders, not waiters
- Hold time metrics + pg_stat_activity
- Short transactions, query timeouts

## Deadlocks
id: prod-deadlocks
level: Hard
time: 12
type: scenario
tags: deadlock, database deadlock, jvm deadlock, lock ordering
related: java-deadlock, sql-locks-deadlocks

### Quick
Two kinds: **JVM deadlocks** (threads waiting on each other's monitors/locks forever: thread dump shows "Found one Java-level deadlock") and **database deadlocks** (the DB detects a cycle and aborts one transaction with an error). Fix by consistent lock ordering, smaller lock scopes, proper indexes, and retrying DB deadlock victims.

### Explanation
There are two kinds of deadlock in production, and they look different:

**Database deadlocks**: two transactions lock rows in opposite orders. The database **detects** the cycle and aborts one of them with an error (PostgreSQL `deadlock detected`, MySQL `Deadlock found when trying to get lock`). Symptoms: sporadic 500s/retries under concurrency, deadlock entries in DB logs.
**Java (JVM) deadlocks**: threads waiting on each other's monitors/locks **forever**; nothing detects or breaks it automatically. Symptoms: some requests hang indefinitely, threads stuck, pool slowly exhausting. A thread dump prints "Found one Java-level deadlock".

**A worked example (database)**: a wallet service gets ~50 deadlock errors per hour at peak. PostgreSQL logs show two transactions: one updates wallet A then B, the other B then A, for transfers in opposite directions. Fix: lock both rows in a consistent order (`SELECT … FROM wallets WHERE id IN (:a, :b) ORDER BY id FOR UPDATE`) at the start of the transaction; add a limited retry on deadlock errors as a safety net. Deadlocks drop to zero.

**A worked example (JVM)**: a cache refresh thread holds the cache lock and calls a listener that needs the metrics lock, while a request thread holds the metrics lock and reads the cache. Thread dump shows the cycle. Fix: don't call external code (listeners) while holding a lock; use `ConcurrentHashMap.compute` instead of manual locking.

**Mindset**: get the evidence (DB deadlock report or thread dump) that names the exact locks and code paths, then fix ordering or shrink lock scope; retries handle residual database deadlocks.

### What is the problem?
Concurrent operations block each other permanently (JVM) or fail intermittently (DB).

### Symptoms
- JVM: some requests hang forever, threads stuck, no CPU. DB: sporadic `deadlock detected` / `Deadlock found when trying to get lock` errors under load.

### Dashboards and metrics
- Stuck request counts, thread states; DB deadlock counters (`pg_stat_database.deadlocks`), lock wait time.

### Logs to check
- DB logs with both conflicting statements, application error logs with SQL states `40P01` (Postgres) / `1213` (MySQL).

### Commands
```bash
jcmd <pid> Thread.print | grep -A 30 "Found one Java-level deadlock"
```
```sql
SHOW ENGINE INNODB STATUS;            -- MySQL: LATEST DETECTED DEADLOCK
SELECT * FROM pg_locks WHERE NOT granted;   -- PostgreSQL waiting locks
```

### Narrowing down the root cause
- Identify the two code paths and the order in which they lock resources (rows, monitors).
- DB: missing index causing range locks; updates in different orders (A then B vs B then A).

### Evidence that confirms it
- Deadlock report naming the statements/locks; reproduced with concurrent test.

### Fix
- Global lock ordering (by ID), shorter transactions, indexes on filtered columns, `SELECT … FOR UPDATE` in a consistent order, retry on deadlock errors with backoff.

### Prevention
- Concurrency tests, lock-order conventions, monitoring deadlock counts.

### What to say in the interview
"I distinguish JVM deadlocks from DB deadlocks, get the exact lock graph from the thread dump or DB report, and fix it with consistent ordering and smaller critical sections, plus retries for DB victims."

### Key points
- JVM vs DB deadlocks
- Lock graph evidence
- Ordering, scope, retries
