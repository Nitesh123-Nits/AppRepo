---
id: hld-framework
title: The 8-Step System Design Framework
summary: A repeatable structure for any 45–60 minute HLD round: what to do, in what order, and how long to spend on each step.
---
A system design interview is not a quiz with one right answer. The interviewer is watching **how you reason under ambiguity**: whether you scope the problem, make numbers-backed decisions, name trade-offs, and go deep where it matters. A fixed framework frees your head for the actual design, and it signals seniority because you drive the conversation instead of waiting for prompts.

> [!KEY] Use the same skeleton for every question: **Requirements → Estimates → API → Data model → High-level design → Deep dives → Bottlenecks & trade-offs → Wrap-up.** Say the steps out loud at the start so the interviewer knows where you are going.

## The framework at a glance

```mermaid
flowchart TB
  A[1. Clarify requirements] --> B[2. Estimate scale]
  B --> C[3. API design]
  C --> D[4. Data model]
  D --> E[5. High-level design]
  E --> F[6. Deep dives]
  F --> G[7. Bottlenecks & trade-offs]
  G --> H[8. Wrap-up]
```

| Step | Time (45 min) | Output on the whiteboard |
|---|---|---|
| 1. Requirements | 4–6 min | Functional list (3–5 core), non-functional list with numbers, out-of-scope list |
| 2. Estimates | 3–5 min | QPS (avg + peak), storage/year, bandwidth, cache size, read:write ratio |
| 3. API | 3–4 min | 3–6 endpoints or RPCs with request/response and idempotency notes |
| 4. Data model | 4–5 min | Entities, key fields, access patterns, choice of store and partition key |
| 5. High-level design | 8–10 min | Box diagram covering every functional requirement end to end |
| 6. Deep dives | 10–15 min | 2–3 hardest components designed in detail |
| 7. Bottlenecks | 3–5 min | Failure modes, hot spots, scaling plan, trade-offs made |
| 8. Wrap-up | 1–2 min | Summary + what you'd add with more time |

## Step 1 — Clarify requirements

Never start drawing boxes. Spend the first minutes turning a vague prompt ("design Twitter") into a precise problem.

### Functional requirements
Ask *what the system does* from the user's point of view, then **narrow to 3–5 core features**. Explicitly park the rest.

- "Users post tweets (text + media), follow others, and see a home timeline. Search, DMs, ads and trends are out of scope unless you want them — OK?"
- Ask about actors: end users, admins, other services, batch jobs.
- Ask about the read path vs. write path: who reads, how fresh must it be?

### Non-functional requirements (NFRs)
These drive the architecture far more than the features do. Get numbers.

| NFR | Question to ask | Why it matters |
|---|---|---|
| Scale | DAU? Requests per user per day? Growth? | Sets QPS, sharding, caching |
| Latency | p99 target for the main read/write? | Drives caching, precomputation, geo-distribution |
| Availability | 99.9% or 99.99%? Multi-region? | Redundancy, failover, consistency choices |
| Consistency | Can users see stale data? For how long? | Strong vs eventual, read-your-writes |
| Durability | Can we ever lose data? | Replication factor, sync vs async writes |
| Read:write ratio | 100:1? 1:1? | Read replicas & caches vs write-optimised stores |
| Data size | Object sizes? Retention? | Storage tier, blob store vs DB |
| Security / compliance | PII? Payments? Region pinning? | Encryption, audit, data residency |

> [!INTERVIEW] Write the NFRs as numbers on the board: *"500M DAU, p99 read < 200 ms, 99.99% available, eventual consistency OK for timeline (≤ 5 s), zero data loss for posts."* Every later decision should point back to one of these lines.

### Out of scope
List what you are **not** designing. It shows judgement and protects your time.

## Step 2 — Back-of-the-envelope estimates

Estimates exist to **make decisions**, not to show arithmetic. Compute only what changes the design: QPS (do we need sharding? caching?), storage (one DB or many? hot/cold tiers?), bandwidth (CDN?), memory (can the working set fit in cache?).

- 1 day ≈ 86,400 s ≈ **10⁵ s** (round it).
- QPS = DAU × actions per user per day ÷ 10⁵. Peak ≈ 2–3× average (10× for flash events).
- Storage/year = writes/day × object size × 365 (× replication factor 3).

Full number tables and worked examples are in [[estimation]].

## Step 3 — API design

Define the contract between clients and the system. Pick a style and justify it: **REST** for public CRUD-style APIs, **gRPC** for internal service-to-service, **WebSocket/SSE** for server push, **GraphQL** when clients need flexible aggregation.

```http
POST /v1/tweets                  { text, mediaIds[] }   → 201 { tweetId }
     Idempotency-Key: <uuid>
GET  /v1/timeline?cursor=<c>&limit=20                    → 200 { tweets[], nextCursor }
POST /v1/users/{id}/follow                               → 204
```

Mention the details seniors mention:
- **Pagination:** cursor-based (opaque, stable under inserts) over offset-based.
- **Idempotency keys** on every non-idempotent write (payments, posts, orders).
- **Auth:** token at the gateway; user id comes from the token, never from the body.
- **Rate limits** per user / per API key; **versioning** in the path or header.

## Step 4 — Data model

List entities, their key attributes, and — most importantly — the **access patterns**. The store choice follows from access patterns, not the other way around.

| Question | Leads to |
|---|---|
| Need joins, multi-row transactions, strong constraints? | Relational (PostgreSQL/MySQL), shard by tenant/user if large |
| Huge write volume, simple key lookups, wide rows by time? | Wide-column (Cassandra, ScyllaDB, Bigtable) |
| Flexible documents, per-entity reads? | Document (MongoDB, DynamoDB) |
| Graph traversals (friends-of-friends)? | Graph DB or adjacency lists in KV |
| Large binary objects? | Blob store (S3/GCS) + metadata in DB |
| Full-text / faceted search? | Search index (Elasticsearch/OpenSearch) |
| Time-series metrics? | TSDB (Prometheus, InfluxDB, Druid) |

Always state the **partition (shard) key** and why it spreads load evenly and keeps the hot query on one partition. See [[sql-vs-nosql]] and [[sharding-partitioning]].

## Step 5 — High-level design

Draw the end-to-end flow that satisfies **every** functional requirement with the simplest reasonable architecture. A typical skeleton:

```mermaid
flowchart TB
  C[Clients] --> CDN[CDN]
  C --> LB[Load balancer / API gateway]
  LB --> S1[Service A]
  LB --> S2[Service B]
  S1 --> Cache[(Cache)]
  S1 --> DB[(Primary DB)]
  S2 --> Q[[Message queue]]
  Q --> W[Workers]
  W --> Blob[(Object storage)]
  W --> DB
```

Walk through one **write path** and one **read path** request by request. Keep it simple first — no premature sharding — then evolve it.

## Step 6 — Deep dives

The interviewer will steer you, or you pick the 2–3 hardest parts. Typical deep-dive targets:

- The **core algorithm**: ID generation, feed fan-out, matching, ranking, geo-indexing, rate-limiting algorithm.
- The **data layer at scale**: sharding scheme, hot keys, replication, consistency.
- The **hard NFR**: how you hit p99 < 100 ms, how you never double-charge, how you survive a region outage.

For each: present 2 options, compare them against the NFRs, pick one, and say what you give up.

## Step 7 — Bottlenecks, failure modes and trade-offs

Walk the diagram and ask "what breaks first?":

- **Single points of failure** → redundancy, leader election, multi-AZ.
- **Hot spots** → celebrity users, viral items, hot partitions → key salting, caching, request coalescing.
- **Thundering herd / cache stampede** → jittered TTL, locks, early refresh.
- **Downstream failure** → timeouts, retries with backoff + jitter, circuit breakers, bulkheads, graceful degradation.
- **Data loss** → replication, WAL, backups, outbox for events.
- **Observability** → metrics (RED/USE), logs, traces, alerts on SLOs.

## Step 8 — Wrap-up

In 60 seconds: restate the design against the requirements, name the key trade-offs ("chose eventual consistency for the timeline to get p99 < 200 ms"), and list what you'd add next (multi-region, analytics, abuse detection).

## How interviewers score you

| Signal | Junior answer | Senior answer |
|---|---|---|
| Problem navigation | Starts drawing immediately | Scopes features, gets NFR numbers, lists out-of-scope |
| Design | Lists technologies | Explains data flow; every component justified by a requirement |
| Depth | Stays at box level | Goes deep on 2–3 hard parts with algorithms & data structures |
| Trade-offs | "Use Kafka because it's scalable" | "Kafka over SQS for ordered replay per user; costs ops complexity" |
| Communication | Silent or rambling | Narrates, checks in, adapts to hints |

> [!WARN] Common mistakes: designing for features nobody asked for; skipping NFRs; naming tools without explaining why; one giant database with no partition key; ignoring failure modes; spending 20 minutes on estimates; never checking in with the interviewer.

## A 30-second opening script

*"Let me first clarify requirements, then do quick estimates, define the APIs and data model, sketch a high-level design that covers all features, and then deep-dive into the two or three hardest parts — likely X and Y. Stop me if you'd rather focus elsewhere."*
