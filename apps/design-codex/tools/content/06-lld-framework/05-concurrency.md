---
id: lld-concurrency
title: Concurrency in LLD Rounds — Making Designs Thread-Safe
summary: Where races hide in LLD problems and the Java tools to fix them: synchronized, locks, atomics, concurrent collections, producer-consumer.
---
Many LLD problems are concurrent by nature: multiple parking gates, many users booking the same seat, parallel balance updates in Splitwise, a rate limiter hit by many threads, a logger written from every thread. Interviewers ask "**is this thread-safe?**" — have a crisp answer.

## Find the shared mutable state

Race conditions only occur where **multiple threads read and write the same state**, typically a **check-then-act** or **read-modify-write** sequence:

```java
// ✘ check-then-act race: two gates can both see the spot free and both assign it
if (spot.isFree()) { spot.assign(vehicle); }

// ✘ read-modify-write race: lost update
balance = balance + amount;
```

## Toolbox

| Tool | Use when | Example |
|---|---|---|
| Immutability | State never changes after construction | Records for value objects, `List.copyOf` |
| `synchronized` method/block | Simple mutual exclusion on one object | `spot.assignIfFree(v)` |
| `ReentrantLock` | Need tryLock/timeouts/fairness/multiple conditions | Booking with `tryLock(100, ms)` |
| `ReadWriteLock` / `StampedLock` | Many readers, few writers | Config cache, in-memory catalog |
| `AtomicInteger/Long/Reference` | Single-variable CAS updates | Counters, ID generator, lock-free state flip |
| `ConcurrentHashMap` | Shared maps; atomic per-key ops (`compute`, `merge`, `putIfAbsent`) | Repositories, rate-limiter buckets per user |
| `BlockingQueue` | Producer–consumer hand-off | Logger, task scheduler, pub-sub |
| `ExecutorService` / virtual threads | Run tasks concurrently with managed threads | Notification sending, parallel jobs |
| `volatile` | Visibility of a flag written by one thread | `running` shutdown flag |

## Patterns for common LLD cases

### Atomic check-then-act on an object

```java
public class ParkingSpot {
    private Vehicle vehicle;                          // guarded by this
    public synchronized boolean assignIfFree(Vehicle v) {
        if (vehicle != null) return false;
        vehicle = v;
        return true;
    }
    public synchronized Vehicle release() { Vehicle v = vehicle; vehicle = null; return v; }
}
```

Lock **the smallest object that owns the invariant** (the spot), not the whole parking lot — gates contend only when they pick the same spot.

### Lock-free state transition with CAS

```java
enum SeatState { AVAILABLE, HELD, BOOKED }
final class Seat {
    private final AtomicReference<SeatState> state = new AtomicReference<>(SeatState.AVAILABLE);
    boolean hold() { return state.compareAndSet(SeatState.AVAILABLE, SeatState.HELD); }
    boolean book() { return state.compareAndSet(SeatState.HELD, SeatState.BOOKED); }
}
```

### Multiple resources at once — avoid deadlock

Booking seats A3 and A4 together: acquire locks **in a global order** (sort seat ids), or use `tryLock` with timeout and back off.

```java
List<Seat> sorted = seats.stream().sorted(Comparator.comparing(Seat::id)).toList();
sorted.forEach(s -> s.lock().lock());
try {
    if (sorted.stream().allMatch(Seat::isAvailable)) sorted.forEach(Seat::hold);
    else throw new SeatUnavailableException();
} finally {
    sorted.reversed().forEach(s -> s.lock().unlock());    // List.reversed() needs Java 21
}
```

### Per-key atomic updates

```java
Map<String, Long> balances = new ConcurrentHashMap<>();
balances.merge(userId, amount, Long::sum);          // atomic per key, no external lock
```

### Producer–consumer

```java
BlockingQueue<LogEvent> queue = new LinkedBlockingQueue<>(10_000);
// producers: queue.offer(event)  (drop or block when full = backpressure policy)
// consumer thread:
while (running) { LogEvent e = queue.poll(100, TimeUnit.MILLISECONDS); if (e != null) sink.write(e); }
```

## Deadlock, livelock, starvation

- **Deadlock** needs: mutual exclusion, hold-and-wait, no preemption, circular wait. Break circular wait with lock ordering; break hold-and-wait with `tryLock` + release.
- **Livelock:** threads keep retrying and backing off in sync → add jitter.
- **Starvation:** unfair locks under heavy contention → fair locks or queues.

## What to say in the interview

1. Identify the shared state and the critical sections ("assigning a spot is a check-then-act on the spot").
2. Choose the narrowest mechanism ("synchronized on the spot / CAS on seat state / ConcurrentHashMap.compute per user").
3. Mention ordering to avoid deadlocks when locking multiple objects.
4. Note the distributed version: in a real multi-instance service the same invariant needs a **DB conditional update or a distributed lock** — see [[distributed-locking]].
