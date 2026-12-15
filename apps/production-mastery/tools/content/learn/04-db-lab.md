---
id: db-lab
title: Database Troubleshooting Lab
blurb: PostgreSQL, MySQL, Oracle and SQL Server: slow queries, locks, deadlocks, pools and Hibernate.
icon: db
order: 4
---

The database is the shared resource in most incidents. Learn to answer four questions fast: **what is running, what is waiting, what is slow, and who is blocking whom.**

## The five-minute database triage

1. **Sessions**: how many are active, idle in transaction, waiting?
2. **Waits**: are sessions waiting on locks, IO or CPU?
3. **Top statements**: which queries consume the most total time?
4. **Capacity**: CPU, IOPS, memory, connections vs limits.
5. **Replication and storage**: lag, free space, WAL/binlog growth.

## PostgreSQL

### What is running now

```sql
SELECT pid, usename, application_name, state, wait_event_type, wait_event,
       now() - query_start AS runtime, left(query, 80) AS query
FROM pg_stat_activity
WHERE state <> 'idle'
ORDER BY runtime DESC
LIMIT 15;
```

### Blocking chains

```sql
SELECT blocked.pid AS blocked, blocking.pid AS blocking,
       now() - blocking.xact_start AS held, left(blocking.query, 60) AS blocking_query
FROM pg_stat_activity blocked
JOIN pg_stat_activity blocking ON blocking.pid = ANY (pg_blocking_pids(blocked.pid));
```

The root blocker is the pid that is not itself blocked.

### Idle in transaction

```sql
SELECT pid, now() - xact_start AS age, state, left(query, 60)
FROM pg_stat_activity
WHERE state = 'idle in transaction'
ORDER BY xact_start;
```

These sessions hold locks and pool connections. Fix the application, and set `idle_in_transaction_session_timeout` as a safety net.

### Top queries (pg_stat_statements)

```sql
SELECT left(query, 80) AS q, calls,
       round(total_exec_time) AS total_ms,
       round(mean_exec_time::numeric, 1) AS mean_ms,
       rows
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 10;
```

### Read an execution plan

```sql
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE customer_id = 42 AND status = 'OPEN';
```

| Plan feature | Meaning |
|---|---|
| `Seq Scan` + large `Rows Removed by Filter` | Missing or unusable index |
| `Index Scan` + low `actual time` | Healthy |
| `rows=10` estimated, `actual rows=2000000` | Stale statistics or correlation: run `ANALYZE` |
| `Sort Method: external merge Disk` | `work_mem` too low for this sort |
| `Nested Loop` with huge outer rows | Join order or missing index |
| `Buffers: read=...` high | Data not in cache; IO bound |

> [!WARN] `EXPLAIN ANALYZE` executes the statement. For writes, wrap it in `BEGIN; ... ROLLBACK;`.

### Indexing rules that matter

- Order composite index columns: **equality** columns first, then **range**, then **sort**.
- A function on a column (`lower(email)`, `date(created_at)`) needs a matching expression index.
- Create on busy tables with `CREATE INDEX CONCURRENTLY`.
- Drop unused indexes (`idx_scan = 0` over weeks): they slow writes.

### Vacuum and bloat

```sql
SELECT relname, n_live_tup, n_dead_tup, last_autovacuum
FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 10;
```

Large dead tuples with an old `last_autovacuum` usually means a long transaction, an abandoned replication slot or a prepared transaction is pinning old row versions.

### Deadlocks in PostgreSQL

The log shows both processes, their statements and the lock types. Fix by consistent lock order and short transactions. Retry on SQLSTATE `40P01`.

## MySQL (InnoDB)

```sql
SHOW FULL PROCESSLIST;
SHOW ENGINE INNODB STATUS\G                 -- LATEST DETECTED DEADLOCK, history list length
SELECT * FROM sys.innodb_lock_waits\G       -- who blocks whom
SELECT * FROM sys.statement_analysis ORDER BY total_latency DESC LIMIT 10;
EXPLAIN ANALYZE SELECT ...;
```

| Signal | Meaning |
|---|---|
| `type: ALL` in EXPLAIN | Full table scan |
| `Using filesort` / `Using temporary` | Sort or group without a supporting index |
| `Waiting for table metadata lock` | A DDL waits behind a long transaction, blocking everyone |
| Large `History list length` | A long transaction blocks purge |
| `Lock wait timeout exceeded` (1205) | Row lock contention |
| `Deadlock found` (1213) | Cycle; the DB rolled one back |

Slow query log plus `pt-query-digest` ranks fingerprints by total time.

## Oracle

```sql
-- Active sessions and waits
SELECT sid, serial#, username, status, event, wait_class, seconds_in_wait, sql_id
FROM v$session WHERE status = 'ACTIVE' AND username IS NOT NULL;

-- Blocking sessions
SELECT sid, blocking_session, event, seconds_in_wait FROM v$session WHERE blocking_session IS NOT NULL;

-- Top SQL by elapsed time
SELECT sql_id, executions, elapsed_time/1e6 AS elapsed_s, buffer_gets, substr(sql_text,1,80)
FROM v$sqlstats ORDER BY elapsed_time DESC FETCH FIRST 10 ROWS ONLY;

-- Plan for a SQL ID
SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY_CURSOR('<sql_id>', NULL, 'ALLSTATS LAST'));
```

Deadlocks appear as `ORA-00060` with a trace file. AWR and ASH reports show historical waits.

## SQL Server

```sql
-- Active requests and blockers
SELECT r.session_id, r.status, r.wait_type, r.blocking_session_id, r.total_elapsed_time, t.text
FROM sys.dm_exec_requests r CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t
WHERE r.session_id > 50;

-- Top queries by CPU
SELECT TOP 10 qs.total_worker_time/qs.execution_count AS avg_cpu, qs.execution_count, t.text
FROM sys.dm_exec_query_stats qs CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) t
ORDER BY qs.total_worker_time DESC;
```

Use Query Store for plan regressions and the `system_health` Extended Events session for deadlock graphs. Error 1205 is a deadlock victim.

## Connection pools (HikariCP)

| Metric | Healthy | Trouble |
|---|---|---|
| `hikaricp_connections_active` | Well under max | At max |
| `hikaricp_connections_pending` | 0 | >0 for over a minute |
| `hikaricp_connections_acquire` p99 | Under 5ms | Near `connectionTimeout` |
| `hikaricp_connections_usage` p99 | Short | Long means held while waiting on slow work |

Sizing: **total connections across all instances must fit within the database's capacity**. A pool of 10-20 per instance usually beats 100. Bigger pools often make an overloaded database slower.

```text
spring.datasource.hikari.maximum-pool-size=15
spring.datasource.hikari.connection-timeout=3000
spring.datasource.hikari.max-lifetime=1500000
spring.datasource.hikari.leak-detection-threshold=20000
```

## Hibernate / JPA problems

| Symptom | Cause | Fix |
|---|---|---|
| Hundreds of tiny queries | N+1 lazy loading | Fetch join, `@EntityGraph`, `@BatchSize`, DTO projection |
| `LazyInitializationException` | Lazy access outside the session | Fetch what you need in the service, return DTOs |
| Connection held for the whole request | Open-session-in-view | Set `spring.jpa.open-in-view=false` |
| Slow flush, high heap | Huge persistence context | Page, clear periodically, bulk operations |
| Update rewrites everything | Missing dirty-checking control | `@DynamicUpdate`, projections for reads |
| Duplicates under concurrency | No unique constraint | Add DB constraint and handle violations |

Show statements while debugging: `logging.level.org.hibernate.SQL=DEBUG` and statistics with `hibernate.generate_statistics=true`. Assert query counts in tests (datasource-proxy).

## Locks and transactions cheat sheet

- **Lock wait**: another transaction holds the row; find the root blocker.
- **Deadlock**: a cycle; the DB aborts one. Fix lock order, shorten transactions, add retries.
- **Long transaction**: pins old versions, delays vacuum, holds locks. Keep them short; no remote calls inside.
- **Isolation**: Read Committed does not stop check-then-act races. Use atomic updates, `SELECT ... FOR UPDATE` or `@Version`.

## Safe DDL in production

1. Review lock level and duration for the exact statement.
2. Set `lock_timeout` so the DDL fails instead of blocking the world.
3. Use online options (`CREATE INDEX CONCURRENTLY`, `pt-online-schema-change`, `gh-ost`).
4. Use expand-contract: add new column, dual-write, backfill, switch reads, then drop old.
5. Rehearse on a production-sized copy.
