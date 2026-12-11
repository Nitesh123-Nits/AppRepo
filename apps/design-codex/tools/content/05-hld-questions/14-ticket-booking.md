---
id: ticket-booking
title: Design a Ticket Booking System (BookMyShow / Ticketmaster)
level: Hard
companies: BookMyShow, Amazon, Ticketmaster, Microsoft, Paytm, MakeMyTrip, Flipkart, Uber
summary: Browse shows, hold seats temporarily, pay and confirm without double booking — including flash-sale traffic for popular events.
---
## 1. Requirements

**Functional**
- Browse movies/events by city, theatres/venues, showtimes; view seat map with availability.
- Select seats → **temporary hold** (e.g. 10 minutes) → pay → booking confirmed with a ticket.
- Cancel/refund per policy.

**Non-functional**
- **No double booking** — strong consistency per seat.
- Seat map fairly fresh (seconds of staleness OK for browsing; correctness enforced at hold time).
- Handle spikes: a blockbuster/concert going live → millions of users in minutes.
- High availability for browsing; bookings must be durable.

## 2. API

```http
GET  /v1/shows?city=MUM&movieId=…&date=…
GET  /v1/shows/{showId}/seats                         → seat map + status
POST /v1/shows/{showId}/holds   {seatIds[]}           → 201 {holdId, expiresAt}   | 409 seats taken
POST /v1/bookings  {holdId, paymentMethod}  Idempotency-Key  → 202 {bookingId, status: PENDING_PAYMENT}
GET  /v1/bookings/{id}
```

## 3. Data model

```sql
shows(show_id PK, screen_id, movie_id, start_time, …)
show_seats(show_id, seat_id, status,        -- AVAILABLE | HELD | BOOKED
           hold_id NULL, hold_expires_at NULL, booking_id NULL, version,
           PRIMARY KEY (show_id, seat_id))
holds(hold_id PK, user_id, show_id, seat_ids, expires_at, status)
bookings(booking_id PK, user_id, show_id, seat_ids, amount, status, payment_ref, created_at)
```

Booking data is relational and transactional → **PostgreSQL/MySQL sharded by `show_id`** (all seats of a show on one shard → single-shard transactions).

## 4. High-level design

```mermaid
flowchart TB
  U[Users] --> CDN[CDN: posters, static]
  U --> WR[Virtual waiting room for hot events]
  WR --> GW[API gateway + rate limiting]
  GW --> CAT[Catalog / search service]
  GW --> INV[Seat inventory service]
  GW --> BK[Booking service]
  CAT --> ES[(Elasticsearch + cache)]
  INV --> SDB[(Show seats DB, sharded by show_id)]
  INV --> SC[(Redis: seat map cache)]
  BK --> SDB
  BK --> PAY[Payment service / gateway]
  BK --> K[[Kafka: booking events]]
  K --> TIX[Ticket + notification service]
  EXP[Hold expiry worker] --> SDB
```

## 5. Deep dive — holding seats without double booking

**Option A: atomic conditional update (recommended)**

```sql
UPDATE show_seats
SET status = 'HELD', hold_id = :holdId, hold_expires_at = now() + interval '10 minutes'
WHERE show_id = :showId AND seat_id = ANY(:seatIds)
  AND (status = 'AVAILABLE' OR (status = 'HELD' AND hold_expires_at < now()));
-- succeed only if rowcount == number of seats requested; otherwise rollback → 409
```

All seats in one transaction on one shard → all-or-nothing; the `WHERE` clause makes concurrent attempts safe without explicit locks (one wins, others update 0 rows).

**Option B: pessimistic** `SELECT … FOR UPDATE` on the seat rows, then update — fine too, more lock time.

**Option C: Redis** `SET seat:{show}:{seat} holdId NX EX 600` per seat (Lua for multiple seats) as the fast hold layer, with the DB as the system of record at confirmation. Faster under extreme contention; more moving parts.

### Hold expiry
- Holds carry `hold_expires_at`; seats are treated as available once expired (the `WHERE` above), so correctness doesn't depend on a cleanup job.
- A worker (or delayed queue) releases expired holds and updates the cache so the seat map shows them free.

## 6. Deep dive — payment and confirmation

```mermaid
sequenceDiagram
  participant U as User
  participant B as Booking service
  participant DB as Seats DB
  participant P as Payment gateway
  U->>B: POST /bookings {holdId} (Idempotency-Key)
  B->>DB: verify hold valid & owned by user
  B->>B: booking PENDING_PAYMENT
  B->>P: create payment (amount, bookingId)
  P-->>U: redirect / UPI collect
  P-->>B: webhook: payment SUCCESS (signed)
  B->>DB: txn: seats HELD(holdId) → BOOKED, booking CONFIRMED
  B-->>U: ticket (via event → notification)
```

Edge cases:
- **Payment succeeds after the hold expired** and someone else took the seats → automatic refund + apology (or extend holds while payment is in progress — set hold expiry slightly longer than the payment timeout).
- Duplicate webhooks → idempotent confirmation (`WHERE status = 'PENDING_PAYMENT'`).
- Reconciliation job with the payment provider for stuck PENDING bookings.

## 7. Deep dive — surviving a flash crowd

- **Virtual waiting room / queue:** admit users at a controlled rate (token issued at the edge), show queue position. Protects the inventory DB and gives fairness.
- **Cache the seat map** (Redis) and push updates (SSE/WebSocket) or poll every few seconds; the DB is only hit on holds.
- Rate-limit per user/IP; bot protection (CAPTCHA, device checks).
- Pre-scale for announced on-sale times; static content on CDN.
- Hot show = hot shard: isolate big events on dedicated shards; keep transactions short.

## 8. Other parts

- **Search/browse:** catalog in Elasticsearch, heavily cached; eventually consistent.
- **Seat availability counts** per show for listings: derived counters updated by events.
- **Tickets:** QR code with signed booking id; validated at venue offline-capable.

> [!INTERVIEW] The must-haves: **seat rows with status + conditional update in one shard transaction**, **TTL holds that are correct without cleanup**, **idempotent payment confirmation with refund on late payment**, and a **waiting room for flash crowds**.
