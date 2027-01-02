package com.example.parcels;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * Something that happened to a parcel, reported by a device, a hub or a partner.
 *
 * @param eventId        made once when it happened, and reused on every upload
 * @param occurredAt     the device's time, which can be wrong
 * @param holder         who has the parcel now, for handovers
 * @param receivedFrom   who gave it to them, if known; a difference from our record needs review
 * @param proof          reference to the photo, code or signature; required for a delivery
 * @param collectedMinor cash taken at the door
 */
public record Scan(UUID parcelId, String source, String eventId, ScanType type, Instant occurredAt,
                   String holder, String receivedFrom, String proof, long collectedMinor) {

    public Scan {
        Objects.requireNonNull(parcelId, "parcelId");
        Objects.requireNonNull(source, "source");
        Objects.requireNonNull(eventId, "eventId");
        Objects.requireNonNull(occurredAt, "occurredAt");
        if (type.isHandover() && holder == null) {
            throw new IllegalArgumentException(type + " needs a holder");
        }
        if (type == ScanType.DELIVERED && (proof == null || proof.isBlank())) {
            throw new IllegalArgumentException("a delivery needs proof");
        }
        if (collectedMinor < 0 || (collectedMinor > 0 && type != ScanType.DELIVERED)) {
            throw new IllegalArgumentException("cash is collected on delivery only");
        }
    }
}
