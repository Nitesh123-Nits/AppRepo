title: Indexes and Query Performance
blurb: How B-tree indexes work, composite index design, reading execution plans and optimising slow queries.
group: SQL

## How do database indexes work?
id: sql-indexes
level: Medium
time: 10
tags: index, b-tree, hash index, clustered index, covering index, selectivity
related: sql-indexes-composite, sql-execution-plans

### Quick
Most indexes are **B+trees**: sorted keys in balanced pages, so equality and range lookups, `ORDER BY` and `MIN/MAX` take `O(log n)` page reads instead of a full scan. Each index speeds reads on its columns but costs storage and slows every INSERT/UPDATE/DELETE that touches it. Indexes help most on **selective** predicates.

### Answer
- **Clustered** (InnoDB primary key, SQL Server clustered index): table rows stored in key order; secondary indexes point to the primary key (so a wide PK bloats every index). PostgreSQL tables are heaps; indexes point to tuple locations.
- **Covering index** / index-only scan: all needed columns are in the index (`INCLUDE` columns in PostgreSQL/SQL Server).
- Other types: hash (equality only), GIN (arrays, JSONB, full-text), GiST/BRIN (geo, ranges, huge append-only tables), partial indexes (`WHERE status = 'PENDING'`), expression indexes (`lower(email)`).
- Indexes are skipped when: low selectivity, functions on the column (`WHERE date(created_at) = …`), leading wildcard `LIKE '%x'`, implicit type casts, or the planner estimates a scan is cheaper.

### Key points
- B+tree structure and supported operations
- Write and storage cost
- Clustered vs heap tables
- Covering, partial, expression indexes
- Why an index might be ignored

### Mistakes
- Indexing low-cardinality columns alone (e.g. boolean flags) and expecting speedups.

### Follow-ups
- Why is a random UUIDv4 primary key bad for InnoDB inserts? (Random page splits; prefer time-ordered UUIDv7/ULID or sequences.)

## Composite indexes: column order matters
id: sql-indexes-composite
level: Hard
time: 8
tags: composite index, leftmost prefix, index order, keyset pagination
related: sql-indexes, api-pagination

### Quick
A composite index on `(a, b, c)` is sorted by a, then b, then c. It serves queries that filter on a **leftmost prefix** (`a`, `a,b`, `a,b,c`), equality on leading columns plus a range on the next, and `ORDER BY` in the same order. Put **equality** columns first, then the **range** or sort column; a range on `a` stops `b` from being used for seeking.

### Answer
```sql
-- Query: a customer's recent orders, newest first
SELECT id, total, created_at FROM orders
WHERE customer_id = ? AND status = 'PAID'
ORDER BY created_at DESC
LIMIT 20;

CREATE INDEX idx_orders_cust_status_created
    ON orders (customer_id, status, created_at DESC) INCLUDE (total);
-- equality, equality, sort  → no sort step, index-only scan, stops after 20 rows
```
- `(a, b)` makes a separate index on `(a)` redundant.
- PostgreSQL can combine indexes with bitmap scans, but one well-designed composite usually wins.
- Keyset pagination relies on this exact ordering ([[api-pagination]]).

### Key points
- Leftmost prefix rule
- Equality → range/sort ordering
- Eliminating sort steps and enabling LIMIT early-exit
- Redundant indexes

### Mistakes
- `(created_at, customer_id)` for the query above: range-first order defeats the customer filter.

### Follow-ups
- Would `(status, customer_id, created_at)` also work? (Yes for this query, but less reusable if other queries filter by customer only.)

## Reading execution plans
id: sql-execution-plans
level: Hard
time: 10
tags: explain, explain analyze, execution plan, seq scan, index scan, statistics
related: sql-query-optimization, sql-indexes

### Quick
`EXPLAIN` shows the planner's chosen plan with estimated costs and rows; `EXPLAIN (ANALYZE, BUFFERS)` runs the query and shows **actual** time, rows and I/O per node. Read bottom-up (innermost first): look for big gaps between estimated and actual rows (stale statistics or correlated columns), sequential scans on large tables with selective filters, sorts spilling to disk, nested loops over many rows, and the node where most time is spent.

### Answer
```text
Limit  (actual time=0.05..0.21 rows=20 loops=1)
  -> Index Scan using idx_orders_cust_status_created on orders  (cost=0.43..85.1 rows=412 width=24)
       (actual time=0.04..0.19 rows=20 loops=1)
       Index Cond: ((customer_id = 42) AND (status = 'PAID'))
Planning Time: 0.2 ms   Execution Time: 0.3 ms
```
- Node types: Seq Scan, Index Scan, Index Only Scan (check "Heap Fetches"), Bitmap Heap Scan, Nested Loop, Hash Join, Merge Join, Sort (watch "external merge Disk"), Aggregate.
- Fix estimates with `ANALYZE`, extended statistics (`CREATE STATISTICS`), or rewriting predicates.
- `EXPLAIN ANALYZE` executes the statement: wrap DML in a transaction and roll back.
- MySQL: `EXPLAIN ANALYZE` (8.0.18+), check `type` (ALL = full scan), `key`, `rows`, `Extra` (Using filesort, Using temporary).

### Key points
- EXPLAIN vs EXPLAIN ANALYZE
- Estimated vs actual rows
- Recognising expensive nodes
- Statistics and how to fix misestimates

### Mistakes
- Running `EXPLAIN ANALYZE DELETE …` on production without a transaction.

### Follow-ups
- The plan changed overnight and the query got 100× slower: what could cause it? (Statistics change, data growth crossing a threshold, parameter-dependent plans.)

## How do you optimise a slow query?
id: sql-query-optimization
level: Hard
time: 10
tags: query optimization, slow query, pg_stat_statements, indexing, rewriting
related: sql-execution-plans, sql-indexes-composite, prod-database-slow-queries

### Quick
Find the queries that matter (total time = frequency × duration, from `pg_stat_statements` or the slow query log), read their plans, then fix in order of leverage: access pattern (N+1, fetching too much), indexes matching filters and sorts, predicate rewrites (sargable conditions), pagination strategy, then schema changes (denormalised columns, partitioning) and caching last.

### Answer
Checklist:
1. Is the query necessary, or executed too often (N+1, missing cache)?
2. Does it fetch only needed rows and columns?
3. Do predicates use indexes? Avoid `func(col) = x`, implicit casts, `OR` across columns (UNION instead), leading wildcards.
4. Joins on indexed keys; aggregates pushed down before joins.
5. `OFFSET` → keyset pagination.
6. Large tables: partition by time and prune; archive cold data.
7. Lock waits rather than CPU? Then it's a concurrency problem, not a plan problem.

### Key points
- Prioritise by total time
- Plan-driven fixes
- Sargable predicates
- Escalation ladder ending in caching

### Mistakes
- Adding an index without checking the plan uses it, or without considering write cost.

### Follow-ups
- Walk through a production slow-query incident: [[prod-database-slow-queries]].
