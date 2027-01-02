package com.example.parcels;

public enum ParcelStatus {
    CREATED, IN_TRANSIT, AT_HUB, OUT_FOR_DELIVERY, ATTEMPT_FAILED, DELIVERED, RETURNING, RETURNED, LOST;

    boolean isFinished() {
        return this == DELIVERED || this == RETURNED;
    }

    /**
     * The status after an event, or null when the event contradicts this status. It is lenient about
     * scans that were skipped, because people forget them, and strict about finished parcels.
     */
    ParcelStatus after(ScanType type) {
        if (isFinished()) {
            return null;
        }
        return switch (type) {
            case PICKED_UP -> this == RETURNING ? RETURNING : IN_TRANSIT;
            // A lost parcel that is scanned has been found.
            case ARRIVED_AT_HUB -> this == RETURNING ? RETURNING : AT_HUB;
            case OUT_FOR_DELIVERY -> this == RETURNING ? null : OUT_FOR_DELIVERY;
            case ATTEMPT_FAILED -> this == OUT_FOR_DELIVERY || this == ATTEMPT_FAILED ? ATTEMPT_FAILED : null;
            case DELIVERED -> this == OUT_FOR_DELIVERY || this == ATTEMPT_FAILED ? DELIVERED : null;
            case RETURN_STARTED -> this == CREATED ? null : RETURNING;
            case RETURNED -> this == RETURNING ? RETURNED : null;
            case DECLARED_LOST -> LOST;
        };
    }
}
