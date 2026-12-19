package io.github.nitesh123nits.offerready.ai;

import java.time.Clock;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Per-user token bucket: {@code capacity} requests, refilled continuously at capacity per hour.
 * In-memory is enough for a single instance; a multi-instance deployment would move the buckets to Redis.
 */
public class UserRateLimiter {

    private static final class Bucket {
        double tokens;
        long lastMillis;
        Bucket(double tokens, long now) { this.tokens = tokens; this.lastMillis = now; }
    }

    private final int capacity;
    private final double refillPerMilli;
    private final Clock clock;
    private final ConcurrentHashMap<Long, Bucket> buckets = new ConcurrentHashMap<>();

    public UserRateLimiter(int perHour, Clock clock) {
        if (perHour < 1) throw new IllegalArgumentException("perHour must be positive");
        this.capacity = perHour;
        this.refillPerMilli = perHour / 3_600_000.0;
        this.clock = clock;
    }

    public boolean tryAcquire(long userId) {
        long now = clock.millis();
        Bucket b = buckets.computeIfAbsent(userId, k -> new Bucket(capacity, now));
        synchronized (b) {
            b.tokens = Math.min(capacity, b.tokens + (now - b.lastMillis) * refillPerMilli);
            b.lastMillis = now;
            if (b.tokens >= 1) {
                b.tokens -= 1;
                return true;
            }
            return false;
        }
    }
}
