# Mutual funds

## Vocabulary that causes bugs

| Term | Meaning | Trap |
|---|---|---|
| Scheme, plan, option | Fund, then direct or regular, then growth or payout | Each combination is a separate instrument with its own ISIN and NAV |
| Folio | The investor's account at one fund house | One investor has many. Holding patterns (single, joint) and nominees belong to the folio |
| NAV | Price per unit for a date | Published after the day ends. There is no "current" NAV |
| Applicable NAV | The NAV that an order gets | Depends on cut-off *and* on when the money arrived |
| Allotment | Units created | Comes from the registrar, not from your arithmetic |
| Exit load | Charge on units sold early | Depends on each lot's age |

Registrars keep the unit records. Orders reach them through an exchange platform, an industry utility or a direct link. File formats and codes differ, so keep them inside an adapter.

## Applicable NAV is a function

```
applicableNavDate(schemeCategory, transactionType, orderAcceptedAt, fundsAvailableAt, calendar)
```

- Purchase and redemption have different inputs. For a purchase, the time at which the money is *usable by the fund* usually decides. Not the tap, and not your webhook.
- Cut-off times are data with effective dates for each category. They change.
- The calendar is the fund's business-day calendar, which is not the bank's and not the exchange's.
- Your result is an **estimate for display**. The registrar's date is final. Compare the two and alert when they differ, because that shows a rule change or late money before customers do.

Say "by 2:00 pm to aim for today's NAV" with your own earlier cut-off. The transfer needs time.

## Units

```
units = (amount - stamp duty - other charges) / NAV      rounded as the registrar rounds, often 3 decimals
```

Use it only to check. Accept within one rounding step, and treat more as a mismatch. `accountsForAmount` in the template does this. Keep more decimals in the column than the registrar sends.

## Purchase, redemption, switch

- **Purchase** is by amount. Units are unknown until allotment. Units from recent purchases may not be sellable yet, even if visible.
- **Redemption** is by units, by amount or "all". By amount, the units are unknown until the NAV is. Reserve an upper estimate, with a margin, and correct it at settlement. "All" should be sent as "all", because a number leaves dust behind.
- **Switch** is a redemption and a purchase, linked. The second leg starts when the first pays out, which can be days later for different settlement cycles. Between the legs the money is in neither fund: show that.
- Lock-in (tax-saving funds) is per lot, from its allotment date. Sellable units = units - reserved - locked - pledged.

## Lots

Tax, exit load and lock-in work first in, first out within a folio and scheme. Keep purchase transactions as lots, match sales to them in order, and store the match. Do not recompute old matches when a correction arrives: reverse and redo from that point, with a trail.

## Dividends and changes of scheme

Payout, reinvestment, mergers, splits, side pockets and renamed or recoded schemes change units or identity without any order from the customer. Reserve a transaction type for them now. If "units change only through orders" is built into the code, the first merger is an emergency.
