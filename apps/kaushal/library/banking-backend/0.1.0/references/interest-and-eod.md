# Interest, business date and end of day

## Business date

The bank's day is data, not `LocalDate.now()`. It is a stored value that operations rolls forward, it can stay on Friday through a weekend, and it ignores server time zones.

- A payment at 23:58 whose posting commits at 00:01 belongs to whichever business date it read inside its transaction.
- Rolling the date must wait for postings in flight. In the template each posting takes `FOR SHARE` on the date row, and the roll's `UPDATE` waits for them. Under constant load new readers can keep it waiting, so set a `lock_timeout` on the roll and retry it, or pause intake for the moment of cut-over.
- Channels stay open. Transactions after the roll book to the new date while the batch works on the closed one.
- Inject a `Clock` for timestamps, and read the business date from the ledger.

## Accrual

Accrue daily and pay out periodically. The usual daily product method:

```
daily interest = end-of-day balance by value date x annual rate / day-count basis
```

- **Day count** is a product parameter: actual/365 fixed, actual/360, actual/actual, 30/360. Never hard-code 365.
- **Precision.** Keep accruals at higher precision (for example 8 decimals) and round once, at payout. Rounding each day drifts: 100,000.00 at 3.5% on actual/365 accrues 9.58904110 a day, which is 3,500.00 over 365 days. Rounded to 9.59 a day it becomes 3,500.35. Across a million accounts that is 350,000 created from nothing.
- **Rate changes** are rows with an effective date. An accrual stores the rate, balance and basis it used, so that it can be explained years later.
- **Slabs.** Ask whether the rate applies to the whole balance or only to the part inside each slab. Both exist, and the results differ a lot.
- **Backdated entries.** A posting with a past value date changes balances that were already accrued. Recompute the affected days and book the *difference* today. Do not rewrite old accruals.
- **Negative balances** accrue overdraft interest at another rate, on another income account.
- **Withholding tax** is worked out at payout, by customer and not by account, and is posted separately.

Accrual journal: DR interest expense, CR interest payable. Payout journal: DR interest payable, CR customer. Post the ledger entry per product or branch if per-account entries are too many, but keep the per-account accrual rows.

## End of day

Typical order: stop accepting for the old date, roll the date, wait for work in flight, accrue interest, charge fees, run standing orders, mark overdue loans and dormant accounts, run integrity checks, extract to the general ledger and reports.

Make each step restartable, because one night it will die halfway:

- One row for each step and business date, with a unique constraint, holding status and counts.
- One result row for each account and date with a unique key, `UNIQUE (account_id, accrual_date)`. A rerun skips what is done.
- Commit in chunks, paged by key (`WHERE id > :last ORDER BY id LIMIT n`). `OFFSET` pages skip or repeat rows when data changes.
- One bad account goes to an exceptions table and does not stop the run. The step is not green while exceptions remain.
- Finish by proving completeness: eligible accounts = processed + skipped with a reason + exceptions.
- Watch the duration trend. A batch that grows with the customer base eventually meets the morning.

Spring Batch gives you the restart bookkeeping. It does not make your writer idempotent.

## Deposits and account life cycle

- `PENDING -> ACTIVE -> DORMANT -> ACTIVE`, with `DEBIT_FROZEN`, `FROZEN` and `CLOSED`. Freezes have a source (court, risk, customer), and there can be several at once: lifting one must not lift the others.
- Close only at zero balance, no holds, accrued interest paid and no pending payments, checked under the account lock.
- Term deposits: contract the rate at booking, and store the maturity instruction. Breaking one early usually recalculates interest at a lower rate, sometimes clawing back interest already paid. A maturity on a holiday follows a stated rule.
- Joint accounts have an operating mandate (either one, or all of them). "The user is a holder" is not enough authority to debit.
