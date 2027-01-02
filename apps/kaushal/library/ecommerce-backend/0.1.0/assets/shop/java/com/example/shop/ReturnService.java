package com.example.shop;

import com.example.shop.ShopException.Reason;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/** Accepts returned goods and works out what the customer gets back. */
public class ReturnService {

    private final JdbcClient jdbc;

    public ReturnService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * @param requestId unique per return; repeating it returns the same refund
     * @param sellable  whether inspection found the goods fit to sell again
     * @return the refund id
     */
    @Transactional
    public UUID accept(UUID orderId, String requestId, String sku, int quantity, boolean sellable) {
        if (quantity <= 0) {
            throw new IllegalArgumentException("quantity must be positive");
        }
        record OrderLine(int quantity, long paidMinor, int returned) { }
        // The row lock also makes a concurrent duplicate wait, so the lookup below can see its result.
        OrderLine line = jdbc.sql("""
                        SELECT l.quantity, l.paid_minor, l.returned_quantity
                        FROM order_line l JOIN shop_order o ON o.id = l.order_id
                        WHERE l.order_id = :order AND l.sku = :sku AND o.status = 'CONFIRMED'
                        FOR UPDATE OF l""")
                .param("order", orderId).param("sku", sku)
                .query((rs, n) -> new OrderLine(rs.getInt(1), rs.getLong(2), rs.getInt(3)))
                .optional()
                .orElseThrow(() -> new ShopException(Reason.NOT_RETURNABLE, "nothing to return"));

        record Existing(UUID id, String sku, Integer quantity) { }
        var existing = jdbc.sql("SELECT id, sku, quantity FROM refund WHERE order_id = :order AND source_id = :source")
                .param("order", orderId).param("source", "return:" + requestId)
                .query((rs, n) -> new Existing(rs.getObject("id", UUID.class), rs.getString("sku"),
                        rs.getObject("quantity", Integer.class)))
                .optional();
        if (existing.isPresent()) {
            if (!sku.equals(existing.get().sku()) || quantity != existing.get().quantity()) {
                throw new ShopException(Reason.REQUEST_ID_REUSED, "requestId was already used for another return");
            }
            return existing.get().id();
        }
        int returnedAfter = Math.addExact(line.returned(), quantity);
        if (returnedAfter > line.quantity()) {
            throw new ShopException(Reason.NOT_RETURNABLE, "more than was bought");
        }
        jdbc.sql("UPDATE order_line SET returned_quantity = :returned WHERE order_id = :order AND sku = :sku")
                .param("returned", returnedAfter).param("order", orderId).param("sku", sku).update();

        // Difference of running totals: returning a line piece by piece gives back exactly what was paid.
        long amount = Allocation.portion(line.paidMinor(), returnedAfter, line.quantity())
                - Allocation.portion(line.paidMinor(), line.returned(), line.quantity());
        UUID refundId = UUID.randomUUID();
        jdbc.sql("""
                        INSERT INTO refund (id, order_id, reason, source_id, sku, quantity, amount_minor)
                        VALUES (:id, :order, 'RETURN', :source, :sku, :quantity, :amount)""")
                .param("id", refundId).param("order", orderId).param("source", "return:" + requestId)
                .param("sku", sku).param("quantity", quantity).param("amount", amount)
                .update();
        if (sellable) {
            jdbc.sql("UPDATE stock SET on_hand = on_hand + :quantity WHERE sku = :sku")
                    .param("quantity", quantity).param("sku", sku).update();
            jdbc.sql("""
                            INSERT INTO stock_movement (sku, type, source_id, quantity)
                            VALUES (:sku, 'RETURN', :refund, :quantity)""")
                    .param("sku", sku).param("refund", refundId.toString()).param("quantity", quantity).update();
        }
        return refundId;
    }
}
