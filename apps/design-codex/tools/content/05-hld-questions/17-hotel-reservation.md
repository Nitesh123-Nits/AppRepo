---
id: hotel-reservation
title: Design a Hotel Reservation System (Booking.com / Airbnb / MakeMyTrip)
level: Medium
companies: Booking.com, Airbnb, Expedia, MakeMyTrip, OYO, Amazon, Agoda
summary: Search availability across dates, reserve room types without overbooking, pricing, and payment holds.
---
## 1. Requirements

**Functional**
- Search hotels by location, dates, guests; view room types, prices and availability.
- Reserve a room type for a date range; cancel; hotel admins manage inventory and rates.
- Optional controlled **overbooking** (e.g. 10%) as hotels do.

**Non-functional**
- No overbooking beyond the allowed limit; reservations strongly consistent.
- Search can be slightly stale; booking must re-check.
- Read:write ≈ 100:1 or more (lots of browsing).

## 2. Key modelling insight

Guests book a **room type** (Deluxe King), not a specific room number; the room number is assigned at check-in. Track inventory per **(hotel, room_type, date)**.

```sql
room_type_inventory(
  hotel_id, room_type_id, date,
  total_rooms INT, total_reserved INT, version INT,
  PRIMARY KEY (hotel_id, room_type_id, date)
)
reservations(reservation_id PK, user_id, hotel_id, room_type_id, check_in, check_out,
             status, amount, idempotency_key UNIQUE, created_at)
rates(hotel_id, room_type_id, date, price)
```

5,000 hotels × 20 room types × 2 years of dates ≈ 73M rows — fits sharded SQL easily (shard by `hotel_id`).

## 3. High-level design

```mermaid
flowchart TB
  U[Users] --> GW[Gateway]
  GW --> SRCH[Search service]
  GW --> RES[Reservation service]
  GW --> HOT[Hotel/admin service]
  SRCH --> ES[(Search index: hotels + cached availability)]
  RES --> DB[(Inventory + reservations DB, sharded by hotel_id)]
  RES --> PAY[Payment service]
  HOT --> DB
  DB -- CDC --> K[[Kafka]] --> SRCH
```

## 4. Reserving without overbooking

For a stay of nights d1..dn, all dates must have capacity — in one transaction on the hotel's shard:

```sql
BEGIN;
UPDATE room_type_inventory
SET total_reserved = total_reserved + :rooms, version = version + 1
WHERE hotel_id = :h AND room_type_id = :rt AND date >= :checkIn AND date < :checkOut
  AND total_reserved + :rooms <= total_rooms * 1.10;      -- allowed overbooking factor
-- if updated rows != number of nights → ROLLBACK (some night full)
INSERT INTO reservations (…) VALUES (…);                 -- idempotency_key unique
COMMIT;
```

The conditional `WHERE` makes concurrent bookings safe (row locks during update serialise competing transactions per date row). Alternatives: optimistic locking on `version`, or `SELECT … FOR UPDATE` then check.

**Idempotency:** the reservation request carries an idempotency key (generated when the user lands on the checkout page) → a double-click or retry creates one reservation.

## 5. Payment flow

Reserve inventory first (status `PENDING`, expires in 15 min) → payment authorisation → status `CONFIRMED`. A sweeper releases expired pending reservations (decrement `total_reserved`). Pay-at-hotel bookings skip online payment but may need card guarantees.

## 6. Search and availability at scale

- Search queries hit a **search index** with hotel metadata, plus a **cached availability summary** per hotel/date updated via CDC events. Show "only 2 left" from cached data; **re-check at booking**.
- Cache rates and availability in Redis keyed by `(hotel, roomType, date)`.

## 7. Concurrency & scale notes

- Booking QPS is low (~tens to hundreds/s); contention concentrates on popular hotels on peak dates → per-row locking is fine.
- Shard by `hotel_id` so a booking transaction never spans shards.
- Microservices debate: keeping reservation + inventory in **one service/DB** avoids a distributed transaction for the core invariant — a good trade-off to state.

> [!INTERVIEW] Highlight the **per-date inventory counter model**, the **single-transaction conditional update across all nights**, **idempotency keys**, and **search from cache with re-check at booking**.
