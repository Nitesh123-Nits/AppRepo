title: Multithreading and Concurrency
blurb: Threads, the memory model, locks, synchronizers, executors, virtual threads, plus coding and debugging scenarios.
group: Core Java

## Process vs thread, and the thread lifecycle
id: java-thread-lifecycle
level: Easy
time: 6
tags: process, thread, lifecycle, thread states
related: java-runnable-callable, thread-dumps-analysis

### Quick
A process has its own address space; threads share the process's heap but have their own stacks and program counters. Java thread states: `NEW` → `RUNNABLE` (running or ready, including blocked in native I/O) → `BLOCKED` (waiting for a monitor), `WAITING` (`wait`, `join`, `park` without timeout), `TIMED_WAITING` (`sleep`, timed waits) → `TERMINATED`.

### Explanation
A **process** is a running program with its own memory space (your JVM is one process). A **thread** is a path of execution inside a process; all threads of a process share the same heap (objects) but each has its own **stack** (local variables, call frames). Sharing memory makes threads cheap to communicate but also introduces race conditions.

![Thread.State values and what moves a thread between them](illus:thread-states)

**Thread states** (`Thread.State`):
| State | Meaning | Typical cause |
|---|---|---|
| NEW | Created, `start()` not called yet | |
| RUNNABLE | Running or ready to run (includes waiting on I/O at OS level) | executing code, socket read |
| BLOCKED | Waiting to enter a `synchronized` block held by another thread | lock contention |
| WAITING | Waiting indefinitely for another thread | `wait()`, `join()`, `LockSupport.park()` |
| TIMED_WAITING | Waiting with a timeout | `sleep(ms)`, `wait(ms)`, `poll(timeout)` |
| TERMINATED | Finished | run() returned or threw |

These states appear in **thread dumps**, which is why they matter in production: many threads BLOCKED on the same lock means contention; many WAITING on a pool's queue means idle workers; many RUNNABLE in socket reads may mean a slow downstream.

**Creating threads**: you rarely do `new Thread(...)` in services. You submit tasks to an `ExecutorService` (thread pool), or on Java 21 use virtual threads for blocking I/O. Calling `run()` directly instead of `start()` runs the code on the current thread; a classic mistake.

**Daemon threads** don't keep the JVM alive (background housekeeping); the JVM exits when only daemon threads remain.

### Answer
- Context switching between threads is cheaper than between processes but still costs microseconds and cache warmth.
- Platform threads map 1:1 to OS threads (~1 MB stack reserved by default); virtual threads (Java 21) are scheduled by the JVM onto a few carrier threads.
- `BLOCKED` vs `WAITING` matters in thread dumps: `BLOCKED` means lock contention on `synchronized`; `WAITING (parking)` usually means a `ReentrantLock`, a queue, or an idle pool thread.
- Daemon threads don't keep the JVM alive.

### How to say it in the interview
"A process has its own memory; threads within it share the heap but have their own stacks. Thread states are NEW, RUNNABLE, BLOCKED waiting for a monitor, WAITING or TIMED_WAITING for a signal or timeout, and TERMINATED, and I read them in thread dumps to diagnose contention or stuck calls. In services I don't create raw threads; I use executors, and virtual threads for blocking I/O on Java 21."

### Key points
- Shared heap, private stacks
- Six states and what causes each
- BLOCKED vs WAITING in thread dumps

### Mistakes
- Calling `run()` instead of `start()` (runs on the current thread).

### Follow-ups
- Why can a thread in `RUNNABLE` state actually be waiting on a socket read? (The JVM reports native I/O as RUNNABLE.)

## Runnable vs Callable, Future and interruption
id: java-runnable-callable
level: Easy
time: 6
tags: runnable, callable, future, interruption
related: thread-pool-executor, java-completablefuture

### Quick
`Runnable.run()` returns nothing and can't throw checked exceptions; `Callable.call()` returns a value and can throw. Submitting a `Callable` to an executor gives a `Future` (`get` with timeout, `cancel`, `isDone`). Cancellation in Java is cooperative: `cancel(true)` interrupts the thread, and the task must respond to the interrupt.

### Explanation
Both describe a task to run on another thread:
- **`Runnable.run()`** returns nothing and can't throw checked exceptions.
- **`Callable<V>.call()`** returns a value and may throw checked exceptions.

When you submit a task to an `ExecutorService`, you get a **`Future`**: a handle to the result. `future.get()` blocks until the task finishes (rethrowing any exception wrapped in `ExecutionException`); `get(timeout, unit)` gives up after a deadline with `TimeoutException`; `cancel(true)` tries to stop it.

**Interruption is cooperative.** Java can't forcibly kill a thread. `cancel(true)` or `thread.interrupt()` just sets an **interrupt flag**. Blocking methods (`sleep`, `wait`, `BlockingQueue.take`, `Future.get`) notice it and throw `InterruptedException`; a CPU loop must check `Thread.currentThread().isInterrupted()` itself.

**Handling `InterruptedException` correctly**: don't swallow it. Either propagate it, or restore the flag with `Thread.currentThread().interrupt()` before returning, so the code above you knows a shutdown/cancel was requested. Swallowing it makes executors hang on shutdown.

**Example**: calling a pricing service with a deadline:
submit a `Callable` returning the price, then `future.get(300, MILLISECONDS)`; on timeout, `future.cancel(true)` and use a cached price. (With `CompletableFuture`, `orTimeout` does this more fluently.)

### Answer
- Interruption contract: blocking methods (`sleep`, `wait`, `BlockingQueue.take`) throw `InterruptedException` and clear the flag; long CPU loops should check `Thread.currentThread().isInterrupted()`.
- If you catch `InterruptedException` and can't propagate it, restore it: `Thread.currentThread().interrupt();`
- `Future.get()` without a timeout can hang a request thread forever.
- Exceptions thrown in a task submitted with `submit` are captured in the `Future`; with `execute` they go to the thread's uncaught exception handler.

### How to say it in the interview
"Runnable returns nothing and can't throw checked exceptions; Callable returns a value and can. Submitting either to an executor gives a Future that I read with get, ideally with a timeout, and can cancel. Interruption is cooperative: it sets a flag that blocking methods turn into InterruptedException, and I either propagate that or restore the interrupt flag rather than swallowing it."

### Key points
- Return value and checked exceptions
- Cooperative cancellation via interrupts
- Restore the interrupt flag
- submit vs execute exception behaviour

### Mistakes
- Swallowing `InterruptedException`, which makes shutdown hang.

### Follow-ups
- Why do tasks "disappear" silently when submitted with `submit` and never checked?

## How does synchronized work?
id: java-synchronized
level: Medium
time: 8
tags: synchronized, monitor, intrinsic lock, reentrancy, visibility
related: java-volatile, java-memory-model, java-locks

### Quick
`synchronized` acquires the object's intrinsic lock (monitor): on `this` for instance methods, on the `Class` object for static methods, or on a chosen object for blocks. It gives **mutual exclusion** and **visibility** (unlock happens-before the next lock of the same monitor) and is **reentrant**.

### Explanation
Every Java object has a built-in lock called a **monitor**. `synchronized` uses it to let only **one thread at a time** run a block of code for a given object:
- `synchronized void deposit(...)` locks on `this`.
- `static synchronized` locks on the `Class` object.
- `synchronized (lock) { … }` locks on any object you choose (a private final lock object is best, so outside code can't lock on it).

**It gives two guarantees**:
1. **Mutual exclusion**: no two threads run code guarded by the same monitor at the same time, so check-then-act sequences ("if balance ≥ amount, then subtract") are atomic.
2. **Visibility**: when a thread releases the lock, its writes become visible to the next thread acquiring the same lock (a happens-before edge). Without this, a thread could keep seeing stale values from its CPU cache.

**Reentrant**: a thread holding a lock can enter another `synchronized` block on the same lock (e.g. a synchronized method calling another), without deadlocking itself.

**How it's implemented**: an uncontended lock is a cheap CAS on the object header; under contention the JVM inflates it to a heavier monitor where waiting threads are parked (state BLOCKED). (Biased locking was removed in modern JDKs.)

**Limits compared to `ReentrantLock`**: no timeout, no try-lock, can't be interrupted while waiting, one condition (wait/notify) per monitor. And with **virtual threads** before Java 24, blocking inside `synchronized` pins the carrier thread; prefer `ReentrantLock` around blocking I/O there.

**Example**: a bank `Account` whose `withdraw` checks and updates the balance inside `synchronized`; two ATMs withdrawing simultaneously can't both pass the balance check.

### Answer
- Lock on a private final object (`private final Object lock = new Object();`) so outside code can't contend for or deadlock on your monitor.
- `wait/notify/notifyAll` must be called while holding the monitor; always wait in a `while` loop (spurious wakeups, stolen conditions).
- Implementation: object header mark word; uncontended locks are cheap; contended ones inflate to OS-level monitors. (Biased locking was removed in JDK 18.)
- **Virtual threads**: before JDK 24, blocking inside `synchronized` pinned the carrier thread; JDK 24 (JEP 491) removed most pinning. On JDK 21, prefer `ReentrantLock` around blocking calls in virtual-thread code.
- Limitations vs `ReentrantLock`: no timeout, no `tryLock`, not interruptible while waiting, single condition.

### How to say it in the interview
"synchronized acquires the object's monitor, giving mutual exclusion and visibility: unlock happens-before the next lock on the same monitor. It's reentrant, and it can lock on this, the class, or a private lock object, which I prefer. It's simple but has no timeout, tryLock or interruptible wait, so for those I use ReentrantLock."

### Key points
- Mutual exclusion + visibility + reentrancy
- What is locked: this, Class, or a chosen object
- wait/notify rules
- Virtual-thread pinning caveat (JDK 21)

### Mistakes
- Synchronizing on a `String` literal or boxed `Integer` (shared, cached instances).
- Synchronizing only the writer and not the reader.

### Follow-ups
- What's lock coarsening and lock elision? (JIT optimisations: merge adjacent locks; remove locks on objects that don't escape.)

## What does volatile guarantee, and what doesn't it?
id: java-volatile
level: Medium
time: 8
tags: volatile, visibility, ordering, happens-before, double-checked locking
compile: yes
related: java-memory-model, java-synchronized, java-atomic-cas

### Quick
`volatile` guarantees **visibility** (a write is seen by subsequent reads in other threads) and **ordering** (no reordering across it: a volatile write happens-before every later read of that variable). It does **not** make compound actions atomic: `count++` on a volatile is still a race.

### Explanation
Modern CPUs cache variables and both the compiler and CPU reorder instructions for speed. In a multithreaded program that means **one thread's write might not be seen by another thread** for a long time, or might be seen out of order.

Declaring a field `volatile` guarantees:
- **Visibility**: a write to it is immediately visible to all threads that read it afterwards (reads always see the latest write).
- **Ordering**: writes made before a volatile write can't be reordered after it, and reads after a volatile read can't be moved before it. Formally, a volatile write **happens-before** every subsequent read of that variable.

It does **not** guarantee **atomicity of compound actions**. `count++` is three steps (read, add, write); two threads can both read 5 and both write 6. For that use `AtomicInteger`/`LongAdder` or a lock.

**Good uses**
- **Flags**: `volatile boolean running = true;` set to false by a shutdown thread; the worker loop sees it.
- **Publishing an immutable object** safely: assign a fully built config object to a volatile field; readers always see a complete object.
- **Double-checked locking** for lazy singletons (the instance field must be volatile).

### Answer
Good uses: stop flags, publishing an immutable object reference, double-checked locking:
```java
class Config {
    private static volatile Config instance;
    static Config get() {
        Config c = instance;
        if (c == null) {
            synchronized (Config.class) {
                c = instance;
                if (c == null) instance = c = new Config();
            }
        }
        return c;
    }
}
```
Without `volatile`, another thread could see a non-null reference to a partially constructed object (the reference write could be reordered before constructor field writes).

Bad use: counters, check-then-act. Use `AtomicInteger`/`LongAdder` or locks.

### How to say it in the interview
"volatile guarantees visibility and ordering: a write to a volatile field happens-before subsequent reads, so threads never see stale values, and reordering around it is restricted. It doesn't make compound operations like count++ atomic, so for counters I use atomics or locks. Typical uses are stop flags, publishing immutable objects and double-checked locking."

### Key points
- Visibility + ordering, not atomicity
- Stop flag and safe publication patterns
- Why double-checked locking needs volatile

### Mistakes
- `volatile int count; count++` in multiple threads.

### Follow-ups
- What's the simpler thread-safe lazy singleton? (Holder-class idiom or an enum.)

## The Java Memory Model and happens-before
id: java-memory-model
level: Hard
time: 10
tags: java memory model, happens-before, visibility, reordering, safe publication
related: java-volatile, java-synchronized

### Quick
The JMM defines when one thread's writes are guaranteed visible to another. Without a **happens-before** edge, the compiler and CPU may reorder or cache, so another thread can see stale or out-of-order values. Edges come from: program order within a thread, unlock → later lock of the same monitor, volatile write → later read, `Thread.start()`, `Thread.join()`, executor submission/`Future.get()`, and final fields after construction.

### Explanation
The **Java Memory Model (JMM)** is the set of rules that defines **when a write by one thread is guaranteed to be visible to another**. Without such rules, CPU caches and compiler/CPU reordering could let threads see values in surprising orders.

The core concept is **happens-before**: if action A happens-before action B, then B is guaranteed to see the effects of A. The main happens-before rules:
- **Program order**: within one thread, earlier statements happen-before later ones.
- **Monitor lock**: unlocking a monitor happens-before every later lock of the same monitor (`synchronized`).
- **Volatile**: a write to a volatile field happens-before every later read of it.
- **Thread start/join**: `thread.start()` happens-before anything in that thread; everything in a thread happens-before another thread's successful `join()` on it.
- **Final fields**: after a constructor finishes, other threads see correctly initialised `final` fields (if `this` didn't escape during construction).
- **Concurrency utilities**: putting into a `ConcurrentHashMap`/`BlockingQueue`, completing a `Future`, releasing a `CountDownLatch` all create happens-before edges.
- **Transitivity**: if A → B and B → C, then A → C.

**Data race**: two threads access the same variable, at least one writes, and there's no happens-before ordering between them. Programs with data races can behave unpredictably; correctly synchronised programs behave as if all operations happened in some sequential order.

**Classic bug**: a worker thread loops on a plain `boolean stop` field; the main thread sets it to true, but the worker may never see it (the JIT can hoist the read out of the loop). Making it `volatile` creates the happens-before edge.

### Answer
- A **data race** = two threads access the same variable, at least one writes, with no happens-before ordering. Racy programs can see surprising values (e.g. a loop that never sees a flag change because the JIT hoisted the read).
- **Transitivity**: if A hb B and B hb C, then A hb C; that's why everything written before a volatile write is visible after the matching volatile read.
- **Safe publication** idioms: static initialiser, volatile or `AtomicReference` field, final field, or a thread-safe collection.
- Concurrent utilities document their memory effects ("actions prior to placing an object into a BlockingQueue happen-before actions after its removal").

### How to say it in the interview
"The Java Memory Model defines visibility between threads through happens-before relationships: program order, unlock before subsequent lock of the same monitor, volatile write before subsequent read, thread start and join, final field publication, and the edges created by concurrent utilities, all transitive. If two threads access shared data without such an edge and one writes, it's a data race and visibility isn't guaranteed."

### Key points
- Definition of a data race
- The main happens-before rules
- Transitivity and publication
- Hoisting/reordering examples

### Mistakes
- Believing `Thread.sleep()` makes a write visible.

### Follow-ups
- Explain the "stop flag never seen" bug and two fixes (volatile, or AtomicBoolean).

## Atomic classes and CAS
id: java-atomic-cas
level: Medium
time: 8
tags: atomic, cas, compare and swap, longadder, aba
related: java-volatile, concurrenthashmap

### Quick
Atomic classes (`AtomicInteger`, `AtomicLong`, `AtomicReference`) use hardware **compare-and-swap** for lock-free updates: read, compute, CAS; retry if another thread changed the value. Under heavy contention `LongAdder` (striped cells summed on read) scales far better for counters.

### Explanation
**CAS (compare-and-set)** is a single CPU instruction that says: "set this memory location to the new value **only if** it currently holds the expected value", returning whether it succeeded. It's atomic in hardware, so no lock is needed.

Atomic classes (`AtomicInteger`, `AtomicLong`, `AtomicReference`, `AtomicBoolean`) build on it. `incrementAndGet()` works like:
1. read current value (say 5),
2. try CAS(5 → 6),
3. if another thread changed it meanwhile, the CAS fails; read again and retry.
This is **lock-free**: threads never block each other, they just retry.

**When it's great**: counters, sequence generators, flags, swapping a reference to an immutable object (`AtomicReference.updateAndGet(cfg -> cfg.with(…))`), claiming something exactly once (`available.compareAndSet(true, false)` so only one thread gets the parking spot or driver).

**Limits**
- Under **heavy contention**, many threads fail and retry, burning CPU. `LongAdder` solves this for counters by keeping several cells and summing on read: ideal for metrics counters that are written constantly and read rarely.
- **ABA problem**: a value changes A → B → A between your read and your CAS, so the CAS succeeds even though something happened. Matters for lock-free data structures; `AtomicStampedReference` adds a version stamp.
- CAS covers **one variable**. Keeping two values consistent needs a lock or an immutable object holding both behind one `AtomicReference`.

### Answer
- `incrementAndGet`, `updateAndGet(fn)`, `accumulateAndGet`: the function may run multiple times under contention, so it must be side-effect free.
- **ABA problem**: a value changes A→B→A and a CAS wrongly succeeds; `AtomicStampedReference` adds a version stamp.
- `VarHandle` (Java 9) exposes CAS and memory-ordering modes on fields and arrays.
- Lock-free ≠ wait-free: a thread may retry indefinitely under extreme contention.

### How to say it in the interview
"CAS atomically sets a value only if it still has the expected value; atomic classes loop on CAS, so updates are lock-free and threads retry instead of blocking. I use them for counters, flags and swapping immutable references, LongAdder for heavily contended counters, and I'm aware of the ABA problem and that CAS covers only a single variable."

### Key points
- CAS retry loop
- LongAdder for hot counters
- Side-effect-free update functions
- ABA and stamped references

### Mistakes
- Using `AtomicInteger` for two related variables that must change together (use a lock or an immutable holder in an `AtomicReference`).

### Follow-ups
- Implement a lock-free stack (Treiber stack) with `AtomicReference`.

## ReentrantLock, ReadWriteLock and StampedLock
id: java-locks
level: Medium
time: 10
tags: reentrantlock, readwritelock, stampedlock, trylock, fairness, condition
related: java-synchronized, java-wait-notify-conditions

### Quick
`ReentrantLock` = `synchronized` plus `tryLock` (with timeout), interruptible acquisition, optional fairness and multiple `Condition`s; always unlock in `finally`. `ReentrantReadWriteLock` allows many readers or one writer (good for read-heavy data, but writer starvation and overhead are real). `StampedLock` adds **optimistic reads** (no locking, validate a stamp afterwards); it is not reentrant.

### Explanation
`java.util.concurrent.locks` offers explicit locks with more control than `synchronized`.

**`ReentrantLock`** does the same job as `synchronized` (mutual exclusion + visibility, reentrant) plus:
- `tryLock()` / `tryLock(timeout)`: give up instead of waiting forever, a way to avoid deadlocks;
- `lockInterruptibly()`: waiting can be cancelled;
- **fairness** option (longest-waiting thread goes next; slower overall but no starvation);
- multiple **`Condition`s** per lock (e.g. "not full" and "not empty" for a bounded buffer).
You must always unlock in `finally`: `lock.lock(); try { … } finally { lock.unlock(); }`.

**`ReentrantReadWriteLock`**: many readers **or** one writer. Helps when reads dominate and the critical section is long enough to matter (a rarely updated in-memory catalogue). Writers can starve under constant reads, and it has more overhead than a plain lock for short sections.

**`StampedLock`** (Java 8): adds **optimistic reads**: read without locking, then check `validate(stamp)`; if a write happened in between, retry with a real read lock. Very fast for read-mostly data, but it's **not reentrant** and doesn't support conditions, so it's easy to misuse.

**Choosing**: `synchronized` for simple cases; `ReentrantLock` when you need timeouts, interruptibility, fairness or several conditions (and around blocking calls on virtual threads); read-write or stamped locks only after measuring read-heavy contention.

### Answer
```text
lock.lock();
try { /* critical section */ } finally { lock.unlock(); }

if (lock.tryLock(50, MILLISECONDS)) { try { ... } finally { lock.unlock(); } }
else { /* back off / fail fast: avoids deadlock */ }
```
- **Fair** locks grant in arrival order: no starvation, but lower throughput.
- ReadWriteLock: a reader can't upgrade to a writer (deadlock); a writer can downgrade.
- StampedLock optimistic read: `long s = sl.tryOptimisticRead(); read fields; if (!sl.validate(s)) { s = sl.readLock(); try { reread } finally { sl.unlockRead(s); } }`.

### How to say it in the interview
"ReentrantLock gives the same semantics as synchronized plus tryLock with timeout, interruptible waiting, optional fairness and multiple Conditions, at the cost of always unlocking in finally. ReadWriteLock allows concurrent readers with an exclusive writer for read-heavy data, and StampedLock adds optimistic reads but isn't reentrant. I start with synchronized and move to these only when I need their features or measurements show read contention."

### Key points
- tryLock/timeout/interruptible/conditions vs synchronized
- unlock in finally
- RW lock for read-heavy workloads, no upgrade
- StampedLock optimistic reads, not reentrant

### Mistakes
- Forgetting `unlock` on an exception path.
- Assuming RW locks are always faster (for short critical sections a plain lock often wins).

### Follow-ups
- How does `ReentrantLock` work internally? (AbstractQueuedSynchronizer: a state int updated by CAS plus a FIFO queue of parked threads.)

## Semaphore, CountDownLatch, CyclicBarrier and Phaser
id: java-synchronizers
level: Medium
time: 8
tags: semaphore, countdownlatch, cyclicbarrier, phaser, synchronizers
related: java-locks, thread-pool-executor

### Quick
**Semaphore**: N permits, limits concurrent access (e.g. max 10 calls to a fragile API). **CountDownLatch**: one-shot gate; threads wait until a count reaches zero (wait for N services to start). **CyclicBarrier**: N threads wait for each other at a point, reusable, with an optional barrier action. **Phaser**: a flexible, reusable barrier where parties can register and deregister dynamically across phases.

### Explanation
These utilities coordinate **groups of threads** rather than protecting data.

- **`CountDownLatch(n)`**: a one-time gate. Threads call `await()` and wait until `countDown()` has been called `n` times. Example: a test waits until 5 consumers have each processed a message; or the main thread waits for N initialisation tasks. It can't be reset.
- **`CyclicBarrier(n)`**: n threads wait for **each other** at a barrier point, then all continue together; it resets automatically for the next round, and can run a barrier action when everyone arrives. Example: simulation steps where every worker must finish step k before anyone starts k+1.
- **`Semaphore(permits)`**: limits how many threads can do something at once. `acquire()` takes a permit (waits if none), `release()` returns it. Example: at most 10 concurrent calls to a fragile third-party API from this instance (a simple bulkhead).
- **`Phaser`**: a flexible, reusable barrier where parties can register and deregister dynamically, across multiple phases.
- **`Exchanger`**: two threads swap objects at a sync point (rarely used).

| Need | Use |
|---|---|
| Wait for N events to happen once | CountDownLatch |
| N threads wait for each other, repeatedly | CyclicBarrier / Phaser |
| Limit concurrent access to a resource | Semaphore |

### Answer
| Tool | Reusable | Typical use |
|---|---|---|
| Semaphore | yes | bulkhead / throttle concurrency |
| CountDownLatch | no | wait for N events (startup, test coordination) |
| CyclicBarrier | yes | iterative parallel algorithms in lockstep |
| Phaser | yes | multi-phase work with a changing number of parties |

- Semaphore permits are not tied to threads: any thread can release (easy to leak permits if release isn't in `finally`).
- A broken barrier (a waiting thread interrupted/timed out) throws `BrokenBarrierException` in all parties.

### How to say it in the interview
"CountDownLatch is a one-shot gate where threads wait until a count reaches zero; CyclicBarrier makes a fixed group of threads wait for each other and resets for the next round; Semaphore limits concurrent access with permits, which I use as a simple bulkhead around a slow dependency; and Phaser is a dynamic, multi-phase barrier."

### Key points
- One-shot vs reusable
- Semaphore as a bulkhead
- Release permits in finally

### Mistakes
- Using CountDownLatch where the count must be reset (use CyclicBarrier or Phaser).

### Follow-ups
- Implement a rate-limited client using a Semaphore; how is that different from a token bucket? (Limits concurrency, not rate.)

## How does ThreadPoolExecutor work, and how do you size it?
id: thread-pool-executor
level: Hard
time: 12
tags: threadpoolexecutor, executorservice, core pool, queue, rejection policy, sizing
compile: yes
related: blockingqueue, java-runnable-callable, prod-thread-pool-exhaustion

### Quick
Task submission: if fewer than `corePoolSize` threads → start a new thread; else **queue** the task; if the queue is full and threads < `maximumPoolSize` → start a new thread; else apply the **rejection policy** (`Abort`, `CallerRuns`, `Discard`, `DiscardOldest`). Size CPU-bound pools near the core count, I/O-bound pools by `cores × (1 + wait/compute)`, and always bound the queue.

### Explanation
Creating a thread per task is expensive (memory for its stack, OS scheduling) and unbounded thread creation can crash a server. A **thread pool** keeps a set of worker threads and a queue of tasks: you submit tasks, idle workers pick them up.

![Tasks wait in the queue until a worker is free](illus:thread-pool)

**How `ThreadPoolExecutor` decides what to do with a new task** (this order surprises many people):
1. If fewer than **corePoolSize** threads exist → start a new thread for it.
2. Otherwise → put it in the **work queue**.
3. If the queue is full and fewer than **maximumPoolSize** threads exist → start an extra thread.
4. If the queue is full and the pool is at max → the **RejectedExecutionHandler** runs (`AbortPolicy` throws, `CallerRunsPolicy` runs it on the submitting thread, which slows the producer down: natural backpressure; `DiscardPolicy`/`DiscardOldestPolicy` drop tasks).

So with an **unbounded queue** (what `Executors.newFixedThreadPool` uses), step 3 never happens: max size is irrelevant and the queue can grow until `OutOfMemoryError`. Production pools should use a **bounded queue** and an explicit rejection policy.

**Sizing**
- CPU-bound work: about the number of cores (`Runtime.availableProcessors()`).
- I/O-bound work: more threads, roughly `cores × (1 + wait time / compute time)`. If a task waits 90 ms on a database and computes 10 ms, that's ~10 threads per core. Then validate with load tests, and remember the **downstream limit**: 200 threads all calling a database with a 20-connection pool just queue at the pool.
- Name threads (custom `ThreadFactory`) so thread dumps are readable; monitor active count, queue size and rejections.

**Shutdown**: `shutdown()` stops accepting tasks and finishes queued ones; `awaitTermination` waits; `shutdownNow()` interrupts running tasks.

### Answer
```java
class Pools {
    static ThreadPoolExecutor ioPool() {
        return new ThreadPoolExecutor(
            16, 32, 60, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(500),                              // bounded: back-pressure
            r -> { Thread t = new Thread(r); t.setName("io-" + t.getId()); return t; },
            new ThreadPoolExecutor.CallerRunsPolicy());                 // slow the producer instead of dropping
    }
}
```
- `Executors.newFixedThreadPool` uses an **unbounded** `LinkedBlockingQueue`: max pool size never kicks in and a backlog can exhaust memory. `newCachedThreadPool` has an unbounded thread count.
- Maximum threads only grow once the queue is full: a common surprise.
- Shutdown: `shutdown()` then `awaitTermination`, then `shutdownNow()` (interrupts).
- Monitor active count, queue size, rejected count (Micrometer `ExecutorServiceMetrics`).
- Separate pools per dependency (bulkheads) so one slow downstream can't consume every thread.

### How to say it in the interview
"ThreadPoolExecutor runs core threads first, then queues tasks, then adds threads up to the max only when the queue is full, and finally applies the rejection policy. That's why I always use a bounded queue: an unbounded one makes max size meaningless and risks OOM. I size CPU-bound pools near the core count and I/O-bound pools by the wait-to-compute ratio, capped by downstream limits like connection pools, and I use CallerRunsPolicy when I want backpressure."

### Key points
- core → queue → max → reject ordering
- Bounded queues and rejection policies
- Sizing formulas for CPU vs I/O
- Dangers of Executors factory defaults
- Bulkheads and monitoring

### Mistakes
- Unbounded queues hiding overload until OOM.
- One shared pool for everything.

### Follow-ups
- Requests time out while CPU is idle: what would you check? (Pool saturation, queue depth, thread dump of WAITING workers: see [[prod-thread-pool-exhaustion]].)

## ScheduledExecutorService for periodic work
id: scheduled-executor
level: Easy
time: 5
tags: scheduledexecutorservice, scheduling, fixed rate, fixed delay
related: thread-pool-executor

### Quick
`scheduleAtFixedRate` runs on a fixed cadence (late runs bunch up but never overlap); `scheduleWithFixedDelay` waits a fixed delay after each run finishes. An uncaught exception **silently cancels** all future runs, so wrap task bodies in try/catch.

### Explanation
`ScheduledExecutorService` runs tasks after a delay or periodically, replacing the old `Timer` class (which used a single thread and died entirely if one task threw an exception).

- `schedule(task, 5, SECONDS)`: run once after 5 seconds.
- `scheduleAtFixedRate(task, 0, 10, SECONDS)`: run every 10 seconds **measured from the start times** (0, 10, 20…). If a run takes longer than the period, the next one starts late; runs never overlap.
- `scheduleWithFixedDelay(task, 0, 10, SECONDS)`: wait 10 seconds **after each run finishes**. Better when run time varies (polling an API, cleanup jobs).

**The silent-death trap**: if a periodic task throws an exception, all its future runs are **silently cancelled**; you only find out when the job stops working. Always wrap the body in try/catch and log.

**Internally**: a `ScheduledThreadPoolExecutor` keeps tasks in a delay-ordered heap (`DelayedWorkQueue`); worker threads sleep until the earliest task is due.

**In Spring**: `@Scheduled(fixedRate = …)`, `fixedDelay` or `cron` do the same, but by default run on a **single** scheduler thread, so one slow job delays the others. Configure a pool. In a multi-instance deployment, every instance runs the job; use a distributed lock (ShedLock) or a proper job scheduler if it must run once.

### Answer
- Prefer it over `java.util.Timer` (single thread, one failing task kills the timer).
- In a cluster, every instance runs the schedule: use a distributed lock (ShedLock) or a dedicated scheduler for "run once" jobs (see [[hld-distributed-job-scheduler]]).
- In Spring, `@Scheduled` runs on a single-threaded scheduler by default; configure a pool if you have several jobs.

### How to say it in the interview
"ScheduledExecutorService replaces Timer for delayed and periodic tasks. scheduleAtFixedRate keeps a fixed cadence from start times, scheduleWithFixedDelay waits a fixed time after each run ends; neither overlaps runs. A periodic task that throws is silently cancelled, so I catch everything inside it. In Spring Boot, @Scheduled runs on a single thread by default and runs on every instance, so I size the scheduler pool and use ShedLock or a job scheduler when a job must run once across the cluster."

### Key points
- Fixed rate vs fixed delay
- Exceptions cancel future executions
- Clustered scheduling needs coordination

### Mistakes
- Forgetting that `@Scheduled` jobs run on one thread and block each other.

### Follow-ups
- How do you make a scheduled job idempotent and safe to run twice?

## ForkJoinPool and work stealing
id: forkjoin-work-stealing
level: Medium
time: 7
tags: forkjoinpool, work stealing, recursivetask, commonpool
related: java-parallel-streams, thread-pool-executor

### Quick
`ForkJoinPool` runs divide-and-conquer tasks (`RecursiveTask`/`RecursiveAction`). Each worker has its own deque: it pushes and pops its own subtasks LIFO (cache-friendly) while idle workers **steal** from the other end FIFO (bigger chunks), keeping all cores busy with little contention.

### Explanation
`ForkJoinPool` is designed for **divide-and-conquer** CPU work: split a big task into smaller subtasks (fork), solve them in parallel, and combine results (join). Sorting a huge array, summing a large range, or processing a big tree are typical.

**Work stealing**: each worker thread has its own **double-ended queue** (deque) of tasks. A worker pushes subtasks it creates onto its own deque and takes work from the **same end** (LIFO, good cache locality). When a worker runs out of work, it **steals from the other end** of another worker's deque (taking the oldest, usually biggest chunk). This keeps all cores busy with very little coordination.

You write tasks by extending `RecursiveTask<V>` (returns a value) or `RecursiveAction` (no value): if the piece is small enough, compute directly; otherwise split, `fork()` one half, compute the other, then `join()`.

**The common pool** (`ForkJoinPool.commonPool()`, sized cores − 1) is shared by parallel streams and by `CompletableFuture` async methods without an explicit executor. **Blocking inside it** (HTTP calls, JDBC, `Thread.sleep`) ties up its few threads and slows everything else using it, a frequent production issue. Use a separate executor for blocking work.

### Answer
- Pattern: if the task is small, compute directly; else split, `fork()` one half, `compute()` the other, then `join()`.
- The common pool backs parallel streams and default `CompletableFuture` async methods; blocking it hurts the whole JVM. `ManagedBlocker` lets it compensate with extra threads.
- Virtual threads are scheduled on a ForkJoinPool as carriers.

### How to say it in the interview
"ForkJoinPool runs divide-and-conquer tasks: tasks fork subtasks into the worker's own deque and workers that run out of work steal from the other end of someone else's deque, which balances load with little contention. It powers parallel streams and default CompletableFuture async execution through the shared common pool, so I never block in it; blocking I/O goes to a dedicated executor."

### Key points
- Per-worker deques, LIFO own / FIFO steal
- Split threshold
- Common pool sharing hazards

### Mistakes
- Calling `join()` on both halves before computing either (loses parallelism).

### Follow-ups
- Why is work stealing better than a single shared queue for recursive tasks?

## Deadlock, livelock and starvation: detect and prevent
id: java-deadlock
level: Medium
time: 10
tags: deadlock, livelock, starvation, lock ordering, thread dump
compile: yes
related: thread-dumps-analysis, java-locks, prod-deadlocks

### Quick
**Deadlock**: threads wait on each other's locks forever (all four Coffman conditions hold). **Livelock**: threads keep reacting to each other and make no progress. **Starvation**: a thread never gets the resource (unfair locks, priority, greedy readers). Prevent deadlock with a global lock order, `tryLock` with timeout, or by not holding locks while calling out. Detect with a thread dump (`jstack` prints "Found one Java-level deadlock").

### Explanation
**Deadlock**: two or more threads each hold a lock and wait forever for a lock held by another. Classic case: thread 1 locks account A then wants B; thread 2 locks B then wants A. Neither can proceed.

Four conditions must all hold for a deadlock (Coffman conditions): mutual exclusion, hold and wait, no preemption, and **circular wait**. Breaking any one prevents it; in practice we break circular wait or hold-and-wait.

**Prevention**
- **Global lock ordering**: always acquire locks in the same order (e.g. by account id), so a cycle can't form. This is the standard fix for money transfers.
- **tryLock with timeout** (`ReentrantLock.tryLock(100, ms)`): if you can't get the second lock, release the first and retry later.
- **Hold locks briefly** and never call external services or unknown code (callbacks, listeners) while holding a lock.
- Use **higher-level concurrency** (concurrent collections, single-threaded actors/queues) to avoid manual multi-lock code.

**Detection**: a thread dump (`jstack <pid>`, `jcmd <pid> Thread.print`) prints "Found one Java-level deadlock" with the threads and locks involved; `ThreadMXBean.findDeadlockedThreads()` can detect it programmatically for health checks.

**Livelock**: threads keep reacting to each other and retrying but make no progress (two people stepping aside in a corridor forever). Fix with randomised backoff.

**Starvation**: a thread never gets the resource because others always win (unfair locks, low-priority threads, a writer starved by constant readers). Fix with fair locks or bounded waiting.

Databases have their own deadlocks (row locks in different orders); the database detects them and aborts one transaction, which the application should retry.

### Answer
```java
class Transfers {
    // Always lock accounts in a global order (by id) to break circular wait.
    static void transfer(Account a, Account b, long cents) {
        Account first = a.id() < b.id() ? a : b, second = first == a ? b : a;
        synchronized (first) {
            synchronized (second) {
                a.debit(cents);
                b.credit(cents);
            }
        }
    }
}
class Account {
    private final long id; private long balance;
    Account(long id, long balance) { this.id = id; this.balance = balance; }
    long id() { return id; }
    void debit(long c) { if (balance < c) throw new IllegalStateException("insufficient"); balance -= c; }
    void credit(long c) { balance += c; }
}
```
- Coffman conditions: mutual exclusion, hold and wait, no preemption, circular wait: break any one.
- `ThreadMXBean.findDeadlockedThreads()` can alert in production.
- Database deadlocks are a separate topic: the DB detects them and aborts one transaction ([[sql-locks-deadlocks]]).

### How to say it in the interview
"A deadlock needs mutual exclusion, hold-and-wait, no preemption and circular wait. I prevent it mainly with a global lock order, tryLock with timeouts, short critical sections and never calling out while holding a lock. I detect it with a thread dump, which reports the deadlocked threads and locks. Livelock is threads busy retrying without progress, fixed with randomised backoff, and starvation is a thread never getting the resource, addressed with fairness."

### Key points
- Definitions of the three liveness failures
- Coffman conditions
- Lock ordering and tryLock with backoff
- Detection via thread dumps / ThreadMXBean

### Mistakes
- Calling external code (callbacks, remote calls) while holding a lock.

### Follow-ups
- Walk through reading a deadlock in a thread dump ([[thread-dumps-analysis]]).

## Race conditions and strategies for thread safety
id: java-thread-safety
level: Medium
time: 8
tags: race condition, thread safety, confinement, immutability, check-then-act
related: java-memory-model, java-atomic-cas, java-immutable-class

### Quick
A race condition is a result that depends on thread timing: typically **check-then-act** (`if (!map.containsKey(k)) map.put(...)`) or **read-modify-write** (`count++`). Strategies in order of preference: don't share (confinement, stateless services), share immutable data, use thread-safe building blocks (concurrent collections, atomics), and only then lock, guarding every access with the same lock.

### Explanation
A **race condition** happens when the result depends on the timing of threads. Two common shapes:
- **Read-modify-write**: `count++` from two threads; both read 5, both write 6, one increment is lost.
- **Check-then-act**: `if (!map.containsKey(k)) map.put(k, v)`; between the check and the put another thread inserts, and you overwrite it. Same for "if balance ≥ 100 then withdraw".

**Strategies for thread safety, from simplest to most complex**
1. **Don't share**: keep data local to a method or request (stateless services, which is why Spring singletons should have no mutable fields).
2. **Immutability**: share only immutable objects (records, `List.copyOf`); they can't be corrupted.
3. **Thread confinement**: one thread owns the data (a single consumer thread, `ThreadLocal` for per-thread objects like formatters, careful to clean up in pools).
4. **Thread-safe libraries**: `ConcurrentHashMap` with atomic methods (`merge`, `computeIfAbsent`), atomics, `BlockingQueue`.
5. **Locking**: `synchronized`/`ReentrantLock` around the whole compound action, guarding all access to the shared state with the same lock.

In a distributed system, the same problems appear across instances: two pods updating the same row. There the tools are database constraints, conditional updates (`UPDATE … WHERE version = ?`), transactions and distributed locks.

**Example bug**: a Spring `@Service` that stores the "current user" in a field. Two concurrent requests overwrite each other's user; fix by passing it as a parameter or using request scope/security context.

### Answer
- Spring singletons are shared by all request threads: keep them stateless; put per-request data in method locals or request scope.
- `ThreadLocal` gives per-thread state but leaks in pools unless removed in `finally`; with virtual threads prefer `ScopedValue` (preview/finalised in recent JDKs).
- `SimpleDateFormat` is not thread-safe; `DateTimeFormatter` is.
- Test with stress tests and tools like jcstress; races rarely show up in unit tests.

### How to say it in the interview
"Race conditions come from unsynchronised read-modify-write or check-then-act on shared state. My first choice is to avoid sharing: stateless services and immutable objects. Next, confinement and thread-safe libraries using atomic operations like ConcurrentHashMap.merge, and finally locks that cover the whole compound action. Across instances the same thinking applies with database constraints, optimistic locking or distributed locks."

### Key points
- Check-then-act and read-modify-write
- Preference order: confinement, immutability, thread-safe libraries, locking
- Stateless singletons in Spring
- ThreadLocal cleanup

### Mistakes
- Storing request state in a field of a `@Service`.

### Follow-ups
- A counter shows fewer hits than requests in load tests: explain and fix.

## Implement a bounded blocking queue with wait/notify or Conditions
id: java-wait-notify-conditions
level: Hard
time: 20
type: coding
tags: condition, reentrantlock, wait notify, producer consumer, coding
compile: yes
run: yes
related: blockingqueue, java-locks

### Quick
Guard a circular buffer with one `ReentrantLock` and two `Condition`s (`notFull`, `notEmpty`). `put` waits in a `while (count == capacity)` loop then signals `notEmpty`; `take` waits while empty then signals `notFull`. Using `while`, not `if`, handles spurious wakeups.

### Explanation
A **bounded blocking queue** makes producers wait when it's full and consumers wait when it's empty. Building one by hand shows how threads wait for **conditions**.

**With `wait/notify`** (on an object's monitor):
- `wait()` must be called while holding the monitor (`synchronized`); it **releases the lock** and suspends the thread until notified.
- `notifyAll()` wakes all waiting threads; each re-acquires the lock and **re-checks its condition**.
- Always wait in a **`while` loop**, not an `if`: threads can wake spuriously, or another thread may have consumed the item first.
- Prefer `notifyAll()` over `notify()` when producers and consumers wait on the same monitor: `notify()` might wake another producer instead of a consumer, and everyone stalls.

**With `ReentrantLock` + `Condition`s** you can have **two separate wait sets**: `notFull` (producers wait here) and `notEmpty` (consumers wait here). A `put` signals `notEmpty`; a `take` signals `notFull`. That wakes exactly the right kind of thread, and the code reads more clearly. It's essentially how `ArrayBlockingQueue` is implemented.

In real code you'd use `ArrayBlockingQueue`; interviewers ask this to see you understand locks, waiting, signalling and spurious wake-ups.

### Answer
```java
class BoundedQueue<T> {
    private final Object[] items;
    private int head, tail, count;
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition notFull = lock.newCondition(), notEmpty = lock.newCondition();

    BoundedQueue(int capacity) { items = new Object[capacity]; }

    void put(T x) throws InterruptedException {
        lock.lockInterruptibly();
        try {
            while (count == items.length) notFull.await();
            items[tail] = x; tail = (tail + 1) % items.length; count++;
            notEmpty.signal();
        } finally { lock.unlock(); }
    }
    @SuppressWarnings("unchecked")
    T take() throws InterruptedException {
        lock.lockInterruptibly();
        try {
            while (count == 0) notEmpty.await();
            T x = (T) items[head]; items[head] = null; head = (head + 1) % items.length; count--;
            notFull.signal();
            return x;
        } finally { lock.unlock(); }
    }
}
class Main {
    public static void main(String[] args) throws Exception {
        BoundedQueue<Integer> q = new BoundedQueue<>(2);
        Thread p = new Thread(() -> { try { for (int i = 0; i < 100; i++) q.put(i); } catch (InterruptedException ignored) {} });
        p.start();
        long sum = 0;
        for (int i = 0; i < 100; i++) sum += q.take();
        p.join();
        if (sum != 4950) throw new AssertionError(sum);
    }
}
```
With `synchronized`, the same structure uses `wait()` and `notifyAll()` (one condition queue, so you must wake everyone).

### How to say it in the interview
"wait releases the monitor and suspends the thread until another thread notifies; it must be called while holding the lock and always inside a while loop that rechecks the condition, because of spurious wake-ups. With one monitor I use notifyAll so I don't wake the wrong kind of thread. With ReentrantLock I can use two Conditions, notFull and notEmpty, which signal exactly producers or consumers; that's how ArrayBlockingQueue works, and in production I'd just use it."

### Key points
- while-loop waits (spurious wakeups)
- Two conditions avoid waking the wrong side
- lockInterruptibly and unlock in finally
- Null out slots to help GC

### Mistakes
- `if` instead of `while`; `notify()` with a single monitor waking another producer instead of a consumer.

### Follow-ups
- Print odd and even numbers alternately with two threads (same condition-signalling idea).

## Virtual threads (Project Loom)
id: java-virtual-threads
level: Hard
time: 10
tags: virtual threads, loom, java 21, pinning, thread per request
related: java-structured-concurrency, thread-pool-executor, java-synchronized

### Quick
Virtual threads (Java 21) are cheap JVM-managed threads: when one blocks on I/O, the JVM unmounts it from its carrier (a ForkJoinPool platform thread), so you can run a million blocking tasks with simple thread-per-request code. They speed up **I/O-bound concurrency**, not CPU work. Don't pool them; limit concurrency to scarce resources with semaphores.

### Explanation
A normal Java thread (**platform thread**) is a thin wrapper around an operating-system thread: each costs around 1 MB of stack memory and OS scheduling work, so a server can realistically run a few thousand. In a thread-per-request server, if every request spends most of its time waiting on the database or other services, you run out of threads long before you run out of CPU.

**Virtual threads** (Java 21, Project Loom) are threads managed by the JVM, not the OS. Millions can exist. They run on a small pool of platform "carrier" threads. When a virtual thread performs blocking I/O (JDBC, HTTP client, `sleep`), the JVM **unmounts** it from its carrier and parks it cheaply; the carrier immediately runs another virtual thread. When the I/O completes, the virtual thread is resumed.

**What that means**: you can keep writing simple, blocking, readable code (no reactive callbacks), yet handle huge numbers of concurrent requests. Spring Boot 3.2+ enables it with `spring.threads.virtual.enabled=true`; `Executors.newVirtualThreadPerTaskExecutor()` gives one virtual thread per task.

**Things to know**
- They help **I/O-bound** workloads, not CPU-bound ones (CPU is still limited by cores).
- **Don't pool them**: create one per task; they're cheap.
- **Pinning**: before Java 24, blocking inside a `synchronized` block kept the carrier thread occupied; use `ReentrantLock` around blocking calls. (Java 24 removed most of this limitation.)
- **Downstream limits still matter**: 10,000 virtual threads calling a database with 20 connections will queue at the connection pool; use semaphores/bulkheads to protect dependencies.
- `ThreadLocal`s are per virtual thread, so caching expensive objects in them no longer saves much; scoped values are the newer alternative.

### Answer
- Create: `Executors.newVirtualThreadPerTaskExecutor()`, `Thread.ofVirtual().start(r)`; Spring Boot 3.2+: `spring.threads.virtual.enabled=true`.
- **Pinning**: on JDK 21, blocking inside `synchronized` or native frames keeps the carrier busy; JDK 24 fixed `synchronized` pinning. Diagnose with JFR event `jdk.VirtualThreadPinned`.
- The bottleneck moves downstream: a DB pool of 20 connections still allows 20 concurrent queries; requests now queue on the pool instead of on Tomcat threads, so watch connection-acquire timeouts.
- `ThreadLocal`s work but multiply memory with millions of threads; prefer `ScopedValue`.
- Thread dumps: `jcmd <pid> Thread.dump_to_file -format=json` includes virtual threads.

### How to say it in the interview
"Virtual threads are lightweight JVM-managed threads; when they block on I/O they unmount from their carrier OS thread, so one JVM can run millions of them. That lets us keep simple blocking thread-per-request code while scaling concurrency for I/O-bound services; Spring Boot enables them with one property. They don't speed up CPU-bound work, shouldn't be pooled, can pin carriers inside synchronized blocks on older JDKs, and don't remove the need to limit calls to downstream resources."

### Key points
- Unmount on blocking I/O; cheap creation
- I/O-bound wins, CPU-bound no change
- Don't pool; bound resources with semaphores
- Pinning and its JDK history
- Downstream pools become the limit

### Mistakes
- Expecting virtual threads to make CPU-heavy code faster.
- Replacing a bounded thread pool with unlimited virtual threads that then overwhelm a downstream service.

### Follow-ups
- Would you still use WebFlux? (Virtual threads remove most of the scalability reason; reactive still fits streaming/back-pressure-heavy pipelines.)

## Structured concurrency
id: java-structured-concurrency
level: Hard
time: 8
tags: structured concurrency, structuredtaskscope, virtual threads, cancellation
related: java-virtual-threads, java-completablefuture

### Quick
Structured concurrency treats a group of concurrent subtasks as one unit with a clear scope: they start and finish inside a block, failures cancel siblings, and cancellation of the parent propagates. In Java it's `StructuredTaskScope` (preview API since JDK 21, still evolving), designed for virtual threads.

### Explanation
When a request fans out to several concurrent subtasks (fetch user, orders and recommendations in parallel), unstructured code has problems: if one subtask fails, the others keep running and waste resources; if the request is cancelled, subtasks may leak; and thread dumps don't show which subtasks belong to which request.

**Structured concurrency** treats a group of concurrent subtasks as **one unit with a clear scope**, like a code block: subtasks start inside the scope and **all finish (or are cancelled) before the scope ends**. Errors and cancellation propagate predictably.

In Java (`StructuredTaskScope`, preview in Java 21–24, finalised API evolving), the shape is:
- open a scope with a policy, e.g. "shut down on first failure" (all must succeed) or "shut down on first success" (race several replicas);
- `fork()` subtasks (each in its own virtual thread);
- `join()` waits for them under the policy;
- read results; if one failed under the all-must-succeed policy, the others are cancelled automatically and the exception is rethrown.

**Compared with `CompletableFuture.allOf`**: with futures you must remember to cancel siblings, handle partial failures and propagate cancellation yourself. Structured concurrency makes the correct behaviour the default, and observability tools can show the parent–child relationship.

### Answer
```text
try (var scope = StructuredTaskScope.open()) {          // API shape differs across JDK previews
    var user   = scope.fork(() -> userClient.get(id));
    var orders = scope.fork(() -> orderClient.list(id));
    scope.join();                                         // waits; a failure cancels the other subtask
    return new Dashboard(user.get(), orders.get());
}
```
- Compared with `CompletableFuture`: no leaked background tasks, natural exception propagation, readable blocking code, thread dumps show the parent/child relationship.
- Because it's a preview API, mention it as the direction of travel and check the exact API of your JDK version.

### How to say it in the interview
"Structured concurrency treats concurrent subtasks as a unit scoped to a block: they're forked inside the scope and must complete or be cancelled before it exits, so failures and cancellations propagate and nothing leaks. With StructuredTaskScope I can say 'all must succeed, cancel the rest on the first failure' or 'take the first success'. It pairs naturally with virtual threads and is cleaner than manually coordinating CompletableFutures."

### Key points
- Scope = lifetime of subtasks
- Fail-fast cancellation of siblings
- Preview status; API evolving across JDKs

### Mistakes
- Presenting the preview API as stable production API without caveats.

### Follow-ups
- How would you implement "first successful response wins" (hedged requests)?

## Debugging scenario: a service slows down and threads pile up in BLOCKED state
id: java-concurrency-debugging-blocked
level: Hard
time: 10
type: scenario
tags: thread dump, blocked, lock contention, debugging
related: thread-dumps-analysis, java-deadlock, prod-thread-pool-exhaustion

### Quick
Take 3 thread dumps ~5 seconds apart (`jcmd <pid> Thread.print`). If many request threads are `BLOCKED (on object monitor)` waiting for the same lock, find the owner thread and what it's doing: often slow I/O or a remote call inside a `synchronized` block. Fix by shrinking the critical section, moving I/O outside the lock, or replacing the shared lock with a concurrent structure.

### Explanation
**Symptoms**: latency climbs, throughput drops, CPU isn't high, and a thread dump shows many request threads in **BLOCKED** state "waiting to lock <0x…>" on the same monitor. One thread holds that lock (it shows "locked <0x…>").

**How to investigate**
1. Take **several thread dumps a few seconds apart** (`jcmd <pid> Thread.print`, or `jstack`). One dump is a snapshot; repeated dumps show whether the same thread holds the lock for a long time.
2. Find the **lock owner**: search for the address in "- locked <0x…>". Look at its stack: is it doing slow I/O (HTTP call, JDBC, logging to a slow disk) while holding the lock? Is it stuck waiting for another lock (possible deadlock, which the dump reports explicitly)?
3. Identify the **hot lock**: common culprits are a `synchronized` method on a singleton service, a synchronized logger/appender, `Hashtable`/`Collections.synchronizedMap` used as a cache, a synchronized connection or client wrapper, or class initialisation.
4. Correlate with **metrics**: thread pool active count at max, queue growing, response times rising; JFR "Java Monitor Blocked" events show which monitors are contended and for how long.

**Fixes**
- Move slow work (I/O, remote calls) **out of the critical section**; lock only around the shared state update.
- Replace coarse locks with concurrent structures (`ConcurrentHashMap.computeIfAbsent`), atomics, or immutable snapshots swapped atomically.
- Reduce lock scope or split one lock into finer-grained locks (per key).
- Use asynchronous logging appenders.
- Add timeouts to the slow dependency the lock holder is waiting on.

### Answer
1. **Symptoms**: latency up, throughput flat, CPU low, Tomcat busy threads at max.
2. **Evidence**: thread dumps show `- waiting to lock <0x…> (a com.x.TokenCache)` on dozens of threads and one thread `- locked <0x…>` sitting in `SocketInputStream.read` (refreshing a token over HTTP while holding the lock).
3. **Confirm**: the same owner across dumps; JFR `jdk.JavaMonitorEnter` events show long waits on that monitor.
4. **Fix**: refresh asynchronously and swap an immutable token via `AtomicReference`/volatile; or use `computeIfAbsent` on a concurrent map with a short function; add a timeout on the HTTP call.
5. **Prevent**: rule "no I/O under locks", lock-contention metrics/JFR in load tests.

### How to say it in the interview
"I'd take several thread dumps a few seconds apart, find the monitor most threads are BLOCKED on, and look at the owning thread's stack to see what it's doing while holding it, usually slow I/O inside a synchronized block or a coarse lock on a shared cache. JFR's monitor-blocked events confirm it. The fix is to shrink the critical section, move I/O outside the lock, or replace the lock with a concurrent data structure, and add timeouts on whatever the lock holder was waiting for."

### Key points
- Multiple dumps, compare over time
- Find the lock owner and its stack
- No I/O while holding a lock
- Verify with JFR

### Mistakes
- Restarting the service and calling it fixed; adding more threads (more contention).

### Follow-ups
- How would this look with virtual threads on JDK 21? (Pinned carriers; JFR `VirtualThreadPinned` events.)
