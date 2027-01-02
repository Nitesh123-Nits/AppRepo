package com.example.investing;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Objects;

/** Something we learned about an order, from a webhook, a status enquiry, a file or our own worker. */
public sealed interface OrderEvent {

    record PaymentConfirmed(String paymentId, long amountMinor, String currency) implements OrderEvent {
        public PaymentConfirmed {
            Objects.requireNonNull(paymentId, "paymentId");
            Objects.requireNonNull(currency, "currency");
        }
    }

    record PaymentFailed(String paymentId) implements OrderEvent { }

    record Expired() implements OrderEvent { }

    /** Our worker is about to call the provider. Call it only if this event was APPLIED and committed. */
    record PlacementStarted() implements OrderEvent { }

    record PlacementAccepted() implements OrderEvent { }

    record PlacementRejected() implements OrderEvent { }

    /** @param chargesMinor duty and charges taken from the order amount before units were bought */
    record Allotted(BigDecimal units, BigDecimal price, long chargesMinor, LocalDate tradeDate)
            implements OrderEvent {
        public Allotted {
            Objects.requireNonNull(tradeDate, "tradeDate");
            if (units.signum() <= 0 || price.signum() <= 0 || chargesMinor < 0) {
                throw new IllegalArgumentException("units and price must be positive, charges not negative");
            }
        }
    }

    record RefundConfirmed() implements OrderEvent { }
}
