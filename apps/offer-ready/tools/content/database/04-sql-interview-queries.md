title: Frequently Asked SQL Queries
blurb: The classic whiteboard SQL problems with clean, portable solutions.
group: SQL

## Second (or Nth) highest salary
id: sql-nth-highest-salary
level: Easy
time: 8
type: coding
tags: sql, dense_rank, subquery, limit offset
related: sql-window-functions

### Quick
Use `DENSE_RANK()` over salaries descending and pick rank N (handles ties); or `SELECT DISTINCT salary … ORDER BY salary DESC LIMIT 1 OFFSET N-1`. Return NULL when there is no Nth salary.

### Answer
```sql
-- Nth highest distinct salary (N = 2), NULL if it doesn't exist
SELECT (
  SELECT salary FROM (
    SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS r FROM employees
  ) t WHERE r = 2 LIMIT 1
) AS second_highest;

-- Per department
SELECT dept_id, salary FROM (
  SELECT dept_id, salary, DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS r
  FROM employees
) t WHERE r = 2;
```
- Classic alternative: `SELECT MAX(salary) FROM employees WHERE salary < (SELECT MAX(salary) FROM employees);`

### Key points
- DENSE_RANK for ties
- NULL when missing
- Per-group variant with PARTITION BY

### Mistakes
- `ROW_NUMBER` gives the wrong answer with duplicate salaries.

### Follow-ups
- Top 3 salaries per department including ties.

## Find and delete duplicate rows
id: sql-duplicates
level: Medium
time: 8
type: coding
tags: sql, duplicates, row_number, group by having
related: sql-window-functions

### Quick
Find duplicates with `GROUP BY key HAVING COUNT(*) > 1`. Delete all but one per key with `ROW_NUMBER() OVER (PARTITION BY key ORDER BY id)` and remove rows numbered > 1. Then add a unique constraint so it can't happen again.

### Answer
```sql
-- Which emails are duplicated?
SELECT email, COUNT(*) FROM users GROUP BY email HAVING COUNT(*) > 1;

-- Keep the oldest row per email (PostgreSQL)
DELETE FROM users u
USING (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY lower(email) ORDER BY id) AS rn FROM users
) d
WHERE u.id = d.id AND d.rn > 1;

CREATE UNIQUE INDEX ux_users_email ON users (lower(email));
```

### Key points
- GROUP BY/HAVING to find
- ROW_NUMBER to choose survivors
- Prevent with a unique index

### Mistakes
- Deleting on a huge table in one statement (long locks, bloat): batch it.

### Follow-ups
- How would you merge the duplicate users' related rows before deleting?

## Employees who earn more than their managers, and department-level aggregates
id: sql-self-join-aggregates
level: Easy
time: 6
type: coding
tags: sql, self join, aggregation
related: sql-joins

### Quick
Self-join the employees table on `e.manager_id = m.id` and compare salaries. For "highest-paid in each department", join to a per-department max or use a window function.

### Answer
```sql
SELECT e.name AS employee
FROM employees e
JOIN employees m ON e.manager_id = m.id
WHERE e.salary > m.salary;

SELECT d.name AS department, e.name, e.salary
FROM employees e
JOIN departments d ON d.id = e.dept_id
WHERE e.salary = (SELECT MAX(salary) FROM employees x WHERE x.dept_id = e.dept_id);
```

### Key points
- Self-join with aliases
- Correlated max per group or window function

### Mistakes
- Forgetting employees without a manager (inner join drops them, which is correct here).

### Follow-ups
- Department average vs company average comparison with a window `AVG() OVER (PARTITION BY dept_id)`.

## Consecutive days / streaks (gaps and islands)
id: sql-gaps-islands
level: Hard
time: 12
type: coding
tags: sql, gaps and islands, window functions, streaks
related: sql-window-functions

### Quick
Number each user's activity dates with `ROW_NUMBER()`, subtract it (as days) from the date: consecutive dates share the same difference ("island key"). Group by that key to get streak start, end and length.

### Answer
```sql
WITH d AS (
  SELECT DISTINCT user_id, activity_date FROM logins
), k AS (
  SELECT user_id, activity_date,
         activity_date - (ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY activity_date))::int AS grp
  FROM d
)
SELECT user_id, MIN(activity_date) AS streak_start, MAX(activity_date) AS streak_end, COUNT(*) AS days
FROM k
GROUP BY user_id, grp
HAVING COUNT(*) >= 3
ORDER BY days DESC;
```
- Same trick finds consecutive numbers, uninterrupted sensor readings, or sessions (use `LAG` and a gap threshold instead).

### Key points
- Island key = value − row number
- DISTINCT dates first
- Group islands, filter by length

### Mistakes
- Forgetting duplicates on the same day (breaks the arithmetic).

### Follow-ups
- Sessionise clickstream events with a 30-minute inactivity gap.

## Top N per group, running totals and month-over-month growth
id: sql-interview-queries
level: Medium
time: 10
type: coding
tags: sql, top n per group, running total, growth, window functions
related: sql-window-functions, sql-nth-highest-salary

### Quick
Top N per group: `ROW_NUMBER()/DENSE_RANK() OVER (PARTITION BY group ORDER BY metric DESC) <= N`. Running total: `SUM() OVER (ORDER BY …)`. Growth: `LAG(metric)` and `(cur − prev) / prev`.

### Answer
```sql
-- Top 2 products by revenue per category
SELECT * FROM (
  SELECT category, product_id, SUM(amount) AS revenue,
         ROW_NUMBER() OVER (PARTITION BY category ORDER BY SUM(amount) DESC) AS rn
  FROM sales GROUP BY category, product_id
) t WHERE rn <= 2;

-- Month-over-month growth
WITH m AS (
  SELECT date_trunc('month', sold_at) AS month, SUM(amount) AS revenue FROM sales GROUP BY 1
)
SELECT month, revenue,
       ROUND(100.0 * (revenue - LAG(revenue) OVER (ORDER BY month)) / NULLIF(LAG(revenue) OVER (ORDER BY month), 0), 1) AS mom_pct
FROM m ORDER BY month;
```
- Window functions can wrap aggregates (`ORDER BY SUM(amount)`) because they run after `GROUP BY`.
- `NULLIF(x, 0)` avoids division by zero.

### Key points
- Ranking per partition
- Aggregates inside window ORDER BY
- LAG for period comparisons
- Division-by-zero guard

### Mistakes
- Using `RANK` when exactly N rows per group are required.

### Follow-ups
- Retention: share of users active in month 1 who are active again in month 2.
