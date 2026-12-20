title: System Design Building Blocks
blurb: Every component you can draw in an HLD round, grouped by job: edge and traffic, scalability, data, messaging, reliability, coordination, observability, security, cross-cutting concerns, Kubernetes, cloud-native practices and cloud design patterns.
group: Foundations

Think of building blocks as **the vocabulary of system design**. The [[hld-framework|HLD framework]] tells you *in what order* to talk; the building blocks are *what you put in the boxes*. Each block exists to solve one kind of problem, so the fastest way to learn them is by category: what problem does this group solve, which components are in it, and when do you reach for each one.

![The whole map: traffic enters at the edge, runs through stateless compute, goes async where it can and lands in the right data store, with security and observability cutting across every layer](illus:bb-map)

> [!TIP] Read this chapter top to bottom once, then use it as a checklist: in every design, walk the categories and ask "do I need anything from this group, and why?" Never add a box you can't justify with a requirement or a number.

## System design building blocks: the complete map
id: bb-overview
level: Easy
time: 10
tags: building blocks, system design components, hld vocabulary, architecture layers
related: hld-framework, bb-nfr-mapping, scalability, availability-reliability

### Quick
A large system is assembled from about a dozen **categories** of building blocks: **edge & traffic** (DNS, CDN, WAF, load balancer, API gateway), **compute** (stateless services, autoscaling), **data** (SQL, NoSQL, cache, search, object storage), **async messaging** (queues, event streams), **reliability** (replication, timeouts, retries, circuit breakers), **coordination** (consensus, locks, IDs), **observability** (metrics, logs, traces, alerts), **security** (identity, secrets, encryption, network isolation), **cross-cutting concerns**, the **platform** (Kubernetes, cloud) and **cloud design patterns**. Learn what problem each category solves and you can design almost anything.

### Explanation
Picture one request to an online store and follow it through the layers:

![The layers a request crosses, with security and observability running alongside all of them](illus:bb-map)

1. **Edge & traffic.** The browser asks **DNS** where `shop.com` is, downloads images from a **CDN** edge nearby, and sends the API call through a **WAF** (blocks attacks) to a **load balancer**, which picks a healthy instance behind an **API gateway** (auth, rate limits, routing).
2. **Compute.** Stateless **services** (Order, Payment, User) do the work. Because they keep no session in memory, you can run 3 or 300 copies.
3. **Async.** Anything that doesn't have to happen before the response (emails, analytics, search indexing) is published to a **queue / event stream** and handled by **workers**.
4. **Data.** Each service stores its data in the store that fits its access pattern: **SQL** for orders and money, a **cache** for hot reads, **search** for product text, **object storage** for images.
5. **Across everything.** **Security** (TLS, identity, secrets, least privilege) and **observability** (metrics, logs, traces) are not boxes in one place: they touch every layer. Those are the cross-cutting concerns.

### Categories at a glance
| Category | Problem it solves | Key building blocks |
|---|---|---|
| Edge & traffic | Get requests to the right healthy server, fast and safely | DNS, CDN, WAF, load balancer, reverse proxy, API gateway, rate limiter |
| Scalability | Handle 10× more users without a rewrite | Stateless services, horizontal scaling, autoscaling, caching, read replicas, sharding, async processing |
| Data & storage | Keep data correct, durable and quick to query | Relational DB, key-value, document, wide-column, search index, time-series, object storage, data warehouse |
| Communication | Let services talk without tight coupling | REST, gRPC, GraphQL, WebSocket/SSE, message queue, event stream, pub/sub, webhooks |
| Reliability | Keep working when parts fail | Replication, failover, health checks, timeouts, retries, circuit breakers, bulkheads, idempotency, DLQs, backups |
| Coordination | Agree on things in a distributed system | Consensus (Raft), leader election, distributed locks, unique ID generators, service discovery |
| Observability | Know what's happening and why | Metrics, logs, traces, OpenTelemetry, dashboards, alerting, SLOs |
| Security | Only the right people do the right things | OAuth2/OIDC, JWT, IAM, mTLS, secrets manager, KMS, encryption, network segmentation |
| Cross-cutting | Concerns every service shares | Config, feature flags, logging/correlation IDs, auth, rate limiting, resilience, via library, sidecar or gateway |
| Platform | Run and scale everything reliably | Containers, Kubernetes, managed cloud services, IaC, CI/CD |
| Patterns | Proven solutions to recurring problems | Sidecar, strangler fig, BFF, CQRS, saga, outbox, cache-aside, competing consumers… |

### How to say it in the interview
"Before drawing, let me walk the building blocks I'll likely need: an edge layer with CDN, load balancer and gateway; stateless services that scale horizontally; a relational store for orders, a cache for hot reads and a queue for the async work; and across all of it TLS, auth, metrics and tracing. I'll justify each one as I add it."

### Key points
- Building blocks are grouped by the problem they solve
- Request path: edge → compute → async → data
- Security and observability cut across every layer
- Every block needs a requirement or number behind it

### Mistakes
- Drawing every component you know ("résumé architecture") instead of what the requirements need.
- Treating security and monitoring as an afterthought at the end instead of designing them in.

## Choosing building blocks from requirements
id: bb-nfr-mapping
level: Medium
time: 10
tags: non-functional requirements, nfr, trade-offs, choosing components, requirements to architecture
related: bb-overview, hld-framework, back-of-envelope-estimation, consistency-models

### Quick
Non-functional requirements pick your building blocks. **Low read latency** → cache, CDN, read replicas. **High availability** → redundancy across AZs, health checks, failover. **Huge write volume** → partitioning/sharding, write-optimised (LSM) stores, queues. **Spiky traffic** → queue-based load leveling, autoscaling, rate limits. **Global users** → CDN, geo-DNS, multi-region. **Strong consistency** → single-leader relational DB or consensus-backed store. **Audit/compliance** → append-only logs, encryption, access control. **Text search** → a search index fed by change data capture.

### Explanation
Interviewers love asking "why did you add that?". The honest answer is always a requirement:

![Each non-functional requirement points at a small set of building blocks](illus:bb-nfr)

A worked example. Requirement: "Product pages must load in under 200 ms for users worldwide; 50:1 read/write ratio."
- *Worldwide + latency* → CDN for images and static assets, maybe cached public API responses at the edge.
- *50:1 reads* → cache-aside with Redis in front of the product DB, plus read replicas for cache misses.
- *Under 200 ms* → no synchronous calls to slow services on the read path; precompute what you can.

Another: "Payments must never be double-charged and must survive a region failure."
- *Never double-charged* → idempotency keys, a relational DB with transactions, the outbox pattern for events.
- *Survive a region failure* → synchronous replication within a region across AZs, asynchronous cross-region replica, a tested DR runbook (state RPO and RTO).

**Every block has a cost.** A cache adds invalidation bugs; a queue adds eventual consistency and duplicate delivery; sharding makes joins and transactions across shards hard; multi-region adds conflict handling and money. Say the cost out loud when you add the block.

### Cheat sheet
| If you hear… | Reach for… | Pay with… |
|---|---|---|
| "fast reads", "read heavy" | Cache, CDN, read replicas, denormalised read models | Staleness, invalidation logic |
| "never lose data" | Synchronous replication, WAL, backups, multi-AZ | Write latency, cost |
| "millions of writes per second" | Partitioning, Kafka, Cassandra/DynamoDB | Harder queries, no cross-partition transactions |
| "traffic spikes", "flash sale" | Queue + workers, autoscaling, rate limiting, waiting room | Delayed processing |
| "users everywhere" | CDN, geo-DNS, regional deployments | Data residency, replication lag |
| "exactly once", "money" | Transactions, idempotency keys, outbox, reconciliation | Throughput, complexity |
| "search", "autocomplete" | Elasticsearch/OpenSearch, tries, CDC pipeline | Index lag, another system to run |
| "real time" | WebSockets/SSE, pub/sub, in-memory state | Connection management at scale |

### How to say it in the interview
"Reads outnumber writes 50 to 1 and the latency target is 200 ms, so I'll put a cache in front of the database and serve media from a CDN. The cost is staleness: I'll use short TTLs plus explicit invalidation on writes."

### Key points
- Requirements choose components, not habit
- Name the cost of every block you add
- Numbers from estimation justify the choice

### Mistakes
- Adding Kafka, Redis and Elasticsearch to a system with 100 requests per second.
- Choosing a database by popularity instead of by access pattern.

## Edge and traffic building blocks: DNS, CDN, WAF, load balancer, API gateway
id: bb-edge-traffic
level: Easy
time: 12
tags: dns, cdn, waf, ddos, load balancer, l4, l7, api gateway, reverse proxy, rate limiter, edge
related: cdn, load-balancing, reverse-proxy, api-gateway, rate-limiting, aws-edge-services

### Quick
The edge layer gets each request to a healthy server quickly and safely. **DNS** turns a name into an IP (and can route by geography or health). A **CDN** serves cacheable content from a location near the user. A **WAF and DDoS protection** filter malicious traffic. A **load balancer** (L4 for TCP, L7 for HTTP) spreads requests over healthy instances. An **API gateway** handles authentication, rate limiting, routing and request shaping for all services in one place.

### Explanation
![A request's path through the edge: DNS → CDN → WAF → load balancer → API gateway → services](illus:bb-edge)

**DNS** is the first hop. Low TTLs let you move traffic quickly; managed DNS (Route 53, Cloud DNS) adds *latency-based*, *geo* and *failover* routing, which makes DNS your first tool for multi-region designs.

**CDN** caches static assets, video segments and even public API responses at edge locations (PoPs). It cuts latency from hundreds to tens of milliseconds, offloads origin bandwidth and soaks up traffic spikes.

**WAF / DDoS protection** inspect requests at the edge and block SQL injection, bad bots and floods before they reach your servers (AWS WAF + Shield, Cloudflare).

**Load balancer** keeps a list of healthy targets via health checks and picks one per connection (L4) or per request (L7). L7 can route by path or header (`/api/orders` → order service), terminate TLS and do sticky sessions if you must.

**API gateway** is an L7 reverse proxy with product features: JWT validation, quotas per client, request/response transformation, aggregation, versioned routes. In Spring, that is Spring Cloud Gateway; managed versions include AWS API Gateway, Kong and Apigee.

**Rate limiter** usually lives in the gateway: token bucket or sliding window per API key or user, backed by Redis so all gateway instances share counts.

### Components
| Block | What it does | Use when | Examples |
|---|---|---|---|
| DNS | Name → IP, geo/latency/failover routing | Always; multi-region routing | Route 53, Cloud DNS, Cloudflare DNS |
| CDN | Cache content near users | Static assets, media, public cacheable responses | CloudFront, Cloudflare, Akamai |
| WAF / DDoS | Block attacks at the edge | Any public endpoint | AWS WAF + Shield, Cloudflare |
| L4 load balancer | Balance TCP/UDP connections | Very high throughput, non-HTTP protocols | AWS NLB, HAProxy (TCP mode) |
| L7 load balancer | Balance HTTP requests, route by path/host | Web and API traffic | AWS ALB, NGINX, Envoy |
| API gateway | Auth, quotas, routing, transformation | Many services behind one public API | Spring Cloud Gateway, Kong, AWS API Gateway |
| Rate limiter | Cap requests per client | Protect from abuse and overload | Gateway plugin, Redis + token bucket |

### How to say it in the interview
"Clients resolve us through Route 53 with latency routing; static content and images come from CloudFront. API calls pass the WAF, hit an ALB that spreads them across healthy gateway instances, and the gateway validates the JWT and applies per-user rate limits before routing to services."

### Key points
- DNS can do geo and failover routing
- CDN for anything cacheable
- L4 vs L7 load balancing
- Gateway centralises auth, rate limits, routing

### Mistakes
- Putting business logic in the API gateway: it becomes a distributed monolith.
- Forgetting the load balancer itself must be redundant (managed LBs are; self-run NGINX needs a pair plus failover).

### Follow-ups
- Load balancer vs API gateway? An LB spreads traffic; a gateway understands your API (identity, quotas, routes). Big systems use both: LB in front of a gateway fleet.

## Scalability building blocks
id: bb-scalability
level: Medium
time: 12
tags: scalability, horizontal scaling, autoscaling, stateless, read replicas, sharding, caching, async processing
related: scalability, hld-caching, replication, hld-sharding-partitioning, k8s-hpa, cloud-autoscaling-lb

### Quick
To scale, **make compute stateless and scale it horizontally behind a load balancer with autoscaling**; push state into shared stores. Then scale the data tier in order of pain: **cache** hot reads, add **read replicas**, use **async processing** to smooth writes, and finally **partition (shard)** data when one primary can't take the write load. Add a **CDN** for static content at any stage.

### Explanation
![Stateless instances in an autoscaling group; state lives in a shared cache and database with replicas](illus:bb-scale)

**Stateless services.** If an instance keeps no user session in memory, any instance can serve any request. Sessions go to Redis or into a signed token (JWT). Now scaling is "run more copies".

**Horizontal scaling + autoscaling.** An autoscaler (Kubernetes HPA, AWS Auto Scaling group) adds instances when CPU, request rate or queue depth crosses a target and removes them when load drops. Scale on the metric that actually saturates first.

**Caching.** A cache absorbs repeated reads in about a millisecond. Layers: browser/CDN → gateway → application cache (Caffeine) → distributed cache (Redis) → database buffer pool.

**Read replicas.** For read-heavy workloads, replicas serve reads while the primary takes writes. Accept replication lag or route "read your own writes" to the primary.

**Async processing.** Queue the slow parts (emails, thumbnails, reports). The API answers fast and workers scale independently.

**Partitioning / sharding.** When writes or data size exceed one machine, split data by a key (user_id, tenant_id) across shards. Pick a key that spreads load evenly and keeps most queries within one shard.

### The scaling ladder
| Stage | Bottleneck | Building block |
|---|---|---|
| 1 | One server does everything | Split app and DB; vertical scaling for now |
| 2 | App CPU | Stateless app, LB, horizontal scaling, autoscaling |
| 3 | DB reads | Cache-aside with Redis, read replicas, CDN |
| 4 | Slow work in requests | Queues and workers |
| 5 | DB writes / size | Partitioning: sharding by key, or a distributed DB |
| 6 | One region | Multi-region, geo-routing, data replication |

### How to say it in the interview
"The services are stateless, so they scale horizontally behind the load balancer with an HPA on CPU and request rate. Reads go through Redis; misses hit read replicas. At our write rate of 20K per second a single primary won't hold up, so orders are sharded by customer_id."

### Key points
- Stateless compute + horizontal scaling
- Autoscale on the real saturation metric
- Cache → replicas → async → shard
- Shard key decides even load

### Mistakes
- Sharding first, before caching and replicas have been tried.
- Keeping sessions in local memory, then needing sticky sessions forever.

## Data and storage building blocks: picking the right store
id: bb-data-storage
level: Medium
time: 14
tags: database selection, sql, nosql, key value, document, wide column, search, time series, object storage, vector database, data warehouse, polyglot persistence
related: sql-vs-nosql, nosql-types, object-storage, hld-caching, vector-db-integration

### Quick
Choose a store by **access pattern**: **relational** (PostgreSQL, MySQL) for transactions, joins and integrity; **key-value** (Redis, DynamoDB) for lookups by key at huge scale; **document** (MongoDB) for flexible nested records; **wide-column** (Cassandra) for massive write throughput by partition key; **search** (Elasticsearch/OpenSearch) for full-text and faceting; **time-series** (Prometheus, TimescaleDB) for metrics; **graph** (Neo4j) for relationships; **object storage** (S3) for files and blobs; **vector** stores (pgvector) for similarity search; and a **warehouse** (BigQuery, Snowflake) for analytics. Using several in one system is called polyglot persistence.

### Explanation
![Ten kinds of data stores, each built for a different access pattern](illus:bb-data)

Ask four questions about each kind of data:
1. **How is it read?** By primary key? By range? By text? By joins across entities?
2. **How much and how fast is it written?** 100/s fits any database; 1M/s needs a partitioned, write-optimised store.
3. **What consistency does it need?** Money and inventory need transactions; likes and view counts tolerate eventual consistency.
4. **How big is each item?** Rows and documents go in databases; images and videos go in object storage, with only metadata in a database.

**Typical e-commerce split:** orders and payments in PostgreSQL; product catalogue documents in MongoDB or PostgreSQL JSONB; carts and sessions in Redis; product search in OpenSearch fed by CDC from the catalogue; images in S3 behind a CDN; clickstream to Kafka then a warehouse.

**Keep one source of truth.** Search indexes, caches and read models are *derived* data: rebuildable from the source of truth through events or CDC (Debezium).

### Components
| Store | Strength | Weakness | Pick for |
|---|---|---|---|
| Relational | ACID, joins, constraints, SQL | Horizontal write scaling is hard | Orders, payments, users, inventory |
| Key-value | O(1) lookups, massive scale | Only access by key | Sessions, carts, caches, feature flags |
| Document | Flexible schema, nested data | Weak cross-document joins | Catalogues, profiles, CMS content |
| Wide-column | Huge write throughput, linear scale | Model per query, limited ad-hoc queries | Messages, activity feeds, IoT events |
| Search index | Full-text, relevance, facets | Not a source of truth, index lag | Product search, log search, autocomplete |
| Time-series | Compression, rollups by time | Not for general records | Metrics, monitoring, sensor data |
| Graph | Multi-hop relationship queries | Niche, harder to scale out | Social graphs, fraud rings, recommendations |
| Object storage | Cheap, very durable blobs | High latency per object, no queries | Images, video, backups, data lake files |
| Vector | Nearest-neighbour similarity | Approximate, needs embeddings | RAG, semantic search, recommendations |
| Warehouse | Fast analytical scans over huge data | Not for low-latency OLTP | Reporting, BI, ML features |

### How to say it in the interview
"Orders need transactions, so they live in PostgreSQL. Message history is write-heavy and always read by conversation, so it goes in Cassandra partitioned by conversation_id. Attachments go to S3 with only the key and metadata in the database, and search is an OpenSearch index fed by CDC."

### Key points
- Choose by access pattern, write rate, consistency, item size
- Blobs in object storage, metadata in a DB
- Derived stores are rebuildable from the source of truth

### Mistakes
- Storing large files as database BLOBs.
- Using a search index as the primary database.

## Communication and messaging building blocks
id: bb-communication
level: Medium
time: 12
tags: rest, grpc, graphql, websocket, sse, message queue, event streaming, kafka, pub sub, webhooks, sync vs async
related: service-communication, rest-vs-grpc, kafka-fundamentals, kafka-vs-rabbitmq, hld-message-queues, event-driven-architecture

### Quick
Services talk either **synchronously** (caller waits: **REST** for public APIs, **gRPC** for fast internal calls, **GraphQL** for flexible client queries) or **asynchronously** (caller doesn't wait: **message queues** like RabbitMQ/SQS for tasks, **event streams** like Kafka for replayable facts, **pub/sub** for fan-out, **webhooks** for notifying external systems). Real-time pushes to clients use **WebSockets** (two-way) or **SSE** (server to client). Use sync when you need the answer now; use async to decouple, buffer and fan out.

### Explanation
![A sync call for the immediate answer, then an event published to a partitioned topic that two consumer groups read independently](illus:bb-messaging)

**Sync is simple but couples availability.** If Order calls Payment calls Fraud, all three must be up and fast. Latencies add up and one slow service stalls the chain. Keep sync chains short and protected with timeouts and circuit breakers.

**Async decouples in time.** Order publishes `OrderPlaced`; Payment, Email and Analytics each consume at their own pace. If Email is down, events wait in the topic. The price: eventual consistency, at-least-once delivery (so consumers must be idempotent) and harder debugging.

**Queue vs stream.**
- *Queue* (RabbitMQ, SQS): a message is a task; one consumer takes it, acknowledges, and it's gone. Great for work distribution.
- *Event stream* (Kafka, Kinesis): an append-only log; consumers track offsets, many consumer groups read the same events, and you can replay history. Ordering is per partition.

### Components
| Block | Style | Use when | Examples |
|---|---|---|---|
| REST over HTTP | Sync request/response | Public APIs, CRUD, broad client support | Spring MVC / WebFlux |
| gRPC | Sync RPC, HTTP/2, Protobuf | Low-latency internal calls, streaming | grpc-java |
| GraphQL | Sync, client-shaped queries | Many client screens needing different data | Spring for GraphQL |
| WebSocket / SSE | Push to client | Chat, live scores, notifications | Spring WebSocket, SSE emitters |
| Message queue | Async task, one consumer per message | Background jobs, work distribution | RabbitMQ, SQS |
| Event stream | Async log, many consumer groups, replay | Event-driven architecture, CDC, analytics | Kafka, Kinesis, Pulsar |
| Pub/sub | Async fan-out to subscribers | Broadcast notifications | SNS, Redis pub/sub, Google Pub/Sub |
| Webhook | Async HTTP callback to a third party | Telling partners something happened | Signed POST with retries |

### How to say it in the interview
"Checkout calls Payment synchronously because the user needs the result. Everything after that is async: Order publishes OrderPlaced to Kafka, keyed by order_id so each order's events stay ordered, and Inventory, Email and Analytics consume it in their own consumer groups. Consumers are idempotent because delivery is at-least-once."

### Key points
- Sync for "need the answer now", async to decouple
- Queue = task; stream = replayable log
- At-least-once → idempotent consumers
- Ordering only within a partition/key

### Mistakes
- Long synchronous call chains across many services.
- Assuming Kafka gives global ordering or exactly-once end to end for free.

## Reliability and resilience building blocks
id: bb-reliability
level: Medium
time: 12
tags: reliability, resilience, replication, failover, health checks, timeouts, retries, circuit breaker, bulkhead, fallback, idempotency, dead letter queue, backups
related: availability-reliability, timeouts, retry-backoff, circuit-breaker, bulkhead, idempotency, disaster-recovery, resilience4j

### Quick
Assume everything fails. **Redundancy** (replicas across availability zones, multiple instances) removes single points of failure; **health checks + automatic failover** route around dead parts. Between services, a chain of guards limits damage: **timeouts** (never wait forever), **retries with exponential backoff and jitter** (only for idempotent calls), **circuit breakers** (stop calling a failing dependency), **bulkheads** (isolate resources per dependency) and **fallbacks** (degraded answer). **Idempotency** makes retries safe, **dead-letter queues** park poison messages, and **backups + DR** cover the worst case.

### Explanation
![Each guard limits what a slow or failing dependency can do; the circuit breaker moves between closed, open and half-open](illus:bb-resilience)

**Why slowness is worse than failure.** A dead service fails fast. A *slow* one holds threads and connections until callers run out and fail too: a cascading failure. Timeouts and circuit breakers exist to turn slowness back into fast failure.

**The guards in order (as Resilience4j applies them):**
- **Timeout:** set from the dependency's p99 latency plus headroom, and keep the whole call chain inside the user-facing deadline.
- **Retry:** 2–3 attempts, exponential backoff with jitter, only on transient errors (timeouts, 503) and only for idempotent operations.
- **Circuit breaker:** when the failure rate over a window passes a threshold (say 50%), stop calling for a cool-down, then let a few probe calls through (half-open).
- **Bulkhead:** a separate thread pool or semaphore per dependency, so a slow recommendation service can't consume the threads checkout needs.
- **Fallback:** cached data, a default, or a clear "try later". Never a fallback that silently loses money.

**Redundancy and failover.** Run at least two instances in different AZs; managed databases fail over to a standby replica. Load balancers remove instances that fail health checks.

**Data safety.** Idempotency keys for writes that can be retried; dead-letter queues after N failed processing attempts; point-in-time backups that you actually test restoring.

### Components
| Block | Protects against | Example |
|---|---|---|
| Replication across AZs | Machine or data-centre loss | RDS Multi-AZ, Kafka replication factor 3 |
| Health checks + failover | Routing to dead instances | LB health checks, Kubernetes readiness probes |
| Timeout | Threads stuck on slow calls | `connectTimeout`, `readTimeout`, TimeLimiter |
| Retry + backoff + jitter | Transient errors | Resilience4j Retry, AWS SDK retries |
| Circuit breaker | Cascading failure | Resilience4j CircuitBreaker |
| Bulkhead | One dependency starving others | Separate thread pools / semaphores |
| Rate limiting / load shedding | Overload | Token bucket, 429 + Retry-After |
| Idempotency | Duplicate effects on retry | Idempotency-Key header, unique constraint |
| Dead-letter queue | Poison messages blocking a queue | Kafka DLT, SQS DLQ |
| Backups + DR | Data corruption, region loss | PITR backups, cross-region replica |

### How to say it in the interview
"Every outbound call has a timeout set from the dependency's p99, retries with jittered backoff only for idempotent calls, and a circuit breaker so a failing fraud service fails fast instead of eating our threads. Payment writes carry idempotency keys, so retries never double-charge."

### Key points
- Redundancy + failover remove single points of failure
- Timeout → retry → circuit breaker → bulkhead → fallback
- Retries only with idempotency
- Test backups and failover

### Mistakes
- Retrying at every layer: 3 retries × 3 layers = 27 calls during an outage (retry storm).
- Retrying non-idempotent operations such as "charge card" without a key.

## Coordination building blocks: consensus, leader election, locks and IDs
id: bb-coordination
level: Hard
time: 12
tags: consensus, raft, etcd, zookeeper, leader election, distributed lock, fencing token, snowflake id, unique id, service discovery
related: distributed-locks, service-discovery, consistency-models, hld-distributed-job-scheduler, hld-url-shortener

### Quick
When many machines must agree, use proven coordination blocks instead of inventing your own. **Consensus** systems (etcd, ZooKeeper, Consul, all based on Raft or the similar ZAB protocol) keep a small, strongly consistent store that survives minority failures. On top of them you get **leader election** (only one scheduler runs a job), **distributed locks** with leases and **fencing tokens**, **configuration** and **service discovery**. For **unique IDs** without a central counter, use Snowflake-style IDs (timestamp + machine + sequence), UUIDv7, or pre-allocated ranges.

### Explanation
![A Raft cluster with one leader replicating to followers, a lease-based lock, leader election and a Snowflake-style ID layout](illus:bb-coordination)

**Consensus in one paragraph.** A Raft cluster of 3 or 5 nodes elects a leader; every write goes to the leader, which replicates it to the followers and commits once a **majority** acknowledges. With 5 nodes it tolerates 2 failures. That majority rule is what keeps it consistent during network partitions (it's CP in CAP terms). Kubernetes stores all its state in etcd for exactly this reason.

**Leader election.** Instances race to create a lease key; the winner is leader until its lease expires. Use it for singleton work: a cron scheduler, a partition assigner. Spring Integration and Kubernetes' Lease objects provide this.

**Distributed locks.** A lock in Redis (`SET key owner NX PX 30000`) is fine for efficiency (avoid duplicate work). For correctness (never two writers), a paused process can outlive its lease, so pair the lock with a **fencing token**: an increasing number that the storage layer checks, rejecting writes with an older token. Often a database row lock or optimistic version column is simpler and safer.

**Unique IDs.** Auto-increment doesn't work across shards. A Snowflake-style 64-bit ID packs a 41-bit millisecond timestamp, a 10-bit machine ID and a 12-bit per-millisecond sequence: roughly sortable by time, generated locally, about 4,096 IDs per millisecond per machine. UUIDv7 gives a time-ordered 128-bit alternative.

### Components
| Block | Use for | Examples |
|---|---|---|
| Consensus store | Small, critical, strongly consistent state | etcd, ZooKeeper, Consul |
| Leader election | One active instance of singleton work | K8s Lease, ZooKeeper recipes, Spring Integration leader |
| Distributed lock | Mutual exclusion across instances | Redis lock (with fencing), DB row lock, ZooKeeper |
| ID generator | Unique, sortable IDs without a bottleneck | Snowflake-style, UUIDv7, DB range allocation |
| Service registry | Find healthy instances | Kubernetes DNS + Endpoints, Consul, Eureka |
| Distributed config | Shared settings with change watches | etcd, Consul KV, Spring Cloud Config |

### How to say it in the interview
"Only one scheduler instance should trigger jobs, so instances do leader election through a Kubernetes Lease; if the leader dies, another takes over when the lease expires. Job IDs are Snowflake-style so every instance can generate them without a central counter."

### Key points
- Consensus = majority agreement (Raft)
- Locks need leases and fencing for correctness
- Snowflake IDs: time + machine + sequence
- Don't build consensus yourself

### Mistakes
- Using a single Redis instance lock to protect money movement with no fencing.
- Running a consensus cluster with an even number of nodes (4 tolerates no more failures than 3).

## Observability building blocks
id: bb-observability
level: Medium
time: 12
tags: observability, metrics, logs, traces, opentelemetry, prometheus, grafana, loki, tempo, alerting, slo, sli, golden signals
related: hld-observability, distributed-tracing, observability-micrometer-otel, logging-best-practices, llm-observability

### Quick
Observability lets you answer "what is broken and why" from the outside. The three pillars: **metrics** (cheap numeric time series for dashboards and alerts: Prometheus, Micrometer), **logs** (detailed events, structured JSON: Loki, ELK), and **traces** (one request's path across services: OpenTelemetry, Tempo, Jaeger). An **OpenTelemetry collector** gathers and routes them; **Grafana** dashboards visualise; **alerting** on **SLOs** pages a human. A shared **trace ID** links all three.

### Explanation
![Services emit telemetry through an OpenTelemetry collector into metrics, logs and traces backends, feeding dashboards and alerts](illus:bb-observability)

**What to measure.** Start with the **golden signals** for every service: latency (p50/p95/p99), traffic (requests per second), errors (rate of 5xx and failed operations) and saturation (CPU, memory, thread pools, connection pools, queue depth). Add business metrics such as orders per minute or payment success rate; they often detect incidents first.

**SLIs, SLOs and error budgets.** An SLI is a measurement ("percentage of checkout requests under 300 ms and successful"); an SLO is the target ("99.9% over 30 days"). The remaining 0.1% is the error budget. Alert on *how fast the budget is burning*, not on every CPU spike: that cuts noise and catches what users feel.

**Debugging flow.** Alert fires on a metric → dashboard shows which service and endpoint → an exemplar or trace shows which downstream call is slow → logs filtered by that trace ID show the exact error.

### Components
| Block | Answers | Examples |
|---|---|---|
| Metrics | Is something wrong? How much? | Micrometer → Prometheus, CloudWatch |
| Structured logs | What exactly happened? | Logback JSON → Loki / Elasticsearch |
| Distributed traces | Where in the call chain? | OpenTelemetry → Tempo / Jaeger / X-Ray |
| Collector / agent | Gather, enrich, sample, route telemetry | OpenTelemetry Collector, Fluent Bit |
| Dashboards | What does normal look like? | Grafana |
| Alerting | Wake someone up when users are hurt | Alertmanager, PagerDuty |
| Profiling | Which code burns CPU or memory? | JFR, async-profiler, Pyroscope |
| Audit log | Who did what, when? | Append-only store, immutable bucket |

### How to say it in the interview
"Each service exports RED metrics through Micrometer to Prometheus, structured JSON logs with trace IDs to Loki, and OpenTelemetry traces to Tempo. We alert on SLO burn rate for checkout success and latency, and from an alert we can jump from the dashboard to a trace to the logs for that request."

### Key points
- Metrics, logs, traces linked by trace ID
- Golden signals + business metrics
- Alert on SLO burn, not raw CPU
- OpenTelemetry as the vendor-neutral standard

### Mistakes
- High-cardinality metric labels (user ID, order ID) that blow up Prometheus.
- Logging without correlation IDs, so one request can't be followed across services.

## Security building blocks
id: bb-security
level: Medium
time: 12
tags: security, defence in depth, oauth2, oidc, jwt, iam, mtls, secrets manager, kms, encryption at rest, encryption in transit, waf, vpc, least privilege
related: api-security, authn-vs-authz, jwt, oauth2-oidc, cloud-iam, aws-secrets-manager, guardrails-prompt-injection

### Quick
Security is layered (**defence in depth**) so one failure isn't a breach. **Edge:** WAF, DDoS protection, TLS everywhere. **Network:** private subnets, security groups, **mTLS** between services. **Identity:** **OAuth2/OIDC** for users, short-lived **JWTs**, **IAM roles** for services with least privilege. **Application:** input validation, authorisation checks on every request (including object ownership), rate limits. **Data:** encryption at rest with **KMS**-managed keys, secrets in a **secrets manager** or **Vault**, masking or tokenising PII, audit logs.

### Explanation
![Defence in depth: each ring must be beaten separately before anyone reaches sensitive data](illus:bb-security)

**Authentication vs authorisation.** Authentication proves *who* you are (login via an identity provider using OIDC; the API receives a signed JWT). Authorisation decides *what* you may do (roles, scopes, and object-level checks like "this order belongs to this user"). Broken object-level authorisation is the most common API vulnerability, so check ownership in the service, not just at the gateway.

**Service-to-service identity.** Inside the cluster, don't trust the network. Give each workload an identity (Kubernetes service account mapped to a cloud IAM role, or SPIFFE IDs via a service mesh) and use mTLS so both sides prove who they are.

**Secrets.** Never put passwords or keys in code, images or plain ConfigMaps. Store them in AWS Secrets Manager, GCP Secret Manager or Vault; inject at runtime; rotate automatically.

**Data protection.** TLS 1.2+ in transit; encryption at rest with keys in KMS (envelope encryption); tokenise card numbers so most systems never see them; limit who can read production data and log every access.

### Components
| Layer | Building blocks | Examples |
|---|---|---|
| Edge | WAF, DDoS protection, TLS termination, bot control | AWS WAF + Shield, Cloudflare |
| Network | VPC, private subnets, security groups, network policies, mTLS | AWS VPC, K8s NetworkPolicy, Istio |
| Identity (users) | OAuth2 / OIDC identity provider, JWT access tokens, MFA | Keycloak, Okta, Cognito, Spring Security |
| Identity (services) | IAM roles, workload identity, service accounts | IRSA on EKS, GKE Workload Identity |
| Application | Validation, authorisation, rate limiting, CSRF/CORS rules | Spring Security, Bean Validation |
| Secrets | Secrets manager, Vault, rotation | AWS Secrets Manager, HashiCorp Vault |
| Data | Encryption at rest, KMS, tokenisation, masking | AWS KMS, column encryption |
| Detection | Audit logs, intrusion detection, dependency scanning | CloudTrail, GuardDuty, Dependabot, Trivy |

### How to say it in the interview
"Users sign in through our OIDC provider and call APIs with short-lived JWTs that the gateway validates; services still check that the user owns the resource. Services talk over mTLS, get cloud access through IAM roles with least privilege, and read secrets from Secrets Manager. Card data is tokenised and everything at rest is encrypted with KMS keys."

### Key points
- Defence in depth: edge, network, identity, app, data
- AuthN vs AuthZ; check object ownership
- No secrets in code; rotate them
- Least privilege for humans and services

### Mistakes
- Trusting the internal network ("it's behind the firewall") instead of authenticating service calls.
- Long-lived tokens or API keys with broad permissions.

## Cross-cutting concerns: what they are and where to implement them
id: bb-cross-cutting
level: Medium
time: 12
tags: cross-cutting concerns, aop, sidecar, service mesh, api gateway, logging, configuration, feature flags, correlation id, spring aop, filters
related: api-gateway, spring-proxies-aop, spring-filters-interceptors, bb-cloud-patterns, bb-observability

### Quick
Cross-cutting concerns are needs that **every service has but no single business feature owns**: authentication and authorisation, logging and correlation IDs, metrics and tracing, configuration, secrets, feature flags, rate limiting, resilience (timeouts, retries), validation, error handling, caching, auditing and API versioning. Implement each once, in one of three places: an **in-process library** (Spring filters, AOP, Resilience4j, Micrometer), a **sidecar / service mesh** (Envoy, Istio, Linkerd), or the **edge gateway**. Duplicating them in every service's business code is the mistake to avoid.

### Explanation
![Three places to put a cross-cutting concern: a library inside the service, a sidecar proxy next to it, or a gateway in front of all services](illus:bb-crosscutting)

**In-process library.** In Spring, `OncePerRequestFilter` adds a correlation ID to the MDC, `@ControllerAdvice` turns exceptions into a standard error body, Spring Security handles auth, Resilience4j adds circuit breakers, Micrometer exports metrics. Wrap these in an internal *starter* (a shared Spring Boot auto-configuration) so every team gets the same behaviour by adding one dependency. Fast and simple, but tied to one language and every change needs a redeploy.

**Sidecar / service mesh.** A proxy container runs next to each pod and handles mTLS, retries, timeouts, traffic splitting and telemetry for all traffic in and out, configured centrally. Language-neutral, but it adds a network hop, memory per pod and a complex control plane to operate.

**Edge gateway.** Concerns about *external* traffic (authentication, quotas, CORS, request size limits, API versioning) belong at the gateway, once. It only sees north-south traffic, so internal calls still need their own identity and resilience.

### Concern → best home
| Concern | Usually implemented in | Notes |
|---|---|---|
| Authentication of external users | Gateway (+ service re-checks the token) | Validate JWT at the edge; services still authorise |
| Authorisation (object level) | Service code / Spring Security | Only the service knows who owns the order |
| Correlation ID, structured logging | Library (filter + MDC) | Propagate `traceparent` header |
| Metrics & tracing | Library (Micrometer, OTel agent) or mesh | Mesh gives network-level metrics for free |
| mTLS between services | Service mesh | Certificates rotated automatically |
| Timeouts, retries, circuit breakers | Library (Resilience4j) or mesh | Avoid configuring retries in both |
| Rate limiting / quotas | Gateway | Shared counters in Redis |
| Configuration & secrets | Platform (ConfigMaps, Secrets Manager, Spring Cloud Config) | Externalise, don't hard-code |
| Feature flags | Library + flag service | LaunchDarkly, Unleash, Togglz |
| Error format | Library (`@ControllerAdvice`, RFC 9457 problem details) | Same error shape everywhere |
| Auditing | Library (AOP / entity listeners) + append-only store | Who changed what, when |

### How to say it in the interview
"Cross-cutting concerns live in three places: the gateway handles external auth and quotas; a shared Spring Boot starter gives every service correlation IDs, structured logs, Micrometer metrics, Resilience4j defaults and a standard error format; and the mesh handles mTLS. Business code stays free of plumbing."

### Key points
- Every service needs them; no feature owns them
- Library vs sidecar vs gateway
- Package shared behaviour as an internal starter
- Don't double-configure retries

### Mistakes
- Copy-pasting logging and auth code into every service, so they drift apart.
- Configuring retries in both the mesh and the application, multiplying traffic during failures.

## Kubernetes cluster building blocks for microservices
id: bb-kubernetes
level: Medium
time: 14
tags: kubernetes, control plane, api server, etcd, scheduler, controller manager, kubelet, kube-proxy, pod, deployment, statefulset, service, ingress, hpa, configmap, secret, namespace, rbac, network policy, helm, operator
related: k8s-core-objects, k8s-services-ingress, k8s-probes, k8s-hpa, k8s-configmaps-secrets, k8s-helm, k8s-troubleshooting

### Quick
A Kubernetes cluster has a **control plane** (the **API server** front door, **etcd** for all cluster state, the **scheduler** that places pods on nodes, and **controllers** that keep actual state equal to desired state) and **worker nodes** (each running **kubelet**, **kube-proxy** and a container **runtime**). You describe apps with objects: **Pod**, **Deployment** (stateless), **StatefulSet** (stable identity + storage), **DaemonSet** (one per node), **Job/CronJob**; expose them with **Service** and **Ingress / Gateway API**; configure with **ConfigMap / Secret**; store with **PersistentVolumeClaims**; scale with **HPA** and the cluster autoscaler; isolate with **namespaces, RBAC, NetworkPolicies** and **resource requests/limits**.

### Explanation
![Control plane components manage worker nodes; each node runs kubelet, kube-proxy, a container runtime and pods](illus:bb-k8s)

**How a deploy flows.** `kubectl apply` (or your CI/CD) sends a Deployment to the API server, which stores it in etcd. The Deployment controller creates a ReplicaSet, which creates Pod objects. The scheduler picks a node for each pod based on resource requests, affinity and taints. The kubelet on that node pulls the image, starts the containers and runs the probes. Once readiness passes, the pod's IP is added to the Service's endpoints and traffic flows.

**Running a Spring Boot microservice on Kubernetes, block by block:**
- **Deployment** with 3+ replicas spread across zones (topology spread constraints) and a rolling update strategy.
- **Resource requests and limits** sized from real usage; JVM heap set relative to the container limit (`-XX:MaxRAMPercentage=75`).
- **Probes** wired to Actuator: `/actuator/health/liveness`, `/actuator/health/readiness`, plus a startup probe for slow boots.
- **Service** (ClusterIP) for internal calls; **Ingress** or Gateway API for HTTP routing from outside.
- **ConfigMap** for settings, **Secret** (ideally synced from a secrets manager) for credentials.
- **HPA** on CPU or custom metrics; **PodDisruptionBudget** so node drains don't take all replicas down.
- **ServiceAccount + RBAC** with minimum permissions; **NetworkPolicy** to allow only expected callers.
- **Helm** chart or Kustomize to template it per environment; GitOps (Argo CD) to apply it.

### Components
| Block | Role | When you use it |
|---|---|---|
| API server | Single entry point; validates and stores objects | Every interaction with the cluster |
| etcd | Raft-based key-value store of all cluster state | Back it up; never let apps use it |
| Scheduler | Assigns pods to nodes | Influenced by requests, affinity, taints/tolerations |
| Controller manager | Reconciliation loops (Deployments, nodes, jobs…) | Keeps desired state = actual state |
| kubelet | Node agent: starts containers, runs probes | On every node |
| kube-proxy | Programs Service routing (iptables/IPVS) | On every node (or replaced by eBPF CNI) |
| Pod | One or more containers sharing network and storage | Smallest deployable unit |
| Deployment / ReplicaSet | Stateless replicas, rolling updates, rollback | APIs and workers |
| StatefulSet | Stable names and per-pod volumes | Databases, Kafka, ZooKeeper |
| DaemonSet | One pod per node | Log shippers, node exporters |
| Job / CronJob | Run to completion / on a schedule | Batch jobs, reports |
| Service | Stable virtual IP + DNS over changing pods | Service-to-service calls |
| Ingress / Gateway API | HTTP routing, TLS from outside | Public endpoints |
| ConfigMap / Secret | Configuration and credentials | Externalised config |
| PV / PVC / StorageClass | Persistent storage | Stateful workloads |
| HPA / VPA / Cluster Autoscaler | Scale pods / right-size / add nodes | Variable load |
| Namespace, RBAC, NetworkPolicy, ResourceQuota | Isolation and guard rails | Multi-team clusters |
| Operators (CRDs) | Automate complex apps | Running Kafka (Strimzi), Postgres |

### How to say it in the interview
"Each service is a Deployment with at least three replicas spread across zones, readiness and liveness probes on Actuator, requests and limits set, and an HPA on CPU. It's exposed internally through a ClusterIP Service and externally through the Ingress. Config comes from ConfigMaps, secrets are synced from Secrets Manager, and NetworkPolicies only allow the gateway and known callers in."

### Key points
- Control plane: API server, etcd, scheduler, controllers
- Node: kubelet, kube-proxy, runtime
- Deployment vs StatefulSet vs DaemonSet vs Job
- Probes, requests/limits, HPA, PDB for reliability

### Mistakes
- No resource requests: the scheduler packs pods blindly and nodes get overloaded.
- Liveness probes that check downstream dependencies, so one slow database restarts every pod.

## Cloud-native development and cloud best practices
id: bb-cloud-native
level: Medium
time: 14
tags: cloud native, twelve factor, well architected framework, multi az, managed services, infrastructure as code, immutable infrastructure, autoscaling, cost optimisation, landing zone, tagging
related: cloud-regions-azs, cloud-service-models, cloud-iam, terraform-iac, cicd-pipelines, deployment-strategies, disaster-recovery

### Quick
Cloud-native means building apps that **exploit the cloud's elasticity and managed services**: containerised, stateless, configured from the environment, deployed by automated pipelines, observable and designed to fail gracefully. Best practices follow the **Well-Architected** pillars (AWS lists six: operational excellence, security, reliability, performance efficiency, cost optimisation, sustainability): spread across **multiple AZs**, prefer **managed services**, define everything as **infrastructure as code**, use **immutable deployments**, **autoscale**, apply **least-privilege IAM**, **tag** and budget for cost, and **test recovery**.

### Explanation
![A typical regional deployment: a load balancer spanning three availability zones, app instances in each, a primary database with a synchronous standby, and regional object storage](illus:bb-cloud)

**The twelve-factor app** is the classic checklist for cloud-ready services. Spring Boot covers most of it out of the box (config from env/profiles, embedded server with port binding, logs to stdout, graceful shutdown).

![The twelve factors](illus:bb-12factor)

**Best practices by pillar:**
- **Reliability:** at least two AZs for every tier; managed databases with Multi-AZ standby; health checks and auto-healing; backups with tested restores; know your RPO and RTO.
- **Security:** one account per environment (landing zone), IAM roles not access keys, least privilege, private subnets for apps and databases, encryption with KMS, CloudTrail audit logs on.
- **Operational excellence:** IaC (Terraform, CloudFormation, CDK); CI/CD with automated tests and canary or blue-green deploys; runbooks; observability from day one.
- **Performance efficiency:** right instance types (Graviton/ARM is often cheaper per request); caches and CDNs; serverless or managed services where load is spiky.
- **Cost optimisation:** tag every resource with owner and environment; budgets and alerts; autoscale down at night; savings plans or reserved capacity for steady load and spot instances for interruptible work; delete idle resources.
- **Sustainability:** high utilisation, efficient regions and instance types, avoid over-provisioning.

### Components
| Practice | Building block | Examples |
|---|---|---|
| Multi-AZ by default | LB across AZs, Multi-AZ databases | ALB, RDS Multi-AZ, Aurora |
| Managed over self-run | Managed DB, queue, cache, Kubernetes | RDS, SQS, ElastiCache, EKS |
| Infrastructure as code | Declarative templates in Git | Terraform, CloudFormation, CDK, Pulumi |
| Immutable deploys | New image per release, no SSH changes | Container images, AMIs, blue-green |
| Elasticity | Autoscaling groups, HPA, serverless | ASG, Karpenter, Lambda, Fargate |
| Identity | Roles, SSO, least privilege | IAM roles, IAM Identity Center |
| Network isolation | VPC, private subnets, endpoints | VPC endpoints, NAT gateway |
| Cost control | Tags, budgets, rightsizing | Cost Explorer, AWS Budgets |
| Recovery | Backups, cross-region replication, DR drills | AWS Backup, S3 replication |

### How to say it in the interview
"Everything runs in three AZs behind an ALB, on EKS with managed node groups. We use RDS Multi-AZ and ElastiCache rather than running our own. All infrastructure is Terraform in Git, deploys are immutable container images rolled out as canaries, services use IAM roles with least privilege, and every resource is tagged so we can see cost per team."

### Key points
- Stateless, containerised, config from environment
- Multi-AZ, managed services, IaC, immutable deploys
- Six Well-Architected pillars
- Tag, budget and autoscale for cost

### Mistakes
- "Lift and shift" a single VM into the cloud and calling it cloud-native.
- Making manual console changes that drift from the IaC.

### Follow-ups
- Multi-AZ vs multi-region? Multi-AZ protects against a data-centre failure with synchronous replication and is the default; multi-region protects against a regional outage and serves global users, at much higher cost and with asynchronous replication.

## Cloud design patterns every backend engineer should know
id: bb-cloud-patterns
level: Hard
time: 15
tags: cloud design patterns, sidecar, ambassador, strangler fig, anti corruption layer, bff, gateway routing, gateway aggregation, cqrs, event sourcing, saga, outbox, competing consumers, queue based load leveling, cache aside, valet key, claim check, health endpoint monitoring, throttling
related: bb-cross-cutting, saga-pattern, outbox-pattern, cqrs, event-sourcing, caching-strategies, circuit-breaker, microservices-vs-monolith

### Quick
Cloud design patterns are named, reusable answers to recurring distributed-system problems. Know them in groups. **Structure & migration:** sidecar, ambassador, strangler fig, anti-corruption layer, backends-for-frontends (BFF), gateway routing/aggregation/offloading. **Data:** CQRS, event sourcing, materialized view, sharding, cache-aside. **Messaging:** competing consumers, queue-based load leveling, priority queue, claim check, publisher-subscriber. **Consistency:** saga, transactional outbox, compensating transaction. **Resilience:** retry, circuit breaker, bulkhead, throttling, health endpoint monitoring, leader election. **Security:** valet key (pre-signed URLs), gatekeeper, federated identity.

### Explanation
![Sixteen patterns worth knowing by name](illus:bb-patterns)

Naming a pattern in an interview is useful only if you can say **the problem it solves and its cost**. The strangler fig is a good example: it is how most real monoliths become microservices.

![Strangler fig: a facade routes one feature at a time from the monolith to new services, until nothing is left](illus:bb-strangler)

A few that come up constantly in HLD rounds:
- **Valet key:** instead of streaming a 2 GB upload through your API, return a pre-signed S3 URL; the client uploads directly. Your servers never touch the bytes.
- **Claim check:** a message is too big for Kafka or SQS? Put the payload in object storage and send only a reference.
- **Queue-based load leveling + competing consumers:** a flash sale sends 50K orders a second; the API enqueues them and a pool of workers drains the queue at the rate the database can take.
- **BFF:** the mobile app and the web app need different shapes of data; give each a thin backend that aggregates for it instead of one bloated general API.
- **Anti-corruption layer:** when talking to a legacy or third-party system with a messy model, translate at the boundary so its model doesn't leak into yours.

### Patterns
| Pattern | Problem | Solution | Cost |
|---|---|---|---|
| Sidecar | Add capabilities without changing the app | Helper container beside each instance (proxy, log shipper) | Extra resources per pod |
| Ambassador | Client-side networking logic in every app | Out-of-process proxy handles retries, TLS, routing | Extra hop |
| Strangler fig | Big-bang rewrites fail | Route features one by one to new services behind a facade | Two systems run for a while |
| Anti-corruption layer | Legacy model leaking into new code | Translation layer at the boundary | More mapping code |
| Backends for frontends | One API can't suit every client | A backend per client type | More services to own |
| Gateway routing / aggregation / offloading | Clients calling many services, repeated concerns | Gateway routes, combines responses, handles TLS/auth | Gateway can bottleneck |
| CQRS | Reads and writes need different models | Separate write model and read models | Eventual consistency |
| Event sourcing | Need full history / audit | Store events; rebuild state from them | Complex queries, schema evolution |
| Materialized view | Expensive queries across data | Precomputed, query-shaped tables | Staleness, storage |
| Cache-aside | Repeated expensive reads | Read cache, on miss load and populate | Invalidation |
| Competing consumers | One consumer too slow | Many consumers on one queue | Ordering only per key |
| Queue-based load leveling | Bursts overwhelm a service | Queue absorbs bursts, workers drain steadily | Added latency |
| Priority queue | Urgent work stuck behind bulk work | Separate queues or priorities | Starvation risk |
| Claim check | Payload too big for the broker | Store payload, send a reference | Extra storage read |
| Saga | Transaction across services | Local transactions + compensations | Complex failure handling |
| Transactional outbox | DB write and event publish must both happen | Write event to an outbox table in the same transaction | Relay to operate |
| Valet key | Large uploads/downloads through your API | Short-lived pre-signed URLs | Token scope and expiry to manage |
| Health endpoint monitoring | Know if an instance can serve | Liveness/readiness endpoints checked externally | Must not check too much |
| Throttling | Protect from overload / noisy tenants | Rate limits and quotas per client | Rejected requests |

### How to say it in the interview
"Uploads use the valet key pattern: the API hands out a pre-signed S3 URL, so file bytes never pass through our servers. Order processing uses queue-based load leveling with competing consumers to survive the flash-sale spike, and the order service publishes events through a transactional outbox so the database and Kafka never disagree."

### Key points
- Know each pattern's problem, solution and cost
- Strangler fig for migrations
- Valet key and claim check for big payloads
- Saga + outbox for cross-service consistency

### Mistakes
- Using event sourcing for simple CRUD data with no need for history.
- Naming patterns without explaining why this system needs them.
