title: Distributed System and Platform Incidents
blurb: Slow queries, latency spikes, 5xx, Kafka, downstream failures, network and timeouts, caches, Redis, deployments, Kubernetes, disks, traffic spikes and tracing gaps.
group: Scenarios

## Database slow queries
id: prod-database-slow-queries
level: Hard
time: 12
type: scenario
tags: slow query, explain analyze, index, pg_stat_statements
related: sql-query-optimization, sql-execution-plans, prod-connection-pool-exhaustion

### Quick
Find the top queries by total time (`pg_stat_statements` / slow query log), read their plans with `EXPLAIN (ANALYZE, BUFFERS)`, and fix the access pattern: missing/wrong index, N+1 from the ORM, stale statistics, lock waits, or data growth. Mitigate quickly with an index (concurrently) or by disabling the expensive feature.

### What is the problem?
Database queries take much longer than normal, raising API latency and exhausting connection pools.

### Symptoms
- Endpoint latency up, DB CPU or I/O high, connection pool pending, lock waits.

### Dashboards and metrics
- DB CPU, IOPS, read/write latency, active sessions, top queries by time, buffer cache hit ratio, replication lag.

### Logs to check
- Slow query log (`log_min_duration_statement`), application SQL timing, ORM query counts per request.

### Commands
```sql
SELECT query, calls, total_exec_time, mean_exec_time
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;
EXPLAIN (ANALYZE, BUFFERS) <the slow query>;
CREATE INDEX CONCURRENTLY idx_orders_customer_created ON orders (customer_id, created_at DESC);
ANALYZE orders;
```

### Narrowing down the root cause
- Seq Scan on a large table with a selective filter → missing index.
- Estimated vs actual rows far apart → stale statistics.
- Many identical fast queries → N+1.
- Waiting on locks → contention, not plan.

### Evidence that confirms it
- Plan shows the expensive node; latency drops after the fix in the same metric.

### Fix
- Add/adjust indexes, rewrite queries, fix N+1 with fetch joins/batching, update statistics, add pagination, cache hot reads, kill runaway queries.

### Prevention
- Query count assertions in tests, plan review for new queries, slow query alerts, capacity reviews as data grows.

### What to say in the interview
"I rank queries by total time, read the actual plan, and fix the access pattern, using `CREATE INDEX CONCURRENTLY` as a safe mitigation and statistics checks for sudden plan changes."

### Key points
- Rank by total time
- EXPLAIN ANALYZE evidence
- Index concurrently, fix N+1, stats

## API latency spikes
id: prod-api-latency-spikes
level: Hard
time: 12
type: scenario
tags: latency, p99, tracing, gc pauses, dependencies
related: distributed-tracing, prod-frequent-full-gc, prod-downstream-service-failure

### Quick
Break latency down by endpoint, instance and dependency using traces: is it everywhere or one pod (GC, noisy neighbour), one endpoint (query), or one dependency (downstream, DB, cache misses)? Correlate with deploys, traffic, GC pauses and infrastructure events.

### What is the problem?
p95/p99 latency periodically jumps well above the SLO.

### Symptoms
- SLO burn alerts, client timeouts, retries amplifying load.

### Dashboards and metrics
- Latency histograms per endpoint and pod, dependency client latencies, GC pauses, CPU throttling, cache hit ratio, traffic.

### Logs to check
- Slow request logs with trace IDs; exemplars linking metrics to traces.

### Commands
```bash
# PromQL: which pod/endpoint is slow?
# histogram_quantile(0.99, sum by (le, uri, pod) (rate(http_server_requests_seconds_bucket[5m])))
kubectl top pods -n orders
```

### Narrowing down the root cause
- One pod → GC/throttling/noisy node. All pods, one endpoint → that code path or its query. All endpoints → shared dependency or infrastructure.
- Trace spans show where time goes (waiting for pool vs executing).

### Evidence that confirms it
- Slow traces consistently dominated by one span; matching metric for that component.

### Fix
- Fix the dominating component; add timeouts, caching or hedged requests for tail latency; remove CPU limits causing throttling.

### Prevention
- Per-endpoint SLOs, exemplars, load tests at peak, dependency latency budgets.

### What to say in the interview
"I slice latency by endpoint, pod and dependency, then use traces to see which span dominates, which turns a vague 'it's slow' into one component to fix."

### Key points
- Slice by endpoint/pod/dependency
- Traces show the dominating span
- Tail latency techniques

## Intermittent 5xx errors
id: prod-intermittent-5xx
level: Medium
time: 12
type: scenario
tags: 5xx, 502, 503, 504, load balancer, keep alive
related: prod-timeout-issues, k8s-probes

### Quick
Classify by status and source: 500 (application exception), 502 (proxy got a bad/closed upstream connection: often keep-alive timeout mismatch or pods dying), 503 (no healthy upstream / overload / readiness), 504 (upstream timeout). Check whether errors cluster on deploys, specific pods or specific dependencies.

### What is the problem?
A small percentage of requests fail with 5xx without an obvious pattern.

### Symptoms
- Error-rate blips, user-reported random failures, retries hiding some failures.

### Dashboards and metrics
- 5xx by code, route, pod and source (LB vs app), deploy markers, pod restarts.

### Logs to check
- LB/ingress access logs (upstream status, upstream response time), app error logs with trace IDs.

### Commands
```bash
kubectl logs -n ingress-nginx deploy/ingress-nginx-controller | grep ' 502 ' | tail
kubectl get events -n orders --sort-by=.lastTimestamp | tail -20
```

### Narrowing down the root cause
- 502 during deploys → missing graceful shutdown/preStop; 502 randomly → upstream keep-alive timeout shorter than the proxy's.
- 503 → readiness flapping or no capacity; 504 → slow dependency.
- 500 → exception stack traces grouped by type.

### Evidence that confirms it
- LB logs showing upstream reset; error timestamps aligning with pod terminations.

### Fix
- Graceful shutdown + preStop sleep, align idle timeouts (app keep-alive > LB idle timeout), fix exceptions, tune readiness.

### Prevention
- Error budgets, deploy-time error monitoring, chaos tests for pod termination.

### What to say in the interview
"I split 5xx by code and by whether the LB or the app generated it, because 502/503/504 usually point to infrastructure behaviour while 500 points to code."

### Key points
- Status code meanings
- LB vs application source
- Deploy correlation

## Kafka consumer lag
id: prod-kafka-consumer-lag
level: Hard
time: 15
type: scenario
tags: kafka, consumer lag, rebalancing, partitions, throughput
related: kafka-fundamentals, kafka-delivery-semantics, prod-message-processing-failure

### Quick
Lag grows when consumers process slower than producers write. Check per-partition lag (all partitions vs one hot partition), consumer group state (rebalancing loops), processing time per record (slow DB/HTTP calls), and errors/retries. Scale consumers up to the partition count, batch work, fix slow dependencies, or add partitions.

### What is the problem?
Messages wait longer and longer before being processed; downstream data becomes stale.

### Symptoms
- Growing `records-lag-max`, delayed notifications/updates, eventually retention may delete unprocessed data.

### Dashboards and metrics
- Lag per partition, consumption vs production rate, processing time, rebalance count, consumer errors, `max.poll.interval.ms` violations.

### Logs to check
- Consumer logs for rebalances ("Member … sending LeaveGroup"), poll timeouts, retry/DLT activity.

### Commands
```bash
kafka-consumer-groups.sh --bootstrap-server $B --describe --group orders-consumer
kafka-consumer-groups.sh --bootstrap-server $B --describe --group orders-consumer --members --verbose
```

### Narrowing down the root cause
- One partition lagging → hot key or a poison message being retried.
- All partitions, frequent rebalances → processing exceeds `max.poll.interval.ms` (large batches + slow calls).
- All partitions, steady → under-provisioned consumers or slow downstream.

### Evidence that confirms it
- Per-partition lag shape + processing time metrics + rebalance logs.

### Fix
- Reduce `max.poll.records` or speed up processing; scale consumers (≤ partitions); parallelise per partition with ordered key handling; send poison messages to DLT; add partitions for future scale.

### Prevention
- Lag and lag-growth alerts, autoscaling on lag (KEDA), load tests for peak throughput.

### What to say in the interview
"I read lag per partition first: one hot partition and uniform lag have different fixes. Then I check rebalances and per-record processing time before scaling consumers up to the partition count."

### Key points
- Per-partition lag shape
- Rebalance loops
- Processing time and poison messages
- Scale within partition limits

## Message duplication
id: prod-message-duplication
level: Medium
time: 12
type: scenario
tags: duplicates, at least once, idempotent consumer, rebalance
related: kafka-delivery-semantics, idempotency, outbox-pattern

### Quick
Duplicates are expected with at-least-once delivery: producer retries, consumer crashes or rebalances before committing offsets, and redeliveries in queues. The fix is idempotent processing (dedupe by event ID or naturally idempotent writes), not trying to remove duplicates at the broker.

### What is the problem?
The same event is processed more than once: double emails, double charges, inflated counts.

### Symptoms
- Duplicate rows or side effects, often clustered around deploys, rebalances or broker incidents.

### Dashboards and metrics
- Rebalance count, consumer restarts, producer retries, DLT replays.

### Logs to check
- Processing logs with event IDs (same ID twice), rebalance events, commit failures (`CommitFailedException`).

### Commands
```sql
SELECT event_id, count(*) FROM processed_payments GROUP BY event_id HAVING count(*) > 1;
```

### Narrowing down the root cause
- Duplicates near rebalances → offsets not committed after processing.
- Duplicates with different event IDs → producer-side retries without idempotent producer, or the dual-write problem.

### Evidence that confirms it
- Same event ID processed twice with timestamps around a rebalance or restart.

### Fix
- Idempotent consumer table (unique event ID, same transaction as the effect), conditional updates, idempotent producer, outbox for publishing.

### Prevention
- Contract that every event has a unique ID; duplicate-delivery tests.

### What to say in the interview
"I assume at-least-once and make consumers idempotent with a unique event ID stored in the same transaction as the side effect; exactly-once effects come from that, not from the broker alone."

### Key points
- Sources of duplicates
- Idempotent consumers
- Unique event IDs

## Message processing failure
id: prod-message-processing-failure
level: Medium
time: 12
type: scenario
tags: poison message, dlq, retries, deserialization, schema
related: kafka-delivery-semantics, prod-kafka-consumer-lag

### Quick
A message that always fails (bad schema, missing data, bug) blocks its partition if retried forever. Classify errors: transient (retry with backoff), permanent (send to a DLQ/DLT immediately with error context), deserialization errors (handle with an error-handling deserializer). Fix the cause, then replay from the DLQ safely.

### What is the problem?
Consumers repeatedly fail on certain messages, stalling processing or dropping data.

### Symptoms
- Lag on one partition, error log spam, DLQ growth, missing downstream updates.

### Dashboards and metrics
- Consumer error rate by exception, DLQ depth/age, retry counts, partition lag.

### Logs to check
- Exception stack traces with topic/partition/offset, deserialization errors, schema registry compatibility errors.

### Commands
```bash
kafka-console-consumer.sh --bootstrap-server $B --topic orders.DLT --from-beginning --max-messages 5 --property print.headers=true
```

### Narrowing down the root cause
- Deserialization/schema errors → producer deployed an incompatible schema.
- NPE/validation errors → bad data or missing reference data.
- Timeouts → transient dependency issues (should be retried, not DLT'd).

### Evidence that confirms it
- DLT headers with exception and original offset; reproducing with the payload locally.

### Fix
- Correct the bug or data; enforce schema compatibility; replay DLT messages with an idempotent consumer; quarantine truly invalid ones with an owner.

### Prevention
- Schema registry compatibility checks in CI, contract tests, DLQ alerts with ownership, runbooks for replay.

### What to say in the interview
"I separate transient from permanent failures so retries don't block partitions, route poison messages to a DLT with full context, and replay after fixing because consumers are idempotent."

### Key points
- Transient vs permanent errors
- DLT with context
- Schema compatibility
- Safe replay

## Downstream service failure
id: prod-downstream-service-failure
level: Medium
time: 12
type: scenario
tags: downstream failure, circuit breaker, fallback, cascading failure
related: circuit-breaker, bulkhead, timeouts

### Quick
When a dependency fails or slows, protect yourself: timeouts, circuit breakers that fail fast, bulkheads to keep other endpoints healthy, and fallbacks (cached/degraded responses or queued work). Without them, one dependency's outage cascades into yours via thread and connection exhaustion and retry storms.

### What is the problem?
A service you depend on returns errors or responds very slowly.

### Symptoms
- Your error rate and latency rise on endpoints that call it; thread pools saturate; retries multiply its load.

### Dashboards and metrics
- Client-side latency/error per dependency, circuit breaker state, retry counts, thread/connection pools.

### Logs to check
- Timeout and connection exceptions per dependency host; breaker state transitions.

### Commands
```bash
curl -s localhost:8081/actuator/circuitbreakers | jq .
curl -s localhost:8081/actuator/metrics/http.client.requests?tag=uri:/v1/rates | jq .
```

### Narrowing down the root cause
- Confirm it's the dependency (their dashboards/status page, other callers affected) vs your network path or your request pattern (did you start calling more?).

### Evidence that confirms it
- Dependency latency spike preceding your symptoms; their incident confirmation.

### Fix
- Open breakers/serve fallbacks, reduce retries, shed non-critical calls, coordinate with the owning team; afterwards add missing timeouts/breakers/bulkheads.

### Prevention
- Resilience defaults in a shared client library, dependency SLOs, chaos experiments.

### What to say in the interview
"I contain the blast radius first with timeouts, breakers and bulkheads so our service degrades gracefully, then work with the owning team; and I make sure retries don't turn their slowdown into an outage."

### Key points
- Cascading failure mechanics
- Breakers, bulkheads, fallbacks
- Retry discipline

## Network latency
id: prod-network-latency
level: Medium
time: 10
type: scenario
tags: network latency, dns, tls, cross-az, packet loss
related: prod-timeout-issues, prod-api-latency-spikes

### Quick
Decompose a request's time: DNS lookup, TCP connect, TLS handshake, time to first byte, transfer. Network problems show up as elevated connect/TLS times, retransmissions, or cross-AZ/region hops; app problems as slow TTFB. Reuse connections (keep-alive, pooling), cache DNS sensibly and keep chatty traffic within a zone.

### What is the problem?
Calls between services or to clients are slow due to the network path.

### Symptoms
- Higher latency without CPU/DB changes, timeouts on connect, variance between AZs or regions.

### Dashboards and metrics
- Client connect/TLS timings, TCP retransmits, cross-AZ traffic, DNS lookup latency, service mesh metrics.

### Logs to check
- Connect timeouts vs read timeouts, DNS resolution errors (`UnknownHostException`).

### Commands
```bash
curl -w 'dns=%{time_namelookup} connect=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\n' -o /dev/null -s https://payments.internal/health
dig payments.internal ; mtr -rwzc 50 payments.internal
ss -ti | grep -E "retrans|rtt" | head
```

### Narrowing down the root cause
- Connect slow → network path, SYN backlog, security groups/NAT limits. TLS slow → no connection reuse. TTFB slow → server-side.

### Evidence that confirms it
- Timing breakdown + retransmission stats + improvement when testing in the same AZ.

### Fix
- Connection pooling/keep-alive, HTTP/2, zone-aware routing, fix DNS caching (JVM `networkaddress.cache.ttl`), escalate to network/cloud provider for packet loss.

### Prevention
- Synthetic probes, client timing metrics, topology-aware routing.

### What to say in the interview
"I break the latency into DNS, connect, TLS and server time; that tells me whether it's the network, connection management or the server, and each has a different fix."

### Key points
- Timing breakdown
- Connection reuse
- Zone-aware topology

## Timeout issues
id: prod-timeout-issues
level: Medium
time: 10
type: scenario
tags: timeouts, retries, deadlines, gateway timeout
related: timeouts, retry-backoff, prod-intermittent-5xx

### Quick
Map every timeout along the request path (client, CDN, gateway/LB, service HTTP client, DB query, connection pool acquire) and check they nest correctly (outer > inner). Look at what is actually slow, whether retries multiply attempts, and whether operations are idempotent before retrying.

### What is the problem?
Requests fail with timeouts (504s, `SocketTimeoutException`, query timeouts).

### Symptoms
- Errors at a fixed duration (exactly 30 s, 60 s), duplicate side effects from retried timeouts.

### Dashboards and metrics
- Latency histograms with a spike at the timeout value, retry counts, dependency latency.

### Logs to check
- Which layer timed out first (gateway vs service vs DB); request IDs across layers.

### Commands
```bash
grep -E "SocketTimeoutException|ReadTimeout|statement timeout|504" app.log | awk '{print $1,$2,$NF}' | tail
```

### Narrowing down the root cause
- Inner timeout longer than outer → outer gives up while inner keeps working (wasted work, duplicates).
- Consistent timeouts on one dependency → slow dependency; sporadic → pool waits or GC.

### Evidence that confirms it
- Layer-by-layer timing in traces showing where the deadline was exhausted.

### Fix
- Align timeout budgets, propagate deadlines, reduce retries to one layer, make retried operations idempotent, fix the slow component.

### Prevention
- Documented timeout budgets per endpoint, configuration review, tests with injected latency.

### What to say in the interview
"Timeouts must nest from outside in and match latency budgets; otherwise you get wasted work and duplicate effects. I trace which layer fired and fix the budget and the slow component."

### Key points
- Timeout map and nesting
- Retry amplification
- Idempotency before retry

## Cache inconsistency
id: prod-cache-inconsistency
level: Medium
time: 12
type: scenario
tags: cache inconsistency, stale data, invalidation, race condition
related: cache-invalidation, caching-strategies

### Quick
Users see stale data because cache entries weren't invalidated, were repopulated with old data (read/write race), were deleted before the DB transaction committed, or local per-pod caches diverge. Find which key holds stale data, compare TTL and write paths, and fix invalidation ordering (delete after commit) with TTL as a safety net.

### What is the problem?
Cached data differs from the source of truth for longer than acceptable.

### Symptoms
- "I updated my profile but still see the old one", different answers from different pods.

### Dashboards and metrics
- Cache hit ratio, invalidation event rates, local cache sizes, replication lag (if reading from replicas to repopulate).

### Logs to check
- Write path logs (was the evict called? before or after commit?), invalidation consumer errors.

### Commands
```bash
redis-cli GET user:42 ; redis-cli TTL user:42
# compare with DB value and updated_at
```

### Narrowing down the root cause
- Stale only on some pods → local cache without broadcast invalidation.
- Stale after writes under concurrency → read-repopulate race or eviction before commit.
- Stale after replica reads → repopulating from a lagging replica.

### Evidence that confirms it
- Timeline of write, evict and repopulate events with timestamps.

### Fix
- `@TransactionalEventListener(AFTER_COMMIT)` eviction, versioned writes, delayed double delete, broadcast invalidation (pub/sub or CDC), repopulate from the primary, shorter TTLs.

### Prevention
- Consistency tests under concurrency, per-entity staleness budgets, CDC-driven invalidation.

### What to say in the interview
"I reconstruct the timeline of write, invalidate and repopulate; most bugs are ordering races or per-pod caches, fixed by evicting after commit, broadcasting invalidations and keeping a TTL safety net."

### Key points
- Common staleness causes
- Timeline reconstruction
- After-commit eviction, broadcast, TTL

## Redis outage
id: prod-redis-outage
level: Hard
time: 12
type: scenario
tags: redis outage, cache failure, fallback, thundering herd
related: redis-fundamentals, hld-caching, circuit-breaker

### Quick
If Redis is a cache, the app must keep working (slower) by falling back to the database, but the sudden load can topple the DB: use short Redis timeouts, circuit breakers, request coalescing, local caches and load shedding. If Redis holds critical state (sessions, rate limits, locks), you need replication/failover and a decided fail-open/fail-closed behaviour.

### What is the problem?
Redis becomes unavailable or very slow.

### Symptoms
- Spikes in latency (waiting on Redis timeouts), DB load jumps, session loss, rate limiter errors.

### Dashboards and metrics
- Redis availability, latency, memory, evictions, connected clients, failover events; app Redis client errors; DB load.

### Logs to check
- `RedisConnectionFailureException`, command timeouts, Sentinel/cluster failover logs.

### Commands
```bash
redis-cli -h $R PING ; redis-cli -h $R INFO replication ; redis-cli -h $R INFO memory | grep -E "used_memory_human|maxmemory"
redis-cli -h $R --latency
```

### Narrowing down the root cause
- Memory full + `noeviction` → writes fail; failover in progress → brief unavailability; big keys or `KEYS *` → server blocked.

### Evidence that confirms it
- Redis metrics/logs aligning with app errors.

### Fix
- Restore/fail over Redis; in the app: short timeouts, breaker around cache calls, serve from DB with coalescing, temporarily disable non-critical features.

### Prevention
- Replication and automatic failover, maxmemory + eviction policy, big-key monitoring, game days simulating cache loss.

### What to say in the interview
"I design the cache as optional: tight timeouts and a breaker so a Redis outage degrades latency rather than availability, while coalescing and shedding protect the database from the miss storm."

### Key points
- Cache as optional dependency
- Protect the DB from the miss storm
- Critical state needs HA and policy

## Deployment failure
id: prod-deployment-failure
level: Medium
time: 10
type: scenario
tags: deployment, rollback, migration, canary, configuration
related: deployment-strategies, prod-pod-restarts

### Quick
A deploy fails to roll out (pods never become ready) or rolls out and breaks things. First: stop the rollout and roll back to restore service. Then diagnose: image/config/secret errors, failing migrations, incompatible schema or API changes, insufficient resources, or probe misconfiguration.

### What is the problem?
A new version can't start or causes errors after release.

### Symptoms
- Rollout stuck, `ImagePullBackOff`, `CrashLoopBackOff`, readiness failures, error-rate jump right after deploy.

### Dashboards and metrics
- Deploy markers vs error rate/latency, rollout status, canary analysis results.

### Logs to check
- New pod logs, migration logs (Flyway), Kubernetes events, CI/CD pipeline logs.

### Commands
```bash
kubectl rollout status deploy/orders -n orders
kubectl rollout undo deploy/orders -n orders
kubectl describe pod -l app=orders -n orders | sed -n '/Events/,$p'
```

### Narrowing down the root cause
- Image pull errors → tag/registry auth. Startup errors → missing env/secret, incompatible config. Errors only on new pods → code regression. Errors on old pods too → shared change (migration, config, dependency).

### Evidence that confirms it
- Diff between versions (code, config, schema) and the first error after rollout.

### Fix
- Roll back, fix forward with a patch, revert the migration safely (or forward-fix), correct config.

### Prevention
- Canary + automated analysis, backward-compatible migrations (expand/contract), config validation at startup, deploy freezes on high-risk periods.

### What to say in the interview
"Restore first by rolling back, then diagnose with the diff and the first errors; and design deployments so rollback is always possible, especially for schema changes."

### Key points
- Roll back first
- Classify by where errors appear
- Expand/contract migrations

## Pod restarts
id: prod-pod-restarts
level: Medium
time: 10
type: scenario
tags: pod restarts, crashloopbackoff, liveness probe, oomkilled
related: k8s-probes, prod-k8s-oomkilled, prod-application-crashing

### Quick
Check the last termination reason: OOMKilled (memory), Error with exit code (crash), or liveness probe failures (the app is alive but slow, often during GC or warm-up). Misconfigured liveness probes cause restart loops that amplify incidents.

### What is the problem?
Pods restart repeatedly, reducing capacity and dropping requests.

### Symptoms
- Restart count climbing, `CrashLoopBackOff`, 503s while pods recycle.

### Dashboards and metrics
- `kube_pod_container_status_restarts_total`, termination reasons, memory vs limit, probe failure events.

### Logs to check
- `kubectl logs --previous`, events showing "Liveness probe failed".

### Commands
```bash
kubectl get pods -n orders -o wide
kubectl describe pod <pod> -n orders | grep -A5 -E "Last State|Liveness|Readiness"
kubectl logs <pod> -n orders --previous | tail -50
```

### Narrowing down the root cause
- Probe failures during startup → missing startup probe; during load → liveness too strict or checking dependencies; OOMKilled → memory sizing.

### Evidence that confirms it
- Events and termination reason consistent across restarts.

### Fix
- Add startup probe, relax liveness timeouts, remove dependency checks from liveness, fix memory sizing or the crash.

### Prevention
- Probe guidelines, alerts on restart rate, load tests including GC behaviour.

### What to say in the interview
"I read the termination reason and probe events; a surprising number of restart loops are self-inflicted by liveness probes that are too strict or check dependencies."

### Key points
- Termination reason first
- Probe misconfiguration
- Startup probes for JVMs

## Kubernetes OOMKilled
id: prod-k8s-oomkilled
level: Hard
time: 12
type: scenario
tags: oomkilled, container memory, maxrampercentage, native memory
related: jvm-memory-areas, prod-high-memory, prod-pod-restarts

### Quick
Exit code 137 with reason OOMKilled means the container exceeded its **memory limit** and the kernel killed it: no Java OOM error, no heap dump. The JVM's total footprint (heap + metaspace + thread stacks + direct buffers + code cache + GC overhead) must fit below the limit. Size heap as a percentage (`MaxRAMPercentage=70–75`) and measure native memory.

### What is the problem?
The JVM process is killed by the kernel for exceeding the container memory limit.

### Symptoms
- Abrupt restarts, no stack trace, `OOMKilled` in pod status, often under load.

### Dashboards and metrics
- Container working set vs limit, JVM heap vs non-heap, thread count, direct buffer usage.

### Logs to check
- Pod status/events, node `dmesg` OOM killer entries.

### Commands
```bash
kubectl get pod <pod> -o jsonpath='{.status.containerStatuses[0].lastState.terminated}'
kubectl exec <pod> -- jcmd 1 VM.native_memory summary
kubectl exec <pod> -- jcmd 1 VM.flags | tr ' ' '\n' | grep -E "MaxHeapSize|MaxRAMPercentage"
```

### Narrowing down the root cause
- `-Xmx` ≈ limit → no room for non-heap. Thread count high → stacks. Netty/NIO → direct memory. Metaspace growing → class loading leak.

### Evidence that confirms it
- NMT summary adding up to the limit; working set graph hitting the limit before each kill.

### Fix
- Lower heap percentage or raise the limit, cap direct memory, reduce threads, fix native leaks.

### Prevention
- Memory limits from measured footprint + headroom, alerts at 85% of limit, NMT in staging.

### What to say in the interview
"OOMKilled is the kernel, not the JVM, so I account for the whole JVM footprint with Native Memory Tracking and leave headroom between heap size and the container limit."

### Key points
- Kernel kill vs Java OOM
- Full JVM footprint
- MaxRAMPercentage and headroom

## Disk space exhaustion
id: prod-disk-space-exhaustion
level: Easy
time: 8
type: scenario
tags: disk full, logs, ephemeral storage, inodes, eviction
related: prod-pod-restarts

### Quick
A full disk breaks writes: logs, temp files, databases, Kafka brokers, even the container runtime. Find what's growing (`du`), free space safely (rotate/compress logs, delete temp files, expand volumes), then fix the cause: missing log rotation, unbounded temp files, heap dumps, retention misconfiguration.

### What is the problem?
A filesystem reaches 100% usage (or inodes run out).

### Symptoms
- `No space left on device`, failed writes, pods evicted for ephemeral storage, database read-only mode.

### Dashboards and metrics
- Filesystem usage and inode usage per node/volume, growth rate, Kubernetes ephemeral-storage evictions.

### Logs to check
- Application write errors, kubelet eviction messages, database logs.

### Commands
```bash
df -h ; df -i
du -xh /var/log | sort -h | tail -20
sudo lsof +L1 | head        # deleted files still held open by processes
```

### Narrowing down the root cause
- Logs without rotation, debug logging left on, deleted-but-open files, core/heap dumps, DB WAL/binlog retention, Kafka retention too long.

### Evidence that confirms it
- Directory growth over time matching the usage graph.

### Fix
- Rotate/truncate, restart processes holding deleted files, expand the volume, correct retention.

### Prevention
- Log to stdout in containers, logrotate, ephemeral-storage limits, disk usage alerts with growth-based forecasting.

### What to say in the interview
"I find what's growing, free space safely including deleted-but-open files, and then fix rotation and retention so it doesn't recur, with alerts based on growth rate."

### Key points
- Find the growth
- Deleted-but-open files
- Rotation and retention

## Traffic spikes
id: prod-traffic-spikes
level: Medium
time: 10
type: scenario
tags: traffic spike, autoscaling, load shedding, rate limiting, ddos
related: rate-limiting, k8s-hpa, cloud-autoscaling-lb

### Quick
Decide whether the spike is legitimate (marketing event, viral content) or abusive (bots, DDoS, retry storm). Protect the system with rate limiting, autoscaling (with pre-warming for planned events), caching, load shedding of non-critical work and queueing; protect dependencies like the database from being overwhelmed by the scale-out.

### What is the problem?
Incoming traffic far exceeds normal levels.

### Symptoms
- Latency and errors rise, autoscaling lags, database saturation, queue backlogs.

### Dashboards and metrics
- Requests per second by route, client, region and user agent; error rates; autoscaling events; DB connections.

### Logs to check
- Access logs for top clients/IPs/paths, WAF logs.

### Commands
```bash
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head      # top client IPs
kubectl get hpa -n orders
```

### Narrowing down the root cause
- Concentrated sources/user agents → bots/abuse; broad organic → real demand; same clients repeating failures → retry storm.

### Evidence that confirms it
- Traffic breakdown by source and route.

### Fix
- WAF/rate limits for abuse; scale out and enable caching for real demand; shed or defer non-critical features; virtual waiting room for extreme events.

### Prevention
- Capacity planning and load tests for known events, pre-scaling, per-client quotas, retry budgets.

### What to say in the interview
"I classify the spike first; abusive traffic gets blocked at the edge, real demand gets scaled and cached, and I make sure scaling out doesn't just move the bottleneck to the database."

### Key points
- Legitimate vs abusive vs retry storm
- Edge protection and quotas
- Scale and protect dependencies

## Distributed tracing failures
id: prod-distributed-tracing-failures
level: Medium
time: 10
type: scenario
tags: distributed tracing, context propagation, sampling, opentelemetry
related: distributed-tracing, observability-micrometer-otel

### Quick
Broken or missing traces usually come from lost context propagation (async executors, message headers, unsupported clients), inconsistent sampling decisions between services, collector overload dropping spans, or mismatched propagation formats (B3 vs W3C). Fix propagation at boundaries and align sampling and formats.

### What is the problem?
Traces are fragmented, missing spans, or absent for many requests.

### Symptoms
- Traces stop at a service boundary or async hop; logs lack trace IDs; collector shows dropped spans.

### Dashboards and metrics
- Collector received/dropped/exported spans, exporter errors, trace completeness ratio.

### Logs to check
- Application logs with/without `traceId` in MDC, collector logs.

### Commands
```bash
curl -s -H 'traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' https://orders.internal/api/v1/orders/1 -o /dev/null -w '%{http_code}\n'
# then search that trace id in Tempo/Jaeger and in downstream logs
```

### Narrowing down the root cause
- Gaps at `@Async`/executor boundaries → context not propagated (use context-propagating executors).
- Gaps at Kafka → headers not injected/extracted.
- Random missing traces → sampling decided independently per service.

### Evidence that confirms it
- A test request with a known `traceparent` showing exactly where the chain breaks.

### Fix
- Instrumented clients and executors, Micrometer context propagation, W3C trace context everywhere, parent-based sampling, scale/tune the collector.

### Prevention
- Trace completeness checks in staging, standard platform libraries for instrumentation.

### What to say in the interview
"I send a request with a known trace ID and follow it hop by hop; breaks almost always occur at async boundaries, messaging headers or sampling mismatches."

### Key points
- Propagation at async and messaging boundaries
- Consistent formats and parent-based sampling
- Collector capacity
