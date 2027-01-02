---
name: redis-caching
description: "Designs caching with Redis - cache-aside, TTLs, invalidation, stampede protection, key design, serialization, eviction and failure behaviour. Use when adding a cache, fixing stale data or stampedes, or reviewing Redis usage."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Caching with Redis

## Purpose

Take read load off a slower source without serving data that is wrong in a way that matters.

## Scope

Covers Redis as a cache. Using it as a primary store, a queue or a lock service needs other guarantees.

## When to use

- A read is frequent, expensive, and may be slightly old.

## When not to use

- The query lacks an index. Fix the query first.
- Decisions about money, stock or permissions. Read the source of truth.

## Prerequisites

- The current hit rate, latency and size of what you plan to cache.

## Core principles

- A cache is a copy. Say how old it may be, and who pays when it is wrong.
- The system must still work, slower, without the cache.
- Invalidation by expiry is simple. Invalidation by event is precise. Most systems need both.

## Mandatory engineering rules

1. Use cache-aside: read the cache, on a miss read the source, then store with a TTL.
2. Set a TTL on every key, and add random jitter of about 10 percent, so that keys do not expire together.
3. Change the source first and then delete the cache key. Do not write the new value into the cache from the write path.
4. Delete after commit, never inside the transaction.
5. Protect hot keys from a stampede: one loader per key, or refresh early in the background.
6. Cache "not found" for a short time, so that missing ids do not hit the database each time.
7. Put tenant, locale and a schema version into the key: `v2:tenant:42:product:981`.
8. Set short timeouts (around 50 to 200 ms) for Redis calls, and fall through to the source on failure, with a concurrency limit so that the source survives.
9. Set `maxmemory` and an eviction policy (`allkeys-lru` or `allkeys-lfu`) for a pure cache.
10. Serialise as JSON or another explicit format. Never use Java serialization.
11. Never run `KEYS` in production. Use `SCAN`.

## Recommended implementation patterns

- Two levels: a tiny in-process cache (Caffeine, seconds) in front of Redis for very hot keys.
- Versioned keys make a deploy with a new data shape safe.
- Pipelines or `MGET` for several keys, instead of a loop.

## Project structure

```
catalogue/
├── ProductCache.java     # the only class that knows keys and TTLs
└── ProductService.java
```

## Naming conventions

- Keys use colons from general to specific, with the version first.

## Security requirements

- Use TLS, a password or ACL users, and no public address.
- Do not cache one user's response under a key without the user in it.
- Treat cached personal data like stored data: short TTL, deletion on request.

## Performance considerations

- Keep values below about 100 KB. Large values block the single command thread and the network.
- Measure the hit rate per key group. Below about half, the cache may cost more than it saves.

## Testing requirements

- Stop Redis in a test: requests still succeed.
- Fire 100 parallel requests for an expired key: the source is asked once or a few times.
- Update the source and check that the next read is fresh within the promised time.

## Anti-patterns

- Caching without a TTL "because we invalidate".
- One Redis for both the cache and data that must not be evicted.
- `@Cacheable` on a method whose result depends on the current user, without the user in the key.
- Distributed locks in Redis as the only protection for money.

## Code examples

- [`examples/ProductCache.java`](examples/ProductCache.java): Cache-aside with jitter, negative caching, one loader per key and fall-through.

## Implementation checklist

- [ ] The accepted staleness is written down for each kind of data.
- [ ] Every key has a TTL with jitter and a version.
- [ ] The service works with Redis stopped.
- [ ] Hot keys are protected from stampedes.
- [ ] Hit rate, latency and evictions are on a dashboard.

## Definition of Done

- The source load drops by the expected amount, measured.
- Nobody can receive another user's or tenant's cached data.

## References

- [Redis documentation: key eviction](https://redis.io/docs/latest/develop/reference/eviction/)
- [Spring Data Redis](https://docs.spring.io/spring-data/redis/reference/)
