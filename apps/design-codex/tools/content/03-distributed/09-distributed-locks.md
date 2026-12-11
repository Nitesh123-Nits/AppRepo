---
id: distributed-locking
title: Distributed Locks and Fencing Tokens
summary: When you really need a distributed lock, how to build one with Redis, ZooKeeper/etcd or a DB, and why fencing tokens matter.
---
A distributed lock ensures only one process across many machines performs some action at a time. First ask whether you need one at all.

## Do you need a lock?

| Goal | Better alternative |
|---|---|
| Prevent double booking of a seat | Conditional write: `UPDATE seat SET held_by=? WHERE id=? AND held_by IS NULL` |
| Avoid lost updates | Optimistic locking (version column) or atomic DB ops |
| Process each message once | Partitioned queue + idempotent consumer |
| Run a cron job on one instance | Leader election / ShedLock |
| Rate-limit or dedupe | Atomic Redis ops (`INCR`, `SET NX`) |

Locks are for **efficiency** (avoid duplicate expensive work — fine if occasionally violated) or **correctness** (two holders would corrupt data — needs much stronger guarantees). Be clear which one you need.

## Redis lock (single instance)

```text
SET lock:invoice:42 <random-token> NX PX 30000     # acquire with 30 s lease
-- release only if we still own it (atomic via Lua):
if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end
```

- Random token so you never delete someone else's lock after your lease expired.
- Lease (TTL) so a crashed holder doesn't block forever; extend it periodically while working (watchdog — Redisson does this).
- Redis replication is async: on failover the new primary may not have the lock → two holders. **Redlock** (majority of 5 independent Redis nodes) reduces this but still depends on timing assumptions; it's debated for correctness-critical locking.

## The pause problem and fencing tokens

```mermaid
sequenceDiagram
  participant A as Client A
  participant L as Lock service
  participant B as Client B
  participant S as Storage
  A->>L: acquire → token 33
  Note over A: long GC pause… lease expires
  B->>L: acquire → token 34
  B->>S: write (token 34) ✔
  A->>S: write (token 33) ✘ rejected: 33 < 34
```

Any lease-based lock can be held by two clients if one is paused past its lease. Fix: the lock service issues a **monotonically increasing fencing token** with each grant, and the protected resource **rejects writes with an older token**. ZooKeeper (`zxid`/znode version) and etcd (revision) provide these naturally; with a DB you can use a version column.

## ZooKeeper / etcd locks

- ZooKeeper: create an ephemeral sequential znode under `/locks/x`; lowest sequence holds the lock; others watch the node just before theirs (no herd). Session expiry deletes the node.
- etcd: create a key with a lease; use revision ordering; `concurrency` package provides `Mutex`.
- Both are consensus-backed (CP) — correct but slower; suitable for correctness-critical, low-rate locking.

## Database locks

- `SELECT … FOR UPDATE` on a row (within one DB, the simplest correct lock).
- PostgreSQL advisory locks `pg_try_advisory_lock(key)`.
- A `locks` table with `owner, expires_at` and conditional updates (this is how ShedLock works).

## Summary

| Mechanism | Safety | Speed | Use for |
|---|---|---|---|
| Redis `SET NX PX` | Efficiency-grade | Very fast | Avoid duplicate work, short critical sections |
| Redlock | Better, still timing-dependent | Fast | Debated; prefer below for correctness |
| ZooKeeper / etcd + fencing | Correctness-grade | Slower | Leader election, critical exclusive access |
| DB row lock / conditional update | Correctness within one DB | Moderate | Most business invariants |
