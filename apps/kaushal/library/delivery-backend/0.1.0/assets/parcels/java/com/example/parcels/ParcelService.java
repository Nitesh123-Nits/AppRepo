package com.example.parcels;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/**
 * Turns scans into the state of a parcel. Scans arrive late, twice and in any order, because couriers
 * work offline. All of them are kept; only the newest sensible one moves the parcel.
 */
public class ParcelService {

    public enum Outcome { APPLIED, LATE, CONFLICT, DUPLICATE }

    /** @param needsReview someone has to look, even if the scan was applied */
    public record Result(Outcome outcome, ParcelStatus status, boolean needsReview) { }

    private static final Duration CLOCK_TOLERANCE = Duration.ofMinutes(5);
    private static final String COURIER = "COURIER:";

    private final JdbcClient jdbc;

    public ParcelService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Registers a parcel, or returns the existing one when the client repeats its request. */
    @Transactional
    public UUID create(String clientId, String reference, long codMinor) {
        UUID id = UUID.randomUUID();
        int inserted = jdbc.sql("""
                        INSERT INTO parcel (id, client_id, reference, cod_minor) VALUES (:id, :client, :reference, :cod)
                        ON CONFLICT (client_id, reference) DO NOTHING""")
                .param("id", id).param("client", clientId).param("reference", reference).param("cod", codMinor)
                .update();
        if (inserted == 1) {
            return id;
        }
        return jdbc.sql("""
                        SELECT id FROM parcel
                        WHERE client_id = :client AND reference = :reference AND cod_minor = :cod""")
                .param("client", clientId).param("reference", reference).param("cod", codMinor)
                .query(UUID.class).optional()
                .orElseThrow(() -> new IllegalStateException("reference was already used for a different parcel"));
    }

    @Transactional
    public Result record(Scan scan, Instant receivedAt) {
        Parcel parcel = jdbc.sql("""
                        SELECT status, holder, cod_minor, last_event_at FROM parcel WHERE id = :id FOR UPDATE""")
                .param("id", scan.parcelId())
                .query((rs, n) -> new Parcel(ParcelStatus.valueOf(rs.getString("status")), rs.getString("holder"),
                        rs.getLong("cod_minor"), Optional.ofNullable(rs.getObject("last_event_at", OffsetDateTime.class))
                        .map(OffsetDateTime::toInstant).orElse(Instant.MIN)))
                .optional()
                .orElseThrow(() -> new IllegalArgumentException("no parcel " + scan.parcelId()));
        boolean known = jdbc.sql("""
                        SELECT EXISTS (SELECT 1 FROM parcel_event
                                       WHERE source = :source AND event_id = :event AND parcel_id = :parcel)""")
                .param("source", scan.source()).param("event", scan.eventId()).param("parcel", scan.parcelId())
                .query(Boolean.class).single();
        if (known) {
            return new Result(Outcome.DUPLICATE, parcel.status(), false);
        }

        // A device clock that runs ahead would make every later scan look late.
        Instant occurredAt = scan.occurredAt().isAfter(receivedAt.plus(CLOCK_TOLERANCE)) ? receivedAt : scan.occurredAt();
        ParcelStatus next = parcel.status().after(scan.type());
        String courierId = parcel.holder().startsWith(COURIER) ? parcel.holder().substring(COURIER.length()) : null;

        Outcome outcome;
        if (occurredAt.isBefore(parcel.lastEventAt())) {
            // An old position is history. An old delivery contradicts what we believed since.
            boolean decisive = scan.type() == ScanType.DELIVERED || scan.type() == ScanType.RETURNED;
            outcome = decisive ? Outcome.CONFLICT : Outcome.LATE;
        } else if (next == null || (scan.type() == ScanType.DELIVERED && courierId == null)) {
            outcome = Outcome.CONFLICT;
        } else {
            outcome = Outcome.APPLIED;
        }
        boolean gap = scan.receivedFrom() != null && !scan.receivedFrom().equals(parcel.holder());
        boolean wrongCash = scan.type() == ScanType.DELIVERED && scan.collectedMinor() != parcel.codMinor();
        boolean needsReview = outcome == Outcome.CONFLICT || (outcome == Outcome.APPLIED && (gap || wrongCash));

        jdbc.sql("""
                        INSERT INTO parcel_event (parcel_id, source, event_id, type, occurred_at, received_at, holder,
                                                  proof, outcome, needs_review)
                        VALUES (:parcel, :source, :event, :type, :occurred, :received, :holder, :proof, :outcome, :review)""")
                .param("parcel", scan.parcelId()).param("source", scan.source()).param("event", scan.eventId())
                .param("type", scan.type().name()).param("occurred", utc(occurredAt)).param("received", utc(receivedAt))
                .param("holder", scan.holder(), java.sql.Types.VARCHAR).param("proof", scan.proof(), java.sql.Types.VARCHAR)
                .param("outcome", outcome.name()).param("review", needsReview)
                .update();
        if (scan.type() == ScanType.ATTEMPT_FAILED) {
            // Counted even when it arrives late: the courier did go there.
            jdbc.sql("UPDATE parcel SET attempts = attempts + 1 WHERE id = :id").param("id", scan.parcelId()).update();
        }
        if (outcome != Outcome.APPLIED) {
            return new Result(outcome, parcel.status(), needsReview);
        }

        String holder = switch (scan.type()) {
            case PICKED_UP, ARRIVED_AT_HUB, OUT_FOR_DELIVERY -> scan.holder();
            case DELIVERED -> "RECIPIENT";
            case RETURNED -> "SENDER";
            case ATTEMPT_FAILED, RETURN_STARTED, DECLARED_LOST -> parcel.holder();
        };
        jdbc.sql("UPDATE parcel SET status = :status, holder = :holder, last_event_at = :at WHERE id = :id")
                .param("status", next.name()).param("holder", holder).param("at", utc(occurredAt))
                .param("id", scan.parcelId()).update();
        if (scan.type() == ScanType.DELIVERED && parcel.codMinor() > 0) {
            // The courier owes the full amount. A shortfall is a review case, not a smaller debt.
            jdbc.sql("""
                            INSERT INTO cod_collection (parcel_id, courier_id, due_minor, collected_minor)
                            VALUES (:parcel, :courier, :due, :collected)""")
                    .param("parcel", scan.parcelId()).param("courier", UUID.fromString(courierId))
                    .param("due", parcel.codMinor()).param("collected", scan.collectedMinor()).update();
        }
        if (next.isFinished() || next == ParcelStatus.AT_HUB || next == ParcelStatus.LOST
                || scan.type() == ScanType.ARRIVED_AT_HUB) {
            jdbc.sql("""
                            UPDATE assignment SET status = 'DONE'
                            WHERE parcel_id = :parcel AND status IN ('OFFERED', 'ACCEPTED')""")
                    .param("parcel", scan.parcelId()).update();
        }
        return new Result(outcome, next, needsReview);
    }

    static OffsetDateTime utc(Instant instant) {
        return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
    }

    private record Parcel(ParcelStatus status, String holder, long codMinor, Instant lastEventAt) { }
}
