---
name: event-driven-architecture
description: "Designs event-driven systems with transactional outbox, idempotent consumers, sagas with compensation, CQRS read models and event versioning. Use when services communicate through events, when a database write and a message must stay consistent, or when a business process spans services."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Event-Driven Architecture: Outbox, Sagas, CQRS

## Purpose

Keep several services consistent without a distributed transaction, and keep the process visible when a step fails.

## Scope

Covers publishing, sagas, read models and event design. Kafka settings are in kafka-messaging.

## When to use

- A change in one service must reach others reliably.
- A process spans services and may have to be undone.

## When not to use

- The caller needs the answer now. Use a request.
- Everything lives in one database. Use a transaction.

## Prerequisites

- A broker with at-least-once delivery, and a relational database per service.

## Core principles

- Writing to the database and publishing a message are two systems. One of them will fail alone some day.
- Delivery is at least once. Consumers make the effect happen once.
- Eventual consistency is a product decision. Decide what the user sees in between.

## Mandatory engineering rules

1. Write the event to an outbox table in the same transaction as the change, and publish it afterwards. Never publish inside the transaction or straight after commit without an outbox.
2. Give each event a unique id, a type, a version, an occurrence time and the id of the aggregate.
3. Use the aggregate id as the message key, so that its events stay in order.
4. Record processed event ids in the consumer's own transaction, and ignore repeats.
5. Describe a fact in the past tense. Do not send commands disguised as events.
6. Evolve events by adding optional fields. A changed meaning is a new type or version.
7. Model a saga as a stored state machine with a deadline for every step.
8. Define for every step how it is undone, and which step is the point of no return. Compensation is a new action (refund), not a rollback.
9. Use orchestration when a process has more than about three steps or needs to be watched. Choreography hides the process.
10. Send messages that keep failing to a dead-letter queue with an alert and a tested way to replay them.
11. Use event sourcing only when the history is itself a requirement.

## Recommended implementation patterns

- Outbox publishing by polling with `FOR UPDATE SKIP LOCKED`, or by change data capture (Debezium) for high volume.
- CQRS light: one write model, plus read tables filled from events.
- Versioned upserts (`WHERE version < :new`) make consumers safe against old messages.

## Project structure

```
ordering/
├── outbox/ OutboxRepository.java, OutboxPublisher.java
├── saga/   CheckoutSaga.java, CheckoutSagaState.java
└── events/ OrderPlacedV1.java
```

## Naming conventions

- Events: `OrderPlaced`, `PaymentCaptured`. Topics: `ordering.orders.v1`.
- Saga states say what is awaited: `AWAITING_PAYMENT`.

## Security requirements

- Events are copied and kept. Leave out secrets, and send ids in place of personal data where you can.
- Restrict who may publish to each topic.

## Performance considerations

- Index unpublished outbox rows with a partial index, and delete published ones regularly.
- Watch the age of the oldest unpublished event and the consumer lag.

## Testing requirements

- Kill the process between commit and publish, and check that the event still arrives.
- Deliver each event twice and out of order, and check that the state is right.
- Fail each saga step and check the compensation.

## Anti-patterns

- `repository.save(); kafka.send();` in one method.
- A consumer that calls back to the producer for details on every event.
- A saga without timeouts, which waits forever.
- Events that contain the whole entity as JSON.

## Code examples

- [`examples/outbox.sql`](examples/outbox.sql): Outbox with an ordered, safe claim for several publishers, and an inbox for consumers.

## Implementation checklist

- [ ] No code path writes to the database and the broker without an outbox.
- [ ] Every consumer tolerates duplicates and old messages.
- [ ] Every saga step has a timeout and a compensation.
- [ ] Dead letters raise an alert and can be replayed.
- [ ] The interim state shown to users is agreed.

## Definition of Done

- Stopping any process at any point loses no event and applies none twice.
- For a stuck process, one query shows which step it waits for and since when.

## References

- [Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html)
- [Saga](https://microservices.io/patterns/data/saga.html)
