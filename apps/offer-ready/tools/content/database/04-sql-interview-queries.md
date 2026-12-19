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

### Explanation
"Find the second (or Nth) highest salary" tests whether you understand **duplicates, NULLs and ranking**.

**Approaches**
1. **Subquery with MAX** (second highest only): `SELECT MAX(salary) FROM employees WHERE salary < (SELECT MAX(salary) FROM employees);` Simple; handles duplicates of the top salary; returns NULL if there's no second value.
2. **DISTINCT + ORDER BY + OFFSET**: `SELECT DISTINCT salary FROM employees ORDER BY salary DESC LIMIT 1 OFFSET N-1;` Works for any N, but returns **no row** (not NULL) when fewer than N distinct salaries exist; wrap it in a scalar subquery `SELECT (…) AS nth_salary` to return NULL instead (the LeetCode expectation).
3. **DENSE_RANK window function** (most flexible): `SELECT DISTINCT salary FROM (SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS r FROM employees) t WHERE r = N;` Easily extends to **per department** with `PARTITION BY department_id`, and to returning the employees who earn it.

**Why DENSE_RANK, not ROW_NUMBER or RANK**: with salaries 100, 100, 90:
- `ROW_NUMBER` → 1, 2, 3: "second" would be 100 (wrong: that's a duplicate of the highest).
- `RANK` → 1, 1, 3: there's no rank 2 at all.
- `DENSE_RANK` → 1, 1, 2: second highest distinct salary = 90. Correct.

**Edge cases to mention**: duplicates, fewer than N distinct salaries (return NULL), NULL salaries (exclude), ties (return all employees with that salary if asked for people).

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

### How to say it in the interview
"For the second highest, MAX of salaries below the MAX works. For the general Nth I use DENSE_RANK over salary descending and pick rank N, because DENSE_RANK gives tied salaries the same rank without gaps, unlike ROW_NUMBER or RANK, and it extends to per-department with PARTITION BY. I handle fewer than N distinct values by returning NULL through a scalar subquery, and exclude NULL salaries."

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

### Explanation
Duplicates usually come from missing unique constraints, retries without idempotency, or bad imports.

**Finding duplicates**: group by the columns that define "the same thing" and keep groups with more than one row:
`SELECT email, COUNT(*) FROM users GROUP BY email HAVING COUNT(*) > 1;`
To see the full rows, join back or use a window function: `COUNT(*) OVER (PARTITION BY email)`.

**Deleting duplicates while keeping one** (e.g. the oldest):
- **Window function (portable, clear)**:
  `DELETE FROM users WHERE id IN (SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY email ORDER BY created_at, id) AS rn FROM users) t WHERE rn > 1);`
- **Self join** (MySQL style): `DELETE u1 FROM users u1 JOIN users u2 ON u1.email = u2.email AND u1.id > u2.id;` (keeps the smallest id).
- PostgreSQL also offers `USING` and `ctid` for tables without a key.

**Doing it safely in production**
- Decide which row to keep (oldest? most complete? merge child records pointing to duplicates first, or foreign keys break).
- Run in **batches** to avoid long locks; test with a `SELECT` first; back up.
- **Prevent recurrence**: add a **unique constraint/index** afterwards (`CREATE UNIQUE INDEX CONCURRENTLY` in PostgreSQL to avoid blocking), normalise values first (lower-case emails), and use upserts (`INSERT … ON CONFLICT DO NOTHING/UPDATE`) and idempotency keys in the application.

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

### How to say it in the interview
"I find duplicates with GROUP BY on the identifying columns and HAVING COUNT(*) > 1, then delete all but one using ROW_NUMBER partitioned by those columns and ordered by which row to keep, deleting where the row number is above 1, or with a self join. In production I'd decide which row survives, repoint child records, delete in batches, and then add a unique index and use upserts so duplicates can't come back."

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

### Explanation
**Self join**: a table joined to itself, used when rows relate to other rows in the same table, like employees and their managers (`employees(id, name, salary, manager_id, department_id)`).

**Employees earning more than their managers**:
`SELECT e.name AS employee, e.salary, m.name AS manager, m.salary AS manager_salary FROM employees e JOIN employees m ON e.manager_id = m.id WHERE e.salary > m.salary;`
The aliases make it two "copies": `e` for employees, `m` for their managers. An inner join excludes the CEO (no manager); use a left join if you need everyone.

**Department-level aggregates** combine GROUP BY with joins or windows:
- Highest salary per department: `SELECT department_id, MAX(salary) FROM employees GROUP BY department_id;`
- **Employees** who earn the highest salary in their department (returning the people, including ties): use a window function, `RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) = 1`, or join to the grouped max.
- Employees earning above their department's average: `AVG(salary) OVER (PARTITION BY department_id)` compared per row, or a correlated subquery.
- Departments with more than 10 employees: `GROUP BY department_id HAVING COUNT(*) > 10`.
- Departments with no employees: anti join from `departments` with `NOT EXISTS`.

**Tip**: when a question asks for **rows** that relate to a group statistic (max/avg per group), window functions avoid self-joining to the aggregated result and handle ties correctly.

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

### How to say it in the interview
"A self join aliases the same table twice, for example employees e joined to employees m on e.manager_id = m.id, to compare employees with their managers; I use a left join if people without managers must appear. For department-level questions I use GROUP BY for per-department numbers and window functions like RANK or AVG partitioned by department when I need the employees themselves, which also handles ties."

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

### Explanation
"Find users who logged in on at least 3 consecutive days" or "longest streak" are **gaps and islands** problems: find runs (islands) of consecutive values separated by gaps.

**The trick**: within each user, number the dates in order with `ROW_NUMBER()`. For consecutive dates, the date minus its row number is **constant**; it changes whenever there's a gap. That constant becomes a group id.

| user | login_date | rn | login_date − rn days |
|---|---|---|---|
| u1 | 2025-03-01 | 1 | 2025-02-28 |
| u1 | 2025-03-02 | 2 | 2025-02-28 |
| u1 | 2025-03-03 | 3 | 2025-02-28 |
| u1 | 2025-03-05 | 4 | 2025-03-01 |

Rows 1–3 share a group (a 3-day streak); row 4 starts a new island.

**Query shape (PostgreSQL)**:
`WITH d AS (SELECT DISTINCT user_id, login_date FROM logins), g AS (SELECT user_id, login_date, login_date - (ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date))::int AS grp FROM d) SELECT user_id, MIN(login_date) AS start_date, MAX(login_date) AS end_date, COUNT(*) AS days FROM g GROUP BY user_id, grp HAVING COUNT(*) >= 3;`

Key details: **deduplicate dates first** (several logins on the same day would break the arithmetic), convert timestamps to dates in the right time zone, and use the database's date arithmetic (`DATE_SUB(login_date, INTERVAL rn DAY)` in MySQL).

**Alternative**: `LAG(login_date)` to flag where a new streak starts (`login_date - prev > 1`), then a running `SUM` of those flags as the group id. Same result; sometimes easier to explain.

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

### How to say it in the interview
"It's a gaps-and-islands problem. After deduplicating to one row per user per day, I subtract a per-user ROW_NUMBER ordered by date from the date; consecutive days share the same result, so that becomes a group key, and grouping by user and that key gives each streak's start, end and length. An alternative is flagging streak starts with LAG and taking a running sum of the flags."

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

### Explanation
Three patterns cover a large share of SQL interview questions; all use window functions.

**1. Top N per group** ("top 3 products by revenue in each category"):
Rank inside each group, then filter in an outer query:
`WITH r AS (SELECT category, product_id, revenue, ROW_NUMBER() OVER (PARTITION BY category ORDER BY revenue DESC) AS rn FROM product_revenue) SELECT * FROM r WHERE rn <= 3;`
Use `DENSE_RANK`/`RANK` if ties should all be included. (PostgreSQL's `DISTINCT ON` or `LATERAL` joins are alternatives for top-1 per group.)

**2. Running totals / cumulative sums** ("cumulative revenue by day"):
`SELECT day, revenue, SUM(revenue) OVER (ORDER BY day ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total FROM daily_revenue;`
Add `PARTITION BY customer_id` for per-customer running balances; use a frame like `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` for moving averages. Specify `ROWS` (physical rows) vs the default `RANGE` behaviour with duplicate order values.

**3. Month-over-month growth**:
Aggregate per month, then compare with the previous row via `LAG`:
`WITH m AS (SELECT date_trunc('month', created_at) AS month, SUM(total) AS revenue FROM orders WHERE status = 'PAID' GROUP BY 1) SELECT month, revenue, LAG(revenue) OVER (ORDER BY month) AS prev, ROUND(100.0 * (revenue - LAG(revenue) OVER (ORDER BY month)) / NULLIF(LAG(revenue) OVER (ORDER BY month), 0), 2) AS growth_pct FROM m ORDER BY month;`
`NULLIF(…, 0)` avoids division by zero. Missing months (no orders) need a calendar table or `generate_series` left-joined so gaps don't silently compare non-adjacent months.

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

### How to say it in the interview
"For top N per group I rank with ROW_NUMBER or DENSE_RANK partitioned by the group and filter the rank in an outer query. Running totals are SUM over an ordered window with an explicit ROWS frame, partitioned per entity if needed. Month-over-month growth aggregates per month first, then uses LAG to compare with the previous month, guarding division by zero with NULLIF and filling missing months from a calendar or generate_series."

### Key points
- Ranking per partition
- Aggregates inside window ORDER BY
- LAG for period comparisons
- Division-by-zero guard

### Mistakes
- Using `RANK` when exactly N rows per group are required.

### Follow-ups
- Retention: share of users active in month 1 who are active again in month 2.
