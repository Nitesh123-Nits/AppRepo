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

### Answer
Decision questions:
1. What are the access patterns? Known and simple → key-value/wide-column fit; ad-hoc → SQL.
2. Consistency needs? Money, inventory → ACID.
3. Volume and growth? Writes per second, data size, retention.
4. Operational capability and managed options.
5. Team familiarity.

Polyglot persistence is normal: SQL as source of truth + Redis cache + Elasticsearch for search + a warehouse for analytics.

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
