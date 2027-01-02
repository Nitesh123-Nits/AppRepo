package com.example.investing;

import static com.example.investing.OrderStatus.ALLOTTED;
import static com.example.investing.OrderStatus.CREATED;
import static com.example.investing.OrderStatus.EXPIRED;
import static com.example.investing.OrderStatus.PAID;
import static com.example.investing.OrderStatus.PAYMENT_FAILED;
import static com.example.investing.OrderStatus.PLACED;
import static com.example.investing.OrderStatus.PLACING;
import static com.example.investing.OrderStatus.REFUNDED;
import static com.example.investing.OrderStatus.REFUND_PENDING;

/**
 * What an event does to an order. Three outcomes, because "not applied" has two very different
 * meanings: old news, or a contradiction that a person has to look at.
 */
public record Transition(Outcome outcome, OrderStatus to) {

    public enum Outcome { APPLIED, IGNORED, CONFLICT }

    /** @param knownPaymentId the payment already accepted for this order, or null */
    static Transition of(OrderStatus from, OrderEvent event, String knownPaymentId) {
        return switch (event) {
            case OrderEvent.PaymentConfirmed e -> switch (from) {
                case CREATED -> apply(PAID);
                // The money arrived after we gave up. The investor is owed it back.
                case PAYMENT_FAILED, EXPIRED -> apply(REFUND_PENDING);
                // A different payment id means that the investor paid twice.
                default -> e.paymentId().equals(knownPaymentId) ? ignore(from) : conflict(from);
            };
            case OrderEvent.PaymentFailed e -> switch (from) {
                case CREATED -> apply(PAYMENT_FAILED);
                case PAYMENT_FAILED, EXPIRED -> ignore(from);
                // An earlier failed attempt is old news. The accepted payment failing is not.
                default -> knownPaymentId != null && knownPaymentId.equals(e.paymentId())
                        ? conflict(from) : ignore(from);
            };
            case OrderEvent.Expired e -> from == CREATED ? apply(EXPIRED) : ignore(from);
            case OrderEvent.PlacementStarted e -> from == PAID ? apply(PLACING) : ignore(from);
            case OrderEvent.PlacementAccepted e -> switch (from) {
                case PLACING -> apply(PLACED);
                case PLACED, ALLOTTED -> ignore(from);
                default -> conflict(from);
            };
            // Allotment can overtake the acknowledgement, so PLACING is a valid start.
            case OrderEvent.Allotted e -> switch (from) {
                case PLACING, PLACED -> apply(ALLOTTED);
                case ALLOTTED -> ignore(from);
                default -> conflict(from);
            };
            case OrderEvent.PlacementRejected e -> switch (from) {
                case PLACING, PLACED -> apply(REFUND_PENDING);
                case REFUND_PENDING, REFUNDED -> ignore(from);
                default -> conflict(from);
            };
            case OrderEvent.RefundConfirmed e -> switch (from) {
                case REFUND_PENDING -> apply(REFUNDED);
                case REFUNDED -> ignore(from);
                default -> conflict(from);
            };
        };
    }

    static Transition conflict(OrderStatus status) {
        return new Transition(Outcome.CONFLICT, status);
    }

    private static Transition apply(OrderStatus to) {
        return new Transition(Outcome.APPLIED, to);
    }

    private static Transition ignore(OrderStatus status) {
        return new Transition(Outcome.IGNORED, status);
    }
}
