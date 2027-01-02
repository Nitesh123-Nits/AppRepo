package com.example.ledger;

import java.util.Objects;
import java.util.UUID;

/** One leg of a journal. The amount is always positive minor units; the side carries the direction. */
public record PostingLine(UUID accountId, Side side, long amountMinor, String currency) {

    public PostingLine {
        Objects.requireNonNull(accountId, "accountId");
        Objects.requireNonNull(side, "side");
        Objects.requireNonNull(currency, "currency");
        if (amountMinor <= 0) {
            throw new IllegalArgumentException("amountMinor must be positive");
        }
    }
}
