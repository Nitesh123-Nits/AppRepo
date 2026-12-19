title: HLD Problems: Commerce, Payments, Storage and Infrastructure
blurb: Uber, Swiggy/Zomato, Amazon, payments, ticket booking, Google Drive, Dropbox, file upload, logging/monitoring and metrics, each answered with the full HLD framework and diagrams.
group: System Design Problems

> [!NOTE] Every design follows the [[hld-framework|HLD framework]]. Recurring deep dives here: **geo-indexing and matching** (Uber, Swiggy), **correctness under concurrency** (inventory, seats, payments: locks, conditional updates, idempotency, sagas) and **large-file handling** (chunking, presigned uploads, sync).

## Design Uber
id: hld-uber
level: Hard
time: 50
type: design
tags: hld, uber, location tracking, geospatial index, matching, surge, websockets
related: lld-cab-booking, hld-swiggy-zomato, consistent-hashing

### Quick
Drivers send **GPS updates every ~4 seconds** to a **location service** that keeps each driver's latest position in an in-memory **geospatial index** (geohash/H3 cells in Redis, sharded by city/cell). A ride request goes to the **matching service**, which queries nearby available drivers, ranks them by **ETA** (from a routing service), **offers the trip** to the best driver with a timeout, and on acceptance atomically marks the driver busy. Trip state lives in a **trip service** (strongly consistent DB); live location is streamed to the rider over **WebSockets**. **Pricing** (with surge computed per cell from supply/demand) and **payments** are separate services.

### Problem
Riders request rides; the system finds a nearby driver quickly, both see each other's live location, the trip is priced and paid automatically.

### Clarifying questions
- Scale? *100M monthly riders, 5M drivers, peak 1M active drivers, 20K ride requests/min at peak.*
- Products? *Standard and premium categories; pooling out of scope.*
- Matching goal? *Minimise pickup ETA; fair driver distribution later.*

### Functional requirements
- Drivers go online and stream location; riders see nearby cars.
- Request a ride with pickup/drop; get a fare estimate (with surge).
- Match to a driver who accepts; track the trip live; complete and pay; ratings.

### Non-functional requirements
- Matching within seconds; location freshness ≤ 5 s.
- A driver is never assigned two trips; trips/payments strongly consistent.
- High availability per city; degrade gracefully (e.g. without surge).

### Capacity estimation
- Location updates: 1M active drivers / 4 s = **250K writes/s**: in-memory index, not a disk database row per update.
- Ride requests: ~350/s peak; each needs a nearby search and ETA calls.
- Trips: ~20M/day; trip records ~2 KB → 40 GB/day.
- Location history for analytics: 250K/s × 50 bytes ≈ 1 TB/day to a data lake.

### API design
- Driver: WebSocket `location {lat, lng, heading, ts}`; `PUT /drivers/me/status {online|offline}`; `POST /offers/{id}/accept`.
- Rider: `POST /fare-estimate {pickup, drop, category}`; `POST /rides {pickup, drop, category, estimateId}` → `{rideId}`; WebSocket for trip updates.
- `POST /rides/{id}/cancel`, `POST /rides/{id}/complete`.

### Data model
- **driver_locations** (Redis, per city shard): geohash/H3 cell sets + `driver → {lat, lng, ts, status}`.
- **trips** (PostgreSQL/Spanner, sharded by city or trip id): `trip_id, rider, driver, status, pickup, drop, fare, surge, timestamps`.
- **drivers / riders** profiles (SQL); **ratings**; **location history** (data lake).
- **surge** per cell (Redis), recomputed every minute.

### High-level architecture
```mermaid
flowchart LR
    DA[Driver app] <-->|WebSocket| CG[Connection gateway]
    RA[Rider app] <-->|WebSocket + REST| CG
    CG --> LOC[Location service]
    LOC --> GEO[(Geo index<br/>Redis H3 cells, per city)]
    LOC --> K[[Kafka: location stream]]
    K --> DL[(Data lake)]
    K --> SURGE[Surge calculator] --> SG[(Surge per cell)]
    CG --> RS[Ride service]
    RS --> PR[Pricing service]
    PR --> SG
    RS --> MT[Matching service]
    MT --> GEO
    MT --> ETA[Routing / ETA service]
    MT --> DS[(Driver state<br/>available / busy)]
    RS --> TR[(Trips DB)]
    RS --> PAY[Payment service]
    RS --> NT[Notifications]
```

**Components**
- **Connection gateway**: WebSockets for drivers and riders; routes messages.
- **Location service**: validates updates, updates the geo index, streams to Kafka.
- **Matching service**: nearby search, ETA ranking, offer/accept protocol, atomic driver claim.
- **Ride/trip service**: trip lifecycle (state machine), persisted transactionally.
- **Pricing**: base fare + time/distance + surge per cell.
- **Payments**: charge on completion via a payment provider, idempotently.

### Request flows
```mermaid
sequenceDiagram
    participant R as Rider
    participant RS as Ride service
    participant M as Matching
    participant G as Geo index
    participant E as ETA service
    participant D as Driver app
    R->>RS: POST /rides (pickup, drop)
    RS->>RS: create trip REQUESTED
    RS->>M: find driver
    M->>G: available drivers in pickup cell + neighbours
    M->>E: ETAs for top 20 candidates
    M->>M: claim best driver (CAS available→offered)
    M->>D: offer (15 s timeout)
    alt accepted
        D->>M: accept
        M->>RS: assign driver
        RS-->>R: driver details, live location stream
    else timeout / decline
        M->>M: release, try next candidate
    end
```

### Deep dives
**1. Geospatial indexing**: a database `WHERE distance(...) < 2km` over a million moving rows is too slow. Map positions to **cells** (geohash prefixes or Uber's hexagonal **H3**). Each cell keeps a set of driver ids; a nearby search reads the pickup cell and its neighbours (k-ring). Updates move a driver between cell sets only when they cross a boundary. Shard by city/region so each shard's memory and write rate stay bounded.

**2. Matching and the "one driver, one trip" rule**: driver state `available → offered → on_trip` changes via an atomic compare-and-set (Redis Lua or a conditional DB update). Offers have timeouts; declines/timeouts release the driver and try the next candidate. Batch matching (matching several riders and drivers every second to minimise total ETA) improves global efficiency at peak.

**3. Surge pricing**: a stream job counts open requests and available drivers per cell per minute; the multiplier rises when demand/supply exceeds thresholds, with smoothing to avoid oscillation. The quoted fare is locked by an estimate id so the rider pays what they accepted.

**4. Trip consistency**: trips and payments are in a transactional store with a state machine; location data is ephemeral and eventually consistent. Payment on completion uses an idempotency key (trip id).

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Spatial partitioning (H3/geohash cells) | Geo index | O(1) nearby search instead of scanning drivers. |
| In-memory store for hot ephemeral data | Driver locations | 250K writes/s; old positions are worthless. |
| Compare-and-set state transitions | Driver availability | Prevents double assignment without global locks. |
| Event streaming | Location → surge, analytics | Real-time aggregates without loading the core path. |
| State machine | Trip lifecycle | Valid transitions only; auditable. |

### Scaling and caching
- Shard everything location-related by city; each city is largely independent, which also limits blast radius.
- ETA service caches road-graph computations; batch ETA requests.

### Failure scenarios
- **Geo shard failure** → replicas; drivers' next updates (4 s) repopulate a fresh index quickly.
- **Matching service failure** → requests retried; trip creation idempotent by client request id.
- **Driver app loses connection** → buffer locations on device; mark unavailable after missed heartbeats.
- **Payment failure** → trip completes, payment retried; rider flagged for outstanding dues.

### Trade-offs
- Nearest driver (fast, simple) vs batch global optimisation (better overall, slight delay).
- Freshness of locations vs write cost (update interval).
- Strong consistency only where needed (trips, payments, driver claim), eventual elsewhere.

### How to present it in the interview
1. Requirements; call out the location write rate and the double-assignment rule.
2. Estimates → in-memory geo index.
3. Architecture and the ride request flow.
4. Deep dives: geo cells, matching with offers and CAS, surge.
5. Failures and trade-offs.

### Follow-ups
- How do you show nearby cars before requesting? Query the geo index around the rider, return approximate positions (privacy) refreshed every few seconds.
- ETA accuracy? Road graph with live traffic from driver speeds; ML corrections per segment and time of day.

## Design Swiggy / Zomato (food delivery)
id: hld-swiggy-zomato
level: Hard
time: 50
type: design
tags: hld, food delivery, search, order orchestration, delivery assignment, saga, eta
related: lld-food-delivery, hld-uber, saga-pattern

### Quick
Three sub-systems. **Discovery**: restaurants and menus indexed in **Elasticsearch** with geo filters, serviceability (delivery radius) and ETA; menus cached. **Ordering**: cart → order service → payment → restaurant acceptance, orchestrated as a **saga** with compensations (refund if the restaurant rejects); order state is a strict state machine published as events. **Delivery**: partner locations in a geo index (like Uber), an **assignment service** that considers food-ready time and partner distance (and batching), and live tracking over WebSockets.

### Problem
Customers find nearby restaurants, order food, pay, and track delivery live; restaurants accept and prepare orders; delivery partners pick up and deliver.

### Clarifying questions
- Scale? *50M monthly users, 3M orders/day, peaks at lunch and dinner (5× average), 300K restaurants, 300K partners.*
- Payments? *Online and cash on delivery.*
- Features? *Search, ordering, tracking, ratings. Grocery/instant delivery out of scope.*

### Functional requirements
- Browse/search restaurants and dishes near a location; view menus with availability.
- Cart and checkout (single restaurant), payments, coupons.
- Restaurant accept/reject and status updates; partner assignment; live tracking; ratings.

### Non-functional requirements
- Search < 200 ms; order placement reliable (never lose a paid order).
- Accurate ETAs; scalable at meal-time peaks.
- Consistency: one order → one partner; payment and order state must agree.

### Capacity estimation
- Orders: 3M/day ≈ 35/s average, **~200/s at dinner peak**.
- Search/menu reads: ~100 reads per order → ~20K/s peak.
- Partner location updates: 300K active × every 5 s = **60K/s**.
- Order events: each order ~10 status changes → 2K events/s at peak.

### API design
- `GET /v1/restaurants?lat&lng&q&cuisine&sort=eta`
- `GET /v1/restaurants/{id}/menu`
- `POST /v1/cart/items`, `POST /v1/orders {cartId, addressId, paymentMethod, idempotencyKey}`
- `GET /v1/orders/{id}` + WebSocket for status and partner location.
- Restaurant: `POST /v1/orders/{id}/accept`, `/ready`. Partner: `/pickup`, `/deliver`.

### Data model
- **restaurants** (SQL) + search documents (Elasticsearch: geo point, cuisines, rating, open hours, avg prep time).
- **menus** (document store or SQL; cached in Redis by restaurant).
- **orders** (PostgreSQL sharded by city/order id): `order_id, customer, restaurant, items, amount, status, partner_id, timestamps`; **order_events** for audit.
- **partners**: profile (SQL), live location + availability (Redis geo index).
- **payments**: separate service and store.

### High-level architecture
```mermaid
flowchart LR
    CU[Customer app] --> GW[API gateway]
    GW --> SRCH[Search / discovery] --> ES[(Elasticsearch<br/>geo + text)]
    GW --> MENU[Menu service] --> MC[(Menu cache)]
    GW --> CART[Cart service] --> RC[(Redis carts)]
    GW --> ORD[Order service<br/>saga orchestrator]
    ORD --> ODB[(Orders DB)]
    ORD --> PAY[Payment service]
    ORD --> K[[Kafka: order events]]
    K --> REST[Restaurant service] <--> RA[Restaurant app]
    K --> ASG[Assignment service]
    ASG --> GEO[(Partner geo index)]
    ASG --> ETA[ETA service]
    PA[Partner app] -->|location| LOC[Location service] --> GEO
    K --> NOTIF[Notifications + live tracking]
    NOTIF <-->|WebSocket| CU
```

**Components**
- **Discovery**: geo + text search with filters (open now, delivers to my location), ranking by distance, rating, ETA, promotions.
- **Order service (saga orchestrator)**: create order → reserve payment → notify restaurant → await acceptance → assign partner → track → complete or compensate.
- **Restaurant service**: order queue for each restaurant tablet/app; accept/reject; prep-time estimates.
- **Assignment service**: chooses a partner considering partner ETA to restaurant vs food ready time.
- **Tracking**: partner locations pushed to the customer over WebSockets.

### Request flows
```mermaid
sequenceDiagram
    participant C as Customer
    participant O as Order service
    participant P as Payment
    participant R as Restaurant
    participant A as Assignment
    participant D as Partner
    C->>O: POST /orders (idempotency key)
    O->>O: order CREATED
    O->>P: authorize payment
    P-->>O: authorized
    O->>R: new order
    alt restaurant accepts
        R->>O: ACCEPTED (prep 18 min)
        O->>A: assign partner (ready at T+18)
        A->>D: offer
        D->>A: accept
        O-->>C: partner assigned, live tracking
        D->>O: PICKED_UP, DELIVERED
        O->>P: capture payment
    else rejects / timeout
        O->>P: void authorization (compensation)
        O-->>C: order cancelled, refund
    end
```

### Deep dives
**1. Order orchestration as a saga**: an order touches payment, restaurant and delivery, each with its own data. Distributed transactions (2PC) across them are impractical; a **saga** runs local steps and defines compensations (void/refund payment if the restaurant rejects; reassign partner if one cancels). The orchestrator persists state after each step so it can resume after crashes.

**2. Assignment timing**: assign too early and the partner waits at the restaurant; too late and food goes cold. Estimate prep time per restaurant/dish (historical data) and partner travel time, and dispatch so arrival ≈ food ready. **Batching**: one partner carrying two orders from the same area improves efficiency at peak.

**3. Serviceability and search**: each restaurant has a delivery polygon/radius; the search query filters by "address inside polygon" and "open now". Results cached per geohash cell for a minute because lunch-time queries repeat heavily.

**4. Peak load**: meal-time spikes; autoscale stateless services before known peaks; protect restaurants with order throttling when kitchens are overloaded (show longer ETAs or "busy").

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Saga (orchestration) + compensations | Order lifecycle | Consistency across services without 2PC. |
| State machine | Order status | Prevents invalid transitions; drives notifications. |
| Event-driven architecture | Order events | Restaurant, assignment, tracking, analytics react independently. |
| CQRS search index | Discovery | Geo + text queries need Elasticsearch, not the order DB. |
| Geo index + atomic claim | Partner assignment | Fast nearby search, one order per partner. |

### Scaling and caching
- Menu and restaurant data cached aggressively (changes rarely); availability toggles pushed as cache invalidations.
- Orders sharded by city; Kafka partitioned by order id to keep per-order event ordering.

### Failure scenarios
- **Payment succeeded but order service crashed** → saga state persisted; on restart it continues; reconciliation with payment provider.
- **Restaurant app offline** → auto-reject after timeout + refund, or call the restaurant.
- **Partner goes offline mid-delivery** → reassign; customer notified.

### Trade-offs
- Saga eventual consistency (short windows where payment is authorised but order not accepted) vs 2PC complexity.
- Assignment optimality vs speed.

### How to present it in the interview
1. Requirements; split discovery, ordering, delivery.
2. Architecture with the saga orchestrator and event bus.
3. Walk the order flow including the rejection path.
4. Deep dives: saga, assignment timing/batching, serviceability search.

### Follow-ups
- Cash on delivery? No payment step; partner collects cash; settlement ledger per partner.
- ETA shown on the restaurant list? Distance-based partner ETA + restaurant prep estimate, cached per cell and refreshed frequently.

## Design Amazon (e-commerce platform)
id: hld-amazon
level: Hard
time: 50
type: design
tags: hld, e-commerce, catalog, cart, checkout, inventory, orders, search, saga
related: db-schema-design-question, lld-shopping-cart, saga-pattern

### Quick
Split by domain into services: **catalogue** (product data, heavily cached, served via CDN for images), **search** (Elasticsearch), **cart** (Redis/DynamoDB per user), **pricing/promotions**, **inventory** (stock per warehouse with **reservations**), **order** (checkout orchestrated as a **saga**: reserve stock → authorise payment → create order → confirm, with compensations), **payment**, and **fulfilment/shipping**. Writes that must be correct (inventory, orders, payments) use transactional stores with idempotency; browse paths are read-optimised and eventually consistent. Flash sales use queues and pre-allocated stock.

### Problem
Design an e-commerce platform where customers browse and search a huge catalogue, add items to a cart, check out, pay, and track orders; sellers manage listings and stock.

### Clarifying questions
- Scale? *300M users, 500M products, 10M orders/day, Prime Day peaks at 10× normal.*
- Marketplace sellers? *Yes, multiple sellers per product.*
- Scope? *Browse, search, cart, checkout, orders. Recommendations and reviews briefly.*

### Functional requirements
- Product pages, search with filters, cart, checkout with payment, order history and tracking.
- Sellers list products and update stock/prices.

### Non-functional requirements
- Product pages < 200 ms; checkout highly reliable (never oversell, never double-charge).
- Browse/search highly available even if checkout degrades.
- Handle 10× peaks.

### Capacity estimation
- Orders: 10M/day ≈ 115/s average, **~1,500/s at peak**.
- Product page views: ~100 per order → 1B/day ≈ **12K/s**, peak 100K+/s.
- Catalogue: 500M products × 10 KB ≈ 5 TB metadata; images in object storage behind a CDN.

### API design
- `GET /v1/products/{id}`, `GET /v1/search?q&filters&page`
- `POST /v1/cart/items`, `GET /v1/cart`
- `POST /v1/checkout {cartVersion, addressId, paymentMethodId, idempotencyKey}` → `{orderId, status}`
- `GET /v1/orders/{id}`
- Seller: `PUT /v1/listings/{id}`, `PUT /v1/inventory/{sku} {warehouse, qty}`

### Data model
- **catalogue** (document store/DynamoDB): product, attributes, variants, images; **offers** per seller (price, condition).
- **search index** (Elasticsearch) built from catalogue change events.
- **cart** (DynamoDB/Redis by user_id).
- **inventory** (SQL): `(sku, warehouse) → on_hand, reserved` with conditional updates; **reservations** with expiry.
- **orders** (SQL sharded by customer): order, lines, status, totals; **order_events**.
- **payments** (own service, ledger).

### High-level architecture
```mermaid
flowchart LR
    U[Web / app] --> CDN[CDN: images, static]
    U --> GW[API gateway]
    GW --> CAT[Catalogue service] --> CDB[(Catalogue store)] 
    CAT --> CC[(Cache)]
    GW --> SR[Search service] --> ES[(Elasticsearch)]
    CDB -->|change events| IDX[Indexer] --> ES
    GW --> CART[Cart service] --> CTDB[(Cart store)]
    GW --> CO[Checkout / order service<br/>saga orchestrator]
    CO --> PRC[Pricing + promotions]
    CO --> INV[Inventory service] --> IDB[(Inventory DB)]
    CO --> PAY[Payment service]
    CO --> ODB[(Orders DB)]
    CO --> K[[Kafka: order events]]
    K --> FUL[Fulfilment / warehouse]
    K --> NOTIF[Notifications]
    K --> REC[Recommendations / analytics]
```

**Components**
- **Catalogue**: read-heavy, cached at multiple levels; seller updates flow through validation.
- **Search**: relevance + filters + facets; updated asynchronously from catalogue/price/stock events.
- **Cart**: per-user, highly available, merges guest carts.
- **Checkout/Order (orchestrator)**: runs the saga, guarantees idempotency.
- **Inventory**: reservations with expiry; source of truth for availability.
- **Fulfilment**: picks warehouse, ships, updates tracking.

### Request flows
```mermaid
sequenceDiagram
    participant U as Customer
    participant O as Checkout orchestrator
    participant P as Pricing
    participant I as Inventory
    participant Y as Payment
    participant D as Orders DB
    U->>O: POST /checkout (idempotencyKey)
    O->>P: final price (recompute, never trust client)
    O->>I: reserve all lines (TTL 15 min)
    I-->>O: reserved
    O->>Y: authorize amount
    alt payment ok
        O->>D: order CONFIRMED + outbox event
        O-->>U: order id
    else payment fails
        O->>I: release reservation (compensate)
        O-->>U: payment failed
    end
```

### Deep dives
**1. Never oversell**: inventory reservation is a conditional update `available >= qty` per (sku, warehouse) in a transaction. Reservations expire if checkout doesn't finish. For flash sales, put requests into a queue and/or pre-load stock counters into Redis with atomic decrement (Lua), then create orders asynchronously, so the database isn't hit by 100K concurrent writers on one row.

**2. Checkout saga and idempotency**: each step is idempotent (idempotency key per checkout), the orchestrator records progress, and failures trigger compensations. The order confirmation and its event are written together (transactional outbox) so downstream services never miss an order.

**3. Read path performance**: product pages assembled from many services (price, stock badge, reviews, recommendations) in parallel with timeouts; non-critical widgets degrade. Aggressive caching and CDN for images.

**4. Search index freshness**: price and stock changes stream into the index within seconds; the product page always shows authoritative price/stock from services (search results can be slightly stale).

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Domain microservices (bounded contexts) | Catalogue, cart, inventory, orders, payments | Independent scaling and ownership; browse isolated from checkout failures. |
| Saga + compensations | Checkout | Multi-service consistency without distributed transactions. |
| Transactional outbox | Order events | Reliable event publication with the DB write. |
| CQRS | Search index from catalogue events | Query-optimised read model. |
| Reservation with TTL | Inventory | Holds stock during payment without permanent locks. |
| Queue-based load levelling | Flash sales | Smooths extreme write spikes. |

### Scaling and caching
- Catalogue and product pages: multi-layer caching, read replicas, CDN.
- Orders sharded by customer id; inventory partitioned by SKU.
- Autoscale before planned peaks; load test.

### Failure scenarios
- **Payment provider slow** → circuit breaker, retry other provider, keep reservation until timeout.
- **Inventory service down** → checkout unavailable (correctness first) but browsing works.
- **Duplicate checkout clicks** → idempotency key returns the same order.

### Trade-offs
- Eventual consistency in search vs authoritative checks at checkout.
- Reserve at checkout (fewer oversell issues) vs at add-to-cart (locks stock for window-shoppers).

### How to present it in the interview
1. Requirements; separate browse (read-heavy) and checkout (correctness).
2. Service decomposition diagram.
3. Walk checkout saga with compensation.
4. Deep dives: inventory reservations, flash sales, outbox, read path.

### Follow-ups
- How do you handle multiple sellers for one product? Offers per seller; a "buy box" algorithm picks the default offer by price, rating and delivery speed.
- Order splitting across warehouses? Fulfilment service assigns lines to warehouses; one order, several shipments.

## Design a Payment System
id: hld-payment-system
level: Hard
time: 50
type: design
tags: hld, payments, idempotency, ledger, reconciliation, psp, double entry, outbox
related: lld-payment-gateway, idempotency, outbox-pattern, saga-pattern

### Quick
A **payment service** accepts payment requests with an **idempotency key**, records a payment in a **strongly consistent database** with a **state machine**, and calls external **payment service providers (PSPs)** through adapters with timeouts. Results (sync responses and async **webhooks**) update the state; every money movement writes **double-entry ledger** entries. Events go out through a **transactional outbox**. A daily **reconciliation** job compares internal records with PSP/bank settlement files and flags mismatches. Correctness beats latency everywhere.

### Problem
Design the payments platform for a large marketplace: customers pay by card/UPI/wallet, merchants/sellers get paid out, refunds are supported, and the books always balance.

### Clarifying questions
- Pay-in only or payouts too? *Both: collect from buyers, pay out to sellers.*
- Scale? *10M payments/day, peaks 10×.*
- Do we process cards ourselves? *No: we use PSPs (Stripe/Razorpay/Adyen); we don't store card numbers (tokenisation, PCI scope).*

### Functional requirements
- Create payment, handle redirects/3DS/UPI collect flows, capture, refund.
- Pay out to sellers on schedule; wallet/balance per seller.
- Status queries, merchant/buyer notifications, reports.

### Non-functional requirements
- **No double charges, no lost payments**; exactly-once *effect* via idempotency.
- Strong consistency for balances and ledger; full audit trail.
- High availability; graceful PSP failover; compliance (PCI DSS, data residency).

### Capacity estimation
- 10M/day ≈ 115/s average, **~1,200/s at peak**: modest QPS; the challenge is correctness, not scale.
- Ledger: 2–4 entries per payment → ~40M rows/day; 7-year retention → ~100B rows: partitioned tables/archival.

### API design
- `POST /v1/payments {idempotencyKey, orderId, amount, currency, method, customerId}` → `{paymentId, status, nextAction?}`
- `POST /v1/payments/{id}/capture`, `POST /v1/payments/{id}/refunds {amount, idempotencyKey}`
- `POST /v1/webhooks/{psp}` (signed callbacks)
- `GET /v1/payments/{id}`

### Data model
- **payments**: `payment_id, idempotency_key (unique per merchant), order_id, amount, currency, status, psp, psp_ref, version, created_at`.
- **payment_attempts**: each PSP call with request/response for audit.
- **ledger_entries** (append-only): `entry_id, txn_id, account_id, debit/credit, amount, currency, ts`; accounts like `buyer_clearing`, `psp_receivable`, `seller_payable`, `fees`.
- **outbox**: events to publish.
- **reconciliation_results**.

### High-level architecture
```mermaid
flowchart LR
    CK[Checkout / order service] --> PAPI[Payment API]
    PAPI --> PS[Payment service<br/>state machine]
    PS --> PDB[(Payments DB<br/>strongly consistent)]
    PS --> RT[PSP router]
    RT --> A1[Adapter: PSP 1]
    RT --> A2[Adapter: PSP 2]
    A1 --> PSP1[(External PSP)]
    A2 --> PSP2[(External PSP)]
    PSP1 -. webhooks .-> WH[Webhook handler] --> PS
    PS --> LED[Ledger service] --> LDB[(Ledger: double entry)]
    PDB --> OB[Outbox relay] --> K[[Kafka: payment events]]
    K --> ORD[Order service]
    K --> NOTIF[Notifications]
    PAYOUT[Payout scheduler] --> LED
    PAYOUT --> BANK[(Bank payout APIs)]
    REC[Reconciliation job] --> LDB
    REC --> SETT[(PSP / bank settlement files)]
```

**Components**
- **Payment service**: idempotency, state machine (CREATED → PENDING → AUTHORIZED → CAPTURED → REFUNDED / FAILED), PSP routing.
- **PSP adapters**: translate to each PSP's API, signatures, error codes.
- **Webhook handler**: verifies signatures, dedupes events, updates state (webhooks can arrive before the sync response or twice).
- **Ledger**: double-entry, immutable; balances derived from entries.
- **Outbox + Kafka**: reliable notification of other services.
- **Payouts**: aggregate seller payables and pay out via bank APIs.
- **Reconciliation**: daily matching of internal records with external settlement reports.

### Request flows
```mermaid
sequenceDiagram
    participant O as Order service
    participant P as Payment service
    participant DB as Payments DB
    participant PSP as PSP adapter
    participant L as Ledger
    O->>P: POST /payments (key K)
    P->>DB: insert payment(K) CREATED (unique key)
    Note over P,DB: duplicate K → return existing payment
    P->>PSP: authorize (timeout 10 s, idempotency key K)
    alt success
        PSP-->>P: authorized, ref
        P->>DB: status AUTHORIZED (version check)
    else timeout / unknown
        P->>DB: status PENDING
        P->>PSP: poll status later / await webhook
    end
    P->>L: on capture: debit psp_receivable, credit seller_payable + fees
    P->>DB: outbox event PaymentCaptured (same transaction)
```

### Deep dives
**1. Idempotency end to end**: unique constraint on `(merchant, idempotency_key)`; the same key returns the stored result. Pass our payment id as the idempotency key to the PSP too, so our retries don't create two charges there.

**2. Unknown outcomes**: a timeout doesn't mean failure. Mark PENDING, never blindly retry with a new key; query the PSP or wait for the webhook. A sweeper resolves stale PENDING payments.

**3. Double-entry ledger**: every movement is balanced debits and credits across accounts, so the ledger always sums to zero and balances are derivable. Mistakes are fixed with reversing entries, never edits.

**4. Reconciliation**: daily settlement files from PSPs/banks are matched against internal records by reference and amount; mismatches (missing, duplicate, amount differences) go to an operations queue. This catches bugs and provider issues that runtime checks miss.

**5. Consistency with orders**: the order service learns of payment results via outbox events (at-least-once, consumer dedupes), keeping both in sync without distributed transactions.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Idempotency keys | API and PSP calls | Retries never double-charge. |
| State machine with optimistic locking | Payment status | Concurrent webhook + sync response can't corrupt state. |
| Adapter + strategy routing | PSP integration | Multiple providers, failover, cost-based routing. |
| Double-entry ledger (append-only) | Accounting | Provably balanced books, auditability. |
| Transactional outbox | Events | Reliable publication with the state change. |
| Reconciliation (batch verification) | Daily | Detects silent errors across systems. |

### Scaling and caching
- Throughput is modest; scale for availability: multi-AZ database with synchronous standby, stateless services.
- Partition ledger by time/account for size; archive old partitions.
- No caching of balances for decisions (read from the source of truth).

### Failure scenarios
- **PSP outage** → route to backup PSP for new payments; pending ones resolved via polling.
- **Duplicate webhooks / out-of-order** → dedupe by event id; state machine ignores backward transitions.
- **DB failover** → synchronous replica ensures no committed payment is lost.
- **Bug double-crediting sellers** → reconciliation flags it; reversing ledger entries fix it.

### Trade-offs
- Latency vs correctness (synchronous replication, conditional updates).
- Building on PSPs (fast, reduced PCI scope) vs direct card network integration (cheaper at huge scale, very complex).

### How to present it in the interview
1. Requirements: correctness first; pay-ins, refunds, payouts.
2. Architecture with payment service, adapters, ledger, outbox, reconciliation.
3. Walk a payment with timeout handling.
4. Deep dives: idempotency, unknown outcomes, double entry, reconciliation.
5. Failures and trade-offs.

### Follow-ups
- How do you handle currency conversion? Ledger entries in both currencies with an FX account; rates locked at transaction time.
- How do you prevent fraud? A risk service scores payments before authorisation (velocity, device, history) with rules + ML, and can require extra authentication.

## Design a Ticket Booking System (BookMyShow / events)
id: hld-ticket-booking-system
level: Hard
time: 45
type: design
tags: hld, ticket booking, seat locking, waiting room, concurrency, redis, high demand
related: lld-bookmyshow, lld-movie-ticket-booking, sql-isolation-levels

### Quick
**Browse** (cities, events, shows, seat maps) is read-heavy and cached. **Booking** is the hard part: when a user selects seats, the **booking service** places a **temporary hold** (e.g. 10 minutes) using an atomic all-or-nothing operation (Redis `SET NX` with TTL per seat via Lua, or a conditional SQL update), then payment, then **confirm** in the database. For blockbuster on-sales, a **virtual waiting room** admits users at a controlled rate so the booking system isn't overwhelmed. Expired holds release automatically.

### Problem
Design a platform to book seats for movies and live events, including massive demand spikes when popular concerts go on sale.

### Clarifying questions
- Scale? *50M monthly users; normal 1K bookings/min; big concerts: 1M users trying to buy 50K seats within minutes.*
- Seat selection or best-available? *Both.*
- Hold time? *10 minutes.*

### Functional requirements
- Browse events/shows; view seat map with availability.
- Select seats → hold → pay → confirm; cancel/refund.
- Queue (waiting room) for high-demand on-sales.

### Non-functional requirements
- **Zero double bookings**; fairness during spikes.
- Seat map near-real-time; booking flow responsive under load.
- High availability of browsing even if booking is throttled.

### Capacity estimation
- Normal: ~20 bookings/s. On-sale spike: 1M users, 50K seats → ~200K seat-selection requests in the first minutes; seat-map reads ~100K/s.
- Seat inventory: shows × seats; a stadium show 50K seats × ~50 bytes = 2.5 MB: trivially fits in Redis per show.

### API design
- `GET /v1/events?city`, `GET /v1/shows/{id}/seats` (map + status)
- `POST /v1/shows/{id}/holds {seatIds[] | quantity+category, idempotencyKey}` → `{holdId, expiresAt, amount}`
- `POST /v1/holds/{id}/pay` → redirect to payment; `POST /v1/holds/{id}/confirm`
- Waiting room: `GET /v1/queue/{eventId}/status` → `{position, token?}`

### Data model
- **events, venues, shows** (SQL), **seat layouts** (per venue).
- **show_seats** (SQL): `(show_id, seat_id) → status (AVAILABLE, HELD, BOOKED), hold_id, hold_expires, booking_id, version`.
- **holds** (Redis for speed): `hold:{show}:{seat} = holdId` with TTL; plus `hold:{holdId}` → seats, user.
- **bookings** (SQL): `booking_id, user, show, seats, amount, status, payment_id`.

### High-level architecture
```mermaid
flowchart LR
    U[Users] --> CDN[CDN: static + cached event pages]
    U --> WR[Virtual waiting room<br/>admission tokens]
    WR --> GW[API gateway]
    GW --> BR[Browse service] --> CACHE[(Event / show cache)]
    BR --> EDB[(Events DB)]
    GW --> BK[Booking service]
    BK --> RH[(Redis: seat holds with TTL)]
    BK --> SDB[(Show seats + bookings DB)]
    BK --> PAY[Payment service]
    BK --> K[[Kafka: booking events]]
    K --> TIX[Ticket generation + email]
    K --> SMAP[Seat map updater] --> PUSH[WebSocket / SSE to viewers]
    SWEEP[Hold expiry sweeper] --> RH
    SWEEP --> SDB
```

**Components**
- **Waiting room**: issues queue positions; admits N users/minute with signed admission tokens checked by the gateway.
- **Booking service**: holds, payment orchestration, confirmation; enforces limits (max seats per user).
- **Redis holds**: atomic seat holds with TTL; fast and naturally expiring.
- **Database**: durable source of truth for bookings; final confirmation is transactional.
- **Seat map updater**: pushes availability changes to people viewing the map.

### Request flows
```mermaid
sequenceDiagram
    participant U as User
    participant B as Booking service
    participant R as Redis
    participant P as Payment
    participant D as DB
    U->>B: hold seats [A1, A2] (admission token ok)
    B->>R: Lua: all seats free? then SET each NX PX 600000 = holdId
    R-->>B: ok
    B-->>U: holdId, expires in 10 min, amount
    U->>B: pay(holdId)
    B->>P: charge (idempotency = holdId)
    P-->>B: success
    B->>D: tx: UPDATE show_seats SET BOOKED WHERE seat IN (...) AND status <> BOOKED, insert booking
    B->>R: verify hold still owned, then delete holds
    B-->>U: booking confirmed, tickets emailed
```

### Deep dives
**1. Seat holds without double booking**: the hold must be atomic across several seats. A Redis Lua script checks all requested seats and sets them only if all are free (with TTL), in one step. Confirmation in the database uses a conditional update and checks the affected row count equals the number of seats, which protects against any Redis anomaly. Pure-SQL alternative: `SELECT … FOR UPDATE` on the seat rows in a consistent order, or conditional updates with a version column.

**2. Handling an on-sale spike**: 1M users for 50K seats will overwhelm any booking DB. The **waiting room** randomises or orders arrivals and admits users at a rate the booking tier can handle; everyone else sees their position. Bot protection (CAPTCHA, device fingerprinting) and per-user limits keep it fair.

**3. Hold expiry and payment races**: if payment completes after the hold expired and someone else took the seat, the confirmation fails and the payment is refunded automatically. Keep holds slightly longer than the payment timeout, and pause the countdown display carefully.

**4. Seat map freshness**: serve maps from cache with a few seconds TTL and push deltas over WebSocket/SSE to viewers of a hot show, instead of everyone polling the database.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Reservation with TTL (soft lock) | Seat holds | Prevents others booking during payment without permanent locks. |
| Atomic multi-key script | Redis Lua | All-or-nothing holds across seats. |
| Optimistic/conditional update | Final DB confirmation | Correctness backstop at the source of truth. |
| Queue-based admission (waiting room) | On-sales | Protects the system and gives fairness. |
| Event-driven side effects | Tickets, emails, seat map | Keep the critical path short. |

### Scaling and caching
- Browse paths entirely cached; event pages on CDN.
- Booking tier sharded by show (a hot show is one Redis key space; very hot shows can partition by section).

### Failure scenarios
- **Redis failover** → small risk of lost holds; DB conditional confirmation prevents double booking; users may need to reselect.
- **Payment provider down** → holds expire; users retry later.
- **Waiting room overload** → it's static/edge-served (CDN workers), designed to absorb millions of connections.

### Trade-offs
- Redis speed vs database as the final arbiter (use both).
- Fairness (random queue admission) vs first-come-first-served (rewards bots).
- Hold length: longer = fewer payment failures, shorter = less seat hoarding.

### How to present it in the interview
1. Requirements; stress zero double booking and spikes.
2. Architecture with waiting room, booking service, Redis holds, DB.
3. Walk hold → pay → confirm.
4. Deep dives: atomic holds, waiting room, expiry races.

### Follow-ups
- Best-available allocation? Algorithm picks contiguous seats in the requested category, then holds them atomically like a manual selection.
- Resale/transfers? Ticket ownership records with transfer audit; seats remain BOOKED.

## Design Google Drive
id: hld-google-drive
level: Hard
time: 45
type: design
tags: hld, google drive, file storage, sharing, permissions, collaboration, search, metadata
related: hld-dropbox, object-storage, lld-file-storage

### Quick
Separate **metadata** from **content**. File bytes go to **object storage** (chunked, via presigned/resumable uploads); a **metadata service** stores the folder tree, versions, and **ACLs** in a strongly consistent, sharded database. **Sharing** adds ACL entries (user, group, link) evaluated with inheritance from parent folders, cached for speed. A **change log** per user feeds sync clients and notifications. Files are **indexed for search** (names, content via text extraction/OCR) asynchronously. Real-time co-editing of Docs is a separate collaboration service (operational transforms/CRDTs).

### Problem
Design a cloud drive where users store files and folders, share them with others with permissions, access them from any device, see version history and search across everything they can access.

### Clarifying questions
- Scale? *1B users, average 5 GB each, 100M daily active.*
- Real-time collaborative editing? *Out of scope beyond a mention; focus on files, sharing, search.*
- Sync clients? *Yes, desktop/mobile sync (see Dropbox for depth).*

### Functional requirements
- Upload/download files of any size; create folders; move/rename/delete (trash).
- Share files/folders with users, groups or link (viewer/commenter/editor).
- Version history; search; storage quotas.

### Non-functional requirements
- Durability (never lose data: 11 nines object storage + metadata replication).
- Permissions always correct (no leaks); consistent metadata.
- Fast listing and search; scale to exabytes.

### Capacity estimation
- Storage: 1B × 5 GB = **5 EB** (dedupe and compression reduce physical size).
- Metadata: 1B users × 5,000 files × 1 KB ≈ **5 PB** of metadata rows: needs a horizontally scalable metadata store (Spanner/Bigtable-class or sharded SQL).
- Ops: 100M DAU × 50 metadata ops ≈ 5B/day ≈ **60K/s**, peak ~200K/s.

### API design
- `POST /v1/files:upload` (resumable session) → `{uploadUrl}`; `PUT` chunks; finalize → file id.
- `GET /v1/files/{id}`, `GET /v1/files/{id}/content` (redirect to signed URL), `PATCH /v1/files/{id}` (rename/move).
- `GET /v1/folders/{id}/children?pageToken`
- `POST /v1/files/{id}/permissions {principal, role}`; `DELETE …/permissions/{pid}`
- `GET /v1/search?q=…`, `GET /v1/changes?since=token` (sync).

### Data model
- **files** (sharded by owner or file id): `file_id, name, parent_id, owner, mime, size, current_version, trashed, modified_at`.
- **versions**: `file_id, version, content_ref (chunk list or object key), size, author, ts`.
- **acl**: `resource_id, principal (user/group/anyone-with-link), role, inherited`.
- **changes**: per-user change log `(user_id, seq) → file_id, change type` for sync and activity.
- **search index**: per-user/ACL-aware index.

### High-level architecture
```mermaid
flowchart LR
    C[Web / desktop / mobile] --> GW[API gateway]
    GW --> META[Metadata service]
    META --> MDB[(Metadata DB<br/>tree, versions, ACLs)]
    META --> ACLC[(ACL cache)]
    GW --> UP[Upload service] --> OS[(Object storage<br/>chunks / blobs)]
    C -->|resumable chunks| OS
    OS --> CDN[CDN for downloads]
    META --> K[[Kafka: file events]]
    K --> IDX[Indexer: text extraction, OCR] --> ES[(Search index)]
    K --> CH[Change log service] --> CL[(Per-user change logs)]
    K --> NT[Notifications: shared with you]
    K --> TH[Thumbnail / preview workers] --> OS
    GW --> SS[Search service] --> ES
    SS --> ACLC
```

**Components**
- **Metadata service**: tree operations, versioning, quotas, permission checks.
- **Upload service**: resumable sessions, chunk verification, content hashing, then version commit in metadata.
- **ACL evaluation**: effective permission = explicit grants on the item ∪ inherited from ancestors, minus restrictions; cached and invalidated on changes.
- **Change log**: every metadata change appended to the logs of affected users (owner and sharers) for sync and activity feeds.
- **Indexer**: extracts text, builds ACL-aware search documents.

### Request flows
```mermaid
sequenceDiagram
    participant C as Client
    participant U as Upload service
    participant O as Object storage
    participant M as Metadata service
    participant K as Kafka
    C->>U: start resumable upload (name, parent, size)
    U->>M: check quota + edit permission on parent
    U-->>C: session URL
    loop chunks
        C->>O: PUT chunk (resumable offset)
    end
    C->>U: finalize (hash)
    U->>M: create file / new version (transaction)
    M->>K: FileCreated(fileId, parent, ACL scope)
    K-->>K: index, thumbnails, change logs, notifications
```

### Deep dives
**1. Permission model and inheritance**: storing ACLs only on folders and inheriting is space-efficient, but checking a deep file requires walking ancestors. Cache effective permissions per (user, folder) and invalidate on ACL or move changes. Moving a file between folders changes inherited permissions, so moves are permission-sensitive operations.

**2. Metadata at scale**: tree operations (move folder with 1M descendants) must not rewrite all descendants: store `parent_id` only, and resolve paths by walking up (cache paths). Shard by owner so most operations hit one shard; shared items are referenced across shards.

**3. Search with ACLs**: index documents carry principals with access; query filters by the user's identities (user id + groups). Group membership expansion can be large, so cache it.

**4. Versions and dedupe**: versions reference chunks (content-addressed) so unchanged chunks aren't stored twice; retention policies prune old versions.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Metadata/content separation | Metadata DB + object storage | Each scales and is optimised independently. |
| Content-addressed chunks | Versions | Dedupe, integrity checks, efficient versions. |
| Event-driven processing | Indexing, thumbnails, notifications | Upload latency unaffected by heavy work. |
| Change log per user | Sync and activity | Clients fetch only what changed since their token. |
| Cache with targeted invalidation | Effective ACLs | Fast permission checks without stale grants. |

### Scaling and caching
- Signed download URLs via CDN; thumbnails cached.
- Hot shared files (company-wide docs) cached at metadata and CDN layers.

### Failure scenarios
- **Upload interrupted** → resume session from last offset.
- **Indexer lag** → search slightly stale; metadata always correct.
- **ACL cache stale after revoke** → revoke publishes an invalidation event; short TTLs as a backstop; sensitive operations re-check the source of truth.

### Trade-offs
- Inherited ACLs (cheap storage, complex evaluation) vs materialised per-file ACLs (fast checks, expensive updates).
- Strongly consistent metadata (correctness) vs higher latency for writes.

### How to present it in the interview
1. Requirements: storage, sharing, search, versions.
2. Metadata vs content split; architecture.
3. Walk an upload and a share.
4. Deep dives: permission inheritance, metadata scale, ACL-aware search.

### Follow-ups
- Link sharing? A principal "anyone with link" plus an unguessable link token; optional domain restriction and expiry.
- Storage quotas? Track bytes per owner transactionally on version commit; shared files count against the owner.

## Design Dropbox (file sync)
id: hld-dropbox
level: Hard
time: 45
type: design
tags: hld, dropbox, file sync, chunking, deduplication, delta sync, notifications, conflicts
related: hld-google-drive, lld-file-storage, object-storage

### Quick
The **desktop client** watches a local folder, splits changed files into **chunks** (≈4 MB, content-defined), hashes them and asks the **metadata service** which chunks are missing; it uploads only those to **block storage** and then commits a new **file version** (list of chunk hashes). Other devices learn about changes through a **long-poll/notification service** and download only the chunks they don't have. Conflicts (two devices editing the same base version) produce a **conflicted copy**. Metadata is strongly consistent; blocks are immutable and deduplicated.

### Problem
Keep a folder synchronised across a user's devices and with collaborators, efficiently (minimal data transfer), reliably (never lose edits) and quickly.

### Clarifying questions
- Scale? *500M users, 100M daily active, average 1,000 files; peak file changes ~1M/min.*
- File sizes? *Up to tens of GB.*
- Offline edits? *Yes, sync when back online.*
- Shared folders? *Yes.*

### Functional requirements
- Detect local changes and upload; download remote changes; handle renames/moves/deletes.
- Version history; shared folders; selective sync.
- Conflict handling.

### Non-functional requirements
- Bandwidth efficiency (delta sync, dedupe, compression).
- No lost data; eventual consistency across devices within seconds.
- Scale to billions of files.

### Capacity estimation
- Change commits: ~1M/min ≈ **17K/s** metadata commits.
- Block uploads: if average change uploads 2 chunks of 4 MB → ~130 GB/s ingress at peak before dedupe: block storage and network are the bottleneck → dedupe and delta sync matter.
- Notifications: 100M connected devices holding long-polls.

### API design
- `POST /v1/blocks:check {hashes[]}` → `{missing[]}`
- `PUT /v1/blocks/{hash}` (to block storage via presigned URL)
- `POST /v1/files:commit {path/namespaceId, baseRevision, blockList, size}` → `{revision}` or `409 conflict`
- `GET /v1/delta?cursor` → list of changes + new cursor
- `GET /v1/notify?cursor` (long-poll: returns when something changed)

### Data model
- **namespaces** (a user's root or a shared folder) with a monotonically increasing **journal**: `(namespace_id, seq) → file path/id, revision, block list, op`.
- **files**: `file_id, namespace_id, path, latest_revision, size`.
- **blocks**: `hash → storage location, size, refcount` (object storage keyed by hash).
- **devices**: `device_id → cursor per namespace`.

### High-level architecture
```mermaid
flowchart LR
    D1[Desktop client A<br/>watcher, chunker, local DB] --> API[API / metadata service]
    D2[Laptop client B] --> API
    D1 -->|missing blocks only| BS[(Block storage<br/>content-addressed)]
    BS --> D2
    API --> MDB[(Metadata DB<br/>namespaces, journals, files)]
    API --> NS[Notification service<br/>long-poll / WebSocket]
    NS <-->|"changed!"| D2
    API --> K[[Change events]] --> NS
    K --> PREV[Previews, search, virus scan]
```

**Components**
- **Client**: file watcher, chunker (content-defined chunking with rolling hash), local index of known hashes, upload/download queues, conflict detection.
- **Metadata service**: block existence checks, commits with optimistic concurrency, journal per namespace, delta queries.
- **Block storage**: immutable chunks keyed by hash (S3 or custom), deduplicated across users or per user/namespace depending on privacy policy.
- **Notification service**: millions of idle long-polls; tells clients "namespace X changed" (not what), so they call delta.

### Request flows
```mermaid
sequenceDiagram
    participant A as Client A
    participant M as Metadata service
    participant B as Block storage
    participant N as Notification service
    participant C as Client B
    A->>A: detect change, chunk + hash (h1, h2, h3)
    A->>M: which of [h1,h2,h3] are missing?
    M-->>A: [h3]
    A->>B: PUT h3
    A->>M: commit(path, baseRev 7, [h1,h2,h3])
    M->>M: rev 8 if current is 7, else 409 conflict
    M->>N: namespace changed
    N-->>C: wake long-poll
    C->>M: delta(cursor)
    C->>B: GET missing blocks (h3)
    C->>C: rebuild file atomically (write temp, rename)
```

### Deep dives
**1. Delta sync and dedupe**: fixed-size chunks break when bytes are inserted near the start (every later chunk shifts). Content-defined chunking (boundaries chosen by a rolling hash of content) keeps unchanged regions as identical chunks, so editing a 1 GB file uploads only a few MB. Hash-based dedupe skips uploads of chunks the server already has.

**2. Consistency and conflicts**: commits carry the base revision; the server accepts only if it's still the latest (optimistic concurrency). If two devices edited offline, the second commit is rejected, and the client keeps both versions ("file (conflicted copy).txt") rather than silently losing data.

**3. Notifications at scale**: long-polling with a cursor means clients don't hammer the delta API; notification servers hold connections and subscribe to namespace change events. Shared folders notify every member's devices.

**4. Client-side reliability**: a local SQLite index of file states, atomic file replacement (download to temp then rename), retry queues, and careful handling of renames/moves to avoid re-uploading content.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Content-addressed storage | Blocks | Dedupe, immutability, integrity. |
| Optimistic concurrency (base revision) | Commits | Detects conflicting edits without locks. |
| Journal/change log + cursors | Delta sync | Each device catches up from where it left off. |
| Long-poll notification | Change awareness | Cheap push without per-device polling load. |
| Metadata/content split | Architecture | Different scaling and consistency needs. |

### Scaling and caching
- Metadata sharded by namespace; journals append-only.
- Block storage scaled horizontally; hot blocks (popular shared files) cached in CDN for downloads.

### Failure scenarios
- **Client crash mid-sync** → local index + idempotent block uploads; commit never happens until all blocks exist.
- **Metadata DB failover** → commits retried; journals consistent (strong consistency required).
- **Notification server failure** → clients reconnect elsewhere and call delta with their cursor; nothing missed.

### Trade-offs
- Global dedupe (max savings) vs privacy/security concerns (cross-user dedupe can leak existence of files): many systems dedupe per user or namespace.
- Strong metadata consistency vs latency.

### How to present it in the interview
1. Requirements focusing on bandwidth efficiency and conflicts.
2. Client + metadata + block storage + notification architecture.
3. Walk the upload/commit and the remote-device sync.
4. Deep dives: chunking/dedupe, conflict handling, notifications.

### Follow-ups
- LAN sync? Devices on the same network fetch blocks from each other first.
- Large file streaming without full download? Fetch blocks on demand (smart sync/placeholders).

## Design a File Upload Service
id: hld-file-upload-service
level: Medium
time: 40
type: design
tags: hld, file upload, presigned url, multipart, resumable, virus scan, object storage
related: object-storage, hld-youtube, hld-dropbox

### Quick
Clients never stream large files through app servers. The **upload API** authenticates, validates (type, size, quota) and returns **presigned URLs** for a **multipart/resumable upload** directly to **object storage**. After the client completes the upload, an **object-created event** triggers a **processing pipeline** (virus scan, content-type verification, thumbnails/transcoding, metadata extraction); only then is the file marked **AVAILABLE**. Downloads use short-lived signed URLs through a CDN. Incomplete uploads are cleaned up by lifecycle rules.

### Problem
Provide a reusable service that lets product features accept user uploads (profile photos, documents, videos up to several GB) safely and efficiently.

### Clarifying questions
- Sizes? *From KB images to 10 GB videos.*
- Volume? *5M uploads/day.*
- Security? *Scan for malware; private files by default.*
- Processing? *Thumbnails for images, optional transcoding for videos.*

### Functional requirements
- Initiate upload, upload (resumable, parallel parts), complete, get status.
- Validate type/size, scan, process, then make available.
- Download via secure, expiring links; delete.

### Non-functional requirements
- Servers don't proxy file bytes; resumable for unreliable mobile networks.
- No unscanned file ever served; scalable and cost-efficient.

### Capacity estimation
- 5M/day ≈ 60/s initiations; average 20 MB → **100 TB/day** ingress directly to object storage.
- Processing jobs: 60/s, bursty; video transcoding dominates compute.

### API design
- `POST /v1/uploads {fileName, contentType, size, purpose}` → `{uploadId, partSize, partUrls[] (presigned), expiresAt}`
- Client `PUT` each part to its URL (retry individually); `POST /v1/uploads/{id}/complete {parts: [{n, etag}]}`
- `GET /v1/files/{id}` → `{status: PROCESSING|AVAILABLE|REJECTED, metadata}`
- `GET /v1/files/{id}/download` → `302` signed URL

### Data model
- **uploads**: `upload_id, owner, purpose, declared_type, size, status (INITIATED, UPLOADED, PROCESSING, AVAILABLE, REJECTED), storage_key, created_at`.
- **files**: final metadata: real content type, dimensions/duration, checksum, derived renditions.
- Object storage keys: `quarantine/{uploadId}` → `clean/{fileId}`.

### High-level architecture
```mermaid
flowchart LR
    C[Client] -->|1 initiate| API[Upload API]
    API --> DB[(Uploads / files DB)]
    API -->|presign multipart| OS[(Object storage<br/>quarantine bucket)]
    C -->|2 PUT parts directly| OS
    C -->|3 complete| API
    OS -->|ObjectCreated event| Q[[Queue]]
    Q --> SCAN[Virus scan + type sniffing]
    SCAN -->|clean| PROC[Processors: thumbnails, transcode, metadata]
    SCAN -->|infected| REJ[Reject + delete + alert]
    PROC --> CLEAN[(Clean bucket)]
    PROC --> DB
    CLEAN --> CDN[CDN with signed URLs]
    C -->|download| API
    API -->|signed URL| CDN
```

**Components**
- **Upload API**: authorisation, quotas, purpose-specific rules (avatar ≤ 5 MB, image types only), presigning.
- **Quarantine bucket**: raw uploads can't be served.
- **Pipeline**: scan → verify real type (magic bytes, not the file extension) → process → move to clean bucket → mark AVAILABLE → emit event to the owning feature.
- **Download**: signed URLs scoped to one object with short expiry.

### Request flows
```mermaid
sequenceDiagram
    participant C as Client
    participant A as Upload API
    participant S as Object storage
    participant P as Pipeline
    C->>A: initiate (video.mp4, 2 GB)
    A-->>C: uploadId, 20 presigned part URLs (100 MB each)
    par parallel parts
        C->>S: PUT part 1..20 (retry failed parts only)
    end
    C->>A: complete(parts + etags)
    A->>S: complete multipart
    S-->>P: ObjectCreated
    P->>P: scan, sniff type, transcode
    P->>A: status AVAILABLE
    A-->>C: (poll or webhook) ready
```

### Deep dives
**1. Direct-to-storage uploads**: app servers would need enormous bandwidth and long-held connections to proxy uploads. Presigned URLs delegate the transfer to object storage while the API keeps control (scope, expiry, size limits via policy conditions).

**2. Resumability**: multipart parts are independent; on failure the client asks which parts succeeded (or tracks ETags) and resends only the rest. For tus-style protocols, the server stores the received offset.

**3. Security**: treat every upload as hostile: size limits in the presign policy, content sniffing, malware scanning, image re-encoding (strips exploits/metadata like GPS EXIF), no serving from the quarantine bucket, signed short-lived download URLs, and separate download domains to avoid XSS from user content.

**4. Cleanup**: lifecycle rules abort incomplete multipart uploads after a day and delete quarantined rejects; orphaned files (feature never referenced them) are garbage-collected.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Valet key (presigned URLs) | Upload/download | Clients access storage directly with scoped, temporary permission. |
| Pipes and filters | Processing pipeline | Independent, retryable stages; easy to add processors. |
| Quarantine / claim check | Buckets + status | Nothing unscanned is served; messages carry references, not bytes. |
| Event-driven processing | Object-created triggers | Decouples upload from heavy processing. |

### Scaling and caching
- Object storage and CDN scale automatically; pipeline workers autoscale on queue depth; video transcoding on a separate pool.

### Failure scenarios
- **Client disconnects** → resume parts; abandoned uploads expire.
- **Scanner backlog** → files stay PROCESSING; prioritise small files.
- **Processing failure** → retry with backoff, then REJECTED with reason.

### Trade-offs
- Synchronous scan before "upload complete" (simple UX, slow) vs async status (fast, needs polling/webhooks).
- Part size: larger parts = fewer requests, costlier retries.

### How to present it in the interview
1. Requirements: sizes, security, processing.
2. Presigned multipart flow and diagram.
3. Pipeline with quarantine and states.
4. Security and cleanup deep dives.

### Follow-ups
- How do you enforce a 5 MB limit if the client uploads directly? Presigned POST policies with `content-length-range`, verified again in the pipeline.
- Duplicate uploads? Client sends a hash; if it exists for that owner, link instead of uploading.

## Design a Logging and Monitoring Platform
id: hld-logging-monitoring
level: Hard
time: 45
type: design
tags: hld, logging, monitoring, elk, loki, kafka, alerting, observability
related: hld-metrics-collection, hld-observability, distributed-tracing

### Quick
**Agents** (Fluent Bit/Vector/OTel Collector) on every node tail logs, add metadata (service, pod, trace id) and ship batches to a **Kafka** buffer. **Processors** parse, enrich, redact secrets, and route to storage: a **hot tier** (Elasticsearch/OpenSearch or Loki with label indexes) for recent days, and cheap **object storage** for long retention. A **query service/UI** (Kibana/Grafana) searches logs; an **alerting engine** evaluates rules on logs and metrics and notifies on-call. The deep dives are ingestion buffering, indexing cost, multi-tenancy and retention tiers.

### Problem
Design a central platform that collects logs from thousands of services, lets engineers search them quickly during incidents, and raises alerts.

### Clarifying questions
- Volume? *5,000 services, 2 TB of logs/day (~1M lines/s at peak).*
- Retention? *7 days hot and searchable, 90 days in cheap storage, 1 year for audit logs.*
- Query latency? *Recent logs searchable within ~30 s; queries over 1 hour return in seconds.*

### Functional requirements
- Collect structured/unstructured logs with metadata; search/filter by service, level, trace id, text.
- Live tail; dashboards; alerts on patterns/rates.
- Access control per team; PII redaction.

### Non-functional requirements
- Ingestion must not lose logs during spikes or storage slowdowns; must not slow applications.
- Cost-efficient at TB/day scale.
- The platform must stay up during incidents (that's when it's needed most).

### Capacity estimation
- 2 TB/day ≈ 23 MB/s average, ~100 MB/s peak; ~1M lines/s peak.
- Hot storage: 7 days × 2 TB × (1.5 index overhead) × 2 replicas ≈ **42 TB** (Elasticsearch) or far less with Loki (indexes labels only).
- Cold: 90 days × 2 TB compressed ~5× ≈ 36 TB in object storage.

### API design
- Agents → Kafka (producer protocol) or OTLP/HTTP ingestion endpoint.
- Query: `GET /logs?query={service="orders"} |= "timeout"&from&to&limit` (LogQL-like) or Lucene queries.
- Alerts: `POST /alert-rules {query, condition, window, severity, route}`.

### Data model
- Log record: `timestamp, service, env, host/pod, level, trace_id, span_id, message, fields{}`.
- Elasticsearch: daily indices per tenant group, rollover by size, ILM policies (hot → warm → delete).
- Loki-style: streams identified by labels (service, env, level); chunks of compressed lines in object storage; small label index.

### High-level architecture
```mermaid
flowchart LR
    subgraph Nodes
      APP[Services write JSON logs to stdout] --> AG[Agent: Fluent Bit / OTel Collector<br/>batch, buffer on disk]
    end
    AG --> K[[Kafka: logs topics<br/>partitioned by service]]
    K --> PR[Stream processors<br/>parse, enrich, redact, route]
    PR --> HOT[(Hot store: OpenSearch / Loki<br/>7 days)]
    PR --> COLD[(Object storage<br/>compressed, 90 days)]
    PR --> AL[Alert evaluator]
    HOT --> Q[Query service / UI]
    COLD --> Q
    AL --> NOTIFY[PagerDuty / Slack]
    MET[(Metrics store)] --> AL
```

**Components**
- **Agents**: lightweight, buffer to local disk when the network is down, apply rate limits per container so one noisy service can't flood the pipeline.
- **Kafka**: absorbs spikes and decouples producers from storage speed; replayable for reprocessing.
- **Processors**: parse unstructured lines, add Kubernetes metadata, mask secrets/PII, drop debug noise, route by tenant/retention class.
- **Hot store**: fast search; **cold store**: cheap, queryable via slower engines (Loki chunks, Athena/Trino over Parquet).
- **Alerting**: log-based rules (error rate, specific exceptions) plus metric-based rules.

### Request flows
```mermaid
sequenceDiagram
    participant S as Service pod
    participant A as Agent
    participant K as Kafka
    participant P as Processor
    participant H as Hot store
    participant U as Engineer
    S->>A: stdout JSON line (trace_id=abc)
    A->>A: batch 1 MB / 1 s, compress
    A->>K: produce (retries, disk buffer)
    K->>P: consume
    P->>P: parse, enrich (pod, team), redact card numbers
    P->>H: bulk index
    U->>H: query service=orders AND trace_id=abc (last 1 h)
    H-->>U: matching lines in seconds
```

### Deep dives
**1. Never block the application**: apps log to stdout/files; the agent ships asynchronously. If the pipeline is down, agents buffer to disk; if the disk buffer fills, they drop the oldest debug logs first, never block the app.

**2. Indexing cost**: full-text indexing everything (Elasticsearch) is fast to query but expensive (CPU, storage 1–2× raw). Label-only indexing (Loki) is much cheaper; queries scan compressed chunks filtered by labels, which is fast enough when narrowed by service and time. Many platforms combine: Loki for most logs, Elasticsearch for security/audit search needs.

**3. Multi-tenancy and noisy neighbours**: per-team quotas on ingestion rate and query cost; separate indices or tenant labels; access control by team.

**4. Correlation**: structured logs with `trace_id` link to traces and metrics (exemplars), turning "find logs for this slow request" into a click.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Buffering with a durable log (Kafka) | Ingestion | Absorbs bursts, decouples producers from storage. |
| Sidecar/daemon agent | Collection | No logging logic in apps; uniform metadata. |
| Tiered storage (hot/cold) | Retention | Fast recent search, cheap long retention. |
| Backpressure + load shedding | Agents, processors | Platform survives spikes during incidents. |
| Pipes and filters | Processors | Parsing, enrichment, redaction as composable stages. |

### Scaling and caching
- Scale Kafka partitions and processors horizontally; scale hot store by shards per day.
- Cache frequent dashboard queries; downsample old data for aggregates.

### Failure scenarios
- **Hot store down** → Kafka retains data (e.g. 3 days); processors catch up afterwards.
- **Log storm** (a crash loop logging 100K lines/s) → per-source rate limits, sampling repeated lines.
- **Query of death** (huge time range regex) → query timeouts and cost limits.

### Trade-offs
- Full-text index (fast queries, costly) vs label index (cheap, slower ad-hoc search).
- Retention length vs cost; sampling vs completeness.

### How to present it in the interview
1. Requirements: volume, retention, latency, cost.
2. Pipeline: agent → Kafka → processors → hot/cold stores → query/alerts.
3. Walk ingestion and a trace-id query.
4. Deep dives: never block apps, indexing cost, noisy neighbours, correlation.

### Follow-ups
- How do you handle PII? Redaction rules in processors (regex/structured field masks), restricted access to sensitive indices, and short retention.
- Logs vs metrics for alerting? Prefer metrics (cheap, precise); use log-based alerts for specific error signatures.

## Design a Metrics Collection System
id: hld-metrics-collection
level: Hard
time: 45
type: design
tags: hld, metrics, prometheus, time series, cardinality, alerting, downsampling
related: hld-logging-monitoring, hld-observability

### Quick
Services expose metrics (counters, gauges, histograms) that are **scraped** (Prometheus pull) or **pushed** via OpenTelemetry collectors into a **time-series database** (Prometheus/Thanos/Mimir/VictoriaMetrics). Samples are stored as compressed **(series id → timestamp, value)** blocks; series are identified by **name + labels**, so **label cardinality** is the main scaling risk. A **query engine** (PromQL) powers dashboards; an **alert evaluator** runs rules and routes alerts. Old data is **downsampled** and moved to object storage for long retention.

### Problem
Design a system that collects metrics from tens of thousands of service instances and hosts, stores them efficiently, and supports dashboards and alerting.

### Clarifying questions
- Scale? *50K targets, each 2,000 series, scraped every 15 s → 100M active series.*
- Retention? *15 days at full resolution, 1 year downsampled.*
- Query needs? *Dashboards (seconds latency), alert rules every 30 s, ad-hoc investigation.*

### Functional requirements
- Collect counters, gauges, histograms with labels; store and query with aggregation functions.
- Dashboards, alert rules, notifications with routing/silencing.

### Non-functional requirements
- Ingest millions of samples/s; query recent data fast; highly available alerting.
- Cost-efficient storage; protection against cardinality explosions.

### Capacity estimation
- Samples: 100M series / 15 s ≈ **6.7M samples/s**.
- Storage: Gorilla-style compression ≈ 1.5 bytes/sample → 6.7M × 1.5 × 86,400 ≈ **870 GB/day** → 15 days ≈ 13 TB (+ replication).
- Index: 100M series × label sets: memory-heavy → sharding by series.

### API design
- Scrape: `GET /metrics` on each target (Prometheus text/OpenMetrics).
- Push: OTLP `POST /v1/metrics` to collectors; remote write to storage.
- Query: `GET /api/v1/query_range?query=rate(http_requests_total{service="orders",code=~"5.."}[5m])&start&end&step`
- Alert rules in config: `expr`, `for: 5m`, labels, annotations (runbook link).

### Data model
- **Series**: metric name + sorted labels → series id (hash).
- **Samples**: per series, compressed chunks (delta-of-delta timestamps, XOR-encoded floats) in 2-hour blocks.
- **Inverted index**: label=value → series ids (for selecting series by labels).
- **Blocks** compacted and uploaded to object storage for long-term retention; downsampled (5 min, 1 h) versions.

### High-level architecture
```mermaid
flowchart LR
    T1[Service instances<br/>/metrics endpoints] --> SC[Scrapers / OTel collectors<br/>sharded by target]
    T2[Hosts, k8s, DBs] --> SC
    SC -->|remote write| DIST[Distributor<br/>hash series → ingesters, limits]
    DIST --> ING1[Ingester shard 1<br/>in-memory head + WAL]
    DIST --> ING2[Ingester shard 2]
    ING1 -->|2 h blocks| OS[(Object storage<br/>blocks + downsampled)]
    ING2 --> OS
    QF[Query frontend<br/>split, cache, limits] --> QR[Queriers]
    QR --> ING1
    QR --> ING2
    QR --> SG[Store gateway] --> OS
    RULER[Rule evaluator] --> QR
    RULER --> AM[Alertmanager<br/>dedupe, group, route, silence]
    AM --> PAGE[PagerDuty / Slack / email]
    GRAF[Grafana dashboards] --> QF
```

**Components**
- **Scrapers/collectors**: discover targets (Kubernetes service discovery), scrape on interval, relabel/drop unwanted labels, forward.
- **Distributor**: validates, enforces per-tenant limits (series count, sample rate), hashes series to ingesters with replication factor 3.
- **Ingesters**: hold recent data in memory with a write-ahead log; cut immutable blocks every 2 hours to object storage.
- **Queriers + query frontend**: fan out to ingesters (recent) and store gateways (historical), merge; cache results; split long ranges.
- **Ruler + Alertmanager**: evaluate rules; dedupe, group and route alerts; silences and inhibitions.

### Request flows
```mermaid
sequenceDiagram
    participant S as Scraper
    participant T as Target
    participant D as Distributor
    participant I as Ingesters (RF=3)
    participant R as Ruler
    participant A as Alertmanager
    S->>T: GET /metrics (every 15 s)
    T-->>S: http_requests_total{route="/pay",code="500"} 1042 …
    S->>D: remote write batch
    D->>D: check tenant limits, hash series
    D->>I: write to 3 replicas (quorum ack)
    R->>I: evaluate rate(errors[5m]) / rate(requests[5m]) > 0.02
    R->>A: alert firing (for 5 min)
    A->>A: group by service, dedupe replicas
    A-->>A: route to orders on-call
```

### Deep dives
**1. Cardinality**: each unique label combination is a new series. A label like `user_id` or `request_id` turns one metric into millions of series and can bring the system down. Enforce limits at the distributor, drop/relabel high-cardinality labels at scrape time, and teach teams to put such data in logs/traces instead.

**2. Compression and storage layout**: time-series compression (delta-of-delta timestamps, XOR floats) stores samples in ~1–2 bytes. Recent data stays in memory for fast queries; older blocks are immutable files in object storage, compacted and downsampled.

**3. Pull vs push**: pull (Prometheus) makes target health visible (scrape failures) and controls load from the server side; push suits short-lived jobs and serverless (via a gateway or OTel). Large platforms combine: collectors scrape locally and push (remote write) centrally.

**4. Alerting quality**: alert on symptoms and SLO burn rates with `for:` durations to avoid flapping; group related alerts; include runbook links; run rule evaluation highly available with deduplication.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Sharding by series hash + replication | Ingesters | Horizontal write scaling and availability. |
| Write-ahead log + immutable blocks | Storage | Crash safety and cheap long-term storage. |
| Hot/cold tiering + downsampling | Retention | Fast recent queries, cheap history. |
| Admission control (limits) | Distributor | Protects the shared platform from one bad tenant. |
| Query fan-out/merge with caching | Queriers | Scales reads over large time ranges. |

### Scaling and caching
- Add ingesters/queriers horizontally; result caching for dashboards; recording rules precompute expensive aggregates.

### Failure scenarios
- **Ingester crash** → replicas cover; WAL replay on restart.
- **Object storage slow** → recent data still served from ingesters.
- **Cardinality explosion** → limits reject new series for that tenant; alert the owners.
- **Alertmanager partition** → clustered with gossip; duplicate notifications deduped.

### Trade-offs
- Resolution/retention vs cost.
- Pull vs push collection.
- Precise histograms (many buckets, more series) vs cost; native histograms reduce this.

### How to present it in the interview
1. Requirements and the series/sample estimates.
2. Data model (series = name + labels) and cardinality warning.
3. Architecture: collectors → distributor → ingesters → object storage; queriers; alerting.
4. Walk ingestion and an alert.
5. Deep dives: cardinality, compression, pull vs push, alert quality.

### Follow-ups
- Counters reset on restart? `rate()` handles resets by detecting decreases.
- How do you compute p99 latency across instances? Aggregate histogram buckets (`histogram_quantile` over summed buckets), never average per-instance p99s.
