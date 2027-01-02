# Pricing

## A price is a function

```
price(sku, customer group, channel, region, quantity, time) + why
```

Return the reason with the number (list price, sale 41, coupon SAVE). Support and audits ask for it.

Run one pricing code for product page, cart, checkout and invoice. Two implementations differ by one paisa, and customers do find it.

## History

Never `UPDATE` a price. Insert a row with its start, as `price_history` in the template does. It gives scheduled changes, "what was it on the 3rd?", and honest "was" prices.

**The "was" price.** Several countries define it as the lowest price in the 30 days before the reduction. The trap is a price set *before* those 30 days which was still in force when they began: it counts. `PriceBook.lowestBefore` handles it. For a sale in steps, the rules differ on which announcement counts, so ask.

## Order of calculation

Write it down, since each order gives another total:

1. Unit price for the quantity
2. Line promotions (3 for 2)
3. Basket promotions and coupons, split over the lines
4. Shipping, and its discount
5. Tax, on whatever base the law names
6. Gift card or points: usually a *payment*, not a discount, and that changes the tax

State for each promotion whether it combines with others, and which one wins. "Best for the customer" is easy to explain, but check that it is cheap to compute. All combinations of ten promotions is not.

## Splitting a discount

A basket discount has to be spread over the lines, because lines are returned one by one and taxed at different rates.

Splitting 1.00 over three equal lines by rounding gives 0.33 three times and loses 0.01. `Allocation.split` uses running totals: each share is the difference between two rounded cumulative values, so the shares always add up. The same trick splits a line over its pieces when they are returned separately.

Store the split on the line. Recomputing it at return time with today's rules gives another answer.

## Tax

- Prices include tax in some countries and exclude it in others. Store which, and derive the other from the *stored rate*.
- Rounding for each unit, line or invoice gives different totals. The rule is local. Follow it in one place.
- Rates have start dates, and the rate of an order is the one at its tax point. A refund uses the **order's** rate, even after a change.
- Keep tax class on the product and rates in a table. No rate belongs in code.

## Coupons

| Rule | Enforced by |
|---|---|
| Total uses | `UPDATE coupon SET uses = uses + 1 WHERE uses < max_uses` |
| Once per customer | A row under a unique key |
| Period, minimum, products, group | Checked at checkout, not only when added to the cart |
| Given back on cancellation | The same transaction as the cancellation |

Decide whether a return takes back the benefit. Buying for 3,000 with "500 off above 2,500" and returning 1,000 is a known game. Refund what was *paid* for the line, already reduced by its share of the discount, and state the rule in the terms.

Codes that anyone can guess (`SAVE10`, `SAVE20`) get guessed. Use random codes for personal vouchers and rate-limit attempts.

## Changes in the cart

A cart holds products and quantities. Its prices are a preview. At checkout the server computes again and compares with what the customer saw. If it differs, show the difference and ask. Charging more silently is a complaint, and charging less silently confuses as well.

## Errors in price

Someone will publish 99 instead of 9,999. Guard with limits on changes (for example more than 60% needs approval), and alert on sudden sales. Whether orders at a wrong price can be cancelled is a legal question and not a technical one.
