package io.github.nitesh123nits.penumbra.service.impl;

import io.github.nitesh123nits.penumbra.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Slows password guessing: after {@value #LIMIT} failures an email must wait until the window ends.
 * Held in memory, so each server instance counts separately; use a shared store if you ever run several.
 */
@Component
class LoginGuard {
    static final int LIMIT = 8;
    private static final Duration WINDOW = Duration.ofMinutes(15);
    private static final int MAX_TRACKED = 10_000;

    private record Attempts(int count, Instant until) {}

    private final Clock clock;
    private final Map<String, Attempts> failures = new LinkedHashMap<>(256, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Attempts> eldest) { return size() > MAX_TRACKED; }
    };

    LoginGuard(Clock clock) { this.clock = clock; }

    synchronized void check(String email) {
        Attempts a = failures.get(email);
        if (a != null && a.count() >= LIMIT && clock.instant().isBefore(a.until()))
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_ATTEMPTS", "Too many attempts. Try again in 15 minutes");
    }

    synchronized void failed(String email) {
        Instant now = clock.instant();
        failures.merge(email, new Attempts(1, now.plus(WINDOW)),
                (old, first) -> now.isBefore(old.until()) ? new Attempts(old.count() + 1, old.until()) : first);
    }

    synchronized void succeeded(String email) { failures.remove(email); }
}
