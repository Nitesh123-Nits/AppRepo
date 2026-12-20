title: Database Design Questions
blurb: Schema design exercises and the SQL vs NoSQL decision, worked the way interviewers expect.
group: Design

## SQL vs NoSQL: how do you choose?
id: sql-vs-nosql
level: Medium
time: 8
tags: sql vs nosql, database selection, consistency, scaling
related: nosql-types, sql-normalization, acid-vs-base

### Quick
Default to a relational database (PostgreSQL/MySQL) when data is relational, you need transactions, constraints and ad-hoc queries, and the scale fits a primary + replicas (which is most systems). Choose NoSQL when a specific access pattern dominates at a scale or shape SQL handles poorly: massive write throughput (Cassandra), flexible aggregates (MongoDB), key-value at extreme scale with managed ops (DynamoDB), caching (Redis), search (Elasticsearch), graphs.

### Explanation
Choose based on **data shape, access patterns, consistency needs, scale and team experience**, not hype.

![Pick the store by access pattern, not by fashion](illus:bb-data)

**Relational (PostgreSQL, MySQL) shines when**
- Data is **relational** with many relationships and you need **joins** and ad-hoc queries (reporting, admin search).
- You need **ACID transactions** across multiple rows/tables (orders, payments, inventory, bookings).
- Strong **constraints** (foreign keys, uniqueness, checks) should protect data integrity.
- Scale fits vertical scaling + read replicas + partitioning, which is a lot: a well-tuned PostgreSQL handles tens of thousands of transactions per second and terabytes of data.

**NoSQL shines when**
- **Access patterns are known and simple** (get by key, partition + range) at **massive scale** (very high write throughput, huge data, global distribution).
- **Flexible or evolving schemas** (document stores).
- **Specific models**: graphs, time series, full-text search, caches.
- **Availability and partition tolerance** matter more than immediate consistency (multi-region always-on writes).

**Trade-offs to state**: NoSQL typically gives up joins and ad-hoc queries (you model per query and duplicate data), often weaker or limited transactions, and pushes consistency work to the application. Relational gives rich querying and integrity but horizontal write scaling needs sharding effort (or NewSQL like Spanner/CockroachDB/YugabyteDB).

**Common answer in practice**: **polyglot persistence**: PostgreSQL as the system of record for transactional data, Redis for caching and ephemeral state, Elasticsearch for search, Cassandra/DynamoDB for high-volume event or activity data, S3 for blobs.

### Answer
Decision questions:
1. What are the access patterns? Known and simple → key-value/wide-column fit; ad-hoc → SQL.
2. Consistency needs? Money, inventory → ACID.
3. Volume and growth? Writes per second, data size, retention.
4. Operational capability and managed options.
5. Team familiarity.

Polyglot persistence is normal: SQL as source of truth + Redis cache + Elasticsearch for search + a warehouse for analytics.

### How to say it in the interview
"I choose by data shape and access patterns. Relational databases fit relational data that needs joins, ad-hoc queries, constraints and multi-row ACID transactions, and they scale further than people think with replicas and partitioning. NoSQL fits known, key-based access patterns at very high scale or global distribution, flexible schemas, or specialised models, at the cost of joins and often transactions. In practice I combine them: PostgreSQL as the system of record plus Redis, a search engine or a wide-column store where they fit."

### Key points
- Relational default and why
- Access pattern driven choice
- Polyglot persistence

### Mistakes
- "NoSQL because it scales" without access-pattern analysis.

### Follow-ups
- Where does NewSQL (Spanner, CockroachDB, YugabyteDB) fit? (SQL + horizontal scale + strong consistency, at a latency/cost premium.)

## Design the database schema for an e-commerce order system
id: db-schema-design-question
level: Medium
time: 20
type: design
tags: schema design, e-commerce, orders, inventory, constraints
related: sql-normalization, jpa-optimistic-pessimistic-locking, sql-indexes-composite

### Quick
Core tables: `customers`, `products`, `inventory` (per SKU per warehouse, with a version or atomic decrements), `orders` (status machine, totals snapshot, currency), `order_items` (price snapshot at purchase time), `payments` (provider reference, idempotency key, status), `addresses`. Use constraints for invariants, indexes for the main queries, and money as integer minor units.

### Explanation
A schema design question tests whether you can turn requirements into tables, keys, constraints and indexes that stay correct under concurrency. Use the same approach as LLD:

1. **Clarify requirements**: customers, products with variants, carts, orders with multiple items, payments (possibly multiple attempts), shipments, returns, coupons? Multi-currency? Order history must be immutable?
2. **Identify entities and relationships**: customer 1–N orders; order 1–N order_items; product 1–N variants (SKUs); order 1–N payments; order 1–N shipments; address book per customer.
3. **Choose keys**: surrogate primary keys (`BIGINT` identity or UUIDv7), natural unique keys as constraints (`sku`, `order_number`, customer `email`).
4. **Capture historical facts**: `order_items` stores **unit price, tax and product name at purchase time**; `orders` stores a snapshot of the shipping address. Prices and addresses change later; orders must not.
5. **Model state**: `orders.status` with a `CHECK` constraint or enum, plus an `order_status_history` table for auditing transitions.
6. **Money**: `NUMERIC(12,2)` or integer minor units + currency code; never floating point.
7. **Integrity**: foreign keys, `NOT NULL`, `CHECK (quantity > 0)`, unique `(order_id, line_no)`, unique idempotency keys on payments.
8. **Concurrency**: `version` column for optimistic locking on orders; inventory as `(sku, warehouse_id, on_hand, reserved)` updated with conditional updates.
9. **Indexes for queries**: `orders(customer_id, created_at DESC)` for "my orders", `orders(status, created_at)` for operations dashboards, `order_items(order_id)`, `payments(order_id)`.
10. **Scale considerations**: partition `orders` by month for very large volumes, archive old data, read replicas for reporting, CDC to a warehouse for analytics.

### Answer
```sql
CREATE TABLE orders (
  id            BIGSERIAL PRIMARY KEY,
  customer_id   BIGINT NOT NULL REFERENCES customers(id),
  status        VARCHAR(20) NOT NULL CHECK (status IN ('PENDING','PAID','SHIPPED','CANCELLED','REFUNDED')),
  currency      CHAR(3) NOT NULL,
  total_minor   BIGINT NOT NULL CHECK (total_minor >= 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  version       INT NOT NULL DEFAULT 0
);
CREATE INDEX idx_orders_customer_created ON orders (customer_id, created_at DESC);

CREATE TABLE order_items (
  order_id        BIGINT NOT NULL REFERENCES orders(id),
  line_no         INT NOT NULL,
  sku             VARCHAR(40) NOT NULL,
  quantity        INT NOT NULL CHECK (quantity > 0),
  unit_price_minor BIGINT NOT NULL,
  PRIMARY KEY (order_id, line_no)
);

CREATE TABLE inventory (
  sku          VARCHAR(40) NOT NULL,
  warehouse_id INT NOT NULL,
  available    INT NOT NULL CHECK (available >= 0),
  PRIMARY KEY (sku, warehouse_id)
);
-- reserve stock atomically: the CHECK and WHERE prevent overselling
-- UPDATE inventory SET available = available - :q WHERE sku = :sku AND warehouse_id = :w AND available >= :q;
```
- Snapshot prices and addresses on the order (products change later).
- Status transitions enforced in code (state machine) and audited in an `order_events` table.
- Payments: unique `(provider, provider_txn_id)` and unique idempotency key.
- Scale path: read replicas for history pages, partition `orders` by month, archive old orders, move search to Elasticsearch.

### How to say it in the interview
"I'd clarify scope, then model customers, products and SKUs, orders, order items, payments and shipments with surrogate keys and natural unique constraints. Order items snapshot price, tax and name, and orders snapshot the address, because history must not change. I'd add status with a check constraint and a history table, store money as decimal or minor units with currency, enforce integrity with foreign keys and checks, use a version column and conditional inventory updates for concurrency, and index for the main queries like a customer's recent orders, with partitioning and CDC for scale and analytics."

### Key points
- Entities and relationships
- Price/address snapshots
- Constraints for invariants (no overselling)
- Indexes for main access paths
- Money as minor units with currency

### Mistakes
- Storing money as `FLOAT`; referencing live product price from old orders.

### Follow-ups
- How would you support carts that expire, and flash sales with heavy contention on one SKU? (Reservation rows with TTL; queue-based or sharded counters for hot SKUs.)
