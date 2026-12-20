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

### Explanation
**Kafka** is a distributed, durable, append-only **log**. Producers append messages; consumers read them at their own pace; messages stay for a configured retention (days), so they can be re-read.

![Partitions give parallelism; consumer groups each get every event](illus:bb-messaging)

**Core concepts**
- **Topic**: a named stream of records (e.g. `orders`).
- **Partition**: a topic is split into partitions, each an ordered, immutable sequence of records with increasing **offsets**. Partitions are the unit of **parallelism and ordering**: order is guaranteed **within** a partition only.
- **Key**: the producer's record key decides the partition (`hash(key) % partitions`). Using `orderId` as the key keeps all events of one order in order on one partition.
- **Broker**: a Kafka server; partitions are spread across brokers. Each partition has a **leader** and **replicas** (replication factor, usually 3); followers in sync are the **ISR**. Durability: `acks=all` + `min.insync.replicas=2`.
- **Consumer group**: a set of consumers sharing the work of a topic. Each partition is assigned to **exactly one consumer in the group**, so max parallelism = number of partitions. Different groups each get **all** messages independently (billing and analytics both read `orders`).
- **Offsets**: each group commits the offset it has processed per partition (stored in the `__consumer_offsets` topic). After a restart, consumption resumes from the committed offset.
- **Rebalancing**: when consumers join/leave, partitions are reassigned (cooperative rebalancing minimises disruption).

**Why it's fast**: sequential disk writes, OS page cache, batching and compression, zero-copy transfer to consumers.

**Typical uses**: event-driven microservices, CDC streams, log/metrics pipelines, stream processing (Kafka Streams, Flink).

### Answer
- **Replication**: each partition has a leader and followers; the **ISR** (in-sync replicas) set determines durability. Producer `acks=all` + topic `min.insync.replicas=2` with replication factor 3 survives one broker loss without losing acknowledged writes.
- **Keys**: same key → same partition → ordered (e.g. key by `orderId`). Hot keys create hot partitions.
- **Rebalancing**: members joining/leaving trigger partition reassignment; cooperative-sticky assignment and static membership reduce disruption.
- **Consumer liveness**: `max.poll.interval.ms` exceeded (slow processing) → the consumer is kicked out → rebalance → duplicates.
- **Retention vs compaction**: delete by age/size, or keep the latest value per key (compacted topics for state/CDC).
- KRaft replaced ZooKeeper for metadata (Kafka 4.0 removes ZooKeeper entirely).

### How to say it in the interview
"Kafka is a replicated, partitioned append-only log. Topics are split into partitions, each ordered with offsets, so ordering holds per partition and the record key picks the partition. Partitions are replicated with a leader and in-sync replicas. A consumer group shares partitions among its members, one consumer per partition, while different groups each read everything independently, and each group commits its own offsets, so consumers can resume or replay."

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

### Explanation
Delivery semantics describe what happens when things fail between processing a message and recording that it was processed.

- **At-most-once**: commit the offset **before** processing. If the consumer crashes mid-processing, the message is skipped: **possible loss, no duplicates**. Acceptable for metrics or logs where loss is tolerable.
- **At-least-once** (the usual default): process **then** commit. If the consumer crashes after processing but before committing, the message is redelivered: **no loss, possible duplicates**. Consumers must be **idempotent** (dedupe by event id, upserts, conditional updates).
- **Exactly-once**: each message affects the result once.
  - **Within Kafka** (read from topic A, process, write to topic B): Kafka **transactions** + idempotent producers make the output writes and the offset commit atomic (`processing.guarantee=exactly_once_v2` in Kafka Streams). Consumers downstream use `isolation.level=read_committed`.
  - **With external systems** (a database, an email, a payment): Kafka can't make the external side effect atomic with its offset commit. You get **effectively-once** by combining at-least-once delivery with idempotent processing, or by storing offsets in the same database transaction as the result.

**Producer side**
- `acks=all`, `enable.idempotence=true` (default in modern clients): retries don't create duplicate records within a partition and ordering is preserved.
- The **dual-write problem** (write DB, then publish) is solved with the **transactional outbox**.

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

### How to say it in the interview
"At-most-once commits before processing and can lose messages; at-least-once processes before committing and can duplicate, so consumers must be idempotent, which is the usual choice. Kafka gives exactly-once for read-process-write within Kafka using idempotent producers and transactions with read_committed consumers. With external side effects I aim for effectively-once: at-least-once delivery plus idempotent processing or offsets stored in the same DB transaction, and I use the outbox pattern on the producer side."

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

### Explanation
Both move messages between services, but they're built on different models.

**RabbitMQ: a smart broker with queues**
- Producers publish to **exchanges**, which route to **queues** by rules (direct, topic patterns, fanout, headers). Consumers receive messages pushed from queues and **acknowledge** each one; acked messages are deleted.
- Strengths: flexible routing, per-message acknowledgement and redelivery, priorities, delayed messages (plugin), TTLs and dead-letter exchanges, request/reply. Great for **task queues and work distribution** ("process this job").
- Limits: messages aren't kept after consumption (no replay), throughput lower than Kafka at very high volumes; RabbitMQ Streams adds log-like features.

**Kafka: a distributed log**
- Messages are appended to partitioned topics and **retained** for days regardless of consumption; consumers track offsets and can **replay**.
- Strengths: very high throughput, ordering per partition, many independent consumer groups reading the same data, event sourcing/CDC, stream processing.
- Limits: no per-message routing or priorities, per-message retries need patterns (retry topics, DLQ), ordering only per partition, consumer parallelism capped by partition count.

| Need | Pick |
|---|---|
| Event streaming, many consumers, replay, high throughput, analytics pipelines | Kafka |
| Job/task queues, complex routing, per-message acks, priorities, delays | RabbitMQ (or SQS) |
| Simple managed queue on AWS | SQS (+ SNS for fan-out) |

### Answer
| | Kafka | RabbitMQ |
|---|---|---|
| Model | log, pull, offsets | queues, push, acks |
| Retention | time/size, replayable | until consumed (Streams add log semantics) |
| Ordering | per partition | per queue (single consumer) |
| Routing | by topic/key | exchanges and bindings |
| Scale-out consumers | ≤ partitions per group | competing consumers on a queue |
| Fits | event streaming, CDC, analytics, high volume | work queues, complex routing, per-message TTL/priority |

### How to say it in the interview
"RabbitMQ is a broker that routes messages through exchanges to queues, with per-message acknowledgement, priorities, delays and dead-lettering, so it's great for task distribution and flexible routing, but messages are gone once consumed. Kafka is a partitioned, retained log with offsets, very high throughput, per-partition ordering, replay and many independent consumer groups, so it suits event streaming and CDC. I choose by whether I need a work queue or a replayable event stream."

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

### Explanation
In an **event-driven architecture (EDA)**, services communicate by publishing **events**: facts about something that happened (`OrderPlaced`, `PaymentCaptured`, `StockReserved`), usually through a broker like Kafka. Other services subscribe and react. The publisher doesn't know or care who listens.

**Benefits**
- **Loose coupling**: adding a new reaction (loyalty points on `OrderPlaced`) needs no change in the order service.
- **Resilience**: a consumer that's down catches up later; the publisher isn't affected.
- **Scalability and buffering**: consumers scale independently and absorb spikes.
- **Audit/replay**: with a log like Kafka, events can be replayed to rebuild views or feed new services.

**Costs**
- **Eventual consistency**: the email and the inventory update happen a little later.
- **Harder to follow**: the flow is spread across consumers; you need tracing and good event catalogues.
- Duplicates and ordering issues: idempotent consumers, keys for per-entity ordering.
- **Schema evolution**: events are contracts; use a schema registry (Avro/Protobuf/JSON Schema) and backward-compatible changes.

**Event types**
- **Notification events** (thin): "order 123 changed"; consumers call back for details (coupling returns via calls).
- **Event-carried state transfer** (fat): the event includes the data consumers need, so they don't call back; they keep local copies.
- **Domain events vs integration events**: internal facts vs published, versioned contracts.

**Choreography vs orchestration**: with choreography, services react to each other's events (no central coordinator: flexible but hard to see the whole flow); with orchestration, a coordinator tells services what to do (clear flow, central logic). Sagas use one or the other.

### Answer
- Event types: **notification** (thin, "order 42 changed", consumers fetch details), **event-carried state transfer** (full payload so consumers don't call back), **domain events** within a service.
- Schema governance: Avro/Protobuf with a schema registry and compatibility rules (backward/forward); include `eventId`, `occurredAt`, `version`, `correlationId`.
- Publish reliably with the [[outbox-pattern]]; consume idempotently ([[idempotency]]).
- Observability: trace context in headers, consumer lag dashboards, DLQs with alerts.

### How to say it in the interview
"In event-driven architecture services publish facts like OrderPlaced to a broker and others react, which decouples them, improves resilience and makes adding consumers easy. The trade-offs are eventual consistency, harder debugging, and the need for idempotent consumers, per-entity ordering keys and versioned event schemas. I prefer events carrying the data consumers need, and choose choreography for simple flows and orchestration when the workflow needs a clear owner."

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

### Explanation
**The dual-write problem**: an order service must save the order in its database **and** publish `OrderPlaced` to Kafka. These are two separate systems with no shared transaction:
- Save then publish: if the app crashes after the commit but before publishing, the event is **lost**; inventory never reserves stock.
- Publish then save: if the DB commit fails, an event exists for an order that doesn't.

![The event is written in the same transaction as the business data](illus:outbox)

**The transactional outbox** fixes this by making the event part of the database transaction:
1. In the **same local transaction**, insert the order **and** a row into an `outbox` table: `(id, aggregate_type, aggregate_id, event_type, payload, created_at)`.
2. A separate **relay** publishes outbox rows to Kafka and marks them sent (or deletes them):
   - **Polling publisher**: a scheduled job reads unsent rows in order (`FOR UPDATE SKIP LOCKED` for multiple instances), publishes, marks sent.
   - **Change Data Capture (CDC)**: Debezium reads the database's transaction log (WAL/binlog) and streams outbox inserts to Kafka; lower latency, no polling load.
3. Because the relay can publish and then crash before marking the row, events may be published **twice**: consumers must be **idempotent** (dedupe by event id). The guarantee is at-least-once with no loss.

**Ordering**: use the aggregate id as the Kafka key so events for one order stay in order.

**The inbox pattern** is the mirror on the consumer side: store received event ids in an `inbox`/processed table within the same transaction as the side effect to get effectively-once processing.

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

### How to say it in the interview
"Writing to the database and publishing to Kafka separately can lose or invent events if one side fails. With the outbox pattern I insert the event into an outbox table in the same transaction as the business change, and a relay, either a polling publisher or Debezium CDC, publishes it to Kafka with the aggregate id as key. Delivery is at-least-once, so consumers deduplicate by event id, often with an inbox table."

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

### Explanation
A business process often spans several services, each with its own database: placing an order needs **order** (create), **payment** (charge), **inventory** (reserve) and **shipping** (schedule). There's no single database transaction across them, and distributed two-phase commit is usually impractical (blocking, poor availability, not supported by Kafka or most cloud services).

![Choreographed saga with compensating actions](illus:saga)

A **saga** splits the process into a sequence of **local transactions**, one per service. If a step fails, previously completed steps are undone by **compensating transactions**:
- `CreateOrder` (PENDING) → `ReserveStock` → `ChargePayment` → `ConfirmOrder`.
- If `ChargePayment` fails: `ReleaseStock`, then `CancelOrder`.

Compensations are **semantic undo**, not rollback: you can't un-send an email; you send a correction. Some steps are "pivot" points after which the saga must go forward (retry until success).

**Two coordination styles**
| | Choreography | Orchestration |
|---|---|---|
| How | Services react to each other's events | A central orchestrator sends commands and tracks state |
| Pros | No central component, loosely coupled | Clear flow in one place, easier to change, monitor and debug |
| Cons | Flow is implicit and hard to follow; cyclic dependencies | Orchestrator is extra infrastructure; risk of putting too much logic there |
| Fit | Short, simple flows | Longer flows with many steps and compensations |
Tools: Temporal, Camunda, AWS Step Functions, or a hand-written state machine persisted in a table.

**Requirements for correctness**: every step and compensation must be **idempotent** (messages repeat), the saga state must be **persisted** (to resume after crashes), and you must handle the lack of isolation: other transactions can see intermediate states (an order PENDING), so use **semantic locks** (status fields), commutative updates, or re-reads.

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

### How to say it in the interview
"A saga replaces a distributed transaction with a sequence of local transactions, one per service, with compensating actions to undo completed steps when a later one fails. It can be choreographed through events for simple flows or orchestrated by a coordinator, which I prefer for longer flows because the logic and state live in one place. Steps and compensations must be idempotent, saga state persisted, and since there's no isolation I use status fields as semantic locks."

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

### Explanation
A **distributed transaction** updates several resources (two databases, a database and a message broker) atomically.

**Two-phase commit (2PC)**
1. **Prepare**: a coordinator asks every participant to prepare (write everything durably, take locks) and vote yes/no.
2. **Commit/abort**: if all voted yes, the coordinator tells all to commit; otherwise abort.

**Why it's avoided in microservices**
- **Blocking**: participants hold locks until the coordinator decides; if the coordinator crashes after prepare, participants are stuck ("in doubt") until it recovers.
- **Availability and latency**: every participant must be up; extra round trips.
- **Support**: many modern systems (Kafka for external systems, most NoSQL stores, SaaS APIs) don't participate in XA transactions.
- **Coupling**: services must share a transaction manager.

(3PC adds a phase to reduce blocking but assumes bounded network delays, so it's rarely used. Consensus-based databases like Spanner and CockroachDB do distributed transactions internally, which is different from coordinating independent services.)

**Alternatives used in practice**
- **Design to avoid it**: put data that must change atomically in the same service/database (revisit boundaries).
- **Saga** with compensations for business processes.
- **Transactional outbox** (+ inbox/idempotent consumers) for "update DB and publish event".
- **Idempotency + retries + reconciliation** for external calls (payments).
- **TCC (Try-Confirm-Cancel)**: reserve resources (try), then confirm or cancel; a structured saga variant.

### Answer
- 2PC failure mode: participants that voted "yes" must wait for the coordinator's decision while holding locks (in-doubt transactions).
- Where 2PC still appears: within a single database cluster (distributed SQL like Spanner/CockroachDB internally), some XA setups with JMS + RDBMS.
- Reconciliation jobs are a valid part of the design for money flows (compare ledgers, fix drift).

### How to say it in the interview
"Two-phase commit has a prepare phase where participants vote and hold locks and a commit phase driven by a coordinator; it's blocking if the coordinator fails, hurts availability and isn't supported by many systems, so I avoid it across microservices. Instead I keep data that must be atomic in one service, use sagas with compensations for multi-service processes, the outbox pattern for database-plus-event consistency, and idempotency with reconciliation for external calls."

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

### Explanation
**CQRS (Command Query Responsibility Segregation)** separates the **write model** (commands that change state, with business rules and validation) from the **read model** (queries shaped for display).

![Commands change the write model; queries read a model shaped for them](illus:cqrs)

**Why**: one model rarely serves both well. Writes need normalised data, invariants and transactions. Reads often need denormalised, pre-joined, pre-aggregated data ("order list with customer name, item count and last tracking status"), possibly at a much higher volume, and full-text search or analytics.

**Levels of CQRS**
1. **Same database, separate code paths**: command handlers use domain entities; queries use DTO projections or SQL views. Cheap and common.
2. **Separate read store**: the write side publishes events (via outbox/CDC); projectors build read models in Elasticsearch, Redis, a reporting database or materialised views. Each read model is optimised for its queries and can scale separately.
3. **With event sourcing**: the write side stores events; read models are projections of them.

**Costs**
- **Eventual consistency** between write and read models (the UI may need read-your-writes tricks: return the new state from the command, or read from the write model briefly).
- More moving parts: projectors, replays, monitoring projection lag.
- Overkill for simple CRUD.

**Example**: an e-commerce order service writes orders to PostgreSQL; `OrderPlaced`/`OrderShipped` events feed an Elasticsearch index for customer-support search and a Redis view for "my recent orders". The HLD designs for search, feeds and leaderboards in this app are all CQRS.

### Answer
- Read-your-writes: return the new state from the command response, or read from the write model briefly after a write, or version-check the projection.
- Projections must be idempotent and rebuildable from events.
- Lightweight CQRS (separate query services/SQL views in the same DB) is often enough.

### How to say it in the interview
"CQRS separates the write model, which enforces business rules and transactions, from read models shaped for queries. It can be as light as projections on the same database or as far as separate read stores built from events via outbox or CDC, each optimised and scaled independently. The cost is eventual consistency and extra moving parts, so I use it where read and write needs really diverge, like search or dashboards, not for plain CRUD."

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

### Explanation
Normally a database stores the **current state** (`balance = 500`). With **event sourcing**, you store the **sequence of events** that led there (`AccountOpened`, `Deposited 1000`, `Withdrew 500`), and current state is computed by replaying them. The event log is the source of truth; it's append-only.

**Benefits**
- **Complete audit trail** and history ("what was the balance on 3 March?", "why is this order in this state?"), valuable in finance and compliance.
- **Rebuild and new views**: replay events to fix bugs in projections or build new read models.
- Natural fit with CQRS and event-driven integration (events are already there).
- Temporal queries and debugging by replaying production events.

**Costs and challenges**
- **Querying current state** needs projections (read models); you can't simply `SELECT … WHERE`.
- **Replay time** grows: use **snapshots** (store state every N events).
- **Schema evolution** of events: events are immutable forever; you need versioning and **upcasters** to read old formats.
- **Concurrency**: append with an expected version per aggregate (optimistic concurrency) to avoid conflicting writes.
- Corrections are new compensating events, never edits; GDPR deletion needs patterns like crypto-shredding.
- Significant complexity and an unfamiliar model for most teams.

**When to use**: domains where history is a first-class requirement (ledgers, trading, insurance claims, workflows) or complex domains already using CQRS. Not for simple CRUD applications.

**Event sourcing vs event-driven**: event-driven is about **communication** between services via events; event sourcing is about **persistence** inside a service. You can do either without the other.

### Answer
- Optimistic concurrency by expected stream version on append.
- Snapshots every N events to speed up loading.
- Usually combined with CQRS read models.
- Good fits: ledgers, trading, workflows where history *is* the domain. Poor fit: simple CRUD.

### How to say it in the interview
"Event sourcing stores every state change as an immutable event and derives current state by replaying them, giving a full audit trail, temporal queries and the ability to rebuild projections. It needs CQRS-style read models, snapshots for long streams, careful event versioning with upcasters, and optimistic concurrency per aggregate. I'd use it where history is a core requirement, like ledgers, not for ordinary CRUD, and it's distinct from event-driven communication."

### Key points
- Events as the source of truth
- Replay, snapshots, versioned appends
- Event evolution challenges
- Fit vs misfit domains

### Mistakes
- Confusing event sourcing with "publishing events" (event-driven architecture).

### Follow-ups
- How do you delete personal data in an immutable event store? (Crypto-shredding: encrypt PII per user, delete the key.)
