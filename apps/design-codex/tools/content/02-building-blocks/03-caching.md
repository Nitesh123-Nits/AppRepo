---
id: caching
title: Caching — Strategies, Eviction, Invalidation
summary: Where to cache, cache-aside vs write-through vs write-back, eviction policies, stampedes, hot keys and consistency.
---
Caching stores the result of expensive work (a DB query, a computation, a remote call) in fast storage so the next request is cheap. It is the single most effective tool for **read latency and read scale** — and the most common source of **stale-data bugs**.

## Where caches live

```mermaid
flowchart TB
  B[Browser cache] --> CDN[CDN edge cache]
  CDN --> LB[Load balancer]
  LB --> App[App server: in-process cache, Caffeine]
  App --> R[(Distributed cache: Redis / Memcached)]
  App --> DB[(Database: buffer pool, query cache)]
```

| Layer | Latency | Scope | Notes |
|---|---|---|---|
| Client / browser | 0 | One user | HTTP `Cache-Control`, ETags |
| CDN | ~10–30 ms | All users per PoP | Static + public content |
| In-process (Caffeine, Guava) | ~100 ns | One instance | Fastest; inconsistent across instances; limited by heap |
| Distributed (Redis, Memcached) | ~0.5–1 ms | All instances | Shared, survives app restarts, network hop |
| DB internal | — | — | Buffer pool; don't rely on it for app-level scale |

## Read/write strategies

### Cache-aside (lazy loading) — the default
App checks cache → on miss reads DB → writes value into cache with a TTL. On update: write DB, then **delete** the cache key.

```java
public Product getProduct(long id) {
    String key = "product:" + id;
    Product cached = redis.get(key);
    if (cached != null) return cached;                 // hit
    Product p = repo.findById(id).orElseThrow();       // miss → DB
    redis.set(key, p, Duration.ofMinutes(10).plusSeconds(rnd.nextInt(60))); // TTL + jitter
    return p;
}

@Transactional
public void updatePrice(long id, BigDecimal price) {
    repo.updatePrice(id, price);
    // delete after commit so a concurrent reader can't re-cache the old row
    TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
        public void afterCommit() { redis.delete("product:" + id); }
    });
}
```

Why **delete, not update**, the cache on writes? Two concurrent writers can update the cache in the opposite order to the DB and leave it permanently wrong. Deleting forces the next reader to load the committed value.

### Read-through
The cache library itself loads from the DB on a miss (e.g. Caffeine `LoadingCache`, Spring `@Cacheable`). Same semantics as cache-aside, cleaner code.

### Write-through
Every write goes to the cache **and** the DB synchronously. Cache is always warm and consistent for reads; writes are slower; caches data that may never be read.

### Write-back (write-behind)
Write to the cache, acknowledge, flush to the DB asynchronously in batches. Very fast writes (counters, likes, metrics); **risk of data loss** if the cache node dies before flushing.

### Write-around
Write only to the DB; the cache fills on reads. Good when written data is rarely re-read soon (logs, bulk imports).

| Strategy | Read latency | Write latency | Consistency | Data-loss risk |
|---|---|---|---|---|
| Cache-aside | Miss = slow first read | Fast | Short staleness window | None |
| Write-through | Fast | Slower | Strong-ish | None |
| Write-back | Fast | Fastest | Cache is source of truth briefly | Yes |
| Write-around | First read slow | Fast | Good | None |

## Eviction policies

- **LRU** (least recently used) — default for most workloads.
- **LFU** (least frequently used) — better when popularity is stable; Redis `allkeys-lfu`.
- **W-TinyLFU** — Caffeine's admission policy; near-optimal hit rate.
- **TTL** — time-based expiry; always set one to bound staleness.
- **FIFO / random** — rarely the best.

## Cache invalidation — the hard part

1. **TTL only** — simplest; accept up to TTL staleness.
2. **Delete on write** (cache-aside) — plus TTL as a safety net.
3. **Event-driven invalidation** — services publish change events (or use CDC from the DB binlog) and a consumer deletes affected keys; works across services.
4. **Versioned keys** — `user:42:v7`; bump version on change, old keys expire naturally.

## Failure modes and fixes

| Problem | What happens | Fix |
|---|---|---|
| **Cache stampede / thundering herd** | Hot key expires; thousands of requests hit the DB at once | Mutex/single-flight per key, request coalescing, early probabilistic refresh, stale-while-revalidate |
| **Synchronized expiry** | Many keys set together expire together | Add random jitter to TTLs |
| **Cache penetration** | Requests for keys that don't exist always miss and hit DB | Cache negative results briefly; Bloom filter of valid ids |
| **Hot key** | One key (celebrity profile) overloads one Redis shard | Local in-process cache in front, replicate key across shards (`key#1..#N`), read replicas |
| **Cache avalanche** | Cache cluster down → entire load on DB | Redis replicas + sentinel/cluster, circuit breaker, rate-limit DB, warm-up |
| **Big keys** | 10 MB value blocks Redis' single thread | Split values, compress, store blob elsewhere |

## Redis essentials for interviews

- Single-threaded command execution (I/O threads optional) → each command is atomic; Lua scripts for multi-step atomic ops.
- Data structures: strings, hashes, lists, sets, **sorted sets** (leaderboards, rate limiting), streams, HyperLogLog, bitmaps, geo.
- Persistence: RDB snapshots and/or AOF; replication is **asynchronous** (a failover can lose acknowledged writes).
- Scaling: Redis Cluster shards keys over **16,384 hash slots**.

> [!INTERVIEW] Whenever you add a cache, say three things: **what is cached and keyed by what, the TTL/invalidation rule, and what happens on a miss storm.** That covers 90% of follow-up questions.
