title: NoSQL Databases
blurb: Document, key-value and wide-column stores, partition keys, consistency and replication: when and how to use them.
group: NoSQL

## Document vs key-value vs wide-column databases
id: nosql-types
level: Medium
time: 8
tags: nosql, document, key-value, wide-column, graph, mongodb, cassandra, dynamodb
related: sql-vs-nosql, nosql-partition-keys

### Quick
**Key-value** (Redis, DynamoDB at its core): get/put by key, fastest and simplest. **Document** (MongoDB, Couchbase): JSON-like documents with secondary indexes and rich queries within a collection; good when data is read as aggregates. **Wide-column** (Cassandra, ScyllaDB, HBase, Bigtable): rows partitioned by key with sorted clustering columns, built for massive write throughput and queries known up front. **Graph** (Neo4j): relationship traversals.

### Explanation
"NoSQL" covers several data models, each optimised for particular access patterns:

![Four NoSQL families, four shapes of data](illus:nosql-shapes)

| Type | Model | Examples | Strengths | Typical uses |
|---|---|---|---|---|
| **Key-value** | key → opaque value | Redis, DynamoDB (also document-ish), Memcached | Extremely fast get/put by key, simple scaling | Caching, sessions, feature flags, carts, rate limits |
| **Document** | key → JSON/BSON document with nested fields, queryable | MongoDB, Couchbase, Firestore | Flexible schema, rich queries and secondary indexes on fields, aggregate-oriented storage | Product catalogues with varying attributes, user profiles, content |
| **Wide-column** | partition key → sorted rows of columns | Cassandra, ScyllaDB, HBase, Bigtable | Massive write throughput, linear horizontal scaling, time-ordered data within a partition | Messaging history, IoT/time series, activity logs, audit events |
| **Graph** | nodes and edges with properties | Neo4j, Neptune | Traversals over relationships (friends of friends, fraud rings) | Social graphs, recommendations, fraud detection |
| **Search** | inverted index | Elasticsearch/OpenSearch | Full-text search, relevance, faceting | Product search, log search |
| **Time-series** | timestamped measurements | InfluxDB, TimescaleDB, Prometheus | Compression, downsampling, time-window queries | Metrics, sensor data |

**Common traits**: horizontal scaling by partitioning, flexible schemas, tunable consistency, and **query-first data modelling**: you design tables/documents around the queries you'll run (often denormalized), because joins are limited or absent.

**Choosing**: start from access patterns and consistency needs. Many systems use several (polyglot persistence): PostgreSQL for orders, Redis for caching, Elasticsearch for search, Cassandra for event history.

### Answer
| Type | Strength | Watch out for |
|---|---|---|
| Key-value | latency, scale | no ad-hoc queries |
| Document | flexible schema, aggregates | cross-document joins/transactions are limited |
| Wide-column | huge writes, time series, linear scale | model per query, no joins, tombstones |
| Graph | multi-hop relationships | horizontal scaling is hard |

- NoSQL modelling is **query-first**: design tables/collections from access patterns, denormalise, duplicate.
- Many "NoSQL" databases now offer transactions (MongoDB multi-document, DynamoDB `TransactWriteItems`) with limits.

### How to say it in the interview
"Key-value stores like Redis give the fastest lookups by key; document stores like MongoDB hold flexible JSON documents with secondary indexes; wide-column stores like Cassandra partition data for huge write volumes and time-ordered reads within a partition; graph databases handle relationship traversals; and there are search and time-series stores. They all favour horizontal scaling and query-first modelling, so I choose by access pattern and consistency needs, often combining several."

### Key points
- Four families and their sweet spots
- Query-first modelling
- Transaction support has limits

### Mistakes
- Choosing NoSQL for "scale" when the data is relational and the volume fits PostgreSQL.

### Follow-ups
- How would you store user sessions, an order history and a social graph? (Redis, document/relational, graph or adjacency lists.)

## MongoDB essentials
id: mongodb
level: Medium
time: 7
tags: mongodb, documents, embedding, referencing, sharding, replica set
related: nosql-types, nosql-replication-consistency

### Quick
MongoDB stores BSON documents in collections. Model by **embedding** data read together (order with its lines) and **referencing** data that's shared, large or unbounded (comments on a viral post). Replica sets give failover (one primary, secondaries); sharding distributes collections by a shard key. Write concern and read concern/preference tune durability and consistency.

### Explanation
**MongoDB** stores data as **documents** (BSON, a binary JSON) in **collections**. Documents in a collection can have different fields, nested objects and arrays.

**Data modelling: embed or reference?**
- **Embed** data that's read together and owned by the parent: an order with its line items and shipping address in one document. One read fetches everything; single-document updates are atomic.
- **Reference** (store ids) when the related data is large, unbounded (a user's million events), shared across many parents, or changes independently.
- Keep documents under the 16 MB limit and avoid arrays that grow without bound.

**Querying and indexes**: rich queries on any field, nested fields and arrays; **secondary indexes** (single, compound with the same leftmost-prefix rules as SQL, multikey for arrays, text, geospatial, TTL indexes for automatic expiry). The **aggregation pipeline** (`$match`, `$group`, `$lookup`, `$sort`) handles analytics and joins (`$lookup`) when needed.

**Transactions and consistency**: single-document writes are atomic; **multi-document ACID transactions** exist (4.0+) but cost performance, so design so most operations touch one document. **Write concern** (`w: majority`) and **read concern/preference** tune durability and consistency.

**Scaling**
- **Replica sets**: one primary (writes) and secondaries (replicas) with automatic failover.
- **Sharding**: distribute a collection across shards by a **shard key**; choose it for even distribution and query targeting (avoid monotonically increasing keys like timestamps with range sharding, which create a hot shard).

**When it fits**: evolving schemas, hierarchical/document-shaped data, catalogues with varying attributes, content management. Less ideal for highly relational data with many joins and cross-entity transactions.

### Answer
- 16 MB document limit; unbounded arrays are an anti-pattern.
- Indexes: single, compound (ESR rule: Equality, Sort, Range), multikey (arrays), text, TTL.
- `w: majority` + `readConcern: majority` for durable, non-rollback reads.
- Aggregation pipeline (`$match`, `$group`, `$lookup`) for analytics-style queries; `$lookup` is a join, use sparingly.

### How to say it in the interview
"MongoDB stores flexible BSON documents. I model by access pattern: embed data read together and owned by the parent so single-document writes stay atomic, and reference data that's large, unbounded or shared. It supports secondary and compound indexes, an aggregation pipeline, and multi-document transactions, though I design to avoid needing them. Replica sets give failover, sharding scales out, and the shard key must spread writes evenly and match the main queries."

### Key points
- Embed vs reference
- Replica sets and shard keys
- ESR compound index rule
- Write/read concern

### Mistakes
- Shard key on a monotonically increasing field (all inserts hit one shard).

### Follow-ups
- Pick a shard key for a multi-tenant SaaS (tenantId + hashed component).

## Cassandra essentials
id: cassandra
level: Hard
time: 8
tags: cassandra, wide column, partition key, clustering key, tunable consistency, tombstones
related: nosql-partition-keys, nosql-replication-consistency

### Quick
Cassandra is a masterless, wide-column store: data is partitioned by the **partition key** (consistent hashing over the ring) and sorted within a partition by **clustering columns**. Writes go to a commit log and memtable (very fast), flushed to SSTables and compacted. Consistency is tunable per query (`ONE`, `QUORUM`, `LOCAL_QUORUM`, `ALL`); `QUORUM` reads + `QUORUM` writes give read-your-writes when `R + W > RF`.

### Explanation
**Cassandra** is a distributed **wide-column** database built for massive write throughput, linear scalability and always-on availability across data centres. There's no master: every node is equal (peer-to-peer ring with consistent hashing).

**Data model: query-first**
- A table's **primary key** = **partition key** + **clustering columns**.
- The **partition key** decides which nodes store the row (hashing). All rows with the same partition key live together.
- **Clustering columns** sort rows inside the partition on disk, enabling efficient range reads (`WHERE conversation_id = ? AND sent_at > ?`).
- You design **one table per query pattern** and duplicate data across tables; there are no joins, and filtering on non-key columns is discouraged (`ALLOW FILTERING` scans).
- Example: chat messages: `PRIMARY KEY ((conversation_id), sent_at)` with `CLUSTERING ORDER BY (sent_at DESC)`, so "latest 50 messages of a conversation" is one partition slice.

**Writes are fast**: appended to a commit log and an in-memory memtable, flushed to immutable **SSTables**; compaction merges them later. Updates and deletes are new writes (deletes create **tombstones**, which hurt reads if you accumulate many).

**Tunable consistency**: replication factor (e.g. RF=3 per data centre) and a consistency level per query: `ONE`, `QUORUM`, `LOCAL_QUORUM`, `ALL`. With `QUORUM` writes and reads (W + R > RF), reads see the latest write. Lower levels give lower latency and higher availability.

**Pitfalls**
- **Hot or huge partitions** (a partition key with millions of rows, or one key receiving most traffic): add a time bucket to the partition key (`(sensor_id, day)`).
- Lots of deletes/TTLs → tombstone build-up.
- Secondary indexes and materialized views have limitations; prefer purpose-built tables.
- Lightweight transactions (`IF NOT EXISTS`, Paxos) exist but are slow; use sparingly.

### Answer
```sql
-- One table per query: "latest messages of a conversation"
CREATE TABLE messages_by_conversation (
  conversation_id uuid,
  bucket          int,            -- e.g. month, keeps partitions bounded
  sent_at         timeuuid,
  sender_id       uuid,
  body            text,
  PRIMARY KEY ((conversation_id, bucket), sent_at)
) WITH CLUSTERING ORDER BY (sent_at DESC);
```
- Keep partitions bounded (tens of MB); bucket by time.
- Deletes write **tombstones**: delete-heavy/queue-like workloads degrade reads.
- No joins, limited secondary indexes; denormalise into one table per access pattern.

### How to say it in the interview
"Cassandra is a masterless wide-column store with consistent hashing, tuned for huge write volumes and multi-datacenter availability. I model query-first: the partition key places and groups data, clustering columns sort it within the partition, and I create one table per query, duplicating data. Consistency is tunable per query, with quorum reads and writes giving read-your-writes. The main pitfalls are hot or unbounded partitions, which I fix with time bucketing, and tombstones from heavy deletes."

### Key points
- Partition key vs clustering columns
- LSM write path
- Tunable consistency and R + W > RF
- Bounded partitions, tombstones

### Mistakes
- Using Cassandra as a queue.

### Follow-ups
- Model "messages for a chat" and "chats for a user" (two tables).

## DynamoDB essentials
id: dynamodb
level: Medium
time: 8
tags: dynamodb, partition key, sort key, gsi, single table design, capacity
related: nosql-partition-keys, aws-core-services

### Quick
DynamoDB is AWS's managed key-value/document store. Items are located by a **partition key** (plus optional **sort key** for ordered items within the partition); `Query` reads one partition (ordered, range conditions on the sort key), `Scan` reads everything (avoid). **GSIs** provide alternative access patterns (eventually consistent). Capacity is on-demand or provisioned; hot partitions throttle.

### Explanation
**DynamoDB** is AWS's fully managed key-value/document database: no servers to manage, automatic partitioning and replication across availability zones, single-digit-millisecond latency at virtually any scale.

**Keys and access**
- **Partition key** (hash key) alone, or **partition key + sort key** (composite). Items with the same partition key form an *item collection* sorted by the sort key.
- Efficient operations: `GetItem` by full key, `Query` by partition key with sort-key conditions (`begins_with`, `between`), batch operations. `Scan` reads the whole table: avoid in production paths.
- **Secondary indexes**: GSIs (different partition/sort key, eventually consistent, own capacity) and LSIs (same partition key, different sort key, created with the table).

**Single-table design**: advanced DynamoDB modelling stores several entity types in one table with generic keys (`PK = CUSTOMER#42`, `SK = ORDER#2025-03-01#987`) so related items can be fetched in one `Query`. Powerful but requires knowing access patterns up front.

**Capacity and cost**: **on-demand** (pay per request, good for unpredictable traffic) or **provisioned** with auto-scaling. Partitions have throughput limits, so a **hot partition key** gets throttled even if the table has spare capacity; design keys for even distribution (write sharding with suffixes for hot keys).

**Consistency and transactions**: eventually consistent reads by default (half the cost), strongly consistent reads on the base table; **conditional writes** (`ConditionExpression`) for optimistic locking and uniqueness; **transactions** across up to 100 items. **TTL** for automatic expiry; **Streams** for change data capture (trigger Lambdas, replicate, build projections); **Global Tables** for multi-region active-active replication.

**When it fits**: known access patterns, massive scale, serverless architectures, key-based workloads (sessions, carts, user state, idempotency keys). Less suitable for ad-hoc queries and analytics (export to S3/Athena instead).

### Answer
- Single-table design: several entity types share one table with generic keys (`PK = USER#42`, `SK = ORDER#2026-12-19#991`) to serve many access patterns with Query.
- Conditional writes (`attribute_not_exists`, version checks) give optimistic concurrency and idempotency.
- Streams feed Lambdas/CDC; TTL expires items; transactions up to 100 items.
- Strongly consistent reads available on the base table only.

### How to say it in the interview
"DynamoDB is a managed key-value and document store addressed by a partition key and optional sort key; Query reads an item collection by partition with sort-key conditions, and GSIs add alternate access patterns, so I design keys around known queries, sometimes with single-table design. Throughput is per partition, so I avoid hot keys. It offers conditional writes for optimistic locking, transactions, TTL, Streams for CDC and Global Tables, and on-demand or provisioned capacity."

### Key points
- PK/SK and Query vs Scan
- GSIs for alternate patterns
- Conditional writes
- Hot partitions and capacity

### Mistakes
- Designing tables like SQL and then scanning with filters.

### Follow-ups
- Design keys for "orders by customer, newest first" and "orders by status".

## Partition keys and hot partitions
id: nosql-partition-keys
level: Hard
time: 7
tags: partition key, sharding, hot partition, high cardinality, write sharding
related: cassandra, dynamodb, hld-sharding-partitioning

### Quick
The partition key decides which node stores and serves the data. A good key has **high cardinality**, spreads load **evenly**, and matches the main **access pattern** so reads hit one partition. Hot keys (celebrity users, one tenant, "today") overload single partitions: fix with **write sharding** (append a random/calculated suffix and fan out reads), time bucketing, or caching hot reads.

### Explanation
Distributed databases split data into **partitions** by hashing a **partition key**; each partition lives on certain nodes and has finite throughput. The partition key is therefore the most important design decision: it determines **data distribution** and **which queries are efficient**.

**A good partition key**
- Has **high cardinality** (many distinct values: user id, order id, device id).
- Spreads **traffic** evenly (not just data): many keys each receiving modest load.
- Matches the **main query**: most reads specify the partition key, so they hit one partition.
- Keeps partitions **bounded in size** (Cassandra partitions ideally under ~100 MB; DynamoDB item collections have limits with LSIs).

**Hot partitions** happen when one key gets disproportionate traffic or data:
- A celebrity user, a viral product, a single tenant much bigger than others.
- Time-based keys: `partition_key = today's date` sends all of today's writes to one partition.
- Low-cardinality keys: `status` or `country`.

**Fixes**
- **Composite keys / bucketing**: `(sensor_id, day)` or `(conversation_id, month)` to bound partition size and spread time-series writes.
- **Write sharding**: append a random or calculated suffix (`product#42#0..9`) and fan out reads across the suffixes (then merge).
- **Caching** hot reads (Redis/DAX) in front of the database.
- **Separate handling** for big tenants (dedicated tables/clusters).
- Avoid monotonically increasing keys for range-partitioned stores.

**Trade-off**: spreading writes (more suffixes) makes reads more expensive (scatter-gather); bucketing by time requires queries to know which buckets to read.

### Answer
- Monotonic keys (timestamps, auto-increment) concentrate writes on the latest range in range-partitioned systems.
- Composite keys bound partition size (`(tenantId, month)`).
- Measure skew: per-partition throughput metrics, top keys sampling.

### How to say it in the interview
"The partition key decides where data lives and which queries stay on one partition, so I choose a high-cardinality key that matches the main access pattern and spreads both data and traffic. Hot partitions come from celebrities, big tenants, date-based or low-cardinality keys; I fix them with composite or time-bucketed keys, write sharding with suffixes plus scatter-gather reads, caching for hot reads, and isolating very large tenants."

### Key points
- Cardinality, uniformity, access-pattern fit
- Hot key mitigations
- Bounded partition size

### Mistakes
- Partitioning by country or status (few distinct values).

### Follow-ups
- A single tenant generates 40% of traffic: how do you isolate them?

## Consistency and replication in NoSQL systems
id: nosql-replication-consistency
level: Hard
time: 8
tags: replication, consistency, quorum, leader follower, leaderless, read repair
related: replication, consistency-models, cap-theorem

### Quick
Leader-follower replication (MongoDB, Redis, most SQL) sends writes to a leader and copies to followers (sync or async: async can lose recent writes on failover and serves stale reads from followers). Leaderless replication (Cassandra, Dynamo-style) writes to N replicas and uses quorums (`W + R > N`) plus read repair and anti-entropy to converge. Conflicts in multi-leader/leaderless setups are resolved by last-write-wins timestamps, version vectors or CRDTs.

### Explanation
NoSQL databases replicate each partition to several nodes (replication factor N, typically 3) for availability and durability, and let you choose **how many replicas must respond** to each read or write.

**Quorums**: with N replicas, a write waits for **W** acknowledgements and a read queries **R** replicas.
- If **R + W > N**, every read overlaps at least one replica with the latest write: you read your writes (strong-ish consistency). Common: N=3, W=2, R=2 (`QUORUM`).
- Lower values (W=1, R=1) give lower latency and higher availability but reads may be stale.
- `LOCAL_QUORUM` (Cassandra) keeps quorum within one data centre to avoid cross-region latency.

**How replicas converge (anti-entropy)**
- **Hinted handoff**: if a replica is down, another node stores the write temporarily and delivers it later.
- **Read repair**: a read that finds mismatched replicas updates the stale ones.
- **Repair processes** (Merkle-tree comparison) periodically sync replicas.
- **Conflict resolution** for concurrent writes: last-writer-wins by timestamp (simple, can drop data with clock skew), vector clocks/version vectors, or CRDTs that merge automatically.

**Leader-based NoSQL** (MongoDB replica sets, DynamoDB internally): writes go to a leader; secondaries replicate; reads from the primary (or with strong consistency flags) are consistent, reads from secondaries may lag.

**Examples**: DynamoDB eventually consistent reads by default, `ConsistentRead=true` for strong reads on the base table; MongoDB `writeConcern: majority` + `readConcern: majority`; Cassandra consistency level per statement.

### Answer
- Replication lag causes read-your-writes violations: route a user's reads to the leader briefly after a write, or use session/causal consistency features.
- Quorums don't give linearisability under all failure modes (sloppy quorums, hinted handoff).
- Pick per operation: payments need strong consistency; likes and view counts tolerate eventual.

### How to say it in the interview
"Each partition is replicated N times and the client picks how many replicas acknowledge writes and answer reads; if R plus W exceeds N, reads overlap the latest write, like quorum reads and writes with N of 3. Lower levels trade consistency for latency and availability. Replicas converge through hinted handoff, read repair and periodic repair, and conflicts are resolved with last-writer-wins, version vectors or CRDTs. Leader-based stores like MongoDB offer strong reads from the primary with majority concerns."

### Key points
- Leader-follower vs leaderless
- Quorum math
- Lag symptoms and mitigations
- Conflict resolution approaches

### Mistakes
- Assuming reading from a replica returns the latest write.

### Follow-ups
- Explain last-write-wins data loss with clock skew.
