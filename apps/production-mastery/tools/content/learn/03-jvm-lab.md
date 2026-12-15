---
id: jvm-lab
title: JVM and Memory Lab
blurb: Thread dumps, heap dumps, GC logs, JFR and a safe way to use them in production.
icon: cpu
order: 3
---

Most JVM incidents come down to four resources: **heap**, **threads**, **CPU** and **native memory**. This lab shows what to run for each, how to read it and how to avoid making things worse.

## Safety first

| Action | Impact | Rule |
|---|---|---|
| Thread dump (`jcmd Thread.print`) | Short safepoint pause | Safe. Take three, 10s apart |
| Class histogram (`GC.class_histogram`) | Full GC unless `-all` | One instance, off peak |
| Heap dump (`GC.heap_dump`) | Pause of seconds to minutes, needs disk equal to the heap | Remove the pod from traffic first |
| JFR recording | 1-2% overhead | Bounded duration |
| async-profiler | Low overhead | 30-60 seconds |
| Attaching a debugger | Can freeze the process | Never in production |

> [!DANGER] A heap dump contains everything in memory: passwords, tokens, personal data. Store it encrypted, restrict access and delete it after analysis.

## Find the JVM and its flags

```text
jcmd                                   # list JVMs
jcmd <pid> VM.flags                    # effective flags
jcmd <pid> VM.version
jcmd <pid> VM.system_properties | head
```

In containers the JVM is usually PID 1: `kubectl exec <pod> -- jcmd 1 VM.flags`.

## Thread dumps

```text
for i in 1 2 3; do jcmd <pid> Thread.print > td_$i.txt; sleep 10; done
```

### How to read one

- **RUNNABLE** with a native `socketRead0`: usually waiting on the network, not using CPU.
- **BLOCKED**: waiting for a monitor lock. Look for `waiting to lock <0x...>` and find who `locked <0x...>`.
- **WAITING / TIMED_WAITING**: parked on a lock, condition or sleep. Normal for idle pool workers.
- `Found one Java-level deadlock` at the bottom: read the two stacks.

### Group by top frame

```text
grep -A2 'http-nio' td_1.txt | grep 'at ' | sort | uniq -c | sort -rn | head
```

If most request threads are in the same frame (say `HikariPool.getConnection`), you have found what everyone waits for.

### Find the hot thread

```text
top -H -b -n1 -p <pid> | head -15       # thread id (TID) with highest %CPU
printf '%x\n' <tid>                      # convert to hex
grep -A15 'nid=0x<hex>' td_1.txt         # that thread's stack
```

## Heap analysis

### Quick look: class histogram

```text
jcmd <pid> GC.class_histogram -all | head -25 > h1.txt
sleep 300
jcmd <pid> GC.class_histogram -all | head -25 > h2.txt
diff h1.txt h2.txt
```

A class whose instance count grows steadily between samples is your leak candidate. Raw `byte[]` and `String` often just mean *something* holds data; use a heap dump to find out who.

### Heap dump and Eclipse MAT

```text
jcmd <pid> GC.heap_dump /tmp/heap.hprof
```

Open it in Eclipse MAT, then:

1. Run **Leak Suspects**. It names the biggest retained object trees.
2. Open the **Dominator Tree** sorted by *Retained Heap*. The top few entries explain most of the heap.
3. Right-click a suspicious object, **Path to GC Roots, exclude weak/soft references**. The chain shows who keeps it alive: a static map, a `ThreadLocal`, a listener list, a cache.
4. Use the **OQL** or histogram view to count instances per class and see sizes.

| MAT finding | Typical cause |
|---|---|
| One `HashMap`/`ConcurrentHashMap` with millions of entries | Cache without eviction |
| `ThreadLocalMap` retaining large objects | ThreadLocal not removed on pooled threads |
| Many `ClassLoader` instances | Classloader leak, repeated redeploys |
| Huge `byte[]` owned by a request object | Loading entire payloads in memory |
| Hibernate `StatefulPersistenceContext` huge | Long session loading many entities |

### Enable a dump on OOM

```text
-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps
```

Mount `/dumps` on a volume with enough space and alert when a file appears.

## Garbage collection

### Turn on GC logging

```text
-Xlog:gc*,safepoint:file=/var/log/gc.log:time,uptime,tags:filecount=5,filesize=20m
```

### Read the signals

| You see | It means |
|---|---|
| Many short `Pause Young` events | High allocation rate |
| `Pause Full` | Old gen full or Metaspace threshold |
| `G1 Humongous Allocation` | Very large arrays or strings |
| `To-space exhausted` / evacuation failure | Heap too full for G1 to evacuate |
| Heap after GC rising over days | Memory leak |
| Heap after GC flat but high | Heap undersized for the live set |
| Long pauses with small heap | Safepoint or CPU throttling issue |

`jstat -gcutil <pid> 1000` shows live generation usage and GC counts. Divide `GCT` by uptime to get the GC time share. Aim for under 5%.

### Choosing a collector

| Collector | Good for | Notes |
|---|---|---|
| G1 (default) | General services, 4GB-32GB heaps | Start here |
| ZGC / Shenandoah | Latency-sensitive services, large heaps | Pauses in milliseconds; uses more CPU/memory |
| Parallel | Batch throughput | Longer pauses |

> [!TIP] Tune from evidence in GC logs. Most "GC tuning" is removing flags copied from old Java 8 setups.

## Memory in containers

Container memory is more than the heap.

```text
container limit  >=  heap + metaspace + code cache + thread stacks
                      + direct buffers + GC structures + native libs
```

Rules of thumb:

- Use `-XX:MaxRAMPercentage=60` to `75` rather than a fixed `-Xmx`.
- Leave 25-40% for non-heap memory.
- Set memory **request = limit** so the pod is not evicted first.
- Enable NMT while investigating: `-XX:NativeMemoryTracking=summary`, then `jcmd <pid> VM.native_memory summary.diff`.
- If RSS grows but heap and NMT are flat, suspect glibc arena fragmentation: try `MALLOC_ARENA_MAX=2` or jemalloc.

## Flight Recorder (JFR)

```text
jcmd <pid> JFR.start duration=120s filename=/tmp/rec.jfr settings=profile
```

Open in JDK Mission Control and check:

- **Method Profiling**: hottest methods (CPU).
- **Memory > Allocation**: top allocating stack traces.
- **Locks**: monitor contention and blocked time.
- **I/O**: slow socket and file reads.
- **GC**: pause times and causes.

## async-profiler flame graphs

```text
./profiler.sh -d 30 -e cpu   -f /tmp/cpu.html   <pid>
./profiler.sh -d 30 -e alloc -f /tmp/alloc.html <pid>
./profiler.sh -d 30 -e lock  -f /tmp/lock.html  <pid>
```

Read a flame graph by width: wide boxes are where time or allocations go. Tall stacks only show call depth.

## A practical checklist for "the JVM is unhealthy"

1. Is it **CPU, memory, threads or I/O waiting**? (`top -H`, metrics)
2. Three **thread dumps**: are threads stuck or busy?
3. **GC time share** and heap after GC: leak, spike or undersized?
4. **Container limit** vs total footprint: OOMKilled or Java OOM?
5. **Profile** (JFR or async-profiler) for 30-60s when CPU is the issue.
6. Capture evidence **before restarting**, then restart if needed.
