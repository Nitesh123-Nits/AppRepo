title: Transactions, Isolation and Locking
blurb: ACID, isolation levels and their anomalies, MVCC, locks and database deadlocks.
group: SQL

## ACID transactions
id: sql-acid
level: Easy
time: 5
tags: acid, atomicity, consistency, isolation, durability, wal
related: sql-isolation-levels, acid-vs-base

### Quick
**Atomicity**: all or nothing (undo/rollback). **Consistency**: constraints hold before and after. **Isolation**: concurrent transactions don't see each other's partial work (to the degree set by the isolation level). **Durability**: committed data survives crashes (write-ahead log flushed to disk, replicated if configured).

### Answer
- Durability knobs trade safety for speed: `synchronous_commit`, `innodb_flush_log_at_trx_commit`, synchronous vs asynchronous replication.
- "Consistency" in ACID (constraints) is different from "consistency" in CAP (linearisability).

### Key points
- One-line definition of each letter
- WAL and durability settings
- ACID C vs CAP C

### Mistakes
- Treating isolation as all-or-nothing; most databases default to READ COMMITTED.

### Follow-ups
- What exactly happens on commit in PostgreSQL? (WAL record flushed, then visible to others via MVCC snapshot rules.)

## Isolation levels and anomalies
id: sql-isolation-levels
level: Hard
time: 12
tags: isolation levels, dirty read, non-repeatable read, phantom, write skew, mvcc, serializable
related: spring-transaction-isolation, jpa-optimistic-pessimistic-locking, sql-locks-deadlocks

### Quick
| Level | Dirty read | Non-repeatable read | Phantom | Write skew |
|---|---|---|---|---|
| READ UNCOMMITTED | possible | possible | possible | possible |
| READ COMMITTED | – | possible | possible | possible |
| REPEATABLE READ | – | – | possible in the standard* | possible |
| SERIALIZABLE | – | – | – | – |

*PostgreSQL's REPEATABLE READ is snapshot isolation (no phantoms, but write skew possible); MySQL InnoDB's REPEATABLE READ uses next-key locks for locking reads.

### Answer
- **Lost update**: two transactions read-modify-write the same row; prevented by `SELECT … FOR UPDATE`, atomic `UPDATE … SET x = x + 1`, or optimistic version checks.
- **Write skew**: two transactions read overlapping data, each writes a different row, together violating a rule (two doctors both go off-call). Only SERIALIZABLE (or explicit locking of the rows that define the rule / constraint tables) prevents it.
- **MVCC**: readers see a snapshot; writers don't block readers. PostgreSQL keeps old tuple versions (VACUUM cleans them); InnoDB uses undo logs.
- SERIALIZABLE in PostgreSQL (SSI) aborts conflicting transactions with serialization failures: retry them.

### Key points
- Anomaly table
- Lost update and write skew examples
- Database-specific behaviour (Postgres vs MySQL)
- MVCC basics
- Retry serialization failures

### Mistakes
- Assuming REPEATABLE READ prevents double booking (write skew still possible).

### Follow-ups
- How would you prevent double-booking a meeting room? (Exclusion constraint on time ranges, unique slot rows, or locking the room row.)

## Locks and database deadlocks
id: sql-locks-deadlocks
level: Hard
time: 10
tags: locks, row locks, gap locks, deadlock, lock timeout, for update skip locked
related: sql-isolation-levels, java-deadlock, prod-deadlocks

### Quick
Writers take **row locks** held until commit; `SELECT … FOR UPDATE` takes them on read; InnoDB adds gap/next-key locks for ranges. A **deadlock** happens when transactions lock rows in different orders; the database detects the cycle and aborts one victim (`deadlock detected` / `Deadlock found when trying to get lock`). Prevent with consistent lock ordering, short transactions, proper indexes (so updates don't lock extra rows), and retry the victim.

### Answer
- Missing index on the filtered column → UPDATE scans and locks many rows (InnoDB) → more deadlocks.
- `FOR UPDATE SKIP LOCKED` builds safe work queues in the DB (each worker grabs unlocked rows).
- `NOWAIT` / `lock_timeout` fail fast instead of waiting.
- Diagnose: PostgreSQL logs both statements on deadlock (`log_lock_waits`), `pg_locks` + `pg_stat_activity`; MySQL `SHOW ENGINE INNODB STATUS` "LATEST DETECTED DEADLOCK".
- Table-level locks from DDL (`ALTER TABLE`) can block everything: use online migration tools and `lock_timeout` in migrations.

### Key points
- Row/gap locks held until commit
- Deadlock cause and DB victim selection
- Ordering, indexes, short transactions, retries
- SKIP LOCKED queues
- DDL lock risks

### Mistakes
- Treating deadlock errors as bugs to suppress instead of retrying and fixing ordering.

### Follow-ups
- A migration adding a column froze production for minutes: why? (It waited behind a long transaction while holding a lock request that blocked new queries.)
