---
id: time-and-clocks
title: Time, Clocks and Ordering
summary: Why wall clocks lie, and how Lamport clocks, vector clocks, hybrid logical clocks and TrueTime order events.
---
In a distributed system there is no global clock. Each machine's clock drifts and is corrected by NTP — sometimes **jumping backwards**. Yet we need to order events: which write was last, did A happen before B, is this lease expired?

## Physical clocks

- **Time-of-day clock** (`System.currentTimeMillis()`): synced by NTP, can jump. Typical skew between servers: milliseconds within a datacenter, more across regions or with misconfigured NTP.
- **Monotonic clock** (`System.nanoTime()`): only moves forward; use it for **measuring durations and timeouts**, never for cross-machine comparison.

> [!WARN] **Last-write-wins by wall-clock timestamp** can silently drop a write that really happened later on a node with a slow clock. Use it only when losing concurrent updates is acceptable.

## Logical clocks

### Lamport timestamps
Each node keeps a counter. Increment on every event; attach it to messages; on receive set `counter = max(local, received) + 1`. Ordering by `(counter, nodeId)` gives a **total order consistent with causality** — if A → B then L(A) < L(B). But L(A) < L(B) does **not** imply A happened before B (can't detect concurrency).

### Vector clocks / version vectors
Each node keeps a vector of counters, one per node. Compare two vectors:
- every entry ≤ and one < → **happened-before**;
- otherwise → **concurrent** (a real conflict to resolve).

```
A: {A:2, B:1}   vs   B: {A:1, B:2}   → concurrent → keep both siblings / merge
A: {A:2, B:1}   vs   C: {A:2, B:2}   → A happened before C → C wins
```

Used by Dynamo/Riak for conflict detection. Cost: vector size grows with the number of writers.

### Hybrid Logical Clocks (HLC)
Combine physical time with a logical counter: timestamps stay close to wall-clock time (human-meaningful, usable for snapshots) while preserving causality. Used by CockroachDB, YugabyteDB, MongoDB (cluster time).

## Google TrueTime

Spanner's API returns an **interval** `[earliest, latest]` guaranteed to contain true time, using GPS and atomic clocks (uncertainty ε of a few ms). On commit, Spanner **waits out the uncertainty** ("commit wait") before making a write visible, so timestamp order matches real-time order → **external consistency** (linearizability) globally.

## Practical guidance

| Need | Use |
|---|---|
| Measure latency, timeouts, retries | Monotonic clock |
| Order events from one producer | Sequence numbers / Kafka offsets |
| Order across services causally | Lamport/HLC timestamps or explicit version numbers |
| Detect concurrent updates | Version vectors, or optimistic locking with a version column |
| Unique, roughly time-ordered ids | Snowflake / UUIDv7 (tolerates small skew) |
| Leases and locks | Lease durations with safety margins + **fencing tokens** |
| Global strong consistency across regions | Consensus + TrueTime-like bounded clocks (Spanner) or HLC + uncertainty windows |
