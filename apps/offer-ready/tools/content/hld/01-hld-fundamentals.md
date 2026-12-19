title: System Design Fundamentals
blurb: The building blocks and trade-offs every system design answer is made of.
group: Fundamentals

Several fundamentals are covered in depth in the Backend & Microservices module and apply directly to HLD answers: [[api-gateway]], [[circuit-breaker]], [[saga-pattern]], [[distributed-transactions]], [[rate-limiting]], [[idempotency]], [[retry-backoff]], [[bulkhead]], [[distributed-locks]], [[service-discovery]], [[event-driven-architecture]], [[microservices-vs-monolith]], plus [[sql-indexes]] and [[sql-vs-nosql]] in the Database module.

## How do you run a system design interview?
id: hld-framework
level: Medium
time: 10
tags: system design framework, requirements, estimation, deep dive
related: back-of-envelope-estimation, scalability

### Quick
1) Clarify functional requirements and explicit non-goals. 2) Pin non-functional requirements (scale, latency, availability, consistency, durability). 3) Estimate load and storage. 4) Define APIs. 5) Data model and storage choice. 6) High-level architecture and the main request flows. 7) Deep-dive the 1–2 hardest parts (the interviewer's or the system's bottleneck). 8) Failure modes, scaling, trade-offs, and what you'd do next.

### Answer
- Timebox: ~5 min requirements, ~5 estimation/API, ~15 high-level, ~15 deep dives, ~5 wrap-up.
- Drive the conversation: state assumptions, offer options, pick one and justify it.
- Always cover: read vs write path, hot spots, data growth, failure handling, consistency choice, observability.
- Senior signal: trade-offs explained in terms of the requirements ("we accept eventual consistency for likes because…").

### Key points
- Ordered framework with timeboxes
- Explicit assumptions and numbers
- Deep dive on the true bottleneck
- Trade-offs tied to requirements

### Mistakes
- Drawing boxes before agreeing on requirements and scale.

### Follow-ups
- How do you decide which component to deep-dive? (Highest risk: the scaling bottleneck or the correctness-critical part.)

## Back-of-the-envelope estimation
id: back-of-envelope-estimation
level: Medium
time: 8
tags: estimation, qps, storage, bandwidth, latency numbers
related: hld-framework

### Quick
Convert users to requests per second and bytes: `QPS = DAU × actions per user per day / 86,400` (≈ 10⁵ seconds/day), peak ≈ 2–5× average; storage = items/day × size × retention × replication. Know rough latencies: memory ~100 ns, SSD read ~100 µs, same-datacenter round trip ~0.5 ms, cross-region ~50–150 ms.

### Answer
Example (photo app): 100M DAU, 2 uploads/day → 200M/day ≈ 2,300 writes/s average, ~10K/s peak. 2 MB per photo → 400 TB/day raw, ×3 replication ≈ 1.2 PB/day: object storage + CDN, not a database.
Reads at 50:1 → ~115K/s average: caching and CDN are mandatory.

Handy numbers: 1 server ~ thousands to tens of thousands of simple req/s; a single PostgreSQL primary ~ thousands to tens of thousands of writes/s depending on hardware and row size; Redis ~100K ops/s per node; Kafka partition ~ tens of MB/s.

### Key points
- DAU → QPS → peak
- Storage with retention and replication
- Read/write ratio drives caching
- Latency ladder

### Mistakes
- Precise arithmetic at the cost of time; round aggressively and move on.

### Follow-ups
- How many servers would you need for 50K req/s? (Depends on per-request cost; show the reasoning, add headroom for N+2.)

## Scalability: vertical vs horizontal scaling
id: scalability
level: Easy
time: 7
tags: scalability, vertical scaling, horizontal scaling, stateless
related: load-balancing, hld-sharding-partitioning, replication

### Quick
**Vertical** scaling (bigger machine) is simple but has a ceiling, costs grow steeply and it stays a single point of failure. **Horizontal** scaling (more machines) needs **stateless** services behind a load balancer and partitioned data, but scales further and improves availability. Scale the stateless tier horizontally first; scale data with replicas (reads), caching, then sharding (writes).

### Answer
- Make services stateless: sessions in Redis or tokens, files in object storage, no local caches that must be consistent.
- Autoscaling on CPU, request rate or queue depth; watch cold-start and connection-pool multiplication.
- Scalability ≠ performance: a system can be fast for one user and collapse at 10× load (contention, coordination).
- Amdahl's law: the serial part (a single database, a global lock) caps speedup.

### Key points
- Vertical vs horizontal trade-offs
- Statelessness enables horizontal scaling
- Order of scaling the data tier
- Serial bottlenecks

### Mistakes
- Sharding the database before exhausting indexing, caching and read replicas.

### Follow-ups
- Which parts of your current system can't scale horizontally, and why?

## Availability, reliability and fault tolerance
id: availability-reliability
level: Medium
time: 8
tags: availability, reliability, fault tolerance, nines, slo, redundancy
related: disaster-recovery, circuit-breaker, replication

### Quick
**Availability** is the fraction of time the system serves requests (99.9% ≈ 8.8 h downtime/year; 99.99% ≈ 53 min). **Reliability** is doing the right thing correctly over time (no data loss or wrong answers). **Fault tolerance** is continuing to work despite component failures, via redundancy (N+1/N+2), replication, failover, timeouts/retries, and graceful degradation.

### Answer
- Serial dependencies multiply: two 99.9% components in series ≈ 99.8%; redundant parallel components improve it.
- Remove single points of failure: multiple instances across availability zones, replicated databases with automatic failover, multiple load balancers.
- Define **SLIs** (latency, error rate), **SLOs** (99.9% of requests < 300 ms), and error budgets that gate risky releases.
- Graceful degradation: serve cached or partial results when a dependency is down.

### Key points
- Nines and downtime budgets
- Series vs parallel availability
- Redundancy across zones
- SLIs, SLOs, error budgets
- Graceful degradation

### Mistakes
- Claiming 99.999% without multi-region active-active and the cost that implies.

### Follow-ups
- How does a health-check misconfiguration reduce availability? (Cascading restarts, removing healthy nodes.)

## CAP theorem
id: cap-theorem
level: Medium
time: 8
tags: cap theorem, consistency, availability, partition tolerance
related: pacelc, consistency-models, acid-vs-base

### Quick
In a distributed system, during a **network partition** you must choose between **consistency** (every read sees the latest write, or the request fails) and **availability** (every request gets a non-error response, possibly stale). Partitions aren't optional, so the real choice is CP vs AP **when partitioned**.

### Answer
- CP examples: ZooKeeper/etcd (consensus), HBase, a single-leader DB that refuses writes without quorum.
- AP examples: Cassandra/DynamoDB with low consistency levels, DNS, caches.
- The choice is per operation, not per system: a shop can be AP for product views and CP for payments and inventory decrements.
- CAP's "C" is linearisability, unrelated to ACID's "C".

### Key points
- Choice only matters during partitions
- CP vs AP examples
- Per-operation choices
- CAP C ≠ ACID C

### Mistakes
- "We picked CA" for a distributed system.

### Follow-ups
- Why isn't CAP enough to describe real systems? ([[pacelc]])

## PACELC
id: pacelc
level: Medium
time: 5
tags: pacelc, latency, consistency, trade-offs
related: cap-theorem, consistency-models

### Quick
PACELC extends CAP: if there is a **P**artition, choose **A** or **C**; **E**lse (normal operation), choose **L**atency or **C**onsistency. Strong consistency costs coordination (quorums, cross-region round trips) even when nothing is failing.

### Answer
- PA/EL: Cassandra, DynamoDB (default): available and fast, eventually consistent.
- PC/EC: Spanner, CockroachDB, ZooKeeper: consistent, pay latency.
- PA/EC or PC/EL variants exist depending on configuration (e.g. MongoDB settings).
- In interviews: "for the feed we choose PA/EL; for the ledger PC/EC".

### Key points
- Adds the normal-operation trade-off
- Examples in each quadrant
- Configuration-dependent behaviour

### Mistakes
- Ignoring the latency cost of synchronous cross-region replication.

### Follow-ups
- How does Spanner keep latency acceptable with strong consistency? (TrueTime, regional placement, read-only transactions from snapshots.)

## Consistency models
id: consistency-models
level: Hard
time: 8
tags: consistency models, linearizability, eventual consistency, read your writes, causal
related: cap-theorem, replication, nosql-replication-consistency

### Quick
From strongest to weakest: **linearizable** (behaves like one copy, real-time order), **sequential**, **causal** (cause before effect is respected), **session guarantees** (read-your-writes, monotonic reads, monotonic writes), **eventual** (replicas converge if writes stop). Stronger models are easier to program against but cost latency and availability.

### Answer
- User-facing must-haves often are just session guarantees: after I post, I see my post (read-your-writes) and my view never goes backwards (monotonic reads).
- Techniques: route a user's reads to the leader for a short time after their write, sticky replica selection, version tokens (read at version ≥ last write).
- Conflict resolution under eventual consistency: last-write-wins, version vectors, CRDTs (counters, sets).

### Key points
- Spectrum of models
- Session guarantees and how to implement them
- Conflict resolution options

### Mistakes
- Calling any replicated system "strongly consistent" because it uses a replica set.

### Follow-ups
- A user edits their profile and the page shows the old value: which guarantee is missing and how do you fix it?

## ACID vs BASE
id: acid-vs-base
level: Easy
time: 5
tags: acid, base, eventual consistency
related: sql-acid, cap-theorem

### Quick
**ACID** (atomic, consistent, isolated, durable) favours correctness: relational databases, money. **BASE** (Basically Available, Soft state, Eventually consistent) favours availability and scale: many NoSQL and distributed caches. Most systems combine them: ACID for the source of truth, BASE for derived views, caches and search.

### Answer
- BASE systems push consistency work to the application: idempotent writes, reconciliation, conflict resolution.
- Many modern stores blur the line (MongoDB transactions, DynamoDB transactions, distributed SQL).

### Key points
- Definitions and typical uses
- Hybrid architectures

### Mistakes
- Treating BASE as "no guarantees".

### Follow-ups
- Where in an e-commerce system is eventual consistency acceptable?

## Load balancing
id: load-balancing
level: Medium
time: 8
tags: load balancer, l4, l7, round robin, least connections, consistent hashing, health checks
related: reverse-proxy, scalability, consistent-hashing

### Quick
Load balancers spread traffic across healthy instances. **L4** (TCP/UDP) is fast and protocol-agnostic; **L7** (HTTP) can route by path/header/cookie, terminate TLS, retry and rate-limit. Algorithms: round robin, weighted, least connections/least outstanding requests, IP/consistent hashing (stickiness, cache affinity), power-of-two-choices.

### Answer
- Health checks (active and passive) eject bad instances; connection draining on deploys.
- Layers: DNS / anycast / global load balancing (GSLB) across regions → regional L4/L7 → service mesh/client-side balancing between services.
- Avoid the LB as a SPOF: redundant pairs or managed LBs (AWS ALB/NLB).
- Long-lived connections (HTTP/2, gRPC, WebSockets) need L7 or client-side balancing to avoid skew.

### Key points
- L4 vs L7 capabilities
- Algorithms and when to use each
- Health checks and draining
- Multi-tier and global balancing

### Mistakes
- Sticky sessions as a substitute for stateless services.

### Follow-ups
- Why can round robin overload a slow instance? (Equal shares regardless of latency; use least outstanding requests.)

## Reverse proxy
id: reverse-proxy
level: Easy
time: 4
tags: reverse proxy, nginx, envoy, tls termination
related: load-balancing, api-gateway, cdn

### Quick
A reverse proxy sits in front of servers and handles requests on their behalf: TLS termination, load balancing, compression, caching static content, request buffering, header normalisation and basic protection. NGINX, Envoy, HAProxy, Traefik are common. (A forward proxy acts for clients instead.)

### Answer
- Hides topology and protects origin servers; centralises certificates.
- An API gateway is a reverse proxy with API-specific features (auth, quotas, transformations).

### Key points
- Responsibilities
- Reverse vs forward proxy
- Relationship to gateways and LBs

### Mistakes
- Forgetting to forward client IP and protocol headers correctly.

### Follow-ups
- Where would you terminate TLS, and do internal hops still need encryption? (Edge termination plus mTLS internally for zero trust.)

## Caching in system design
id: hld-caching
level: Medium
time: 8
tags: caching layers, cdn, application cache, database cache, eviction
related: caching-strategies, cache-invalidation, cdn, redis-fundamentals

### Quick
Cache at every layer where data is read far more than written: browser/HTTP caching, CDN for static and cacheable API responses, API gateway caching, application caches (local Caffeine + distributed Redis), database buffer pools and materialised views. Decide per data type: TTL, invalidation strategy, staleness tolerance, eviction policy (LRU/LFU), and what happens on a cache outage.

### Answer
- Hot keys: replicate them, add local caches, or shard by key suffix.
- Cache stampede protection: request coalescing, early refresh, locks.
- Capacity planning: working set size, hit ratio target, memory per item.
- Patterns and invalidation details: [[caching-strategies]], [[cache-invalidation]].

### Key points
- Layered caching
- Per-data policies
- Hot keys and stampedes
- Behaviour when the cache is down

### Mistakes
- Treating the cache as the source of truth without persistence or rebuild strategy.

### Follow-ups
- Your Redis cluster goes down: what happens to the database? ([[prod-redis-outage]])

## CDN
id: cdn
level: Easy
time: 6
tags: cdn, edge, static content, cache control, origin shield
related: hld-caching, object-storage, hld-netflix

### Quick
A CDN caches content at edge locations near users, cutting latency and origin load. Ideal for static assets, images, video segments and cacheable API responses. Control behaviour with `Cache-Control`, versioned file names (cache busting), signed URLs for private content, and an origin shield to protect the origin from cache misses.

### Answer
- Push vs pull CDNs: pull fetches on first miss (common); push pre-uploads (large media releases).
- Invalidations are slow and sometimes costly: prefer immutable, versioned URLs (`app.3f9c2.js`).
- Video: chunked segments (HLS/DASH) cached at the edge; popular content pre-positioned (Netflix Open Connect).
- Security: WAF and DDoS protection at the edge.

### Key points
- Edge caching benefits
- Cache-Control and versioned URLs
- Signed URLs
- Origin shield

### Mistakes
- Caching personalised responses publicly (data leaks across users).

### Follow-ups
- How do you serve private user images through a CDN? (Short-lived signed URLs or signed cookies.)

## Replication
id: replication
level: Medium
time: 8
tags: replication, leader follower, multi leader, leaderless, replication lag, failover
related: nosql-replication-consistency, consistency-models, hld-sharding-partitioning

### Quick
Replication keeps copies of data on multiple nodes for availability, durability and read scaling. **Single-leader**: writes to the leader, followers replicate (sync = durable but slower; async = fast but may lose recent writes on failover). **Multi-leader**: writes in several regions, conflicts to resolve. **Leaderless**: quorum reads/writes. Read replicas introduce **replication lag**.

### Answer
- Failover risks: split brain (two leaders), lost async writes, clients pointing at the old leader: use consensus-based election and fencing.
- Semi-synchronous replication (one sync follower) balances durability and latency.
- Lag-related bugs: read-after-write, monotonic reads; mitigations in [[consistency-models]].

### Key points
- Replication topologies
- Sync vs async trade-off
- Failover pitfalls
- Lag and session guarantees

### Mistakes
- Sending all reads to replicas including those that must see the latest write.

### Follow-ups
- How would you do a zero-downtime primary failover?

## Sharding and partitioning
id: hld-sharding-partitioning
level: Hard
time: 10
tags: sharding, partitioning, range partitioning, hash partitioning, resharding, hot shards
related: consistent-hashing, nosql-partition-keys, replication

### Quick
**Partitioning** splits data so each node holds a subset; **sharding** usually means doing it across database servers. **Range** partitioning (by key ranges/time) supports range scans but risks hot spots; **hash** partitioning spreads load evenly but loses range locality; **directory/lookup** based partitioning maps keys to shards explicitly. Choose a shard key with high cardinality that matches the dominant query and keeps related data together.

### Answer
- Costs: cross-shard queries and joins (scatter-gather), cross-shard transactions, rebalancing, operational complexity.
- Resharding: consistent hashing or many virtual shards (logical shards mapped to physical nodes) so you move shards, not rows.
- Hot shards: celebrity/tenant keys → split them, add a random suffix, or isolate big tenants.
- Vertical partitioning (split tables/columns by feature) and functional partitioning (per service DB) come first.
- Table partitioning within one database (by month) helps retention and pruning without distribution.

### Key points
- Range vs hash vs directory
- Shard key criteria
- Cross-shard costs
- Resharding strategy with logical shards
- Hot shard mitigation

### Mistakes
- Sharding by a low-cardinality or monotonically increasing key.

### Follow-ups
- Shard an orders table for a global marketplace: what key, and how do you query by seller?

## Consistent hashing
id: consistent-hashing
level: Medium
time: 8
tags: consistent hashing, hash ring, virtual nodes, rebalancing
compile: yes
related: hld-sharding-partitioning, load-balancing, hld-distributed-cache

### Quick
Place nodes and keys on a hash ring; a key belongs to the first node clockwise. Adding or removing a node moves only about `1/N` of keys (versus almost all with `hash % N`). **Virtual nodes** (many ring positions per physical node) smooth the distribution and let stronger machines take more load.

### Answer
```java
final class HashRing {
    private final TreeMap<Long, String> ring = new TreeMap<>();
    private final int vnodes;
    HashRing(int vnodes) { this.vnodes = vnodes; }
    void add(String node) { for (int i = 0; i < vnodes; i++) ring.put(hash(node + "#" + i), node); }
    void remove(String node) { for (int i = 0; i < vnodes; i++) ring.remove(hash(node + "#" + i)); }
    String nodeFor(String key) {
        Map.Entry<Long, String> e = ring.ceilingEntry(hash(key));
        return (e != null ? e : ring.firstEntry()).getValue();          // wrap around
    }
    private static long hash(String s) {                               // FNV-1a 64-bit, stable across JVMs
        long h = 0xcbf29ce484222325L;
        for (byte b : s.getBytes(java.nio.charset.StandardCharsets.UTF_8)) { h ^= b; h *= 0x100000001b3L; }
        return h;
    }
}
```
- Used by Cassandra, DynamoDB-style stores, Memcached clients, load balancers for cache affinity.
- Alternatives: rendezvous (highest random weight) hashing, jump consistent hash.

### Key points
- Ring placement and clockwise lookup
- Minimal key movement
- Virtual nodes for balance and weighting

### Mistakes
- Using `String.hashCode()` without considering distribution; forgetting wrap-around.

### Follow-ups
- How do replicas fit? (Store on the next R distinct physical nodes clockwise.)

## Message queues in system design
id: hld-message-queues
level: Medium
time: 7
tags: message queue, async processing, buffering, backpressure, fan-out
related: kafka-fundamentals, kafka-vs-rabbitmq, event-driven-architecture

### Quick
Queues decouple producers from consumers: they absorb spikes (buffer), let you scale workers independently, retry failed work, and fan out events to many consumers. Pick a log (Kafka) for high-throughput streams and replay, a broker (RabbitMQ/SQS) for task queues with per-message acks, delays and DLQs.

### Answer
- Design points: delivery semantics, ordering scope (per partition/key, FIFO queues), idempotent consumers, DLQ with alerting, retention, consumer lag monitoring, poison messages.
- Backpressure: bounded queues, consumer autoscaling on lag, shedding low-priority work.
- Async request pattern: API enqueues a job and returns 202 + job ID.

### Key points
- Buffering, decoupling, fan-out
- Log vs queue choice
- Ordering, duplicates, DLQ, lag

### Mistakes
- Adding a queue without considering what happens when consumers fall hours behind.

### Follow-ups
- How do you guarantee per-user ordering while scaling consumers? (Key by user ID onto partitions.)

## Object storage
id: object-storage
level: Easy
time: 6
tags: object storage, s3, blobs, presigned url, multipart upload, lifecycle
related: cdn, hld-file-upload-service, aws-core-services

### Quick
Object storage (S3, GCS, Azure Blob) stores immutable blobs by key with massive durability (S3 is designed for 11 nines) and cheap scale; not a filesystem and not for frequently mutated small records. Clients upload/download directly via **pre-signed URLs**, large files via **multipart upload**; lifecycle rules move data to colder tiers and expire it.

### Answer
- Keep metadata (owner, name, size, checksum, status) in a database; the blob in object storage.
- Put a CDN in front for reads.
- Strong read-after-write consistency on S3 since December 2020.
- Event notifications (S3 → SQS/Lambda) trigger processing (thumbnails, virus scan).

### Key points
- Use cases and limits
- Pre-signed URLs and multipart
- Metadata in DB, blob in storage
- Lifecycle tiers

### Mistakes
- Streaming large uploads through application servers.

### Follow-ups
- Design resumable uploads for 5 GB files ([[hld-file-upload-service]]).

## Observability in system design
id: hld-observability
level: Medium
time: 6
tags: observability, metrics, logs, traces, slo, alerting
related: observability-micrometer-otel, distributed-tracing

### Quick
Design for operability from the start: RED metrics (rate, errors, duration) per service and endpoint, USE metrics (utilisation, saturation, errors) for resources, structured logs with trace IDs, distributed tracing, SLOs with burn-rate alerts, and dashboards for business KPIs (orders/min). In interviews, mention what you'd alert on for the system you designed.

### Answer
- Alert on symptoms users feel (error rate, latency SLO burn), not on every CPU spike.
- Queue-based systems: consumer lag and oldest-message age.
- Data pipelines: freshness and completeness checks.
- Tooling details: [[observability-micrometer-otel]].

### Key points
- RED and USE methods
- Logs + metrics + traces correlated
- SLO-based alerting
- System-specific signals

### Mistakes
- Only infrastructure metrics, no business or user-level signals.

### Follow-ups
- What would your on-call dashboard show for the design you just presented?

## Disaster recovery
id: disaster-recovery
level: Medium
time: 7
tags: disaster recovery, rpo, rto, backups, multi-region, failover
related: availability-reliability, replication

### Quick
Define **RPO** (how much data you can lose) and **RTO** (how long you can be down), then pick a strategy: backups and restore (hours), pilot light (minimal standby), warm standby (scaled-down copy running), or multi-region active-active (seconds, most complex). Test restores and failovers regularly; untested backups don't count.

### Answer
- Backups: point-in-time recovery (WAL archiving), cross-region copies, immutable backups against ransomware.
- Data replication across regions: async (non-zero RPO) unless you accept synchronous latency.
- Runbooks, game days and chaos experiments validate RTO.
- Dependencies (DNS, secrets, CI/CD, identity provider) must also survive the regional outage.

### Key points
- RPO/RTO definitions
- Strategy ladder with costs
- Tested restores
- Hidden regional dependencies

### Mistakes
- Assuming a multi-AZ database equals disaster recovery (a region can still fail; logical corruption replicates too).

### Follow-ups
- Someone runs `DELETE` without `WHERE` in production: how do you recover? (PITR to just before the statement into a new instance, then restore the affected rows.)
