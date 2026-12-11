---
id: uber
title: Design a Ride-Hailing Service (Uber / Ola / Lyft)
level: Hard
companies: Uber, Ola, Lyft, Grab, Google, Amazon, Rapido, Swiggy
summary: Real-time driver location, nearby search, matching, trip state machine, ETA, surge pricing and payments.
---
## 1. Requirements

**Functional**
- Riders request a ride from A to B and see a fare estimate and ETA.
- Drivers go online and stream their location; the system matches a nearby available driver who can accept/decline.
- Both see each other's live location during the trip; trip completes → payment → ratings.

**Non-functional**
- Location updates from millions of drivers every ~4 s.
- Matching within a few seconds; a driver must **never be assigned to two trips**.
- High availability (stranded riders are bad); regional deployment (cities are independent).

## 2. Estimates

- 5M active drivers, update every 4 s → **~1.25M location writes/s** at peak globally.
- 20M trips/day → ~250 trip requests/s average, peaks in rush hours/events ×5–10.
- Location payload ~100 B → ~125 MB/s ingest.

## 3. High-level design

```mermaid
flowchart TB
  DR[Driver app] -->|WebSocket: location every 4s| GWD[Driver gateway]
  RI[Rider app] --> GWR[Rider API]
  GWD --> LOC[Location service]
  LOC --> GEO[(Geo index: Redis, H3 cell → drivers, TTL)]
  LOC --> K[[Kafka: location stream]]
  GWR --> TRIP[Trip service: state machine]
  TRIP --> MATCH[Matching / dispatch service]
  MATCH --> GEO
  MATCH --> ETA[ETA / routing service: road graph]
  GWR --> PRICE[Pricing + surge service]
  K --> SURGE[Supply-demand stream job] --> PRICE
  TRIP --> TDB[(Trips DB: sharded by city/trip)]
  TRIP --> PAY[Payment service]
  TRIP --> NOTIF[Push / in-app updates]
```

## 4. Location ingestion and nearby search

- Drivers keep a persistent connection; each update writes the driver's current cell and position into an **in-memory geo index** (Redis keyed by H3/geohash cell, or Redis GEO), with TTL so offline drivers vanish. See [[geospatial-indexing]].
- Raw updates also go to Kafka for trip tracking, ETA model training, fraud detection and surge computation.
- Don't write every location update to a disk-based DB.
- **Nearby drivers:** take the rider's cell + k-ring neighbours (H3) → candidate drivers → filter by status = AVAILABLE, vehicle type → rank by **ETA (road distance), not straight-line distance**.

## 5. Matching / dispatch

```mermaid
sequenceDiagram
  participant R as Rider
  participant T as Trip service
  participant M as Matching
  participant G as Geo index
  participant D as Driver
  R->>T: request ride (pickup, drop, type)
  T->>T: create trip REQUESTED (idempotency key)
  T->>M: find driver
  M->>G: candidates near pickup
  M->>M: rank by ETA, acceptance rate, fairness
  M->>M: lock driver (CAS: AVAILABLE → OFFERED)
  M->>D: offer (15s to accept)
  D-->>M: accept
  M->>T: assign driver → trip ACCEPTED, driver ON_TRIP
  T-->>R: driver details + live tracking
```

- **Exclusive assignment:** atomically flip the driver's state with a compare-and-set (Redis `WATCH`/Lua or a DB conditional update `WHERE status='AVAILABLE'`). If the driver declines/times out, release and offer to the next candidate.
- **Batch matching** (Uber uses this): collect requests for a few seconds in an area and solve an assignment problem to minimise total ETA instead of greedy per-request matching.
- Partition matching by **city/region** — each city's dispatch runs on its own shard; no cross-city coordination.

## 6. Trip state machine

```mermaid
stateDiagram-v2
  [*] --> REQUESTED
  REQUESTED --> ACCEPTED: driver accepts
  REQUESTED --> CANCELLED: rider cancels / no driver
  ACCEPTED --> ARRIVED: driver at pickup
  ARRIVED --> IN_PROGRESS: trip started
  IN_PROGRESS --> COMPLETED: drop-off
  ACCEPTED --> CANCELLED
  COMPLETED --> PAID: payment captured
```

Each transition is a conditional update (`WHERE state = expected`) + event (outbox) → notifications, billing, analytics.

## 7. ETA, pricing and surge

- **ETA:** road graph (OpenStreetMap-like) with live traffic speeds; contraction hierarchies or similar for fast shortest paths; ML correction on top.
- **Fare estimate:** base + per-km + per-minute × surge multiplier; quote locked for a few minutes (signed quote token).
- **Surge:** a streaming job counts supply (available drivers) vs demand (requests) per H3 cell per minute and publishes multipliers.

## 8. Payments and post-trip

Trip completed → fare computed from the actual route → payment authorised at request time, **captured** at completion (idempotent with trip id) → driver earnings ledger → ratings. See [[payment-system]].

## 9. Reliability and scale

- **Regional cells:** each city/region served by its own stack; a region outage affects only that region.
- Driver gateway reconnection with backoff; last known location in Redis.
- Redis geo index is a cache of truth that rebuilds within seconds from fresh updates.
- Trip service store: sharded SQL (by trip id or city) for transactional state changes.

> [!INTERVIEW] Stand-out points: **in-memory geo index with TTL (not a DB)**, **ETA-based ranking**, **atomic driver locking to avoid double assignment**, **city-sharded dispatch**, **trip state machine with conditional transitions**.
