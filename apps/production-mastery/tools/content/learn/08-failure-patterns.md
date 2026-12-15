---
id: failure-patterns
title: Architecture Failure Patterns
blurb: Retries, breakers, bulkheads, timeouts, idempotency, outbox, saga, CQRS and more: how each works, fails and is debugged.
icon: layers
order: 8
---

Every resilience pattern solves one failure and can cause another when misused. For each pattern below: how it works, what can go wrong, how to identify it, how to debug it, how to fix it, when to use it and when **not** to.

## Timeouts

**How it works.** A caller stops waiting after a fixed time, freeing its thread, connection and memory.

**What can go wrong.** No timeout (infinite wait) exhausts pools. Timeouts longer than the caller's own deadline waste work. Too short causes false failures and retries.

**Identify.** Threads parked in `socketRead`, pool pending above zero, client latency pinned at one value (for example exactly 30s).

**Debug.** Thread dumps grouped by top frame; compare client and server spans in traces; list every timeout along the path.

**Fix.** Set connect and read timeouts on every client. Use a **deadline budget** that shrinks per hop (edge 3s, service 2s, DB 1s).

**Use when.** Always, for every remote call.

**Do not.** Do not copy one global timeout everywhere, and do not retry timed-out non-idempotent writes without idempotency keys.

## Retries with backoff and jitter

**How it works.** Re-attempt a failed call, waiting longer each time with random jitter.

**What can go wrong.** Retry storms multiply load by the number of layers. Retried writes create duplicates. Retrying permanent errors (4xx) wastes capacity.

**Identify.** Inbound rate far above user traffic during an incident, several attempts per trace, bursts at fixed intervals.

**Debug.** Count attempts per request, find retrying layers, compare request rate with yesterday.

**Fix.** Retry only transient, idempotent failures. Use exponential backoff with full jitter, a **retry budget** (for example 10% of requests) and retry at one layer only.

**Use when.** Short transient faults (network blips, failovers) on idempotent calls.

**Do not.** Do not retry on overload responses without backoff, on 4xx, or on non-idempotent calls without keys.

## Circuit breaker

**How it works.** After failures cross a threshold the breaker opens and calls fail fast. After a wait it half-opens, lets a few calls through and closes if they succeed.

**What can go wrong.** Opens on noise (low traffic, 4xx counted as failures), flaps, or hides failures behind silent fallbacks.

**Identify.** `CallNotPermittedException`, breaker state metric OPEN while the dependency is healthy, fallback rate high.

**Debug.** Read the state timeline, check failure and slow-call rates versus thresholds, test the dependency directly.

**Fix.** Tune window size, minimum calls and thresholds; ignore business exceptions; meter and alert on fallbacks.

**Use when.** A dependency can fail slowly and you can serve a degraded answer.

**Do not.** Do not wrap calls that have no meaningful fallback and no isolation purpose, or put a breaker where one failing instance would block all.

## Bulkhead

**How it works.** Separate pools or semaphores per dependency so one slow dependency cannot consume all threads.

**What can go wrong.** Pools too small reject good traffic; too large provide no isolation; many pools waste resources.

**Identify.** One dependency's slowness stops unrelated endpoints; shared pool saturation.

**Debug.** Thread dumps by dependency frames; per-pool utilisation.

**Fix.** Dedicated bounded pools or semaphores for each critical dependency, sized by Little's law.

**Use when.** Several dependencies with different criticality share one service.

**Do not.** Do not create a bulkhead for every trivial call.

## Rate limiting

**How it works.** Reject or delay requests above a rate (token bucket, sliding window), per client, tenant or globally.

**What can go wrong.** Global limits let one tenant starve others; limits too tight block legitimate bursts; clients that retry instantly worsen it.

**Identify.** Spikes of 429, `Retry-After` headers, one tenant dominating traffic.

**Debug.** Top clients by rate and by 429, quota use over time.

**Fix.** Per-tenant limits, burst allowances, clear `Retry-After`, client backoff, tiered quotas.

**Use when.** Protecting shared capacity and enforcing fairness.

**Do not.** Do not use rate limiting as the only defence against overload; combine with load shedding and capacity planning.

## Backpressure and load shedding

**How it works.** When demand exceeds capacity, slow producers down (bounded queues, pull-based consumption) or drop low-value work early.

**What can go wrong.** Unbounded queues turn overload into memory exhaustion and very old work. Shedding the wrong requests hurts revenue paths.

**Identify.** Queue depth and queue age rising, latency growing linearly with load, OOM from buffers.

**Debug.** Queue depth, oldest-item age, rejection counts per priority.

**Fix.** Bounded queues with explicit rejection (fast 503), priorities (protect checkout over search), timeouts on queued work, autoscaling on queue age.

**Use when.** Any system that can receive more than it can process.

**Do not.** Do not buffer without limit "to be safe".

## Idempotency

**How it works.** The same request applied many times produces the same effect. Clients send an idempotency key; the server stores the result for that key.

**What can go wrong.** Keys not stored atomically with the effect, keys scoped wrong, key reuse with different payloads, or no unique constraint underneath.

**Identify.** Duplicate orders or charges, especially after timeouts or failovers.

**Debug.** Group records by business key and timing, trace duplicate pairs to the retrying layer.

**Fix.** Idempotency-Key header stored in the same transaction as the effect, unique constraint on the business key, return the original result on replay.

**Use when.** Any write that can be retried: payments, orders, messages.

**Do not.** Do not rely on in-memory dedup caches in multi-instance services.

## Transactional outbox

**How it works.** Write the business change and an outbox row in one DB transaction; a relay (poller or CDC) publishes outbox rows to the broker.

**What can go wrong.** Relay stops and events pile up; relay publishes duplicates; outbox table grows without cleanup; events published out of order.

**Identify.** Oldest unsent outbox row age growing, DB state with no matching events.

**Debug.** Backlog count and age, connector status, broker errors, replication slot lag.

**Fix.** Idempotent consumers, monitoring on relay lag, cleanup job, partition by aggregate key.

**Use when.** You must update a database and publish an event reliably (no dual writes).

**Do not.** Do not use it when losing an event does not matter, or publish directly to the broker inside the transaction.

## Saga

**How it works.** A multi-service business flow is a sequence of local transactions, each with a compensating action if a later step fails.

**What can go wrong.** Compensations fail, steps are not idempotent, sagas stall forever, intermediate states leak to users.

**Identify.** Orders stuck in PENDING, charged but not fulfilled, compensation errors.

**Debug.** Query sagas by state and age, check the failing participant, verify idempotency.

**Fix.** Durable orchestrator state, timeouts, retries with backoff, dead-letter and manual resolution queues, explicit pending states.

**Use when.** A business process spans services that cannot share one transaction.

**Do not.** Do not use it inside one database, where a transaction is simpler and safer.

## CQRS and read models

**How it works.** Separate the write model from denormalised read models updated by events.

**What can go wrong.** Projection lag shows stale data, projections break and diverge, rebuilds are slow.

**Identify.** "I just saved it but cannot see it", counts differing between screens.

**Debug.** Measure write-to-visible delay, check consumer lag and DLQs, compare record counts.

**Fix.** Return the written entity to the caller, read-your-writes via version tokens, rebuild tooling, lag alerts.

**Use when.** Reads and writes have very different shapes or scale.

**Do not.** Do not adopt it for simple CRUD.

## Eventual consistency

**How it works.** Replicas, caches and projections converge over time instead of updating atomically.

**What can go wrong.** UI assumes immediacy, users see inconsistent states, conflicts overwrite data silently.

**Identify.** Stale reads after writes, intermittent mismatches that fix themselves.

**Debug.** Probe write-to-visible time, check replica and consumer lag.

**Fix.** Define freshness budgets, route critical reads to the source of truth, use optimistic UI and version checks.

**Use when.** Availability and scale outweigh immediate consistency.

**Do not.** Do not use it for invariants that must hold at once, such as balances or stock.

## Distributed transactions (2PC) and alternatives

**How it works.** Two-phase commit coordinates a prepare and a commit across resources.

**What can go wrong.** Blocking if the coordinator fails, locks held across the network, poor availability and latency.

**Identify.** Prepared transactions stuck, long lock waits, in-doubt transactions.

**Debug.** Inspect prepared transactions (`pg_prepared_xacts`), coordinator logs.

**Fix.** Prefer sagas, outbox and idempotency. If 2PC is unavoidable keep transactions tiny and monitor in-doubt state.

**Use when.** A single organisation controls all resources and strict atomicity is required.

**Do not.** Do not use across microservices on the request path.

## Cache invalidation

**How it works.** Cached copies must be refreshed or removed when the source changes: TTL, explicit delete, write-through, or change-data-capture.

**What can go wrong.** Missing invalidation on one writer, races repopulating old data, stampedes on expiry, avalanche after restarts.

**Identify.** Stale values, DB spikes at TTL boundaries, hit ratio collapse.

**Debug.** Compare cache vs DB for a key, list all writers, check TTL jitter.

**Fix.** Invalidate on every write path or via CDC, TTL as a safety net, jitter, single-flight loading, stale-while-revalidate.

**Use when.** Reads dominate and some staleness is acceptable.

**Do not.** Do not cache data that must be exact at read time without a strict invalidation story.

## Sharding and partitioning

**How it works.** Data or work is split by key across nodes to scale writes and storage.

**What can go wrong.** Hot shards from skewed keys, cross-shard queries and transactions, painful resharding.

**Identify.** One node at 100% while others idle, lag on one partition.

**Debug.** Per-shard QPS and size, top keys.

**Fix.** Better shard keys, key salting for hot keys, consistent hashing, dedicated shards for large tenants.

**Use when.** A single node cannot hold the load or data.

**Do not.** Do not shard early. Vertical scaling and replicas are simpler.

## Hot partitions and hot keys

**How it works.** Traffic concentrates on one partition or key because of key choice or popularity.

**What can go wrong.** Throughput capped at one partition, one cache node saturated.

**Identify.** Skew in per-partition metrics, one pod with a huge share.

**Debug.** Sample keys on the hot partition, `redis-cli --hotkeys`.

**Fix.** Sub-keying, local caches, read replicas, splitting the tenant.

**Use when.** Not applicable: this is a problem to detect, not a pattern to adopt.

**Do not.** Do not assume more consumers or nodes fix skew.

## Load balancing

**How it works.** Requests are spread across instances by an algorithm (round robin, least connections, least request, hashing).

**What can go wrong.** Connection-level balancing with long-lived multiplexed connections pins load; sticky sessions create hot pods; health checks send traffic to sick instances.

**Identify.** Uneven per-pod load and latency, scaling that does not help.

**Debug.** Requests per pod, connections per pod, balancing layer (L4 vs L7).

**Fix.** L7 balancing, least-request, max connection age, outlier ejection, stateless services.

**Use when.** Always, with deep health checks.

**Do not.** Do not use L4 balancing for gRPC or HTTP/2 without connection recycling.

## Graceful degradation

**How it works.** When a dependency fails, the system keeps core functions working with reduced features or stale data.

**What can go wrong.** Fallbacks hide failures, fall back to something expensive, or are never tested.

**Identify.** Fallback metrics rising, users seeing reduced features, no alert.

**Debug.** Fallback and error counters per feature, test with the dependency disabled.

**Fix.** Classify features by criticality, design explicit fallbacks, alert on fallback rate, run failure drills.

**Use when.** Some features are optional relative to the core flow.

**Do not.** Do not degrade silently or fall back to unbounded work.

## Health checks and readiness gating

**How it works.** Liveness says restart me, readiness says send traffic, startup protects slow starts.

**What can go wrong.** Deep liveness checks restart pods during dependency outages; shallow readiness sends traffic to broken pods; thresholds shorter than GC pauses cause flapping.

**Identify.** Restart storms during dependency incidents, readiness flapping.

**Debug.** Probe events, health endpoint timing, GC and throttling at failure time.

**Fix.** Shallow liveness, honest readiness, startup probe, tolerant thresholds.

**Use when.** Always on orchestrated platforms.

**Do not.** Do not make liveness depend on external systems.

## Chaos and failure testing

**How it works.** Inject faults (latency, errors, kills, partitions) to verify the system behaves as designed.

**What can go wrong.** Experiments without guardrails cause real outages; results ignored.

**Identify.** Unknown behaviour under dependency failure; incidents revealing untested paths.

**Debug.** Hypothesis, blast radius, abort conditions, steady-state metrics.

**Fix.** Start in staging with small blast radius, automate, fix what you find.

**Use when.** After the basics (timeouts, breakers, alerts) are in place.

**Do not.** Do not run experiments with no rollback or observability.
