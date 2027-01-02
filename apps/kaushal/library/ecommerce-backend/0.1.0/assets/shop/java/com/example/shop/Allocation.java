package com.example.shop;

import java.math.BigInteger;

/** Splits amounts into whole minor units without losing or inventing any. */
final class Allocation {

    private Allocation() { }

    /**
     * Splits {@code amount} in proportion to {@code weights}, by running total: each share is the
     * difference between two rounded cumulative values, so the shares always add up, and no share
     * exceeds its weight as long as the amount does not exceed the total weight.
     */
    static long[] split(long amount, long[] weights) {
        long totalWeight = 0;
        for (long weight : weights) {
            totalWeight = Math.addExact(totalWeight, weight);
        }
        long[] shares = new long[weights.length];
        long weightSoFar = 0;
        for (int i = 0; i < weights.length; i++) {
            long before = portion(amount, weightSoFar, totalWeight);
            weightSoFar += weights[i];
            shares[i] = portion(amount, weightSoFar, totalWeight) - before;
        }
        return shares;
    }

    /** amount x part / whole, rounded down, without overflow. */
    static long portion(long amount, long part, long whole) {
        return BigInteger.valueOf(amount).multiply(BigInteger.valueOf(part))
                .divide(BigInteger.valueOf(whole)).longValueExact();
    }
}
