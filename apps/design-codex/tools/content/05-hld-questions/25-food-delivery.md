---
id: food-delivery
title: Design a Food Delivery App (Swiggy / Zomato / DoorDash)
level: Medium
companies: Swiggy, Zomato, DoorDash, Uber Eats, Zepto, Amazon, Flipkart
summary: Restaurant discovery, ordering and payment, restaurant acceptance, delivery partner assignment and live tracking.
---
## 1. Requirements

**Functional**
- Customers discover restaurants near them (serviceable area, ETA), browse menus, place orders and pay.
- Restaurants accept/reject and update preparation status; menu and availability management.
- Assign a delivery partner; live tracking of the partner; order status updates; ratings.

**Non-functional**
- Peak lunch/dinner spikes (5–10× average); city-level isolation.
- Order placement must be reliable (no lost or duplicate orders/charges).
- Discovery fast (< 300 ms) and roughly fresh (restaurant open/closed, item availability).

## 2. High-level design

```mermaid
flowchart TB
  CU[Customer app] --> GW[API gateway]
  RE[Restaurant app] --> GW
  DP[Delivery partner app] -->|location stream| LOC[Location service]
  GW --> DISC[Discovery service] --> ES[(Elasticsearch: restaurants, geo, cuisines)]
  GW --> MENU[Menu service] --> MC[(Menu DB + cache)]
  GW --> CART[Cart service]
  GW --> ORD[Order service: state machine] --> ODB[(Orders DB, sharded by city/order)]
  ORD --> PAY[Payment service]
  ORD --> K[[Kafka: order events]]
  K --> RNOT[Restaurant notification: push + tablet]
  K --> DISP[Dispatch service]
  DISP --> LOC
  LOC --> GEO[(Redis geo index: partners by H3 cell)]
  DISP --> ETA[ETA service: prep time + travel ML]
  K --> TRACK[Tracking / status push to customer]
```

## 3. Discovery

- Restaurants indexed with geo-point, serviceable polygon/radius, cuisines, ratings, price, open hours, current load.
- Query: `geo_distance` filter around the customer + serviceability + open now → rank by relevance, ETA, rating, personalisation, promotions.
- Cache results per (H3 cell, filters) for short TTLs during peaks.

## 4. Order lifecycle

```mermaid
stateDiagram-v2
  [*] --> CREATED
  CREATED --> PAID: payment success
  PAID --> ACCEPTED: restaurant accepts
  PAID --> CANCELLED: restaurant rejects / timeout → refund
  ACCEPTED --> PREPARING
  PREPARING --> READY_FOR_PICKUP
  ACCEPTED --> PARTNER_ASSIGNED: dispatch (can happen in parallel)
  READY_FOR_PICKUP --> PICKED_UP
  PICKED_UP --> DELIVERED
  DELIVERED --> [*]
```

- Order creation with idempotency key; price re-validated server-side; payment via [[payment-system]] patterns.
- Each transition = conditional update + outbox event → notifications and downstream services.
- Restaurant acceptance timeout (e.g. 60–90 s) → auto-cancel + refund.

## 5. Dispatch — assigning delivery partners

- Not just "nearest": optimise for **arrival at restaurant ≈ food ready time**. Inputs: predicted prep time, partner locations and current tasks, travel ETA, batching opportunities (two orders from the same restaurant/direction).
- Partners stream location every few seconds to the location service → Redis geo index (see [[geospatial-indexing]]).
- Dispatch runs per city/zone, in short batches (every few seconds) solving an assignment problem; offers go to partners with accept timeouts; atomic partner state changes (`AVAILABLE → OFFERED → ASSIGNED`) prevent double assignment — same pattern as [[uber]].

## 6. Live tracking

Partner app → location service → Kafka → tracking service pushes to the customer via WebSocket/SSE (or the app polls every few seconds); ETA recomputed periodically.

## 7. Menus and availability

- Menu service owns items, prices, variants; heavily cached; restaurants toggle item availability → cache invalidation event.
- Cart validation at checkout catches stale availability.

## 8. Peaks and resilience

- City-level sharding/cells so one city's surge doesn't affect others.
- Autoscale on predictable meal peaks; queue-based decoupling between order placement and downstream notifications.
- Degrade gracefully: hide non-critical widgets, widen ETAs, throttle new orders per restaurant ("busy" mode) when kitchens are overloaded.

> [!INTERVIEW] Highlight what's unique versus ride-hailing: **three-sided marketplace (customer, restaurant, partner), prep-time-aware dispatch and batching, restaurant acceptance with timeouts/refunds, and serviceability-aware discovery.**
