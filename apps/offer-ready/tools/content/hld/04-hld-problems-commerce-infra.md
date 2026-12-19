title: HLD Problems: Commerce, Mobility, Storage and Platforms
blurb: Uber, Swiggy/Zomato, Amazon, payments, ticket booking, Google Drive, Dropbox, file uploads, logging/monitoring and metrics.
group: System Design Problems

## Design Uber
id: hld-uber
level: Hard
time: 45
type: design
tags: hld, uber, location tracking, geospatial index, matching, surge
related: lld-cab-booking, hld-swiggy-zomato, consistent-hashing

### Quick
Drivers stream location every few seconds to a location service that keeps an in-memory **geospatial index** (H3/geohash cells) sharded by region. A ride request triggers the matching service to find nearby available drivers, rank by ETA, and offer sequentially with timeouts; the trip service runs the trip state machine; pricing computes fares and surge per cell; payments settle after the trip.

### Problem
Match riders with nearby drivers in real time and manage trips end to end.

### Functional requirements
- Driver location updates, request ride with ETA and fare estimate, matching, live tracking, trip lifecycle, payment, ratings, surge pricing.

### Non-functional requirements
- Match within seconds; location freshness ~5 s; no double assignment; high availability per city.

### Capacity estimation
- 5M active drivers × 1 update/4 s ≈ 1.25M location writes/s (in-memory, not to disk per update); 50K ride requests/min peak.

### API design
- Driver: `PUT /v1/drivers/me/location` (or a streaming connection); Rider: `POST /v1/rides {pickup, drop, product}`, `GET /v1/rides/{id}`; WebSocket for live trip updates.

### Database schema
- `trips(id, rider_id, driver_id, status, pickup, drop, fare, timestamps)`; `drivers(id, vehicle, status)`; in-memory cell → driver set; location history to a time-series/log store.

### Architecture
```mermaid
flowchart LR
    DRV[Driver app] --> LOC[Location service]
    LOC --> GEO[(In-memory geo index, sharded by city)]
    R[Rider app] --> API[API Gateway] --> MATCH[Matching service]
    MATCH --> GEO
    MATCH --> ETA[ETA / routing]
    MATCH --> TRIP[Trip service] --> TDB[(Trips DB)]
    API --> PRICE[Pricing + surge]
    TRIP --> PAY[Payments]
    LOC --> K[[Location stream]] --> SURGE[Supply/demand per cell]
```

### Components
- Location ingestion (UDP/HTTP2 streams), geo index, dispatch/matching, ETA, trip state machine, pricing/surge, notifications, payments.

### Data flow
Request → fare estimate → matching queries nearby cells → ranks by ETA → offers to driver (timeout 10–15 s) → atomically assigns (compare-and-set on driver status) → trip created → live locations pushed to rider.

### Scaling
- Partition by city/region (geo-sharding); location index in memory with replication; trip DB sharded by city or trip ID.

### Caching
- Driver state in memory; ETA results cached per cell pair briefly; surge multipliers per cell.

### Database selection
- In-memory/Redis geo for live locations; relational or distributed SQL for trips (consistency); Kafka for location streams.

### Failure scenarios
- Matching node failure → stateless retry; driver app offline → mark unavailable after missed heartbeats; double-accept prevented by atomic status change.

### Bottlenecks
- Location write volume (keep in memory, batch persistence), hot cells at airports/events.

### Trade-offs
- Nearest-first vs global optimisation (batch matching improves overall ETA at the cost of a few seconds' delay).

### Security
- Trip sharing with trusted contacts, fraud detection (GPS spoofing), PII minimisation in location history.

### Follow-ups
- Pool rides? (Matching over routes with detour constraints.)

## Design Swiggy / Zomato (food delivery)
id: hld-swiggy-zomato
level: Hard
time: 45
type: design
tags: hld, food delivery, search, order orchestration, delivery assignment
related: lld-food-delivery, hld-uber, saga-pattern

### Quick
Restaurant discovery (search + geo filters + ranking) → cart and order → an **order orchestration** saga (payment → restaurant acceptance → delivery assignment → pickup → delivery) with timeouts and compensations → delivery partner matching using live locations and batching → real-time tracking over WebSockets. Menu/availability caches keep browsing fast.

### Problem
Customers order food from nearby restaurants and get it delivered quickly.

### Functional requirements
- Browse/search restaurants and dishes by location, menus and availability, cart, place order, pay, restaurant accept/prepare, partner assignment, live tracking, ratings, refunds.

### Non-functional requirements
- Discovery < 300 ms; order placement highly available; accurate ETAs; consistency for payments and order state.

### Capacity estimation
- 2M orders/day, dinner peak ~150 orders/s; 20× more browse traffic; 300K active partners sending locations.

### API design
- `GET /v1/restaurants?lat=&lng=&q=`; `GET /v1/restaurants/{id}/menu`; `POST /v1/orders {cart, addressId, paymentMethod, idempotencyKey}`; `GET /v1/orders/{id}/track` (WebSocket).

### Database schema
- `restaurants(id, geo, cuisine, rating, open_hours)` + search index; `menu_items(restaurant_id, item_id, price, available)`; `orders(id, user_id, restaurant_id, status, amount, eta)`; `deliveries(order_id, partner_id, status)`.

### Architecture
```mermaid
flowchart LR
    C[Customer app] --> GW[API Gateway]
    GW --> DISC[Discovery: search + ranking] --> ES[(Search index)]
    GW --> ORD[Order service / orchestrator] --> ODB[(Orders DB)]
    ORD --> PAY[Payment service]
    ORD --> RST[Restaurant service] --> RAPP[Restaurant app]
    ORD --> DLV[Delivery assignment] --> GEO[(Partner geo index)]
    PARTNER[Partner app] --> LOC[Location service] --> GEO
    ORD --> K[[Order events]] --> NTF[Notifications + tracking]
```

### Components
- Discovery/search, menu service, cart, order orchestrator (saga), payments, restaurant integration, delivery assignment (batching, ETA), tracking, ratings.

### Data flow
Order placed (idempotent) → payment authorised → restaurant accepts (timeout → cancel + refund) → assignment started near expected ready time → pickup → delivery → capture payment → ratings.

### Scaling
- Geo-sharded discovery indexes per city; order service sharded by order ID; assignment per zone.

### Caching
- Menus and restaurant cards (invalidate on change), serviceability per area, ETAs.

### Database selection
- Relational for orders/payments; Elasticsearch for discovery; Redis geo/in-memory for partners.

### Failure scenarios
- Restaurant tablet offline → call/auto-reject; no partner available → extend ETA, incentives; payment gateway down → alternate provider.

### Bottlenecks
- Dinner peaks per city; partner supply during rain → surge fees, batching.

### Trade-offs
- Assign early (shorter waits, idle partners) vs late (better utilisation, risk of delay).

### Security
- PII (addresses, phone numbers) masked between parties, fraud checks on refunds.

### Follow-ups
- How do you predict food prep time? (Per-restaurant historical models with real-time load.)

## Design Amazon (e-commerce platform)
id: hld-amazon
level: Hard
time: 45
type: design
tags: hld, e-commerce, catalog, cart, checkout, inventory, orders
related: db-schema-design-question, lld-shopping-cart, saga-pattern

### Quick
Domain services: catalogue (read-heavy, cached, searchable), pricing, inventory (reservations per warehouse), cart (per user, highly available), checkout/order (saga across inventory, payment, fulfilment), payments, shipping, recommendations and reviews. Read paths lean on CDN, caches and search; write paths on transactional stores with idempotency.

### Problem
Let customers discover products, buy them reliably and track delivery at massive scale.

### Functional requirements
- Search/browse, product pages, cart, checkout, payments, order tracking, returns, reviews, recommendations, sellers listing items.

### Non-functional requirements
- Product pages < 200 ms; checkout correctness (no overselling, no double charges); availability especially during sales.

### Capacity estimation
- 300M users, 10M orders/day (~115/s, 10× on sale days); 1B page views/day (~12K/s).

### API design
- `GET /v1/search?q=`, `GET /v1/products/{id}`, `PUT /v1/cart/items`, `POST /v1/checkout {cartId, idempotencyKey}`, `GET /v1/orders/{id}`.

### Database schema
- Catalogue (document store), offers/prices per seller, inventory per SKU per warehouse, carts (KV, DynamoDB-style), orders + order_items (relational), payments, shipments.

### Architecture
```mermaid
flowchart LR
    C[Clients] --> CDN[CDN] --> GW[API Gateway]
    GW --> SRCH[Search] --> ES[(Search index)]
    GW --> CAT[Catalogue] --> CDB[(Catalogue store)]
    GW --> CART[Cart] --> KV[(Cart KV)]
    GW --> CHK[Checkout orchestrator]
    CHK --> INV[Inventory] --> IDB[(Inventory DB)]
    CHK --> PAY[Payments]
    CHK --> ORD[Orders] --> ODB[(Orders DB)]
    ORD --> K[[Order events]] --> FUL[Fulfilment + shipping]
    K --> REC[Recommendations / analytics]
```

### Components
- Product/catalogue, search, pricing and promotions, cart, checkout saga, inventory reservations with expiry, payments with idempotency, order management, fulfilment, notifications.

### Data flow
Checkout → validate cart and prices → reserve inventory → authorise payment → create order → emit event → fulfilment picks/ships → capture payment on shipment → notify.

### Scaling
- Service per domain with its own store; catalogue/search read replicas and caches; carts in an always-writable KV; queue-based fulfilment.

### Caching
- Product pages (fragment caching), prices with short TTL, search results for popular queries.

### Database selection
- Relational for orders/payments/inventory; KV for carts; document store for catalogue; search engine for discovery.

### Failure scenarios
- Payment failure → release reservation; inventory service slow → degrade to "available soon" messaging; sale-day spikes → queue checkout requests (virtual waiting room).

### Bottlenecks
- Hot SKUs during deals → reservation via queue or sharded counters, rate limits per user.

### Trade-offs
- Availability of carts (accept stale) vs strict consistency of inventory and payments.

### Security
- PCI-compliant payment tokenisation, fraud scoring, seller isolation, bot protection during sales.

### Follow-ups
- Design a flash sale with 10K units and 1M users (waiting room, token issuance, reservations with TTL).

## Design a Payment System
id: hld-payment-system
level: Hard
time: 45
type: design
tags: hld, payments, idempotency, ledger, reconciliation, psp
related: lld-payment-gateway, idempotency, outbox-pattern, saga-pattern

### Quick
A payment service accepts requests with idempotency keys, persists a payment state machine, calls payment service providers (PSPs) through adapters, and records every money movement in a **double-entry ledger**. Asynchronous webhooks and status polling resolve uncertain outcomes; daily **reconciliation** against PSP settlement files catches drift; events go out via the outbox.

### Problem
Process customer payments and merchant payouts correctly, exactly once in effect, with full auditability.

### Functional requirements
- Pay-in (cards, UPI, wallets), refunds, payouts, payment status, webhooks to merchants, multi-currency.

### Non-functional requirements
- Correctness over availability for money movement; no double charge/payout; strong audit trail; PCI DSS compliance.

### Capacity estimation
- 1K payments/s peak; ledger 2+ entries per movement; data retention ≥ 7–10 years.

### API design
- `POST /v1/payments {amount, currency, method, idempotencyKey}` → `{id, status, nextAction?}`; `POST /v1/payments/{id}/refunds`; webhooks `payment.succeeded`.

### Database schema
- `payments(id, merchant_id, amount, currency, status, psp, psp_ref, idempotency_key UNIQUE)`, `payment_events`, `ledger_entries(id, txn_id, account_id, direction, amount, currency, created_at)`, `idempotency_keys`, `outbox`.

### Architecture
```mermaid
flowchart LR
    M[Merchant / checkout] --> API[Payment API]
    API --> PS[Payment service] --> PDB[(Payments DB)]
    PS --> RT[Router] --> A1[PSP adapter A] --> PSPA[PSP A]
    RT --> A2[PSP adapter B] --> PSPB[PSP B]
    PSPA -. webhooks .-> WH[Webhook receiver] --> PS
    PS --> LED[Ledger service] --> LDB[(Ledger DB)]
    PS --> OB[(Outbox)] --> K[[Payment events]]
    REC[Reconciliation jobs] --> LDB
    REC --> FILES[PSP settlement files]
```

### Components
- API with idempotency, payment state machine, PSP router/adapters, tokenisation vault, ledger, webhook receiver, reconciliation, risk/fraud scoring, payout scheduler.

### Data flow
Request → idempotency check → create payment (PENDING) → risk check → PSP authorise (with PSP-level idempotency key) → update status → ledger entries → outbox event → merchant webhook. Unknown outcome (timeout) → stays PENDING; resolved via webhook/polling.

### Scaling
- Shard by merchant or payment ID; ledger append-only and partitioned by time/account; async processing for webhooks and payouts.

### Caching
- Minimal for money state (read from source of truth); cache routing rules, merchant configs.

### Database selection
- Relational with strong consistency (PostgreSQL/distributed SQL) for payments and ledger.

### Failure scenarios
- PSP timeout → never blindly retry without the PSP idempotency key; duplicate webhooks → idempotent handlers; ledger mismatch → reconciliation alert and manual review queue.

### Bottlenecks
- Hot merchant accounts in the ledger → sub-accounts or batched balance updates.

### Trade-offs
- Synchronous confirmation (simple UX) vs asynchronous (handles PSP latency/3-D Secure); single vs multiple PSPs (cost and resilience vs complexity).

### Security
- PCI scope reduction via tokenisation, encryption at rest, HSMs, least privilege, signed webhooks, audit logs, fraud detection.

### Follow-ups
- Explain how double-entry bookkeeping detects bugs. (Every transaction's entries sum to zero per currency; balances are derivable and verifiable.)

## Design a Ticket Booking System (BookMyShow / events)
id: hld-ticket-booking-system
level: Hard
time: 45
type: design
tags: hld, ticket booking, seat locking, waiting room, concurrency
related: lld-bookmyshow, lld-movie-ticket-booking, sql-isolation-levels

### Quick
Browse (cached, read-heavy) is separated from booking (consistent, write-contended). Seat selection creates **holds** with TTL using conditional updates on `show_seat` rows (or Redis with atomic scripts), payment confirms the hold into a booking, and expired holds are released. For hot on-sales (concerts), a **virtual waiting room** meters users into the booking flow.

### Problem
Sell seats for movies/events without double booking, even under extreme concurrency at on-sale time.

### Functional requirements
- Browse events/shows by city, seat map, hold seats, pay, confirm, cancel/refund, e-tickets.

### Non-functional requirements
- Zero double booking; holds released reliably; seat map fresh within seconds; survive 100× spikes.

### Capacity estimation
- Normal 500 bookings/min; blockbuster on-sale: 1M users for 50K seats within minutes.

### API design
- `GET /v1/shows/{id}/seats`; `POST /v1/holds {showId, seatIds}` → `{holdId, expiresAt}`; `POST /v1/bookings {holdId, paymentToken, idempotencyKey}`.

### Database schema
- `show_seats(show_id, seat_id, status, hold_id, hold_expires_at, version)` PK `(show_id, seat_id)`; `holds(id, user_id, show_id, expires_at)`; `bookings(id, hold_id UNIQUE, user_id, amount, status)`.

### Architecture
```mermaid
flowchart LR
    U[Users] --> WR[Waiting room / queue tokens]
    WR --> GW[API Gateway]
    GW --> BR[Browse service] --> CACHE[(Seat map cache)]
    GW --> HOLD[Hold service] --> DB[(Show seats DB)]
    GW --> BK[Booking service] --> PAY[Payments]
    BK --> DB
    SWEEP[Hold expiry sweeper] --> DB
    DB --> K[[Seat change events]] --> CACHE
```

### Components
- Waiting room, browse/seat map, hold service, booking service (saga with payment), expiry sweeper, ticket issuance, notification.

### Data flow
Hold: `UPDATE show_seats SET status='HELD', hold_id=?, hold_expires_at=now()+10m WHERE show_id=? AND seat_id IN (...) AND (status='AVAILABLE' OR hold_expires_at < now())` → success only if the row count equals the number of seats (else roll back). Book: verify hold → pay → mark BOOKED.

### Scaling
- Partition by show; cache seat maps with change events; waiting room protects the booking tier.

### Caching
- Event/show listings heavily cached; seat maps cached with short TTL and pushed updates.

### Database selection
- Relational with row-level locking/conditional updates (correctness first).

### Failure scenarios
- Payment success after hold expiry → re-check seats, else refund automatically; sweeper failure → expiry checked inline in conditional updates.

### Bottlenecks
- Single hot show row contention → per-seat rows, not a counter; short transactions.

### Trade-offs
- Holds improve UX but reduce availability for others (short TTLs); best-available assignment vs user seat choice.

### Security
- Bot protection and per-user limits (scalping), payment fraud checks.

### Follow-ups
- How does a waiting room work? (Issue signed queue tokens, admit N per second, validate tokens at the booking API.)

## Design Google Drive
id: hld-google-drive
level: Hard
time: 40
type: design
tags: hld, google drive, file storage, sharing, permissions, collaboration, search
related: hld-dropbox, object-storage, lld-file-storage

### Quick
Metadata service (files, folders, versions, ACLs) on a strongly consistent store; file content in object storage (chunked); sharing through ACL entries and link-sharing tokens checked on every access; search via a content/metadata index; collaborative documents handled by a separate real-time editing service (operational transform/CRDT) with a document model rather than file blobs.

### Problem
Store, organise, share and search files, with collaboration for native documents.

### Functional requirements
- Upload/download, folders, sharing (users, groups, link), roles (owner/editor/commenter/viewer), versions, trash, search (name and content), quotas, real-time co-editing of docs.

### Non-functional requirements
- Durable (no data loss), strongly consistent permissions, fast listing/search, global availability.

### Capacity estimation
- 1B users, average 5 GB → exabyte-scale storage; metadata billions of rows; heavy read of listings.

### API design
- `POST /v1/files` (resumable upload), `GET /v1/files/{id}`, `GET /v1/files?parent=`, `POST /v1/files/{id}/permissions`, `GET /v1/search?q=`.

### Database schema
- `files(id, owner, parent_id, name, mime, size, current_version, trashed)`, `versions(file_id, version, chunk_refs, size)`, `permissions(file_id, principal, role)` with inheritance from folders, `shares(link_token, file_id, role, expires_at)`.

### Architecture
```mermaid
flowchart LR
    C[Clients] --> GW[API Gateway]
    GW --> META[Metadata + ACL service] --> MDB[(Distributed SQL metadata)]
    GW --> UP[Upload/Download service] --> BLOB[(Object storage)]
    GW --> SRCH[Search] --> IDX[(Search index)]
    META --> K[[Change events]] --> IDXR[Indexer: text extraction] --> IDX
    GW --> COLLAB[Real-time collaboration service] --> DOCS[(Document store)]
```

### Components
- Metadata/ACL (permission inheritance and evaluation), upload/download (chunking, resumable), indexer (OCR/text extraction), collaboration (OT/CRDT + presence), quota service, sharing notifications.

### Data flow
Upload → chunks to storage → commit version in metadata (transaction) → index event → search; access → ACL check (cached with invalidation) → signed download URL.

### Scaling
- Shard metadata by owner/tenant; blobs in object storage across regions; permission checks cached.

### Caching
- Folder listings, ACL decisions (short TTL + invalidation on change), thumbnails via CDN.

### Database selection
- Distributed SQL (Spanner-like) for metadata and ACLs; object storage for blobs; inverted index for search.

### Failure scenarios
- Partial upload → resumable sessions; region failure → replicated metadata and blobs.

### Bottlenecks
- ACL inheritance evaluation for deep trees and widely shared folders → precomputed/materialised permissions.

### Trade-offs
- Inherited vs explicit permissions; real-time collaboration complexity vs file-level locking.

### Security
- Strong permission checks everywhere (including search results), encryption at rest, DLP, audit logs, link-sharing controls.

### Follow-ups
- How do you make search results respect permissions? (Filter by principal ACLs at query time, index ACL tokens per document.)

## Design Dropbox (file sync)
id: hld-dropbox
level: Hard
time: 40
type: design
tags: hld, dropbox, file sync, chunking, deduplication, delta sync
related: hld-google-drive, lld-file-storage, object-storage

### Quick
Desktop/mobile clients watch local folders, split files into chunks (≈4 MB, content hashes), upload only chunks the server doesn't have (dedupe + delta sync), then commit file metadata (list of chunk hashes) to a metadata service. Other devices learn about changes through a **notification channel** (long polling/WebSocket) plus a per-user **change journal** cursor, then download missing chunks. Conflicts produce "conflicted copy" files.

### Problem
Keep files in sync across devices efficiently and reliably.

### Functional requirements
- Sync folders across devices, offline edits, sharing, version history, selective sync, LAN sync.

### Non-functional requirements
- Minimal bandwidth, fast propagation (seconds), never lose data, handle huge numbers of small files.

### Capacity estimation
- 500M users, 100M daily active devices; change events ~1M/s at peak; chunk store at exabyte scale with dedupe savings.

### API design
- `POST /v1/chunks/check {hashes}` → missing; `PUT /v1/chunks/{hash}`; `POST /v1/files/commit {path, chunkHashes, baseRevision}`; `GET /v1/changes?cursor=` (long poll).

### Database schema
- `file_journal(namespace_id, seq, path, revision, chunk_hashes, deleted)`; `namespaces(id, owner)`; chunk index `chunks(hash, location, refcount)`.

### Architecture
```mermaid
flowchart LR
    D1[Device 1 client] --> BS[Block service] --> BLK[(Block storage)]
    D1 --> MS[Metadata service] --> MDB[(Metadata DB, sharded by namespace)]
    MS --> NS[Notification service]
    NS -. long poll / push .-> D2[Device 2 client]
    D2 --> MS
    D2 --> BS
```

### Components
- Client sync engine (watcher, chunker, local DB of state), block service (dedupe by hash), metadata service (journal per namespace, optimistic concurrency on revisions), notification service.

### Data flow
Edit → chunk + hash → check missing → upload missing chunks → commit with base revision → journal append → notify other devices → they fetch journal entries after their cursor → download missing chunks → apply.

### Scaling
- Metadata sharded by namespace; blocks in object storage; notification servers hold many idle connections.

### Caching
- Clients cache chunks locally (enables LAN sync and fast restores); hot metadata cached.

### Database selection
- Sharded relational (consistent journals) for metadata; object/block storage for chunks.

### Failure scenarios
- Concurrent edits → revision mismatch → conflicted copy; interrupted uploads → resume (chunks idempotent by hash).

### Bottlenecks
- Millions of tiny files → batch commits; notification fan-out for shared folders.

### Trade-offs
- Fixed vs content-defined chunking (CDC finds shifted content after inserts); client complexity vs bandwidth savings.

### Security
- Encryption in transit/at rest, per-namespace access checks, careful dedupe (cross-user dedupe can leak existence of files; scope it).

### Follow-ups
- Why a journal + cursor instead of pushing full state? (Efficient incremental sync and recovery after offline periods.)

## Design a File Upload Service
id: hld-file-upload-service
level: Medium
time: 35
type: design
tags: hld, file upload, presigned url, multipart, resumable, virus scan
related: object-storage, hld-youtube, hld-dropbox

### Quick
Clients request an upload session; the service returns **pre-signed multipart upload URLs** so bytes go straight to object storage (not through app servers). On completion, an event triggers validation (type sniffing, size, checksum), virus scanning and processing (thumbnails, transcoding); metadata moves PENDING → READY or REJECTED. Resumable uploads retry only failed parts.

### Problem
Accept large, unreliable uploads (up to GBs) from web/mobile safely and efficiently.

### Functional requirements
- Initiate upload, upload parts in parallel, resume, complete, status, post-processing, quotas.

### Non-functional requirements
- No upload traffic through app servers, resumability, security scanning before files are served, cost control.

### Capacity estimation
- 1M uploads/day, average 20 MB → 20 TB/day; peak 100 concurrent uploads per second.

### API design
- `POST /v1/uploads {fileName, size, contentType, checksum}` → `{uploadId, partUrls[]}`; `POST /v1/uploads/{id}/complete {parts[]}`; `GET /v1/uploads/{id}`.

### Database schema
- `uploads(id, user_id, storage_key, size, checksum, status, created_at)`; `upload_parts(upload_id, part_no, etag)` (optional).

### Architecture
```mermaid
flowchart LR
    C[Client] --> API[Upload API] --> DB[(Uploads DB)]
    API --> S3[(Object storage)]
    C -->|pre-signed part PUTs| S3
    S3 --> EV[[Object created events]] --> PROC[Validation + AV scan + processing]
    PROC --> DB
    PROC --> CLEAN[(Quarantine bucket)]
```

### Components
- Upload API (sessions, quotas, signing), object storage, event-driven processors, metadata DB, cleanup job for abandoned uploads (lifecycle rule to abort incomplete multipart uploads).

### Data flow
Initiate → signed URLs → parallel part uploads → complete → storage event → scan/validate → READY → downstream consumers notified.

### Scaling
- App servers only sign and track metadata; storage and processors scale independently.

### Caching
- Not much; serve processed outputs via CDN.

### Database selection
- Relational/KV for upload metadata; object storage for bytes.

### Failure scenarios
- Client disconnects → resume missing parts; processor failure → retry from event with idempotency; checksum mismatch → reject.

### Bottlenecks
- Processing backlog during spikes → queue + autoscaling workers.

### Trade-offs
- Direct-to-storage (efficient, less control) vs proxying (control, costly); scanning delays availability.

### Security
- Short-lived signed URLs scoped to one key, content-type validation by magic bytes, AV scanning, private buckets, size limits.

### Follow-ups
- How do you prevent users from overwriting others' files? (Server-chosen keys, per-session signatures.)

## Design a Logging and Monitoring Platform
id: hld-logging-monitoring
level: Hard
time: 40
type: design
tags: hld, logging, monitoring, elk, loki, kafka, alerting
related: hld-metrics-collection, observability-micrometer-otel, distributed-tracing

### Quick
Agents (Fluent Bit/OTel Collector) on every node ship structured logs to a buffer (Kafka), stream processors parse/enrich/redact and write to a log store indexed for search (Elasticsearch/OpenSearch, or Loki indexing only labels with chunks in object storage); hot/warm/cold tiers control cost; alerting rules run on logs and metrics; dashboards and trace links tie them together.

### Problem
Collect, search and alert on logs from thousands of services, cost-effectively.

### Functional requirements
- Ingest from many sources, full-text/label search, retention per tenant, alerts on patterns, correlation with traces, access control.

### Non-functional requirements
- Ingest 1M+ lines/s, search recent logs in seconds, no loss during spikes (buffering), PII protection.

### Capacity estimation
- 1M lines/s × 500 B = 500 MB/s ≈ 43 TB/day raw; compression 5–10×; 30-day hot retention.

### API design
- Ingest via agent protocols (OTLP, syslog); query API `GET /v1/logs?query=&from=&to=`; alert rule CRUD.

### Database schema
- Log records `{ts, service, env, level, trace_id, message, attributes}`; index by time + labels; tenant partitions.

### Architecture
```mermaid
flowchart LR
    APP[Services] --> AG[Node agents / OTel Collector]
    AG --> K[[Kafka buffer]]
    K --> PR[Stream processing: parse, enrich, redact, sample]
    PR --> HOT[(Hot store: OpenSearch or Loki)]
    HOT --> COLD[(Object storage archive)]
    UI[Grafana / Kibana] --> HOT
    AL[Alerting] --> HOT
```

### Components
- Agents with backpressure and local disk buffers, Kafka, processors (redaction, routing, sampling of debug logs), storage tiers, query layer, alert manager.

### Data flow
Emit structured JSON → agent tail → Kafka → processing → index/store → query/alerts; archived to object storage after N days.

### Scaling
- Partition Kafka by service; scale indexers horizontally; time-based indices with rollover; Loki-style label indexes keep costs low.

### Caching
- Query result caching for dashboards, recent chunk caches.

### Database selection
- Inverted index stores for full-text (expensive), label-indexed chunk stores (cheaper), object storage for archive.

### Failure scenarios
- Storage slow → Kafka absorbs; agents buffer to disk; drop DEBUG under pressure, never ERROR.

### Bottlenecks
- High-cardinality labels, unbounded log volume from a noisy service → quotas per team.

### Trade-offs
- Full-text indexing (fast search, cost) vs label-only indexing (cheap, grep at query time).

### Security
- PII redaction at ingest, RBAC per team/tenant, audit of log access, encryption.

### Follow-ups
- How would you alert on "error rate in logs > X" efficiently? (Derive metrics from logs in the stream processor.)

## Design a Metrics Collection System
id: hld-metrics-collection
level: Hard
time: 40
type: design
tags: hld, metrics, prometheus, time series, cardinality, alerting, downsampling
related: hld-logging-monitoring, observability-micrometer-otel

### Quick
Services expose counters/gauges/histograms; collectors scrape (Prometheus pull) or receive pushes (OTLP), write to a horizontally scalable **time-series database** (Prometheus + Thanos/Mimir/Cortex, M3, VictoriaMetrics) that compresses samples (delta-of-delta timestamps, XOR values), downsamples old data, and serves PromQL queries for dashboards and alert rules evaluated continuously.

### Problem
Collect and query billions of metric samples for dashboards and alerting.

### Functional requirements
- Ingest metrics with labels, query aggregates over time, dashboards, alert rules with notifications, long-term retention.

### Non-functional requirements
- Ingest millions of samples/s, query recent data fast, alert evaluation reliable, bounded cardinality.

### Capacity estimation
- 50K pods × 2K series = 100M active series; 15 s scrape → ~6.7M samples/s; ~1.5 bytes/sample compressed ≈ 870 GB/day.

### API design
- Scrape endpoint `/metrics` (Prometheus format) or OTLP push; query `GET /api/v1/query_range?query=...`; alert rules as config.

### Database schema
- Series identified by metric name + label set → ID; samples `(series_id, ts, value)` in time-partitioned blocks; inverted index label → series IDs.

### Architecture
```mermaid
flowchart LR
    SVC[Services /metrics] --> SCR[Scrapers / agents]
    SCR --> DIST[Distributors: hash series]
    DIST --> ING[Ingesters: in-memory + WAL]
    ING --> OBJ[(Object storage blocks)]
    Q[Query frontend + queriers] --> ING
    Q --> OBJ
    RULE[Ruler: alert rules] --> Q
    RULE --> AM[Alertmanager] --> PAGE[PagerDuty / Slack]
```

### Components
- Scrapers, distributors (replication factor 3), ingesters (recent data), compactor (downsampling), queriers with caching, ruler, Alertmanager (grouping, dedupe, silencing).

### Data flow
Scrape → distribute by series hash → ingest with WAL → flush 2 h blocks to object storage → compaction/downsampling → queries merge in-memory + stored blocks.

### Scaling
- Shard by series; tenants isolated; query splitting by time and caching.

### Caching
- Query results and index lookups in the query frontend.

### Database selection
- Purpose-built TSDB; object storage for long-term blocks.

### Failure scenarios
- Ingester crash → WAL replay and replicas; scrape target down → `up == 0` alerts; alert pipeline failure → watchdog "dead man's switch" alert.

### Bottlenecks
- **Cardinality explosion** (user IDs or URLs as labels) → limits per tenant, relabeling, recording rules.

### Trade-offs
- Pull (simple discovery, knows targets' health) vs push (short-lived jobs, firewalls); resolution vs storage cost.

### Security
- Auth on query APIs, tenant isolation, no secrets/PII in labels.

### Follow-ups
- How do histograms compute p99 across instances? (Sum bucket counters, then `histogram_quantile`; native histograms improve accuracy.)
