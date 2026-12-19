title: SQL Querying
blurb: Joins, subqueries, CTEs, window functions and aggregation: the SQL you write live in interviews.
group: SQL

## Joins: inner, outer, semi and anti joins
id: sql-joins
level: Easy
time: 7
tags: sql, joins, left join, anti join, exists
related: sql-subqueries-ctes, sql-interview-queries

### Quick
`INNER JOIN` keeps matching rows; `LEFT JOIN` keeps all left rows with NULLs where nothing matches; `FULL OUTER` keeps both sides; `CROSS JOIN` is the Cartesian product. **Semi-join** ("has at least one") is `EXISTS`; **anti-join** ("has none") is `NOT EXISTS` or `LEFT JOIN … WHERE right.id IS NULL`.

### Answer
```sql
-- Customers who have never ordered (anti-join)
SELECT c.id, c.name
FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);

-- Filtering the right side of a LEFT JOIN belongs in ON, not WHERE
SELECT c.id, COUNT(o.id) AS paid_orders
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'PAID'
GROUP BY c.id;
```
- A `WHERE o.status = 'PAID'` after a LEFT JOIN silently turns it into an inner join.
- `NOT IN (subquery)` returns nothing if the subquery yields a NULL: prefer `NOT EXISTS`.
- Join algorithms the optimiser picks: nested loop (small/indexed inner), hash join (large, equality), merge join (both sorted).

### Key points
- Join types and NULL behaviour
- Semi/anti joins via EXISTS
- ON vs WHERE with outer joins
- NOT IN + NULL trap

### Mistakes
- Joining one-to-many tables and then summing (fan-out double counting); aggregate first, then join.

### Follow-ups
- Why can a join multiply row counts unexpectedly?

## Subqueries and CTEs (including recursive CTEs)
id: sql-subqueries-ctes
level: Medium
time: 7
tags: subquery, cte, recursive cte, correlated subquery
related: sql-joins, sql-window-functions

### Quick
A **subquery** nests a query (scalar, in `IN`/`EXISTS`, or as a derived table); a **correlated** subquery references the outer row and runs per row unless the optimiser decorrelates it. A **CTE** (`WITH`) names a subquery for readability and reuse; **recursive CTEs** walk hierarchies (org charts, category trees, graph traversal).

### Answer
```sql
-- Everyone in a manager's reporting chain
WITH RECURSIVE chain AS (
    SELECT id, name, manager_id, 1 AS depth FROM employees WHERE id = 42
  UNION ALL
    SELECT e.id, e.name, e.manager_id, c.depth + 1
    FROM employees e JOIN chain c ON e.manager_id = c.id
)
SELECT * FROM chain WHERE depth > 1;
```
- PostgreSQL ≥ 12 inlines non-recursive CTEs unless `MATERIALIZED` is specified; older versions always materialised them (an optimisation fence).
- Guard recursive CTEs against cycles (depth limit or path tracking).

### Key points
- Subquery forms and correlation
- CTEs for readability
- Recursive CTE anatomy: anchor + recursive member
- Materialisation behaviour

### Mistakes
- Assuming CTEs are always faster or always slower; check the plan.

### Follow-ups
- Find all subcategories of a category with a recursive CTE.

## Window functions
id: sql-window-functions
level: Medium
time: 10
tags: window functions, row_number, rank, dense_rank, lag, lead, running total, partition by
related: sql-interview-queries, sql-group-by-having

### Quick
Window functions compute over a set of rows related to the current row **without collapsing them**: `func() OVER (PARTITION BY … ORDER BY … ROWS/RANGE …)`. Ranking: `ROW_NUMBER` (unique), `RANK` (gaps on ties), `DENSE_RANK` (no gaps). Offset: `LAG`, `LEAD`. Aggregates as windows: running totals and moving averages.

### Answer
```sql
-- Top 3 earners per department
SELECT * FROM (
  SELECT e.*, DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS r
  FROM employees e
) t WHERE r <= 3;

-- Running total and day-over-day change
SELECT day, revenue,
       SUM(revenue) OVER (ORDER BY day ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total,
       revenue - LAG(revenue) OVER (ORDER BY day) AS change
FROM daily_revenue;

-- 7-day moving average
SELECT day, AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS ma7
FROM daily_revenue;
```
- Window functions run after `WHERE`/`GROUP BY`/`HAVING`, so filter on them in an outer query.
- Default frame with `ORDER BY` is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` (ties grouped): be explicit with `ROWS` for running totals.

### Key points
- OVER, PARTITION BY, ORDER BY, frame
- ROW_NUMBER vs RANK vs DENSE_RANK
- LAG/LEAD for comparisons
- Filter in an outer query

### Mistakes
- Using `WHERE ROW_NUMBER() …` directly (not allowed).

### Follow-ups
- Deduplicate a table keeping the latest row per key (`ROW_NUMBER() … = 1`).

## GROUP BY and HAVING
id: sql-group-by-having
level: Easy
time: 5
tags: group by, having, aggregation, where vs having
related: sql-window-functions

### Quick
`GROUP BY` collapses rows into groups for aggregates (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`). `WHERE` filters rows **before** grouping; `HAVING` filters groups **after**. Logical order: FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → window functions → DISTINCT → ORDER BY → LIMIT.

### Answer
```sql
SELECT customer_id, COUNT(*) AS orders, SUM(total) AS spend
FROM orders
WHERE created_at >= DATE '2026-01-01'
GROUP BY customer_id
HAVING COUNT(*) >= 5
ORDER BY spend DESC;
```
- `COUNT(*)` counts rows; `COUNT(col)` skips NULLs; `COUNT(DISTINCT col)` unique non-null values.
- Conditional aggregation: `SUM(CASE WHEN status = 'REFUNDED' THEN 1 ELSE 0 END)` or `COUNT(*) FILTER (WHERE …)` in PostgreSQL.

### Key points
- WHERE vs HAVING
- Logical query processing order
- COUNT variants and conditional aggregation

### Mistakes
- Selecting non-aggregated columns not in `GROUP BY` (error in standard SQL, arbitrary values in old MySQL modes).

### Follow-ups
- Pivot monthly revenue into columns with conditional aggregation.

## Normalization vs denormalization
id: sql-normalization
level: Medium
time: 7
tags: normalization, 1nf, 2nf, 3nf, denormalization, schema design
related: db-schema-design-question, sql-vs-nosql

### Quick
**Normalisation** removes redundancy so each fact lives in one place: 1NF (atomic values, no repeating groups), 2NF (no partial dependency on part of a composite key), 3NF (no transitive dependency: non-key columns depend only on the key). It prevents update anomalies. **Denormalisation** deliberately duplicates data (summary columns, read tables, embedded documents) to make hot reads cheaper, accepting extra write work and consistency management.

### Answer
- Start normalised (3NF) for transactional systems; denormalise specific read paths once measured.
- Common denormalisations: `order.total` stored instead of summed each time, `comment_count` counters, materialised views, CQRS read models, search indexes.
- Keep denormalised copies consistent via the same transaction, triggers, or events (with eventual consistency).

### Key points
- 1NF/2NF/3NF in one line each
- Anomalies prevented
- Denormalise for measured read hot spots
- How copies stay in sync

### Mistakes
- Storing comma-separated IDs in a column (breaks 1NF, impossible to index/join well).

### Follow-ups
- When does a star schema make sense? (Analytics/OLAP: denormalised dimensions around fact tables.)
