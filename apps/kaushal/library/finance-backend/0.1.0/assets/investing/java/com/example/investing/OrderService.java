package com.example.investing;

import com.example.investing.Transition.Outcome;
import java.math.BigDecimal;
import java.util.Currency;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/** Owns order status. Every source of news goes through {@link #apply}, and nothing else changes it. */
public class OrderService {

    /** Providers round units, usually to three decimals. Anything further off is a mismatch. */
    private static final BigDecimal UNIT_STEP = new BigDecimal("0.001");

    private final JdbcClient jdbc;

    public OrderService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Creates the order, or returns the existing one when the client repeats its request. */
    @Transactional
    public UUID create(UUID investorId, String clientOrderId, String instrumentId, long amountMinor, String currency) {
        UUID id = UUID.randomUUID();
        int inserted = jdbc.sql("""
                        INSERT INTO investment_order (id, investor_id, client_order_id, instrument_id, amount_minor, currency)
                        VALUES (:id, :investor, :clientOrder, :instrument, :amount, :currency)
                        ON CONFLICT (investor_id, client_order_id) DO NOTHING""")
                .param("id", id).param("investor", investorId).param("clientOrder", clientOrderId)
                .param("instrument", instrumentId).param("amount", amountMinor).param("currency", currency)
                .update();
        if (inserted == 1) {
            return id;
        }
        return jdbc.sql("""
                        SELECT id FROM investment_order
                        WHERE investor_id = :investor AND client_order_id = :clientOrder
                          AND instrument_id = :instrument AND amount_minor = :amount AND currency = :currency""")
                .param("investor", investorId).param("clientOrder", clientOrderId)
                .param("instrument", instrumentId).param("amount", amountMinor).param("currency", currency)
                .query(UUID.class).optional()
                .orElseThrow(() -> new IllegalStateException("clientOrderId was already used for a different order"));
    }

    /**
     * Records an event and applies it if the order's state allows.
     *
     * @param source        where it came from, for example "gateway-webhook" or "allotment-file"
     * @param sourceEventId unique within the source, so that a redelivery has no effect
     * @return CONFLICT when the event contradicts what we know: nothing changed, and someone must look
     */
    @Transactional
    public Transition apply(UUID orderId, String source, String sourceEventId, OrderEvent event) {
        // The lock puts the webhook, the poller and the file import in a queue for this order.
        Order order = jdbc.sql("""
                        SELECT id, investor_id, instrument_id, amount_minor, currency, status, payment_id
                        FROM investment_order WHERE id = :id FOR UPDATE""")
                .param("id", orderId)
                .query((rs, n) -> new Order(rs.getObject("id", UUID.class), rs.getObject("investor_id", UUID.class),
                        rs.getString("instrument_id"), rs.getLong("amount_minor"), rs.getString("currency"),
                        OrderStatus.valueOf(rs.getString("status")), rs.getString("payment_id")))
                .optional()
                .orElseThrow(() -> new IllegalArgumentException("no order " + orderId));

        Optional<Transition> seen = jdbc.sql("""
                        SELECT outcome FROM order_event
                        WHERE source = :source AND source_event_id = :event AND order_id = :order""")
                .param("source", source).param("event", sourceEventId).param("order", orderId)
                .query(String.class).optional()
                .map(outcome -> new Transition(
                        outcome.equals("CONFLICT") ? Outcome.CONFLICT : Outcome.IGNORED, order.status()));
        if (seen.isPresent()) {
            return seen.get();
        }

        Transition transition = Transition.of(order.status(), event, order.paymentId());
        if (contradictsOrder(order, event)) {
            transition = Transition.conflict(order.status());
        }
        jdbc.sql("""
                        INSERT INTO order_event (order_id, source, source_event_id, event, outcome, from_status, to_status)
                        VALUES (:order, :source, :eventId, :event, :outcome, :from, :to)""")
                .param("order", orderId).param("source", source).param("eventId", sourceEventId)
                .param("event", event.getClass().getSimpleName()).param("outcome", transition.outcome().name())
                .param("from", order.status().name()).param("to", transition.to().name())
                .update();
        if (transition.outcome() == Outcome.APPLIED) {
            jdbc.sql("UPDATE investment_order SET status = :status, updated_at = now() WHERE id = :id")
                    .param("status", transition.to().name()).param("id", orderId).update();
            carryOut(order, event, transition.to());
        }
        return transition;
    }

    private void carryOut(Order order, OrderEvent event, OrderStatus to) {
        if (event instanceof OrderEvent.PaymentConfirmed payment) {
            jdbc.sql("UPDATE investment_order SET payment_id = :payment WHERE id = :id")
                    .param("payment", payment.paymentId()).param("id", order.id()).update();
        }
        if (event instanceof OrderEvent.Allotted allotment) {
            creditUnits(order, allotment);
        }
        if (to == OrderStatus.REFUND_PENDING) {
            // The row is the obligation. A separate worker pays it, using the order id as its key.
            jdbc.sql("INSERT INTO refund (order_id, amount_minor) VALUES (:order, :amount)")
                    .param("order", order.id()).param("amount", order.amountMinor()).update();
        }
        if (to == OrderStatus.REFUNDED) {
            jdbc.sql("UPDATE refund SET status = 'CONFIRMED' WHERE order_id = :order")
                    .param("order", order.id()).update();
        }
    }

    private void creditUnits(Order order, OrderEvent.Allotted allotment) {
        jdbc.sql("""
                        INSERT INTO unit_transaction (investor_id, instrument_id, type, source_id, units, price, trade_date)
                        VALUES (:investor, :instrument, 'PURCHASE', :order, :units, :price, :tradeDate)""")
                .param("investor", order.investorId()).param("instrument", order.instrumentId())
                .param("order", order.id()).param("units", allotment.units()).param("price", allotment.price())
                .param("tradeDate", allotment.tradeDate())
                .update();
        jdbc.sql("""
                        INSERT INTO holding (investor_id, instrument_id, units) VALUES (:investor, :instrument, :units)
                        ON CONFLICT (investor_id, instrument_id) DO UPDATE SET units = holding.units + excluded.units""")
                .param("investor", order.investorId()).param("instrument", order.instrumentId())
                .param("units", allotment.units())
                .update();
    }

    private boolean contradictsOrder(Order order, OrderEvent event) {
        if (event instanceof OrderEvent.PaymentConfirmed payment) {
            return payment.amountMinor() != order.amountMinor() || !payment.currency().equals(order.currency());
        }
        if (event instanceof OrderEvent.Allotted allotment) {
            return order.status() == OrderStatus.ALLOTTED
                    ? !matchesBookedAllotment(order, allotment) : !accountsForAmount(order, allotment);
        }
        return false;
    }

    /** A second allotment that differs from the first is a provider correction, not a duplicate. */
    private boolean matchesBookedAllotment(Order order, OrderEvent.Allotted allotment) {
        return jdbc.sql("""
                        SELECT units = :units AND price = :price FROM unit_transaction
                        WHERE type = 'PURCHASE' AND source_id = :order""")
                .param("units", allotment.units()).param("price", allotment.price()).param("order", order.id())
                .query(Boolean.class).single();
    }

    /** Units at their price, plus charges, must come back to what the investor paid. */
    private static boolean accountsForAmount(Order order, OrderEvent.Allotted allotment) {
        int digits = Currency.getInstance(order.currency()).getDefaultFractionDigits();
        BigDecimal paid = BigDecimal.valueOf(order.amountMinor(), digits);
        BigDecimal explained = allotment.units().multiply(allotment.price())
                .add(BigDecimal.valueOf(allotment.chargesMinor(), digits));
        BigDecimal tolerance = allotment.price().multiply(UNIT_STEP).max(BigDecimal.ONE.movePointLeft(digits));
        return paid.subtract(explained).abs().compareTo(tolerance) <= 0;
    }

    private record Order(UUID id, UUID investorId, String instrumentId, long amountMinor, String currency,
                         OrderStatus status, String paymentId) { }
}
