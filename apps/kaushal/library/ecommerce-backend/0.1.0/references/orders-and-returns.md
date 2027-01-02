# Orders and returns

## Status belongs to the shipment

One order can be partly delivered, partly cancelled and partly returned. A single `status` on the order cannot say that. Keep status on the shipment or line, and derive the summary for display.

```mermaid
stateDiagram-v2
    [*] --> CONFIRMED
    CONFIRMED --> PACKED
    CONFIRMED --> CANCELLED
    PACKED --> SHIPPED
    PACKED --> CANCELLED
    SHIPPED --> DELIVERED
    SHIPPED --> RETURNING: not delivered or refused
    DELIVERED --> RETURN_REQUESTED
    RETURN_REQUESTED --> RETURNING: picked up
    RETURNING --> RETURNED: received and inspected
```

- Change status by a guarded update (`WHERE status IN (...)`), and keep each change with its source and *event time*.
- Courier events arrive late, twice and out of order. "In transit" after "delivered" is stored and does not move the status back.
- Courier status words stop at an adapter. Unmapped ones raise an alert.

## Cancellation

Until packing it is yours to decide. After that it is a *request* to the warehouse or courier, which can fail. Show "cancellation requested". A cancelled line gives back stock, its share of the coupon if the rule says so, and money, in one transaction for your part, and through obligations for the rest.

## Returns

Separate facts with separate times: requested, approved, picked up, received, inspected, refunded. When the refund goes out (at pick-up, on receipt, after inspection) is policy. Make it configuration.

`ReturnService` in the template shows the core:

- The line is locked, and returned can never exceed bought.
- The amount is what was **paid** for those pieces. Running totals make three single returns add up to exactly the line.
- The refund row is an obligation. Paying it is separate, with its id as the key.
- Only goods that pass inspection become sellable again.

Decide and write down: is shipping refunded, who pays return postage, what about a missing free gift, or a set returned in part. Copy the return policy (days, conditions) onto the order at purchase.

## Refunds

- Back to the original payment method by default. Several payments (card and gift card) need an order: usually the gift card part first or in proportion. Choose, and store the split.
- The sum of all refunds never exceeds the captured amount, *also* across returns, goodwill and cancellations. Enforce it where refunds are created.
- States: owed, sent, confirmed, failed. A failed refund (closed card) needs a person and another way.
- Tell the customer the amount, method and expected date.
- A tax credit note refers to the original invoice. An invoice is never edited or deleted.

## Exchange

A return and a new order, linked. Reserve the new item when the exchange is approved, or it is gone by the time the old one arrives. The price difference is settled explicitly. For equal swaps of size, keep the original price even if today's differs.

## Numbers and documents

- Customers see an order number that does not reveal your sales volume, and is not enough to open the order.
- Invoice numbers have legal rules: often consecutive, for each entity and year. A database sequence leaves gaps when a transaction rolls back. If gaps are not allowed, take the number from a locked counter row, when the invoice is issued, and in its transaction.

## Events and stuck orders

`OrderConfirmed`, `ShipmentDispatched`, `RefundIssued` go out through an outbox, keyed by order id to keep their order. Consumers must accept repeats.

Alert by age in each state: paid but not packed, shipped without a scan for days, return received but not inspected, refund owed but not sent. The last one is the most expensive in trust.
