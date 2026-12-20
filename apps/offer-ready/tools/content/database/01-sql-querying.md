title: SQL Querying
blurb: Joins, subqueries, CTEs, window functions and aggregation: the SQL you write live in interviews.
group: SQL

<!-- roadmap:start -->
### Database roadmap
Work down the core path in order. Finish the **must know** topics on the left of each step before moving on; the **go deeper** topics on the right are what separates a good answer from a senior one. Tap the roadmap to enlarge it.

![Database roadmap: core path down the middle, must-know topics on the left, go-deeper topics on the right](illus:roadmap-database)

1. **SQL querying** · [[sql-querying|SQL Querying]]: Joins, GROUP BY & HAVING, Subqueries & CTEs, Window functions. *Go deeper:* Semi & anti joins.
2. **Interview queries** · [[sql-interview-queries|Frequently Asked SQL Queries]]: Nth highest salary, Duplicate rows, Top N per group. *Go deeper:* Gaps and islands, Running totals.
3. **Indexes & performance** · [[indexes-and-performance|Indexes and Query Performance]]: B+ tree indexes, Composite indexes, Reading EXPLAIN. *Go deeper:* Covering indexes, Partitioning.
4. **Transactions** · [[transactions-and-locking|Transactions, Isolation and Locking]]: ACID, Isolation levels, Locks & deadlocks. *Go deeper:* MVCC, Optimistic locking.
5. **NoSQL** · [[nosql|NoSQL Databases]]: NoSQL types, Partition keys, Replication. *Go deeper:* MongoDB, Cassandra, DynamoDB.
6. **Database design** · [[database-design|Database Design Questions]]: SQL vs NoSQL choice, Schema design. *Go deeper:* Normalisation trade-offs.
<!-- roadmap:end -->

## Joins: inner, outer, semi and anti joins
id: sql-joins
level: Easy
time: 7
tags: sql, joins, left join, anti join, exists
related: sql-subqueries-ctes, sql-interview-queries

### Quick
`INNER JOIN` keeps matching rows; `LEFT JOIN` keeps all left rows with NULLs where nothing matches; `FULL OUTER` keeps both sides; `CROSS JOIN` is the Cartesian product. **Semi-join** ("has at least one") is `EXISTS`; **anti-join** ("has none") is `NOT EXISTS` or `LEFT JOIN … WHERE right.id IS NULL`.

### Explanation
A **join** combines rows from two tables based on a related column. Picture `customers(id, name)` and `orders(id, customer_id, total)`.

![Shaded area = rows returned](illus:sql-joins)

- **INNER JOIN**: only rows with a match on both sides. "Orders with their customer name." Customers without orders and orders with an unknown customer disappear.
- **LEFT (OUTER) JOIN**: every row from the left table, plus matching right rows, with `NULL`s where there's no match. "All customers and their orders, including customers who never ordered."
- **RIGHT JOIN**: the mirror image (usually rewritten as a LEFT JOIN for readability).
- **FULL OUTER JOIN**: all rows from both sides, matched where possible. Useful for reconciliation ("rows in system A or B but not both").
- **CROSS JOIN**: every combination (Cartesian product); for generating grids like dates × products.
- **SELF JOIN**: a table joined to itself with aliases: employees and their managers.

**Semi and anti joins** (asked surprisingly often):
- **Semi join**: "customers who **have** at least one order", returning each customer once: `WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)`. Using `JOIN` instead would duplicate customers with many orders.
- **Anti join**: "customers with **no** orders": `WHERE NOT EXISTS (…)` or `LEFT JOIN orders o ON … WHERE o.id IS NULL`. Avoid `NOT IN (subquery)` when the subquery can return `NULL`: one `NULL` makes `NOT IN` return no rows at all.

**Common mistakes**
- Putting a filter on the right table in the `WHERE` clause of a LEFT JOIN (`WHERE o.status = 'PAID'`) turns it back into an inner join; put it in the `ON` clause to keep unmatched left rows.
- Join fan-out: joining orders to both items and payments multiplies rows, inflating `SUM`s. Aggregate in subqueries/CTEs first.

**How the database executes joins**: nested loop (good when the outer side is small and the inner side is indexed), hash join (large unsorted inputs), merge join (inputs already sorted). Indexes on join keys matter.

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

### How to say it in the interview
"Inner join keeps only matching rows, left join keeps all left rows with NULLs for missing matches, full outer keeps everything from both sides, and a self join relates rows in the same table. For existence checks I use EXISTS as a semi join and NOT EXISTS as an anti join, avoiding NOT IN with nullable subqueries. I watch for filters in WHERE that turn left joins into inner joins and for row multiplication when joining several one-to-many tables."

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

### Explanation
A **subquery** is a query inside another query:
- **Scalar** subquery returns one value: `WHERE salary > (SELECT AVG(salary) FROM employees)`.
- **IN / EXISTS** subqueries filter by another set.
- **Derived table**: a subquery in `FROM`, treated like a temporary table.
- **Correlated** subquery refers to the outer row (`WHERE e.salary > (SELECT AVG(salary) FROM employees x WHERE x.dept = e.dept)`) and conceptually runs per row; optimisers often rewrite it, but it can be slow.

A **CTE (Common Table Expression)** names a subquery with `WITH name AS (…)` and lets you build a query in readable steps:
`WITH paid AS (SELECT customer_id, SUM(total) AS spent FROM orders WHERE status = 'PAID' GROUP BY customer_id) SELECT c.name, p.spent FROM customers c JOIN paid p ON p.customer_id = c.id WHERE p.spent > 100000;`
CTEs improve readability and can be referenced multiple times. In PostgreSQL 12+, simple CTEs are inlined (optimised like subqueries) unless marked `MATERIALIZED`.

**Recursive CTEs** handle hierarchies and graphs (org charts, category trees, bill of materials):
`WITH RECURSIVE chain AS (SELECT id, manager_id, name, 1 AS depth FROM employees WHERE id = 42 UNION ALL SELECT e.id, e.manager_id, e.name, c.depth + 1 FROM employees e JOIN chain c ON e.id = c.manager_id) SELECT * FROM chain;`
The first part (anchor) starts the recursion; the second part joins the previous level's rows; it stops when no new rows are produced. Add a depth limit or cycle check to protect against loops.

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

### How to say it in the interview
"Subqueries can return a scalar, a set for IN or EXISTS, or a derived table, and correlated ones reference the outer row, which can be slow. CTEs name intermediate steps with WITH, making complex queries readable and reusable within the statement. Recursive CTEs, an anchor plus a recursive part joined with UNION ALL, walk hierarchies like org charts or category trees, and I add a depth limit or cycle check."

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

### Explanation
**Aggregate functions** with `GROUP BY` collapse rows into one row per group. **Window functions** compute values **across related rows while keeping every row**. Syntax: `function() OVER (PARTITION BY … ORDER BY … [frame])`.
- `PARTITION BY` defines the groups (like GROUP BY, but rows aren't collapsed).
- `ORDER BY` defines the order within each partition.
- The **frame** (`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`) defines which rows the function sees (for running and moving calculations).

**Families**
- **Ranking**: `ROW_NUMBER()` (1,2,3,4: unique), `RANK()` (1,2,2,4: gaps after ties), `DENSE_RANK()` (1,2,2,3: no gaps), `NTILE(4)` (quartiles).
- **Offset**: `LAG(col)` / `LEAD(col)` read the previous/next row's value: day-over-day change, time between events.
- **Aggregates over windows**: `SUM(total) OVER (PARTITION BY customer_id ORDER BY created_at)` for running totals, `AVG(...) OVER (… ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)` for 7-day moving averages, `COUNT(*) OVER (PARTITION BY dept)` for group size on each row.
- `FIRST_VALUE`, `LAST_VALUE`, `NTH_VALUE`.

**Classic interview uses**
- **Top N per group**: `ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC)`, then filter `rn <= 3` in an outer query (you can't filter on a window function in the same `WHERE`).
- **Deduplication**: keep `rn = 1` per business key.
- **Running totals, month-over-month growth** with `LAG`.
- **Gaps and islands** (consecutive streaks) with `ROW_NUMBER` differences.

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

### How to say it in the interview
"Window functions compute over a set of related rows defined by PARTITION BY and ORDER BY without collapsing them like GROUP BY does. I use ROW_NUMBER, RANK and DENSE_RANK for top-N per group and deduplication, LAG and LEAD for comparisons with previous rows, and SUM or AVG over a frame for running totals and moving averages. Since window results can't be filtered in the same WHERE, I wrap them in a CTE or subquery."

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

### Explanation
`GROUP BY` collapses rows that share values into one row per group so you can aggregate them with `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`.

**Order of evaluation** (logical, which explains most errors):
`FROM` → `JOIN` → `WHERE` → `GROUP BY` → aggregates → `HAVING` → `SELECT` → `DISTINCT` → `ORDER BY` → `LIMIT`.

- **`WHERE` filters rows before grouping**: you can't use aggregates there (`WHERE COUNT(*) > 5` is invalid).
- **`HAVING` filters groups after aggregation**: `HAVING COUNT(*) > 5`, `HAVING SUM(total) > 100000`.
- Filter as much as possible in `WHERE` (cheaper: fewer rows to group).
- Every non-aggregated column in `SELECT` must be in `GROUP BY` (standard SQL; MySQL's old permissive mode returned arbitrary values).

**Example**: customers with more than 5 paid orders in 2025 and their total spend:
`SELECT customer_id, COUNT(*) AS orders, SUM(total) AS spent FROM orders WHERE status = 'PAID' AND created_at >= '2025-01-01' AND created_at < '2026-01-01' GROUP BY customer_id HAVING COUNT(*) > 5 ORDER BY spent DESC;`

**NULL behaviour**: `COUNT(*)` counts rows, `COUNT(col)` skips NULLs, `SUM/AVG` ignore NULLs, and NULLs form their own group in `GROUP BY`.

**Conditional aggregation** (pivoting): `SUM(CASE WHEN status = 'PAID' THEN 1 ELSE 0 END)` or PostgreSQL's `COUNT(*) FILTER (WHERE status = 'PAID')`, to compute several metrics per group in one pass.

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

### How to say it in the interview
"GROUP BY collapses rows into groups for aggregates. WHERE filters rows before grouping and can't use aggregates; HAVING filters groups after aggregation. I push as much filtering as possible into WHERE, include every non-aggregated selected column in GROUP BY, remember COUNT(*) versus COUNT(column) with NULLs, and use conditional aggregation with CASE or FILTER to compute several metrics per group."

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

### Explanation
**Normalization** organises tables to remove redundancy so each fact is stored once, preventing **anomalies**:
- *Update anomaly*: a customer's email stored in every order row; updating one row leaves others stale.
- *Insert anomaly*: you can't record a product until someone orders it.
- *Delete anomaly*: deleting the last order loses the customer's details.

**Normal forms (the ones that matter in interviews)**
- **1NF**: atomic values, no repeating groups (`phone1, phone2, phone3` columns or comma-separated lists → a separate `customer_phones` table).
- **2NF**: no partial dependency on part of a composite key (in `order_items(order_id, product_id, product_name)`, `product_name` depends only on `product_id` → move to `products`).
- **3NF**: no transitive dependency on non-key columns (`orders(customer_id, customer_city)` → city belongs in `customers`). "Every non-key column depends on the key, the whole key, and nothing but the key."
- **BCNF**: a stricter 3NF for rare multi-key cases.

**Denormalization** deliberately adds redundancy for **read performance**: storing `customer_name` on orders for fast listing, maintaining `order_count` on customers, materialised views, summary tables, or document models that embed related data.
- Costs: extra storage, more complex writes, risk of inconsistency; keep copies in sync with triggers, application logic in the same transaction, events/CDC, or accept eventual consistency.
- **Historical snapshots aren't redundancy**: an order line should store the **price at purchase time**, even though products have a current price; it's a different fact.

**Practical approach**: design normalized (3NF) for OLTP systems, then denormalize specific read paths when measurements show joins or aggregations are the bottleneck. Analytics warehouses use star schemas (denormalized dimensions) on purpose.

### Answer
- Start normalised (3NF) for transactional systems; denormalise specific read paths once measured.
- Common denormalisations: `order.total` stored instead of summed each time, `comment_count` counters, materialised views, CQRS read models, search indexes.
- Keep denormalised copies consistent via the same transaction, triggers, or events (with eventual consistency).

### How to say it in the interview
"Normalization stores each fact once to avoid update, insert and delete anomalies: 1NF for atomic values, 2NF to remove partial key dependencies, 3NF to remove transitive ones. I design transactional schemas in 3NF and denormalize selectively, with counters, copied fields, materialised views or read models, when measured read performance needs it, keeping copies consistent through transactions or events. Values like the price at purchase time are historical facts, not redundancy."

### Key points
- 1NF/2NF/3NF in one line each
- Anomalies prevented
- Denormalise for measured read hot spots
- How copies stay in sync

### Mistakes
- Storing comma-separated IDs in a column (breaks 1NF, impossible to index/join well).

### Follow-ups
- When does a star schema make sense? (Analytics/OLAP: denormalised dimensions around fact tables.)
