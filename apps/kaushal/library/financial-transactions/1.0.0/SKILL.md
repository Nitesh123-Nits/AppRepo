---
name: financial-transactions
description: "Designs systems that hold or move money - double-entry ledgers, money types, rounding, atomic balance checks, transaction states, holds and reconciliation. Use when building wallets, payouts, credits, points or any feature that stores balances or moves funds."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Financial Transaction Design

## Purpose

Make sure that money is never created, lost or moved twice by software.

## Scope

Covers wallets, credits, payouts and ledgers in a product. For bank-grade depth (cards, interest, lending), use banking-backend. It is engineering guidance, not accounting or legal advice.

## When to use

- A feature stores a balance or moves value, including loyalty points.

## When not to use

- Showing prices only.

## Prerequisites

- PostgreSQL or another database with real transactions. A finance contact who names the accounts.

## Core principles

- Money moves from somewhere to somewhere. A single `balance` column cannot say where it came from.
- History is never edited. A mistake is corrected by a new entry.
- A timeout is not a failure. It is an unknown.

## Mandatory engineering rules

1. Store money as integer minor units or fixed-scale `numeric`, always together with a currency. Never `float` or `double`.
2. Do not assume two decimals. JPY has none, KWD has three.
3. Record every movement as a journal of at least two postings whose sum is zero per currency.
4. Treat a cached balance as derived. Update it in the same transaction as the posting, and prove it daily.
5. Check and debit in one statement, or under a row lock. Reading and then writing lets two debits pass.
6. Never update or delete a posting. Write a reversing journal that refers to the original.
7. Require an idempotency key for each movement, unique in the database.
8. Write down the rounding mode, and give the remainder of a split to a named party, so that shares always add up to the total.
9. Model the state machine: `CREATED → PENDING → SUCCEEDED | FAILED | UNKNOWN → …`, and allow only listed transitions.
10. Keep the provider call outside the database transaction. Save the intent before it and the result after it.
11. Separate available from booked balance, and use holds for money that is promised but not moved.
12. Reconcile every day with the provider's or bank's file, and give each difference an owner.

## Recommended implementation patterns

- Platform accounts for money in transit (`provider-receivable`, `payout-clearing`) show where money waits.
- Lock accounts in id order to avoid deadlocks.
- Split a very hot account into several sub-accounts, and sum them for display.

## Project structure

```
ledger/
├── Money.java
├── Posting.java, Journal.java
├── LedgerService.java
└── reconciliation/DailyReconciliation.java
```

## Naming conventions

- Use `amountMinor` with `currency`. Never a bare `amount`.
- Accounts say who and what: `customer:42:wallet`, `platform:fees`.

## Security requirements

- Require a second person for manual journals and for limit changes.
- Validate amounts on the server: positive, below the limit, in the expected currency.
- Keep a full audit record with actor and reason.

## Performance considerations

- Insert-only postings scale well. Read balances from the cached row, never by summing history on each request.

## Testing requirements

- Property test: after random operations, all postings sum to zero and no balance breaks its limit.
- Fifty parallel debits of an account that can afford ten: exactly ten succeed.
- Split 100 by 3, and check that the parts add up to 100.
- A provider timeout leaves the payment `UNKNOWN`, and reconciliation resolves it.

## Anti-patterns

- `UPDATE wallet SET balance = :newBalance` with a value computed in Java.
- Refunding automatically after a timeout.
- Rounding each line and the total separately.
- Fixing production balances by hand with SQL.

## Code examples

- [`examples/Money.java`](examples/Money.java): Exact money that refuses mixed currencies and splits without losing a unit.
- [`examples/ledger.sql`](examples/ledger.sql): Postings that balance at commit, cannot be edited and cannot overdraw a wallet.

## Implementation checklist

- [ ] No floating-point type touches money.
- [ ] Every journal sums to zero, enforced by the database.
- [ ] The balance check and the debit are one atomic step.
- [ ] Each movement has a unique idempotency key.
- [ ] A daily job compares cached balances, postings and provider files.

## Definition of Done

- The property test and the parallel debit test pass.
- For any balance, you can list the entries that produced it.

## References

- [Accounting patterns](https://martinfowler.com/eaaDev/AccountingNarrative.html)
- [PostgreSQL: explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html)
