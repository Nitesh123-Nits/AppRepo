---
id: distributed-transactions
title: Distributed Transactions — 2PC, Sagas and TCC
summary: Keeping data consistent across multiple databases or services, with the failure modes of each approach.
---
A local ACID transaction can't span two databases or two microservices. When one business operation must update several of them ("place order" = reserve stock + charge payment + create shipment), you need a distributed coordination strategy.

## Two-Phase Commit (2PC)

A **coordinator** asks all participants to *prepare* (persist the change and promise to commit), then tells everyone to *commit* if all said yes, or *abort* otherwise.

```mermaid
sequenceDiagram
  participant TC as Coordinator
  participant A as Inventory DB
  participant B as Payment DB
  TC->>A: PREPARE
  TC->>B: PREPARE
  A-->>TC: YES (locked, logged)
  B-->>TC: YES
  TC->>TC: write COMMIT decision to log
  TC->>A: COMMIT
  TC->>B: COMMIT
```

- ✔ Atomic across participants; strong consistency.
- ✘ **Blocking:** if the coordinator dies after prepare, participants hold locks until it recovers ("in-doubt" transactions).
- ✘ Latency of two round trips with locks held; throughput suffers; every participant must support XA/prepare.
- Used inside distributed databases (Spanner, CockroachDB run 2PC over Raft groups, which removes the single-coordinator blocking problem) and XA between a DB and a message broker. Rarely used between microservices.

**3PC** adds a pre-commit phase to reduce blocking but assumes bounded network delays; almost never used in practice.

## Saga pattern

A saga is a **sequence of local transactions**, each in one service, where each step publishes an event/command that triggers the next. If a step fails, previously completed steps are undone by **compensating transactions**.

```mermaid
flowchart TB
  O[Create order PENDING] --> I[Reserve inventory]
  I --> P[Charge payment]
  P --> S[Create shipment]
  S --> OK[Order CONFIRMED]
  P -- fails --> CI[Compensate: release inventory]
  CI --> CO[Compensate: cancel order]
```

| | Choreography | Orchestration |
|---|---|---|
| How | Services react to each other's events | A central orchestrator (state machine) sends commands and handles replies |
| Pros | Loose coupling, no central component | Explicit flow, easy to reason about, monitor and change; timeouts in one place |
| Cons | Flow is implicit, cyclic dependencies, hard to debug with many steps | Orchestrator is extra infra; risk of putting business logic in it |
| Tools | Kafka events | Temporal, Camunda/Zeebe, AWS Step Functions, a custom state machine |

### Saga rules
- Sagas give **ACD, not I**: other transactions can see intermediate states (order PENDING). Use semantic locks (status fields), commutative updates, or re-read values.
- Every step and compensation must be **idempotent** (messages are redelivered) and compensations must be retryable until they succeed.
- Some steps can't be undone (email sent) → place them **last** ("pivot transaction" ordering) or compensate semantically (send a correction).
- Publish step events reliably with the **transactional outbox** — see [[data-management-microservices]].

## TCC — Try / Confirm / Cancel

Each participant exposes three operations: **Try** reserves resources (hold ₹500, hold seat 12A with expiry), **Confirm** makes it final, **Cancel** releases. Like 2PC at the business level, without DB-level locks; reservations time out on their own. Common in payments and booking systems.

## Choosing

| Situation | Approach |
|---|---|
| Data can live in one database | **Use a local transaction** — redesign boundaries first |
| Distributed SQL database | Let it do 2PC internally |
| Cross-service business process, can tolerate intermediate states | **Saga** (orchestrated for > 3–4 steps) |
| Need to hold resources briefly across services | **TCC** with reservation expiry |
| Must publish an event when DB changes | **Outbox** (never DB write + broker publish without it) |

> [!INTERVIEW] "How do you keep order, payment and inventory consistent?" → *"An orchestrated saga: order service creates a PENDING order and an outbox event; the orchestrator reserves inventory, then charges payment with an idempotency key; on failure it runs compensations — release stock, cancel order. All handlers are idempotent; stuck sagas are detected by timeouts."*
