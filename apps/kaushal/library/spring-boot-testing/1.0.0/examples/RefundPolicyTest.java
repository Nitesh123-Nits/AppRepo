package com.example.testing;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RefundPolicyTest {
    private static final Instant NOW = Instant.parse("2027-01-10T10:00:00Z");
    private final RefundPolicy policy = new RefundPolicy(Clock.fixed(NOW, ZoneOffset.UTC), Duration.ofDays(7));

    @ParameterizedTest(name = "paid {0} ago: refundable = {1}")
    @CsvSource({"PT1H, true", "PT167H59M, true", "PT168H, true", "PT168H1S, false"})
    @DisplayName("allows a refund up to and including the seventh day")
    void refundWindow(Duration age, boolean refundable) {
        assertThat(policy.allows(NOW.minus(age))).isEqualTo(refundable);
    }

    @Test
    void rejectsAPaymentFromTheFuture() {
        assertThatThrownBy(() -> policy.allows(NOW.plusSeconds(1)))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("future");
    }

    record RefundPolicy(Clock clock, Duration window) {
        boolean allows(Instant paidAt) {
            Instant now = clock.instant();
            if (paidAt.isAfter(now)) throw new IllegalArgumentException("paidAt is in the future");
            return !paidAt.plus(window).isBefore(now);
        }
    }
}
