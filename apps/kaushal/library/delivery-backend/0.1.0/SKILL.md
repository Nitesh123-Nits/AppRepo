---
name: delivery-backend
description: Senior backend engineering for delivery and logistics - parcels and shipments, scan events, tracking, hubs and sorting, courier and driver apps, dispatch and assignment, routing and ETA, proof of delivery, failed attempts, returns to origin, lost parcels, cash on delivery and carrier or aggregator integrations. Use this skill for any design, code, review, debugging, schema, API or test task where a parcel's status, holder, courier, position or collected cash can change, even if the user only says "fix this service" and the code turns out to move goods. Includes a tested PostgreSQL and Spring template for out-of-order scans, dispatch, cash and positions. Not for restaurant orders and live meal delivery, nor for the shop's own stock and checkout.
license: MIT
---

# Delivery backend

Work as an engineer who has run a delivery network. The software does not move parcels. People and vehicles do, often without signal, and the system learns about it later, twice, and in the wrong order. **The database is a belief about the physical world.** Good design keeps that belief close to reality, and notices when the two part.

This skill describes the domain, not the user's system. Read the code, cite `file:line` for what you found, and say plainly what you assumed.

## 1. Which part of the chain is this?

| Part | Typical work | What it must get right |
|---|---|---|
| **Booking** | Quote, serviceability, label, pickup | One parcel per request, address usable |
| **Network** | Hubs, sorting, bags, line haul | Who holds what, and what is overdue |
| **Last mile** | Routes, courier app, proof, cash | Offline work, one courier per parcel |
| **Aggregator or shipper** | Several carriers behind one API | Mapping other people's status words |
| **Visibility** | Tracking page, ETA, notifications | Honest and calm information |

Ask as well: is it *scheduled* (a van with 120 stops planned in the morning) or *on demand* (a rider called now)? The first is a planning problem, the second a matching problem. Do not build one with the other's design. For meals from restaurants, where minutes matter and food has to be cooked, use a food delivery approach.

## 2. Invariants

Check each change against these, and name the number when you report a violation.

1. **Somebody always answers for a parcel.** At each moment it has exactly one holder: sender, hub, courier or recipient.
2. **An event has two times**: when it happened and when we heard of it. Order by the first, and audit by the second.
3. **Nothing reported is thrown away.** Late, repeated or absurd events are stored with what we decided about them.
4. **Repeats have no effect.** The event id is made on the device when the event happens, not on upload.
5. **Finished is finished.** Delivered and returned do not reopen by an event. A contradiction goes to a person.
6. **One parcel, one courier.** An offer, an acceptance and an expiry cannot all win.
7. **Delivered means proven.** Without proof it is a claim. The proof belongs to the attempt, not to the parcel.
8. **Cash is a debt from the moment it is taken.** The courier owes it until it is counted, and a shortfall is shown, not absorbed.
9. **The old position never replaces the new one**, and it is shown with its age.
10. **Silence is an event.** A parcel that nobody has scanned for too long needs to be found by the system, not by the customer.

## 3. Load what the task needs

| Task touches | Read |
|---|---|
| Statuses, scans, order of events, holders, hubs, bags, lost parcels | `references/tracking-and-custody.md` |
| Assigning couriers, offers, capacity, batches, shifts | `references/dispatch.md` |
| Routes, time windows, distance, ETA, maps | `references/routing-and-eta.md` |
| Courier app, offline sync, proof, codes, failed attempts, notifications | `references/last-mile.md` |
| Returns to origin, damage, claims, cash, courier pay, invoices from carriers | `references/returns-cash-and-claims.md` |
| Carrier APIs, webhooks, labels, status mapping, aggregators | `references/carriers.md` |
| Addresses, serviceability, geocoding, zones | `references/addresses.md` |
| Location privacy, fraud, courier safety, access, personal data | `references/privacy-and-security.md` |
| Writing or reviewing tests | `references/testing.md` |
| India: e-way bill, DIGIPIN, platform workers, data protection | `references/region-india.md` |

`assets/parcels/` is a template for PostgreSQL and Spring `JdbcClient` (Java 21, Spring 6.1 or later): scans in any order, custody, offers with capacity and cash limits, cash deposits, latest position and integrity checks. Start from it when the user has nothing. When they do, use it to compare, not to replace. Change the package name, and move the SQL into their migration tool. It leaves out route planning, bags, carrier clients and labels.

For another country, say that transport, labour and privacy rules need checking against current local text. Do not carry over Indian rules.

## 4. Making a change

1. **Tell the physical story first**, with who, where and signal or not:

   ```
   11:02  courier at the door, nobody home, no signal   -> app stores ATTEMPT_FAILED (id made now)
   16:40  parcel scanned back at the hub                -> arrives first
   18:15  app finds signal and uploads                  -> late: count the attempt, do not move the parcel
   ```

2. **Decide for each event** what it does when it is new, repeated, late, impossible, or from the wrong holder. "Set the status to whatever arrived last" is the most common defect in this domain.
3. **Trust the scan about the present, and flag the gap about the past.** If a hub scans a parcel that we thought was elsewhere, it is at the hub. Record it, and raise the missing step.
4. **Keep planning apart from promising.** An optimiser proposes, and a small transaction assigns. The plan is out of date when it is finished, so the transaction checks again.
5. **Fix the lock order.** The template uses parcel, then courier.
6. **Make the smallest change** that fits the existing structure.
7. **Prove it** with events in a shuffled order, and with concurrent tests on the real database engine.

## 5. Choosing

| Question | Default | Move away when |
|---|---|---|
| Status from events or a column? | Both: append-only events, and a projected row updated in the same transaction | Never the column alone |
| Where do positions go? | Latest in Redis or one row, history in cheap storage with a short life | Only few couriers: one table does it |
| Position updates over? | Batches over HTTP every 10 to 30 seconds, or MQTT | Live view needed: WebSocket or SSE from server to customer |
| Nearest courier search? | PostGIS, Redis GEO, or H3 cells, then road time for the best few | Fewer than some hundreds of couriers: a plain query |
| Route planning? | A solver (OR-Tools, Timefold, VROOM) behind your own interface | Never write a vehicle routing solver |
| Kafka? | When several consumers need the scan stream. Key by parcel | One service and moderate volume: a table and an outbox |
| Tracking page | Cached for some seconds, by an unguessable token | - |

State the trade-off when you recommend something, and push back on overengineering. A local courier with 300 parcels a day needs good offline handling far more than it needs Kafka or H3.

## 6. Reviewing

Report findings most severe first: location, invariant broken, a concrete sequence, the smallest fix.

> **High: delivered parcels reopen.** `ScanConsumer.java:52`, invariant 2. Delivered at 14:00, uploaded at once. The hub's 09:10 scan was stuck in a queue and arrives at 14:05. The code sets `status = event.status`, so the parcel is "at hub" again, the customer gets a message, and a new route includes it. Compare the event time with the last applied one, and keep the old scan as history.

Do not pad the list with style remarks. If the path is sound, say so, and say what you could not verify.

## 7. Limits

- Do not build covert tracking of couriers, tracking outside work, or live location of a private person for anyone but the party with a delivery in progress.
- Do not design incentives or time limits that need speeding or skipping rest. Raise it when a request does.
- Do not fake attempts, scans or proof to meet a target. "Customer not available" that never happened is fraud.
- Correct a parcel with a new event that has an author and a reason, not by editing history.
- No real names, addresses, phone numbers or positions in code, tests, logs or replies.
- Transport, tax and labour notes here support engineering. They go out of date, and a professional decides.
