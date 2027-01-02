# Flash sales

## Do the arithmetic first

50,000 people, 500 phones. 49,500 of them must get a fast, honest "sold out". The database has to do 500 successful reservations, which is nothing. The problem is the *refusals* and the reads. So put cheap refusals in front, and keep the truth where it is.

Measure what one stock row does in your setup before designing around it. The limit is about 1 / (time the row lock is held). With 2 ms from the update to the commit, that is roughly 500 a second. The first optimisation is therefore to **shorten the transaction**: update the hot row last if the lock order allows, and never hold it across a network call.

## Layers

```mermaid
flowchart LR
    U[Buyers] --> C[CDN: page, sale state]
    C --> W[Waiting room or rate limit]
    W --> G[Gate: Redis counter]
    G -- no token --> S[Sold out]
    G -- token --> R[(Reservation in SQL)]
    R -- zero rows --> S
    R --> P[Payment with expiry]
    P -- expired --> G
```

1. **CDN.** The product page is static, and the sale opens by *server* time.
2. **Waiting room.** Admits at the rate checkout can handle. Random order among those who were there at the start is fairer than the fastest network, and less attractive to bots.
3. **Gate.** An atomic counter (a Lua script, or `DECR` with compensation) lets through a little more than the stock, for example 1.2 times. It refuses the rest without touching SQL.
4. **SQL** decides. If Redis loses its data or counts wrongly, you turn away too many or too few, but you never oversell.
5. **Payment expiry** gives units back to the pool. Say how: "a few may come back", or a waiting list.

Add layers only as far as the numbers require. Many sales need only 1 and 4.

## When one row is really too slow

- **Buckets**: split 5,000 units into 10 rows and choose one by hash. When it is empty, try the others. Near the end buyers walk through several buckets, and that is the price.
- **Queue for each SKU**: one consumer reserves in batches of, say, 100 for each transaction. High throughput, but the answer is asynchronous, so the interface must show "we are checking".
- **Pre-allocated tokens**: a row for each unit, taken with `FOR UPDATE SKIP LOCKED LIMIT 1`. Simple, no hot row, good up to some tens of thousands of units.

## Limits per customer

A row under a unique key of sale and customer, or a counter with a conditional update, in the same transaction as the reservation. Checking "has bought before" with a `SELECT` lets two tabs both pass. Limits by account do not stop people with many accounts, so add payment instrument, address and device as signals, and review instead of silently cancelling.

## Before the day

- Load-test the whole path with the real ratio of refusals, not only the happy path.
- Warm the caches and connection pools. Autoscaling reacts in minutes, and the peak lasts seconds.
- Have switches: turn off recommendations, reviews and exports. Decide who may use them.
- Give payment and stock their own connection pools, so that browsing cannot starve them.
- Announce what happens on failure: extend, or draw again.

Afterwards compare units sold, paid orders, reservations left over and the gate's count.
