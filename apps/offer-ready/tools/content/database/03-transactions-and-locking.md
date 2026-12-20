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

### Explanation
A **transaction** is a group of operations treated as one unit. **ACID** describes its guarantees:

![What the database promises for every transaction](illus:acid)

- **Atomicity**: all operations succeed or none do. In a transfer, debit and credit are both applied, or both rolled back. Implemented with undo/redo logs.
- **Consistency**: the transaction moves the database from one valid state to another, respecting all constraints (primary/foreign keys, `CHECK (balance >= 0)`, unique constraints). If a constraint would be violated, the transaction fails. (Business rules are your responsibility; the database enforces what you declare.)
- **Isolation**: concurrent transactions don't interfere as if they ran one after another, to the degree set by the **isolation level**. Implemented with locks and/or **MVCC** (multi-version concurrency control: readers see a consistent snapshot while writers create new row versions).
- **Durability**: once committed, data survives crashes. The **write-ahead log (WAL)** is flushed to disk before commit is acknowledged; replication adds protection against losing a machine.

**Example**: transferring ₹500 from A to B:
`BEGIN; UPDATE accounts SET balance = balance - 500 WHERE id = 'A' AND balance >= 500; UPDATE accounts SET balance = balance + 500 WHERE id = 'B'; INSERT INTO ledger …; COMMIT;`
If the server crashes after the first update, recovery rolls it back (atomicity). The `balance >= 500` condition plus a check constraint stop overdrafts (consistency). Another transfer from A at the same moment waits for the row lock (isolation). After `COMMIT` returns, the transfer survives a power failure (durability).

### Answer
- Durability knobs trade safety for speed: `synchronous_commit`, `innodb_flush_log_at_trx_commit`, synchronous vs asynchronous replication.
- "Consistency" in ACID (constraints) is different from "consistency" in CAP (linearisability).

### How to say it in the interview
"Atomicity means all of a transaction's changes apply or none do, using undo and redo logs. Consistency means constraints always hold before and after. Isolation means concurrent transactions don't see each other's intermediate effects, according to the isolation level, implemented with locks or MVCC. Durability means committed data survives crashes, because the write-ahead log is flushed before the commit is acknowledged."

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

### Explanation
Isolation levels trade **correctness under concurrency** for **performance**. They're defined by which anomalies they prevent:

| Anomaly | What happens |
|---|---|
| **Dirty read** | You read another transaction's uncommitted change, which may roll back |
| **Non-repeatable read** | You read a row twice and get different values because another transaction committed an update in between |
| **Phantom read** | You run the same query twice and new rows appear (another transaction inserted matching rows) |
| **Lost update** | Two transactions read a value, both update based on it, one overwrites the other |
| **Write skew** | Two transactions read overlapping data, make decisions, and write different rows, together violating a rule (two doctors both go off call because each saw the other on call) |

| Level | Dirty read | Non-repeatable | Phantom | Notes |
|---|---|---|---|---|
| READ UNCOMMITTED | possible | possible | possible | Practically unused |
| READ COMMITTED | prevented | possible | possible | PostgreSQL/Oracle/SQL Server default; each statement sees data committed before it started |
| REPEATABLE READ | prevented | prevented | possible in standard (prevented by PostgreSQL's snapshots; InnoDB uses gap locks for locking reads) | MySQL default; whole transaction sees one snapshot |
| SERIALIZABLE | prevented | prevented | prevented | Also prevents write skew; PostgreSQL's SSI aborts conflicting transactions, which must be retried |

**MVCC**: PostgreSQL and InnoDB keep multiple row versions, so readers don't block writers and vice versa; the isolation level decides which snapshot a statement/transaction sees.

**Practical guidance**: use READ COMMITTED (or the default) and protect specific invariants with **row locks (`SELECT … FOR UPDATE`)**, **optimistic locking (version column)**, **atomic conditional updates**, or **unique/check constraints**. Use SERIALIZABLE for small critical transactions, with retry logic.

### Answer
- **Lost update**: two transactions read-modify-write the same row; prevented by `SELECT … FOR UPDATE`, atomic `UPDATE … SET x = x + 1`, or optimistic version checks.
- **Write skew**: two transactions read overlapping data, each writes a different row, together violating a rule (two doctors both go off-call). Only SERIALIZABLE (or explicit locking of the rows that define the rule / constraint tables) prevents it.
- **MVCC**: readers see a snapshot; writers don't block readers. PostgreSQL keeps old tuple versions (VACUUM cleans them); InnoDB uses undo logs.
- SERIALIZABLE in PostgreSQL (SSI) aborts conflicting transactions with serialization failures: retry them.

### How to say it in the interview
"The levels are defined by the anomalies they allow: read committed prevents dirty reads, repeatable read also prevents non-repeatable reads, and serializable prevents phantoms and write skew too, while MVCC lets readers and writers not block each other. Most systems run at read committed and protect invariants explicitly with row locks, version columns, conditional updates or constraints, reserving serializable, with retries, for small critical transactions."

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

### Explanation
**Locks** stop concurrent transactions from making conflicting changes.
- **Row-level locks**: `UPDATE`/`DELETE` lock the affected rows until commit; `SELECT … FOR UPDATE` locks rows you intend to change (pessimistic locking); `FOR SHARE` allows others to read-lock but not modify.
- **Table locks**: DDL (`ALTER TABLE`) takes strong locks; even a quick migration can block traffic if it waits behind a long transaction, and then everyone queues behind it.
- **Gap/next-key locks** (InnoDB, REPEATABLE READ): lock ranges to prevent phantoms; can cause surprising blocking.
- With **MVCC**, plain reads don't take row locks.

![Each transaction holds what the other needs](illus:deadlock)

**Deadlock**: transaction 1 locks row A and wants B; transaction 2 locks B and wants A. The database detects the cycle and **aborts one** transaction with an error (PostgreSQL `40P01`, MySQL `1213`); the application must **retry** it.

**Preventing deadlocks**
- Access rows in a **consistent order** (e.g. sort account ids before locking both in a transfer).
- **Keep transactions short**; no user think-time or remote calls while holding locks.
- Lock what you need **up front** (`SELECT … FOR UPDATE` both rows at the start, in order).
- Use proper **indexes**: an `UPDATE … WHERE` without an index may lock many more rows (or gaps) than needed.
- Prefer **atomic single statements** (`UPDATE … SET qty = qty - 1 WHERE id = ? AND qty > 0`) over read-modify-write.
- Set **lock timeouts** (`lock_timeout` in PostgreSQL) so waits fail fast instead of piling up.

**Diagnosing**: PostgreSQL `pg_locks` joined with `pg_stat_activity` to see who blocks whom (`pg_blocking_pids`), deadlock details in logs; MySQL `SHOW ENGINE INNODB STATUS` ("LATEST DETECTED DEADLOCK"), `performance_schema.data_locks`.

### Answer
- Missing index on the filtered column → UPDATE scans and locks many rows (InnoDB) → more deadlocks.
- `FOR UPDATE SKIP LOCKED` builds safe work queues in the DB (each worker grabs unlocked rows).
- `NOWAIT` / `lock_timeout` fail fast instead of waiting.
- Diagnose: PostgreSQL logs both statements on deadlock (`log_lock_waits`), `pg_locks` + `pg_stat_activity`; MySQL `SHOW ENGINE INNODB STATUS` "LATEST DETECTED DEADLOCK".
- Table-level locks from DDL (`ALTER TABLE`) can block everything: use online migration tools and `lock_timeout` in migrations.

### How to say it in the interview
"Writes take row locks until commit, SELECT FOR UPDATE takes them explicitly, and DDL takes table locks that can stall traffic behind long transactions. A deadlock is a lock cycle; the database detects it and aborts one transaction, which the application retries. I prevent them by locking rows in a consistent order, keeping transactions short, locking up front, indexing so updates touch only needed rows, using atomic conditional updates and setting lock timeouts, and diagnose with pg_locks or InnoDB status."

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
