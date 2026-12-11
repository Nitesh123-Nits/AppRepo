---
id: ecommerce-flash-sale
title: Design an E-commerce Platform with Flash Sales (Amazon / Flipkart)
level: Hard
companies: Amazon, Flipkart, Walmart, Myntra, Meesho, Shopify, Alibaba
summary: Catalog, cart, checkout, inventory and orders as microservices — and how to survive a Big Billion Day flash sale without overselling.
---
## 1. Requirements

**Functional**
- Browse/search products, product detail with price and stock status.
- Cart, checkout (address, payment), order placement, order tracking, cancellation/returns.
- **Flash sale:** limited stock (e.g. 10,000 phones) at a set time with massive demand.

**Non-functional**
- Browsing: very high read QPS, low latency, high availability (eventually consistent is fine).
- Checkout/inventory: **never oversell**; orders and payments correct and durable.
- Flash sale: 10M users hitting "Buy" within seconds; fairness; the rest of the site must stay up.

## 2. Services

```mermaid
flowchart TB
  U[Users] --> CDN[CDN: images, static pages]
  U --> GW[API gateway: auth, rate limit, bot defence]
  GW --> CAT[Catalog service] --> CDB[(Mongo / Elastic + cache)]
  GW --> SRCH[Search service] --> ES[(Elasticsearch)]
  GW --> PRICE[Pricing & offers] --> PR[(Redis)]
  GW --> CART[Cart service] --> CR[(Redis / DynamoDB)]
  GW --> CHK[Checkout / order service] --> ODB[(Orders: sharded SQL)]
  CHK --> INV[Inventory service] --> IDB[(Inventory: SQL + Redis counters)]
  CHK --> PAY[Payment service]
  CHK --> K[[Kafka: order events via outbox]]
  K --> FUL[Fulfilment / warehouse]
  K --> NOT[Notifications]
  K --> AN[Analytics]
```

## 3. Normal checkout flow (saga)

1. Validate cart & prices (re-price server-side; never trust client prices).
2. **Reserve inventory** (TTL reservation, e.g. 10–15 min).
3. Create order `PENDING_PAYMENT` (+ outbox event).
4. Payment authorisation (idempotency key = order id).
5. Success → order `CONFIRMED`, reservation → committed deduction → fulfilment. Failure/timeout → release reservation, cancel order.

This is an orchestrated saga — see [[distributed-transactions]] and [[payment-system]].

## 4. Inventory without overselling

```sql
-- per SKU per warehouse
UPDATE inventory SET available = available - :qty, reserved = reserved + :qty
WHERE sku_id = :sku AND warehouse_id = :wh AND available >= :qty;   -- 0 rows → out of stock
```

Conditional decrement is atomic per row. Reservations table with expiry; a sweeper returns expired reservations to `available`.

## 5. Deep dive — the flash sale

A single SKU row receiving 1M decrement attempts per second will melt the DB (row lock contention). Layered defences:

```mermaid
flowchart TB
  U[10M users] --> E[Edge: CDN static sale page, countdown in JS]
  E --> WR[Waiting room / token: admit N users/s]
  WR --> GW[Gateway: per-user limits, bot checks, 1 per user]
  GW --> FS[Flash-sale service]
  FS --> RC[(Redis: stock counter, DECR / Lua, per-user purchased set)]
  RC -->|success| Q[[Kafka: sale-orders]]
  Q --> OW[Order workers: create order, reserve in DB, start payment]
  RC -->|stock ≤ 0| SOLD[Sold out response, cached]
```

1. **Pre-warm & static:** sale page and product info served from CDN; the "Buy" button activates at T by client clock + server-provided offset.
2. **Admission control:** a virtual queue issues signed tokens at a rate the backend can handle; or randomised lottery for fairness.
3. **Redis as the gate:** stock loaded into Redis before the sale; a Lua script atomically checks the user hasn't bought (`SISMEMBER`), decrements stock if > 0, records the user — microseconds per attempt, ~100k ops/s per shard. For more throughput, **split stock into buckets** across shards (`stock:sku:0..9`) and route users by hash.
4. **Async order creation:** winners get "you got it — complete payment in 10 min"; an order event goes to Kafka; workers create orders and reservations in the DB at a sustainable rate.
5. **Payment window:** unpaid within the window → stock returned to Redis (and the DB) → can be re-offered.
6. **Sold out** is a cached response at the edge once Redis hits 0.
7. **Isolation:** flash-sale service and Redis are separate from regular checkout so the rest of the site stays healthy.

**Consistency:** Redis is the fast admission gate; the DB remains the source of truth. Reconcile Redis counters with DB orders after the sale; Redis persistence (AOF) + replica, and the DB conditional update as a second safety check against oversell.

## 6. Other components

- **Catalog:** document store + aggressive caching; product pages largely static/CDN-cached with dynamic price/stock fragments.
- **Search:** Elasticsearch fed by CDC.
- **Cart:** Redis/DynamoDB keyed by user (guest carts by device id, merged on login); cart is a "wish", inventory is checked at checkout.
- **Orders:** sharded by user id; order history queries per user; seller views via a separate projection.

> [!INTERVIEW] For flash sales say: **static edge + waiting room + Redis atomic decrement as the gate + async order creation via queue + payment window with stock return + reconciliation**. For normal checkout: **saga with inventory reservations and idempotent payments.**
