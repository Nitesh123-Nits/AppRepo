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

### Explanation
The JVM has three big parts:
1. **Class loader subsystem**: finds `.class` files (in jars, directories, modules) and loads them into memory.
2. **Runtime data areas**: heap, stacks, metaspace and so on (where data lives while running).
3. **Execution engine**: interpreter, JIT compilers and garbage collector.

**Class loading happens lazily**, the first time a class is actually used, in three phases:
- **Loading**: read the bytes and create a `Class` object.
- **Linking**: **verify** the bytecode is valid and safe, **prepare** static fields with default values, and **resolve** symbolic references to other classes.
- **Initialisation**: run static initialisers and assign static field values (`static { … }`). This happens once, thread-safely, which is why the holder-idiom singleton works.

**Class loader hierarchy and delegation**
- **Bootstrap** loader: core JDK classes (`java.lang`, `java.util`).
- **Platform** loader: other JDK modules.
- **Application (system)** loader: your classpath (your code and libraries).
- Custom loaders: application servers, plugin systems, Spring Boot's fat-jar loader.
By default, a loader first **asks its parent** before loading a class itself (parent delegation). That guarantees `java.lang.String` always comes from the JDK and can't be replaced by a rogue jar.

**Why it matters in practice**
- `ClassNotFoundException` (class not found when loading by name) vs `NoClassDefFoundError` (class was present at compile time but missing or failed to initialise at runtime), often a dependency version conflict.
- Two copies of a library in different loaders produce "`ClassCastException: X cannot be cast to X`".
- Redeploying apps in an app server without releasing references can leak whole class loaders (metaspace leaks).

### Answer
- **Parent delegation** prevents app code from replacing `java.lang.String` and avoids loading the same class twice.
- A class's identity is *(name, defining loader)*: the same class loaded by two loaders is two types (`ClassCastException: X cannot be cast to X`).
- **Initialisation** runs static initialisers once, thread-safely: the basis of the holder-class singleton idiom.
- Containers and frameworks use custom loaders (Tomcat per-webapp, Spring Boot's `LaunchedURLClassLoader` for nested jars), which is also how **metaspace leaks** happen on hot redeploys.
- Errors: `ClassNotFoundException` (dynamic lookup failed), `NoClassDefFoundError` (class present at compile time, missing or failed static init at runtime).

### How to say it in the interview
"The JVM has a class loader subsystem, runtime memory areas and an execution engine with the interpreter, JIT and GC. Classes load lazily through loading, linking with verification, preparation and resolution, and initialisation of statics. Loaders form a hierarchy, bootstrap, platform and application, using parent delegation so core classes can't be overridden. In production this explains NoClassDefFoundError, version conflicts and class loader leaks."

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

### Explanation
- **Heap**: where all objects and arrays live, shared by all threads, managed by the garbage collector. It's split into generations in most collectors: a **young generation** (new objects; most die young) and an **old generation** (long-lived objects). Sized with `-Xms`/`-Xmx` or, in containers, `-XX:MaxRAMPercentage`.
- **Thread stacks**: one per thread. Each method call pushes a **frame** with its local variables, parameters and return address; primitives and references to objects live here, the objects themselves live on the heap. Too-deep recursion fills the stack → `StackOverflowError`. Stack size per thread is set with `-Xss` (default ~1 MB on 64-bit Linux).
- **Metaspace**: class metadata (class structures, method bytecode, constant pools), in native memory outside the heap since Java 8 (it replaced PermGen). Grows as classes load; a class loader leak or heavy runtime proxy generation can exhaust it → `OutOfMemoryError: Metaspace`.
- **Code cache**: compiled native code from the JIT.
- **Program counter** per thread, **native method stacks**, and **direct (off-heap) buffers** used by NIO and Netty.

![Where the JVM keeps what](illus:jvm-memory)

**Example of where data lives**: in `void handle() { Order o = new Order(); int qty = 3; }` the reference `o` and the int `qty` live in `handle`'s stack frame; the `Order` object lives on the heap; the `Order` class definition lives in metaspace.

**Container sizing tip**: the JVM's total memory = heap + metaspace + thread stacks × threads + code cache + direct buffers + GC overhead. Setting `-Xmx` equal to the container limit gets the pod OOM-killed; leave 25–30% headroom (`MaxRAMPercentage=70–75`).

### Answer
- Escape analysis can keep short-lived objects off the heap (scalar replacement), so "objects always live on the heap" is conceptually true but physically not always.
- Container memory = heap (`-Xmx` or `-XX:MaxRAMPercentage`) + metaspace + code cache + threads × stack size + direct/NIO buffers + GC overhead. Setting `-Xmx` equal to the pod limit gets you **OOMKilled**.
- Key flags: `-Xms/-Xmx`, `-XX:MaxRAMPercentage=75`, `-XX:MaxMetaspaceSize`, `-Xss`, `-XX:MaxDirectMemorySize`.
- Native Memory Tracking: `-XX:NativeMemoryTracking=summary` + `jcmd <pid> VM.native_memory summary`.

### How to say it in the interview
"The heap holds objects and is shared and garbage-collected, usually split into young and old generations. Each thread has its own stack of frames with locals and references, so deep recursion causes StackOverflowError. Class metadata lives in metaspace, native memory that replaced PermGen in Java 8, and there's also the code cache and direct buffers. In containers I size the heap with MaxRAMPercentage and leave headroom for these non-heap areas."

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

### Explanation
In Java you allocate objects but never free them; the **garbage collector (GC)** finds objects that are no longer reachable and reclaims their memory.

**Reachability**: GC starts from **roots** (local variables in active stack frames, static fields, JNI references, active threads) and follows references; anything it can't reach is garbage, even if objects reference each other in a cycle.

**Generational hypothesis**: most objects die young (request DTOs, temporary strings). So the heap is split:
- **Young generation**: new objects go to **Eden**. When Eden fills, a fast **minor GC** copies the few survivors to a **survivor space**; objects that survive several minor GCs are **promoted** to the old generation. Minor GCs are frequent and cheap because they only touch live objects, which are few.
- **Old generation**: long-lived objects (caches, connection pools, Spring beans). Collected less often by **major/mixed GCs**, which are more expensive.

**Basic algorithms**: mark (find live objects), sweep (free the rest), compact (move live objects together to avoid fragmentation), and copying collection (copy live objects to a fresh area, used in the young gen).

**Stop-the-world pauses**: some GC phases pause all application threads. Modern collectors do most work **concurrently** with the application to keep pauses short.

**Collectors (HotSpot)**: Serial (single-threaded, tiny heaps), Parallel (throughput, longer pauses), **G1** (default; region-based, pause-time goals), **ZGC** and **Shenandoah** (very low pauses, mostly concurrent).

**What to watch in production**: GC pause times and frequency, allocation rate, old-gen occupancy after GC (if it keeps rising, suspect a leak), and time spent in GC as a percentage.

### Answer
- Algorithms: mark-sweep (fragmentation), mark-compact (moves objects), copying (fast for mostly-dead regions, needs spare space).
- Objects are promoted to old gen after surviving N young GCs (tenuring threshold) or when survivor space overflows (premature promotion → old-gen pressure).
- **Full GC** in G1 is a fallback (allocation failure, humongous pressure) and a red flag.
- Default collector: G1 on server-class machines (Java 9+). Throughput (Parallel) for batch, ZGC/Shenandoah for very low pause.
- Tuning order: fix allocation hotspots and leaks first; set heap size; pick the collector; set a pause goal; only then touch advanced flags.

### How to say it in the interview
"The GC frees objects unreachable from roots like stack variables and static fields. Because most objects die young, the heap is generational: minor GCs cheaply copy survivors out of Eden and promote long-lived objects to the old generation, which is collected less often. Collectors use mark, sweep, compact and copying with some stop-the-world phases; G1 is the default and ZGC or Shenandoah offer very short pauses. In production I watch pause times, allocation rate and old-gen occupancy after GC."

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

### Explanation
All three aim to keep pauses short on large heaps, with different trade-offs.

**G1 (Garbage-First)**: the default since Java 9.
- Divides the heap into equal **regions** (1–32 MB); each is Eden, Survivor, Old or Humongous (large objects).
- Tracks how much garbage each region contains and collects the regions with the **most garbage first**, choosing how many to collect to meet a **pause-time goal** (`-XX:MaxGCPauseMillis`, default 200 ms).
- Young collections and mixed collections (young + some old regions) are stop-the-world but parallel; marking the old generation runs concurrently.
- Good general-purpose choice: decent throughput, pauses typically tens to a couple of hundred ms.

**ZGC**
- Almost everything (marking, relocation/compaction) is **concurrent**; pauses are typically **sub-millisecond** and don't grow with heap size, even for terabyte heaps.
- Uses coloured pointers and load barriers (small checks on every object reference load), costing some CPU and throughput.
- **Generational ZGC** (Java 21+, default mode in later releases) improves efficiency for typical allocation patterns.
- Choose it for latency-sensitive services (trading, real-time APIs) or very large heaps.

**Shenandoah** (Red Hat, in OpenJDK)
- Also concurrent compaction with very low pauses, using forwarding pointers/barriers; similar positioning to ZGC.

**How to choose**: start with G1; if p99/p999 latency is dominated by GC pauses and you can afford a few percent more CPU, try ZGC; for pure batch throughput, Parallel GC may win. Always decide with GC logs and latency metrics.

### Answer
| | G1 | ZGC | Shenandoah |
|---|---|---|---|
| Pause target | ~10–200 ms | sub-ms | sub-ms to low ms |
| Compaction | during evacuation pauses | concurrent | concurrent |
| Best for | general services, balanced | large heaps, strict latency SLOs | low latency (common in Red Hat builds) |
| Enable | default | `-XX:+UseZGC` (`-XX:+ZGenerational` on JDK 21) | `-XX:+UseShenandoahGC` |

- Low-pause collectors need headroom: if allocation outpaces concurrent collection you get allocation stalls.
- Parallel GC still wins for batch throughput.

### How to say it in the interview
"G1 is the region-based default that collects the regions with the most garbage first to meet a pause-time target; it's a good balance of throughput and pauses. ZGC and Shenandoah do marking and compaction concurrently using barriers, giving sub-millisecond pauses largely independent of heap size, in exchange for some CPU overhead. I start with G1 and switch to ZGC when GC pauses show up in tail latency, verifying with GC logs."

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

### Explanation
GC logs tell you how often the GC runs, how long application threads were paused, and how much memory is freed, which is the evidence you need before tuning anything.

**Enabling (Java 9+ unified logging)**:
`-Xlog:gc*:file=/var/log/app/gc.log:time,uptime,level,tags:filecount=5,filesize=20m`
Cheap enough to keep on in production.

**What a G1 line tells you** (paraphrased): `[12.345s] GC(42) Pause Young (Normal) (G1 Evacuation Pause) 512M->128M(1024M) 18.5ms`
- type of collection (young, mixed, full),
- heap used before → after (total committed),
- pause duration.

**What to look for**
- **Pause times** vs your latency budget (p99 matters, not the average).
- **Frequency**: very frequent young GCs → high allocation rate (look for unnecessary object creation, large temporary collections, boxing).
- **Heap after GC trending upward** over hours → objects are being retained: a leak or an unbounded cache.
- **Full GCs** in G1 → bad sign (heap too small, humongous allocations, or evacuation failures "to-space exhausted").
- **Long concurrent cycles** finishing too late → the GC can't keep up; increase heap or tune initiating occupancy.
- **Humongous allocations**: objects bigger than half a region (large arrays/strings) handled specially; reduce them or increase region size.

Tools: GCeasy, GCViewer, JDK Mission Control (with JFR), and Micrometer JVM metrics on Grafana for trends.

### Answer
```text
[2026-12-19T10:15:42.101+0530][gc] GC(118) Pause Young (Normal) (G1 Evacuation Pause) 1180M->312M(2048M) 18.432ms
[2026-12-19T10:16:05.880+0530][gc] GC(131) Pause Full (G1 Compaction Pause) 2010M->1890M(2048M) 2410.115ms
```
- Line 1: healthy young GC, big drop, short pause.
- Line 2: a Full GC that frees little: the live set is close to the heap size → leak or undersized heap.
- **Signals**: rising post-GC baseline (leak), frequent young GCs (high allocation rate), to-space exhausted (needs headroom), humongous allocations (large arrays/buffers).
- Tools: GCeasy, GCViewer, JDK Mission Control; Micrometer exposes `jvm.gc.pause` and `jvm.gc.live.data.size`.

### How to say it in the interview
"I enable unified GC logging in production with rotation. I look at pause durations against the latency budget, how often young GCs happen as a proxy for allocation rate, whether heap occupancy after GC keeps rising, which points to a leak, and any full GCs or evacuation failures. I analyse them with tools like GCeasy or JMC and correlate with latency metrics before changing GC settings."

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

### Explanation
Java has a GC, but you can still **leak**: if objects stay reachable (something still references them), the GC must keep them, and memory grows until `OutOfMemoryError`.

**Common leak sources in backend services**
- **Unbounded caches**: a `static Map` or `HashMap` field used as a cache without size limits or eviction.
- **Collections that only grow**: listeners registered but never removed, sessions never expired, metrics with unbounded label values.
- **ThreadLocals** in thread pools not removed (`remove()` in `finally`); the value lives as long as the pooled thread.
- **Unclosed resources**: streams, result sets, HTTP responses.
- **Class loader leaks** on redeploy (metaspace), dynamic proxy/class generation.
- **Large result sets** loaded entirely into memory (not a leak, but same symptom).

**Different OOM messages mean different things**
| Message | Meaning |
|---|---|
| `Java heap space` | Heap full of live objects: leak or heap too small for the workload |
| `GC overhead limit exceeded` | Spending almost all time in GC while freeing little |
| `Metaspace` | Too many classes / class loader leak |
| `Direct buffer memory` | Off-heap NIO buffers exhausted (Netty, large uploads) |
| `unable to create native thread` | OS thread limit or memory for stacks |
| Container OOMKilled (no Java message) | Total process memory exceeded the container limit |

**Investigation**: enable `-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=…`; open the dump in Eclipse MAT, look at the **dominator tree** and "leak suspects" to see which objects retain the most memory and the **path to GC roots** (who's holding them). Watch heap-after-GC trends to catch leaks before they crash.

**`StackOverflowError`** is different: the thread's stack is too deep, usually from unbounded recursion (e.g. bidirectional JPA relationships in `toString()` or JSON serialization).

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

### How to say it in the interview
"A leak in Java means objects stay reachable, typically from unbounded caches, growing static collections, ThreadLocals not cleaned up in pools, unclosed resources or class loader leaks. Each OOM message points somewhere different: heap, GC overhead, metaspace, direct memory or native threads. I capture a heap dump on OOM and use MAT's dominator tree and paths to GC roots to find who retains the memory. StackOverflowError is separate: too-deep recursion, often from cyclic toString or serialization."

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

### Explanation
The JVM starts by interpreting bytecode, then compiles frequently used code to native machine code with the **JIT (just-in-time) compiler**. HotSpot uses **tiered compilation**:
- **C1** compiles quickly with light optimisation and adds profiling (which branches run, which types appear at call sites).
- **C2** recompiles the hottest methods with aggressive optimisations based on that profile.

**Key optimisations**
- **Inlining**: copy small methods into the caller, removing call overhead and enabling further optimisation. Getters, small helpers and lambdas usually get inlined.
- **Speculative optimisation**: if a call site has only ever seen one implementation of an interface, C2 calls it directly. If a new type appears later, the JVM **deoptimises** back to the interpreter and recompiles.
- **Loop optimisations**, dead code elimination, constant folding, intrinsics (special fast versions of methods like `System.arraycopy`, `String.equals`).
- **Escape analysis**: determines whether an object created in a method **escapes** it (is returned, stored in a field or passed to code that might keep it). If it doesn't escape, the JIT can apply **scalar replacement**: not allocate the object at all and keep its fields in registers; and **lock elision**: remove synchronisation on objects no other thread can see.

**Why it matters**: micro-benchmarks without warm-up are misleading (use JMH); code written for readability (small methods, short-lived objects) is usually optimised well; services are slower right after deploy until the JIT warms up (solutions: warm-up traffic, CDS/AppCDS, CRaC, or GraalVM native image for instant startup without JIT).

### Answer
- Inlining is the mother of optimisations; huge methods (> ~8000 bytecodes) aren't compiled at all (`-XX:-DontCompileHugeMethods`).
- Megamorphic call sites (many implementations seen) block inlining.
- Warm-up matters for benchmarks: use JMH, never `System.nanoTime` loops.
- Observe with `-XX:+PrintCompilation` or JFR compilation events.

### How to say it in the interview
"HotSpot uses tiered compilation: C1 compiles quickly and profiles, C2 recompiles hot methods aggressively using that profile, with inlining, speculative devirtualisation and deoptimisation if assumptions break. Escape analysis finds objects that never leave a method so the JIT can skip allocating them via scalar replacement and remove unnecessary locks. That's why I benchmark with JMH after warm-up and why services need warm-up after deploy."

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

### Explanation
Each tool answers a different question:

| Tool | Answers | When | How |
|---|---|---|---|
| **Thread dump** | What is every thread doing right now? | High latency, stuck requests, deadlocks, thread pool exhaustion, high CPU (with `top -H`) | `jcmd <pid> Thread.print`, `jstack`, `kill -3`; take 3–5 dumps a few seconds apart |
| **Heap dump** | What objects are in memory and who holds them? | Memory growth, leaks, OOM | `jcmd <pid> GC.heap_dump file.hprof`, automatic on OOM; analyse with Eclipse MAT |
| **JFR (Java Flight Recorder)** | What happened over time: CPU hot methods, allocations, locks, GC, I/O, exceptions | Intermittent or performance problems; low overhead (~1–2%) so usable in production | `jcmd <pid> JFR.start duration=60s filename=rec.jfr`; open in JDK Mission Control |
| **GC logs** | How the GC behaves over time | Pauses, allocation pressure, leaks trend | `-Xlog:gc*` |
| **Metrics** (Micrometer/Prometheus) | Trends and alerts | Always on | dashboards |

**Cautions**: a heap dump pauses the JVM and writes a file roughly the size of the used heap, and it can contain **sensitive data** (passwords, tokens, personal data), so handle it securely and take it from an instance removed from load balancing if possible. Thread dumps are cheap and safe.

**Example flow for "CPU is at 100%"**: `top -H -p <pid>` to find the busiest native thread ids → convert to hex → find those `nid`s in a thread dump to see the Java stacks → confirm hot methods with a short JFR recording.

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

### How to say it in the interview
"Thread dumps show what every thread is doing at a moment, so I use several in a row for hangs, deadlocks, pool exhaustion or high CPU. Heap dumps show what's in memory and who retains it, for leaks and OOMs, analysed in MAT, keeping in mind they pause the JVM and contain sensitive data. JFR records CPU, allocation, lock and GC events over time with low overhead, ideal for intermittent production performance issues."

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

### Explanation
A thread dump lists every thread with its **name**, **state** and **stack trace** (most recent call at the top), plus which locks it holds ("locked <0x…>") or waits for ("waiting to lock <0x…>", "parking to wait for <0x…>").

**A practical reading method**
1. **Take several dumps** 5–10 seconds apart. A thread in the same place in every dump is stuck; a thread moving around is just busy.
2. **Group threads by pool** using their names (`http-nio-8080-exec-*`, `kafka-consumer-*`, `HikariPool-1 housekeeper`). Name your own pools so this works.
3. **Count states per group**:
   - Mostly **WAITING/TIMED_WAITING in the pool's queue** (`LinkedBlockingQueue.take`) → idle, fine.
   - Many **RUNNABLE in `SocketInputStream.read`/`NioSocketImpl`** → waiting on a slow downstream (DB, HTTP); check timeouts.
   - Many **WAITING in `HikariPool.getConnection`** → connection pool exhausted (slow queries or leaks).
   - Many **BLOCKED on the same lock** → contention; find the owner.
   - **RUNNABLE doing CPU work** in your code across dumps → hot loop or expensive computation.
4. **Look for deadlocks**: the JVM prints "Found one Java-level deadlock" automatically.
5. **Correlate** with metrics (latency, pool usage, CPU) and recent deploys.

Tools like fastThread, IntelliJ's thread dump analyser or JDK Mission Control help with large dumps.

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

### How to say it in the interview
"I take several dumps a few seconds apart, group threads by pool name and look at states and top frames. Threads stuck in socket reads mean a slow downstream, threads waiting in getConnection mean the connection pool is exhausted, many BLOCKED threads on one monitor mean lock contention so I find the owner, and threads RUNNABLE in my code across dumps mean CPU-heavy work. The JVM also reports deadlocks directly. Then I correlate with metrics and recent changes."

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

### Explanation
"Fine after restart, slow after a few days" is a classic pattern. It points to **something that accumulates over time**. Typical causes:
- **Memory leak / growing retained heap** → GC runs more often and for longer, eventually back-to-back full GCs (CPU high in GC threads, latency spikes).
- **Unbounded caches or collections** (maps keyed by user/session/request).
- **Thread or connection leaks** → pools gradually exhausted; requests wait.
- **Metaspace growth** from dynamic class generation (scripting, some proxies, reflection-heavy libraries).
- **Off-heap/direct memory growth** (Netty buffers) → container eventually OOM-killed.
- **Fragmentation or growing data structures** (e.g. a list that's scanned per request getting longer).
- External: disk filling with logs, growing tables without indexes, certificate/token refresh failures.

**Investigation plan**
1. Compare **metrics over the days**: heap used after GC, GC pause time and frequency, CPU split between app and GC, thread count, connection pool usage, open file descriptors, latency.
2. If heap after GC trends upward → take **two heap dumps hours apart** and compare which object counts grow (MAT histogram diff); find the retaining path.
3. If thread count grows → thread dumps to see which pool keeps creating threads.
4. If GC is fine but latency rises → JFR to see where time goes; check DB query plans as data grows.
5. Check container memory vs JVM settings (process RSS vs heap).

**Fix and prevent**: fix the leak (bounded caches with eviction, remove listeners, close resources, `ThreadLocal.remove()`), add alerts on heap-after-GC trends, and avoid "restart every night" as the permanent fix.

### Answer
1. Correlate latency with `jvm.gc.pause`, `jvm.memory.used{area=heap}` after GC, `jvm.threads.live`, `process.files.open`, Hikari active/pending.
2. Rising old-gen floor → heap dumps → MAT dominator diff (e.g. a `ConcurrentHashMap` of per-user sessions without eviction).
3. Rising threads → thread dump: new pool created per request, or `Executors.newCachedThreadPool` growth.
4. Fix: bound caches (Caffeine `maximumSize` + `expireAfterWrite`), close resources, reuse executors.
5. Prevent: alerts on post-GC heap trend, soak tests in CI, dashboards with long time ranges.

### How to say it in the interview
"Degradation over days suggests something accumulating: a heap leak making GC work harder, unbounded caches, thread or connection leaks, metaspace or direct memory growth, or data growth. I'd compare metrics over time: heap after GC, GC time, thread and connection counts, RSS. If retained heap grows I'd take two heap dumps hours apart and diff them in MAT to find what's growing and who holds it. Then I'd fix the root cause and add alerts on those trends rather than relying on restarts."

### Key points
- Accumulation hypothesis
- Metrics over days, not minutes
- Heap dump diff
- Bound every cache

### Mistakes
- Scheduling nightly restarts as the permanent fix.

### Follow-ups
- How do you take a heap dump safely in Kubernetes without losing it on restart?
