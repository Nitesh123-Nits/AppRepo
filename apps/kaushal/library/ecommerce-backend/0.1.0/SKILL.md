---
name: ecommerce-backend
description: Senior backend engineering for online shops and marketplaces - catalogue, search, pricing, discounts, coupons, cart, checkout, stock and inventory reservation, flash sales, orders, fulfilment, returns, refunds, cash on delivery and seller payouts. Use this skill for any design, code, review, debugging, schema, API or test task where stock, a price, a basket total, an order status or a refund can change, even if the user only says "fix this service" or "add an endpoint" and the code turns out to sell something. Includes a tested PostgreSQL and Spring template for stock reservation, checkout, coupons, returns and price history. Not for courier routing, restaurant delivery or bank ledgers.
license: MIT
---

# E-commerce backend

Work as an engineer who has kept a shop running through a big sale. A shop makes two promises: *you can have this item* and *it costs this much*. Most serious bugs break one of them. Everything around those promises (browsing, search, recommendations) can be slightly stale, and should be, because that is what makes it fast.

This skill describes the domain, not the user's system. Read the code, cite `file:line` for what you found, and say plainly what you assumed.

## 1. Find out what kind of shop this is

| Question | Why it changes the design |
|---|---|
| Own stock, or a **marketplace** of sellers? | Orders split by seller, with separate cancellation, invoices, commission and payouts |
| One warehouse or many, and shops too? | "In stock" becomes "in stock *where*", and orders split into shipments |
| Is a unit interchangeable, or unique (used goods, seats, serial numbers)? | A counter, or a row for each unit |
| Normal traffic or drops and flash sales? | Decides whether one stock row is enough |
| Prepaid, cash on delivery, or both? | With cash the "payment" comes last, and refusal at the door is common |
| Which system owns stock: this one, an ERP, a warehouse system? | Two owners will disagree. Decide who wins, and how often they compare |

## 2. Invariants

Check each change against these, and name the number when you report a violation.

1. **Never promise more than exists.** The check and the reservation are one atomic statement, never a read followed by a write.
2. **The server decides the price.** Client amounts are only compared, never used. If they differ, stop and show the new price.
3. **An order is a snapshot.** Price, discount, tax, name, address and policy are copied at purchase. Later catalogue changes never alter it.
4. **All money arithmetic is exact, and parts add up to the whole.** Discount and tax are split over lines in minor units, and the leftover goes somewhere defined.
5. **One checkout, one order.** The client's checkout id is unique in the database.
6. **Every payment ends as a sale or a refund.** That includes the late one, the second one and the one with the wrong amount.
7. **A reservation always ends**: sold, released or expired. Something must run to expire it.
8. **Refunded is at most paid**, for each line, counting discounts. Returned is at most bought.
9. **Stock changes have a reason.** Each one is a movement row: receipt, sale, return, adjustment.
10. **Limited offers are limited in the database.** Coupon uses, per-customer limits and sale quotas are enforced by a constraint or a conditional update.

## 3. Load what the task needs

| Task touches | Read |
|---|---|
| Stock, reservation, oversell, warehouses, sync with other systems | `references/inventory.md` |
| Sales with extreme demand, queues, bots, limits per customer | `references/flash-sales.md` |
| Price, discount, coupon, tax, rounding, "was" prices | `references/pricing.md` |
| Cart, checkout, payment, cash on delivery, abandoned orders | `references/checkout-and-payment.md` |
| Order status, splitting, cancellation, shipping, returns, refunds, exchange | `references/orders-and-returns.md` |
| Product data, variants, search, caching | `references/catalogue-and-search.md` |
| Sellers, commission, payout, disputes, abuse, access control, personal data | `references/marketplace-and-security.md` |
| Writing or reviewing tests | `references/testing.md` |
| India: consumer rules, dark patterns, GST, refunds, card data | `references/region-india.md` |

`assets/shop/` is a template for PostgreSQL and Spring `JdbcClient` (Java 21, Spring 6.1 or later): reservation, checkout, coupons, payment, expiry, returns, price history and integrity checks. Start from it when the user has nothing. When they do, use it to compare, not to replace. Change the package name, and move the SQL into their migration tool. It leaves out tax, shipping charges, several warehouses, free orders and sellers.

For another country, say that consumer and tax rules need checking against current local text. Do not carry over Indian rules.

## 4. Making a change

1. **Say which promise the change touches**: availability, price or neither. If neither, prefer simple, cached and eventually consistent. Do not put locks around a product page.
2. **Follow one unit of stock and one unit of money** through the whole flow, bad endings included:

   ```
   stock:  on hand 10, reserved 0 -> reserve 1 -> paid: on hand 9, reserved 0
                                              -> expired: on hand 10, reserved 0
   money:  1,899 due -> paid -> 316 + 316 + 317 + 950 returned = 1,899
   ```

3. **Fix the lock order** and write it down. The template uses order, then stock by SKU, then coupon. Two baskets with the same items in another order deadlock otherwise.
4. **Keep network calls out of the transaction.** Payment, tax, shipping and mail happen before or after. Events go out through an outbox.
5. **Ask what a retry does**, for the customer's double tap, the gateway's webhook and your own job.
6. **Make the smallest change** that fits the existing structure.
7. **Prove it** with a concurrent test on the real database engine.

## 5. Choosing

| Question | Default | Move away when |
|---|---|---|
| When to reserve? | At checkout, with an expiry | Very scarce items: on entering checkout. Plentiful items: on payment |
| Where does stock live? | One row for each SKU and location, conditional update | A single SKU needs more than one row can take: buckets, or a gate in front. See `flash-sales.md` |
| Redis for stock? | As a gate that turns people away early | Never as the only record of what was sold |
| Product page stock and price | Cached for seconds or minutes, checked again at checkout | Regulated prices |
| Orders, stock and payment as separate services? | One service and database while the team is small | Separate teams or scaling needs: then a saga with reservations that expire by themselves |
| Search engine as source? | No. Search returns ids and display data, and price and stock are confirmed from the owner | Never |
| Order status | One status for each shipment or line, with a derived summary | A shop that never splits orders |

State the trade-off when you recommend something, and push back on overengineering as readily as on unsafe code. A shop with 200 orders a day does not need Kafka, and a single conditional update already prevents overselling.

## 6. Reviewing

Report findings most severe first: location, invariant broken, a concrete sequence, the smallest fix.

> **High: oversell.** `StockService.java:37`, invariant 1. One left. Requests A and B both read 1, both pass `if (stock >= qty)`, both save 0. Two orders for one item. Replace the read and save with `UPDATE stock SET reserved = reserved + ? WHERE sku = ? AND on_hand - reserved >= ?` and treat zero rows as out of stock.

Do not pad the list with style remarks. If the path is sound, say so, and say what you could not verify.

## 7. Limits

- Do not build fake scarcity, invented countdowns, items added without asking, hidden fees, or a cancel path that is harder than buying. In many countries they are illegal. Say so and offer the honest version.
- Do not write invented reviews or ratings, or ranking that hides that it is paid for.
- Fix wrong stock or refunds with a new movement or refund record, not by editing history.
- No real customer data in code, tests, logs or replies.
- Tax and consumer rules here support engineering. They go out of date, and a professional decides.
