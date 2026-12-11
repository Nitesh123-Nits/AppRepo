---
id: task-scheduler-lld
title: Design a Task Scheduler (delayed & recurring jobs, in-process)
level: Hard
companies: Amazon, Google, Microsoft, Uber, Atlassian, Rubrik, Nutanix, Jio
summary: Schedule one-shot, fixed-rate and fixed-delay tasks on a worker pool with a priority queue keyed by run time, cancellation, retries and graceful shutdown.
---
Asked as "implement your own `ScheduledExecutorService`". The distributed version is [[job-scheduler]].

## 1. Requirements

- `schedule(task, delay)` — run once after a delay.
- `scheduleAtFixedRate(task, initialDelay, period)` and `scheduleWithFixedDelay(task, initialDelay, delay)`.
- Configurable number of worker threads; tasks run concurrently; cancellation returns a handle.
- Retry failed tasks up to N times with backoff (optional); graceful shutdown.
- No busy-waiting: the dispatcher sleeps until the next task is due, but wakes early when an earlier task is added.

## 2. Model

```mermaid
classDiagram
  class TaskScheduler {
    -PriorityQueue~ScheduledTask~ queue
    -ExecutorService workers
    -Thread dispatcher
    +schedule(Runnable r, Duration d) TaskHandle
    +scheduleAtFixedRate(...) TaskHandle
    +scheduleWithFixedDelay(...) TaskHandle
    +shutdown()
  }
  class ScheduledTask {
    -long id
    -long nextRunNanos
    -Runnable action
    -Kind kind
    -long periodNanos
    -boolean cancelled
  }
  class TaskHandle { +cancel() boolean }
  TaskScheduler o-- ScheduledTask
  TaskHandle --> ScheduledTask
```

- A **min-heap by next run time** holds pending tasks.
- One **dispatcher thread** waits on a `Condition` until the head is due (`awaitNanos(head.time − now)`), pops it, and hands it to the worker pool.
- Recurring tasks are re-inserted with their next time: fixed-rate = previous scheduled time + period; fixed-delay = completion time + delay.

## 3. Code

```java
public final class TaskScheduler implements AutoCloseable {
    enum Kind { ONCE, FIXED_RATE, FIXED_DELAY }

    static final class ScheduledTask {
        final long id; final Runnable action; final Kind kind; final long periodNanos; final int maxRetries;
        volatile long nextRun; volatile boolean cancelled; int attempts;
        ScheduledTask(long id, Runnable a, Kind k, long first, long period, int maxRetries) {
            this.id = id; action = a; kind = k; nextRun = first; periodNanos = period; this.maxRetries = maxRetries;
        }
    }

    public record TaskHandle(ScheduledTask task) { public void cancel() { task.cancelled = true; } }

    private final PriorityQueue<ScheduledTask> queue =
        new PriorityQueue<>(Comparator.<ScheduledTask>comparingLong(t -> t.nextRun).thenComparingLong(t -> t.id));
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition changed = lock.newCondition();
    private final ExecutorService workers;
    private final Thread dispatcher;
    private final AtomicLong ids = new AtomicLong();
    private volatile boolean running = true;

    public TaskScheduler(int workerThreads) {
        workers = Executors.newFixedThreadPool(workerThreads);
        dispatcher = Thread.ofPlatform().name("scheduler-dispatcher").start(this::dispatchLoop);
    }

    public TaskHandle schedule(Runnable r, Duration delay) { return add(r, Kind.ONCE, delay, Duration.ZERO, 0); }
    public TaskHandle scheduleWithRetry(Runnable r, Duration delay, int maxRetries) { return add(r, Kind.ONCE, delay, Duration.ZERO, maxRetries); }
    public TaskHandle scheduleAtFixedRate(Runnable r, Duration initial, Duration period) { return add(r, Kind.FIXED_RATE, initial, period, 0); }
    public TaskHandle scheduleWithFixedDelay(Runnable r, Duration initial, Duration delay) { return add(r, Kind.FIXED_DELAY, initial, delay, 0); }

    private TaskHandle add(Runnable r, Kind k, Duration initial, Duration period, int retries) {
        if (!running) throw new RejectedExecutionException("Scheduler is shut down");
        ScheduledTask t = new ScheduledTask(ids.incrementAndGet(), r, k, System.nanoTime() + initial.toNanos(), period.toNanos(), retries);
        enqueue(t);
        return new TaskHandle(t);
    }
    private void enqueue(ScheduledTask t) {
        lock.lock();
        try { queue.add(t); changed.signal(); }                       // wake dispatcher: the new task may be earliest
        finally { lock.unlock(); }
    }

    private void dispatchLoop() {
        while (running) {
            ScheduledTask due;
            lock.lock();
            try {
                while (running && (queue.isEmpty() || queue.peek().nextRun > System.nanoTime())) {
                    if (queue.isEmpty()) changed.await();
                    else changed.awaitNanos(queue.peek().nextRun - System.nanoTime());
                }
                if (!running) return;
                due = queue.poll();
            } catch (InterruptedException e) { return; }
            finally { lock.unlock(); }
            if (due.cancelled) continue;
            if (due.kind == Kind.FIXED_RATE) { due.nextRun += due.periodNanos; enqueue(due); }   // next slot regardless of run time
            workers.submit(() -> runTask(due));
        }
    }

    private void runTask(ScheduledTask t) {
        try {
            t.action.run();
            if (t.kind == Kind.FIXED_DELAY && !t.cancelled && running) { t.nextRun = System.nanoTime() + t.periodNanos; enqueue(t); }
        } catch (RuntimeException ex) {
            if (t.kind == Kind.ONCE && t.attempts++ < t.maxRetries && running) {
                t.nextRun = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(50L << t.attempts);   // exponential backoff
                enqueue(t);
            } else System.err.println("Task " + t.id + " failed: " + ex.getMessage());
        }
    }

    @Override public void close() {
        running = false;
        lock.lock(); try { changed.signalAll(); } finally { lock.unlock(); }
        workers.shutdown();
        try { workers.awaitTermination(2, TimeUnit.SECONDS); dispatcher.join(1000); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
}

public class Main {
    public static void main(String[] args) throws Exception {
        long start = System.currentTimeMillis();
        List<String> log = Collections.synchronizedList(new ArrayList<>());
        try (TaskScheduler s = new TaskScheduler(3)) {
            s.schedule(() -> log.add("once@" + (System.currentTimeMillis() - start) / 100 * 100), Duration.ofMillis(300));
            TaskScheduler.TaskHandle tick = s.scheduleAtFixedRate(() -> log.add("tick"), Duration.ofMillis(0), Duration.ofMillis(100));
            AtomicInteger attempts = new AtomicInteger();
            s.scheduleWithRetry(() -> { if (attempts.incrementAndGet() < 3) throw new IllegalStateException("flaky"); log.add("flaky ok after " + attempts.get()); }, Duration.ofMillis(10), 3);
            s.schedule(() -> log.add("early"), Duration.ofMillis(50));             // added later but runs first
            Thread.sleep(550);
            tick.cancel();
            Thread.sleep(150);
        }
        System.out.println(log.stream().filter(e -> !e.equals("tick")).toList() + ", ticks=" + log.stream().filter("tick"::equals).count());
    }
}
```

## 4. Discussion

- **Why a dispatcher + condition:** sleeping until the earliest deadline and being signalled on insert gives precise timing with zero busy-waiting — the same idea as `DelayQueue`/`ScheduledThreadPoolExecutor`.
- **Fixed-rate vs fixed-delay:** fixed-rate keeps a cadence (may overlap if a run takes longer than the period — here runs can overlap on different workers; add a "skip if still running" flag if needed); fixed-delay waits after completion.
- **Cancellation** is lazy (flag checked at dispatch) → O(1); the heap entry is discarded when popped. Java's executor offers `removeOnCancel` for eager removal.
- **Timing source:** `System.nanoTime()` (monotonic) — never wall clock for delays.
- **Extensions:** priorities among tasks due at the same time, cron expressions (compute next run from a parser), persistence (store tasks so they survive restarts → becomes the distributed design), timing wheel for millions of timers (O(1) insert).
