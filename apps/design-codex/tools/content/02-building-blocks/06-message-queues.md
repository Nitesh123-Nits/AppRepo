---
id: message-queues
title: Message Queues, Pub/Sub and Kafka
summary: Queues vs logs, delivery guarantees, ordering, consumer groups, DLQs, backpressure — and Kafka internals.
---
Asynchronous messaging decouples producers from consumers in **time** (consumer can be down), **rate** (absorb spikes), and **knowledge** (producer doesn't know who consumes). It is the backbone of event-driven systems.

## Two models

| | Message queue (point-to-point) | Log / pub-sub stream |
|---|---|---|
| Examples | RabbitMQ, SQS, ActiveMQ | Kafka, Pulsar, Kinesis, Redis Streams |
| Consumption | Each message delivered to **one** consumer, then removed | Messages retained; **each consumer group** reads all messages at its own offset |
| Replay | No (once acked, gone) | Yes — rewind offsets, reprocess history |
| Ordering | Per queue, weakened with competing consumers | Per partition |
| Routing | Rich (exchanges, topics, headers in RabbitMQ) | By topic + partition key |
| Best for | Task/work queues, RPC-style jobs, per-message ack/retry | Event streaming, fan-out to many systems, event sourcing, CDC, analytics |

## Kafka internals you should be able to draw

```mermaid
flowchart TB
  P1[Producer] -->|key = orderId| T
  P2[Producer] --> T
  subgraph T[Topic: orders, 3 partitions, RF=3]
    direction TB
    Pa[Partition 0: leader on broker 1]
    Pb[Partition 1: leader on broker 2]
    Pc[Partition 2: leader on broker 3]
  end
  T --> G1[Consumer group: billing]
  T --> G2[Consumer group: analytics]
```

- **Topic** → split into **partitions**; each partition is an append-only, ordered log with offsets.
- **Partition key** → `hash(key) % partitions`; same key → same partition → **ordered**.
- **Replication:** each partition has a leader and followers; the **ISR** (in-sync replicas) set. With `acks=all` and `min.insync.replicas=2`, a write is acknowledged only once 2 replicas have it.
- **Consumer group:** partitions are divided among consumers in a group; max parallelism = number of partitions. Different groups read independently.
- **Offsets** are committed per group per partition (stored in `__consumer_offsets`).
- **Retention** by time or size; **log compaction** keeps only the latest value per key (great for changelogs/state).
- Metadata/controller: **KRaft** (Raft-based) replaced ZooKeeper in modern Kafka.

## Delivery semantics

| Guarantee | How it happens | Consequence |
|---|---|---|
| At-most-once | Commit offset before processing | Crash → message lost |
| At-least-once | Process, then commit offset | Crash → message reprocessed → **consumers must be idempotent** |
| Exactly-once | Idempotent producer + transactions (read-process-write within Kafka), or at-least-once + idempotent sink | Only "exactly-once effect"; external side effects still need idempotency |

**Practical rule:** use at-least-once and make every consumer idempotent — dedupe table keyed by event id, upserts, or conditional writes. See [[idempotency]].

```java
@KafkaListener(topics = "payments", groupId = "ledger")
@Transactional
public void onPayment(PaymentEvent e, Acknowledgment ack) {
    // Dedupe: unique constraint on processed_events(event_id)
    if (processedRepo.insertIfAbsent(e.eventId())) {
        ledger.post(e.accountId(), e.amount());
    }
    ack.acknowledge();   // commit offset only after the DB transaction succeeds
}
```

## Ordering

- Kafka guarantees order **within a partition** only. Choose the key so that events that must be ordered share it (`orderId`, `accountId`).
- With retries, set `enable.idempotence=true` (default in recent clients) to avoid reordering/duplicates from the producer.
- Global ordering requires one partition → no parallelism. Avoid.

## Failure handling

- **Retries with backoff** for transient errors; **retry topics** (`orders.retry.1m`, `orders.retry.10m`) so a slow retry doesn't block the partition.
- **Dead-letter queue (DLQ)** for poison messages after N attempts, with alerting and a replay tool.
- **Consumer lag** is the key health metric: alert when lag grows.
- **Backpressure:** queues absorb bursts, but unbounded lag means you need more consumers/partitions or to shed load.

## RabbitMQ in one paragraph

Producers publish to an **exchange** (direct, topic, fanout, headers) which routes to **queues** by binding keys; consumers ack each message; unacked messages are redelivered; per-message TTL and DLX (dead-letter exchange) are built in. Great for task distribution, priority queues and complex routing; less suited for replay and very high-throughput streaming.

## When to use a queue in a design

- Work that's slow or can be deferred: sending email/SMS/push, video transcoding, thumbnail generation, report generation.
- Fan-out of one event to many consumers (order placed → inventory, billing, notification, analytics).
- Smoothing spikes (flash sale orders, ticket bookings).
- Integration between services without tight coupling, plus the **transactional outbox** to publish reliably — see [[data-management-microservices]].

> [!INTERVIEW] Whenever a queue appears in your design, answer four questions unprompted: **what's the partition key (ordering), what happens on consumer failure (retry/DLQ), how are duplicates handled (idempotency), and how do you watch it (lag).**
