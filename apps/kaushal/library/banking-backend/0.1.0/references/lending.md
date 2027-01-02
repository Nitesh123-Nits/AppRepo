# Lending

## EMI and schedule

For principal `P`, monthly rate `r` (annual / 12) and `n` instalments:

```
EMI = P x r x (1 + r)^n / ((1 + r)^n - 1)        and P / n when r = 0
```

Round the EMI once, build the schedule row by row in minor units, and let the **last instalment absorb the difference**.

Test vector: 500,000.00 at 10.5% over 60 months, half-up rounding.

| No. | Interest | Principal | EMI | Outstanding |
|---|---|---|---|---|
| 1 | 4,375.00 | 6,371.95 | 10,746.95 | 493,628.05 |
| 2 | 4,319.25 | 6,427.70 | 10,746.95 | 487,200.35 |
| 60 | 93.22 | 10,653.72 | 10,746.94 | 0.00 |

Assert that the principal column sums exactly to `P`. Many lenders charge interest by actual days, and then months differ and the first period is often broken (days from payout to the first due date). Ask which method the product uses.

`BigDecimal.pow(int, MathContext)` is enough. `Math.pow` returns a double.

## Schedules are versioned

A prepayment, rate reset, moratorium or restructure creates a **new schedule version** from that date. Old versions remain, because the customer signed them and past instalments were judged against them. After a prepayment ask: shorter term, or smaller instalment?

## Repayment allocation

A payment is split across charges, penalty, interest and principal, over one or more overdue instalments. The order is product policy and often regulated:

- **Vertical**: the oldest instalment in full (its charges, interest, principal), then the next.
- **Horizontal**: all overdue interest first, then all overdue principal.

Make the order configuration, store the resulting split for each payment, and unit-test exact, partial, multi-instalment and excess payments. Excess goes to an advance account or prepayment by an explicit rule.

If a payment bounces after allocation, reverse that allocation and recompute the overdue state as of the original dates.

## Overdue state

Days past due is counted from the oldest unpaid due date, on the business date. Derive it from the schedule and allocations, rather than incrementing a counter each night, which goes wrong after a missed or repeated run. Classification often applies per *borrower*, not per loan. Once a loan is classified as non-performing, accounting typically stops taking accrued interest to income. Get the exact rule from finance.

## Payout

Payout is a payment like any other: idempotent, with an unknown state. Interest starts when the money left, so an `UNKNOWN` payout must not start the schedule or be sent again. Sanction, agreement, mandate and payout are separate steps, each with its own evidence.

## Collection by mandate

- Present once for each instalment and attempt: `emi:{loan}:{number}:{attempt}`.
- "Presented" is not "paid". Credit the loan on confirmation, or book it subject to clearing and reverse it on a bounce.
- If the customer pays by hand while a mandate is in flight, both can succeed. Plan for the excess.

## Decisions

Store the inputs, model or rule version and reasons for every credit decision. Someone will have to explain it to the applicant or the regulator.
