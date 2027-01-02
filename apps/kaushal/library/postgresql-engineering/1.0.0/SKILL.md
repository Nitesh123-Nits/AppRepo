---
name: postgresql-engineering
description: "Designs PostgreSQL schemas and indexes, reads EXPLAIN ANALYZE, fixes slow queries, and covers isolation, locking, pooling, vacuum and partitioning. Use when creating tables, adding indexes, a query is slow, or PostgreSQL shows lock waits or connection exhaustion."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# PostgreSQL Schema, Indexes and Queries

## Purpose

Let the database enforce the truth and answer quickly, today and at a hundred times the rows.

## Scope

Covers PostgreSQL 14 and later as used by an application. Operating a cluster is out of scope. Safe schema changes are in database-migrations.

## When to use

- Creating tables, constraints or indexes.
- A query is slow, or the database shows lock waits or too many connections.

## When not to use

- Heavy analytics over billions of rows. Use a column store.

## Prerequisites

- `pg_stat_statements` turned on, and a copy of the data with realistic volume.

## Core principles

- Constraints in the database outlive every application bug.
- Design indexes from queries, not from columns.
- Measure with `EXPLAIN (ANALYZE, BUFFERS)`. Guessing is usually wrong.

## Mandatory engineering rules

1. Normalise first. Copy data only for a measured read problem, and name what keeps the copy correct.
2. Use `bigint` identity or UUIDv7 keys (`uuidv7()` is built in from PostgreSQL 18). Random UUIDv4 keys scatter inserts over a large index.
3. Use `timestamptz` for moments, `numeric` or integer minor units for money, and `text` with a `CHECK` in place of `varchar(n)`.
4. Declare `NOT NULL`, `UNIQUE`, `CHECK` and foreign keys. Index the foreign key column yourself, because PostgreSQL does not.
5. Order a composite index by equality columns first, then the range or sort column. `(customer_id, created_at DESC)` serves "latest orders of a customer".
6. Use partial indexes for small hot subsets (`WHERE status = 'PENDING'`).
7. Remove indexes that `pg_stat_user_indexes` shows as unused over a full business cycle, including on replicas.
8. Page with a keyset (`WHERE (created_at, id) < (…)`), not with a large `OFFSET`.
9. Keep transactions short. An idle open transaction blocks vacuum for the whole database.
10. Update with a condition (`SET stock = stock - 1 WHERE id = … AND stock >= 1`), and check the row count.
11. Under `READ COMMITTED`, a check and a later write can race. Use a constraint, `FOR UPDATE`, or `SERIALIZABLE` with retries.
12. Set `statement_timeout`, `lock_timeout` and `idle_in_transaction_session_timeout`.
13. Keep the total of all pools below `max_connections`. Start near (cores × 2) active connections, and use PgBouncer for many instances.

## Recommended implementation patterns

- `FOR UPDATE SKIP LOCKED` for job queues.
- `EXCLUDE` constraints with ranges to prevent overlapping bookings.
- Partition by time when you delete by time. Dropping a partition is instant.
- `jsonb` for truly variable attributes, with real columns for everything you filter on.

## Project structure

```
db/
├── migration/V12__orders_by_customer_index.sql
└── queries/slow/2027-01-orders.md   # plan before and after
```

## Naming conventions

- `snake_case`, singular or plural used consistently. Indexes: `orders_customer_created_idx`.
- Name constraints, so that errors can be mapped: `orders_total_positive`.

## Security requirements

- The application's role owns no tables and cannot run DDL.
- Use bind parameters everywhere. Use row-level security as a second barrier for tenants.

## Performance considerations

- Read a plan from the inside out. Look for large differences between estimated and actual rows, `Rows Removed by Filter`, and sorts on disk.
- Run `ANALYZE` after bulk loads. Use extended statistics for correlated columns.
- Each index slows down writes and takes cache. Add it for a named query.

## Testing requirements

- Test constraints by violating them.
- Run concurrent updates and check the invariant.
- Check plans with production-like volumes. On 100 rows, every plan is a sequential scan.

## Anti-patterns

- `SELECT *` in application code.
- An index on every column.
- A function on an indexed column in `WHERE`, without an expression index.
- Entity-attribute-value tables for ordinary fields.

## Code examples

- [`examples/booking.sql`](examples/booking.sql): The database itself prevents overlapping bookings and serves the main query from one index.

## Implementation checklist

- [ ] Every rule that can be a constraint is one.
- [ ] Each new index names the query it serves.
- [ ] The plan was checked on realistic volume.
- [ ] No list uses an unbounded `OFFSET`.
- [ ] Timeouts for statements, locks and idle transactions are set.

## Definition of Done

- The query meets its time budget on production-sized data, with the plan saved.
- No sequence of concurrent requests can break a stated rule.

## References

- [PostgreSQL documentation: indexes](https://www.postgresql.org/docs/current/indexes.html)
- [Using EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html)
- [Use The Index, Luke](https://use-the-index-luke.com/)
