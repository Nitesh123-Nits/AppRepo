# Holdings, returns and reconciliation

## Holdings

`holding` is a cached sum of `unit_transaction`. Both change in one transaction. Checks are in `assets/investing/integrity-checks.sql`.

The provider also has corporate actions, transfers and purchases made elsewhere. So there are three sources of change: your orders, provider events, and corrections. Each unit transaction says which one it came from.

If you import outside holdings (from an account aggregator or a statement), store them **separately** with their date. They are information, and must never become sellable through you.

## Value

- `value = units x price(date)`. Show the date. Mixed dates in one total are normal, and the label should say so.
- Missing today's NAV means using the last one with its date. It does not mean zero, which would show the customer an empty portfolio.
- Check incoming prices: positive, and within a plausible change from the last. Hold back outliers for review instead of publishing them.
- Prices get corrected. Key them by instrument, date and version.

## Returns

| Figure | Use | Trap |
|---|---|---|
| Absolute | One purchase | Says nothing about time |
| CAGR | One purchase over more than a year | Misleading below a year |
| XIRR | SIPs, several flows | Solved by iteration: it can fail or have no answer |

XIRR: cash flows on their dates, purchases negative, sales and current value positive. Bracket the root and use bisection or Brent, because plain Newton diverges on short or odd series. Give no figure when everything happened on one day or no root is found. Very young holdings annualise to absurd numbers, so many apps show absolute return in the first year.

Invested amount after a partial sale means the cost of the *remaining* lots, not the total ever paid minus the proceeds.

## Reconciling with others

| Compare | With | Finds |
|---|---|---|
| Paid orders | Gateway settlement report | Payments that we missed, money not settled to us |
| Placed orders | Provider's order list | Orders lost on the way, or placed twice |
| Allotments | Provider's transaction file | Missing or wrong units |
| Holdings | Provider's holding statement | Everything else, corporate actions included |
| Refunds | Bank statement or gateway report | Promised but not paid |

Run it both ways: what we have and they lack, and what **they** have and we lack. The second is the one people forget, and it is where double placements show.

| Found | Usual cause | Action |
|---|---|---|
| Gateway paid, our order expired | Late confirmation | Refund obligation. Check why the webhook was dropped |
| Provider has two orders for one of ours | Blind retry after a timeout | Reverse the extra with them. Meanwhile the customer owns what the provider says |
| Units differ in the third decimal | Rounding rule | Take the provider's number, fix the check |
| Units differ clearly | Correction, corporate action, wrong price date | Post an adjusting unit transaction with a reference |
| Refunded and allotted | Conflict ignored | A person decides, with the provider |

Breaks have an owner, an age and a resolution. Report the number, value and oldest age every day. Fix by adding a transaction or applying an event, never by editing history.
