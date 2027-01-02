package com.example.architecture;

import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class OrderService {
    public interface Orders { long createPending(String customerId, long amountMinor); void markPaid(long orderId, String reference); }
    public interface Payments { String charge(String idempotencyKey, long amountMinor); }

    private final Orders orders;
    private final Payments payments;
    private final TransactionTemplate transaction;

    public OrderService(Orders orders, Payments payments, TransactionTemplate transaction) {
        this.orders = orders;
        this.payments = payments;
        this.transaction = transaction;
    }

    /** No connection is held while the payment provider answers. A crash in between leaves a PENDING order to reconcile. */
    public long place(String customerId, long amountMinor) {
        Long orderId = transaction.execute(status -> orders.createPending(customerId, amountMinor));
        String reference = payments.charge("order-" + orderId, amountMinor);
        transaction.executeWithoutResult(status -> orders.markPaid(orderId, reference));
        return orderId;
    }
}
