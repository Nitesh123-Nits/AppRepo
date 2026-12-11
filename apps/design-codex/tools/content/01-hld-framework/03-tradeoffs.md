---
id: tradeoffs-cheatsheet
title: Trade-offs Cheat Sheet & Decision Playbook
summary: The recurring design decisions (SQL vs NoSQL, push vs pull, sync vs async…) with when to choose which, in one place.
---
Almost every system design discussion reduces to a handful of recurring trade-offs. Knowing them cold lets you justify choices in one sentence.

## The core trade-offs

| Decision | Choose A when… | Choose B when… |
|---|---|---|
| **SQL vs NoSQL** | Relations, joins, multi-row ACID, evolving queries, moderate scale | Massive scale on simple access patterns, flexible schema, high write rates |
| **Strong vs eventual consistency** | Money, inventory, bookings, unique usernames | Feeds, likes, view counts, recommendations |
| **Sync (REST/gRPC) vs async (queue/events)** | Caller needs the result now; simple request/response | Work can happen later; spikes must be absorbed; fan-out to many consumers |
| **Push vs pull (fan-out on write vs read)** | Most users have few followers; reads dominate | Celebrity accounts; write amplification too high |
| **Cache-aside vs write-through** | Read-heavy, tolerate short staleness | Data must be in cache right after write; write latency acceptable |
| **Monolith vs microservices** | Small team, unclear domain, early product | Many teams, independent deploys/scaling, clear bounded contexts |
| **Polling vs long-polling vs WebSocket vs SSE** | Polling: infrequent updates. Long-poll: simple near-real-time | WebSocket: bidirectional, chat/games. SSE: server→client streams over HTTP |
| **Batch vs stream processing** | Latency of hours OK; large historical recompute | Seconds-level freshness; alerts; real-time dashboards |
| **Normalise vs denormalise** | Write-heavy, consistency of shared data | Read-heavy, avoid joins at scale (precompute views) |
| **Vertical vs horizontal scaling** | Quick win, stateful DB, small scale | Beyond one box, need redundancy |
| **Leader–follower vs leaderless replication** | Simple, strong-ish consistency on leader | High write availability, multi-DC writes, tunable quorum |
| **Range vs hash partitioning** | Range scans by key (time, alphabet) | Even load distribution; point lookups |
| **Optimistic vs pessimistic locking** | Low contention; retries cheap | High contention on the same rows; retries expensive |
| **At-least-once vs exactly-once** | Make consumers idempotent and use at-least-once (default) | Exactly-once only within systems that support transactions end to end (e.g. Kafka EOS) |

## Latency vs throughput vs cost

- **Caching, precomputation, CDNs, denormalisation** buy read latency with storage and staleness.
- **Batching, compression, async writes** buy throughput with added latency.
- **Replication** buys availability and read scale with consistency complexity and cost.
- **Sharding** buys write scale with operational complexity, cross-shard queries and rebalancing.

## The PACELC sentence

When a partition happens (P), choose Availability or Consistency (A/C); Else (E), when the system is healthy, choose Latency or Consistency (L/C). DynamoDB/Cassandra default to **PA/EL**; Spanner and most single-leader SQL setups behave as **PC/EC**. Details in [[cap-pacelc]].

## Phrases that show judgement

- *"I'll start with a single PostgreSQL primary and read replicas; at ~X TB or ~Y writes/s we shard by `user_id`."*
- *"This counter doesn't need to be exact in real time, so I'll aggregate asynchronously and accept a few seconds of lag."*
- *"Payments must not be double-processed, so the API takes an idempotency key and the ledger write is the source of truth."*
- *"For celebrities I switch to pull on read; for everyone else push on write — a hybrid fan-out."*
- *"I'd rather degrade gracefully — serve the cached timeline — than fail the request."*

> [!INTERVIEW] A trade-off statement has three parts: **what you chose, what it buys you (tied to an NFR), and what it costs.** "We chose X because NFR Y; the cost is Z, which is acceptable because…"

## Default reference architecture

When unsure, start from this and trim:

```mermaid
flowchart TB
  U[Users] --> DNS[DNS / GeoDNS]
  U --> CDN[CDN: static + media]
  DNS --> LB[L7 load balancer]
  LB --> GW[API gateway: auth, rate limit, routing]
  GW --> SVC[Stateless services, autoscaled]
  SVC --> R[(Redis cache)]
  SVC --> DB[(SQL primary + replicas)]
  SVC --> K[[Kafka]]
  K --> C[Consumers / workers]
  C --> NS[(NoSQL / search index)]
  C --> OBJ[(Object storage)]
  SVC -.-> OBS[Metrics · logs · traces]
```
