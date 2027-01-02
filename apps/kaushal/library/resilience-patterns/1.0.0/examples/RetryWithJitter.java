package com.example.resilience;

import java.time.Duration;
import java.util.concurrent.Callable;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Predicate;

/** Use only for calls that are safe to repeat. */
public final class RetryWithJitter {
    private final int maxAttempts;
    private final Duration baseDelay;
    private final Duration maxDelay;
    private final Predicate<Exception> mayPass;

    public RetryWithJitter(int maxAttempts, Duration baseDelay, Duration maxDelay, Predicate<Exception> mayPass) {
        if (maxAttempts < 1) throw new IllegalArgumentException("maxAttempts must be at least 1");
        this.maxAttempts = maxAttempts;
        this.baseDelay = baseDelay;
        this.maxDelay = maxDelay;
        this.mayPass = mayPass;
    }

    public <T> T call(Callable<T> action, Duration budget) throws Exception {
        long deadline = System.nanoTime() + budget.toNanos();
        for (int attempt = 1; ; attempt++) {
            try {
                return action.call();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw e;
            } catch (Exception e) {
                long delay = jitteredMillis(attempt);
                boolean outOfTime = System.nanoTime() + Duration.ofMillis(delay).toNanos() >= deadline;
                if (attempt >= maxAttempts || outOfTime || !mayPass.test(e)) throw e;
                Thread.sleep(delay);
            }
        }
    }

    /** Full jitter: anywhere between zero and the exponential cap, so clients do not retry in step. */
    private long jitteredMillis(int attempt) {
        long cap = Math.min(maxDelay.toMillis(), baseDelay.toMillis() << Math.min(attempt - 1, 20));
        return ThreadLocalRandom.current().nextLong(cap + 1);
    }
}
