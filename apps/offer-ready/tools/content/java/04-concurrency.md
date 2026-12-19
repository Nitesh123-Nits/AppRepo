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

### Answer
- Context switching between threads is cheaper than between processes but still costs microseconds and cache warmth.
- Platform threads map 1:1 to OS threads (~1 MB stack reserved by default); virtual threads (Java 21) are scheduled by the JVM onto a few carrier threads.
- `BLOCKED` vs `WAITING` matters in thread dumps: `BLOCKED` means lock contention on `synchronized`; `WAITING (parking)` usually means a `ReentrantLock`, a queue, or an idle pool thread.
- Daemon threads don't keep the JVM alive.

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

### Answer
- Interruption contract: blocking methods (`sleep`, `wait`, `BlockingQueue.take`) throw `InterruptedException` and clear the flag; long CPU loops should check `Thread.currentThread().isInterrupted()`.
- If you catch `InterruptedException` and can't propagate it, restore it: `Thread.currentThread().interrupt();`
- `Future.get()` without a timeout can hang a request thread forever.
- Exceptions thrown in a task submitted with `submit` are captured in the `Future`; with `execute` they go to the thread's uncaught exception handler.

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

### Answer
- Lock on a private final object (`private final Object lock = new Object();`) so outside code can't contend for or deadlock on your monitor.
- `wait/notify/notifyAll` must be called while holding the monitor; always wait in a `while` loop (spurious wakeups, stolen conditions).
- Implementation: object header mark word; uncontended locks are cheap; contended ones inflate to OS-level monitors. (Biased locking was removed in JDK 18.)
- **Virtual threads**: before JDK 24, blocking inside `synchronized` pinned the carrier thread; JDK 24 (JEP 491) removed most pinning. On JDK 21, prefer `ReentrantLock` around blocking calls in virtual-thread code.
- Limitations vs `ReentrantLock`: no timeout, no `tryLock`, not interruptible while waiting, single condition.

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

### Answer
- A **data race** = two threads access the same variable, at least one writes, with no happens-before ordering. Racy programs can see surprising values (e.g. a loop that never sees a flag change because the JIT hoisted the read).
- **Transitivity**: if A hb B and B hb C, then A hb C; that's why everything written before a volatile write is visible after the matching volatile read.
- **Safe publication** idioms: static initialiser, volatile or `AtomicReference` field, final field, or a thread-safe collection.
- Concurrent utilities document their memory effects ("actions prior to placing an object into a BlockingQueue happen-before actions after its removal").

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

### Answer
- `incrementAndGet`, `updateAndGet(fn)`, `accumulateAndGet`: the function may run multiple times under contention, so it must be side-effect free.
- **ABA problem**: a value changes A→B→A and a CAS wrongly succeeds; `AtomicStampedReference` adds a version stamp.
- `VarHandle` (Java 9) exposes CAS and memory-ordering modes on fields and arrays.
- Lock-free ≠ wait-free: a thread may retry indefinitely under extreme contention.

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

### Answer
| Tool | Reusable | Typical use |
|---|---|---|
| Semaphore | yes | bulkhead / throttle concurrency |
| CountDownLatch | no | wait for N events (startup, test coordination) |
| CyclicBarrier | yes | iterative parallel algorithms in lockstep |
| Phaser | yes | multi-phase work with a changing number of parties |

- Semaphore permits are not tied to threads: any thread can release (easy to leak permits if release isn't in `finally`).
- A broken barrier (a waiting thread interrupted/timed out) throws `BrokenBarrierException` in all parties.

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

### Answer
- Prefer it over `java.util.Timer` (single thread, one failing task kills the timer).
- In a cluster, every instance runs the schedule: use a distributed lock (ShedLock) or a dedicated scheduler for "run once" jobs (see [[hld-distributed-job-scheduler]]).
- In Spring, `@Scheduled` runs on a single-threaded scheduler by default; configure a pool if you have several jobs.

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

### Answer
- Pattern: if the task is small, compute directly; else split, `fork()` one half, `compute()` the other, then `join()`.
- The common pool backs parallel streams and default `CompletableFuture` async methods; blocking it hurts the whole JVM. `ManagedBlocker` lets it compensate with extra threads.
- Virtual threads are scheduled on a ForkJoinPool as carriers.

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

### Answer
- Spring singletons are shared by all request threads: keep them stateless; put per-request data in method locals or request scope.
- `ThreadLocal` gives per-thread state but leaks in pools unless removed in `finally`; with virtual threads prefer `ScopedValue` (preview/finalised in recent JDKs).
- `SimpleDateFormat` is not thread-safe; `DateTimeFormatter` is.
- Test with stress tests and tools like jcstress; races rarely show up in unit tests.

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

### Answer
- Create: `Executors.newVirtualThreadPerTaskExecutor()`, `Thread.ofVirtual().start(r)`; Spring Boot 3.2+: `spring.threads.virtual.enabled=true`.
- **Pinning**: on JDK 21, blocking inside `synchronized` or native frames keeps the carrier busy; JDK 24 fixed `synchronized` pinning. Diagnose with JFR event `jdk.VirtualThreadPinned`.
- The bottleneck moves downstream: a DB pool of 20 connections still allows 20 concurrent queries; requests now queue on the pool instead of on Tomcat threads, so watch connection-acquire timeouts.
- `ThreadLocal`s work but multiply memory with millions of threads; prefer `ScopedValue`.
- Thread dumps: `jcmd <pid> Thread.dump_to_file -format=json` includes virtual threads.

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

### Answer
1. **Symptoms**: latency up, throughput flat, CPU low, Tomcat busy threads at max.
2. **Evidence**: thread dumps show `- waiting to lock <0x…> (a com.x.TokenCache)` on dozens of threads and one thread `- locked <0x…>` sitting in `SocketInputStream.read` (refreshing a token over HTTP while holding the lock).
3. **Confirm**: the same owner across dumps; JFR `jdk.JavaMonitorEnter` events show long waits on that monitor.
4. **Fix**: refresh asynchronously and swap an immutable token via `AtomicReference`/volatile; or use `computeIfAbsent` on a concurrent map with a short function; add a timeout on the HTTP call.
5. **Prevent**: rule "no I/O under locks", lock-contention metrics/JFR in load tests.

### Key points
- Multiple dumps, compare over time
- Find the lock owner and its stack
- No I/O while holding a lock
- Verify with JFR

### Mistakes
- Restarting the service and calling it fixed; adding more threads (more contention).

### Follow-ups
- How would this look with virtual threads on JDK 21? (Pinned carriers; JFR `VirtualThreadPinned` events.)
