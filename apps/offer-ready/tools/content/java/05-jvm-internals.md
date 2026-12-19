title: JVM Internals
blurb: Class loading, memory areas, garbage collectors, JIT, and the tools you use to troubleshoot a JVM in production.
group: Core Java

## JVM architecture, class loading and the class loader hierarchy
id: jvm-architecture-class-loading
level: Medium
time: 10
tags: jvm, class loading, classloader, delegation, metaspace
related: java-jdk-jre-jvm, jvm-memory-areas

### Quick
The JVM has a class loader subsystem, runtime data areas (heap, metaspace, stacks, PC registers, native stacks), and an execution engine (interpreter, JIT, GC). Classes load lazily through **load → link (verify, prepare, resolve) → initialise**. Loaders follow **parent delegation**: Bootstrap (core `java.*`) → Platform → Application (classpath) → custom loaders.

### Answer
- **Parent delegation** prevents app code from replacing `java.lang.String` and avoids loading the same class twice.
- A class's identity is *(name, defining loader)*: the same class loaded by two loaders is two types (`ClassCastException: X cannot be cast to X`).
- **Initialisation** runs static initialisers once, thread-safely: the basis of the holder-class singleton idiom.
- Containers and frameworks use custom loaders (Tomcat per-webapp, Spring Boot's `LaunchedURLClassLoader` for nested jars), which is also how **metaspace leaks** happen on hot redeploys.
- Errors: `ClassNotFoundException` (dynamic lookup failed), `NoClassDefFoundError` (class present at compile time, missing or failed static init at runtime).

### Key points
- Load, link, initialise phases
- Parent delegation and why
- Class identity includes the loader
- CNFE vs NoClassDefFoundError

### Mistakes
- Treating NoClassDefFoundError as always "jar missing" (it can be a failed static initialiser).

### Follow-ups
- How does a dependency version conflict surface at runtime? (`NoSuchMethodError`; inspect with `mvn dependency:tree`.)

## Heap, stack and metaspace
id: jvm-memory-areas
level: Medium
time: 8
tags: heap, stack, metaspace, young generation, old generation, memory
related: jvm-garbage-collection, memory-leaks-oom

### Quick
**Heap**: objects and arrays, shared, GC-managed, usually split into young (eden + survivors) and old generations. **Stack**: one per thread, frames with locals and partial results; `StackOverflowError` when too deep. **Metaspace** (native memory, replaced PermGen in Java 8): class metadata. Also: code cache (JIT output), direct buffers, thread stacks: all count toward container memory.

### Answer
- Escape analysis can keep short-lived objects off the heap (scalar replacement), so "objects always live on the heap" is conceptually true but physically not always.
- Container memory = heap (`-Xmx` or `-XX:MaxRAMPercentage`) + metaspace + code cache + threads × stack size + direct/NIO buffers + GC overhead. Setting `-Xmx` equal to the pod limit gets you **OOMKilled**.
- Key flags: `-Xms/-Xmx`, `-XX:MaxRAMPercentage=75`, `-XX:MaxMetaspaceSize`, `-Xss`, `-XX:MaxDirectMemorySize`.
- Native Memory Tracking: `-XX:NativeMemoryTracking=summary` + `jcmd <pid> VM.native_memory summary`.

### Key points
- What lives where
- Non-heap memory exists and counts in containers
- MaxRAMPercentage for containers
- NMT for native memory

### Mistakes
- Sizing heap to 100% of the container limit.

### Follow-ups
- Pod OOMKilled but heap usage looks fine in dashboards: where else is memory going? ([[prod-k8s-oomkilled]])

## How does garbage collection work?
id: jvm-garbage-collection
level: Medium
time: 10
tags: garbage collection, generational, gc roots, mark sweep, stop the world
related: g1-zgc-shenandoah, gc-logs, jvm-memory-areas

### Quick
GC finds live objects by tracing from **GC roots** (thread stacks, static fields, JNI refs) and reclaims the rest. Most objects die young (generational hypothesis), so collectors copy survivors out of a small young generation frequently (minor GC) and collect the old generation less often (major/mixed). Pauses ("stop-the-world") are the cost; modern collectors do most work concurrently.

### Answer
- Algorithms: mark-sweep (fragmentation), mark-compact (moves objects), copying (fast for mostly-dead regions, needs spare space).
- Objects are promoted to old gen after surviving N young GCs (tenuring threshold) or when survivor space overflows (premature promotion → old-gen pressure).
- **Full GC** in G1 is a fallback (allocation failure, humongous pressure) and a red flag.
- Default collector: G1 on server-class machines (Java 9+). Throughput (Parallel) for batch, ZGC/Shenandoah for very low pause.
- Tuning order: fix allocation hotspots and leaks first; set heap size; pick the collector; set a pause goal; only then touch advanced flags.

### Key points
- Reachability from GC roots
- Generational hypothesis, minor vs major
- Premature promotion
- Full GC as a warning sign
- Tune by measuring

### Mistakes
- Calling `System.gc()` to "fix" memory.

### Follow-ups
- What's a GC "humongous object" in G1? (≥ half a region; allocated directly in old regions.)

## G1, ZGC and Shenandoah: how do they differ?
id: g1-zgc-shenandoah
level: Hard
time: 10
tags: g1, zgc, shenandoah, low latency, pause time
related: jvm-garbage-collection, gc-logs

### Quick
**G1** splits the heap into regions, collects the regions with the most garbage first, and targets a pause goal (`-XX:MaxGCPauseMillis=200` default); good default for most services. **ZGC** (generational since JDK 21) and **Shenandoah** relocate objects concurrently using load barriers / forwarding, keeping pauses typically below a millisecond regardless of heap size, at the cost of some throughput and memory overhead.

### Answer
| | G1 | ZGC | Shenandoah |
|---|---|---|---|
| Pause target | ~10–200 ms | sub-ms | sub-ms to low ms |
| Compaction | during evacuation pauses | concurrent | concurrent |
| Best for | general services, balanced | large heaps, strict latency SLOs | low latency (common in Red Hat builds) |
| Enable | default | `-XX:+UseZGC` (`-XX:+ZGenerational` on JDK 21) | `-XX:+UseShenandoahGC` |

- Low-pause collectors need headroom: if allocation outpaces concurrent collection you get allocation stalls.
- Parallel GC still wins for batch throughput.

### Key points
- Region-based, garbage-first G1 with a pause goal
- Concurrent relocation in ZGC/Shenandoah
- Throughput vs latency trade-off
- Headroom requirement

### Mistakes
- Switching collectors to fix a memory leak.

### Follow-ups
- p99 latency spikes line up with GC pauses: what would you try first? (Check allocation rate and pause causes in GC logs, reduce allocation, then try a lower pause goal or ZGC.)

## How do you read GC logs?
id: gc-logs
level: Medium
time: 8
tags: gc logs, unified logging, pause, allocation rate
related: g1-zgc-shenandoah, prod-frequent-full-gc

### Quick
Enable unified logging: `-Xlog:gc*:file=gc.log:time,uptime,level,tags:filecount=5,filesize=20m`. Look at pause durations and frequency, heap before → after each GC, the cause (`G1 Evacuation Pause`, `Allocation Failure`, `G1 Humongous Allocation`, `Pause Full`), and the old-gen occupancy trend after collections.

### Answer
```text
[2026-12-19T10:15:42.101+0530][gc] GC(118) Pause Young (Normal) (G1 Evacuation Pause) 1180M->312M(2048M) 18.432ms
[2026-12-19T10:16:05.880+0530][gc] GC(131) Pause Full (G1 Compaction Pause) 2010M->1890M(2048M) 2410.115ms
```
- Line 1: healthy young GC, big drop, short pause.
- Line 2: a Full GC that frees little: the live set is close to the heap size → leak or undersized heap.
- **Signals**: rising post-GC baseline (leak), frequent young GCs (high allocation rate), to-space exhausted (needs headroom), humongous allocations (large arrays/buffers).
- Tools: GCeasy, GCViewer, JDK Mission Control; Micrometer exposes `jvm.gc.pause` and `jvm.gc.live.data.size`.

### Key points
- Unified logging flags
- Pause, before→after, cause
- Post-GC baseline trend = leak indicator

### Mistakes
- Looking at heap usage graphs without separating pre-GC sawtooth from post-GC floor.

### Follow-ups
- What's the difference between allocation rate and promotion rate, and why do both matter?

## Memory leaks, OutOfMemoryError and StackOverflowError
id: memory-leaks-oom
level: Hard
time: 12
tags: memory leak, outofmemoryerror, heap dump, stackoverflowerror, metaspace
related: heap-thread-dumps-jfr, prod-memory-leak, weakhashmap

### Quick
A Java leak is memory that stays **reachable** but is no longer needed: unbounded caches/maps, listeners never removed, `ThreadLocal`s in pools, static collections, unclosed resources. Each `OutOfMemoryError` message points somewhere different: `Java heap space`, `GC overhead limit exceeded`, `Metaspace`, `Direct buffer memory`, `unable to create native thread`. Capture a heap dump on OOM and find the dominator.

### Answer
| Message | Typical cause |
|---|---|
| Java heap space | leak, or heap too small for the live set |
| GC overhead limit exceeded | >98% time in GC recovering <2% heap |
| Metaspace | class loader leak (redeploys, dynamic proxies/classes) |
| Direct buffer memory | Netty/NIO buffers not released |
| unable to create native thread | too many threads or OS limits |

- Always run with `-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps` (on a volume that survives the pod).
- Analyse in Eclipse MAT: dominator tree → biggest retained sizes → path to GC roots.
- `StackOverflowError`: unbounded recursion (often accidental, e.g. `toString`/`equals` cycles between JPA entities, Jackson serialising a bidirectional relationship).

### Key points
- Reachable-but-unused definition
- OOM message → cause mapping
- Heap dump on OOM, MAT dominator tree
- Common leak sources

### Mistakes
- Increasing `-Xmx` without finding why the live set grows.

### Follow-ups
- Walk through the full production investigation: [[prod-memory-leak]].

## JIT compilation and escape analysis
id: jit-escape-analysis
level: Hard
time: 7
tags: jit, c1, c2, tiered compilation, inlining, escape analysis, deoptimization
related: java-jdk-jre-jvm, jvm-memory-areas

### Quick
The JIT compiles hot methods: C1 quickly with light optimisation, then C2 aggressively using profiles (inlining, loop unrolling, intrinsics). **Escape analysis** detects objects that never leave a method or thread, enabling scalar replacement (no heap allocation) and lock elision. Wrong speculative assumptions trigger **deoptimisation** back to the interpreter.

### Answer
- Inlining is the mother of optimisations; huge methods (> ~8000 bytecodes) aren't compiled at all (`-XX:-DontCompileHugeMethods`).
- Megamorphic call sites (many implementations seen) block inlining.
- Warm-up matters for benchmarks: use JMH, never `System.nanoTime` loops.
- Observe with `-XX:+PrintCompilation` or JFR compilation events.

### Key points
- Tiered C1/C2 with profiling
- Inlining enables everything else
- Escape analysis → scalar replacement, lock elision
- Deoptimisation

### Mistakes
- Micro-benchmarking without warm-up or dead-code elimination protection.

### Follow-ups
- Why might a service's latency improve a few minutes after deploy?

## Heap dumps, thread dumps and JFR: which tool for which problem?
id: heap-thread-dumps-jfr
level: Medium
time: 10
tags: heap dump, thread dump, jfr, jcmd, mission control, profiling
related: thread-dumps-analysis, memory-leaks-oom, prod-high-cpu

### Quick
**Thread dump** (`jcmd <pid> Thread.print`): what every thread is doing now: hangs, deadlocks, pool saturation, hot loops. **Heap dump** (`jcmd <pid> GC.heap_dump /tmp/h.hprof`): what objects exist and who holds them: leaks, bloated caches. **JFR** (`jcmd <pid> JFR.start duration=60s filename=rec.jfr`): low-overhead continuous recording of CPU samples, allocations, locks, GC, I/O: performance questions.

### Answer
| Question | Tool |
|---|---|
| Why is CPU at 100%? | `top -H -p <pid>` → hex thread id → thread dump `nid`; or JFR method profiling / async-profiler |
| Why are requests hanging? | 3 thread dumps a few seconds apart |
| Why is memory growing? | heap dumps over time, MAT comparison; JFR old-object sample |
| Where are allocations coming from? | JFR allocation profiling |
| Lock contention? | JFR `JavaMonitorEnter` / thread dumps |

- A heap dump pauses the JVM and the file is roughly the size of the used heap: take it from a node out of rotation if you can, and treat it as sensitive data (it contains secrets and PII).
- JFR's default profile overhead is around 1%; it is safe to keep on in production.

### Key points
- Match the artefact to the question
- Multiple thread dumps over time
- Heap dump cost and sensitivity
- JFR for continuous profiling

### Mistakes
- Taking a single thread dump and drawing conclusions.

### Follow-ups
- How do you get a thread dump from a container with no JDK tools? (`kill -3 <pid>` prints to stdout; or `jcmd` from an ephemeral debug container.)

## How do you analyse a thread dump?
id: thread-dumps-analysis
level: Medium
time: 8
tags: thread dump, jstack, jcmd, blocked, waiting, deadlock
related: heap-thread-dumps-jfr, java-deadlock, java-concurrency-debugging-blocked

### Quick
Group threads by state and stack: lots of `BLOCKED` on the same monitor = lock contention; `WAITING` on `getConnection`/`HikariPool` = connection pool exhaustion; request threads in socket reads = slow downstream; `RUNNABLE` in the same frames across dumps = hot loop. Look for "Found one Java-level deadlock". Compare several dumps.

### Answer
```text
"http-nio-8080-exec-42" #87 daemon prio=5 tid=0x... nid=0x5c3 waiting on condition
   java.lang.Thread.State: TIMED_WAITING (parking)
    at jdk.internal.misc.Unsafe.park(Native Method)
    at java.util.concurrent.locks.LockSupport.parkNanos(...)
    at com.zaxxer.hikari.util.ConcurrentBag.borrow(ConcurrentBag.java:151)
    at com.zaxxer.hikari.pool.HikariPool.getConnection(HikariPool.java:181)
```
Dozens of these → every request is waiting for a DB connection; next look at what the threads *holding* connections are doing (slow queries, transactions spanning remote calls).

- `nid` is the native thread id in hex: match with `top -H` to find CPU hogs.
- Tools: fastThread, IntelliJ thread dump analyser, `jstack -l` for lock info.

### Key points
- Group by state + top frames
- Known signatures (Hikari wait, socket read, monitor contention)
- nid ↔ top -H mapping
- Multiple dumps

### Mistakes
- Treating idle pool threads in `WAITING` as a problem.

### Follow-ups
- What would a thread dump look like during a Kafka consumer stall?

## Production troubleshooting question: the JVM is slow after running for a few days
id: jvm-slow-after-days
level: Hard
time: 10
type: scenario
tags: memory leak, gc, troubleshooting, latency
related: memory-leaks-oom, gc-logs, prod-memory-leak, prod-frequent-full-gc

### Quick
"Fine after restart, degrades over days" points to accumulation: a memory leak causing longer and more frequent GCs, a growing cache, thread or connection leaks, or metaspace growth. Check the post-GC heap floor trend, GC pause time and frequency, thread count, open file descriptors and connection pool metrics over the same period; confirm with two heap dumps hours apart and compare.

### Answer
1. Correlate latency with `jvm.gc.pause`, `jvm.memory.used{area=heap}` after GC, `jvm.threads.live`, `process.files.open`, Hikari active/pending.
2. Rising old-gen floor → heap dumps → MAT dominator diff (e.g. a `ConcurrentHashMap` of per-user sessions without eviction).
3. Rising threads → thread dump: new pool created per request, or `Executors.newCachedThreadPool` growth.
4. Fix: bound caches (Caffeine `maximumSize` + `expireAfterWrite`), close resources, reuse executors.
5. Prevent: alerts on post-GC heap trend, soak tests in CI, dashboards with long time ranges.

### Key points
- Accumulation hypothesis
- Metrics over days, not minutes
- Heap dump diff
- Bound every cache

### Mistakes
- Scheduling nightly restarts as the permanent fix.

### Follow-ups
- How do you take a heap dump safely in Kubernetes without losing it on restart?
