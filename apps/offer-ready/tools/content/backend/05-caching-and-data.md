title: Caching, Redis and Database Access
blurb: Redis, caching strategies and invalidation, database transactions, query optimisation and pooling from a service's point of view.
group: Resilience & Data

## Redis: data structures and typical uses
id: redis-fundamentals
level: Medium
time: 10
tags: redis, data structures, persistence, cluster, eviction, single threaded
related: caching-strategies, distributed-locks, prod-redis-outage

### Quick
Redis is an in-memory data store with rich types: **strings** (cache values, counters with `INCR`), **hashes** (objects), **lists** (queues), **sets**, **sorted sets** (leaderboards, rate-limit windows, delayed jobs), **streams** (consumer-group logs), bitmaps, HyperLogLog (cardinality), geospatial. Command execution is single-threaded (atomic per command; Lua scripts for multi-step atomicity), with I/O threads in Redis 6+.

### Answer
- **Persistence**: RDB snapshots and/or AOF; treat a cache as disposable regardless.
- **Eviction** when `maxmemory` is reached: `allkeys-lru`/`allkeys-lfu` for caches, `volatile-*` for keys with TTL, `noeviction` for data you can't lose.
- **Scaling**: replicas for reads and failover (Sentinel), **Redis Cluster** shards keys across 16,384 hash slots (multi-key ops need the same slot: hash tags `{user:42}`).
- **Pitfalls**: big keys (huge hashes/lists) block the server, `KEYS *` in production (use `SCAN`), hot keys, missing TTLs.
- Java clients: Lettuce (Boot default, async/Netty), Redisson (locks, collections), Jedis.

### Key points
- Data structures mapped to use cases
- Single-threaded command execution + Lua
- Eviction policies
- Replication vs cluster sharding
- Operational pitfalls

### Mistakes
- Using Redis as the only copy of critical data without persistence/replication planning.

### Follow-ups
- Implement a leaderboard with sorted sets (`ZINCRBY`, `ZREVRANGE`, `ZREVRANK`): [[hld-real-time-leaderboard]].

## Caching strategies
id: caching-strategies
level: Medium
time: 10
tags: caching, cache aside, read through, write through, write behind, ttl, spring cache
compile: no
related: cache-invalidation, redis-fundamentals, prod-cache-inconsistency

### Quick
**Cache-aside** (lazy loading): read cache → on miss read DB and populate; on write update DB then **delete** the cache key. Most common. **Read-through/write-through**: the cache library loads/writes the DB for you. **Write-behind**: write to cache, flush to DB asynchronously (fast, risk of loss). Always set TTLs, size limits, and decide what happens on cache failure.

### Answer
```java
@Cacheable(cacheNames = "product", key = "#id", unless = "#result == null")
public ProductView get(long id) { return repo.findView(id).orElse(null); }

@CacheEvict(cacheNames = "product", key = "#cmd.id()")
@Transactional
public void update(UpdateProduct cmd) { /* write DB */ }
```
- Local cache (Caffeine) vs distributed (Redis): local is nanoseconds but per-instance and inconsistent across pods; distributed is shared but a network hop. Two-tier (L1 Caffeine short TTL + L2 Redis) is common.
- **Stampede/thundering herd** on hot-key expiry: request coalescing (single flight), probabilistic early refresh, locks per key, or stale-while-revalidate.
- **Penetration** (misses for non-existent keys): cache negative results briefly or use a Bloom filter.
- Cache only what's expensive and read-heavy; measure hit ratio.

### Key points
- Cache-aside flow and delete-on-write
- Write-through vs write-behind trade-offs
- Local vs distributed vs two-tier
- Stampede and penetration mitigations
- TTLs, sizing, hit ratio

### Mistakes
- Updating the cache instead of deleting it on writes (race leaves stale values).

### Follow-ups
- Explain the race in "update DB then set cache" with two concurrent writers.

## Cache invalidation: keeping caches correct
id: cache-invalidation
level: Hard
time: 8
tags: cache invalidation, consistency, ttl, cdc, delete after commit
related: caching-strategies, outbox-pattern, prod-cache-inconsistency

### Quick
Default recipe: write the DB, then **delete** the cache key **after commit**, with a TTL as a safety net. For multiple instances or services, broadcast invalidations (Redis pub/sub, Kafka) or drive them from CDC so every change invalidates exactly once. Accept a bounded staleness window and choose TTLs per data type.

### Answer
- Classic race: reader misses, reads old DB value, writer updates DB and deletes key, reader writes the old value into cache → stale until TTL. Mitigations: short TTLs, **delayed double delete**, versioned values (only write if newer), or CDC-based invalidation.
- Deleting inside the transaction before commit lets a reader repopulate with pre-commit data.
- Local caches across pods: publish invalidation events or keep TTLs very short.
- Some data shouldn't be cached at all (balances during payment flows): read from the source of truth.

### Key points
- Delete after commit + TTL
- The stale-repopulate race and mitigations
- Broadcast/CDC invalidation for fleets
- Per-data staleness budgets

### Mistakes
- Cache keys that don't include all query parameters (wrong data served).

### Follow-ups
- Users see old profile data for minutes after updating: walk through the investigation ([[prod-cache-inconsistency]]).

## Database transactions from the service's point of view
id: db-transactions-service
level: Medium
time: 7
tags: transactions, acid, long transactions, locks, connection usage
related: spring-transaction-management, sql-isolation-levels, hikaricp-connection-pooling

### Quick
Keep transactions **short and local**: load, decide, write, commit. A transaction holds a pooled connection and row locks for its whole duration, so remote calls, user think-time or large loops inside it cause lock waits, deadlocks and pool exhaustion. Push invariants into the database where possible (unique constraints, conditional updates, foreign keys).

### Answer
- Pattern for "call external service then save": call outside the transaction, then open a short transaction to persist; make the combination idempotent.
- Use constraints for correctness under concurrency: a unique index beats "check if exists, then insert".
- Batch writes (JDBC batch) and chunked commits for big jobs.
- Watch `pg_stat_activity` / `information_schema.innodb_trx` for long-running transactions ("idle in transaction" sessions).

### Key points
- Short transactions, no remote calls inside
- Constraints over application checks
- Chunked batch processing
- Monitor long-running transactions

### Mistakes
- Opening a transaction per HTTP request by default (open-in-view) and calling other services inside it.

### Follow-ups
- How do you guarantee unique usernames under concurrent sign-ups? (Unique index + handle the constraint violation.)

## SQL optimisation and indexing for backend services
id: backend-sql-optimization
level: Medium
time: 7
tags: sql optimization, indexing, explain, n+1, query count
related: sql-query-optimization, sql-indexes-composite, jpa-n-plus-one

### Quick
Most backend latency problems are database access patterns: N+1 queries, missing or wrong indexes, fetching too many rows/columns, `OFFSET` pagination, and functions on indexed columns. Measure first (slow query log, `pg_stat_statements`, APM spans), read the plan with `EXPLAIN ANALYZE`, then fix the access pattern before adding hardware or caches.

### Answer
- Count queries per request in tests (Hibernate statistics or datasource-proxy).
- Project only needed columns (DTO projections) to enable index-only scans.
- Batch lookups (`WHERE id IN (...)`) instead of loops.
- Details live in the Database module: [[sql-query-optimization]], [[sql-execution-plans]], [[sql-indexes-composite]].

### Key points
- Measure → plan → fix pattern
- N+1, over-fetching, pagination
- Query counting in tests

### Mistakes
- Adding indexes on every column (slows writes, unused indexes).

### Follow-ups
- A query is fast in staging and slow in production: why? (Data volume/distribution, stale statistics, different plan, parameter sniffing.)

## Connection pooling across a fleet of services
id: backend-connection-pooling
level: Medium
time: 5
tags: connection pooling, pgbouncer, rds proxy, max connections, autoscaling
related: hikaricp-connection-pooling, prod-connection-pool-exhaustion

### Quick
Each pod's pool multiplies: 40 pods × 20 connections = 800 database connections, which can exceed the database's `max_connections` during autoscaling or deploys (old + new pods). Budget connections per service, cap autoscaling, and put a multiplexer (PgBouncer in transaction mode, RDS Proxy) in front of the database when many clients share it.

### Answer
- PgBouncer transaction pooling breaks session features (prepared statements across transactions in older versions, session variables, advisory locks).
- Rolling deploys briefly double the pods: include that in the budget.
- Prefer fewer, busier connections; tune pool size by measuring `hikaricp.connections.pending` and DB CPU.

### Key points
- Fleet-wide connection math
- Multiplexers and their caveats
- Deploy-time doubling

### Mistakes
- Scaling pods horizontally to fix DB slowness (adds connections, makes it worse).

### Follow-ups
- What's PgBouncer's transaction mode and what breaks with it?

## Distributed locks
id: distributed-locks
level: Hard
time: 10
tags: distributed lock, redis, redisson, fencing token, zookeeper, shedlock
related: redis-fundamentals, jpa-optimistic-pessimistic-locking, hld-distributed-job-scheduler

### Quick
A distributed lock ensures only one process across many does something at a time (run a job, process a key). Simple version: Redis `SET lock:key <uniqueToken> NX PX 30000` and release with a Lua script that deletes only if the token matches. But locks with leases can expire while the holder is paused (GC, network), so protect the resource with **fencing tokens** (monotonic numbers checked by the resource) or prefer database constraints / optimistic locking where possible.

### Answer
- Redisson adds watchdog lease renewal and reentrant locks; ZooKeeper/etcd give stronger guarantees with ephemeral nodes and sessions.
- Redlock (multi-node Redis) is debated; for correctness-critical locking use a consensus system or the database.
- Database options: `SELECT … FOR UPDATE`, advisory locks (`pg_try_advisory_lock`), or a lock table with unique constraint (ShedLock for `@Scheduled` jobs).
- Ask "what happens if two holders run at once?": if the answer is "data corruption", you need fencing or idempotency, not just a lock.

### Key points
- SET NX PX with unique token, safe release
- Lease expiry problem
- Fencing tokens
- Stronger alternatives: ZooKeeper/etcd, DB locks
- Prefer idempotency/constraints

### Mistakes
- Releasing with plain `DEL` (can delete another holder's lock after your lease expired).

### Follow-ups
- Make a scheduled job run once across 10 pods (ShedLock or leader election).
