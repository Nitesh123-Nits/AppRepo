package com.example.modernjava;

import java.util.List;
import java.util.Objects;

public sealed interface PaymentResult {
    record Captured(String providerReference, long amountMinor) implements PaymentResult {}
    record Declined(String reason) implements PaymentResult {}
    /** The provider did not answer. Money may or may not have moved. */
    record Unknown(String idempotencyKey) implements PaymentResult {}

    /** No default branch: adding a case above stops this from compiling until it is handled. */
    static String nextStep(PaymentResult result) {
        return switch (result) {
            case Captured(String reference, long amount) when amount == 0 -> "verify card only, ref " + reference;
            case Captured c -> "ship, ref " + c.providerReference();
            case Declined(String reason) -> "ask for another card: " + reason;
            case Unknown(String key) -> "query the provider with key " + key + ", do not charge again";
        };
    }

    /** A record is shallowly immutable, so the list is copied. */
    record Batch(String id, List<PaymentResult> results) {
        public Batch {
            Objects.requireNonNull(id, "id");
            results = List.copyOf(results);
        }
    }
}
