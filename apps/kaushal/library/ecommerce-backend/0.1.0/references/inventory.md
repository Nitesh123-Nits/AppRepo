# Inventory

## The numbers

| Number | Meaning |
|---|---|
| On hand | Physically there |
| Reserved | Promised to unpaid or unshipped orders |
| Available | On hand - reserved - safety stock |
| Incoming | Ordered from suppliers: sell it only as a pre-order, with a date |
| Damaged, in inspection | There, but not sellable |

Store on hand and reserved, and derive available. Storing available *as well* gives three numbers that can disagree.

## Reserving

```sql
UPDATE stock SET reserved = reserved + :q
WHERE sku = :sku AND on_hand - reserved >= :q
```

Zero rows means out of stock. The `CHECK` constraint is the second line of defence. This one statement replaces `SELECT ... FOR UPDATE`, `synchronized` and distributed locks for the ordinary case.

- In JPA use `@Modifying @Query` and check the returned count. Loading the entity and calling `setStock` loses updates unless it is versioned, and versioning on a popular item means endless retries.
- **All or nothing** for a basket: one transaction, rows in SKU order. If partial baskets are allowed, ask the customer before you drop a line.
- `@Transactional` on a method called from the same bean does nothing, and then half a basket is reserved.

## When the reservation ends

| Event | Effect |
|---|---|
| Paid | On hand and reserved both fall, with a `SALE` movement |
| Expired or cancelled before payment | Reserved falls |
| Cancelled after payment, before shipping | On hand rises again, or never fell if you deduct at shipping |
| Returned and sellable | On hand rises, with a `RETURN` movement |
| Returned and damaged | A movement into non-sellable stock |

The template lowers on hand at *payment*. Many warehouses lower it at *dispatch* and keep it reserved until then. Both are fine. Mixing them in one system is not.

Expiry needs a job. A Redis key that expires tells nobody reliably, and `expires_at` in the past frees nothing. Expire one order per transaction, with `SKIP LOCKED`, so that several workers can share the work. Make the window longer than the gateway's own payment timeout, or many payments arrive for cancelled orders.

## Several locations

The key becomes SKU and location. Reserve at a *location* when you promise a delivery date, because the promise depends on it. Choosing one is a separate, replaceable function: nearest with everything first, then the fewest shipments. Re-choose at packing time when a shelf turns out to be empty. That is a normal event, called short pick, and needs a flow: another location, a substitute, or a partial refund.

## Unique items and batches

Used goods, seats and serial numbers get one row for each unit and a status, taken by `UPDATE ... WHERE id = ? AND status = 'FREE'`. Food and medicine have batches with expiry dates: pick the earliest expiry first, and do not sell what would expire in transit.

## Another system owns stock

- Take **changes with a version or timestamp**, and ignore older ones. Full snapshots overwrite the sales made since they were taken.
- If a snapshot is all you get: `available = snapshot - what we sold since its timestamp`. Ask how they define that timestamp.
- Selling on several channels with a delay between them oversells by design. Keep a buffer for each channel, larger for fast sellers.
- Compare daily. A difference creates an `ADJUSTMENT` with a reason and an owner, not a silent overwrite.

## Oversold anyway

It happens: theft, miscounts, damage. Have a path ready: detect, choose who is served by a stated rule (first paid), tell the others quickly, refund at once, and do not make them ask.
