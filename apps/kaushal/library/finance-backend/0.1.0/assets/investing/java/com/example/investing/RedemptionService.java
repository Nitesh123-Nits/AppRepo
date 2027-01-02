package com.example.investing;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/** Sells units. They are reserved at request time, because settlement comes days later. */
public class RedemptionService {

    public static class InsufficientUnitsException extends RuntimeException { }

    private final JdbcClient jdbc;

    public RedemptionService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** @param requestId unique per investor intent; repeating it returns the same redemption */
    @Transactional
    public UUID request(UUID investorId, String instrumentId, String requestId, BigDecimal units) {
        UUID id = UUID.randomUUID();
        int inserted = jdbc.sql("""
                        INSERT INTO redemption (id, investor_id, instrument_id, request_id, units)
                        VALUES (:id, :investor, :instrument, :request, :units)
                        ON CONFLICT (investor_id, request_id) DO NOTHING""")
                .param("id", id).param("investor", investorId).param("instrument", instrumentId)
                .param("request", requestId).param("units", units)
                .update();
        if (inserted == 0) {
            return jdbc.sql("""
                            SELECT id FROM redemption WHERE investor_id = :investor AND request_id = :request
                              AND instrument_id = :instrument AND units = :units""")
                    .param("investor", investorId).param("request", requestId)
                    .param("instrument", instrumentId).param("units", units)
                    .query(UUID.class).optional()
                    .orElseThrow(() -> new IllegalStateException("requestId was already used for a different redemption"));
        }
        // Check and reserve in one statement, so that two requests cannot both pass.
        int reserved = jdbc.sql("""
                        UPDATE holding SET reserved_units = reserved_units + :units
                        WHERE investor_id = :investor AND instrument_id = :instrument
                          AND units - reserved_units >= :units""")
                .param("units", units).param("investor", investorId).param("instrument", instrumentId)
                .update();
        if (reserved == 0) {
            throw new InsufficientUnitsException();
        }
        return id;
    }

    /** Books the sale. Returns false when it was already settled. */
    @Transactional
    public boolean settle(UUID redemptionId, BigDecimal price, LocalDate tradeDate) {
        if (!close(redemptionId, "SETTLED")) {
            return false;
        }
        jdbc.sql("""
                        INSERT INTO unit_transaction (investor_id, instrument_id, type, source_id, units, price, trade_date)
                        SELECT investor_id, instrument_id, 'REDEMPTION', id, -units, :price, :tradeDate
                        FROM redemption WHERE id = :id""")
                .param("price", price).param("tradeDate", tradeDate).param("id", redemptionId).update();
        jdbc.sql("""
                        UPDATE holding h SET units = h.units - r.units, reserved_units = h.reserved_units - r.units
                        FROM redemption r
                        WHERE r.id = :id AND h.investor_id = r.investor_id AND h.instrument_id = r.instrument_id""")
                .param("id", redemptionId).update();
        return true;
    }

    /** Gives the units back. Returns false when it was already rejected. */
    @Transactional
    public boolean reject(UUID redemptionId) {
        if (!close(redemptionId, "REJECTED")) {
            return false;
        }
        jdbc.sql("""
                        UPDATE holding h SET reserved_units = h.reserved_units - r.units
                        FROM redemption r
                        WHERE r.id = :id AND h.investor_id = r.investor_id AND h.instrument_id = r.instrument_id""")
                .param("id", redemptionId).update();
        return true;
    }

    private boolean close(UUID redemptionId, String status) {
        int changed = jdbc.sql("UPDATE redemption SET status = :status WHERE id = :id AND status = 'REQUESTED'")
                .param("status", status).param("id", redemptionId).update();
        if (changed == 1) {
            return true;
        }
        String current = jdbc.sql("SELECT status FROM redemption WHERE id = :id")
                .param("id", redemptionId).query(String.class).single();
        if (!current.equals(status)) {
            throw new IllegalStateException("redemption " + redemptionId + " is already " + current);
        }
        return false;
    }
}
