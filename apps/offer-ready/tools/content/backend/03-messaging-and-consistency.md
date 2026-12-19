title: Messaging and Data Consistency
blurb: Kafka and RabbitMQ in depth, event-driven design, the outbox, sagas, CQRS and event sourcing.
group: Microservices

## Kafka fundamentals: topics, partitions, consumer groups and offsets
id: kafka-fundamentals
level: Medium
time: 12
tags: kafka, partitions, consumer groups, offsets, replication, ordering
related: kafka-delivery-semantics, kafka-vs-rabbitmq, prod-kafka-consumer-lag

### Quick
Kafka is a distributed, replicated **append-only log**. A topic is split into **partitions**; order is guaranteed only within a partition, chosen by the message key's hash. A **consumer group** shares partitions: each partition is consumed by exactly one member, so parallelism ≤ partition count. Consumers track progress with **committed offsets**; data is retained by time/size, so consumers can replay.

### Answer
- **Replication**: each partition has a leader and followers; the **ISR** (in-sync replicas) set determines durability. Producer `acks=all` + topic `min.insync.replicas=2` with replication factor 3 survives one broker loss without losing acknowledged writes.
- **Keys**: same key → same partition → ordered (e.g. key by `orderId`). Hot keys create hot partitions.
- **Rebalancing**: members joining/leaving trigger partition reassignment; cooperative-sticky assignment and static membership reduce disruption.
- **Consumer liveness**: `max.poll.interval.ms` exceeded (slow processing) → the consumer is kicked out → rebalance → duplicates.
- **Retention vs compaction**: delete by age/size, or keep the latest value per key (compacted topics for state/CDC).
- KRaft replaced ZooKeeper for metadata (Kafka 4.0 removes ZooKeeper entirely).

### Key points
- Log, partitions, ordering per partition
- Consumer group parallelism limit
- Offsets and replay
- acks=all + min.insync.replicas durability
- Rebalances and max.poll.interval.ms

### Mistakes
- Expecting global ordering across a topic.
- Adding consumers beyond the partition count to "scale".

### Follow-ups
- How do you increase partitions safely for a keyed topic? (Key→partition mapping changes; ordering per key breaks during the transition.)

## Kafka delivery semantics: at-most-once, at-least-once, exactly-once
id: kafka-delivery-semantics
level: Hard
time: 10
tags: kafka, delivery semantics, idempotent producer, transactions, exactly once, retries, dlq
compile: no
related: idempotency, kafka-fundamentals, prod-message-duplication

### Quick
**At-most-once**: commit offset before processing (may lose). **At-least-once** (default and usual choice): process, then commit (may duplicate after crashes/rebalances). **Exactly-once**: Kafka's idempotent producer + transactions give exactly-once **within Kafka** (read-process-write between topics). For external side effects (DB writes, emails) you get exactly-once *effects* only by making the consumer idempotent.

### Answer
- Idempotent producer (`enable.idempotence=true`, default since 3.0): broker dedupes retries using producer ID + sequence numbers.
- Transactions: `sendOffsetsToTransaction` commits consumed offsets atomically with produced records; consumers read with `isolation.level=read_committed`.
- Consumer error handling (Spring Kafka `DefaultErrorHandler`): bounded retries with backoff, then publish to a **dead-letter topic** with the error and original headers; non-retryable exceptions skip straight to DLT.
- Don't block a partition forever on a poison message; but if ordering per key matters, parking one key's messages may be required.

```java
@KafkaListener(topics = "payments", groupId = "ledger")
void onPayment(PaymentEvent e) {
    if (processed.existsById(e.eventId())) return;       // idempotent consumer
    ledger.post(e);                                        // same DB transaction:
    processed.save(new ProcessedEvent(e.eventId()));       // dedupe record
}
```

### Key points
- Where duplicates and loss come from
- Idempotent producer and transactions scope
- Exactly-once effects need idempotent consumers
- Retry + DLT strategy

### Mistakes
- Claiming "Kafka gives exactly-once" without qualifying the boundary.
- Auto-commit with async processing (offsets committed before work finishes).

### Follow-ups
- How do you replay messages from a DLT safely?

## Kafka vs RabbitMQ
id: kafka-vs-rabbitmq
level: Medium
time: 8
tags: kafka, rabbitmq, message broker, queues, streams
related: kafka-fundamentals, event-driven-architecture

### Quick
**Kafka** is a durable, partitioned log: consumers pull and track offsets, messages stay after reading (replay, multiple independent consumer groups), very high throughput, ordering per partition. **RabbitMQ** is a smart broker: exchanges route messages to queues (direct, topic, fanout, headers), consumers ack and messages are removed, rich per-message features (TTL, priorities, DLX, flexible routing), great for task queues and RPC-like workflows.

### Answer
| | Kafka | RabbitMQ |
|---|---|---|
| Model | log, pull, offsets | queues, push, acks |
| Retention | time/size, replayable | until consumed (Streams add log semantics) |
| Ordering | per partition | per queue (single consumer) |
| Routing | by topic/key | exchanges and bindings |
| Scale-out consumers | ≤ partitions per group | competing consumers on a queue |
| Fits | event streaming, CDC, analytics, high volume | work queues, complex routing, per-message TTL/priority |

### Key points
- Log vs broker queue models
- Replay and multiple consumer groups
- Routing flexibility
- Choose by use case

### Mistakes
- Using Kafka as a delayed-job queue with per-message delays.

### Follow-ups
- How would you implement delayed retries in each? (Kafka: retry topics with delays; RabbitMQ: TTL + dead-letter exchange.)

## Event-driven architecture
id: event-driven-architecture
level: Medium
time: 8
tags: event driven, events, choreography, schema registry, eventual consistency
related: outbox-pattern, saga-pattern, cqrs

### Quick
Services publish **events** (facts: `OrderPlaced`) and others react, instead of calling each other. Benefits: loose coupling, independent scaling, easy fan-out, audit trail. Costs: eventual consistency, harder end-to-end reasoning, versioning of event schemas, duplicates and ordering to handle.

### Answer
- Event types: **notification** (thin, "order 42 changed", consumers fetch details), **event-carried state transfer** (full payload so consumers don't call back), **domain events** within a service.
- Schema governance: Avro/Protobuf with a schema registry and compatibility rules (backward/forward); include `eventId`, `occurredAt`, `version`, `correlationId`.
- Publish reliably with the [[outbox-pattern]]; consume idempotently ([[idempotency]]).
- Observability: trace context in headers, consumer lag dashboards, DLQs with alerts.

### Key points
- Events as facts
- Thin vs fat events
- Schema evolution and registry
- Reliable publish + idempotent consume

### Mistakes
- Commands disguised as events ("SendEmailEvent") creating hidden coupling.

### Follow-ups
- How do you rebuild a new service's read model from history? (Replay a retained/compacted topic or a backfill job.)

## The transactional outbox pattern
id: outbox-pattern
level: Hard
time: 10
tags: outbox, dual write, cdc, debezium, kafka, consistency
compile: no
related: event-driven-architecture, kafka-delivery-semantics, saga-pattern

### Quick
Problem: writing to the DB and publishing to Kafka are two systems (**dual write**): one can succeed while the other fails. Solution: in the **same DB transaction** as the business change, insert the event into an `outbox` table. A separate relay publishes outbox rows to the broker, either by polling or via **change data capture** (Debezium reading the DB log), and marks/deletes them. Delivery is at-least-once, so consumers dedupe by event ID.

### Answer
```sql
BEGIN;
  UPDATE orders SET status = 'PAID' WHERE id = 42;
  INSERT INTO outbox(id, aggregate_type, aggregate_id, type, payload, created_at)
  VALUES ('7f3c…', 'order', '42', 'OrderPaid', '{"orderId":42,"amount":1999}', now());
COMMIT;
```
- Polling relay: `SELECT … FOR UPDATE SKIP LOCKED LIMIT 100` lets several relay instances work in parallel safely; publish; delete.
- CDC relay (Debezium outbox event router): low latency, no polling load, preserves commit order.
- Ordering: key Kafka messages by aggregate ID.
- Inbox pattern on the consumer side mirrors it for dedupe.

### Key points
- Dual-write problem
- Same-transaction outbox insert
- Polling vs CDC relay
- At-least-once + idempotent consumers
- Ordering by aggregate key

### Mistakes
- Publishing to Kafka inside `@Transactional` before commit (event published, transaction rolls back).
- `@TransactionalEventListener(AFTER_COMMIT)` publishing directly: loses the event if the process dies after commit.

### Follow-ups
- How do you keep the outbox table small? (Delete after publish, partition by day, or let CDC read and delete in batches.)

## Saga pattern: distributed transactions without 2PC
id: saga-pattern
level: Hard
time: 12
tags: saga, orchestration, choreography, compensation, distributed transaction
related: outbox-pattern, distributed-transactions, hld-ticket-booking-system

### Quick
A saga splits a business transaction across services into a sequence of **local transactions**, each publishing an event/command that triggers the next. If a step fails, **compensating transactions** undo the earlier steps (refund, release inventory). Two styles: **choreography** (services react to each other's events) and **orchestration** (a coordinator tells each service what to do and tracks state).

### Answer
Order example (orchestrated): create order (PENDING) → reserve inventory → charge payment → confirm order. If payment fails: release inventory → cancel order.

| | Choreography | Orchestration |
|---|---|---|
| Control | distributed in events | central orchestrator state machine |
| Good for | few steps, simple flows | many steps, branching, timeouts, visibility |
| Risks | hard to see the whole flow, cyclic dependencies | orchestrator complexity (keep it thin) |

- Sagas give **ACD without I** (no isolation): use semantic locks (PENDING states), commutative updates, or re-checks to manage anomalies.
- Every step and compensation must be idempotent and retryable; compensations can't always "undo" (an email sent) so design countermeasures.
- Tools: Temporal, Camunda, AWS Step Functions, or a hand-rolled state machine persisted in the DB with an outbox.

### Key points
- Local transactions + compensations
- Choreography vs orchestration trade-offs
- Lack of isolation and countermeasures
- Idempotent steps, timeouts

### Mistakes
- Proposing two-phase commit across microservices as the default.

### Follow-ups
- What happens if the compensation itself fails? (Retry with backoff, alert, manual intervention queue.)

## Distributed transactions: 2PC and alternatives
id: distributed-transactions
level: Hard
time: 8
tags: 2pc, two phase commit, xa, distributed transactions, consistency
related: saga-pattern, outbox-pattern, cap-theorem

### Quick
**Two-phase commit** (prepare, then commit) gives atomicity across resources but blocks when the coordinator fails, holds locks across network round trips, and needs every participant to support XA, so it's rare between microservices. Prefer: designing aggregates so one transaction suffices, the **outbox** for DB + message atomicity, **sagas** for multi-service workflows, and idempotent retries.

### Answer
- 2PC failure mode: participants that voted "yes" must wait for the coordinator's decision while holding locks (in-doubt transactions).
- Where 2PC still appears: within a single database cluster (distributed SQL like Spanner/CockroachDB internally), some XA setups with JMS + RDBMS.
- Reconciliation jobs are a valid part of the design for money flows (compare ledgers, fix drift).

### Key points
- How 2PC works and why it blocks
- Preferred alternatives
- Reconciliation as a safety net

### Mistakes
- Assuming Spring's `@Transactional` can span two services.

### Follow-ups
- How do distributed SQL databases make cross-shard transactions practical? (Consensus-replicated participants and synchronized/hybrid clocks.)

## CQRS
id: cqrs
level: Medium
time: 7
tags: cqrs, read model, projections, eventual consistency
related: event-sourcing, event-driven-architecture

### Quick
Command Query Responsibility Segregation separates the **write model** (validates commands, enforces invariants) from one or more **read models** optimised for queries (denormalised tables, Elasticsearch, Redis), kept up to date by events. It pays off when read and write shapes or loads differ greatly; it adds eventual consistency and moving parts.

### Answer
- Read-your-writes: return the new state from the command response, or read from the write model briefly after a write, or version-check the projection.
- Projections must be idempotent and rebuildable from events.
- Lightweight CQRS (separate query services/SQL views in the same DB) is often enough.

### Key points
- Separate write and read models
- Event-fed projections
- Read-your-writes handling
- Use only where it pays

### Mistakes
- Applying CQRS to simple CRUD.

### Follow-ups
- How would you build an order-history search across services with CQRS?

## Event sourcing
id: event-sourcing
level: Hard
time: 8
tags: event sourcing, event store, snapshots, audit, replay
related: cqrs, event-driven-architecture

### Quick
Instead of storing current state, store the **sequence of events** that changed an aggregate; current state = replay (fold) of its events. You get a perfect audit trail, temporal queries and the ability to build new projections from history. Costs: schema evolution of old events (upcasting), snapshots for long streams, eventual-consistency reads, GDPR deletion complexity, and a steep learning curve.

### Answer
- Optimistic concurrency by expected stream version on append.
- Snapshots every N events to speed up loading.
- Usually combined with CQRS read models.
- Good fits: ledgers, trading, workflows where history *is* the domain. Poor fit: simple CRUD.

### Key points
- Events as the source of truth
- Replay, snapshots, versioned appends
- Event evolution challenges
- Fit vs misfit domains

### Mistakes
- Confusing event sourcing with "publishing events" (event-driven architecture).

### Follow-ups
- How do you delete personal data in an immutable event store? (Crypto-shredding: encrypt PII per user, delete the key.)
