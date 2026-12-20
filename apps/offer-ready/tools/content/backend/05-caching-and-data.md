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

### Explanation
**Redis** is an in-memory data store with rich data structures, single-threaded command execution (so each command is atomic) and sub-millisecond latency. It's used as a cache, but also for counters, locks, queues, leaderboards and sessions.

**Data structures and typical uses**
| Type | Commands | Use |
|---|---|---|
| String | `GET/SET`, `SET NX EX`, `INCR` | Cache values, counters, rate limits, simple locks |
| Hash | `HSET/HGET/HINCRBY` | Objects with fields (user profile, cart) |
| List | `LPUSH/RPOP`, `LRANGE` | Recent items, simple queues |
| Set | `SADD/SISMEMBER/SINTER` | Unique visitors, tags, dedupe |
| Sorted set | `ZADD/ZINCRBY/ZREVRANGE/ZRANK` | Leaderboards, priority queues, time-ordered indexes, sliding-window rate limiting |
| Stream | `XADD/XREADGROUP/XACK` | Lightweight event log with consumer groups |
| Bitmap / HyperLogLog | `SETBIT`, `PFADD/PFCOUNT` | Daily active flags, approximate unique counts |
| Geo | `GEOADD/GEOSEARCH` | Nearby search |
| Pub/Sub | `PUBLISH/SUBSCRIBE` | Fire-and-forget broadcasts (no persistence) |

**Atomic multi-step logic**: Lua scripts (`EVAL`) or `MULTI/EXEC` transactions.

**Expiry and eviction**: per-key TTLs; when memory is full, `maxmemory-policy` (e.g. `allkeys-lru`, `volatile-ttl`) decides what to evict.

**Persistence and HA**: RDB snapshots and/or AOF logs; replication with Sentinel for failover, or **Redis Cluster** for sharding across nodes (16,384 hash slots; multi-key operations must use the same slot via `{hash tags}`). Managed: AWS ElastiCache/MemoryDB.

**Cautions**: memory is expensive, so size carefully; avoid huge keys and O(n) commands on large collections (`KEYS *`, big `HGETALL`) that block the single thread; replication is async, so it's not a durable source of truth for critical data unless you accept that.

### Answer
- **Persistence**: RDB snapshots and/or AOF; treat a cache as disposable regardless.
- **Eviction** when `maxmemory` is reached: `allkeys-lru`/`allkeys-lfu` for caches, `volatile-*` for keys with TTL, `noeviction` for data you can't lose.
- **Scaling**: replicas for reads and failover (Sentinel), **Redis Cluster** shards keys across 16,384 hash slots (multi-key ops need the same slot: hash tags `{user:42}`).
- **Pitfalls**: big keys (huge hashes/lists) block the server, `KEYS *` in production (use `SCAN`), hot keys, missing TTLs.
- Java clients: Lettuce (Boot default, async/Netty), Redisson (locks, collections), Jedis.

### How to say it in the interview
"Redis is an in-memory store with data structures: strings for caching and counters, hashes for objects, lists and streams for queues, sets for uniqueness, sorted sets for leaderboards and sliding windows, plus geo and HyperLogLog. Commands are atomic because execution is single-threaded, and Lua makes multi-step logic atomic. I use TTLs and an eviction policy, Sentinel or Cluster for availability and sharding, and avoid blocking commands on big keys, treating it as a cache or derived store rather than the durable source of truth."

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

### Explanation
Caching stores the results of expensive operations (DB queries, remote calls, computations) in fast storage so repeated requests are cheaper.

![The most common strategy: cache-aside with a TTL](illus:cache-aside)

**Read strategies**
- **Cache-aside (lazy loading)**, the most common: the application checks the cache; on a miss it loads from the database and puts the result in the cache with a TTL. Simple and resilient (if the cache is down, read the DB). In Spring: `@Cacheable("products")`.
- **Read-through**: the cache library itself loads missing entries via a loader (Caffeine `LoadingCache`).

**Write strategies**
- **Write-through**: write to the cache and the database together, so the cache is always fresh for that key (higher write latency).
- **Write-behind (write-back)**: write to the cache, flush to the DB asynchronously in batches; fast, but risks data loss if the cache fails.
- **Write-around**: write only to the DB; the cache is filled on the next read; avoids caching data that's never read.
- **Invalidate on write** (with cache-aside): update the DB, then **delete** the cache key (`@CacheEvict`).

**Where to cache**
- **Local in-process** (Caffeine): nanosecond access, no network, but each instance has its own copy (staleness across instances, memory per instance).
- **Distributed** (Redis): shared across instances, survives app restarts, costs a network hop.
- **Two-level**: small local cache with short TTL in front of Redis for very hot keys.
- **HTTP/CDN caching** for public responses.

**Good candidates**: read-heavy, rarely changing, expensive-to-compute data where slight staleness is acceptable (catalogue, configuration, profiles, reference data). Poor candidates: rapidly changing data needing strong consistency (balances, stock counts for purchase decisions).

**Measure**: hit ratio, latency, evictions; size by working set.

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

### How to say it in the interview
"My default is cache-aside: read from cache, on a miss load from the database and populate with a TTL, and on writes update the database then evict the key. Write-through keeps the cache fresh for writes, write-behind batches writes at the risk of loss, and write-around avoids caching data nobody reads. I pick local Caffeine, Redis or both depending on latency and consistency needs, cache read-heavy data that tolerates brief staleness, and track hit ratio."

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

### Explanation
"There are only two hard things in computer science: cache invalidation and naming things." The difficulty: the database changes, but cached copies (in Redis, in each instance's local cache, in CDNs, in browsers) don't know.

**Techniques**
1. **TTL (time-to-live)**: every entry expires after a period. Simple and a safety net for every other technique; choose the TTL by how stale data may be (seconds for prices, hours for country lists). Add **jitter** so entries don't expire together.
2. **Explicit eviction on write**: after updating the database, delete the cache key. **Delete rather than update**: if two writers update the cache with their values in a different order than their DB commits, the cache ends up wrong; deleting forces the next reader to load the committed value.
3. **Order matters**: update DB, then evict. Even then, a race exists: a reader loads the old value just before the commit and writes it to the cache just after the eviction. Mitigations: short TTLs, **delayed double delete** (evict again after a short delay), or versioned values.
4. **Event-driven invalidation across services**: publish change events (outbox/CDC with Debezium) and let every service holding a cached copy evict it. Works across services that don't share code.
5. **Local caches across instances**: broadcast invalidations (Redis pub/sub, Kafka) or keep TTLs very short.
6. **Versioned keys**: include a version in the key (`product:42:v7`); bumping the version makes old entries unreachable (they expire naturally). Great for CDN assets (fingerprinted file names).
7. **Write-through** for keys that must reflect writes immediately.

**Don't forget**: bulk updates and manual SQL fixes bypass application eviction; negative caching ("not found") must be invalidated when the item is created.

### Answer
- Classic race: reader misses, reads old DB value, writer updates DB and deletes key, reader writes the old value into cache → stale until TTL. Mitigations: short TTLs, **delayed double delete**, versioned values (only write if newer), or CDC-based invalidation.
- Deleting inside the transaction before commit lets a reader repopulate with pre-commit data.
- Local caches across pods: publish invalidation events or keep TTLs very short.
- Some data shouldn't be cached at all (balances during payment flows): read from the source of truth.

### How to say it in the interview
"I combine TTLs with jitter as a safety net, explicit eviction after the database commit, deleting rather than updating to avoid ordering races, and event-driven invalidation via CDC or Kafka when other services or many instances hold copies. For the read-after-evict race I keep TTLs short or use delayed double delete or versioned keys, and versioned URLs for CDN assets."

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

### Explanation
From a service's perspective, a transaction should wrap **one business operation that must be all-or-nothing in one database**: create an order with its lines and an outbox event; transfer money between two accounts in the same database.

**Principles**
- **Transaction boundaries at the service layer** (`@Transactional` on the use-case method), not in controllers and not per repository call.
- **Keep transactions short**: they hold a database connection and row locks. Don't make HTTP calls, send emails or call other services inside a transaction; a slow partner API then holds locks and connections and the pool runs dry. Do remote calls before (gather data) or after (via outbox/events).
- **Don't span services with a DB transaction**: each service owns its data; multi-service consistency uses sagas and the outbox.
- **Choose consistency tools**: unique constraints (prevent duplicates reliably), optimistic locking (`@Version`) for concurrent edits, `SELECT … FOR UPDATE` or atomic conditional updates for contended counters, appropriate isolation levels for specific operations.
- **Idempotency**: retries of the whole operation must be safe (idempotency keys, unique constraints on business keys).
- **Read-only transactions** (`readOnly = true`) for queries; may route to replicas and skip dirty checking.
- **Handle failures**: deadlocks and serialization failures are normal under concurrency; retry the whole transaction a limited number of times.
- **Side effects after commit**: `@TransactionalEventListener(phase = AFTER_COMMIT)` or outbox, so you never send "order confirmed" for an order that rolled back.

### Answer
- Pattern for "call external service then save": call outside the transaction, then open a short transaction to persist; make the combination idempotent.
- Use constraints for correctness under concurrency: a unique index beats "check if exists, then insert".
- Batch writes (JDBC batch) and chunked commits for big jobs.
- Watch `pg_stat_activity` / `information_schema.innodb_trx` for long-running transactions ("idle in transaction" sessions).

### How to say it in the interview
"I wrap each business operation that must be atomic in one service-layer transaction, keep it short, and never make remote calls inside it. Cross-service consistency uses sagas and the outbox, not distributed transactions. Within the database I rely on constraints, optimistic locking or row locks as appropriate, make operations idempotent, retry on deadlocks or serialization failures, and trigger side effects only after commit."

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

### Explanation
Most backend latency problems are database problems. The usual workflow:

1. **Find the slow queries**: APM traces, slow-query log, `pg_stat_statements` (PostgreSQL) or Performance Schema (MySQL), sorted by **total time** (frequency × duration): a 5 ms query run 10,000 times per minute matters more than a 2 s monthly report.
2. **Read the execution plan**: `EXPLAIN ANALYZE` to see whether it does a sequential scan, which index it uses, estimated vs actual rows, sorts and joins.
3. **Fix with the right tool**:
   - **Indexes** matching the `WHERE`, `JOIN` and `ORDER BY` patterns; composite indexes with equality columns first, then range/sort; **covering indexes** (`INCLUDE`) to avoid table lookups.
   - **Rewrite queries**: avoid functions on indexed columns (`WHERE DATE(created_at) = …` → range on `created_at`), avoid `SELECT *`, replace `OFFSET` pagination with keyset, avoid `OR` across columns that prevents index use (or use `UNION`), replace correlated subqueries with joins.
   - **Fix ORM patterns**: N+1 queries (fetch joins, entity graphs, batch fetching), loading entities when a DTO projection suffices, huge `IN` lists.
   - **Batch writes** (JDBC batching, `hibernate.jdbc.batch_size`) instead of row-by-row inserts.
   - **Keep transactions and locks short**.
   - **Caching** for repeated reads; **read replicas** for read-heavy load; **partitioning** for very large tables (by time).
4. **Verify** with the plan and production metrics; watch the write cost of each new index.

**Example**: `SELECT * FROM orders WHERE customer_id = ? AND status = 'PAID' ORDER BY created_at DESC LIMIT 20` doing a full scan → composite index `(customer_id, status, created_at DESC)` turns it into an index range scan returning 20 rows in sorted order, no sort step.

### Answer
- Count queries per request in tests (Hibernate statistics or datasource-proxy).
- Project only needed columns (DTO projections) to enable index-only scans.
- Batch lookups (`WHERE id IN (...)`) instead of loops.
- Details live in the Database module: [[sql-query-optimization]], [[sql-execution-plans]], [[sql-indexes-composite]].

### How to say it in the interview
"I find the queries with the highest total time using pg_stat_statements or traces, read their EXPLAIN ANALYZE plans, and fix them with indexes matching the filter and sort, covering indexes, query rewrites that keep indexes usable, keyset pagination, removing ORM N+1 patterns, batching writes and short transactions, then caching or replicas for read load. I verify the new plan and remember every index adds write cost."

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

### Explanation
Each service instance has its own connection pool (HikariCP). The database has a hard limit on connections (PostgreSQL `max_connections`, often a few hundred), and each connection costs database memory (PostgreSQL uses a process per connection, several MB each).

**The fleet problem**: 40 pods × a pool of 20 = 800 connections, plus batch jobs and admin tools. During a deployment (old and new pods both up) or autoscaling, that number doubles. The database rejects connections or slows down from context switching.

**Approaches**
- **Size pools deliberately**: total across all instances must stay well under the database limit; per-instance pools are usually small (10–20). More connections ≠ more throughput: the database's CPU and disks are the real limit.
- **Connection proxy/pooler**: **PgBouncer** (transaction pooling mode) or **RDS Proxy** multiplexes many client connections onto fewer database connections. Caveat: transaction pooling breaks session-level features (prepared statements across transactions, session variables, advisory locks), so configure the driver accordingly.
- **Shorter transactions** free connections faster (no remote calls inside transactions).
- **Read replicas** with separate pools for read traffic.
- **Fail fast**: short `connectionTimeout` so overload surfaces as quick errors, plus circuit breakers.
- **Monitor**: active/idle/pending connections per instance, acquisition time, and database-side connection counts.
- Serverless/many-small-functions environments especially need a proxy.

### Answer
- PgBouncer transaction pooling breaks session features (prepared statements across transactions in older versions, session variables, advisory locks).
- Rolling deploys briefly double the pods: include that in the budget.
- Prefer fewer, busier connections; tune pool size by measuring `hikaricp.connections.pending` and DB CPU.

### How to say it in the interview
"Pools are per instance, so the real number is pool size times instances, and that doubles during deploys or scaling. I keep per-instance pools small and sized so the fleet total stays under the database limit, use PgBouncer or RDS Proxy to multiplex connections when there are many instances, route reads to replicas, keep transactions short, fail fast on acquisition timeouts, and monitor pending connections and acquisition time."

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

### Explanation
A **distributed lock** ensures that only one process across many instances does something at a time: run a scheduled job once, process a given order once, refresh a shared cache once.

**Implementations**
- **Database**: `SELECT … FOR UPDATE` on a row, PostgreSQL **advisory locks**, or a lock table with a unique key and expiry. Strongly consistent; good when you already have the DB. **ShedLock** uses this for `@Scheduled` jobs.
- **Redis**: `SET lock:key <unique-token> NX PX 30000` (only set if absent, with expiry). Release with a Lua script that deletes the key **only if the value is still your token** (so you never release someone else's lock). Redisson provides locks with automatic renewal ("watchdog"). Redlock (multiple independent Redis nodes) is debated for correctness.
- **ZooKeeper / etcd**: consensus-backed locks using ephemeral nodes or leases; the most correct choice for coordination (leader election).

**The hard problems**
- **Expiry vs long work**: a lock must expire so a crashed holder doesn't block forever, but if your work takes longer than the TTL (GC pause, slow network), the lock expires and **another process acquires it while you're still working**. Renew the lease while working, and/or use **fencing tokens**: each acquisition gets a monotonically increasing number, and the protected resource rejects writes carrying an older token.
- **Clock and network assumptions**: Redis-based locks rely on timing; for correctness-critical work, prefer database constraints/transactions or consensus systems.

**Often you don't need a lock**: unique constraints, idempotency keys, conditional updates (`UPDATE … WHERE status = 'PENDING'`), single-partition consumers in Kafka (one consumer per key) and optimistic locking solve most "only once" problems more safely.

### Answer
- Redisson adds watchdog lease renewal and reentrant locks; ZooKeeper/etcd give stronger guarantees with ephemeral nodes and sessions.
- Redlock (multi-node Redis) is debated; for correctness-critical locking use a consensus system or the database.
- Database options: `SELECT … FOR UPDATE`, advisory locks (`pg_try_advisory_lock`), or a lock table with unique constraint (ShedLock for `@Scheduled` jobs).
- Ask "what happens if two holders run at once?": if the answer is "data corruption", you need fencing or idempotency, not just a lock.

### How to say it in the interview
"A distributed lock coordinates one-at-a-time work across instances. I'd use a database lock or ShedLock for scheduled jobs, Redis SET NX with expiry and a token-checked release for lightweight cases, and ZooKeeper or etcd when correctness is critical. The core risk is a lock expiring while the holder is still working, so I renew leases and use fencing tokens. Often a unique constraint, idempotency key, conditional update or Kafka partitioning removes the need for a lock entirely."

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
