package com.example.parcels;

public enum ScanType {
    PICKED_UP, ARRIVED_AT_HUB, OUT_FOR_DELIVERY, ATTEMPT_FAILED, DELIVERED, RETURN_STARTED, RETURNED,
    DECLARED_LOST;

    /** These say that the parcel changed hands, so they name the new holder. */
    boolean isHandover() {
        return this == PICKED_UP || this == ARRIVED_AT_HUB || this == OUT_FOR_DELIVERY;
    }
}
