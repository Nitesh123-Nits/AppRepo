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

### Explanation
Without an index, finding rows means reading the whole table (**full table scan**): fine for 1,000 rows, terrible for 100 million. An **index** is a separate, sorted data structure that maps column values to row locations, like the index at the back of a book.

![A B+ tree finds any key in a handful of page reads](illus:btree)

**B-tree indexes** (the default almost everywhere) keep keys sorted in a balanced tree a few levels deep. Finding a key takes a handful of page reads (O(log n)), and because keys are sorted, they also serve **range queries** (`BETWEEN`, `>`, `<`), `ORDER BY` (no sort step), prefix `LIKE 'abc%'` and `MIN/MAX`.

**Other index types**: **hash** (equality only), **GIN** (arrays, JSONB, full-text in PostgreSQL), **GiST/BRIN** (geospatial, very large naturally ordered tables like time series), **bitmap** (low-cardinality columns in warehouses).

**Clustered vs secondary**
- In **MySQL InnoDB**, the table *is* a B-tree ordered by the primary key (clustered); secondary indexes store the primary key, so lookups via a secondary index do a second lookup. Random UUID primary keys cause page splits; sequential keys (or UUIDv7) are friendlier.
- **PostgreSQL** stores rows in a heap; all indexes point to heap locations.

**Costs**
- Every index slows **writes** (INSERT/UPDATE/DELETE maintain it) and uses storage and memory.
- Too many indexes hurt write-heavy tables; unused indexes should be dropped (check usage statistics).

**When an index isn't used**: low selectivity (status with 3 values on a big table often scans anyway), functions on the column (`WHERE LOWER(email) = …` needs an expression index), implicit type casts, leading wildcards (`LIKE '%abc'`), `OR` across different columns, stale statistics, or the optimiser estimating a scan is cheaper for a large fraction of rows.

### Answer
- **Clustered** (InnoDB primary key, SQL Server clustered index): table rows stored in key order; secondary indexes point to the primary key (so a wide PK bloats every index). PostgreSQL tables are heaps; indexes point to tuple locations.
- **Covering index** / index-only scan: all needed columns are in the index (`INCLUDE` columns in PostgreSQL/SQL Server).
- Other types: hash (equality only), GIN (arrays, JSONB, full-text), GiST/BRIN (geo, ranges, huge append-only tables), partial indexes (`WHERE status = 'PENDING'`), expression indexes (`lower(email)`).
- Indexes are skipped when: low selectivity, functions on the column (`WHERE date(created_at) = …`), leading wildcard `LIKE '%x'`, implicit type casts, or the planner estimates a scan is cheaper.

### How to say it in the interview
"An index is a separate sorted structure, usually a B-tree, that turns full scans into logarithmic lookups and also serves range queries and ORDER BY. In InnoDB the table is clustered by primary key and secondary indexes hold the key, while PostgreSQL uses a heap. Indexes speed reads but cost writes and storage, so I index for real query patterns and know when they're ignored: low selectivity, functions or casts on the column, leading wildcards and stale statistics."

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

### Explanation
A **composite index** on `(a, b, c)` is sorted by `a`, then by `b` within each `a`, then by `c`: like a phone book sorted by last name, then first name. This ordering determines which queries can use it.

**The leftmost-prefix rule**: the index can be used efficiently for conditions on `a`, on `a + b`, or on `a + b + c`, but **not** for `b` alone or `c` alone (just as a phone book doesn't help you find everyone named "Rahul" regardless of surname).

**Ordering columns well**
1. **Equality columns first** (`WHERE customer_id = ? AND status = ?`).
2. Then the **range or sort column** (`created_at`): once the index hits a range condition, columns after it can't be used for further seeking.
3. Put **more selective** equality columns earlier when it doesn't conflict with the above, and consider which queries share the index.

**Example**: query `WHERE customer_id = ? AND status = 'PAID' ORDER BY created_at DESC LIMIT 20`.
- Index `(customer_id, status, created_at)` → the database jumps to the exact customer+status, reads 20 entries already in date order, no sort. 
- Index `(created_at, customer_id, status)` → much worse: it can't seek by customer first.
- Index `(customer_id, created_at, status)` → seeks by customer, reads in date order, filters status while scanning (OK if most orders are PAID).

**Covering index**: if the index contains every column the query needs (`INCLUDE (total)` in PostgreSQL, or extra trailing columns), the database answers from the index alone (**index-only scan**), skipping the table lookups.

**One composite vs several single-column indexes**: the database can sometimes combine single indexes (bitmap AND), but a well-ordered composite index is usually far faster for a known query pattern. Don't create every permutation; design for your top queries.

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

### How to say it in the interview
"A composite index is sorted by its columns left to right, so it serves queries using a leftmost prefix of those columns. I put equality filters first and the range or sort column last, because seeking stops at the first range condition, and I add included columns to make it covering so the query never touches the table. For WHERE customer_id = ? AND status = ? ORDER BY created_at, the index is (customer_id, status, created_at)."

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

### Explanation
The database turns your SQL into an **execution plan**: a tree of operations chosen by the **cost-based optimizer** using table statistics (row counts, value distributions). `EXPLAIN` shows the plan it would use; **`EXPLAIN ANALYZE`** (PostgreSQL; `EXPLAIN ANALYZE` in MySQL 8 too) actually runs the query and shows real times and row counts. (Careful: `ANALYZE` executes the statement, so wrap modifying statements in a transaction and roll back.)

**Read it from the innermost/lowest nodes up.** Things to look at:
- **Scan types**: `Seq Scan` (full table), `Index Scan` (index + table lookups), `Index Only Scan` (index alone), `Bitmap Index/Heap Scan` (many matching rows gathered efficiently).
- **Join methods**: `Nested Loop` (good for small outer input with indexed inner), `Hash Join` (large inputs, builds a hash table), `Merge Join` (sorted inputs).
- **Sorts and aggregates**: `Sort` (check if it spills to disk: "external merge"), `HashAggregate`, `GroupAggregate`.
- **Estimated vs actual rows**: big mismatches (estimate 10, actual 500,000) mean stale or insufficient statistics and lead to bad plan choices (e.g. nested loops over huge inputs). Fix with `ANALYZE`, extended statistics, or query rewrites.
- **Rows removed by filter**: an index scan that reads 100,000 rows and discards 99,950 needs a better index.
- **Buffers** (`EXPLAIN (ANALYZE, BUFFERS)`): how many pages were read from cache vs disk.
- **Loops**: a node executed many times (inner side of a nested loop) multiplies its cost.

**MySQL `EXPLAIN` columns**: `type` (ALL = full scan, ref/range/const are good), `key` (index used), `rows` (estimate), `Extra` (`Using filesort`, `Using temporary`, `Using index` = covering).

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

### How to say it in the interview
"I run EXPLAIN ANALYZE with buffers and read the plan bottom-up: scan types, join algorithms, sorts and aggregates, and especially estimated versus actual rows, since big mismatches mean stale statistics and bad plan choices. I look for sequential scans on large tables, index scans discarding most rows, sorts spilling to disk and nested loops with huge loop counts, then fix with indexes, statistics or query rewrites."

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

### Explanation
A systematic approach beats guessing:

1. **Measure first**: identify slow queries by total impact (`pg_stat_statements`, slow-query log, APM). Get the exact query with real parameters.
2. **Read the plan** with `EXPLAIN ANALYZE` (see execution plans).
3. **Apply the right fix**:
   - **Indexing**: composite indexes matching filters and sort order, covering indexes, partial indexes (`WHERE status = 'ACTIVE'`), expression indexes (`LOWER(email)`).
   - **Make conditions sargable** (index-friendly): `created_at >= '2025-01-01' AND created_at < '2025-02-01'` instead of `MONTH(created_at) = 1`; avoid implicit casts (comparing a varchar column to a number); avoid leading wildcards.
   - **Fetch less**: select only needed columns, add `LIMIT`, use keyset pagination instead of large `OFFSET`s.
   - **Rewrite**: `EXISTS` instead of `IN` with large subqueries (or vice versa per optimizer), joins instead of correlated subqueries, `UNION ALL` instead of `OR` across different indexed columns, pre-aggregate before joining to avoid fan-out.
   - **Statistics**: run `ANALYZE`; add extended statistics for correlated columns.
   - **Application patterns**: remove N+1 queries, batch inserts/updates, cache repeated reads.
   - **Schema**: denormalize hot read paths, materialized views or summary tables for heavy aggregates, partition very large tables (by date) so queries scan fewer partitions.
   - **Infrastructure**: read replicas, more memory for the buffer cache; only after query-level fixes.
4. **Verify** the new plan and production latency, and check the cost of new indexes on writes.

**Example**: a dashboard query `SELECT COUNT(*) FROM orders WHERE DATE(created_at) = CURRENT_DATE` scanning 80M rows → rewrite to a range on `created_at` with an index (seconds → milliseconds); if it's run constantly, maintain a per-day counter instead.

### Answer
Checklist:
1. Is the query necessary, or executed too often (N+1, missing cache)?
2. Does it fetch only needed rows and columns?
3. Do predicates use indexes? Avoid `func(col) = x`, implicit casts, `OR` across columns (UNION instead), leading wildcards.
4. Joins on indexed keys; aggregates pushed down before joins.
5. `OFFSET` → keyset pagination.
6. Large tables: partition by time and prune; archive cold data.
7. Lock waits rather than CPU? Then it's a concurrency problem, not a plan problem.

### How to say it in the interview
"I start from data: find queries with the highest total cost and read their EXPLAIN ANALYZE plans. Then I fix the cause: the right composite, covering, partial or expression index; sargable predicates without functions or casts on indexed columns; fetching fewer rows and columns with keyset pagination; rewrites like EXISTS, joins or UNION ALL; fresh statistics; and removing N+1 patterns. Only then do I reach for denormalization, materialised views, partitioning or replicas, and I always verify the new plan and the write cost."

### Key points
- Prioritise by total time
- Plan-driven fixes
- Sargable predicates
- Escalation ladder ending in caching

### Mistakes
- Adding an index without checking the plan uses it, or without considering write cost.

### Follow-ups
- Walk through a production slow-query incident: [[prod-database-slow-queries]].
