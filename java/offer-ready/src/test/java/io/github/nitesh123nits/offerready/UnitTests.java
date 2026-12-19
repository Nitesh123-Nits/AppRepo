package io.github.nitesh123nits.offerready;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.nitesh123nits.offerready.ai.AiService;
import io.github.nitesh123nits.offerready.ai.UserRateLimiter;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Fast unit tests for logic that doesn't need a Spring context. */
class UnitTests {

    /** A clock the test can move forward. */
    static final class MutableClock extends Clock {
        final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-19T10:00:00Z"));
        public ZoneOffset getZone() { return ZoneOffset.UTC; }
        public Clock withZone(java.time.ZoneId zone) { return this; }
        public Instant instant() { return now.get(); }
        void advance(Duration d) { now.updateAndGet(i -> i.plus(d)); }
    }

    @Test
    void rateLimiterAllowsBurstThenRefillsOverTime() {
        MutableClock clock = new MutableClock();
        UserRateLimiter limiter = new UserRateLimiter(3, clock);
        assertThat(limiter.tryAcquire(1)).isTrue();
        assertThat(limiter.tryAcquire(1)).isTrue();
        assertThat(limiter.tryAcquire(1)).isTrue();
        assertThat(limiter.tryAcquire(1)).isFalse();          // burst exhausted
        assertThat(limiter.tryAcquire(2)).isTrue();           // other users unaffected
        clock.advance(Duration.ofMinutes(20));                 // 3/hour → one token every 20 minutes
        assertThat(limiter.tryAcquire(1)).isTrue();
        assertThat(limiter.tryAcquire(1)).isFalse();
    }

    @Test
    void rateLimiterRejectsNonPositiveRate() {
        assertThatThrownBy(() -> new UserRateLimiter(0, Clock.systemUTC())).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void aiReplyParsingHandlesJsonWrappedInTextAndClampsRating() {
        AiService ai = new AiService(null, null, null, null, new ObjectMapper());
        AiService.Evaluation e = invokeParse(ai, "Here you go:\n{\"feedback\":\"Good on buckets, missed treeify.\",\"suggestedRating\":7,\"followUpQuestion\":\"Why power of two?\"}");
        assertThat(e.feedback()).contains("treeify");
        assertThat(e.suggestedRating()).isEqualTo(4);
        assertThat(e.followUpQuestion()).isEqualTo("Why power of two?");
    }

    @Test
    void aiReplyParsingFallsBackToRawText() {
        AiService ai = new AiService(null, null, null, null, new ObjectMapper());
        AiService.Evaluation e = invokeParse(ai, "Not JSON at all");
        assertThat(e.feedback()).isEqualTo("Not JSON at all");
        assertThat(e.suggestedRating()).isZero();
        assertThat(e.followUpQuestion()).isNull();
    }

    private static AiService.Evaluation invokeParse(AiService ai, String text) {
        try {
            var m = AiService.class.getDeclaredMethod("parse", String.class);
            m.setAccessible(true);
            return (AiService.Evaluation) m.invoke(ai, text);
        } catch (ReflectiveOperationException e) {
            throw new AssertionError(e);
        }
    }
}
