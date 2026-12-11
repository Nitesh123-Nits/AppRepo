---
id: sql-vs-nosql
title: Databases — SQL vs NoSQL, Indexes and Storage Engines
summary: Choosing a data store from access patterns; ACID vs BASE; B-tree vs LSM; indexes; the main NoSQL families.
---
Picking a database is picking a set of trade-offs. Start from the **access patterns** and **consistency needs**, then choose the store.

## Relational (SQL) databases

PostgreSQL, MySQL, Oracle, SQL Server. Data in tables with a fixed schema, relations via foreign keys, queried with SQL.

**Strengths:** ACID transactions across rows/tables, joins, constraints (unique, FK, check), mature tooling, flexible ad-hoc queries, strong consistency on the primary.
**Limits:** vertical scaling first; horizontal write scaling needs sharding (Vitess, Citus) or a distributed SQL database (Spanner, CockroachDB, YugabyteDB, TiDB).

### ACID

| Property | Meaning |
|---|---|
| Atomicity | All statements in a transaction commit or none do |
| Consistency | Constraints hold before and after each transaction |
| Isolation | Concurrent transactions don't see each other's partial work (to the chosen level) |
| Durability | Once committed, survives crashes (WAL + fsync) |

### Isolation levels and anomalies

| Level | Dirty read | Non-repeatable read | Phantom | Notes |
|---|---|---|---|---|
| Read uncommitted | ✔ possible | ✔ | ✔ | Rarely used |
| Read committed | ✘ | ✔ | ✔ | PostgreSQL / Oracle default |
| Repeatable read | ✘ | ✘ | ✔ (MySQL InnoDB prevents most via gap locks) | MySQL default |
| Serializable | ✘ | ✘ | ✘ | Safest; slower, may abort transactions |

Also know **lost updates** (two read-modify-write cycles overwrite each other — fix with `SELECT … FOR UPDATE`, atomic `UPDATE … SET x = x + 1`, or optimistic version columns) and **write skew** (two transactions read the same rows and write different ones, breaking an invariant — fix with serializable isolation or explicit locks).

## NoSQL families

| Family | Examples | Data model | Best for | Watch out |
|---|---|---|---|---|
| Key-value | Redis, DynamoDB, Riak | key → opaque value | Sessions, carts, caching, counters | No queries by value |
| Document | MongoDB, Couchbase, Firestore | JSON-like documents | Per-entity aggregates, flexible schema (catalogues, profiles) | Cross-document transactions limited/slower |
| Wide-column | Cassandra, ScyllaDB, HBase, Bigtable | Partition key → sorted rows of columns | Huge write volumes, time-series, messages, feeds | Model per query; no joins; tunable consistency |
| Graph | Neo4j, JanusGraph, Neptune | Nodes + edges | Social graphs, fraud rings, recommendations | Harder to shard |
| Time-series | InfluxDB, TimescaleDB, Prometheus | (series, timestamp) → value | Metrics, IoT | Retention/downsampling |
| Search | Elasticsearch, OpenSearch, Solr | Inverted index | Full-text, faceted search, logs | Not a primary store |

### BASE
NoSQL systems often trade ACID for **B**asically **A**vailable, **S**oft state, **E**ventual consistency — they stay up during partitions and converge later. Many now offer stronger options (DynamoDB transactions, MongoDB multi-document transactions, Cassandra LWT).

## Indexes

An index is an auxiliary structure that lets the DB find rows without scanning the table — at the cost of extra writes and storage.

- **B+-tree index** (default in SQL): sorted; supports equality, range, `ORDER BY`, prefix matching. O(log n) lookups.
- **Hash index:** equality only, O(1).
- **Composite index** `(a, b, c)`: usable for filters on `a`, `a,b`, `a,b,c` — the **leftmost prefix rule**.
- **Covering index:** includes all columns the query needs, so no table lookup.
- **Secondary indexes in sharded/NoSQL stores** are either *local* (per partition — queries scatter-gather) or *global* (partitioned by the indexed value — writes become distributed).

```sql
-- Query: latest 20 orders for a user
SELECT id, total, created_at FROM orders
WHERE user_id = ? ORDER BY created_at DESC LIMIT 20;
-- Index that makes it a single range scan, no sort:
CREATE INDEX idx_orders_user_created ON orders (user_id, created_at DESC) INCLUDE (total);
```

## Storage engines: B-tree vs LSM-tree

| | B-tree (InnoDB, PostgreSQL) | LSM-tree (Cassandra, RocksDB, LevelDB, HBase) |
|---|---|---|
| Write path | Update pages in place (+ WAL) | Append to WAL + in-memory memtable; flush to immutable sorted SSTables |
| Write cost | Random I/O, page splits | Sequential I/O → very high write throughput |
| Read cost | One tree traversal | May check memtable + several SSTables (Bloom filters help) |
| Background work | Vacuum / page maintenance | Compaction (merges SSTables) |
| Amplification | Higher write amplification on random writes | Write amplification from compaction; space amplification |
| Best for | Read-heavy, transactional, range scans | Write-heavy, time-series, append-mostly |

```mermaid
flowchart TB
  W[Write] --> WAL[(Commit log / WAL)]
  W --> M[Memtable in memory]
  M -- full --> S0[SSTable L0]
  S0 -- compaction --> S1[SSTable L1]
  S1 -- compaction --> S2[SSTable L2]
  R[Read] --> M
  R --> BF{Bloom filter per SSTable}
  BF --> S0
  BF --> S1
  BF --> S2
```

## How to choose — a quick decision path

1. Need multi-entity transactions, joins, or complex ad-hoc queries? → **SQL** (shard later by tenant/user).
2. Access is always "get/put by key" at massive scale? → **Key-value** (DynamoDB, Redis).
3. Huge append-heavy writes queried by a partition key + time? → **Wide-column** (Cassandra).
4. Aggregates read as a whole with flexible fields? → **Document** (MongoDB).
5. Text search or filters across many fields? → **Search index** fed from the primary store.
6. Relationship traversal is the core query? → **Graph**.

> [!INTERVIEW] It is fine — and often best — to use **polyglot persistence**: PostgreSQL for orders and payments, Cassandra for activity feeds, Redis for sessions and counters, Elasticsearch for search, S3 for media. Name the source of truth for each piece of data and how the others are kept in sync (usually CDC or events).
