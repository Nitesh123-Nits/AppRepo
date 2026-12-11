---
id: distributed-message-queue
title: Design a Distributed Message Queue (Kafka)
level: Hard
companies: LinkedIn, Confluent, Amazon, Microsoft, Uber, Google, Walmart
summary: A durable, partitioned, replicated log with producers, consumer groups, retention and delivery guarantees.
---
## 1. Requirements

**Functional**
- Producers publish messages to topics; consumers subscribe and read messages.
- Multiple independent consumer groups per topic; each group processes every message once (per its semantics).
- Ordering per key; messages retained for a configurable time (replayable).

**Non-functional**
- High throughput (GB/s per cluster), low latency (ms).
- Durable (survive broker failures without losing acknowledged messages).
- Horizontally scalable; at-least-once by default, optionally exactly-once within the system.

## 2. Core design: partitioned append-only log

```mermaid
flowchart TB
  P[Producers] -->|hash key → partition| B1[Broker 1: P0 leader, P1 follower]
  P --> B2[Broker 2: P1 leader, P2 follower]
  P --> B3[Broker 3: P2 leader, P0 follower]
  B1 --> CG1[Consumer group A]
  B2 --> CG1
  B3 --> CG1
  B1 --> CG2[Consumer group B]
  CTRL[Controller quorum: metadata via Raft] -.-> B1
  CTRL -.-> B2
  CTRL -.-> B3
```

- A **topic** has N **partitions**; each partition is an ordered, append-only log stored as **segment files** on disk with an offset index.
- **Why a log?** Sequential disk writes and reads are fast; the OS page cache serves recent data; **zero-copy** (`sendfile`) ships bytes from page cache to socket; batching + compression amortise overhead.
- Consumers track their own **offsets** → the broker doesn't track per-message acks → cheap fan-out to many groups and replay.

## 3. Write path and replication

1. Producer batches messages per partition, compresses, sends to the partition **leader**.
2. Leader appends to its log; followers fetch and append.
3. **ISR** (in-sync replicas) = followers caught up within a lag threshold.
4. `acks=all` + `min.insync.replicas=2` (with RF=3): acknowledge only when the message is on ≥ 2 replicas → no loss on a single broker failure.
5. **High watermark:** consumers can read only up to the offset replicated to all ISR members.

Leader failure → controller elects a new leader from the ISR (unclean election from out-of-sync replicas is disabled for durability).

## 4. Consumer groups

- Partitions are assigned to consumers in a group (one partition → one consumer at a time) → ordered processing per partition, parallelism = partition count.
- **Rebalancing** when consumers join/leave (cooperative incremental rebalancing reduces stop-the-world pauses).
- Offsets committed to an internal compacted topic.

```mermaid
flowchart TB
  subgraph T[Topic orders: 4 partitions]
    p0[P0]
    p1[P1]
    p2[P2]
    p3[P3]
  end
  p0 --> c1[Consumer 1]
  p1 --> c1
  p2 --> c2[Consumer 2]
  p3 --> c3[Consumer 3]
```

## 5. Delivery semantics

- **At-most-once:** commit offset before processing.
- **At-least-once:** process then commit (default; consumers idempotent).
- **Exactly-once (within the system):** idempotent producer (producer id + per-partition sequence numbers → broker dedupes retries) + **transactions** that atomically write output partitions and commit consumer offsets.

## 6. Storage and retention

- Segments rolled by size/time; old segments deleted by retention (e.g. 7 days) or **compacted** (keep latest value per key).
- **Tiered storage:** old segments offloaded to object storage, enabling long retention cheaply.
- Index files map offsets → file positions; time index maps timestamps → offsets (seek by time).

## 7. Metadata and coordination

Cluster metadata (topics, partitions, leaders, ISR, configs) managed by a **controller quorum using Raft** (KRaft); brokers cache metadata; clients fetch metadata to find partition leaders and talk to them directly.

## 8. Scaling and operations

- Add partitions for parallelism (note: changes key → partition mapping for new messages); add brokers and **reassign partitions**.
- Monitor: under-replicated partitions, ISR shrinks, consumer lag, request latency, disk usage.
- Quotas per client to prevent noisy neighbours.

## 9. Design choices to justify

| Choice | Why |
|---|---|
| Pull-based consumers | Consumers control rate (backpressure), batch efficiently |
| Per-partition ordering only | Global ordering kills parallelism |
| Offsets in consumers | Cheap fan-out and replay vs per-message acks in RabbitMQ |
| Replication by followers fetching | Simple, leader-driven, ISR-based durability |

> [!INTERVIEW] Explain **why a partitioned append-only log is fast (sequential I/O, page cache, zero-copy, batching)**, then **ISR + acks for durability**, **consumer groups + offsets for scaling and replay**, and **idempotent producer + transactions for EOS**.
