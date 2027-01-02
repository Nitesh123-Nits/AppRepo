package com.example.ledger;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Currency;
import java.util.List;
import java.util.Objects;

public record Money(long minor, Currency currency) implements Comparable<Money> {
    public Money {
        Objects.requireNonNull(currency, "currency");
    }

    /** Fails on "10.005" INR instead of rounding silently. */
    public static Money parse(String amount, String currencyCode) {
        Currency currency = Currency.getInstance(currencyCode);
        return new Money(new BigDecimal(amount).movePointRight(currency.getDefaultFractionDigits()).longValueExact(), currency);
    }

    public Money plus(Money other) { return new Money(Math.addExact(minor, same(other).minor), currency); }
    public Money minus(Money other) { return new Money(Math.subtractExact(minor, same(other).minor), currency); }

    /** The first parts get one extra minor unit each, so the parts always add up to this amount. */
    public List<Money> split(int parts) {
        if (parts < 1) throw new IllegalArgumentException("parts must be positive");
        if (minor < 0) throw new IllegalArgumentException("split the positive amount and negate the parts");
        long share = minor / parts;
        long remainder = minor % parts;
        List<Money> result = new ArrayList<>(parts);
        for (int i = 0; i < parts; i++) result.add(new Money(share + (i < remainder ? 1 : 0), currency));
        return List.copyOf(result);
    }

    @Override
    public int compareTo(Money other) { return Long.compare(minor, same(other).minor); }

    private Money same(Money other) {
        if (!currency.equals(other.currency)) throw new IllegalArgumentException("Cannot combine " + currency + " with " + other.currency);
        return other;
    }
}
