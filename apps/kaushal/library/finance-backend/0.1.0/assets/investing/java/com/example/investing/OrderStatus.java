package com.example.investing;

public enum OrderStatus {
    /** Waiting for the investor to pay. */
    CREATED,
    PAYMENT_FAILED,
    EXPIRED,
    /** Money received, provider not called yet. */
    PAID,
    /** The provider call has started and its result is not known. Never retry blindly from here. */
    PLACING,
    /** The provider accepted the order. No units exist yet. */
    PLACED,
    ALLOTTED,
    REFUND_PENDING,
    REFUNDED
}
