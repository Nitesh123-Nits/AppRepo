package com.example.shop;

import com.example.shop.ShopException.Reason;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.springframework.jdbc.core.simple.JdbcClient;

public class PriceBook {

    private final JdbcClient jdbc;

    public PriceBook(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public long priceAt(String sku, Instant at) {
        return jdbc.sql("""
                        SELECT price_minor FROM price_history
                        WHERE sku = :sku AND effective_from <= :at
                        ORDER BY effective_from DESC LIMIT 1""")
                .param("sku", sku).param("at", utc(at))
                .query(Long.class).optional()
                .orElseThrow(() -> new ShopException(Reason.UNKNOWN_SKU, "no price for " + sku));
    }

    /**
     * The lowest price that applied at any moment of the period before a reduction. It includes a
     * price set before the period began, as long as it was still in force when the period started.
     */
    public long lowestBefore(String sku, Instant reducedAt, Duration period) {
        return jdbc.sql("""
                        SELECT min(price_minor) FROM price_history
                        WHERE sku = :sku AND effective_from < :reducedAt
                          AND effective_from >= coalesce(
                              (SELECT max(effective_from) FROM price_history
                               WHERE sku = :sku AND effective_from <= :start), :start)""")
                .param("sku", sku).param("reducedAt", utc(reducedAt)).param("start", utc(reducedAt.minus(period)))
                .query((rs, n) -> rs.getObject(1, Long.class)).optional()
                .orElseThrow(() -> new ShopException(Reason.UNKNOWN_SKU, "no earlier price for " + sku));
    }

    static OffsetDateTime utc(Instant instant) {
        return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
    }
}
