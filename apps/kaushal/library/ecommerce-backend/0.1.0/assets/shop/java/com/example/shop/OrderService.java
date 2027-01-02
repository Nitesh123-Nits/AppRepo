package com.example.shop;

import com.example.shop.ShopException.Reason;
import java.time.Duration;
import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/**
 * Checkout, payment and expiry. Every transaction locks in one order: the order row, then stock rows
 * by SKU, then the coupon. Keep to it in new code, or two baskets can deadlock.
 */
public class OrderService {

    public enum PaymentOutcome { CONFIRMED, ALREADY_CONFIRMED, REFUND_DUE }

    /**
     * @param checkoutId         created once per checkout screen and reused on every retry
     * @param quantities         SKU to quantity
     * @param expectedTotalMinor what the customer saw; the server decides, and refuses if it differs
     */
    public record PlaceOrder(UUID customerId, String checkoutId, Map<String, Integer> quantities,
                             String couponCode, long expectedTotalMinor) {
        public PlaceOrder {
            quantities = Collections.unmodifiableMap(new LinkedHashMap<>(quantities));
            if (quantities.isEmpty() || quantities.values().stream().anyMatch(q -> q <= 0)) {
                throw new IllegalArgumentException("every quantity must be positive");
            }
        }
    }

    private final JdbcClient jdbc;
    private final PriceBook prices;
    private final Duration paymentWindow;

    public OrderService(JdbcClient jdbc, PriceBook prices, Duration paymentWindow) {
        this.jdbc = jdbc;
        this.prices = prices;
        this.paymentWindow = paymentWindow;
    }

    /** Reserves all lines or none, and returns the order to pay for. */
    @Transactional
    public UUID place(PlaceOrder request, Instant now) {
        // Sorted, so that stock rows are always locked in the same order.
        Map<String, Integer> lines = new TreeMap<>();
        lines.putAll(request.quantities());
        List<String> skus = List.copyOf(lines.keySet());
        long[] unitPrices = skus.stream().mapToLong(sku -> prices.priceAt(sku, now)).toArray();
        long[] gross = new long[skus.size()];
        long subtotal = 0;
        for (int i = 0; i < gross.length; i++) {
            gross[i] = Math.multiplyExact(unitPrices[i], (long) lines.get(skus.get(i)));
            subtotal = Math.addExact(subtotal, gross[i]);
        }
        long discount = request.couponCode() == null ? 0 : discountFor(request.couponCode(), subtotal);
        long total = subtotal - discount;

        UUID orderId = UUID.randomUUID();
        int inserted = jdbc.sql("""
                        INSERT INTO shop_order (id, customer_id, checkout_id, subtotal_minor, discount_minor,
                                                total_minor, coupon_code, expires_at)
                        VALUES (:id, :customer, :checkout, :subtotal, :discount, :total, :coupon, :expires)
                        ON CONFLICT (customer_id, checkout_id) DO NOTHING""")
                .param("id", orderId).param("customer", request.customerId())
                .param("checkout", request.checkoutId()).param("subtotal", subtotal)
                .param("discount", discount).param("total", total)
                .param("coupon", request.couponCode(), java.sql.Types.VARCHAR)
                .param("expires", PriceBook.utc(now.plus(paymentWindow)))
                .update();
        if (inserted == 0) {
            return existingOrder(request);
        }
        // Checked after the replay above: a retry must find its order even if prices moved since.
        if (total != request.expectedTotalMinor()) {
            throw new ShopException(Reason.PRICE_CHANGED, "the total is now " + total);
        }

        long[] discounts = Allocation.split(discount, gross);
        for (int i = 0; i < gross.length; i++) {
            String sku = skus.get(i);
            int quantity = lines.get(sku);
            reserve(sku, quantity);
            jdbc.sql("""
                            INSERT INTO order_line (order_id, sku, quantity, unit_price_minor, discount_minor, paid_minor)
                            VALUES (:order, :sku, :quantity, :price, :discount, :paid)""")
                    .param("order", orderId).param("sku", sku).param("quantity", quantity)
                    .param("price", unitPrices[i]).param("discount", discounts[i])
                    .param("paid", gross[i] - discounts[i])
                    .update();
        }
        if (request.couponCode() != null) {
            useCoupon(request.couponCode(), request.customerId(), orderId);
        }
        return orderId;
    }

    /**
     * Applies a verified payment confirmation. Money that cannot be used becomes a refund. It is never
     * dropped.
     */
    @Transactional
    public PaymentOutcome paymentConfirmed(UUID orderId, String paymentId, long amountMinor) {
        record Order(String status, long totalMinor, String paymentId) { }
        Order order = jdbc.sql("SELECT status, total_minor, payment_id FROM shop_order WHERE id = :id FOR UPDATE")
                .param("id", orderId)
                .query((rs, n) -> new Order(rs.getString("status"), rs.getLong("total_minor"), rs.getString("payment_id")))
                .optional()
                .orElseThrow(() -> new ShopException(Reason.ORDER_NOT_FOUND, "no order " + orderId));
        if (paymentId.equals(order.paymentId())) {
            return PaymentOutcome.ALREADY_CONFIRMED;
        }
        if (order.status().equals("CANCELLED")) {
            return refundUnusable(orderId, paymentId, amountMinor, "PAID_AFTER_CANCELLATION");
        }
        if (order.status().equals("CONFIRMED")) {
            return refundUnusable(orderId, paymentId, amountMinor, "PAID_TWICE");
        }
        if (amountMinor != order.totalMinor()) {
            return refundUnusable(orderId, paymentId, amountMinor, "WRONG_AMOUNT");
        }
        jdbc.sql("UPDATE shop_order SET status = 'CONFIRMED', payment_id = :payment WHERE id = :id")
                .param("payment", paymentId).param("id", orderId).update();
        for (Line line : linesOf(orderId)) {
            jdbc.sql("""
                            UPDATE stock SET on_hand = on_hand - :quantity, reserved = reserved - :quantity
                            WHERE sku = :sku""")
                    .param("quantity", line.quantity()).param("sku", line.sku()).update();
            jdbc.sql("""
                            INSERT INTO stock_movement (sku, type, source_id, quantity)
                            VALUES (:sku, 'SALE', :order, :quantity)""")
                    .param("sku", line.sku()).param("order", orderId.toString()).param("quantity", -line.quantity())
                    .update();
        }
        return PaymentOutcome.CONFIRMED;
    }

    /**
     * Cancels one unpaid order whose time is up, and frees its stock. Call it until it returns empty.
     * One order per transaction, because locking the stock of several would break the lock order.
     */
    @Transactional
    public Optional<UUID> expireNext(Instant now) {
        record Expired(UUID id, String couponCode) { }
        Optional<Expired> order = jdbc.sql("""
                        SELECT id, coupon_code FROM shop_order
                        WHERE status = 'PENDING_PAYMENT' AND expires_at <= :now
                        ORDER BY expires_at LIMIT 1 FOR UPDATE SKIP LOCKED""")
                .param("now", PriceBook.utc(now))
                .query((rs, n) -> new Expired(rs.getObject("id", UUID.class), rs.getString("coupon_code")))
                .optional();
        order.ifPresent(expired -> {
            jdbc.sql("UPDATE shop_order SET status = 'CANCELLED' WHERE id = :id").param("id", expired.id()).update();
            for (Line line : linesOf(expired.id())) {
                jdbc.sql("UPDATE stock SET reserved = reserved - :quantity WHERE sku = :sku")
                        .param("quantity", line.quantity()).param("sku", line.sku()).update();
            }
            if (expired.couponCode() != null) {
                jdbc.sql("DELETE FROM coupon_use WHERE order_id = :order").param("order", expired.id()).update();
                jdbc.sql("UPDATE coupon SET uses = uses - 1 WHERE code = :code")
                        .param("code", expired.couponCode()).update();
            }
        });
        return order.map(Expired::id);
    }

    /** Check and reserve in one statement. Reading the stock first would let two buyers both pass. */
    private void reserve(String sku, int quantity) {
        int reserved = jdbc.sql("""
                        UPDATE stock SET reserved = reserved + :quantity
                        WHERE sku = :sku AND on_hand - reserved >= :quantity""")
                .param("quantity", quantity).param("sku", sku).update();
        if (reserved == 0) {
            throw new ShopException(Reason.OUT_OF_STOCK, sku + " is out of stock");
        }
    }

    private void useCoupon(String code, UUID customerId, UUID orderId) {
        int first = jdbc.sql("""
                        INSERT INTO coupon_use (coupon_code, customer_id, order_id) VALUES (:code, :customer, :order)
                        ON CONFLICT (coupon_code, customer_id) DO NOTHING""")
                .param("code", code).param("customer", customerId).param("order", orderId).update();
        if (first == 0) {
            throw new ShopException(Reason.COUPON_NOT_APPLICABLE, "coupon was already used by this customer");
        }
        int used = jdbc.sql("UPDATE coupon SET uses = uses + 1 WHERE code = :code AND uses < max_uses")
                .param("code", code).update();
        if (used == 0) {
            throw new ShopException(Reason.COUPON_NOT_APPLICABLE, "coupon is used up");
        }
    }

    private long discountFor(String couponCode, long subtotal) {
        long discount = jdbc.sql("SELECT discount_minor FROM coupon WHERE code = :code AND minimum_minor <= :subtotal")
                .param("code", couponCode).param("subtotal", subtotal)
                .query(Long.class).optional()
                .orElseThrow(() -> new ShopException(Reason.COUPON_NOT_APPLICABLE, "coupon does not apply"));
        // A free order needs a path without payment, which this template does not have.
        if (discount >= subtotal) {
            throw new ShopException(Reason.COUPON_NOT_APPLICABLE, "coupon exceeds the order value");
        }
        return discount;
    }

    private UUID existingOrder(PlaceOrder request) {
        UUID orderId = jdbc.sql("SELECT id FROM shop_order WHERE customer_id = :customer AND checkout_id = :checkout")
                .param("customer", request.customerId()).param("checkout", request.checkoutId())
                .query(UUID.class).single();
        Map<String, Integer> ordered = new TreeMap<>();
        linesOf(orderId).forEach(line -> ordered.put(line.sku(), line.quantity()));
        if (!ordered.equals(request.quantities())) {
            throw new ShopException(Reason.CHECKOUT_ID_REUSED, "checkoutId was already used for another basket");
        }
        return orderId;
    }

    private PaymentOutcome refundUnusable(UUID orderId, String paymentId, long amountMinor, String reason) {
        jdbc.sql("""
                        INSERT INTO refund (id, order_id, reason, source_id, amount_minor)
                        VALUES (:id, :order, :reason, :source, :amount)
                        ON CONFLICT (order_id, source_id) DO NOTHING""")
                .param("id", UUID.randomUUID()).param("order", orderId).param("reason", reason)
                .param("source", "payment:" + paymentId).param("amount", amountMinor)
                .update();
        return PaymentOutcome.REFUND_DUE;
    }

    private List<Line> linesOf(UUID orderId) {
        return jdbc.sql("SELECT sku, quantity FROM order_line WHERE order_id = :order ORDER BY sku COLLATE \"C\"")
                .param("order", orderId)
                .query((rs, n) -> new Line(rs.getString("sku"), rs.getInt("quantity")))
                .list();
    }

    private record Line(String sku, int quantity) { }
}
