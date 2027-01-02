package com.example.parcels;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/**
 * Offers parcels to couriers. Choosing the courier is a separate problem; this keeps the promise single.
 *
 * <p>Lock order everywhere: parcel, then courier. {@link ParcelService} follows it too.
 */
public class DispatchService {

    private final JdbcClient jdbc;
    private final Duration offerLifetime;

    public DispatchService(JdbcClient jdbc, Duration offerLifetime) {
        this.jdbc = jdbc;
        this.offerLifetime = offerLifetime;
    }

    /** @return the assignment, or empty when the courier is full or the parcel is taken: try another */
    @Transactional
    public Optional<UUID> offer(UUID parcelId, UUID courierId, Instant now) {
        String status = jdbc.sql("SELECT status FROM parcel WHERE id = :id FOR UPDATE")
                .param("id", parcelId).query(String.class).single();
        if (ParcelStatus.valueOf(status).isFinished() || status.equals("LOST")) {
            return Optional.empty();
        }
        // Locking the courier serialises the two sums below. Counting without it would overload them.
        boolean active = jdbc.sql("SELECT active FROM courier WHERE id = :id FOR UPDATE")
                .param("id", courierId).query(Boolean.class).single();
        if (!active || !hasRoom(courierId, parcelId)) {
            return Optional.empty();
        }
        UUID id = UUID.randomUUID();
        int inserted = jdbc.sql("""
                        INSERT INTO assignment (id, parcel_id, courier_id, expires_at)
                        VALUES (:id, :parcel, :courier, :expires)
                        ON CONFLICT (parcel_id) WHERE status IN ('OFFERED', 'ACCEPTED') DO NOTHING""")
                .param("id", id).param("parcel", parcelId).param("courier", courierId)
                .param("expires", ParcelService.utc(now.plus(offerLifetime)))
                .update();
        return inserted == 1 ? Optional.of(id) : Optional.empty();
    }

    /** @return true when the courier has the job, also when they had already accepted it */
    @Transactional
    public boolean accept(UUID assignmentId, UUID courierId, Instant now) {
        int changed = jdbc.sql("""
                        UPDATE assignment SET status = 'ACCEPTED'
                        WHERE id = :id AND courier_id = :courier AND status = 'OFFERED' AND expires_at > :now""")
                .param("id", assignmentId).param("courier", courierId).param("now", ParcelService.utc(now))
                .update();
        return changed == 1 || jdbc.sql("""
                        SELECT EXISTS (SELECT 1 FROM assignment
                                       WHERE id = :id AND courier_id = :courier AND status = 'ACCEPTED')""")
                .param("id", assignmentId).param("courier", courierId).query(Boolean.class).single();
    }

    @Transactional
    public boolean reject(UUID assignmentId, UUID courierId) {
        return jdbc.sql("""
                        UPDATE assignment SET status = 'REJECTED'
                        WHERE id = :id AND courier_id = :courier AND status = 'OFFERED'""")
                .param("id", assignmentId).param("courier", courierId).update() == 1;
    }

    /** Frees parcels whose offer nobody answered. Returns how many. */
    @Transactional
    public int expireOffers(Instant now) {
        return jdbc.sql("UPDATE assignment SET status = 'EXPIRED' WHERE status = 'OFFERED' AND expires_at <= :now")
                .param("now", ParcelService.utc(now)).update();
    }

    /** Counts parcels, and the cash in hand plus the cash this courier is about to collect. */
    private boolean hasRoom(UUID courierId, UUID parcelId) {
        return jdbc.sql("""
                        SELECT (SELECT count(*) FROM assignment
                                WHERE courier_id = c.id AND status IN ('OFFERED', 'ACCEPTED')) < c.max_parcels
                           AND (SELECT coalesce(sum(due_minor), 0) FROM cod_collection
                                WHERE courier_id = c.id AND deposit_id IS NULL)
                             + (SELECT coalesce(sum(p.cod_minor), 0) FROM assignment a JOIN parcel p ON p.id = a.parcel_id
                                WHERE a.courier_id = c.id AND a.status IN ('OFFERED', 'ACCEPTED'))
                             + (SELECT cod_minor FROM parcel WHERE id = :parcel) <= c.cash_limit_minor
                        FROM courier c WHERE c.id = :courier""")
                .param("courier", courierId).param("parcel", parcelId).query(Boolean.class).single();
    }
}
