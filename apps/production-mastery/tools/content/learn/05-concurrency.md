---
id: concurrency
title: Concurrency and Threading Lab
blurb: Thread pools, locks, deadlocks, races, virtual threads and how to diagnose each.
icon: layers
order: 5
---

Concurrency bugs are timing bugs. They hide in tests and appear under load. The way to find them is to **look at what threads are doing**, not to guess.

## The concurrency failure map

| Failure | Looks like | First tool |
|---|---|---|
| Thread pool exhaustion | Requests hang, CPU low | Thread dumps, pool metrics |
| Deadlock | Subset of requests hang forever | Thread dump deadlock report |
| Lock contention | Throughput flat, many BLOCKED | JFR lock profile |
| Race condition | Rare wrong results under load | Stress test, code review |
| Livelock/starvation | Threads busy but no progress | Dumps over time |
| Thread leak | Thread count climbs, `unable to create native thread` | Thread census |
| Visibility bug | Stale values across threads | Review happens-before |

## Thread pools

A pool has a **core size**, a **max size** and a **queue**. Behaviour that surprises people:

- With an unbounded queue, the pool never grows past core. Latency hides in the queue.
- With a bounded queue, the pool grows to max only when the queue is full, then rejects.
- Blocking tasks need more threads; CPU tasks need about one per core.

```java
ThreadPoolExecutor pool = new ThreadPoolExecutor(
    16, 32, 60, TimeUnit.SECONDS,
    new ArrayBlockingQueue<>(200),
    new ThreadFactoryBuilder().setNameFormat("payments-%d").build(),
    new ThreadPoolExecutor.CallerRunsPolicy());   // backpressure instead of silent drop
```

> [!TIP] Always name your threads. A thread dump full of `pool-4-thread-17` is hard to read.

### Little's law for sizing

`concurrent requests = throughput x latency`. At 500 requests/s with 200ms latency you need about 100 concurrent in-flight requests. If latency rises to 2s, the same traffic needs 1000. That is why a slow dependency exhausts pools.

## Reading thread states

| State | Meaning | Normal? |
|---|---|---|
| RUNNABLE | Running or in native I/O | Yes, but check I/O |
| BLOCKED | Waiting for a `synchronized` monitor | A lot of them is contention |
| WAITING | `Object.wait`, `LockSupport.park`, `Future.get` | Idle workers: yes |
| TIMED_WAITING | Sleep, timed wait | Often fine |

Look at the **top frame** and group. A hundred threads in `SocketInputStream.socketRead0` are all waiting on the same network call.

## Deadlocks

Four conditions must hold: mutual exclusion, hold and wait, no preemption and circular wait. Remove circular wait with **consistent lock ordering**.

```java
// Risky: order depends on caller
void transfer(Account a, Account b) {
    synchronized (a) { synchronized (b) { ... } }
}

// Safe: global order by id
void transfer(Account a, Account b) {
    Account first = a.id() < b.id() ? a : b;
    Account second = first == a ? b : a;
    synchronized (first) { synchronized (second) { ... } }
}
```

Detect programmatically:

```java
ThreadMXBean mx = ManagementFactory.getThreadMXBean();
long[] ids = mx.findDeadlockedThreads();
```

Alert on a non-null result. For locks that may wait, use `tryLock(timeout)` and fail with a clear error.

## Lock contention

Symptoms: many threads BLOCKED on the same monitor, CPU low, throughput stuck.

1. Use JFR **Java Monitor Blocked** events or async-profiler `-e lock`.
2. Shorten the critical section: compute outside the lock, publish inside.
3. Reduce sharing: per-thread state, striped locks, `LongAdder` instead of `AtomicLong` for hot counters.
4. Prefer `ConcurrentHashMap.compute`, immutable snapshots and copy-on-write for read-heavy data.

## Race conditions

Typical shapes:

```java
// check-then-act on shared state
if (!cache.containsKey(k)) cache.put(k, load(k));       // two threads both load

// read-modify-write
counter = counter + 1;                                    // lost updates

// non-thread-safe helpers
private static final SimpleDateFormat FMT = new SimpleDateFormat("yyyy-MM-dd");   // corrupts output
```

Fixes: `computeIfAbsent`, `AtomicInteger`/`LongAdder`, `DateTimeFormatter` (immutable), stateless services, immutable data objects.

### Prove it with a stress test

```java
ExecutorService ex = Executors.newFixedThreadPool(32);
CountDownLatch start = new CountDownLatch(1);
List<Future<?>> fs = new ArrayList<>();
for (int i = 0; i < 1000; i++) fs.add(ex.submit(() -> { start.await(); service.withdraw(acct, 1); return null; }));
start.countDown();
for (Future<?> f : fs) f.get();
assertEquals(initial - 1000, balance(acct));
```

For deeper checks use **jcstress**.

## The Java memory model in one paragraph

Without synchronisation there is no guarantee one thread sees another's writes, or in what order. A write to a `volatile` field, releasing a lock, or starting a thread creates a **happens-before** edge that makes earlier writes visible. Rules of thumb: share only immutable data or data guarded by one consistent lock; avoid double-checked locking unless the field is `volatile`.

## CompletableFuture and the common pool

- `supplyAsync` without an executor uses `ForkJoinPool.commonPool()`, sized to the cores. Blocking I/O there starves everything that shares it, including parallel streams.
- Give blocking work its own bounded executor.
- Always set timeouts: `orTimeout(2, SECONDS)` or `completeOnTimeout`.
- Handle exceptions: a failed stage swallowed by a missing `exceptionally` or `handle` looks like a hang.

## Virtual threads (Java 21+)

Virtual threads make blocking I/O cheap, so thread-per-request is viable at high concurrency.

| Do | Avoid |
|---|---|
| Use them for blocking I/O workloads | Pooling virtual threads |
| Limit concurrency to protect dependencies (semaphore, pool bulkhead) | Unlimited concurrency against the DB |
| Prefer `ReentrantLock` over long `synchronized` blocks around I/O (older JDKs pin the carrier thread) | Heavy `ThreadLocal` caching of big objects |

Virtual threads remove the thread limit but not the **downstream limits**: the database pool and partner rate limits still apply. Watch pending connections, not thread counts.

## Async and reactive pitfalls (WebFlux, Netty, Node)

- **Never block the event loop**: a single blocking call stalls all requests on that loop. Detect with BlockHound.
- Backpressure is part of the contract. Unbounded buffering becomes unbounded memory.
- Timeouts and cancellation must be explicit, otherwise requests outlive their clients.
- Context (trace IDs, MDC) is lost across threads unless propagated.

## Diagnostic checklist

1. Three thread dumps, 10s apart. Which threads are the same in all three?
2. Group by top frame. What is the dominant wait?
3. Is the wait on a lock (find the owner), a pool (find the producer), or I/O (find the dependency)?
4. Check thread count and pool queue metrics over time.
5. Reproduce under a stress test before and after the fix.
