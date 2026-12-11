---
id: sharding-partitioning
title: Sharding and Partitioning
summary: Horizontal partitioning schemes, choosing a shard key, hot partitions, cross-shard queries and rebalancing.
---
When data or write load outgrows one machine, you **partition** (shard) it: each shard holds a subset of the data and serves its own reads/writes. Combined with replication (each shard has replicas), this is how every large database scales.

## Vertical vs horizontal partitioning

- **Vertical partitioning:** split *columns or tables* — move the `user_photos` table or rarely used wide columns to another store. Also "split by feature" (users DB, orders DB).
- **Horizontal partitioning (sharding):** split *rows* — users 1–1M on shard A, 1M–2M on shard B.

## Partitioning schemes

| Scheme | How | Pros | Cons |
|---|---|---|---|
| **Range** | Key ranges per shard (`A–F`, timestamps by month) | Efficient range scans | Hot spots (all new writes hit the latest range) |
| **Hash** | `hash(key) mod N` | Even distribution | Range scans scatter; `mod N` remaps almost everything when N changes |
| **Consistent hashing** | Keys and nodes on a hash ring; key → next node clockwise | Adding a node moves only ~1/N of keys | Needs virtual nodes for balance — see [[consistent-hashing]] |
| **Directory / lookup** | A mapping service says which shard holds a key | Flexible moves, per-tenant placement | Lookup service is critical path + SPOF risk |
| **Geo** | By region/country | Data residency, locality | Uneven region sizes |

Many systems combine them: Cassandra hashes the **partition key** and sorts rows inside the partition by the **clustering key** — hash for distribution, range for scans within a partition.

## Choosing a shard key

A good shard key:
1. **Has high cardinality** and spreads writes evenly.
2. **Keeps the hottest query on a single shard** (e.g. all messages of a chat in one partition, keyed by `chat_id`).
3. **Does not change** over the row's life.

| System | Good shard key | Why |
|---|---|---|
| Chat messages | `conversation_id` (+ time bucket for huge groups) | A chat is read together |
| E-commerce orders | `user_id` | "My orders" is one shard; seller views use a separate index/table |
| Multi-tenant SaaS | `tenant_id` | Isolation, per-tenant moves; big tenants get dedicated shards |
| URL shortener | short code (hash) | Uniform point lookups |
| Time-series | `(metric_id, time_bucket)` | Avoids one hot "now" partition |

> [!WARN] Sharding by timestamp alone, or by a low-cardinality field (country, status), creates hot shards. Sharding by a random id makes the common "all items of user X" query a scatter-gather across every shard.

## Hot partitions (the celebrity problem)

One key receives disproportionate traffic (a celebrity's posts, a flash-sale product).

- **Key salting / splitting:** write to `key#0..key#9` and aggregate on read.
- **Caching** the hot key in front (in-process + Redis).
- **Dedicated shard** for known heavy tenants.
- **Adaptive splitting** (DynamoDB adaptive capacity, Bigtable tablet splits).

## Cross-shard operations

- **Queries across shards:** scatter-gather to all shards and merge (expensive; limit + parallelise), or maintain a **secondary index / denormalised view** partitioned by the other key (e.g. `orders_by_seller`), populated asynchronously via events/CDC.
- **Transactions across shards:** avoid by design; otherwise 2PC (distributed SQL does this) or a saga. See [[distributed-transactions]].
- **Joins:** denormalise or do application-side joins.
- **Global uniqueness** (usernames, emails): a dedicated lookup table sharded by that value, or a unique-constraint service.

## Rebalancing

When adding shards, data must move without downtime:

1. **Fixed number of logical partitions** (e.g. 4,096) mapped to physical nodes; moving a whole partition is cheap — used by Elasticsearch, Couchbase, Redis Cluster (16,384 slots), Kafka.
2. **Consistent hashing** — new node takes over neighbouring ranges.
3. **Dynamic splitting** — split a partition when it grows past a size (HBase, Bigtable, MongoDB chunks).

Migration recipe for app-level sharding: double-write to old and new locations → backfill → verify → switch reads → stop old writes.

## Request routing

How does a request find the right shard?
- **Client-aware:** the client library knows the partition map (Cassandra drivers, Redis Cluster clients).
- **Routing tier:** a proxy (Vitess VTGate, mongos, Envoy) routes by key.
- **Any node forwards:** contact any node; it forwards to the owner (Cassandra coordinator, Dynamo).
- Partition metadata is kept in a coordination service (ZooKeeper/etcd) or spread by gossip.

```mermaid
flowchart TB
  App[Service] --> Router[Shard router / driver]
  Router -->|hash user_id| S1[(Shard 1: primary + replicas)]
  Router --> S2[(Shard 2: primary + replicas)]
  Router --> S3[(Shard 3: primary + replicas)]
  Meta[(Shard map in etcd/ZooKeeper)] -.-> Router
```
