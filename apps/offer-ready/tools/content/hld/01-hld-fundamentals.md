title: HLD Framework and Fundamentals
blurb: The step-by-step framework for any system design round, then estimation, scaling, CAP, consistency, load balancing, caching, CDNs, replication, sharding, queues, storage, observability and DR, explained from scratch.
group: Foundations

<!-- roadmap:start -->
### HLD roadmap
Work down the core path in order. Finish the **must know** topics on the left of each step before moving on; the **go deeper** topics on the right are what separates a good answer from a senior one. Tap the roadmap to enlarge it.

![HLD roadmap: core path down the middle, must-know topics on the left, go-deeper topics on the right](illus:roadmap-hld)

1. **The HLD framework** · [[hld-fundamentals|HLD Framework and Fundamentals]]: Requirements & NFRs, Estimation, API & data model, Trade-offs. *Go deeper:* Capacity planning.
2. **Fundamentals** · [[hld-fundamentals|HLD Framework and Fundamentals]]: Scalability, CAP & consistency, Load balancing, Caching & CDN. *Go deeper:* Consistent hashing, Replication & sharding.
3. **Building blocks** · [[system-design-building-blocks|System Design Building Blocks]]: Edge & traffic, Data stores, Messaging, Reliability. *Go deeper:* Coordination, Security, Kubernetes & cloud.
4. **Core systems** · [[hld-problems-core|HLD Problems: Core Systems]]: URL shortener, Rate limiter, Distributed cache, Notifications. *Go deeper:* Job scheduler, Leaderboard.
5. **Social & media** · [[hld-problems-social-media|HLD Problems: Social, Messaging and Media]]: WhatsApp, Instagram, News feed. *Go deeper:* YouTube, Netflix.
6. **Commerce & infra** · [[hld-problems-commerce-infra|HLD Problems: Commerce, Payments, Storage and Infrastructure]]: Uber, Payment system, Ticket booking. *Go deeper:* Google Drive, Metrics platform.
<!-- roadmap:end -->

High-level design (HLD) rounds ask you to design a large system (Twitter, Uber, a payment system) in about 45 minutes. Nobody expects the "right" architecture; interviewers watch whether you **drive the conversation with structure**, make **numbers-based decisions**, and explain **trade-offs**. Learn the framework first: every HLD answer in this app follows it, then the building blocks below give you the vocabulary.

## The HLD interview framework: how to answer any system design question
id: hld-framework
level: Medium
time: 15
type: concept
tags: hld framework, system design interview, approach, requirements, estimation, deep dive
related: back-of-envelope-estimation, lld-framework, hld-url-shortener

### Quick
Use the same eight steps every time: **(1) clarify requirements and scope, (2) estimate scale, (3) define the API, (4) design the data model, (5) draw the high-level architecture and walk the main flows, (6) deep-dive the two or three hardest parts, (7) cover scaling, caching and failure handling, (8) summarise trade-offs and what you'd do next.** Spend about 5 minutes on 1–2, 5 on 3–4, 10 on 5, 15 on 6 and 5–10 on 7–8. Every component you add should be justified by a requirement or a number.

### Explanation
System design questions are deliberately vague. "Design WhatsApp" could mean group calls, end-to-end encryption, status stories and payments. If you start drawing boxes immediately, you'll design the wrong system. The framework keeps you in control.

![Eight steps, roughly 45–50 minutes: spend the most time on architecture and deep dives](illus:hld-steps)

**Step 1: Requirements and scope (3–5 min).** Split into:
- *Functional*: the 3–5 core features you'll design ("send 1:1 messages, group chats up to 500, delivery/read receipts, offline delivery"). Explicitly park the rest ("calls and payments are out of scope").
- *Non-functional*: latency targets, availability, consistency needs, durability, read/write ratio, global or single region. These drive almost every later decision. A payment system needs strong consistency; a news feed tolerates seconds of staleness.

**Step 2: Capacity estimation (3–5 min).** Rough numbers: daily active users, requests per second (average and peak ≈ 2–3×), storage per year, bandwidth, cache size. You're not graded on arithmetic precision but on using the numbers: "40K writes/sec at peak means a single PostgreSQL primary won't cope; we need to partition."

**Step 3: API design (3 min).** List the main endpoints (REST or RPC) with key parameters and responses. It forces you to be concrete about inputs and outputs and reveals things like pagination and idempotency keys.

**Step 4: Data model (3–5 min).** Main entities, key fields, primary keys and access patterns. Choose the database **by access pattern**: relational for transactions and joins, key-value/wide-column for huge scale by key, document for flexible schemas, search engines for text, time-series stores for metrics, object storage for files.

**Step 5: High-level architecture (8–10 min).** Draw clients → CDN/load balancer → API gateway → services → caches/queues/databases/storage. Then **walk the main request flows** through the diagram ("a message send goes…"). This is where many candidates stop; don't.

**Step 6: Deep dives (10–15 min).** Pick the 2–3 genuinely hard problems of *this* system and go deep: fan-out for feeds, geo-indexing for Uber, seat locking for ticketing, exactly-once for payments, chunking for Dropbox. Offer options, compare them, choose one with reasons. Let the interviewer steer which ones.

**Step 7: Scale, cache, reliability (5 min).** Where are the bottlenecks? How do you shard, replicate and cache? What happens when a service, a database primary, a cache node or a whole region fails? Mention timeouts, retries with backoff, circuit breakers, idempotency, queues for buffering, and monitoring.

**Step 8: Trade-offs and wrap-up (2–3 min).** Summarise the key decisions and their costs ("we chose eventual consistency for feeds: posts may appear a few seconds late, in exchange for cheap reads"). Mention what you'd improve with more time.

### Framework checklist
| Step | What to produce | Time |
|---|---|---|
| 1. Requirements | Functional list, non-functional targets, out of scope | 3–5 min |
| 2. Estimation | DAU, QPS (avg/peak), storage, bandwidth, cache | 3–5 min |
| 3. API | Main endpoints with inputs/outputs | 3 min |
| 4. Data model | Entities, keys, DB choice with reason | 3–5 min |
| 5. Architecture | Component diagram + main flows walked through | 8–10 min |
| 6. Deep dives | 2–3 hard problems, options, decision | 10–15 min |
| 7. Scale & reliability | Sharding, caching, replication, failure handling | 5 min |
| 8. Trade-offs | Key decisions and their costs, next steps | 2–3 min |

### The building blocks you reach for
| Need | Building block |
|---|---|
| Spread traffic, remove single points of failure | Load balancer, multiple stateless instances |
| Cross-cutting API concerns (auth, rate limits, routing) | API gateway |
| Fast reads of hot data | Cache (Redis), CDN for static/media |
| Decouple services, absorb spikes, async work | Message queue / log (Kafka, SQS, RabbitMQ) |
| Huge datasets | Sharding/partitioning, NoSQL stores |
| Survive machine/zone failures | Replication, multi-AZ, failover |
| Files, images, videos | Object storage (S3) + CDN |
| Text search | Search index (Elasticsearch/OpenSearch) |
| Analytics | Stream processing + columnar store |
| Know what's happening | Metrics, logs, traces, alerts |

> [!KEY] The full catalogue, grouped by category (edge, scalability, data, messaging, reliability, coordination, observability, security, cross-cutting, Kubernetes, cloud and patterns), is in [[system-design-building-blocks|System Design Building Blocks]].

### How to say it in the interview
"Let me first pin down the core features and the non-functional requirements, then do a quick estimate so the numbers guide the design. I'll sketch the API and data model, draw the high-level architecture and walk the main flows, and then I'd like to go deep on the two hardest parts, which I think are X and Y. I'll finish with scaling, failure handling and the trade-offs I've made."

### Key points
- Scope first; write down what's out
- Numbers drive decisions (QPS, storage, read/write ratio)
- API and data model make the design concrete
- Walk flows through the diagram, don't just draw it
- Deep-dive the problem-specific hard parts
- Close with failures and trade-offs

### Mistakes
- Jumping into boxes without requirements.
- Adding Kafka, microservices and sharding "because scale" without a number that needs them.
- Spending 20 minutes on estimation arithmetic.
- Drawing the architecture and never walking a request through it.
- Not stating trade-offs: every choice has a cost, and saying so is a senior signal.

### Follow-ups
- What if the interviewer interrupts with a different focus? Follow them: the framework is a default path, not a script.
- How detailed should the estimation be? Order of magnitude: is it 100, 10K or 1M requests per second? That's what changes the design.

## Back-of-the-envelope estimation
id: back-of-envelope-estimation
level: Medium
time: 25
tags: estimation, qps, storage, bandwidth, capacity planning, latency numbers, littles law, amdahls law, connection pool sizing, thread pool sizing, server capacity
related: hld-framework, scalability, bb-nfr-mapping, backend-connection-pooling, thread-pool-executor, hikaricp-connection-pooling

### Quick
Back-of-the-envelope estimation turns vague requirements into **numbers that choose the architecture**. Estimate **QPS = daily requests ÷ 86,400** (≈ 10⁵ s/day), **peak ≈ 2–3× average**; **storage = items/day × size × retention × replicas**; **bandwidth = QPS × payload**; **cache ≈ the hot working set**. Then compare each number with **what one component can handle** (an API instance ~1K req/s, a relational primary a few thousand writes/s, a Redis node ~100K ops/s) using **Little's Law** (in-flight = rate × latency) for threads and connection pools, and **Amdahl's Law** for how far adding machines helps. Where a number exceeds one component's capacity, that's where you add horizontal scaling, caching, replicas, sharding or queues.

### Why we estimate, and where it's used
Without numbers, "design Instagram" can be answered with one server or with a thousand, and both answers are unjustified. Estimation answers the questions that decide the whole design:
- **Does it fit on one machine?** If peak QPS, data size or connections exceed one node, the system must be distributed, and you now know *which part*.
- **Which building blocks?** A 500:1 read/write ratio says cache and CDN. 50K writes per second says partitioned, write-optimised storage. 5 TB of photos a day says object storage.
- **How many of each?** Instances, shards, cache nodes, partitions, connections: every count comes from a division.
- **What will it cost?** Servers, storage and egress are priced per unit; an order-of-magnitude estimate is the first budget.

Where you'll use it outside interviews:
- **Design docs / RFCs:** every new service states expected QPS, data growth and its bottleneck.
- **Capacity planning for peak events:** a sale like Big Billion Days or a cricket final: how many pods, what DB headroom, which limits.
- **Autoscaling and limits:** min/max replicas, connection pool sizes, rate limits and queue sizes are all estimates written into config.
- **Load-test targets:** you test to the estimated peak plus headroom, not to a random number.
- **Incident analysis:** "the pool has 10 connections and queries now take 200 ms, so we can only do 50 queries/s per pod" explains outages in one line.

### The estimation chain
1. **Traffic:** users × actions per user → requests/day → average QPS → peak QPS. Split reads and writes.
2. **Capacity per component:** how much one API instance, DB primary, cache node or broker handles (table below).
3. **Count:** instances = peak ÷ (per-instance capacity × target utilisation), plus headroom to lose a zone.
4. **Data:** items × size × retention × replication → storage; decide if one node can hold it.
5. **Hot set:** what's read repeatedly → cache size → cache nodes.
6. **Connections and threads:** Little's Law → thread pools, DB pools, total connections vs DB limit.
7. **Bandwidth:** QPS × payload → whether you need a CDN.
8. **Sanity check:** where is the serial bottleneck (single primary, global lock)? Amdahl says that caps everything.

![From daily users to peak QPS in four multiplications](illus:estimation)

**Handy constants**
| Fact | Value |
|---|---|
| Seconds per day | 86,400 ≈ 10⁵ |
| 1 million requests/day | ≈ 12 req/s |
| 100 million requests/day | ≈ 1,200 req/s |
| 1 KB × 1 billion | 1 TB |
| Char (ASCII) / UUID / timestamp | 1 B / 16 B / 8 B |
| Read from memory / SSD / network round trip in region / cross-continent | ~100 ns / ~100 µs / ~0.5 ms / ~100–150 ms |
| 10 Gbps network card | ≈ 1.25 GB/s |

### How much can one component handle?
These are **planning ballparks for typical cloud hardware**, good enough to decide "one or many?" in an interview. Real numbers depend on payload size, query shape, hardware and tuning, so in production you confirm them with a load test.

| Component | Rough capacity per node / instance | What limits it |
|---|---|---|
| API server (Spring Boot, 4 vCPU, simple I/O-bound JSON endpoint) | ~1K–5K req/s | CPU per request, threads × latency, downstream calls |
| Same server, CPU-heavy endpoint (crypto, big JSON, image work) | ~100s req/s | CPU time per request |
| Tomcat (Spring Boot defaults) | 200 worker threads, 8,192 connections, 100 queued | Threads blocked on slow I/O |
| Platform thread | ~1 MB stack reserved by default; practical limit thousands per JVM | Memory, context switching |
| Virtual threads (Java 21) | Hundreds of thousands to millions | Downstream limits (DB pool) still apply |
| NGINX / L7 load balancer | ~10K–100K+ req/s | CPU for TLS, connections |
| PostgreSQL / MySQL primary | Simple indexed reads ~10K+ QPS; transactional writes ~1K–10K/s | Disk I/O, locks, WAL, connections |
| Relational DB connections | PostgreSQL default `max_connections` 100, MySQL 151; hundreds practical without a pooler | Memory per connection, contention |
| Redis node | ~100K ops/s (more with pipelining); data limited by RAM | Single-threaded command execution, memory |
| Cassandra node | ~10K+ writes/s per node, scaling roughly linearly with nodes | Disk, compaction, partition design |
| DynamoDB partition | 1,000 write units and 3,000 read units per second | Hot partition keys |
| Kafka broker | Hundreds of MB/s; plan ~10 MB/s per partition as a starting point | Disk, network, partition count |
| Elasticsearch / OpenSearch node | Thousands to tens of thousands of docs indexed/s | Indexing CPU, refresh, shard count |
| NVMe SSD / HDD | ~100K+ IOPS / ~100–200 IOPS | Random I/O |

### Little's Law: the formula behind threads, pools and queues
**L = λ × W.** The average number of requests *in the system* (L) equals the arrival rate (λ) times the average time each spends inside (W). It holds for any stable system: a thread pool, a connection pool, a queue, a whole service.

![200 threads at 50 ms per request means 4,000 requests per second, until latency rises](illus:littles-law)

**Server throughput from threads.** Tomcat has 200 threads. If each request takes 50 ms, max throughput ≈ 200 ÷ 0.05 s = **4,000 req/s**. If a downstream call slows requests to 500 ms, the same 200 threads cap you at **400 req/s**, and the 401st concurrent request waits: this is exactly how thread-pool exhaustion incidents happen.

**Server throughput from CPU.** 4 cores and 4 ms of CPU per request → 4 ÷ 0.004 = 1,000 req/s at 100% CPU. Plan at 60–70% utilisation → **~600–700 req/s** per instance. An instance's real capacity is the **minimum** of its CPU limit, its thread limit, its DB pool limit and what its dependencies can take.

**Thread pool size (Brian Goetz, *Java Concurrency in Practice*).** threads ≈ cores × target CPU utilisation × (1 + wait time ÷ compute time). An I/O-heavy call with 45 ms waiting and 5 ms computing on 4 cores at full use → 4 × 1 × (1 + 9) = **40 threads**. A pure CPU task → about the number of cores.

**Connection pool size.** Busy connections = queries/s × average query time. A pod doing 1,000 queries/s at 5 ms each keeps 1,000 × 0.005 = **5 connections busy**; a pool of 10 gives burst headroom. Then check the **fleet**: 30 pods × 10 = 300 connections, three times PostgreSQL's default limit of 100. Either shrink pools, raise the limit carefully, or put **PgBouncer** in between. On the database side, HikariCP's pool-sizing guide suggests about **(DB cores × 2) + effective spindles** connections doing work at once; beyond that, extra connections only add contention. A bigger pool is not a faster database.

### Amdahl's Law: why "just add servers" stops working
**Speedup(N) = 1 ÷ ((1 − p) + p ÷ N)**, where p is the fraction of the work that can run in parallel. If 5% of each request is serial (a single primary, a global lock, one partition everyone writes to), then 10 machines give 6.9×, 100 machines give 16.8×, and *no number* of machines gives more than **20×**.

![The serial fraction caps the speedup: 95% parallel never goes past 20×](illus:amdahl)

The **Universal Scalability Law** (Neil Gunther) adds a coordination cost: C(N) = N ÷ (1 + α(N − 1) + βN(N − 1)). With cross-node chatter (β > 0) throughput can even *fall* as you add nodes; distributed locks and chatty consensus are typical causes. **Design takeaway:** find the serial part and remove it: shard the single primary, partition the hot key, replace the global lock with per-key locks, make the work asynchronous.

### From numbers to design decisions
![Each threshold crossed adds a building block](illus:estimate-decisions)

| Estimate | Rough threshold | Decision |
|---|---|---|
| Peak QPS vs one instance | More than one instance can serve at ~60% CPU | Stateless services, load balancer, horizontal scaling, autoscaling |
| Instances needed | Must survive losing one of three zones | Provision so two zones carry the peak (≈ 1.5× the bare count) |
| DB read QPS | Above ~10K/s, or read:write > 10:1 | Cache-aside, read replicas, CDN for public content |
| DB write QPS | Sustained above ~5K–10K/s on one primary, or growth will get there | Shard/partition by key, or a write-scalable store (Cassandra, DynamoDB); queue to smooth bursts |
| Data size | Beyond a few TB per node, or billions of rows that keep growing | Partition by key or time, archive cold data to object storage |
| Hot working set | Bigger than one cache node's RAM, or need HA | Redis Cluster with replicas |
| Item size | Files and blobs (images, video, PDFs) | Object storage + CDN, metadata in the DB |
| Egress | More than a few Gbps | CDN |
| Peak ÷ average | Above ~5× (flash sales, events) | Queue-based load leveling, autoscaling, rate limits, waiting room |
| Total DB connections | Pods × pool size above the DB limit | Smaller pools, PgBouncer/RDS Proxy |
| Latency budget | Cross-region hop (~100 ms) won't fit | Regional deployments, data close to users |
| Serial bottleneck | One primary or lock handles every write | Partition it (Amdahl) |

### Worked example 1: photo-sharing app
- 100M daily active users, each uploads 0.1 photos/day → 10M uploads/day ≈ **115 uploads/s**, peak ~350/s.
- Each user views 50 photos/day → 5B views/day ≈ **58K reads/s**, peak ~150K/s. Read:write ≈ 500:1 → caching and CDN are essential.
- Photo size 500 KB → 10M × 500 KB = **5 TB/day** ≈ 1.8 PB/year → object storage, not a database.
- Metadata 1 KB/photo → 10 GB/day, 3.6 TB/year → a sharded SQL or wide-column store.
- Egress: 58K/s × 500 KB ≈ 29 GB/s → must be served by a CDN.

**What the numbers tell you**: tiny write rate (one database could take metadata writes), huge read rate (cache + CDN), huge blob volume (S3). That shapes the architecture before you draw a single box.

### Worked example 2: sizing a food-delivery order API end to end
**Traffic.** Peak 12,000 req/s at dinner time; 80% reads (9,600/s: menus, order status), 20% writes (2,400/s: place and update orders).

**API tier.**
- One 4 vCPU instance: 4 ms CPU per request → 1,000 req/s at 100%, **600 req/s** at a 60% target.
- Threads: Little's Law with 40 ms average latency → 600 × 0.04 = 24 requests in flight; 200 Tomcat threads is plenty.
- Instances: 12,000 ÷ 600 = 20. To survive losing one of three zones, two zones must carry 20 → 10 per zone → **30 instances**, with the HPA allowed to go higher.

**Cache.** Hot data: 200K restaurant menus × 50 KB = 10 GB, plus 5M active orders × 2 KB = 10 GB → 20 GB, ×1.3 overhead ≈ 26 GB. Reads hitting the cache: 9,600/s, easy for Redis, but memory and HA say **3 primaries + 3 replicas** (~9 GB each). With a 90% hit rate only **960 reads/s** reach the database.

**Database.**
- Writes: 2,400 req/s × 2 statements = **4,800 writes/s** today; 2× growth next year → ~9,600/s, too close to one primary's comfortable limit.
- Decision: **shard by city into 4 shards** (~2,400 writes/s each after growth), each with a Multi-AZ standby and a read replica.
- Storage: 5M orders/day × 2 KB = 10 GB/day → 3.65 TB/year, ×3 copies ≈ 11 TB → partition order tables by month; archive orders older than a year to object storage.

**Connection pools.** Queries per pod ≈ (960 + 4,800) ÷ 30 ≈ 192/s at 3 ms → 192 × 0.003 ≈ 0.6 connections busy. A pool of **5 per shard** leaves room for slow queries. Fleet: 30 pods × 5 = 150 connections per shard → raise `max_connections` to ~200 or use PgBouncer.

**Messaging.** 2,400 order events/s × 1 KB = 2.4 MB/s: tiny for Kafka. Partition count is set by consumer parallelism, not throughput: **12 partitions** keyed by order_id.

**Bandwidth.** 12,000 × 5 KB responses = 60 MB/s ≈ 0.5 Gbps through the load balancer; menu images go through the CDN.

**Result:** the numbers alone produced the design: 30 stateless pods behind an LB with autoscaling, a 6-node Redis cluster, 4 PostgreSQL shards with standbys and replicas, small connection pools, a 12-partition Kafka topic and a CDN.

### How to say it in the interview
"Peak is about 12,000 requests per second. One 4-core instance does around 600 at 60% CPU, so I need 20, and 30 to survive losing a zone. Reads are 80% and cacheable, so with a 90% hit rate only about 1,000 reads per second reach the database, but writes are 4,800 per second and doubling, so I'll shard orders by city from the start. Each pod needs barely one busy connection by Little's Law, so pools of 5 keep us well under the database's connection limit."

### Key points
- Estimation exists to choose and size components
- 1M/day ≈ 12/s; peak 2–3× average; split reads and writes
- Compare each number with one component's capacity
- Little's Law: in-flight = rate × latency → threads, pools
- Amdahl: the serial part caps scaling, so remove it
- Plan at ~60% utilisation and survive a zone loss

### Mistakes
- Precise arithmetic that wastes minutes; round to powers of ten.
- Sizing for the average instead of the peak, or forgetting zone-failure headroom.
- Forgetting replication (×3) and growth.
- "More connections = faster": huge pools multiplied by many pods overwhelm the database.
- Adding servers to a system whose bottleneck is one serial component.
- Computing numbers and never using them in the design.

### Follow-ups
- How big should the cache be? Enough for the hot working set: often ~20% of a day's distinct read data, checked later against hit-rate metrics.
- How do you verify the estimates? Load-test one instance to find its real knee (where latency rises sharply), then scale the count from that measured number.
- Why plan at 60–70% CPU and not 100%? Queueing delay grows sharply as utilisation approaches 100%, and you need headroom for spikes, GC pauses and losing an instance.

## Scalability: vertical vs horizontal scaling
id: scalability
level: Easy
time: 8
tags: scalability, vertical scaling, horizontal scaling, stateless, autoscaling
related: load-balancing, hld-sharding-partitioning

### Quick
**Vertical scaling** (scale up) means a bigger machine: more CPU, RAM, faster disks. Simple, no code change, but has a ceiling, gets expensive, and is still a single point of failure. **Horizontal scaling** (scale out) means more machines behind a load balancer: near-unlimited and fault-tolerant, but services must be **stateless** (session data in Redis or tokens, not in memory) and data stores must be replicated or sharded.

### Explanation
Imagine a restaurant getting busier. Vertical scaling is hiring one faster chef; at some point no chef is fast enough, and if they're ill the kitchen stops. Horizontal scaling is hiring more chefs; now you need a head waiter to distribute orders (load balancer) and a shared recipe book (shared state).

![Vertical scaling hits a ceiling; horizontal scaling needs stateless services](illus:scale-vh)

**Stateless services** are the key to horizontal scaling: any instance can serve any request because nothing request-specific lives in its memory. Move session state to Redis or into signed tokens (JWT), files to object storage, and long jobs to queues.

**Databases** are harder to scale horizontally:
- Read replicas scale reads.
- Sharding splits data across machines to scale writes and storage.
- Managed distributed databases (DynamoDB, Spanner, CockroachDB, Cassandra) do this for you, with trade-offs.

**Autoscaling** adds or removes instances based on CPU, request rate or queue depth (Kubernetes HPA, AWS Auto Scaling Groups).

| | Vertical | Horizontal |
|---|---|---|
| How | Bigger machine | More machines |
| Limit | Hardware ceiling | Practically none |
| Failure | Single point of failure | Survives node loss |
| Complexity | Low | Load balancing, statelessness, data distribution |
| Cost curve | Steep at the top end | Linear, commodity hardware |

### How to say it in the interview
"I'll keep the application tier stateless so it scales horizontally behind a load balancer with autoscaling. For the database I'll start vertically scaled with read replicas, which is simplest, and shard only when write volume or data size requires it."

### Key points
- Vertical: simple, limited, single point of failure
- Horizontal: needs statelessness and data distribution
- Externalise state (Redis, tokens, S3, queues)
- Databases: replicas for reads, sharding for writes

### Mistakes
- Saying "just add more servers" while sessions are stored in server memory.
- Sharding on day one when a single database would do.

### Follow-ups
- What's elasticity? Automatically scaling in and out with demand, so you pay only for what you need.

## Availability, reliability and fault tolerance
id: availability-reliability
level: Medium
time: 9
tags: availability, reliability, nines, sla, slo, redundancy, fault tolerance
related: disaster-recovery, replication, circuit-breaker

### Quick
**Availability** is the fraction of time the system serves requests (99.9% ≈ 8.8 hours down/year; 99.99% ≈ 53 minutes). **Reliability** is doing the right thing correctly over time. **Fault tolerance** is continuing to work when parts fail, achieved with **redundancy** (no single point of failure), **failover**, **isolation** (bulkheads, circuit breakers) and **graceful degradation**. Serial dependencies multiply availability down; redundancy multiplies failure probability down.

### Explanation
**The nines**
| Availability | Downtime per year | Per month |
|---|---|---|
| 99% | 3.65 days | 7.3 h |
| 99.9% | 8.8 h | 43.8 min |
| 99.99% | 52.6 min | 4.4 min |
| 99.999% | 5.3 min | 26 s |

![Each extra nine cuts allowed downtime by 10×](illus:nines)

**Composition maths**
- Components in **series** (request needs A and B): availability = A × B. Two 99.9% services in series give ≈ 99.8%. Every synchronous dependency lowers your availability.
- Components in **parallel** (either replica can serve): unavailability multiplies: 1 − (1 − 0.999)² = 99.9999%.

**SLI, SLO, SLA**
- *SLI*: what you measure (success rate, p99 latency).
- *SLO*: your internal target (99.95% of requests succeed in a month).
- *SLA*: the contract with customers, with penalties; set lower than the SLO.
- *Error budget*: 100% − SLO; if you've used it up, slow down risky releases.

**Techniques**
- Redundancy at every layer: multiple instances, multi-AZ databases, replicated queues.
- Health checks and automatic failover.
- Timeouts, retries with backoff and jitter, circuit breakers, bulkheads.
- Async processing via queues so a slow dependency doesn't take you down.
- Graceful degradation: show a cached feed or hide recommendations instead of failing the page.

### How to say it in the interview
"I'd target 99.99% for the read path, which means no single points of failure: multiple stateless instances across availability zones, a replicated database with automatic failover, and caches that can be rebuilt. Synchronous dependencies multiply availability down, so non-critical work goes through queues, and calls have timeouts and circuit breakers so one slow service degrades a feature instead of failing everything."

### Key points
- Nines → allowed downtime
- Series multiplies availability, parallel multiplies failure
- SLI/SLO/SLA and error budgets
- Redundancy, failover, isolation, degradation

### Mistakes
- Claiming five nines while depending synchronously on five other services.
- Retries without backoff, which cause retry storms during an outage.

### Follow-ups
- Reliability vs availability? A system can be available (responding) but unreliable (returning wrong data); reliability is about correctness over time.

## CAP theorem
id: cap-theorem
level: Medium
time: 9
tags: cap theorem, consistency, availability, partition tolerance, cp, ap
related: pacelc, consistency-models, replication

### Quick
In a distributed data store, when a **network partition** happens (nodes can't talk to each other), you must choose between **Consistency** (every read sees the latest write, or gets an error) and **Availability** (every request gets a non-error response, possibly stale). Partitions will happen, so the real choice is **CP vs AP during a partition**. Banking ledgers choose CP; shopping carts, feeds and DNS choose AP.

### Explanation
Picture two replicas of your database in two data centres. The link between them breaks. A user writes to replica 1, then another user reads from replica 2.
- **CP**: replica 2 refuses to answer (or the write is refused) until it can confirm the latest value. Correct, but unavailable for some requests.
- **AP**: replica 2 answers with what it has, possibly old. Available, but inconsistent until the partition heals and replicas reconcile.

![During a partition you choose consistency or availability](illus:cap)

You can't avoid partitions in a real network, so "CA" isn't an option for distributed systems; it only describes a single-node database.

**Examples**
| System | During a partition | Why |
|---|---|---|
| ZooKeeper, etcd | CP (minority side stops serving writes) | Coordination needs correctness |
| HBase, MongoDB (default majority writes) | Leans CP | Consistent reads from primary |
| Cassandra, DynamoDB (default) | AP, tunable | Always-on writes |
| Bank balance | CP | Never show a wrong balance or allow double spend |
| Shopping cart, likes counter | AP | Slight staleness is acceptable |

**Nuance interviewers like**
- CAP's "consistency" means *linearizability*, stronger than the C in ACID.
- Many systems are tunable per request (Cassandra's `QUORUM` vs `ONE`, DynamoDB strongly consistent reads).
- CAP only talks about partitions; PACELC adds the latency trade-off in normal operation.

### How to say it in the interview
"Partitions are a given, so the question is what we do during one. For the payment ledger I'd choose consistency: better to reject a transfer than double-spend. For the like counts and feed, availability matters more, so I'd accept eventual consistency and reconcile after the partition heals."

### Key points
- Partition → choose consistency or availability
- CA isn't a real option for distributed systems
- CP: correctness over uptime (ledgers, locks)
- AP: uptime over freshness (feeds, carts)
- Many stores are tunable per request

### Mistakes
- "We pick two of three" as if partitions were optional.
- Treating the whole system as CP or AP; different data in the same system can choose differently.

### Follow-ups
- What does a quorum give you? With N replicas, writing to W and reading from R where R + W > N guarantees reads overlap the latest write.

## PACELC
id: pacelc
level: Medium
time: 7
tags: pacelc, latency, consistency, cap extension, tunable consistency
related: cap-theorem, consistency-models

### Quick
PACELC extends CAP: **if there's a Partition, choose Availability or Consistency; Else (normal operation), choose Latency or Consistency.** Even with a healthy network, strong consistency costs latency because replicas must coordinate (wait for acknowledgements). DynamoDB and Cassandra are **PA/EL** (fast, eventually consistent by default); Spanner and traditional synchronous replication are **PC/EC** (consistent, slower).

### Explanation
CAP only describes failures, but most of the time there's no partition. Yet you still pay for consistency: a write acknowledged only after three replicas confirm takes longer than a write acknowledged by one. Cross-region synchronous replication adds tens to hundreds of milliseconds.

| System | Partition: A or C | Else: L or C |
|---|---|---|
| Cassandra, DynamoDB (default) | A | L |
| MongoDB (majority writes) | C | C |
| Spanner, CockroachDB | C | C (pays latency, uses consensus) |
| PostgreSQL with async replicas | C on primary, replicas may lag | L for replica reads |

This is why designs often mix: strongly consistent writes for money, eventually consistent replicas for read-heavy views.

### How to say it in the interview
"CAP only covers partitions; PACELC reminds us that even normally, consistency costs latency. For the timeline I'd read from asynchronous replicas or caches for low latency and accept seconds of staleness, while the payment path writes synchronously and pays the latency."

### Key points
- Else-branch: latency vs consistency
- Synchronous replication = higher latency
- PA/EL vs PC/EC systems
- Mix per data type

### Mistakes
- Assuming consistency is free when there's no failure.

### Follow-ups
- How can you get "read your own writes" without global strong consistency? Route a user's reads to the primary for a short window after they write, or use session tokens with the write's version.

## Consistency models
id: consistency-models
level: Medium
time: 9
tags: strong consistency, eventual consistency, read your writes, monotonic reads, causal, linearizability
related: cap-theorem, replication, pacelc

### Quick
From strongest to weakest: **linearizable/strong** (every read sees the latest write, as if one copy), **sequential**, **causal** (cause before effect: a reply never appears before the comment), **session guarantees** (read-your-writes, monotonic reads), and **eventual** (replicas converge if writes stop). Stronger models are easier to reason about but cost latency and availability.

### Explanation
Replication means several copies of data that update at slightly different times. A consistency model is the promise about what a reader can see.

- **Strong (linearizable)**: once a write is acknowledged, every subsequent read anywhere returns it. Needed for bank balances, inventory counts, locks, unique usernames.
- **Causal**: operations that are causally related are seen in order by everyone; unrelated ones may appear in any order. Good for comments and chats.
- **Read-your-writes**: after you post, *you* see your post, even if others don't yet. Essential for user experience ("where did my comment go?").
- **Monotonic reads**: you never see older data after newer data (e.g. bouncing between replicas with different lag).
- **Eventual**: no ordering promises; replicas converge over time. Fine for likes, view counts, recommendations, DNS.

**How systems implement them**
- Strong: single leader with synchronous replication, or consensus (Raft/Paxos), or quorums with R + W > N.
- Read-your-writes: read from the leader for a while after writing, or sticky sessions, or version tokens.
- Eventual: async replication with conflict resolution (last-writer-wins, CRDTs, vector clocks).

### How to say it in the interview
"I'll pick the consistency level per piece of data. Seat inventory and payments need strong consistency, so they go through a single leader with transactions. The feed and like counts can be eventual. For user experience I'll add read-your-writes so a user always sees their own post immediately, by reading their own data from the primary for a short window."

### Key points
- Strong → causal → session guarantees → eventual
- Pick per data type
- Read-your-writes fixes most UX complaints cheaply
- Quorums, leaders and consensus implement strong consistency

### Mistakes
- Requiring strong consistency everywhere, which makes the system slow and fragile.
- Ignoring read-your-writes with read replicas, so users see their changes "disappear".

### Follow-ups
- How does last-writer-wins lose data? Two concurrent writes: the one with the later timestamp silently overwrites the other; clock skew makes it worse. CRDTs or application-level merges avoid it.

## ACID vs BASE
id: acid-vs-base
level: Easy
time: 7
tags: acid, base, transactions, eventual consistency, sql vs nosql
related: consistency-models, sql-acid, sql-isolation-levels

### Quick
**ACID** (relational databases): **Atomicity** (all or nothing), **Consistency** (constraints always hold), **Isolation** (concurrent transactions don't see each other's partial work), **Durability** (committed data survives crashes). **BASE** (many NoSQL systems): **Basically Available**, **Soft state**, **Eventually consistent**: favours availability and scale over immediate consistency. Use ACID for money, orders and inventory; BASE for feeds, logs, analytics and caches.

### Explanation
**ACID in a money transfer**: debit A and credit B happen together or not at all (atomicity); balances can't go negative if there's a constraint (consistency); two transfers from A at the same time don't both read the old balance (isolation, through locks or MVCC); once "transfer successful" is shown, a power cut doesn't undo it (durability, via the write-ahead log).

**BASE in a social feed**: the post is accepted immediately (available), copies of it spread to followers' timelines over the next seconds (soft state, eventual consistency). Nobody is hurt if a follower sees it two seconds later.

Modern reality blurs the line: PostgreSQL scales far with replicas and partitioning, MongoDB and DynamoDB support multi-document transactions, and NewSQL (Spanner, CockroachDB) offers distributed ACID.

| | ACID | BASE |
|---|---|---|
| Priority | Correctness | Availability and scale |
| Typical stores | PostgreSQL, MySQL, Oracle | Cassandra, DynamoDB, Couchbase |
| Use for | Payments, orders, inventory, bookings | Feeds, counters, logs, sessions |

### How to say it in the interview
"Orders and payments need ACID transactions so they're all-or-nothing and isolated, so they live in PostgreSQL. The activity feed and analytics events can be BASE: written to a horizontally scalable store and eventually consistent."

### Key points
- ACID: atomic, consistent, isolated, durable
- BASE: available, soft state, eventually consistent
- Choose per data type
- Lines are blurring (NewSQL, NoSQL transactions)

### Mistakes
- Confusing ACID's "consistency" (constraints) with CAP's (linearizability).

### Follow-ups
- What gives durability? The write-ahead log flushed to disk before commit is acknowledged, plus replication.

## Load balancing
id: load-balancing
level: Easy
time: 9
tags: load balancer, l4, l7, round robin, least connections, consistent hashing, health checks
related: reverse-proxy, scalability, consistent-hashing

### Quick
A load balancer spreads requests across healthy instances so no single server is overloaded and failures are hidden. **L4** balancers route by IP/port (fast, protocol-agnostic); **L7** balancers understand HTTP (route by path/header, TLS termination, retries). Algorithms: **round robin**, **least connections**, **weighted**, **IP/consistent hashing** (sticky). **Health checks** take bad instances out of rotation.

### Explanation
**Where load balancers sit**: in front of web servers (external), between services (internal), and in front of databases or caches (sometimes client-side, e.g. the Redis cluster client).

![The load balancer only sends traffic to instances that pass health checks](illus:lb)

**Algorithms**
| Algorithm | How | Good for |
|---|---|---|
| Round robin | Next server in turn | Uniform, short requests |
| Weighted round robin | Bigger servers get more | Mixed instance sizes |
| Least connections / least outstanding requests | Server with fewest active | Variable request durations |
| IP hash / consistent hashing | Same key → same server | Session affinity, caches |
| Power of two choices | Pick 2 at random, send to the less loaded | Large fleets, cheap and effective |

**L4 vs L7**
- *L4* (TCP/UDP, e.g. AWS NLB): very fast, can't look inside HTTP.
- *L7* (HTTP, e.g. AWS ALB, NGINX, Envoy): path-based routing (`/api` vs `/static`), header-based canary routing, TLS termination, compression, retries.

**Health checks**: active (LB pings `/health`) and passive (stop sending to an instance after N errors). Readiness matters: don't route to an instance still warming up.

**Avoiding the LB as a single point of failure**: managed LBs are redundant across zones; self-managed ones run as active-passive pairs with a floating IP, or use DNS/anycast across several.

### How to say it in the interview
"Clients hit an L7 load balancer that terminates TLS, routes by path to the right service, and uses least-outstanding-requests across instances in several zones, with health checks removing bad instances. I'd avoid sticky sessions by keeping services stateless; where affinity helps, like WebSocket connections, I'd use consistent hashing."

### Key points
- L4 (fast, transport) vs L7 (HTTP-aware)
- Algorithms: RR, least connections, hashing, P2C
- Health checks and readiness
- LB itself must be redundant

### Mistakes
- Round robin with very uneven request costs.
- Relying on sticky sessions instead of externalising state.

### Follow-ups
- How do you drain an instance during deploy? Mark it not-ready, let in-flight requests finish (connection draining), then stop it.

## Reverse proxy
id: reverse-proxy
level: Easy
time: 6
tags: reverse proxy, nginx, envoy, tls termination, forward proxy
related: load-balancing, api-gateway, cdn

### Quick
A **reverse proxy** sits in front of your servers and receives client requests on their behalf: it hides internal servers, terminates TLS, caches and compresses responses, enforces limits and routes requests. A **forward proxy** sits in front of *clients* and makes requests on their behalf (corporate proxies, VPN-like egress). Load balancers, API gateways and CDNs are all specialised reverse proxies.

### Explanation
Clients talk to `api.example.com`; they never see the 30 app servers behind it. The reverse proxy (NGINX, Envoy, HAProxy, Traefik) can:
- **Terminate TLS** once, so app servers handle plain HTTP internally (or mTLS in a mesh).
- **Route** by host and path to different backends.
- **Cache** static or cacheable responses, **compress** (gzip/brotli).
- **Protect**: rate limiting, request size limits, IP allowlists, hiding server details.
- **Buffer** slow clients so app threads aren't tied up by slow uploads/downloads.

![Same mechanism, opposite sides: a forward proxy represents clients, a reverse proxy represents servers](illus:proxy)

| | Reverse proxy | Forward proxy |
|---|---|---|
| Acts for | Servers | Clients |
| Who configures it | Service owner | Client/organisation |
| Examples | NGINX, Envoy, CDN edge | Corporate egress proxy, Squid |

### How to say it in the interview
"An NGINX or Envoy reverse proxy in front of the services terminates TLS, routes by path, compresses responses and applies basic limits, so the application servers stay simple and hidden."

### Key points
- Reverse proxy = in front of servers
- TLS termination, routing, caching, compression, protection
- LBs, gateways, CDNs are specialised reverse proxies

### Mistakes
- Confusing forward and reverse proxies.

### Follow-ups
- Reverse proxy vs API gateway? A gateway is a reverse proxy with API-specific features: authentication, per-client rate limits, request transformation, API keys, analytics.

## Caching in system design
id: hld-caching
level: Medium
time: 12
tags: caching, cache aside, write through, write behind, eviction, ttl, redis, stampede
related: caching-strategies, cache-invalidation, cdn

### Quick
Caches keep hot data in fast memory to cut latency and database load. Patterns: **cache-aside** (app reads cache, falls back to DB and fills the cache: the default), **read-through**, **write-through** (write cache and DB together), **write-behind** (write cache, flush to DB later), **write-around**. Choose **TTLs and eviction** (LRU/LFU), handle **invalidation** on updates, and protect against **stampedes** (many misses at once) and **hot keys**.

### Explanation
**Where caches live**: browser → CDN → API gateway → application (in-process, e.g. Caffeine) → distributed cache (Redis/Memcached) → database buffer pool.

![Cache-aside: the application reads the cache first and fills it on a miss](illus:cache-aside)

**Patterns**
| Pattern | Read | Write | Use when |
|---|---|---|---|
| Cache-aside | App checks cache, on miss loads DB and populates | App writes DB, then deletes cache key | General default |
| Read-through | Cache library loads from DB on miss | — | Want loading logic centralised |
| Write-through | — | Write to cache and DB synchronously | Reads right after writes must hit cache |
| Write-behind | — | Write to cache, async flush to DB | Very write-heavy, can tolerate loss risk |
| Write-around | — | Write DB only; cache fills on read | Data written but rarely read soon |

**Invalidation** (the hard part)
- On update, **delete** the cache key after the DB commit (not update it, which risks races writing stale values).
- TTL as a safety net so stale entries eventually disappear.
- For multi-service setups, publish change events (CDC/Kafka) that evict keys.

**Failure modes**
- **Stampede / thundering herd**: a popular key expires, 10,000 requests miss at once and hammer the DB. Fix: request coalescing (one loader, others wait), a lock per key, early probabilistic refresh, or serving stale while revalidating.
- **Hot key**: one key gets enormous traffic (celebrity profile). Fix: in-process cache layer, replicate the key across nodes (key#1..key#N).
- **Penetration**: requests for keys that don't exist always miss. Fix: cache negative results briefly, or a Bloom filter.
- **Avalanche**: many keys expire together. Fix: add random jitter to TTLs.

**Sizing**: start with the working set from estimation (e.g. 20% of daily reads), watch the hit ratio (aim for 90%+ on hot paths).

### How to say it in the interview
"I'd use cache-aside with Redis for user profiles: read from cache, on a miss load from the database and set it with a TTL plus jitter. On updates I'd write the database and then delete the key. For hot keys I'd add a small in-process cache, and I'd prevent stampedes by letting only one request rebuild an expired key while the others get the stale value."

### Key points
- Cache-aside default; know write-through/behind
- Delete on write, TTL as safety net
- Stampede, hot key, penetration, avalanche
- Measure hit ratio

### Mistakes
- Updating cache and DB in the wrong order, leaving stale data forever.
- Caching without TTLs or invalidation.
- Treating the cache as the source of truth without durability.

### Follow-ups
- Why delete instead of update on write? Two concurrent writers can update the cache out of order; deleting forces the next reader to load the committed value.

## CDN
id: cdn
level: Easy
time: 8
tags: cdn, edge, static content, cache control, push pull, video delivery
related: hld-caching, object-storage, hld-netflix

### Quick
A **Content Delivery Network** caches content on servers (edges/PoPs) close to users worldwide. Users download images, videos, JS/CSS and even cacheable API responses from a nearby edge instead of your origin, cutting latency (tens of ms instead of hundreds), offloading origin bandwidth and absorbing traffic spikes and DDoS. Control freshness with **Cache-Control headers**, versioned URLs and purge APIs.

### Explanation
**How it works**: DNS (or anycast) sends the user to the nearest edge. On a cache hit the edge responds immediately; on a miss it fetches from the origin (often via a regional mid-tier "shield" cache), stores the response and returns it.

![Edges near users serve cached content; only misses travel to the origin](illus:cdn)

**Pull vs push**
- *Pull CDN*: the edge fetches from the origin on first request. Simple; the first user per edge pays the miss.
- *Push CDN*: you upload content to the CDN ahead of time. Good for large, predictable content (video catalogues). Netflix's Open Connect pre-positions popular titles in ISP data centres overnight.

**Controlling caching**
- `Cache-Control: public, max-age=31536000, immutable` for fingerprinted static assets (`app.3f9a1c.js`).
- Short TTLs or `stale-while-revalidate` for semi-dynamic content.
- `private`/`no-store` for personal data (never cache per-user responses at shared edges).
- Invalidation: purge API, or simply change the URL (versioning), which is instant and reliable.

**Security & extras**: TLS at the edge, WAF, DDoS absorption, signed URLs for private content, image resizing at the edge.

### How to say it in the interview
"All images and video segments are served through a CDN with long cache lifetimes and versioned URLs, so the origin only handles cache misses. Private content uses signed URLs with short expiry. That takes the vast majority of bandwidth off our servers and gives users low latency everywhere."

### Key points
- Edge caches close to users
- Pull vs push
- Cache-Control, versioned URLs, purges
- Signed URLs for private content

### Mistakes
- Caching personalised responses at the edge.
- Relying on purges instead of versioned filenames for assets.

### Follow-ups
- How do you cache API responses at the CDN? Only public, non-personalised ones, keyed carefully (vary by relevant headers), with short TTLs.

## Replication
id: replication
level: Medium
time: 10
tags: replication, leader follower, multi leader, leaderless, sync async, replication lag, failover
related: cap-theorem, consistency-models, hld-sharding-partitioning

### Quick
Replication keeps copies of data on several machines for **availability** (survive failures), **read scaling** and **locality**. Models: **single-leader** (one primary takes writes, followers copy; most SQL databases), **multi-leader** (several write locations, needs conflict resolution), **leaderless** (any replica accepts writes; quorums, e.g. Cassandra/DynamoDB). Replication can be **synchronous** (durable, slower) or **asynchronous** (fast, can lose recent writes on failover, readers may see lag).

### Explanation
**Single-leader**: writes go to the primary, which ships its change log to replicas. Reads can go to replicas. Simple and consistent on the primary; replicas lag slightly (replication lag), which causes "I updated my profile but still see the old one" unless you read your own writes from the primary.

![Writes go to the leader; followers copy its log synchronously or asynchronously](illus:replication)

**Synchronous vs asynchronous**
- Sync: primary waits for at least one replica to confirm before acknowledging. No data loss on primary failure, more latency.
- Async: primary acknowledges immediately. Fast, but a crash can lose the last few writes.
- Semi-sync: wait for one replica, others async (a common compromise).

**Failover**: detect primary failure (heartbeats), promote the most up-to-date replica, repoint clients. Risks: split brain (two primaries), lost async writes. Managed services (RDS Multi-AZ, Aurora) automate this.

**Multi-leader**: each region has its own leader; writes replicate between leaders. Low write latency per region but conflicts (two people edit the same record) need resolution: last-writer-wins, merges, CRDTs.

**Leaderless (Dynamo-style)**: client writes to W of N replicas and reads from R; if R + W > N, a read overlaps the latest write. Read repair and anti-entropy fix stale replicas.

### How to say it in the interview
"I'll use single-leader replication in PostgreSQL with one synchronous standby in another zone for zero-data-loss failover and a couple of async read replicas for read traffic. Because replicas lag, reads that must reflect the user's own recent write go to the primary."

### Key points
- Why: availability, read scale, locality
- Single-leader, multi-leader, leaderless
- Sync vs async trade-off
- Replication lag and read-your-writes
- Failover risks: split brain, data loss

### Mistakes
- Sending reads to replicas without considering lag.
- Assuming async replication means no data loss.

### Follow-ups
- What's split brain? Two nodes both believe they're primary and accept writes; prevent with quorum-based leader election and fencing tokens.

## Sharding and partitioning
id: hld-sharding-partitioning
level: Medium
time: 12
tags: sharding, partitioning, shard key, hash, range, hot partition, resharding
related: consistent-hashing, replication, scalability

### Quick
Sharding splits data across machines so each holds a subset, scaling **writes and storage** beyond one node. Choose a **shard key** that spreads load evenly and matches the main query (e.g. `user_id` for user data). Strategies: **hash** (even spread, no range queries), **range** (range queries, risk of hot spots), **directory/lookup** (flexible, extra hop), **geo**. Pitfalls: **hot partitions**, **cross-shard queries and transactions**, and **resharding**.

### Explanation
**Why**: one database can only handle so many writes and so much data. Replicas scale reads but every replica still holds all the data and every write.

![Each shard holds a slice of the keys and has its own CPU, memory and disk](illus:sharding)

**Choosing the shard key**
- High cardinality (many distinct values) and even distribution.
- Matches the dominant access pattern, so most queries hit one shard. Chat messages sharded by `conversation_id`: loading a conversation hits one shard.
- Avoid monotonically increasing keys with range sharding (all new writes land on the last shard).

**Strategies**
| Strategy | Pros | Cons |
|---|---|---|
| Hash(key) mod N | Even spread | Range queries hit all shards; changing N moves almost everything |
| Consistent hashing | Even spread, few keys move when nodes change | Slightly more complex |
| Range (A–F, G–M…) | Efficient range scans | Hot spots on popular ranges |
| Directory (lookup table) | Move tenants freely | Lookup service is critical |
| Geo | Data near users, compliance | Uneven regions |

**Problems**
- **Hot partitions**: a celebrity or big tenant overwhelms one shard. Split that key further (append a suffix and fan out), or give big tenants their own shard.
- **Cross-shard queries**: "top posts across all users" must scatter-gather; precompute via a separate store or stream.
- **Cross-shard transactions**: avoid by design (keep related data on one shard), or use sagas.
- **Resharding**: use many logical shards mapped onto fewer physical nodes (e.g. 1,024 logical) so you move whole logical shards, not individual rows.
- **Global unique ids**: Snowflake-style ids instead of per-shard auto-increment.

### How to say it in the interview
"Messages are sharded by conversation id with consistent hashing, so reading a conversation hits one shard and adding nodes moves only a fraction of data. I'll use around a thousand logical shards on a smaller number of physical nodes to make rebalancing easy. Cross-conversation queries like search go to a separate search index instead of scatter-gather."

### Key points
- Shard to scale writes and storage
- Shard key: even, high cardinality, matches main query
- Hash vs range vs directory vs geo
- Hot partitions, cross-shard ops, resharding
- Logical shards for easy rebalancing

### Mistakes
- Sharding by a low-cardinality key (country) and getting huge skew.
- Choosing a key that forces most queries to hit every shard.

### Follow-ups
- Partitioning vs sharding? Partitioning splits a table (possibly on one server, e.g. PostgreSQL declarative partitioning by month); sharding is partitioning across servers.

## Consistent hashing
id: consistent-hashing
level: Medium
time: 9
tags: consistent hashing, hash ring, virtual nodes, rebalancing, distributed cache
related: hld-sharding-partitioning, hld-distributed-cache, load-balancing

### Quick
Place servers and keys on the same **hash ring**; a key belongs to the first server clockwise from it. When a server is added or removed, only the keys between it and its neighbour move (about **1/N** of keys) instead of almost all keys with `hash mod N`. **Virtual nodes** (each server appears at many points on the ring) smooth the distribution and let bigger servers take more load.

### Explanation
**The problem with mod N**: with 4 cache servers, `server = hash(key) % 4`. Add a 5th: `hash(key) % 5` changes the server for ~80% of keys, so the cache is effectively emptied and the database gets slammed.

![Adding or removing a node only moves the keys next to it on the ring](illus:hash-ring)

**The ring**
1. Hash each server id onto a circle (0 … 2³² − 1).
2. Hash each key onto the same circle.
3. Walk clockwise from the key; the first server you meet owns it.

Adding server S5 only takes keys between S5 and the server before it on the ring. Removing a server hands its keys to the next server clockwise.

**Virtual nodes**: with few servers, ring positions are uneven, so one server may get 40% of keys. Giving each server 100–200 virtual positions evens it out and spreads a failed server's load across many others instead of one neighbour.

**Where it's used**: Cassandra and DynamoDB partitioning, Redis Cluster (uses 16,384 fixed hash slots, a related idea), Memcached clients, load balancers with session affinity, CDNs.

```mermaid
flowchart LR
    K1([key: user42]) -->|clockwise| S2[Server B]
    K2([key: cart9]) -->|clockwise| S3[Server C]
    K3([key: img7]) -->|clockwise| S1[Server A]
    S1 --- S2 --- S3 --- S1
```

### How to say it in the interview
"I'd distribute cache keys with consistent hashing and virtual nodes, so adding or losing a node only remaps about one Nth of the keys instead of nearly all of them, which keeps the hit rate stable during scaling and failures."

### Key points
- Ring of servers and keys
- Only ~1/N keys move on membership change
- Virtual nodes for balance and weighted capacity
- Used in Cassandra, DynamoDB, caches

### Mistakes
- Forgetting virtual nodes, leading to uneven load.

### Follow-ups
- How does Redis Cluster differ? It uses 16,384 hash slots assigned to nodes; resharding moves slots, which is consistent hashing with a fixed number of logical partitions.

## Message queues in system design
id: hld-message-queues
level: Medium
time: 11
tags: message queue, kafka, rabbitmq, sqs, async, pub sub, backpressure, dead letter
related: kafka-fundamentals, kafka-vs-rabbitmq, event-driven-architecture

### Quick
A message queue (or log) lets producers hand off work or events **asynchronously**: it **decouples** services, **absorbs spikes** (buffering), enables **fan-out** to many consumers, and allows **retries** without losing work. Two styles: **work queues** (each message to one worker: RabbitMQ, SQS) and **logs/streams** (ordered, retained, replayable, many consumer groups: Kafka, Kinesis). Design for **at-least-once** delivery with **idempotent consumers**, plus **dead-letter queues** for poison messages.

### Explanation
**When to use a queue in a design**
- A user action triggers slow work (send email, transcode video, generate a report): respond immediately, process in the background.
- One event interests many services (order placed → inventory, email, analytics): publish once, each subscribes.
- Traffic is bursty: the queue smooths peaks so consumers process at their own pace.
- A downstream system is unreliable: the queue holds messages until it recovers.

![The queue absorbs bursts; consumers process at their own pace](illus:mq)

**Queue vs log**
| | Work queue (RabbitMQ, SQS) | Log (Kafka) |
|---|---|---|
| Delivery | Each message to one consumer | Each consumer group reads all messages |
| After consume | Deleted (acked) | Retained (days), replayable |
| Ordering | Per queue, weaker with competing consumers | Per partition, strong |
| Strength | Routing, per-message ack, priorities, delays | Throughput, replay, event streaming |

**Delivery semantics**
- At-most-once: may lose messages (ack before processing).
- At-least-once: may duplicate (ack after processing): the usual choice, consumers dedupe by id.
- Exactly-once: only within specific systems (Kafka transactions read-process-write) or via idempotent effects.

**Operational concerns**: consumer lag monitoring, backpressure, poison messages → dead-letter queue after N failures, message size limits (store blobs in S3, send references), ordering by partition key.

### How to say it in the interview
"The order service writes the order and an outbox event in one transaction; a relay publishes it to Kafka. Inventory, notifications and analytics consume independently in their own consumer groups. Delivery is at-least-once, so consumers are idempotent using the event id, and messages that keep failing go to a dead-letter topic for inspection."

### Key points
- Decouple, buffer, fan out, retry
- Work queue vs replayable log
- At-least-once + idempotent consumers
- DLQ, lag monitoring, ordering keys

### Mistakes
- Assuming exactly-once delivery end to end.
- Publishing to the queue outside the DB transaction (dual-write problem); use the outbox pattern.

### Follow-ups
- How do you keep per-entity ordering in Kafka? Use the entity id as the message key so all its events go to the same partition.

## Object storage
id: object-storage
level: Easy
time: 7
tags: object storage, s3, blob, presigned url, multipart upload, storage classes
related: cdn, hld-file-upload-service, hld-dropbox

### Quick
Object storage (S3, GCS, Azure Blob) stores files ("objects") by key in a flat namespace with metadata, practically unlimited scale and very high durability (S3 is designed for eleven nines). Use it for **images, videos, documents, backups and logs**; keep only metadata and the object key in your database. Clients upload/download directly with **presigned URLs**, large files use **multipart uploads**, and **lifecycle rules** move old data to cheaper tiers.

### Explanation
**Why not store files in the database?** Large blobs bloat the database, slow backups and replication, and waste expensive storage and memory. Object storage is cheap per GB, scales automatically and integrates with CDNs.

![Clients upload straight to object storage with a pre-signed URL; the API only stores metadata](illus:object-store)

**Patterns**
- **Presigned URLs**: your API authorises the user and returns a time-limited URL; the client uploads directly to S3. Your servers never proxy gigabytes.
- **Multipart upload**: split large files into parts (5 MB–5 GB each), upload in parallel, retry failed parts, then complete.
- **Event notifications**: "object created" triggers processing (thumbnailing, virus scanning, transcoding) via a queue or Lambda.
- **Lifecycle policies**: move to infrequent-access or archive tiers after N days; delete temp uploads.
- **Versioning and object lock** for backups and compliance.

**Limitations**: not a file system (no partial in-place updates, rename = copy), higher latency than local disk, listing many keys is slow, so keep an index in your database.

### How to say it in the interview
"Files go to S3 and the database stores only metadata and the object key. The API hands the client a presigned URL so uploads go directly to S3, with multipart for large files. An object-created event triggers processing, and a CDN serves downloads."

### Key points
- Blobs in object storage, metadata in the DB
- Presigned URLs, multipart uploads
- Events trigger processing
- Lifecycle tiers for cost

### Mistakes
- Proxying uploads through app servers.
- Storing large files as database BLOBs.

### Follow-ups
- How do you prevent users overwriting each other's files? Generate server-side keys (e.g. `userId/uuid`), and scope presigned URLs to exactly that key and content type.

## Observability in system design
id: hld-observability
level: Medium
time: 9
tags: observability, metrics, logs, traces, opentelemetry, red, use, slo alerting
related: distributed-tracing, hld-logging-monitoring, availability-reliability

### Quick
Observability means you can tell what the system is doing from its outputs. Three pillars: **metrics** (numbers over time: request rate, errors, latency percentiles, saturation), **logs** (structured events with context), **traces** (one request's path across services with timings). Instrument with **OpenTelemetry**, propagate a **trace id** everywhere, use **RED** (rate, errors, duration) for services and **USE** (utilisation, saturation, errors) for resources, and alert on **SLO burn rate**, not raw CPU.

### Explanation
In a design interview, a short observability section signals production experience.

![Metrics, logs and traces, linked by a trace ID](illus:bb-observability)

- **Metrics** (Prometheus/Grafana, CloudWatch, Datadog): cheap to store, great for dashboards and alerts. Track p50/p95/p99 latency, not averages. Business metrics too (orders/min, payment success rate).
- **Logs** (ELK/OpenSearch, Loki): structured JSON with trace id, user/tenant id, error codes. Sample or reduce noisy debug logs; never log secrets or full card numbers.
- **Traces** (Jaeger, Tempo, X-Ray): spans for each hop (gateway → order-service → DB → Kafka), showing where time goes. Essential for microservices.
- **Correlation**: the same trace id in logs, traces and exemplars on metrics lets you jump from a latency spike to the slow request's logs.

**Alerting**: alert on symptoms users feel (error rate, latency SLO burn), page only for urgent issues, link alerts to runbooks.

### How to say it in the interview
"Every service exports RED metrics and structured logs with the trace id through OpenTelemetry. Traces cover the request across the gateway, services, database and Kafka. Alerts are based on SLO burn rate for availability and p99 latency, and dashboards include business metrics like order success rate."

### Key points
- Metrics, logs, traces + correlation via trace id
- RED for services, USE for resources
- Percentiles, not averages
- SLO burn-rate alerts with runbooks

### Mistakes
- Only logs, no metrics or traces.
- Alerting on CPU instead of user-facing symptoms.

### Follow-ups
- How do you trace through Kafka? Put the trace context in message headers and continue the trace in the consumer.

## Disaster recovery
id: disaster-recovery
level: Medium
time: 8
tags: disaster recovery, rpo, rto, backup, multi region, active active, failover
related: availability-reliability, replication

### Quick
Disaster recovery (DR) is how you survive losing a whole data centre or region, or corrupting data. Two numbers define it: **RPO** (recovery point objective: how much data you can lose, e.g. 5 minutes) and **RTO** (recovery time objective: how long you can be down, e.g. 1 hour). Strategies, from cheap/slow to expensive/fast: **backup & restore**, **pilot light**, **warm standby**, **multi-region active-active**. Test failovers regularly; untested DR doesn't work.

### Explanation
| Strategy | How | RPO / RTO | Cost |
|---|---|---|---|
| Backup & restore | Periodic backups to another region | Hours / hours–days | Low |
| Pilot light | Data replicated; minimal core infra ready, scale up on disaster | Minutes / tens of minutes–hours | Medium |
| Warm standby | Scaled-down full copy running in another region | Seconds–minutes / minutes | Higher |
| Active-active | Both regions serve traffic | ~0 / ~0 (with caveats) | Highest; hardest (conflicts, global consistency) |

![RPO = how much data you can lose; RTO = how long you can be down](illus:dr)

**Also protect against logical disasters**: a bad migration or a bug deleting data replicates instantly to all replicas. You need **point-in-time recovery** backups, delayed replicas or immutable backups.

**Practices**: infrastructure as code to rebuild quickly, DNS/global load balancer failover, documented runbooks, game days and chaos testing.

### How to say it in the interview
"For the payment system I'd target an RPO near zero and an RTO of minutes: synchronous replication within the region across zones, asynchronous cross-region replication to a warm standby, point-in-time backups for logical corruption, and a tested failover runbook. Less critical services can use backup-and-restore."

### Key points
- RPO = data loss tolerance, RTO = downtime tolerance
- Backup/restore → pilot light → warm standby → active-active
- Replication doesn't protect against bad writes: keep PITR backups
- Test failovers

### Mistakes
- Treating replicas as backups.
- Never testing restores.

### Follow-ups
- What's hard about active-active? Write conflicts across regions, global uniqueness, and routing users consistently; many teams do active-active for reads and single-region writes per user ("home region").
