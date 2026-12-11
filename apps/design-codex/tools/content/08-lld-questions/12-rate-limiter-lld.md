---
id: rate-limiter-lld
title: Design a Rate Limiter (LLD, in-process)
level: Medium
companies: Google, Amazon, Microsoft, Stripe, Uber, Atlassian, Razorpay, PhonePe
summary: Thread-safe token bucket, sliding window log and sliding window counter limiters behind one interface, keyed per client.
---
The distributed version is in [[rate-limiter]]. Here: clean, thread-safe Java with a pluggable algorithm.

## 1. Requirements

- `allow(clientId)` → true/false; limits configurable per rule (e.g. 10 req/s with bursts of 20).
- Algorithms interchangeable: token bucket, fixed window, sliding window log, sliding window counter.
- Thread-safe under heavy concurrency; memory bounded (idle clients cleaned up).
- Time source injectable for tests.

## 2. Model

```mermaid
classDiagram
  class RateLimiter {
    <<interface>>
    +allow(String key) boolean
  }
  RateLimiter <|.. TokenBucketLimiter
  RateLimiter <|.. SlidingWindowLogLimiter
  RateLimiter <|.. SlidingWindowCounterLimiter
  class RateLimiterFactory { +create(Rule r) RateLimiter }
  class Rule { <<record>> algorithm limit window burst }
  RateLimiterFactory ..> RateLimiter
  RateLimiterFactory --> Rule
```

## 3. Code

```java
public interface RateLimiter { boolean allow(String key); }
public interface TimeSource { long nanos(); }

/** Token bucket: capacity = burst, refilled continuously at `ratePerSec`. */
public final class TokenBucketLimiter implements RateLimiter {
    private static final class Bucket { double tokens; long last; Bucket(double t, long now) { tokens = t; last = now; } }
    private final double capacity, ratePerNano; private final TimeSource time;
    private final ConcurrentHashMap<String, Bucket> buckets = new ConcurrentHashMap<>();

    public TokenBucketLimiter(int capacity, double ratePerSec, TimeSource time) {
        this.capacity = capacity; this.ratePerNano = ratePerSec / 1e9; this.time = time;
    }
    public boolean allow(String key) {
        long now = time.nanos();
        boolean[] allowed = new boolean[1];
        buckets.compute(key, (k, b) -> {                              // atomic per key, no global lock
            if (b == null) b = new Bucket(capacity, now);
            b.tokens = Math.min(capacity, b.tokens + (now - b.last) * ratePerNano);
            b.last = now;
            if (b.tokens >= 1) { b.tokens -= 1; allowed[0] = true; }
            return b;
        });
        return allowed[0];
    }
}

/** Sliding window log: exact, O(limit) memory per key. */
public final class SlidingWindowLogLimiter implements RateLimiter {
    private final int limit; private final long windowNanos; private final TimeSource time;
    private final ConcurrentHashMap<String, Deque<Long>> logs = new ConcurrentHashMap<>();
    public SlidingWindowLogLimiter(int limit, Duration window, TimeSource time) { this.limit = limit; this.windowNanos = window.toNanos(); this.time = time; }
    public boolean allow(String key) {
        long now = time.nanos();
        Deque<Long> log = logs.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (log) {
            while (!log.isEmpty() && now - log.peekFirst() >= windowNanos) log.pollFirst();
            if (log.size() >= limit) return false;
            log.addLast(now); return true;
        }
    }
}

/** Sliding window counter: weighted previous + current fixed window; O(1) memory per key. */
public final class SlidingWindowCounterLimiter implements RateLimiter {
    private static final class Window { long start; int current, previous; }
    private final int limit; private final long windowNanos; private final TimeSource time;
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();
    public SlidingWindowCounterLimiter(int limit, Duration window, TimeSource time) { this.limit = limit; this.windowNanos = window.toNanos(); this.time = time; }
    public boolean allow(String key) {
        long now = time.nanos();
        Window w = windows.computeIfAbsent(key, k -> { Window x = new Window(); x.start = now; return x; });
        synchronized (w) {
            long elapsedWindows = (now - w.start) / windowNanos;
            if (elapsedWindows >= 1) {                                   // roll windows forward
                w.previous = elapsedWindows == 1 ? w.current : 0;
                w.current = 0; w.start += elapsedWindows * windowNanos;
            }
            double weight = 1.0 - (double) (now - w.start) / windowNanos;
            double estimated = w.previous * weight + w.current;
            if (estimated >= limit) return false;
            w.current++; return true;
        }
    }
}

public enum Algorithm { TOKEN_BUCKET, SLIDING_LOG, SLIDING_COUNTER }
public record Rule(Algorithm algorithm, int limit, Duration window, int burst) {}

public final class RateLimiterFactory {
    private final TimeSource time;
    public RateLimiterFactory(TimeSource time) { this.time = time; }
    public RateLimiter create(Rule r) {
        return switch (r.algorithm()) {
            case TOKEN_BUCKET    -> new TokenBucketLimiter(r.burst(), r.limit() / (r.window().toNanos() / 1e9), time);
            case SLIDING_LOG     -> new SlidingWindowLogLimiter(r.limit(), r.window(), time);
            case SLIDING_COUNTER -> new SlidingWindowCounterLimiter(r.limit(), r.window(), time);
        };
    }
}

public class Main {
    public static void main(String[] args) throws Exception {
        AtomicLong fakeNow = new AtomicLong();                          // controllable clock
        TimeSource clock = fakeNow::get;
        RateLimiterFactory f = new RateLimiterFactory(clock);
        for (Algorithm a : Algorithm.values()) {
            RateLimiter rl = f.create(new Rule(a, 5, Duration.ofSeconds(1), 5));
            int ok = 0; for (int i = 0; i < 8; i++) if (rl.allow("user-1")) ok++;
            fakeNow.addAndGet(Duration.ofMillis(1200).toNanos());       // next window
            int ok2 = 0; for (int i = 0; i < 8; i++) if (rl.allow("user-1")) ok2++;
            System.out.println(a + ": burst allowed " + ok + "/8, after 1.2s allowed " + ok2 + "/8");
        }
        // concurrency: 1,000 parallel requests, limit 100 → exactly 100 allowed
        RateLimiter tb = new TokenBucketLimiter(100, 0.0001, System::nanoTime);
        ExecutorService pool = Executors.newFixedThreadPool(16);
        List<Callable<Boolean>> calls = new ArrayList<>();
        for (int i = 0; i < 1000; i++) calls.add(() -> tb.allow("shared"));
        long allowed = pool.invokeAll(calls).stream().filter(fu -> { try { return fu.get(); } catch (Exception e) { return false; } }).count();
        pool.shutdown();
        System.out.println("Concurrent allowed: " + allowed);
    }
}
```

## 4. Discussion

- **Per-key atomicity** with `ConcurrentHashMap.compute` (token bucket) or a per-key monitor (window algorithms) — no global lock, so different clients never contend.
- **Memory:** evict idle keys (a scheduled sweep removing buckets idle for > N windows, or Caffeine with `expireAfterAccess`).
- **Algorithm trade-offs:** token bucket (bursts + steady rate), sliding log (exact, memory-heavy), sliding counter (approximate, O(1)), fixed window (edge bursts).
- **Testing:** inject `TimeSource`; never sleep in tests.
- **Distributed:** the same logic moves into a Redis Lua script — see [[rate-limiter]].
