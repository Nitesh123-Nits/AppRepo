---
name: java-concurrency
description: "Guides correct concurrent Java - thread safety, executors, CompletableFuture, virtual threads, locks, cancellation and testing of races. Use when writing or reviewing multithreaded code, sizing thread pools, adopting virtual threads, or debugging races and deadlocks."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Java Concurrency and Virtual Threads

## Purpose

Write concurrent code whose correctness can be argued from the code, not from the fact that tests passed.

## Scope

Covers concurrency inside one JVM. Coordination between instances needs the database, a queue or a lock service.

## When to use

- Work runs in parallel, or state is shared between threads.
- Choosing between platform threads, virtual threads and asynchronous code.

## When not to use

- When a database constraint or conditional update would settle the race. It also works across instances.
- When a sequential version is fast enough.

## Prerequisites

- Java 21 for virtual threads. Java 24 or later if `synchronized` blocks wrap blocking I/O.

## Core principles

- First share nothing, then share immutable data, and only then share mutable state with a lock.
- Every queue, pool and wait has a limit.
- Each thread has an owner that starts it, stops it and sees its errors.

## Mandatory engineering rules

1. For each mutable field that threads share, name the lock or atomic that guards it, and use it for every read and write.
2. Keep check-then-act in one atomic step: `computeIfAbsent`, `merge`, `compareAndSet`, or one lock around both parts.
3. Never call a remote service, a callback or unknown code while holding a lock.
4. When two locks are needed, always take them in one global order.
5. Create executors with a bounded queue, named threads and an explicit rejection policy. Do not use `Executors.newCachedThreadPool()` or an unbounded queue for incoming work.
6. Shut executors down. From Java 19 `ExecutorService` is `AutoCloseable`, so try-with-resources waits for the tasks.
7. Use virtual threads for blocking I/O, one per task, and never pool them. Limit access to scarce resources with a `Semaphore`.
8. Do not use virtual threads for CPU-bound work. Use a platform pool of about one thread per core.
9. Pass your own executor to `CompletableFuture.supplyAsync`. The default is the common pool.
10. Put a timeout on every `get`, `join`, lock attempt and future (`orTimeout`).
11. On `InterruptedException`, stop and propagate it, or restore the flag with `Thread.currentThread().interrupt()`.
12. Look at every result. An exception in a submitted task is silent until someone calls `get`.
13. Remove `ThreadLocal` values in `finally` on pooled threads.

## Recommended implementation patterns

- Size a pool for blocking calls as calls per second × seconds per call, then add headroom and check it under load.
- Scatter and gather: submit, collect with a shared deadline, cancel the rest on failure.
- `ConcurrentHashMap` for caches with a size limit in front, or a real cache library.
- `volatile` for a single flag or a reference to an immutable object, and nothing more.

## Project structure

```
config/ExecutorConfig.java   # all pools in one place, with names, limits and metrics
```

## Naming conventions

- Name threads after the work: `pricing-1`, `pricing-2`. Thread dumps become readable.
- Document a class as `Thread-safe`, `Immutable` or `Confined to one thread` in its Javadoc.

## Security requirements

- Unbounded work from a request is a denial-of-service risk. Reject early with 429 or 503.
- Security and tenant context do not follow a task to another thread by themselves. Pass them explicitly.

## Performance considerations

- More threads than the database pool has connections only moves the queue.
- Measure contention with Java Flight Recorder before you replace locks with lock-free code.

## Testing requirements

- Start N threads together with a latch, repeat many times, and assert the invariant, not the timing.
- Test cancellation, timeout and rejection, not only success.
- Use jcstress for hand-written lock-free code.

## Anti-patterns

- Double-checked locking without `volatile`.
- `Thread.sleep` used for coordination in code or tests.
- Blocking inside a callback that runs on the common pool.
- `synchronized` on a `String`, a boxed number or a public object.

## Code examples

- [`examples/BoundedFanOut.java`](examples/BoundedFanOut.java): Parallel blocking calls with a concurrency limit, one deadline and no leaked tasks.

## Implementation checklist

- [ ] Each shared mutable field has a named guard.
- [ ] Every pool and queue is bounded, and rejection is handled.
- [ ] Every wait has a timeout.
- [ ] Task failures reach a log or a caller.
- [ ] No remote call happens while a lock is held.

## Definition of Done

- A reviewer can state why each race cannot happen.
- Under overload the service rejects work and recovers by itself.

## References

- [Virtual threads (JEP 444)](https://openjdk.org/jeps/444)
- [Synchronize virtual threads without pinning (JEP 491)](https://openjdk.org/jeps/491)
- [java.util.concurrent](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/package-summary.html)
