title: HLD Problems: Core Systems
blurb: URL shortener, rate limiter, distributed cache, notifications, autocomplete, API gateway, job scheduler and leaderboard.
group: System Design Problems

> [!NOTE] Each design follows the same order: requirements → estimates → API → data → architecture → deep dives → failures → trade-offs. Numbers are illustrative assumptions; state your own in the interview.

## Design a URL Shortener (TinyURL / bit.ly)
id: hld-url-shortener
level: Medium
time: 40
type: design
tags: hld, url shortener, base62, kv store, caching, id generation
related: lld-url-shortener, consistent-hashing, cdn

### Quick
Write path: generate a unique ID (pre-allocated ranges or Snowflake), Base62-encode to a 7-char code, store `code → longUrl` in a key-value store. Read path (100:1 reads): edge/CDN and Redis cache in front of the store, return 301/302. Analytics flow asynchronously through Kafka.

### Problem
Users submit long URLs and receive short links that redirect quickly and reliably for years.

### Functional requirements
- Shorten a URL (optional custom alias, optional expiry); redirect; basic click analytics; delete/disable links.

### Non-functional requirements
- Redirect p99 < 50 ms; 99.99% availability for redirects; codes unique and hard to enumerate; durable for years.

### Capacity estimation
- 100M new URLs/month ≈ 40 writes/s (peak ~200/s); 100:1 reads ≈ 4K/s (peak ~20K/s).
- 5 years ≈ 6B links × ~500 B ≈ 3 TB (+ replication). 7 Base62 chars = 3.5 trillion codes.

### API design
- `POST /api/v1/urls {longUrl, alias?, expiresAt?}` → `201 {code, shortUrl}`
- `GET /{code}` → `301/302 Location: longUrl` (404/410 if missing/expired)
- `GET /api/v1/urls/{code}/stats`

### Database schema
- `urls(code PK, long_url, user_id, created_at, expires_at, status)`; `users`; analytics in a columnar store: `clicks(code, ts, country, referrer, device)`.

### Architecture
```mermaid
flowchart LR
    U[Client] --> CDN[CDN / Edge]
    CDN --> LB[Load Balancer]
    LB --> API[Shortener Service]
    API --> R[(Redis cache)]
    API --> KV[(KV store: DynamoDB or Cassandra)]
    API --> ID[ID range allocator]
    API --> K[[Kafka click events]]
    K --> AN[Analytics consumers] --> OLAP[(ClickHouse / BigQuery)]
```

### Components
- **ID allocator**: hands each app instance a block of 10K IDs (from a DB sequence or ZooKeeper) so codes are unique without coordination per request.
- **Encoder**: Base62 of a permuted ID (Feistel/bijective shuffle) so codes aren't sequential.
- **Redirect service**: cache-aside lookup; negative caching for unknown codes.

### Data flow
- Shorten: validate URL (scheme, length, malware check) → get ID → encode → write KV (conditional put for custom alias) → return.
- Redirect: CDN hit → else Redis → else KV → populate cache → 301/302 → emit click event asynchronously.

### Scaling
- Stateless services behind LB; KV store partitioned by code (hash); Redis cluster for hot codes; CDN caches popular redirects.

### Caching
- Cache code→URL with long TTL (links rarely change); LRU eviction; invalidate on delete/disable.

### Database selection
- Key-value access by code, huge scale, simple schema → DynamoDB/Cassandra; PostgreSQL also works up to billions of rows with partitioning.

### Failure scenarios
- KV region outage: serve from cache, multi-region replication for reads.
- ID allocator down: instances still hold unused blocks; allocate bigger blocks.
- Kafka down: buffer click events locally or drop (analytics is best-effort).

### Bottlenecks
- Hot links (viral) → CDN/edge caching; abusive creation → rate limit per user/IP.

### Trade-offs
- **301** (permanent, cached by browsers: fewer hits, lost analytics) vs **302** (every click hits us: accurate analytics).
- Counter-based IDs (short, unique, need allocation) vs hashing the URL (deterministic, collisions to handle).

### Security
- Malware/phishing scanning, rate limiting, no open-redirect abuse of your own domain, private links with auth.

### Follow-ups
- How do you support custom aliases without collisions? (Conditional insert on the code key.)
- How would you delete expired links cheaply? (TTL attribute in the KV store + lazy check on read.)

## Design a distributed Rate Limiter
id: hld-rate-limiter
level: Medium
time: 35
type: design
tags: hld, rate limiter, token bucket, redis, lua, gateway
related: rate-limiting, lld-rate-limiter, api-gateway

### Quick
Enforce limits at the gateway (and in services for business quotas) using a token bucket or sliding-window counter per key stored in Redis and updated atomically with a Lua script. Rules come from a config service and are cached locally; responses use 429 with `Retry-After`. Fail open or closed per endpoint when Redis is unavailable.

### Problem
Protect APIs from abuse and overload by limiting requests per user/API key/IP/tenant across many gateway instances.

### Functional requirements
- Configurable rules (key type, limit, window, burst) per endpoint/plan; reject with 429; expose remaining quota headers.

### Non-functional requirements
- < 2 ms added latency; accurate within a small tolerance; highly available; scales to millions of keys.

### Capacity estimation
- 500K req/s across the fleet; 10M active keys × ~100 B state ≈ 1 GB in Redis (sharded, replicated).

### API design
- Internal: `allow(key, ruleId, cost=1) → {allowed, remaining, resetAt}`; admin: `PUT /rules/{id}`.

### Database schema
- Rules: `rules(id, match{path, method, plan}, algorithm, limit, window, burst)` in a DB/config store.
- Counters in Redis: `rl:{ruleId}:{key}` → hash `{tokens, ts}` with TTL.

### Architecture
```mermaid
flowchart LR
    C[Clients] --> GW[API Gateway + limiter filter]
    GW --> RC[(Redis Cluster)]
    GW --> S[Backend services]
    CFG[Rules config service] --> GW
    GW --> M[Metrics: allowed/blocked]
```

### Components
- **Limiter filter** in the gateway: identifies the key, finds the rule (local cache), calls Redis script.
- **Redis Lua script**: read state, refill tokens based on elapsed time, decrement if possible, write back, set TTL: atomic in one round trip.
- **Config service**: rule CRUD with push/poll updates.

### Data flow
Request → extract key (API key/user/IP) → match rule → Lua eval on Redis shard for that key → allow (forward) or 429 with headers.

### Scaling
- Redis Cluster shards keys; pipelining; local pre-checks for extremely hot keys (per-instance token bucket with share of the global limit).

### Caching
- Rules cached in memory; optional local "deny cache" for keys already over limit until reset.

### Database selection
- Redis for low-latency atomic counters with TTL; relational/config store for rules.

### Failure scenarios
- Redis down: **fail open** for most APIs (availability) with local approximate limits; **fail closed** for expensive/abuse-prone endpoints (login, OTP).
- Clock skew: use Redis server time inside the script (`TIME`).

### Bottlenecks
- Hot keys (one huge tenant) → split their bucket across shards or apply local limiting.

### Trade-offs
- Token bucket (bursts, cheap) vs sliding window log (precise, memory heavy) vs sliding window counter (approximation, cheap).
- Centralised accuracy vs local speed.

### Security
- Don't trust client-supplied IP headers; combine keys (user + IP) for login protection; limits are part of DDoS defence but not a replacement for edge protection.

### Follow-ups
- How do you rate-limit by cost (e.g. AI tokens) instead of request count? (Pass `cost` to the script.)
- How do you notify customers approaching quota? (Emit events at 80%/100% thresholds.)

## Design a Distributed Cache
id: hld-distributed-cache
level: Hard
time: 40
type: design
tags: hld, distributed cache, consistent hashing, replication, eviction, memcached, redis
related: consistent-hashing, redis-fundamentals, hld-caching

### Quick
Partition keys across cache nodes with consistent hashing (virtual nodes), replicate each partition to 1–2 replicas for availability, evict with LRU/LFU under a memory budget, expire with TTLs, and let clients (smart client library) or proxies route requests. Cluster membership and failure detection via gossip or a coordinator.

### Problem
Build a Memcached/Redis-Cluster-like cache serving millions of ops/s with sub-millisecond latency.

### Functional requirements
- `get`, `set(ttl)`, `delete`, optional atomic `incr`; namespacing; eviction.

### Non-functional requirements
- p99 < 1 ms in-datacenter; horizontal scale; survive node failures; minimal key movement on resize.

### Capacity estimation
- 2M ops/s, 5 TB working set → ~80 nodes with 64 GB usable each (+ replicas); each node ~50–100K ops/s.

### API design
- Binary protocol (RESP-like) over persistent TCP: `GET k`, `SET k v EX ttl`, `DEL k`, `INCRBY k n`.

### Database schema
- In-memory hash table per node; LRU list (or sampled LRU/LFU); per-key metadata `{value, expireAt, lastAccess, freq}`.

### Architecture
```mermaid
flowchart LR
    A[App + smart client] -->|hash ring| N1[Cache node 1]
    A --> N2[Cache node 2]
    A --> N3[Cache node 3]
    N1 -. replicate .-> N2
    N2 -. replicate .-> N3
    CO[Cluster manager / gossip] --- N1
    CO --- N2
    CO --- N3
```

### Components
- **Client library**: hashing, connection pools, retries, hot-key local cache.
- **Cache node**: event-loop I/O, hash table, eviction, TTL expiry (lazy on read + active sampling).
- **Cluster manager**: membership, ring map versions, failover promotion.

### Data flow
Client hashes key → owner node → get/set; on owner failure client retries on replica after the ring map updates.

### Scaling
- Add nodes: only ~1/N keys move; warm new nodes gradually. Slot-based mapping (16,384 slots like Redis Cluster) simplifies rebalancing.

### Caching
- It *is* the cache; add client-side near cache for extremely hot keys with short TTL.

### Database selection
- Memory with optional snapshots; no durability guarantees by design (rebuildable).

### Failure scenarios
- Node loss: replica promotion; brief misses → stampede on the database → request coalescing in the app.
- Network partition: stale reads possible; writes may be lost on async replicas.

### Bottlenecks
- Hot keys and big values; network bandwidth; GC if implemented on the JVM (off-heap storage).

### Trade-offs
- Replication (availability, memory cost) vs none (cheaper, more misses on failure).
- Client-side routing (fast) vs proxy (simpler clients, extra hop).

### Security
- Network isolation, auth (ACLs), TLS where required, never cache secrets without encryption.

### Follow-ups
- Implement LRU in `O(1)` ([[lru-cache]]); why LFU can beat LRU for skewed workloads.

## Design a Notification System
id: hld-notification-system
level: Medium
time: 40
type: design
tags: hld, notifications, push, email, sms, queues, retries, preferences
related: lld-notification-service, hld-message-queues, idempotency

### Quick
Services publish notification requests to an intake API/queue; a notification service resolves user preferences and templates, dedupes, rate-limits per user, and fans out to channel-specific queues (push, SMS, email). Channel workers call providers (APNs/FCM, SMS gateways, SES) with retries, failover and DLQs, and record delivery status.

### Problem
Send billions of transactional and marketing notifications across channels reliably without spamming users.

### Functional requirements
- Multi-channel send, templates and localisation, user preferences/opt-out, scheduling, priority (OTP > marketing), delivery tracking.

### Non-functional requirements
- OTPs delivered in seconds; at-least-once with dedupe; scalable bursts (campaigns); provider failover.

### Capacity estimation
- 10M push + 2M SMS + 5M email per day; campaign bursts of 1M in minutes → queue buffering and worker autoscaling.

### API design
- `POST /v1/notifications {idempotencyKey, userId, templateId, data, channels?, priority, sendAt?}` → `202 {notificationId}`
- `GET /v1/notifications/{id}` → status per channel.

### Database schema
- `notifications(id, user_id, template_id, priority, status, created_at)`, `deliveries(notification_id, channel, provider, status, attempts, provider_msg_id)`, `preferences(user_id, channel, category, enabled, quiet_hours)`, `device_tokens(user_id, platform, token)`.

### Architecture
```mermaid
flowchart LR
    S[Producer services] --> API[Notification API]
    API --> DB[(Notifications DB)]
    API --> Q[[Priority queues]]
    Q --> P[Preference + template + dedupe]
    P --> QP[[Push queue]] --> WP[Push workers] --> APNS[APNs / FCM]
    P --> QS[[SMS queue]] --> WS[SMS workers] --> SMS[SMS providers]
    P --> QE[[Email queue]] --> WE[Email workers] --> SES[Email provider]
    WP --> DLQ[[DLQ]]
```

### Components
- Intake API (validation, idempotency), scheduler for delayed sends, preference service, template renderer, per-channel workers, provider adapters, status webhooks receiver.

### Data flow
Request → persist + enqueue by priority → enrich (preferences, template, tokens) → channel queues → provider call → status update → webhooks from providers update final delivery state.

### Scaling
- Separate queues per channel and priority; autoscale workers on lag; provider rate limits respected with token buckets.

### Caching
- Preferences, templates and device tokens cached (short TTL, invalidated on change).

### Database selection
- Relational for preferences/templates; a write-heavy store (Cassandra/DynamoDB) for delivery logs.

### Failure scenarios
- Provider outage → circuit breaker + failover provider; retries with backoff; DLQ + alert.
- Duplicate sends → idempotency key per notification+channel at the worker.

### Bottlenecks
- Campaign bursts starving OTPs → strict priority queues and separate worker pools.

### Trade-offs
- Push vs pull for in-app inbox; exactly-once impossible with external providers: dedupe and accept rare duplicates.

### Security
- Don't put sensitive data in push payloads; sign unsubscribe links; verify provider webhooks.

### Follow-ups
- How do you avoid notifying a user 20 times an hour? (Per-user rate limits, batching into digests.)

## Design Search Autocomplete (typeahead)
id: hld-search-autocomplete
level: Medium
time: 35
type: design
tags: hld, autocomplete, trie, top k, caching, data pipeline
related: dsa-trie-basics, implement-trie-prefix-tree, cdn

### Quick
Serve top-k suggestions per prefix from an in-memory **trie with precomputed top-k lists at each node** (or a prefix → suggestions key-value table), rebuilt periodically from query logs by an offline/streaming aggregation pipeline. Heavily cache popular prefixes at the CDN/browser; debounce client requests.

### Problem
As the user types, return the 5–10 most relevant completions within ~100 ms.

### Functional requirements
- Prefix suggestions ranked by popularity (and optionally personalisation/freshness); filter offensive terms.

### Non-functional requirements
- p99 < 100 ms end-to-end; very high read QPS; suggestions refreshed hourly/daily (trending within minutes optional).

### Capacity estimation
- 10M DAU × 10 searches × ~6 keystrokes ≈ 600M req/day ≈ 7K/s (peak ~30K/s). Top 10M queries × ~50 B ≈ 500 MB trie: fits in memory per server.

### API design
- `GET /v1/suggest?q=jav&limit=8&locale=en-IN` → `{suggestions: ["java", "javascript", ...]}`

### Database schema
- Query logs → aggregated `query_counts(query, count, window)`; serving data: serialized trie snapshots or `prefix → [top suggestions]` in a KV store.

### Architecture
```mermaid
flowchart LR
    U[Browser] --> CDN[CDN cache]
    CDN --> SS[Suggest service: in-memory trie]
    LOG[Search logs] --> K[[Kafka]] --> AGG[Aggregator: Flink/Spark]
    AGG --> BLD[Trie builder] --> S3[(Snapshot store)] --> SS
```

### Components
- Aggregator (counts per query, decayed by time), builder (trie with top-k per node, blocklist filtering), serving nodes loading snapshots, client debounce.

### Data flow
Keystroke → debounced request → CDN (popular prefixes) → suggest service lookup `O(len(prefix))` → precomputed top-k.

### Scaling
- Replicate the full trie on every serving node (read-only, horizontally scalable); shard by first characters if it outgrows memory.

### Caching
- CDN/browser caching of prefix responses with short TTL; most traffic hits short, popular prefixes.

### Database selection
- In-memory structures for serving; object storage for snapshots; OLAP/stream processing for counts.

### Failure scenarios
- Builder fails → keep serving the last good snapshot; serving node restart → load snapshot from storage.

### Bottlenecks
- Rebuild time for huge vocabularies → incremental/streaming updates for trending terms.

### Trade-offs
- Freshness vs cost of rebuilds; global vs personalised ranking (personalisation adds a per-user re-ranking step).

### Security
- Filter abusive/PII queries from suggestions; rate-limit scraping.

### Follow-ups
- How would you support typo tolerance? (Edit-distance candidates, n-gram index.)

## Design an API Gateway
id: hld-api-gateway
level: Medium
time: 35
type: design
tags: hld, api gateway, routing, auth, rate limiting, plugins
related: api-gateway, hld-rate-limiter, load-balancing

### Quick
A horizontally scaled, stateless proxy tier (Envoy/NGINX/Spring Cloud Gateway style) with a plugin pipeline per route: TLS termination → authentication (JWT validation with cached JWKS) → rate limiting → request transformation → routing via service discovery → retries/timeouts/circuit breaking → response transformation and logging. Config is versioned and pushed from a control plane.

### Problem
Provide one secure, observable entry point for hundreds of backend services and many client types.

### Functional requirements
- Route by host/path/header, authn/authz, quotas, CORS, request/response transforms, canary routing, API keys, observability.

### Non-functional requirements
- < 5 ms added p99 latency; 99.99% availability; hot config reload without restarts.

### Capacity estimation
- 200K req/s peak; each node ~20K req/s → ~15 nodes + headroom across 3 AZs.

### API design
- Data plane: client APIs. Control plane: `PUT /routes/{id}`, `PUT /plugins/{id}`, versioned config with validation and rollback.

### Database schema
- Control plane store: `routes(id, match, upstream, plugins[], version)`, `consumers(id, api_keys, plans)`; data plane holds an in-memory snapshot.

### Architecture
```mermaid
flowchart LR
    C[Clients] --> DNS[DNS / Global LB] --> L4[L4 Load Balancer]
    L4 --> G1[Gateway node]
    L4 --> G2[Gateway node]
    G1 --> SD[Service discovery] --> SV[Backend services]
    CP[Control plane + config store] -. push config .-> G1
    CP -. push config .-> G2
    G1 --> OBS[Logs / metrics / traces]
```

### Components
- Data plane nodes (async I/O, filter chain), control plane (config API, validation), auth plugin (JWKS cache), rate-limit plugin (Redis), discovery client.

### Data flow
Request → route match → plugin chain → upstream selection (healthy instance, least requests) → proxy with timeout/retry policy → response plugins → access log + trace span.

### Scaling
- Stateless nodes behind L4; config snapshots in memory; shared state only for global rate limits.

### Caching
- JWKS, route table, optional response caching for GETs with explicit cache headers.

### Database selection
- Small, strongly consistent config store (PostgreSQL/etcd).

### Failure scenarios
- Control plane down → nodes keep last-known-good config. Upstream failing → circuit breaker, fast 503. Bad config push → staged rollout + automatic rollback.

### Bottlenecks
- Heavy transformation plugins (body parsing) on hot routes; TLS handshakes (session resumption, HTTP/2 keep-alive).

### Trade-offs
- Single shared gateway (consistency) vs per-team BFFs (autonomy); logic at the edge vs in services.

### Security
- WAF integration, mTLS to upstreams, strict header sanitisation, secrets in a vault, audit of config changes.

### Follow-ups
- How do you do canary releases at the gateway? (Weighted routing by percentage or by header/cohort.)

## Design a Distributed Job Scheduler
id: hld-distributed-job-scheduler
level: Hard
time: 45
type: design
tags: hld, job scheduler, cron, leases, exactly once, workers
related: lld-task-scheduler, distributed-locks, idempotency

### Quick
Jobs (one-off or cron) are stored in a database; a scheduler tier scans due jobs by time bucket (partitioned so several schedulers share work), enqueues executions to a queue, and workers **lease** executions (visibility timeout / heartbeat) and report results. At-least-once execution + idempotent jobs; retries with backoff; per-tenant concurrency limits.

### Problem
Run millions of scheduled and ad-hoc jobs reliably across a cluster (like Airflow/Quartz-cluster/Temporal timers at scale).

### Functional requirements
- Create/update/delete jobs (cron, delay, one-off), run with parameters, retries, timeouts, dependencies (optional), history and logs, manual trigger.

### Non-functional requirements
- Jobs start within seconds of due time; no job lost; at most one *successful* execution per schedule tick (idempotency); horizontally scalable.

### Capacity estimation
- 10M scheduled jobs; peak 50K executions/minute at top of the hour (thundering herd) → jitter and pre-fetching.

### API design
- `POST /v1/jobs {name, schedule|runAt, payload, retryPolicy, timeout}`; `POST /v1/jobs/{id}/run`; `GET /v1/executions?jobId=`.

### Database schema
- `jobs(id, tenant_id, schedule, next_run_at, payload, status)` indexed on `(next_run_at)`; `executions(id, job_id, scheduled_for, status, attempt, lease_owner, lease_expires_at, started_at, finished_at)` unique on `(job_id, scheduled_for)`.

### Architecture
```mermaid
flowchart LR
    API[Job API] --> DB[(Jobs DB, partitioned by time bucket)]
    SCH[Scheduler nodes] -->|claim due rows SKIP LOCKED| DB
    SCH --> Q[[Execution queue]]
    Q --> W[Worker fleet]
    W -->|heartbeat / result| DB
    W --> LOGS[(Execution logs)]
```

### Components
- Scheduler nodes: claim due jobs with `SELECT … FOR UPDATE SKIP LOCKED` (or partition ownership via leader election), compute the next run, insert an execution row (unique per tick), enqueue.
- Workers: pull, run with timeout, heartbeat to extend lease, write result.
- Reaper: re-enqueue executions whose lease expired.

### Data flow
Due job → execution row (unique) → queue → worker lease → run → success/failure → retry scheduling or completion → next_run_at updated.

### Scaling
- Partition jobs by hash/time bucket across scheduler nodes; workers scale on queue depth; per-tenant quotas.

### Caching
- Minimal; schedulers prefetch the next minute's due jobs into memory timing wheels.

### Database selection
- Relational DB for transactional claims (SKIP LOCKED) at moderate scale; sharded store + Kafka at very large scale.

### Failure scenarios
- Worker dies mid-job → lease expires → re-run (job must be idempotent). Scheduler dies → another claims its partitions. Duplicate enqueue → unique `(job_id, scheduled_for)`.

### Bottlenecks
- Top-of-hour spikes → add jitter, pre-enqueue slightly early, large worker pools.

### Trade-offs
- Exactly-once is impractical; at-least-once + idempotency is the standard. Push (queue) vs pull (workers poll DB).

### Security
- Tenant isolation for payloads and secrets; RBAC for job management; audit trail.

### Follow-ups
- How do you support DAG dependencies? (Execution triggers downstream jobs when all parents succeed.)

## Design a Real-Time Leaderboard
id: hld-real-time-leaderboard
level: Medium
time: 35
type: design
tags: hld, leaderboard, redis sorted set, ranking, sharding
related: redis-fundamentals, top-k-frequent-elements

### Quick
Store scores in a **Redis sorted set** per leaderboard (`ZINCRBY` on score events, `ZREVRANGE` for top N, `ZREVRANK` for a player's rank, both `O(log n)`). Score events flow through Kafka for durability and replay; a database keeps the source of truth; very large boards are sharded by score range or approximated.

### Problem
Show live top-N rankings and each player's rank for a game with millions of players.

### Functional requirements
- Update score; get top N; get my rank and neighbours; daily/weekly/all-time boards; friends leaderboard.

### Non-functional requirements
- Updates visible within ~1 s; rank queries < 50 ms; handle 50K score updates/s.

### Capacity estimation
- 50M players × (member ~16 B + score 8 B + skiplist overhead) ≈ a few GB per board in Redis.

### API design
- `POST /v1/scores {playerId, delta, eventId}`; `GET /v1/leaderboards/{id}/top?n=100`; `GET /v1/leaderboards/{id}/players/{pid}`.

### Database schema
- `score_events(event_id PK, player_id, delta, ts)`; `player_scores(player_id, board_id, score)`; Redis `lb:{board}:{period}` sorted sets.

### Architecture
```mermaid
flowchart LR
    G[Game servers] --> API[Score API]
    API --> K[[Kafka score events]]
    K --> U[Updater consumers]
    U --> R[(Redis sorted sets)]
    U --> DB[(Scores DB)]
    C[Clients] --> Q[Leaderboard query API] --> R
```

### Components
- Score API (validation, anti-cheat, idempotent event IDs), updater consumers (dedupe, `ZINCRBY`), query API (top N, rank, around-me via `ZREVRANGE rank-5 rank+5`).

### Data flow
Score event → Kafka (keyed by player) → consumer dedupes → DB + Redis update → queries read Redis.

### Scaling
- Separate sorted set per period/region; for > hundreds of millions, shard by score buckets and combine, or compute exact ranks for top segment only and percentiles elsewhere.

### Caching
- Top-100 cached for a second at the API (everyone requests it).

### Database selection
- Redis for ranking; durable DB/Kafka for rebuilds.

### Failure scenarios
- Redis loss → rebuild from DB snapshot + Kafka replay. Duplicate events → event ID dedupe.

### Bottlenecks
- Single huge sorted set on one Redis shard → partition by region/period; hot top-N reads → cache.

### Trade-offs
- Exact global rank (expensive at extreme scale) vs approximate percentile buckets.

### Security
- Server-authoritative scores, anomaly detection for cheating, rate limits.

### Follow-ups
- Friends leaderboard? (Fetch friend IDs, `ZMSCORE` their scores, sort in app.)
