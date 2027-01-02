package com.example.cleancode;

import java.time.Clock;
import java.time.Instant;
import java.util.Objects;

/** A discount that is valid until a moment in time. An invalid coupon cannot be constructed. */
public record Coupon(String code, int percentOff, Instant expiresAt) {
    private static final int MAX_PERCENT = 70;

    public Coupon {
        Objects.requireNonNull(expiresAt, "expiresAt");
        if (code == null || code.isBlank()) throw new IllegalArgumentException("code must not be blank");
        if (percentOff < 1 || percentOff > MAX_PERCENT)
            throw new IllegalArgumentException("percentOff must be between 1 and " + MAX_PERCENT);
    }

    public boolean isExpired(Clock clock) {
        return !clock.instant().isBefore(expiresAt);
    }

    /** Rounds the discount down, so the shop never gives away more than the advertised percentage. */
    public long discountMinorUnits(long subtotalMinorUnits, Clock clock) {
        if (subtotalMinorUnits <= 0) return 0;
        if (isExpired(clock)) return 0;
        return Math.multiplyExact(subtotalMinorUnits, percentOff) / 100;
    }
}
