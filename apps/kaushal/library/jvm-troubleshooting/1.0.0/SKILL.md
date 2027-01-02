---
name: jvm-troubleshooting
description: "Diagnoses JVM production problems (OutOfMemoryError, container OOM kills, GC pauses, high CPU, thread exhaustion, deadlocks) with jcmd, JFR, heap and thread dumps. Use when a Java service is slow, crashing, leaking memory or using too much CPU."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# JVM Troubleshooting

## Purpose

Find the cause of a JVM problem from evidence, without guessing at flags.

## Scope

Covers heap, native memory, garbage collection, CPU and threads on HotSpot JVMs (Java 17 and later).

## When to use

- A Java process is slow, restarting, stuck or growing.
- Setting sensible JVM options for a container.

## When not to use

- Slow SQL or a slow dependency. Traces show that faster.

## Prerequisites

- Permission to run `jcmd` in the process or container.
- Somewhere safe to put dumps, since they contain customer data.

## Core principles

- Collect evidence before restarting. A restart destroys it.
- Change one thing at a time.
- Most "GC problems" are allocation or leak problems.

## Mandatory engineering rules

1. First tell apart the two memory deaths. `OutOfMemoryError` comes from the JVM and leaves a message. An OOM kill comes from the kernel: exit code 137 and no Java error.
2. Set `-XX:+HeapDumpOnOutOfMemoryError`, `-XX:HeapDumpPath=<volume>` and `-XX:+ExitOnOutOfMemoryError` in production.
3. In containers, set the heap with `-XX:MaxRAMPercentage` (start at 70 to 75) and leave the rest for metaspace, thread stacks, direct buffers and the collector.
4. Turn on GC logs: `-Xlog:gc*:file=gc.log:time,uptime,level:filecount=5,filesize=20m`. They are cheap.
5. For high CPU, take three thread dumps about 5 seconds apart with `jcmd <pid> Thread.print`, and match the hot thread from `top -H` by its hex `nid`.
6. For a leak, compare live heap after full collections over time. If it climbs, take a heap dump and read the dominator tree and the path to GC roots.
7. For slowness without an obvious cause, record with `jcmd <pid> JFR.start duration=120s filename=/tmp/app.jfr`.
8. For memory outside the heap, run with `-XX:NativeMemoryTracking=summary` and compare `jcmd <pid> VM.native_memory` over time.
9. Remove the instance from the load balancer before taking a heap dump. The JVM pauses while writing it.
10. Do not copy tuning flags from a blog. Start from G1 defaults plus a pause goal, and change a flag only against a measurement.

## Recommended implementation patterns

- **`Java heap space`:** an unbounded cache, a query without a limit, or a list that only grows. Look at the biggest dominator.
- **`Metaspace`:** classes generated again and again, or class loaders leaked by redeploys.
- **`unable to create native thread`:** a thread leak or a low process limit.
- **Exit 137 with a healthy heap:** native memory, direct buffers, or a heap percentage that is too high.
- **Long pauses:** a heap near its limit, huge allocations, or CPU throttling of the container. Check throttling before tuning GC.
- **Everything waiting, low CPU:** threads stuck on one lock, a connection pool or a call without a timeout.

## Project structure

```
ops/
├── jvm.options          # one reviewed set of flags
└── runbooks/jvm.md      # commands, where dumps go, who may read them
```

## Naming conventions

- Name dumps with service, instance and UTC time: `orders-7f9c-20270102T1430Z.hprof`.

## Security requirements

- Heap dumps contain passwords, tokens and personal data. Encrypt them, restrict access, and delete them after the analysis.
- Never expose `/actuator/heapdump`, JMX or a debug port publicly.

## Performance considerations

- Choose by goal: G1 is the general default, ZGC (generational) is for very low pauses at some throughput cost, Parallel is for batch jobs.
- Set CPU requests so that the collector has the cores it expects. The JVM sizes its threads from the CPU limit.

## Testing requirements

- Run a load test long enough to see whether live heap after GC stays flat.
- Force an out-of-memory error in staging once, and confirm that the dump lands on the volume.

## Anti-patterns

- Raising `-Xmx` to fix a leak. It only delays the failure.
- Setting the heap equal to the container limit.
- `kill -9` or a restart before any evidence is collected.
- Calling `System.gc()` from code.

## Code examples

- [`examples/collect-evidence.sh`](examples/collect-evidence.sh): Collects dumps, GC state and a short recording before anyone restarts the service.

## Implementation checklist

- [ ] The symptom is classified as heap, native, GC, CPU or threads, with evidence.
- [ ] Evidence was saved before the restart.
- [ ] Production flags include the heap dump and GC log settings.
- [ ] The heap leaves at least a quarter of container memory free.
- [ ] Dumps are stored privately and deleted afterwards.

## Definition of Done

- The cause is shown by a dump, a recording or a log line, not by the fact that a restart helped.
- The fix is confirmed by the same measurement that showed the problem.

## References

- [Java troubleshooting guide](https://docs.oracle.com/en/java/javase/25/troubleshoot/)
- [The jcmd command](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html)
