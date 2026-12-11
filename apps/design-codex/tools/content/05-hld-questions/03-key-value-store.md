---
id: key-value-store
title: Design a Distributed Key-Value Store (Dynamo / Cassandra)
level: Hard
companies: Amazon, Google, Microsoft, Meta, LinkedIn, Apple, Atlassian
summary: Partitioning, replication, quorums, versioning, failure handling and the storage engine of a Dynamo-style store.
---
This question checks whether you can assemble the distributed-systems concepts into one coherent system. Think Amazon Dynamo / Cassandra / Riak.

## 1. Requirements

**Functional:** `put(key, value)`, `get(key)`, `delete(key)`; values up to ~1 MB; optional TTL.

**Non-functional**
- Petabyte scale, millions of ops/s, horizontally scalable by adding nodes.
- Highly available for writes ("always writable", e.g. shopping cart) — AP leaning, **tunable consistency**.
- Low latency: p99 < 10 ms in-region.
- Durable: no acknowledged write lost on single-node failure.

## 2. Architecture overview

```mermaid
flowchart TB
  C[Client] --> CO[Any node acts as coordinator]
  CO -->|hash key on ring| N1[Node A]
  CO --> N2[Node B]
  CO --> N3[Node C]
  subgraph NI[Node internals]
    direction TB
    API[Request handler] --> CL[(Commit log)]
    API --> MT[Memtable]
    MT --> SS[(SSTables + Bloom filters)]
    G[Gossip + failure detector]
  end
```

Every node is identical (no master): it can coordinate requests, stores a part of the ring, gossips membership.

## 3. Partitioning — consistent hashing

- Hash keys (e.g. Murmur3) onto a ring; each node owns many **virtual nodes**.
- Adding/removing a node moves only neighbouring ranges. See [[consistent-hashing]].

## 4. Replication

- Each key is stored on **N** nodes: the owner and the next N−1 **distinct physical** nodes clockwise (the *preference list*), placed in different racks/AZs.
- Typical N = 3.

## 5. Consistency — quorums

- Write succeeds after **W** replicas ack; read waits for **R** replicas.
- **W + R > N** → read and write quorums overlap → reads see the latest acknowledged write (absent concurrent writes/failures edge cases).
- Tunable per request: `W=1,R=1` (fastest, eventual), `W=2,R=2` with N=3 (balanced), `W=3,R=1` (fast reads, slow writes).

```mermaid
sequenceDiagram
  participant C as Client
  participant Co as Coordinator
  participant A as Replica A
  participant B as Replica B
  participant D as Replica C
  C->>Co: put(k, v) W=2
  par
    Co->>A: write
    Co->>B: write
    Co->>D: write
  end
  A-->>Co: ack
  B-->>Co: ack
  Co-->>C: OK (2 acks)
  D-->>Co: ack (late)
```

## 6. Versioning and conflicts

With concurrent writes or partitions, replicas can diverge.
- **Vector clocks** per value detect whether versions are ordered or concurrent; concurrent siblings are returned to the client to merge (Dynamo cart: union). Riak does this.
- **Last-write-wins** with timestamps (Cassandra) — simpler, may drop concurrent updates; fine for many use cases.
- Mention **CRDTs** for counters/sets as automatic merges.

## 7. Handling failures

| Failure | Mechanism |
|---|---|
| Temporary node down | **Sloppy quorum + hinted handoff:** write to the next healthy node with a hint; replay when the owner returns |
| Replicas diverge | **Read repair:** coordinator notices stale replicas during reads and updates them |
| Long-term divergence | **Anti-entropy with Merkle trees:** replicas compare hash trees of key ranges and sync only differing ranges |
| Node membership | **Gossip** protocol spreads membership and heartbeats; phi-accrual failure detection |
| Permanent node loss | Re-replicate its ranges from surviving replicas; vnodes spread the work |
| Datacenter loss | Replicate across DCs (`NetworkTopologyStrategy`), `LOCAL_QUORUM` reads/writes |

## 8. Storage engine (per node) — LSM tree

1. Write → append to **commit log** (durability) → insert into **memtable** (sorted, in memory).
2. Memtable full → flush as an immutable **SSTable** to disk.
3. Read → memtable, then SSTables newest-first; **Bloom filters** skip SSTables that can't contain the key; a sparse index locates the block.
4. **Compaction** merges SSTables, drops overwritten values and expired **tombstones** (deletes are markers, removed after `gc_grace` so deleted data doesn't resurrect via repair).

Compaction strategies: size-tiered (write-heavy), leveled (read-heavy), time-window (time-series with TTL).

## 9. Read and write paths summarised

- **Write:** client → coordinator → hash → N replicas → wait for W acks → respond. Each replica: commit log + memtable.
- **Read:** coordinator → R replicas (one full read, others digests) → newest version wins (or siblings) → read repair if mismatch → respond.

## 10. Other design points

- **Client/driver token-awareness:** route straight to a replica to save a hop.
- **TTL** per key (stored with the value; expired on read/compaction).
- **Large values:** chunk or store in a blob store with a pointer.
- **Secondary indexes:** not in a pure KV; if needed, maintain separate index tables.
- **Monitoring:** p99 latency per operation, pending hints, compaction backlog, tombstone counts, repair status.

## 11. Trade-offs to state

- AP with tunable consistency vs a CP store like etcd/Spanner (which uses Raft per range — strongly consistent, less available under partition, more latency).
- LSM: excellent writes, compaction overhead and read amplification.
- LWW simplicity vs vector clock correctness.

> [!INTERVIEW] Structure your answer as the Dynamo paper does: **partitioning (consistent hashing) → replication (preference list) → consistency (quorum N/W/R) → versioning (vector clocks/LWW) → failure handling (hinted handoff, read repair, Merkle trees, gossip) → storage engine (LSM).**
