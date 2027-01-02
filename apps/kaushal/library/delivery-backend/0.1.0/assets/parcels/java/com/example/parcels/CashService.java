package com.example.parcels;

import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/** Takes the cash that a courier brings back. */
public class CashService {

    /** @param differenceMinor counted less expected; anything but zero needs a person */
    public record Deposit(UUID id, long expectedMinor, long differenceMinor) { }

    private final JdbcClient jdbc;

    public CashService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Closes everything the courier owes against the money counted at the desk. A difference is
     * recorded, not hidden, and the parcels are not reopened.
     *
     * @param depositRef unique per handover, so that a double click counts the money once
     */
    @Transactional
    public Deposit deposit(UUID courierId, String depositRef, long countedMinor) {
        jdbc.sql("SELECT id FROM courier WHERE id = :id FOR UPDATE").param("id", courierId).query(UUID.class).single();
        var existing = jdbc.sql("""
                        SELECT id, courier_id, expected_minor, counted_minor FROM cash_deposit WHERE deposit_ref = :ref""")
                .param("ref", depositRef)
                .query((rs, n) -> {
                    if (!courierId.equals(rs.getObject("courier_id", UUID.class)) || rs.getLong("counted_minor") != countedMinor) {
                        throw new IllegalStateException("depositRef was already used for a different deposit");
                    }
                    return new Deposit(rs.getObject("id", UUID.class), rs.getLong("expected_minor"),
                            countedMinor - rs.getLong("expected_minor"));
                })
                .optional();
        if (existing.isPresent()) {
            return existing.get();
        }
        // Lock the rows first, so that the sum and the update below cover the same deliveries.
        long expected = jdbc.sql("""
                        SELECT due_minor FROM cod_collection
                        WHERE courier_id = :courier AND deposit_id IS NULL ORDER BY parcel_id FOR UPDATE""")
                .param("courier", courierId).query(Long.class).list().stream().mapToLong(Long::longValue).sum();
        if (expected == 0) {
            throw new IllegalStateException("this courier owes nothing");
        }
        UUID id = UUID.randomUUID();
        jdbc.sql("""
                        INSERT INTO cash_deposit (id, courier_id, deposit_ref, expected_minor, counted_minor)
                        VALUES (:id, :courier, :ref, :expected, :counted)""")
                .param("id", id).param("courier", courierId).param("ref", depositRef)
                .param("expected", expected).param("counted", countedMinor).update();
        jdbc.sql("""
                        UPDATE cod_collection SET deposit_id = :deposit
                        WHERE courier_id = :courier AND deposit_id IS NULL""")
                .param("deposit", id).param("courier", courierId).update();
        return new Deposit(id, expected, countedMinor - expected);
    }
}
