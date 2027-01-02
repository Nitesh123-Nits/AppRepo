---
name: database-migrations
description: "Plans and writes database migrations that run without downtime - expand and contract, lock-safe DDL on PostgreSQL, batched backfills and rollback. Use when adding, renaming, splitting or removing columns or tables on a live system, or reviewing Flyway or Liquibase migrations."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Zero-Downtime Database Migrations

## Purpose

Change a live database without blocking traffic and without a moment in which the running code and the schema disagree.

## Scope

Covers schema changes and backfills on PostgreSQL. The expand and contract approach fits any relational database.

## When to use

- Any schema change to a system that is in use.

## When not to use

- A new database without users. Change it freely until launch.

## Prerequisites

- A migration tool in the pipeline, table sizes, and a tested backup.

## Core principles

- During a deploy, old and new code run together. Every step must suit both.
- The danger of DDL is the lock and the queue behind it, not only the run time.
- Roll forward. Most "down" scripts have never been run.

## Mandatory engineering rules

1. Never edit a migration that has run anywhere outside your machine. Add a new one.
2. Split a breaking change over releases: **expand** (add), **write both**, **backfill**, **switch reads**, **contract** (remove).
3. Set `lock_timeout` (for example 2 s) before DDL and retry. A waiting `ALTER TABLE` blocks every query behind it.
4. Create indexes with `CREATE INDEX CONCURRENTLY`, outside a transaction, and check for invalid leftovers.
5. Add foreign keys and checks as `NOT VALID`, then `VALIDATE CONSTRAINT` in a second step.
6. To set `NOT NULL` on a big table, first add a validated `CHECK (col IS NOT NULL)`, then set it. PostgreSQL 12 and later then skips the scan.
7. Adding a column with a constant default is instant since PostgreSQL 11. A volatile default rewrites the table.
8. Never rename a column in use. Add a new one, move, and drop the old one later.
9. Backfill in batches of 1,000 to 10,000 rows with a commit and a short pause in between, resumable from the last id.
10. Drop a column only after a release in which no code mentions it, including reports and replicas.
11. Run migrations as one job before the rollout, not from every instance at startup.

## Recommended implementation patterns

- A trigger can keep old and new columns in step while several applications write.
- Compare old and new values with a query before switching reads.
- Put the backfill into application code or a job, not into the migration that the deploy waits for.

## Project structure

```
db/migration/
├── V41__customer_add_phone_e164.sql        # expand
├── V42__customer_phone_e164_check.sql      # NOT VALID, then validate
└── V45__customer_drop_phone.sql            # contract, two releases later
```

## Naming conventions

- Names say what happens: `V41__customer_add_phone_e164.sql`.
- Large non-transactional steps get their own file.

## Security requirements

- Use a separate role with DDL rights for migrations.
- Write down who checked the restore, and when, before a destructive step.

## Performance considerations

- Estimate on a copy with production volume. Ten rows prove nothing.
- Watch replication lag during a backfill, and slow down when it grows.

## Testing requirements

- CI applies all migrations to an empty database and to a copy of the previous schema.
- Run the previous release's tests against the new schema.
- Run the backfill twice. The second run changes nothing.

## Anti-patterns

- A column rename and the code change in one deploy.
- `UPDATE big_table SET …` in one transaction.
- `CREATE INDEX` without `CONCURRENTLY` on a busy table.
- Hibernate's `ddl-auto=update` in production.

## Code examples

- [`examples/expand-and-backfill.sql`](examples/expand-and-backfill.sql): Each numbered step is its own deployment or job.

## Implementation checklist

- [ ] The previous release works with the new schema.
- [ ] Each DDL statement has a lock timeout.
- [ ] Indexes are built concurrently, constraints are validated separately.
- [ ] The backfill is batched, resumable and repeatable.
- [ ] The contract step is planned with a date.

## Definition of Done

- The change ran with no errors and no visible latency increase.
- No leftover columns, triggers or flags remain after the contract step.

## References

- [PostgreSQL: ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html)
- [Parallel Change](https://martinfowler.com/bliki/ParallelChange.html)
- [Flyway documentation](https://documentation.red-gate.com/fd)
