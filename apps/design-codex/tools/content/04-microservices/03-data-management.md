---
id: data-management-microservices
title: Data in Microservices — DB per Service, Outbox, CDC, CQRS, Event Sourcing
summary: Owning data per service and keeping it consistent: transactional outbox, change data capture, CQRS read models and event sourcing.
---
## Database per service

Each service owns its schema; others access the data **only through its API or events**. This enables independent deploys and the right store per service — and creates the core challenge: **no cross-service joins or transactions**.

| Need | Solution |
|---|---|
| Multi-service business transaction | Saga — see [[distributed-transactions]] |
| Query combining data from several services | API composition (gateway/BFF calls several services) or a **CQRS read model** |
| React to another service's changes | Subscribe to its events |
| Reliable "update DB and publish event" | **Transactional outbox** or **CDC** |

## The dual-write problem

```java
orderRepo.save(order);                       // 1. commit to DB
kafka.send("orders", new OrderPlaced(...));  // 2. publish — what if the app crashes between 1 and 2?
```

If the process dies between the two, the DB and the event stream disagree forever. Publishing first is no better (event for an order that never committed). You can't wrap a DB and Kafka in one local transaction.

## Transactional outbox

Write the event to an **outbox table in the same DB transaction** as the business change. A separate relay publishes outbox rows to the broker and marks them sent.

```mermaid
flowchart TB
  S[Order service] -->|one local transaction| DB[(orders + outbox tables)]
  DB --> RELAY[Relay: poller or Debezium CDC]
  RELAY --> K[[Kafka: order-events]]
  K --> INV[Inventory]
  K --> NOT[Notifications]
```

```java
@Transactional
public Order placeOrder(PlaceOrderCommand cmd) {
    Order order = orderRepo.save(Order.pending(cmd));
    outboxRepo.save(new OutboxEvent(
        UUID.randomUUID(), "Order", order.getId().toString(), "OrderPlaced",
        json(new OrderPlaced(order.getId(), order.getUserId(), order.getTotal()))));
    return order;   // both rows commit or neither does
}

// Polling relay (or use Debezium's outbox event router instead of polling)
@Scheduled(fixedDelay = 500)
@Transactional
public void relay() {
    for (OutboxEvent e : outboxRepo.lockNextBatch(100)) {        // SELECT … FOR UPDATE SKIP LOCKED
        kafka.send("order-events", e.getAggregateId(), e.getPayload()).join();
        outboxRepo.markSent(e.getId());
    }
}
```

The relay may publish a row twice (crash after send, before mark) → consumers must be **idempotent** (dedupe by event id). Key events by aggregate id to keep per-aggregate ordering.

## Change Data Capture (CDC)

Instead of polling, a CDC tool (Debezium) tails the DB's WAL/binlog and publishes row changes to Kafka. Use it with an outbox table (clean domain events) or directly on business tables (raw row changes — exposes your schema, so prefer outbox for inter-service contracts).

## CQRS — Command Query Responsibility Segregation

Separate the **write model** (normalised, enforces invariants) from one or more **read models** (denormalised, shaped for queries), updated asynchronously from events.

```mermaid
flowchart TB
  C[Commands] --> W[Write model: Order service + Postgres]
  W -- events --> K[[Kafka]]
  K --> P1[Projector] --> RM1[(Read model: Elasticsearch order search)]
  K --> P2[Projector] --> RM2[(Read model: Redis 'my orders' view)]
  Q[Queries] --> RM1
  Q --> RM2
```

- ✔ Each side scales and is optimised independently; complex cross-service queries become simple lookups.
- ✘ Eventual consistency between write and read; more moving parts. Use where read and write patterns really differ.

## Event sourcing

Store the **sequence of events** as the source of truth instead of current state; current state = fold over events (with periodic **snapshots**).

```text
Account 42: Opened(0) → Deposited(500) → Withdrawn(200) → Deposited(50)   ⇒ balance = 350
```

- ✔ Full audit trail, time travel, rebuild new read models by replaying, natural fit with CQRS.
- ✘ Event schema evolution (upcasting), harder queries (need projections), eventual consistency, a steep learning curve.
- Fits ledgers, banking, order lifecycles, collaborative tools. Overkill for CRUD.

## Event design tips

- Events are **facts**, past tense, immutable: `OrderPlaced`, not `PlaceOrder`.
- Include a unique `eventId`, `aggregateId`, `occurredAt`, `version/sequence`, and enough data for consumers (avoid "fat callbacks" where every consumer must call you back).
- Use a **schema registry** (Avro/Protobuf/JSON Schema) with compatibility rules (backward compatible: add optional fields only).
- Separate **internal domain events** from **published integration events** to keep freedom to refactor.
