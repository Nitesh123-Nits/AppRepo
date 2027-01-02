# Testing a shop

`tests/ecommerce` in this skill's repository shows the stock, checkout, coupon, return and price cases below as working JUnit, on PostgreSQL. H2 does not lock the same way, so its result means nothing here.

## Stock and checkout

| Case | Passes when |
|---|---|
| 32 buyers, 10 units | 10 orders, 22 "out of stock", no other error |
| Baskets with the same items in different order, many rounds | No deadlock |
| One line of three is missing | Nothing is reserved |
| Same checkout id 16 times at once, with a coupon | One order, 16 equal answers |
| Price changed since the page was shown | Refused with the new total |
| Retry after a price change | The existing order |
| Client sends a total of 1 | Refused |

## Payment

| Case | Passes when |
|---|---|
| Same confirmation twice | One sale |
| Payment and expiry at the same moment, many rounds | Either sold, or refunded. Never both or neither |
| Payment after cancellation | Refund owed, stock stays free |
| Two payments | Second refunded |
| Wrong amount | Refunded, order still open |
| Forged signature | Rejected, nothing changed |

## Returns and money

- Return a line piece by piece: the refunds add up to exactly what was paid, with a discount that does not divide evenly
- 12 parallel returns for 3 pieces: 3 accepted
- The same return request repeated: one refund
- Damaged goods do not become sellable

**Property test** for any split: random amounts and weights, the parts add up, none is negative, none exceeds its line. It takes ten lines and finds what examples miss.

## After every test

Run the integrity checks: stock equals movements, reserved equals open orders, order equals its lines, refunds within what was paid, coupon uses equal live orders.

## Dates

The "was" price with a price set before the period began, a coupon ending at midnight in the *shop's* time zone, a tax rate changing between order and return, reservations over a clock change. Pass time in. Do not read the clock inside.

## Load

Test the ratio that will really occur: mostly reads and refusals. Look at the 99th percentile of checkout *while* browsing is at its peak, at lock waits, and at the connection pool.

## Check the tests

Remove the condition from the stock update, the sort, or the order lock, and see the matching test fail. This repository's CI does that on each push.
