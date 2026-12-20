title: HLD Problems: Core Systems
blurb: URL shortener, rate limiter, distributed cache, notifications, autocomplete, API gateway, job scheduler and leaderboard, each answered with the full HLD framework and diagrams.
group: System Design Problems

> [!NOTE] Every design follows the [[hld-framework|HLD framework]]: requirements → estimation → API → data model → architecture (component diagram) → request flows (sequence diagrams) → deep dives → patterns and why → scaling and failures → trade-offs → how to present it. The numbers are illustrative assumptions; state your own in the interview.

## Design a URL Shortener (TinyURL / bit.ly)
id: hld-url-shortener
level: Medium
time: 45
type: design
tags: hld, url shortener, base62, kv store, caching, id generation, cdn
related: lld-url-shortener, consistent-hashing, cdn

### Quick
**Write path**: an app server gets a unique number from a pre-allocated **ID range**, Base62-encodes it to a 7-character code, and stores `code → longUrl` in a **key-value store** (DynamoDB/Cassandra). **Read path** (~100× more traffic): CDN/edge cache → Redis → KV store, then an HTTP 301/302 redirect. Click analytics are published to **Kafka** and processed asynchronously so redirects stay fast. The deep dives are unique ID generation without coordination, caching hot links, and 301 vs 302.

### Problem
Users paste a long URL and get a short link like `sho.rt/aZ3kP9q`. Anyone opening the short link is redirected to the original URL quickly. Links last for years; owners see click statistics.

### Clarifying questions
- Scale? *100M new links a month, read-heavy (~100:1).*
- Custom aliases and expiry? *Yes, optional.*
- Analytics? *Click counts by day, country and referrer, not real-time to the second.*
- Can links be edited after creation? *No; they can be disabled.*

### Functional requirements
- Create a short link (optional custom alias, optional expiry).
- Redirect a short code to the long URL.
- Show click analytics to the owner; disable/delete a link.

### Non-functional requirements
- Redirect latency p99 < 50 ms; redirects 99.99% available (more important than creation).
- Codes are unique and not easily enumerable.
- Durable for years; scale to billions of links.

### Capacity estimation
- Writes: 100M/month ≈ 3.3M/day ≈ **40/s** (peak ~200/s).
- Reads: 100× → **4,000/s** average, peak ~20K/s; viral links far higher locally.
- Storage: 5 years × 1.2B/year = 6B links × ~500 bytes ≈ **3 TB** (×3 replication ≈ 9 TB).
- Code space: 7 Base62 characters = 62⁷ ≈ **3.5 trillion** codes, plenty.
- Cache: the hot 20% of daily-accessed links, a few GB, fits easily in Redis.

### API design
| Method | Endpoint | Request | Response |
|---|---|---|---|
| POST | `/api/v1/links` | `{longUrl, alias?, expiresAt?}` | `201 {code, shortUrl}` |
| GET | `/{code}` | — | `302 Location: longUrl` (404 unknown, 410 expired) |
| GET | `/api/v1/links/{code}/stats?from&to` | — | `{total, byDay[], byCountry[]}` |
| DELETE | `/api/v1/links/{code}` | — | `204` |

### Data model
- **links** (KV store, partition key `code`): `code, long_url, owner_id, created_at, expires_at, status`.
- **owner index**: `owner_id → codes` (secondary index or a separate table) for "my links".
- **clicks** (columnar/OLAP store such as ClickHouse or BigQuery): `code, ts, country, referrer, device`.

**Why a KV store?** The dominant access is "get by code", there are no joins, and the data grows to billions of rows. DynamoDB/Cassandra partition by key and scale horizontally. PostgreSQL also works for a long time with partitioning; mention that you'd pick it if the team already runs it.

### High-level architecture
```mermaid
flowchart LR
    U[Users / browsers] --> CDN[CDN / edge cache]
    CDN --> LB[Load balancer]
    LB --> API[Shortener service<br/>stateless]
    API --> R[(Redis cache)]
    API --> KV[(KV store<br/>DynamoDB / Cassandra)]
    API --> IDA[ID range allocator]
    API --> K[[Kafka: click events]]
    K --> AG[Analytics consumers]
    AG --> OLAP[(ClickHouse / BigQuery)]
    Owner[Owner dashboard] --> API
```

**Components**
- **CDN/edge**: caches redirects for popular links so most traffic never reaches us (only for 301s or short-TTL 302s).
- **Shortener service**: stateless; handles create, redirect, stats queries.
- **ID range allocator**: hands each service instance a block of, say, 10,000 numbers from a DB sequence or ZooKeeper. Instances generate codes locally until the block runs out, so there's no per-request coordination.
- **Redis**: cache-aside for `code → longUrl`, including short-lived negative entries for unknown codes.
- **KV store**: source of truth for links.
- **Kafka + analytics consumers**: every redirect emits a click event; consumers aggregate into the OLAP store.

### Request flows
```mermaid
sequenceDiagram
    participant C as Client
    participant A as Shortener service
    participant I as ID allocator
    participant K as KV store
    C->>A: POST /links {longUrl}
    A->>A: validate URL, check abuse lists
    A->>I: (only when local block is used up) next block
    A->>A: id = next local number, code = base62(permute(id))
    A->>K: conditional put(code → url)
    A-->>C: 201 {shortUrl}
```

```mermaid
sequenceDiagram
    participant B as Browser
    participant E as CDN
    participant A as Shortener service
    participant R as Redis
    participant K as KV store
    participant Q as Kafka
    B->>E: GET /aZ3kP9q
    alt edge hit
        E-->>B: 302 Location
    else miss
        E->>A: GET /aZ3kP9q
        A->>R: get(code)
        alt cache miss
            A->>K: get(code)
            A->>R: set(code, url, ttl)
        end
        A--)Q: click event (async)
        A-->>B: 302 Location
    end
```

### Deep dives
**1. Generating unique, short, non-sequential codes**
| Option | How | Pros | Cons |
|---|---|---|---|
| Hash the URL (MD5/SHA) and take 7 chars | Deterministic | Same URL → same code | Collisions must be checked and retried |
| Random 7 chars | Generate, insert if absent | Unguessable | Collision check on every insert, gets worse as space fills |
| Counter + Base62 | Unique number → encode | No collisions, compact | Sequential codes are guessable; needs distributed counter |
| **Range-based counter + permutation** (chosen) | Pre-allocated blocks; shuffle bits with a bijective function before encoding | Unique without coordination, not sequential | Allocator must be highly available (blocks give slack) |

**2. Caching hot links**: links are immutable, so caching is easy: long TTLs, delete on disable. Viral links are served from the CDN. Negative caching stops attackers from hammering the database with random codes.

**3. 301 vs 302**: 301 (permanent) lets browsers cache the redirect: less load, but you lose click analytics and can't disable the link for users who already cached it. 302 (temporary) sends every click through you. Most shorteners use 302 (or 301 with short `Cache-Control`) because analytics is the product.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Cache-aside + CDN | Redirect path | 100:1 read ratio; immutable data is ideal for caching. |
| Range-based ID allocation | Code generation | Uniqueness without a network call per request. |
| Event streaming (async analytics) | Clicks → Kafka | Redirect latency must not depend on analytics writes. |
| Key-value partitioning | Link storage | Single-key access pattern at billions of rows. |

### Scaling and caching
- Stateless services scale horizontally behind the load balancer.
- KV store partitions by `code` (hash), so load spreads evenly.
- Redis cluster sized for the hot set; CDN absorbs viral spikes.
- Analytics pipeline scales independently by adding Kafka partitions and consumers.

### Failure scenarios
- **KV store region outage**: serve from cache/CDN; multi-region replication for reads; creation can degrade.
- **ID allocator down**: instances keep using their current blocks; make blocks bigger and run the allocator replicated.
- **Kafka down**: buffer events locally for a short time, or drop them (analytics is best-effort, redirects are not).
- **Redis down**: fall back to the KV store (with a circuit breaker to protect it).

### Trade-offs
- Eventual consistency for analytics (minutes) in exchange for fast redirects.
- 302 for analytics accuracy vs 301 for lower load.
- KV store simplicity at scale vs SQL's flexible querying (owner queries need an index).

### Security and abuse
Scan new URLs against malware/phishing lists, rate-limit creation per user/IP, block `javascript:` and internal-network URLs, and offer private links that require login.

### How to present it in the interview
1. Requirements and the 100:1 read ratio (2–3 min).
2. Estimates: 40 writes/s, 4K reads/s, 3 TB, 62⁷ codes (3 min).
3. API and data model (3 min).
4. Draw the architecture and walk both flows (8 min).
5. Deep dive: ID generation options table, caching, 301 vs 302 (12 min).
6. Failures and trade-offs (5 min).

### Follow-ups
- Custom aliases? Conditional insert on the alias key; reserve a separate namespace so generated codes never collide with aliases.
- Delete expired links? A TTL attribute in the KV store plus a lazy expiry check on read.
- How would you count clicks in real time? Stream aggregation (Flink/Kafka Streams) into Redis counters per code and minute.

## Design a distributed Rate Limiter
id: hld-rate-limiter
level: Medium
time: 40
type: design
tags: hld, rate limiter, token bucket, redis, lua, gateway, sliding window
related: rate-limiting, lld-rate-limiter, api-gateway

### Quick
Rate-limit in the **API gateway** (and inside services for business quotas). Each request is mapped to a **key** (API key, user, IP) and a **rule** (e.g. 100/min with bursts of 20). Counter state lives in a **Redis cluster** and is updated atomically with a **Lua script** implementing a token bucket or sliding-window counter, in one round trip. Rules come from a config service, cached locally. Over-limit requests get **429 with Retry-After**. Decide per endpoint whether to **fail open or closed** if Redis is unavailable.

### Problem
Protect public APIs from abuse and overload by limiting requests per client across a fleet of gateway instances, with different limits per plan and endpoint.

### Clarifying questions
- Limit by what? *API key for partners, user id for logged-in users, IP for anonymous.*
- Precision? *Within a few percent is fine; we must not allow 2× bursts.*
- Where? *At the gateway in front of all services.*
- Scale? *500K requests/s across 50 gateway instances, 10M active keys.*

### Functional requirements
- Configurable rules per key type, endpoint and plan (limit, window, burst).
- Reject over-limit requests with 429 and rate-limit headers.
- Admin can update rules without redeploying.

### Non-functional requirements
- < 2 ms added latency at p99.
- Works across many gateway instances (global per-key limits).
- Highly available; a limiter outage must not take down the API.

### Capacity estimation
- 500K checks/s; each is one Redis call → a Redis cluster of ~10 shards (each handles 100K+ ops/s with headroom).
- State: 10M keys × ~100 bytes ≈ **1 GB** (plus replicas).
- Network: 500K × ~200 bytes ≈ 100 MB/s between gateways and Redis.

### API design
- Internal: `allow(key, ruleId, cost=1) → {allowed, remaining, resetAt}`.
- Response headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`.
- Admin: `PUT /rules/{id} {match: {path, method, plan}, algorithm, limit, windowSec, burst}`.

### Data model
- **rules** (PostgreSQL/config store): `id, match, algorithm, limit, window, burst, fail_mode`.
- **counters** (Redis): `rl:{ruleId}:{key}` → hash `{tokens, ts}` with a TTL slightly longer than the window, so idle keys disappear automatically.

### High-level architecture
```mermaid
flowchart LR
    C[Clients] --> LB[Load balancer]
    LB --> GW1[Gateway instance<br/>limiter filter]
    LB --> GW2[Gateway instance<br/>limiter filter]
    GW1 --> RC[(Redis Cluster<br/>counters)]
    GW2 --> RC
    GW1 --> S[Backend services]
    GW2 --> S
    CFG[Rule config service] -->|push / poll| GW1
    CFG -->|push / poll| GW2
    GW1 --> M[Metrics: allowed / blocked per rule]
```

**Components**
- **Limiter filter** in each gateway: extracts the key, matches the rule (from a local in-memory copy), calls Redis, sets headers.
- **Redis Cluster**: shards counters by key hash; replicas for failover.
- **Config service**: stores rules, pushes changes (or gateways poll every few seconds).
- **Metrics**: blocked counts per rule/key reveal abusive clients and mis-sized limits.

### Request flows
```mermaid
sequenceDiagram
    participant C as Client
    participant G as Gateway filter
    participant R as Redis (shard for key)
    participant S as Service
    C->>G: GET /orders (api-key K)
    G->>G: match rule (local cache): 100/min, burst 20
    G->>R: EVALSHA token_bucket(rl:r1:K, now, rate, capacity)
    R-->>G: allowed=1, remaining=57
    G->>S: forward request
    S-->>C: 200 + X-RateLimit-Remaining: 57
    Note over G,R: if allowed=0 → 429 Too Many Requests, Retry-After: 2
```

### Deep dives
**1. Algorithm choice**
| Algorithm | Redis state | Behaviour |
|---|---|---|
| Fixed window counter | 1 integer per window | Simple; allows up to 2× at window edges |
| Sliding window log | Sorted set of timestamps | Exact; memory heavy for high limits |
| Sliding window counter | 2 counters (current + previous window, weighted) | Smooth, cheap; good default |
| **Token bucket** (chosen for APIs) | tokens + last refill time | Allows bursts up to capacity, exact average rate |

**2. Atomicity across instances**: read-modify-write from two gateways at once would double-spend tokens. A Lua script runs atomically inside Redis: read state, refill based on elapsed time, decrement if possible, write back, set TTL, return the result, all in one round trip.

**3. Latency and hot keys**: one Redis round trip (~0.5 ms in-region). For extremely hot keys (a huge partner), give each gateway a local token bucket with a share of the global limit and sync periodically, trading a little precision for no network call.

**4. Fail-open vs fail-closed**: if Redis is unreachable, public read endpoints fail open (allow, with local approximate limiting) so an infrastructure issue doesn't become an outage; expensive or security-sensitive endpoints (login, OTP) fail closed.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Gateway filter (cross-cutting concern) | Limiter in the gateway | One place for all services; services stay simple. |
| Atomic server-side script | Redis Lua | Correctness across many instances without distributed locks. |
| Local cache of configuration | Rules in gateway memory | No extra network call per request. |
| Graceful degradation | Fail-open/closed per rule | Limiter failures shouldn't break the product. |

### Scaling and caching
- Shard Redis by key; add shards as keys or QPS grow.
- Keep the script and rules small; use `EVALSHA` to avoid resending the script.
- Multi-region: per-region limits (simplest), or approximate global limits by splitting quota across regions.

### Failure scenarios
- **Redis shard failover**: a few seconds of errors → fail-open behaviour plus local limiting.
- **Clock skew between gateways**: use Redis `TIME` inside the script, not gateway clocks.
- **Config service down**: gateways keep the last known rules.
- **Misconfigured rule blocks everyone**: canary rule changes, dry-run mode that logs instead of blocking.

### Trade-offs
- Precision vs latency (local buckets vs Redis every time).
- Fail-open (availability) vs fail-closed (protection).
- Per-region vs global limits (simplicity vs accuracy).

### How to present it in the interview
1. Clarify keys, limits, scale, where it runs.
2. Algorithm comparison; pick token bucket.
3. Architecture: gateway filter + Redis cluster + config service.
4. Atomicity via Lua; walk the flow.
5. Hot keys, fail-open/closed, multi-region.

### Follow-ups
- How do you limit by cost (an export endpoint costs 10)? Pass `cost` to the script and subtract that many tokens.
- How do clients behave well? Return `Retry-After`; SDKs back off with jitter.

## Design a Distributed Cache
id: hld-distributed-cache
level: Hard
time: 45
type: design
tags: hld, distributed cache, consistent hashing, replication, eviction, memcached, redis, lru
related: consistent-hashing, redis-fundamentals, hld-caching

### Quick
A cluster of cache nodes, each an in-memory **hash map + LRU list** with TTLs. Clients (or a proxy) route each key to a node using **consistent hashing with virtual nodes**, so adding/removing a node moves only ~1/N of keys. Each partition has a **primary and a replica** for failover. A **cluster manager** (or gossip) tracks membership and health. The deep dives are partitioning, eviction, replication/consistency, hot keys and stampede protection.

### Problem
Design a distributed in-memory cache like Memcached or Redis Cluster that services use to store hot data with sub-millisecond latency at very high throughput.

### Clarifying questions
- Data size and throughput? *10 TB total, 10M ops/s, values up to 1 MB.*
- Durability? *Not required (it's a cache), but losing a node shouldn't drop the hit rate to zero.*
- Consistency? *Eventual between replicas is fine.*
- Operations? *get, set with TTL, delete; maybe increment.*

### Functional requirements
- `get(key)`, `set(key, value, ttl)`, `delete(key)`, `incr(key)`.
- Expire keys by TTL; evict when memory is full.

### Non-functional requirements
- Sub-millisecond p99 latency in-region; 10M ops/s; scale out by adding nodes.
- Survive node failures with minimal hit-rate loss.

### Capacity estimation
- 10 TB of data / 64 GB usable per node ≈ **160 nodes** (plus replicas → ~320).
- 10M ops/s / 320 nodes ≈ 31K ops/s per node: comfortable for an in-memory server (100K+).
- Network: average value 1 KB × 10M ops/s ≈ 10 GB/s cluster-wide.

### API design
- Binary or text protocol over TCP: `GET k`, `SET k v EX ttl`, `DEL k`, `INCR k`, multi-get for batching.
- Client library: `cache.get(key)`, handles routing, connection pooling, retries and timeouts.

### Data model
On each node:
- A hash table `key → entry` and a doubly-linked **LRU list** (or approximated LRU/LFU sampling, like Redis).
- `entry = {value bytes, expiresAt, size}`.
- Memory allocator with slab classes (Memcached) to limit fragmentation.

### High-level architecture
```mermaid
flowchart LR
    S1[Service A<br/>cache client] --> P{{Consistent hash ring<br/>in client or proxy}}
    S2[Service B<br/>cache client] --> P
    P --> N1[(Node 1<br/>primary for slots A)]
    P --> N2[(Node 2<br/>primary for slots B)]
    P --> N3[(Node 3<br/>primary for slots C)]
    N1 -. async replicate .-> R1[(Replica 1)]
    N2 -. async replicate .-> R2[(Replica 2)]
    N3 -. async replicate .-> R3[(Replica 3)]
    CM[Cluster manager<br/>membership + health] --- N1
    CM --- N2
    CM --- N3
    CM -->|topology updates| P
```

**Components**
- **Client library / proxy**: hashes keys onto the ring, keeps connections, retries on failover. Smart clients avoid an extra hop; proxies (Twemproxy, Envoy) simplify clients.
- **Cache nodes**: single-threaded event loop (Redis) or multi-threaded (Memcached), in-memory storage, LRU eviction, TTL expiry.
- **Replicas**: follow a primary asynchronously; promoted on failure.
- **Cluster manager**: membership, health checks, slot/ring assignment, failover decisions (Redis Sentinel/Cluster gossip, or a ZooKeeper/etcd-based controller).

### Request flows
```mermaid
sequenceDiagram
    participant A as App
    participant C as Cache client
    participant N as Node (owner of key)
    participant D as Database
    A->>C: get("user:42")
    C->>C: hash(key) → ring → Node 2
    C->>N: GET user:42
    alt hit
        N-->>A: value
    else miss
        N-->>C: nil
        A->>D: SELECT user 42
        A->>C: set("user:42", value, ttl=300s + jitter)
        C->>N: SET
    end
```

### Deep dives
**1. Partitioning**: `hash mod N` remaps almost every key when N changes, a cold-cache disaster. Consistent hashing (or fixed hash slots like Redis Cluster's 16,384) moves only the affected range. Virtual nodes spread load evenly and let bigger nodes hold more.

**2. Eviction and expiry**
- LRU via hash map + doubly-linked list gives O(1) get/set/evict. Redis approximates LRU/LFU by sampling a few keys to save memory.
- TTL expiry: lazy (check on access) + active (periodically sample keys with TTLs and delete expired ones).

**3. Replication and consistency**: async primary → replica replication keeps latency low; a failover may lose the last few writes, which is acceptable for a cache (the next read refills from the database). Reads go to primaries by default for read-your-writes; optionally to replicas for read scaling.

**4. Hot keys**: one key with 500K reads/s overwhelms its node. Options: a small in-process L1 cache in clients (short TTL), or replicate the key under several names (`key#1..#8`) and pick one at random.

**5. Thundering herd**: when a hot key expires, thousands of clients miss together and hit the database. Use request coalescing/single-flight (one loader, others wait), a short lock key (`SET lock NX PX`), or serve stale while one request refreshes.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Consistent hashing + virtual nodes | Key routing | Minimal key movement on scaling/failure. |
| Primary–replica with failover | Each partition | Node loss doesn't empty that slice of the cache. |
| LRU (hash map + linked list) | Node storage | O(1) operations, keeps hot data in memory. |
| Cache-aside (in clients) | Application usage | Database remains the source of truth. |
| Single-flight / request coalescing | Hot key misses | Prevents stampedes on the database. |

### Scaling and caching
- Add nodes → rebalance slots gradually (migrate keys in the background, redirect clients during migration: Redis `MOVED/ASK`).
- Pipelining and multi-get reduce round trips.
- Keep values small; compress large ones; avoid huge keys that block a single-threaded node.

### Failure scenarios
- **Node crash**: manager detects missed heartbeats, promotes the replica, publishes the new topology; clients retry.
- **Network partition**: avoid split brain by requiring a majority of masters/managers to agree on failover.
- **Whole cache cluster down**: databases get the full load; protect them with circuit breakers and rate limits, and warm the cache gradually.
- **Memory fragmentation/OOM**: `maxmemory` with an eviction policy; monitor evictions and hit ratio.

### Trade-offs
- Smart client (fewer hops, complex clients) vs proxy (simple clients, extra hop).
- Async replication (fast, possible small loss) vs sync (slow; unnecessary for a cache).
- Approximate LRU (less memory) vs exact LRU.

### How to present it in the interview
1. Requirements: ops, sizes, throughput, durability expectations.
2. Estimates → number of nodes.
3. Single-node design (hash map + LRU + TTL).
4. Distribution: consistent hashing, replication, cluster manager; draw it.
5. Deep dives: hot keys, stampede, failover.

### Follow-ups
- Memcached vs Redis? Memcached: simple, multi-threaded, pure cache. Redis: rich data structures (sorted sets, streams), persistence options, Lua, cluster mode.
- Write-through cache for counters? Use Redis `INCR` as the source for ephemeral counters, flushing to the database periodically.

## Design a Notification System
id: hld-notification-system
level: Medium
time: 45
type: design
tags: hld, notifications, push, email, sms, queues, retries, preferences, kafka
related: lld-notification-service, hld-message-queues, idempotency

### Quick
Producers call a **Notification API** (or publish events). The service validates, applies **user preferences** and **rate limits**, renders **templates**, and enqueues per-channel messages into **priority queues** (OTP/transactional ahead of marketing). **Channel workers** (email, SMS, push, in-app) call providers (SES, Twilio, FCM/APNs) with **retries, backoff and provider failover**, recording delivery status. **Idempotency keys** prevent duplicates; failures go to a **dead-letter queue**.

### Problem
Build a central service that every product team uses to notify users through email, SMS, mobile push and in-app messages, at tens of millions of messages a day, without spamming or losing critical messages.

### Clarifying questions
- Channels? *Email, SMS, push (iOS/Android), in-app inbox.*
- Types? *Transactional (OTP, order updates) and marketing campaigns.*
- Scale? *50M notifications/day, campaign bursts of 10M in an hour.*
- Guarantees? *Transactional must be delivered quickly and reliably; marketing best-effort.*

### Functional requirements
- Send a notification to a user (or segment) via chosen channels using templates.
- Respect opt-outs, quiet hours and frequency caps.
- Track status (queued, sent, delivered, failed, opened).
- Schedule notifications and campaigns.

### Non-functional requirements
- OTPs delivered within seconds even during a marketing blast.
- At-least-once sending with deduplication (no double OTPs or double "order shipped").
- Horizontally scalable; provider outages handled gracefully.

### Capacity estimation
- 50M/day ≈ **600/s** average; campaigns push to **3,000/s** for an hour; transactional peak ~1,000/s.
- Status records: 50M × ~300 bytes ≈ 15 GB/day → time-partitioned table or wide-column store, 90-day retention ≈ 1.4 TB.
- Device tokens: 200M users × 2 devices × 200 bytes ≈ 80 GB.

### API design
| Method | Endpoint | Body |
|---|---|---|
| POST | `/v1/notifications` | `{idempotencyKey, userId, template, data, channels?, priority}` → `202 {notificationId}` |
| POST | `/v1/campaigns` | `{segmentId, template, schedule}` |
| GET | `/v1/notifications/{id}` | status per channel |
| PUT | `/v1/users/{id}/preferences` | `{channel, category, enabled, quietHours}` |
| POST | `/v1/devices` | register push token |

### Data model
- **notification** (Cassandra/DynamoDB or partitioned PostgreSQL): `id, user_id, template, priority, created_at` + **delivery** rows `(notification_id, channel, status, provider_id, attempts, updated_at)`.
- **preferences**: `(user_id, channel, category) → enabled, quiet_hours`.
- **devices**: `user_id → [push tokens, platform, last_seen]`.
- **templates**: versioned, localised.
- **dedupe**: Redis `SET idem:{key} NX EX 86400`.

### High-level architecture
```mermaid
flowchart LR
    P1[Order service] --> API[Notification API]
    P2[Auth service: OTP] --> API
    P3[Campaign scheduler] --> API
    API --> DD[(Redis: dedupe + rate limits)]
    API --> PS[(Preferences + devices DB)]
    API --> TPL[Template service]
    API --> QH[[Queue: high priority]]
    API --> QL[[Queue: bulk / marketing]]
    QH --> WE[Email workers]
    QH --> WS[SMS workers]
    QH --> WP[Push workers]
    QL --> WE
    QL --> WP
    WE --> SES[Email providers]
    WS --> TW[SMS providers]
    WP --> FCM[FCM / APNs]
    WE --> ST[(Delivery status store)]
    WS --> ST
    WP --> ST
    WS --> DLQ[[Dead-letter queue]]
    SES -. webhooks: delivered/bounced .-> CB[Callback handler] --> ST
```

**Components**
- **Notification API**: validates, deduplicates, checks preferences/caps, renders templates, enqueues per channel.
- **Queues** (Kafka topics or SQS queues) per priority and channel: isolation so bulk traffic can't delay OTPs.
- **Channel workers**: call providers with timeouts, retries with exponential backoff and jitter, and failover to a secondary provider.
- **Status store + callback handler**: providers report delivered/bounced/opened via webhooks.
- **Campaign scheduler**: expands a segment into per-user messages in batches, throttled.

### Request flows
```mermaid
sequenceDiagram
    participant O as Order service
    participant A as Notification API
    participant R as Redis
    participant Q as High-priority queue
    participant W as Push worker
    participant F as FCM/APNs
    O->>A: POST {idemKey: order-77-shipped, user 42, "shipped"}
    A->>R: SET idem:order-77-shipped NX
    R-->>A: OK (first time)
    A->>A: preferences ok, render template, look up device tokens
    A->>Q: enqueue(push message)
    A-->>O: 202 Accepted
    W->>Q: consume
    W->>F: send
    F-->>W: success (or 5xx → retry with backoff)
    W->>W: record status SENT
```

### Deep dives
**1. Priority isolation**: separate queues and worker pools per priority. Marketing workers have their own concurrency limits so a 10M campaign never starves OTP workers. Within a campaign, throttle to provider rate limits.

**2. Reliability without duplicates**: the queue gives at-least-once delivery to workers. Workers record `(notificationId, channel)` attempts; before sending they check whether it's already SENT. Idempotency keys at the API stop duplicate requests from producers. Exactly-once to a phone is impossible (a provider can deliver and then time out), so we minimise duplicates rather than promise zero.

**3. Provider failures**: per-provider circuit breakers; when the SMS provider's error rate spikes, switch to the backup provider. Retry only retryable errors (timeouts, 5xx), not invalid numbers. After N attempts → DLQ for inspection/replay.

**4. Preferences and compliance**: opt-out checks are mandatory for marketing (legal requirements), quiet hours delay rather than drop, frequency caps per user per day via Redis counters.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Queue-based load levelling | API → queues → workers | Absorbs campaign bursts; producers get fast 202s. |
| Priority queues / bulkheads | Separate queues and pools | OTPs never wait behind marketing. |
| Strategy + adapter | Channel workers and providers | New channels/providers plug in. |
| Retry with backoff + circuit breaker + DLQ | Workers | Transient failures recover; persistent ones don't cause storms. |
| Idempotency keys | API + workers | Producer retries and redeliveries don't double-send. |

### Scaling and caching
- Workers scale on queue lag (KEDA/HPA on lag metrics).
- Cache preferences and device tokens in Redis (read on every send).
- Partition queues by user id to keep per-user ordering where it matters (e.g. order updates).

### Failure scenarios
- **Provider outage** → failover provider; if none, queue backs up and drains later (transactional SLAs at risk → alert).
- **Bad template deploy** → template versioning and validation; roll back quickly.
- **Invalid device tokens** → APNs/FCM report them; delete tokens to stop wasting sends.
- **Queue backlog** → autoscale workers; shed or delay low-priority campaigns.

### Trade-offs
- At-least-once + dedupe vs complexity of trying to be exactly-once.
- Separate queues per priority (isolation) vs simpler single queue.
- Storing every status row (auditability) vs cost (TTL old data).

### How to present it in the interview
1. Requirements; transactional vs marketing is the key distinction.
2. Estimates and burst behaviour.
3. Architecture with priority queues and channel workers.
4. Walk an OTP send and a campaign send.
5. Deep dives: dedupe, provider failover, preferences.

### Follow-ups
- How do you implement an in-app inbox? Store notifications per user in a wide-column table sorted by time; push a badge count over WebSocket; mark read via API.
- How do you handle time zones for campaigns? Store user time zones; the scheduler releases batches when it's the target local time.

## Design Search Autocomplete (typeahead)
id: hld-search-autocomplete
level: Medium
time: 40
type: design
tags: hld, autocomplete, typeahead, trie, top k, caching, data pipeline
related: implement-trie-prefix-tree, cdn, hld-caching

### Quick
Split into two paths. **Offline/near-real-time**: aggregate search logs (Kafka → stream/batch jobs) into `query → frequency` counts, and build a **prefix index** where each prefix stores its **top-K completions** precomputed. **Online**: the suggestion service answers `GET /suggest?q=jav` from an in-memory trie or a Redis/KV store of `prefix → topK`, fronted by **CDN and browser caching** with debounced client requests. Precomputing top-K per prefix turns every lookup into O(prefix length).

### Problem
As users type in a search box, show the 5–10 most popular completions for the current prefix within ~100 ms.

### Clarifying questions
- Ranking? *Popularity (with recency), later personalisation.*
- Freshness? *New trending queries should appear within ~15 minutes.*
- Languages and scale? *English first; 10M daily users, ~20 keystrokes per search.*
- Filter offensive suggestions? *Yes, a blocklist.*

### Functional requirements
- Return top K suggestions for a prefix, ranked by popularity/recency.
- Update counts from new searches; block unsafe terms.

### Non-functional requirements
- p99 < 100 ms end-to-end; very high read QPS; highly available.
- Eventual freshness (minutes) is fine.

### Capacity estimation
- 10M DAU × 10 searches × ~10 keystroke requests (after debouncing) ≈ 1B requests/day ≈ **12K/s**, peak ~40K/s.
- Distinct queries: ~100M; average 20 chars. Storing top-10 for every prefix of the popular 10M queries ≈ 200M prefixes × ~200 bytes ≈ **40 GB**: shard across a few nodes or prune to frequent prefixes.

### API design
- `GET /v1/suggest?q={prefix}&limit=10&lang=en` → `["java streams", "java interview questions", …]`
- Internal: search service emits `SearchPerformed{query, userId, ts}` events.

### Data model
- **query_counts** (batch output): `query, count_7d, count_1h, last_seen`.
- **prefix_index**: `prefix → [(query, score)] top K` in Redis/KV (or an in-memory trie snapshot loaded by each suggestion server).
- **blocklist**: terms to drop.

### High-level architecture
```mermaid
flowchart LR
    U[Browser / app<br/>debounce 100 ms] --> CDN[CDN cache<br/>short TTL per prefix]
    CDN --> LB[Load balancer]
    LB --> SG[Suggestion service<br/>in-memory trie shard]
    SG --> KV[(Prefix → topK store<br/>Redis)]
    S[Search service] --> K[[Kafka: search events]]
    K --> SP[Stream aggregator<br/>Flink: 1-hour counts]
    K --> DL[(Data lake)]
    DL --> BJ[Batch job: 7-day counts]
    SP --> IB[Index builder<br/>compute topK per prefix]
    BJ --> IB
    BL[(Blocklist)] --> IB
    IB --> KV
    IB -->|snapshot| SG
```

**Components**
- **Client**: debounces keystrokes, caches responses for recent prefixes, cancels stale requests.
- **CDN**: caches popular prefixes ("a", "ja", "jav") for a minute; most traffic never reaches servers.
- **Suggestion service**: looks up the prefix in memory (trie or hash map of prefix → topK) or Redis.
- **Data pipeline**: stream job for recent trends, batch job for long-term popularity; index builder merges scores, removes blocked terms, writes new prefix tables, and swaps them in atomically.

### Request flows
```mermaid
sequenceDiagram
    participant B as Browser
    participant C as CDN
    participant S as Suggestion service
    participant R as Prefix store
    B->>B: user types "jav" (debounced)
    B->>C: GET /suggest?q=jav
    alt cached at edge
        C-->>B: top 10
    else miss
        C->>S: GET /suggest?q=jav
        S->>R: get("jav")
        R-->>S: [java streams, java 21 features, …]
        S-->>C: top 10 (Cache-Control: max-age=60)
        C-->>B: top 10
    end
```

### Deep dives
**1. Trie with precomputed top-K**: a plain trie needs a subtree traversal to find the best completions: too slow for short prefixes with millions of descendants. Store the top-K list at every node during the build; a lookup is then O(length of prefix). Memory is controlled by only storing nodes for prefixes of frequent queries and capping K.

**2. Ranking**: `score = w1 × log(count_7d) + w2 × log(count_1h) × recency_boost`. The 1-hour stream count lets trending topics surface within minutes; the 7-day batch count keeps stable favourites.

**3. Updating without downtime**: build a new index version offline, load it into servers (or Redis under new keys), then switch a version pointer. Never update the live trie in place under heavy reads.

**4. Sharding**: by prefix range (a–f, g–m…) or by hash of the first 2–3 characters; route the request to the shard owning the prefix. Hot prefixes are replicated.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| CQRS (separate read model) | Precomputed prefix index | Reads must be O(1)-ish; heavy aggregation happens offline. |
| Lambda architecture (batch + stream) | Counts pipeline | Accurate long-term counts plus fast trend detection. |
| Multi-level caching | Browser → CDN → service memory | Extremely read-heavy, small responses, repeated prefixes. |
| Blue/green data swap | Index versions | Atomic updates without serving partial indexes. |

### Scaling and caching
- Most load is absorbed by client caching and the CDN for 1–3 character prefixes.
- Suggestion servers hold their shard in memory; scale by replicas per shard.

### Failure scenarios
- **Pipeline stalls** → serve the previous index (slightly stale suggestions are fine).
- **Suggestion shard down** → replicas; or return empty suggestions (the search box still works).
- **Poisoning attack** (bots pushing offensive queries) → per-user/IP dedupe in counting, minimum unique-user thresholds, blocklist.

### Trade-offs
- Precomputed top-K (fast reads, big index, delayed updates) vs computing on the fly (fresh, slow).
- Freshness every few minutes vs pipeline cost.

### How to present it in the interview
1. Requirements: latency and freshness.
2. Split online read path and offline build path; draw both.
3. Trie with top-K per node; ranking formula.
4. Caching layers and debouncing.
5. Updates, sharding, abuse.

### Follow-ups
- Personalisation? Merge global suggestions with the user's recent searches (stored per user) at request time.
- Typos? Fuzzy matching with edit distance on a separate index (e.g. Elasticsearch completion suggester with fuzziness).

## Design an API Gateway
id: hld-api-gateway
level: Medium
time: 40
type: design
tags: hld, api gateway, routing, auth, rate limiting, plugins, bff
related: api-gateway, hld-rate-limiter, load-balancing

### Quick
A fleet of **stateless gateway instances** behind a load balancer runs every request through a **filter chain**: TLS termination → authentication (JWT validation with cached keys) → rate limiting → request validation/transformation → **routing** to the right service (via service discovery) with load balancing, timeouts, retries and circuit breakers → response transformation, logging, metrics and tracing. Routes and plugins come from a **control plane** and are pushed to the data plane without restarts.

### Problem
Design the single entry point for all external API traffic of a microservices platform: routing, security, limits and observability in one place.

### Clarifying questions
- Scale? *200K requests/s at peak, hundreds of routes, dozens of backend services.*
- Auth? *OAuth2/JWT for users, API keys for partners.*
- Protocols? *HTTP/REST and WebSockets; gRPC internally.*
- Self-service for teams to add routes? *Yes, via config.*

### Functional requirements
- Route by host/path/method/header to backend services; support canary routing.
- Authenticate (JWT, API keys) and authorise coarse-grained access.
- Rate limit per client; transform requests/responses; aggregate responses for clients (BFF) where needed.

### Non-functional requirements
- Added latency < 5 ms p99; 99.99% availability (it fronts everything).
- Dynamic configuration; strong observability; isolation so one slow backend doesn't exhaust gateway resources.

### Capacity estimation
- 200K req/s; a gateway instance handles ~10–20K req/s (non-blocking I/O) → **15–25 instances** plus headroom across zones.
- Config: hundreds of routes, small; pushed to all instances.

### API design
Data plane: whatever the backend APIs are. Control plane:
- `PUT /admin/routes/{id} {match, upstream, plugins: [auth, rateLimit, transform], timeouts, retries}`
- `GET /admin/routes`, `POST /admin/consumers` (API keys, plans).

### Data model
- **routes** (control-plane DB): `id, match{host, pathPrefix, methods, headers}, upstream service, weights (canary), plugin configs, version`.
- **consumers / keys**: `key_hash, owner, plan, scopes`.
- Gateways keep an in-memory, versioned snapshot.

### High-level architecture
```mermaid
flowchart LR
    C[Web / mobile / partners] --> DNS[DNS + global LB]
    DNS --> LB[Regional load balancer]
    LB --> G1[Gateway instance]
    LB --> G2[Gateway instance]
    subgraph Filter chain in each gateway
      F1[TLS] --> F2[Auth: JWT / API key] --> F3[Rate limit] --> F4[Validate / transform] --> F5[Route + LB + timeout + retry + circuit breaker]
    end
    G1 --> SD[(Service discovery)]
    G1 --> S1[Orders service]
    G1 --> S2[Users service]
    G1 --> S3[Payments service]
    G1 --> RL[(Redis: rate limits)]
    G1 --> IDP[Identity provider<br/>JWKS keys, cached]
    CP[Control plane<br/>routes + plugins] -->|push config| G1
    CP -->|push config| G2
    G1 --> OBS[Logs, metrics, traces]
```

**Components**
- **Data plane (gateway instances)**: non-blocking proxies (Spring Cloud Gateway on Netty, Envoy, Kong/NGINX).
- **Filter chain**: ordered plugins; each can reject or modify the request.
- **Service discovery**: backend instance lists (Kubernetes services, Consul, Eureka).
- **Control plane**: stores configuration, validates it, pushes versioned snapshots.
- **Observability**: access logs, RED metrics per route, trace propagation.

### Request flows
```mermaid
sequenceDiagram
    participant C as Client
    participant G as Gateway
    participant I as JWKS cache
    participant R as Redis
    participant S as Orders service
    C->>G: GET /api/orders/7 (Bearer JWT)
    G->>I: verify signature with cached public key
    G->>G: check exp, audience, scopes
    G->>R: rate limit check (user 42)
    G->>G: match route /api/orders/** → orders-service
    G->>S: GET /orders/7 (timeout 2 s, trace headers, user id header)
    S-->>G: 200
    G-->>C: 200 (+ metrics, access log)
```

### Deep dives
**1. Non-blocking architecture**: thread-per-request gateways exhaust threads when a backend slows. Event-loop proxies (Netty/Envoy) keep thousands of in-flight requests on a few threads; per-route connection pools and concurrency limits act as **bulkheads** so a slow payments service can't starve orders.

**2. Authentication at the edge**: validate JWT signatures locally with cached JWKS keys (refreshed periodically): no call to the identity provider per request. Pass a trusted user-id header to services (strip any client-supplied copy). Services still authorise fine-grained actions themselves.

**3. Resilience**: per-route timeouts (always), retries only for idempotent methods with backoff, circuit breakers that fail fast when a backend is unhealthy, and fallbacks (cached response or a friendly error).

**4. Dynamic config**: config changes are validated, versioned and pushed (xDS in Envoy). Canary: route 5% of traffic to `orders-v2` by weight or header.

**5. Gateway vs BFF**: a single generic gateway handles cross-cutting concerns; Backend-for-Frontend services aggregate data for specific clients (mobile home screen) so clients make one call instead of ten.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Chain of responsibility | Filter/plugin chain | Each concern isolated; order configurable; plugins added without touching others. |
| Gateway / reverse proxy | Single entry point | Cross-cutting concerns implemented once. |
| Bulkhead + circuit breaker | Per-route pools and breakers | Failure isolation between backends. |
| Control plane / data plane split | Config management | Change routes safely at runtime. |
| Backend for Frontend | Client-specific aggregators | Fewer round trips for mobile clients. |

### Scaling and caching
- Horizontally scale stateless instances; autoscale on CPU/RPS.
- Cache JWKS keys, route tables and optionally idempotent GET responses.
- Keep heavy logic (business aggregation) out of the gateway.

### Failure scenarios
- **Gateway instance dies** → LB health checks remove it; clients retry.
- **Bad config push** → validation, canary rollout of config, instant rollback to the previous version.
- **Identity provider down** → cached keys keep validating existing tokens.
- **Backend down** → circuit opens, fast 503 with retry-after instead of hanging connections.

### Trade-offs
- Central gateway (consistency, one place) vs single point of failure and a team bottleneck → mitigate with self-service config and redundancy.
- Doing auth at the gateway (simpler services) vs zero-trust where each service verifies too (defence in depth).

### How to present it in the interview
1. Responsibilities list (routing, auth, limits, observability).
2. Architecture with the filter chain and control plane.
3. Walk an authenticated request.
4. Deep dives: non-blocking + bulkheads, JWT at the edge, dynamic config.
5. Failure handling and trade-offs.

### Follow-ups
- How do you avoid the gateway becoming a deployment bottleneck? Teams own their route configs in Git; CI validates and the control plane deploys them.
- WebSockets? The gateway upgrades the connection and proxies frames; sticky routing to the same backend instance for the connection's lifetime.

## Design a Distributed Job Scheduler
id: hld-distributed-job-scheduler
level: Hard
time: 45
type: design
tags: hld, job scheduler, cron, leases, exactly once, workers, quartz
related: lld-task-scheduler, distributed-locks, idempotency

### Quick
Jobs (one-off or cron) are stored in a **database** with their next run time. **Scheduler nodes** poll for due jobs in time-bucketed partitions, **claim** each run atomically (conditional update / `SELECT … FOR UPDATE SKIP LOCKED`) and push it to a **queue**. **Workers** execute runs with a **lease/heartbeat**; if a worker dies, the lease expires and the run is retried. Execution is **at-least-once**, so jobs must be idempotent (pass a run id). Results and history are recorded per run.

### Problem
Design a service where teams register jobs (e.g. "every day at 2 AM, generate invoices" or "in 30 minutes, cancel this unpaid order") and the system runs them reliably on a pool of workers.

### Clarifying questions
- Scale? *10M scheduled runs/day, many short; some long batch jobs.*
- Precision? *Within a few seconds of the scheduled time.*
- Guarantees? *Never skip a run; duplicates are tolerable if jobs are idempotent.*
- Job types? *HTTP callbacks and container/task executions.*

### Functional requirements
- Create/update/delete jobs: one-off at time T or cron schedules, with payload and target.
- Execute on time; retry failures with backoff; record run history and status.
- Pause/resume; manual trigger.

### Non-functional requirements
- No missed runs; tolerate node failures; horizontally scalable.
- A run executes once in the normal case; at-least-once under failure.

### Capacity estimation
- 10M runs/day ≈ **115/s** average; peaks at round times (midnight, top of the hour) can be 50× → **~6K/s** bursts.
- Run history: 10M × 500 bytes ≈ 5 GB/day; keep 30 days ≈ 150 GB (partitioned by day).

### API design
- `POST /v1/jobs {name, schedule: "0 2 * * *" | runAt, target: {type: http, url}, payload, retryPolicy, timeoutSec}`
- `PATCH /v1/jobs/{id} {paused: true}`, `POST /v1/jobs/{id}/trigger`
- `GET /v1/jobs/{id}/runs?status=failed`

### Data model
- **jobs**: `id, owner, schedule, next_run_at, target, payload, retry_policy, timeout, status`. Index on `(next_run_at)` where active.
- **job_runs**: `run_id, job_id, scheduled_at, status (PENDING, RUNNING, SUCCEEDED, FAILED), attempt, worker_id, lease_until, started_at, finished_at, error`.
- Partition both by time bucket (e.g. minute) for efficient "what's due now?" scans at scale.

### High-level architecture
```mermaid
flowchart LR
    T[Teams / services] --> API[Job API]
    API --> DB[(Jobs + runs DB<br/>partitioned by due time)]
    subgraph Schedulers
      S1[Scheduler node 1<br/>owns partitions 0-31]
      S2[Scheduler node 2<br/>owns partitions 32-63]
    end
    DB --> S1
    DB --> S2
    S1 --> Q[[Run queue<br/>Kafka / SQS]]
    S2 --> Q
    Q --> W1[Worker]
    Q --> W2[Worker]
    W1 -->|heartbeat lease| DB
    W1 --> TGT[Targets: HTTP endpoints / containers]
    REAP[Lease reaper] --> DB
    COORD[Coordinator: etcd/ZooKeeper<br/>partition ownership] --- S1
    COORD --- S2
```

**Components**
- **Job API**: validates cron expressions, computes the first `next_run_at`, stores jobs.
- **Scheduler nodes**: each owns a set of partitions (assigned via a coordinator), polls "due in the next few seconds", creates run records, enqueues them, and advances `next_run_at`.
- **Queue**: buffers bursts and distributes runs to workers.
- **Workers**: execute with timeouts, heartbeat to extend the lease, write results.
- **Lease reaper**: finds RUNNING runs whose lease expired (worker died) and re-enqueues them.

### Request flows
```mermaid
sequenceDiagram
    participant S as Scheduler (partition 7)
    participant D as DB
    participant Q as Queue
    participant W as Worker
    participant T as Target
    S->>D: SELECT due jobs FOR UPDATE SKIP LOCKED (limit 500)
    S->>D: insert run(PENDING), set next_run_at = cron.next()
    S->>Q: enqueue(run_id)
    W->>Q: consume run_id
    W->>D: UPDATE run SET RUNNING, lease_until = now+60s WHERE status = PENDING
    W->>T: execute (with run_id as idempotency key)
    loop every 20 s
        W->>D: extend lease
    end
    W->>D: status = SUCCEEDED
```

### Deep dives
**1. Avoiding duplicate scheduling**: several scheduler nodes must not enqueue the same job twice. Either partition ownership (each node scans only its partitions; reassigned on failure) or row-level claiming (`FOR UPDATE SKIP LOCKED` / conditional `UPDATE … WHERE next_run_at = :old`). Both together are robust.

**2. Worker failure and leases**: a run is RUNNING with `lease_until`. Workers renew it while running. If renewals stop (crash, network), the reaper re-enqueues after expiry. A slow-but-alive worker could still finish, so jobs receive the `run_id` and must be idempotent; the final status update is conditional on the worker still holding the lease (fencing).

**3. Thundering herd at round times**: millions of jobs at 00:00. Spread with per-job jitter (allowed for most jobs), pre-enqueue a little early with a delay, and scale workers ahead of known peaks.

**4. Long-running jobs**: heartbeats, max runtime, cancellation, and checkpointing for batch jobs so retries resume instead of restarting.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Lease / heartbeat (fencing) | Worker ownership of a run | Detects dead workers without a central lock service per run. |
| Partitioned polling | Schedulers | Horizontal scaling of the "what's due" scan. |
| Queue-based load levelling | Scheduler → workers | Absorbs top-of-hour bursts. |
| At-least-once + idempotency | Execution | Exactly-once is impractical across failures. |
| Retry with exponential backoff + DLQ | Failed runs | Transient errors recover, permanent ones surface. |

### Scaling and caching
- Add scheduler nodes → rebalance partitions; add workers → more throughput.
- Time-bucketed tables keep "due now" queries small; archive old runs.

### Failure scenarios
- **Scheduler node dies** → coordinator reassigns its partitions; due jobs are picked up late by seconds.
- **DB failover** → brief pause; schedulers catch up on missed due jobs on resume (never skip).
- **Target endpoint down** → retries with backoff; alert after N failures.
- **Clock skew** → use DB time for due-time comparisons.

### Trade-offs
- At-least-once (simpler, needs idempotent jobs) vs exactly-once (very hard).
- DB polling (simple, proven) vs timer wheels/delay queues (more efficient at huge scale).
- Precision vs load (polling interval).

### How to present it in the interview
1. Requirements and guarantees (never miss, idempotent).
2. Data model with next_run_at and runs.
3. Architecture: API, schedulers, queue, workers, reaper.
4. Deep dives: claiming, leases, top-of-hour bursts.
5. Failures and trade-offs.

### Follow-ups
- How do you support "run at most one instance at a time" for a job? A concurrency flag: claim only if no RUNNING run exists for that job.
- Delayed jobs at huge scale (e.g. order auto-cancel after 30 min)? Delay queues (SQS delay, Redis sorted set by due time, Kafka with time-bucketed topics) instead of DB polling.

## Design a Real-Time Leaderboard
id: hld-real-time-leaderboard
level: Medium
time: 35
type: design
tags: hld, leaderboard, redis sorted set, ranking, sharding, gaming
related: redis-fundamentals, top-k-frequent-elements

### Quick
Keep scores in a **Redis sorted set** per leaderboard (`ZADD`/`ZINCRBY` to update, `ZREVRANGE 0 9` for top 10, `ZREVRANK` for a player's rank, all O(log n)). Score events arrive through **Kafka**, are validated by a scoring service and applied to Redis; the durable source of truth is a **database** of score events/totals, so Redis can be rebuilt. For very large boards, **shard** by score range or compute approximate ranks; for friends/regional boards, maintain separate sorted sets.

### Problem
A game with millions of players needs a live leaderboard: top players, a player's own rank and nearby players, updated within seconds of a match ending.

### Clarifying questions
- Scale? *50M players, 5M daily active, 10K score updates/s at peak.*
- Boards? *Global all-time, daily, weekly, per region, friends.*
- Ties? *Earlier achiever ranks higher.*
- Freshness? *Within a couple of seconds.*

### Functional requirements
- Submit a score (or increment) for a player.
- Get top N; get a player's rank and neighbours (±5).
- Daily/weekly boards that reset.

### Non-functional requirements
- Reads < 50 ms; updates visible within seconds.
- Anti-cheat validation; durable scores.

### Capacity estimation
- 10K updates/s and maybe 50K rank reads/s: well within a Redis primary (~100K+ ops/s) plus replicas for reads.
- Memory: 50M members × ~60 bytes ≈ **3 GB** per board; daily/weekly boards smaller.

### API design
- `POST /v1/scores {playerId, matchId, delta}` (matchId as idempotency key)
- `GET /v1/leaderboards/{board}/top?n=100`
- `GET /v1/leaderboards/{board}/players/{id}?around=5` → `{rank, score, neighbours[]}`

### Data model
- **Redis**: `lb:global` sorted set (member = playerId, score). For ties: encode `score * 10^10 + (MAX_TS - achievedAt)` so earlier achievers rank higher.
- **Database** (PostgreSQL/Cassandra): `score_events(match_id PK, player_id, delta, ts)` and `player_totals(player_id, total, updated_at)`.
- **Player profiles** cached separately (names, avatars) and joined at read time.

### High-level architecture
```mermaid
flowchart LR
    GS[Game servers] --> K[[Kafka: match results]]
    K --> SC[Scoring service<br/>validate, dedupe by matchId]
    SC --> DB[(Score events + totals DB)]
    SC --> R[(Redis sorted sets<br/>global / daily / regional)]
    Client[Game client] --> API[Leaderboard API]
    API --> R
    API --> PC[(Profile cache)]
    RB[Rebuild job] --> DB
    RB --> R
    CR[Daily/weekly rollover job] --> R
```

**Components**
- **Scoring service**: consumes match results, rejects impossible scores (anti-cheat), dedupes by matchId, writes durable totals, updates every relevant sorted set.
- **Redis**: serves rank queries; replicas for read scaling.
- **Leaderboard API**: reads ranks/top lists, enriches with profiles.
- **Rebuild job**: recreates Redis from the database after data loss.
- **Rollover**: new keys per period (`lb:daily:2026-12-19`) with TTL; no mass deletes.

### Request flows
```mermaid
sequenceDiagram
    participant G as Game server
    participant K as Kafka
    participant S as Scoring service
    participant D as DB
    participant R as Redis
    participant C as Client
    G->>K: MatchEnded{matchId, player 42, +120}
    K->>S: consume
    S->>D: insert score_event (matchId unique) + update total
    S->>R: ZINCRBY lb:global 120 p42, ZINCRBY lb:daily:2026-12-19 120 p42
    C->>R: ZREVRANK lb:global p42 → 1,532
    C->>R: ZREVRANGE lb:global 1527 1537 WITHSCORES
```

### Deep dives
**1. Why a sorted set**: a skip list + hash map gives O(log n) insert/update and rank queries. A SQL `ORDER BY score LIMIT 10` is fine for top N with an index, but "what's my rank among 50M?" needs `COUNT(*) WHERE score > mine`, which is expensive at high QPS.

**2. Very large boards**: one sorted set per board on one node is a limit on memory and write throughput. Options: shard by score range (rank = players in higher shards + rank within shard, with shard counts cached), or show exact ranks for the top 100K and percentile buckets ("top 3%") for everyone else.

**3. Friends leaderboard**: fetch the friend list (hundreds), `ZMSCORE` their scores, sort in the service. Cheap and always consistent with the global board.

**4. Durability and correctness**: Redis is a derived view. Scores are idempotent by matchId in the database, so replays from Kafka don't double count; Redis can be rebuilt from totals.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| CQRS / materialised view | Redis sorted sets from DB events | Fast ranked reads; DB stays the source of truth. |
| Event-driven updates | Kafka match results | Decouples game servers from leaderboard load. |
| Idempotent consumer | Dedupe by matchId | Redelivered events don't inflate scores. |
| Time-bucketed keys | Daily/weekly boards | Resets become key rotation with TTL. |

### Scaling and caching
- Read replicas for Redis; cache the top 100 for a second (it's requested constantly).
- Partition by game/region; separate Redis clusters per large title.

### Failure scenarios
- **Redis primary failure** → replica promoted; small window of lost increments recovered by replaying recent events.
- **Kafka lag** → leaderboard slightly stale; scores never lost.
- **Cheating** → server-authoritative scores, anomaly detection, ability to remove a player (`ZREM`) and recompute.

### Trade-offs
- Exact ranks for everyone (expensive at huge scale) vs approximate percentiles.
- Redis speed vs needing a durable store and rebuild path.

### How to present it in the interview
1. Requirements: top N, my rank, neighbours, periods.
2. Sorted set explanation and complexity.
3. Architecture with Kafka, scoring service, DB, Redis.
4. Walk an update and a rank read.
5. Large-board sharding, friends board, durability.

### Follow-ups
- Tie-breaking? Composite score with a timestamp component, or a secondary sort in the API for the small set returned.
- How do you show "rank changed by +12" notifications? Compare rank before and after the update in the scoring service and emit an event.
