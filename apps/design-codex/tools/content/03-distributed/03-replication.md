---
id: replication
title: Replication — Leader-Follower, Multi-Leader, Leaderless
summary: Why we replicate, the three replication topologies, sync vs async, replication lag, failover and split brain.
---
Replication keeps copies of the same data on multiple nodes for **availability** (survive node loss), **read scaling** (serve reads from replicas), and **latency** (copies near users).

## Single-leader (primary–replica)

All writes go to the leader; it streams changes (WAL / binlog) to followers; reads can go to any.

```mermaid
flowchart TB
  W[Writes] --> L[(Leader)]
  L -- replication log --> F1[(Follower 1)]
  L -- replication log --> F2[(Follower 2)]
  R[Reads] --> F1
  R --> F2
  R --> L
```

| Mode | Durability | Write latency | Notes |
|---|---|---|---|
| Synchronous | Write on ≥2 nodes before ack | Higher; blocked if follower down | |
| Asynchronous | Ack after leader only | Lowest | Leader crash can lose recent acknowledged writes |
| Semi-sync | Ack after ≥1 follower confirms | Moderate | Common practical compromise (MySQL semi-sync, PostgreSQL `synchronous_standby_names` with ANY 1) |

Used by PostgreSQL, MySQL, MongoDB replica sets, Redis, Kafka partitions.

### Failover
1. Detect leader failure (heartbeat timeout).
2. Choose a new leader (most up-to-date replica; consensus via Raft/ZooKeeper/Patroni/Orchestrator).
3. Reconfigure clients and old leader to follow the new one.

**Dangers:** lost writes on async replicas; **split brain** — two nodes both believe they're leader and accept writes. Prevent with consensus-based election, **fencing tokens** / epoch numbers (followers reject writes from older epochs), and STONITH (shut the old leader down).

### Replication lag problems
Reads from a lagging follower break **read-your-writes** and **monotonic reads** — see [[consistency-models]].

## Multi-leader

Several nodes (typically one per region) accept writes and replicate to each other asynchronously.

- ✔ Low write latency in every region; region failure tolerance; offline clients (each device is a "leader": calendars, notes apps).
- ✘ **Write conflicts** — two regions modify the same record. Resolve with LWW, merging, CRDTs, or by routing each record's writes to a "home" region.

## Leaderless (Dynamo-style)

Clients (or a coordinator) send writes to **N** replicas and read from several; correctness comes from quorums.

- **N** replicas, write succeeds after **W** acks, read queries **R** replicas.
- If **W + R > N**, read and write sets overlap → a read sees at least one up-to-date copy (common: N=3, W=2, R=2).
- Repair mechanisms: **read repair** (fix stale replicas seen during a read), **anti-entropy** (Merkle-tree comparison in the background), **hinted handoff** (a neighbour stores writes for a down node and replays them).
- **Sloppy quorum:** accept writes on any N healthy nodes during failures → higher availability, weaker guarantees.

Used by Cassandra, ScyllaDB, Riak, DynamoDB internals (Dynamo paper). See [[key-value-store]].

## Comparison

| | Single-leader | Multi-leader | Leaderless |
|---|---|---|---|
| Write availability | Leader is bottleneck/SPOF until failover | High | High |
| Consistency | Strong on leader | Conflicts possible | Tunable (W, R) |
| Complexity | Lowest | Conflict resolution | Repair, quorums, versioning |
| Typical | OLTP SQL, Kafka | Multi-region active-active | Cassandra, Dynamo |

## Change Data Capture (CDC)

The replication log is also an integration API: tools like **Debezium** read the WAL/binlog and publish row changes to Kafka, feeding caches, search indexes, analytics, and other services without dual writes.
