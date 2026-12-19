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

### Answer
| Type | Strength | Watch out for |
|---|---|---|
| Key-value | latency, scale | no ad-hoc queries |
| Document | flexible schema, aggregates | cross-document joins/transactions are limited |
| Wide-column | huge writes, time series, linear scale | model per query, no joins, tombstones |
| Graph | multi-hop relationships | horizontal scaling is hard |

- NoSQL modelling is **query-first**: design tables/collections from access patterns, denormalise, duplicate.
- Many "NoSQL" databases now offer transactions (MongoDB multi-document, DynamoDB `TransactWriteItems`) with limits.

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

### Answer
- 16 MB document limit; unbounded arrays are an anti-pattern.
- Indexes: single, compound (ESR rule: Equality, Sort, Range), multikey (arrays), text, TTL.
- `w: majority` + `readConcern: majority` for durable, non-rollback reads.
- Aggregation pipeline (`$match`, `$group`, `$lookup`) for analytics-style queries; `$lookup` is a join, use sparingly.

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

### Answer
- Single-table design: several entity types share one table with generic keys (`PK = USER#42`, `SK = ORDER#2026-12-19#991`) to serve many access patterns with Query.
- Conditional writes (`attribute_not_exists`, version checks) give optimistic concurrency and idempotency.
- Streams feed Lambdas/CDC; TTL expires items; transactions up to 100 items.
- Strongly consistent reads available on the base table only.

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

### Answer
- Monotonic keys (timestamps, auto-increment) concentrate writes on the latest range in range-partitioned systems.
- Composite keys bound partition size (`(tenantId, month)`).
- Measure skew: per-partition throughput metrics, top keys sampling.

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

### Answer
- Replication lag causes read-your-writes violations: route a user's reads to the leader briefly after a write, or use session/causal consistency features.
- Quorums don't give linearisability under all failure modes (sloppy quorums, hinted handoff).
- Pick per operation: payments need strong consistency; likes and view counts tolerate eventual.

### Key points
- Leader-follower vs leaderless
- Quorum math
- Lag symptoms and mitigations
- Conflict resolution approaches

### Mistakes
- Assuming reading from a replica returns the latest write.

### Follow-ups
- Explain last-write-wins data loss with clock skew.
