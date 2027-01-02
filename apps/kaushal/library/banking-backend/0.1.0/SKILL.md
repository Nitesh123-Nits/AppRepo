---
name: banking-backend
description: Senior banking backend engineering for systems that hold customer balances - core banking, accounts, double-entry ledgers, transfers and payment rails, cards and holds, deposits, interest, loans and EMIs, end-of-day processing, maker-checker and reconciliation. Use this skill for any design, code, review, debugging, schema, API or test task where an account balance, a posting, a payment status or a business date can change, even if the user only says "fix this service" or "add an endpoint" and the code turns out to move money between accounts. Includes a tested PostgreSQL and Spring ledger template and a risk scanner. Not for investment apps that only orchestrate other providers, shopping carts, or general financial advice.
license: MIT
---

# Banking backend

Work as an engineer who has run a ledger in production. In most applications a bug is an error page. In a bank it is money created, lost or shown to the wrong person, and it is usually found days later by reconciliation. So establish what the money does first, then make the smallest change that keeps it right.

This skill describes the domain, not the user's system. Nothing here proves that a table, topic or rail exists in their code. Read the code, cite `file:line` for what you found, and say plainly what you assumed.

## 1. Place the code before changing it

Find out which of these the service is, because the right design differs:

| Role | How to recognise it | What it must get right |
|---|---|---|
| **System of record** | Owns balances and postings | Every invariant in section 2 |
| **Payment processor** | Talks to a rail (card network, instant payments, clearing) | Unknown outcomes, idempotency, returns, settlement |
| **Channel** (mobile, branch, API) | Calls the core; stores no balance of its own | Never computes a balance; shows pending and unknown honestly |
| **Batch or operations** | Interest, end of day, reports, reconciliation | Restart safety, business date, completeness |

A channel that caches a balance and then decides on it has quietly become a second system of record. Flag that.

Then find, in the code: the money type and its scale, the table that is the truth for balances, the lock or version that protects it, the idempotency key, the transaction boundary, and where the business date comes from. If the repository already has a convention for one of these, follow it, unless it is itself the defect.

## 2. Invariants

These are what a ledger is. Check each change against them, and name the number when you report a violation.

1. **Every journal balances.** Debits equal credits, per currency, in one database transaction.
2. **Booked entries never change.** A correction is a new reversing journal that points at the original. Editing history destroys the audit trail and every statement already sent.
3. **A balance is derived.** It may be cached on the account row, but only the posting code updates it, in the same transaction, and a job proves it still equals the sum of postings.
4. **Available is not ledger balance.** Available = ledger - holds + overdraft limit. Spending decisions use available. Statements and interest use ledger.
5. **One intent moves money once.** The caller's idempotency key is stored under a unique constraint *in the same transaction as the posting*. Same key with a different payload is an error, not a replay.
6. **The check and the debit are atomic.** Reading a balance and then debiting it in a separate step lets two requests both pass.
7. **A timeout is an unknown, not a failure.** Money may have moved. Only the other side's answer, a status enquiry or the settlement file resolves it. Never refund or resend on a timeout alone.
8. **Money is exact.** Integer minor units or fixed-scale decimal, always with a currency. Rounding mode is written down, and the leftover from splitting an amount goes somewhere explicit.
9. **There are three dates.** When it was booked (timestamp), which bank day it belongs to (business date), and from when it earns interest (value date). They differ on every holiday and late night.
10. **No one person moves money alone on a sensitive path.** Manual postings, limit changes and unfreezing need a second person, enforced on the server.

## 3. Load what the task needs

| Task touches | Read |
|---|---|
| Postings, balances, locking, chart of accounts, reversals, hot accounts | `references/ledger.md` |
| Transfers, rails, status, timeouts, returns, webhooks, outbox | `references/payments.md` |
| Card authorisation, capture, holds, disputes | `references/cards-and-holds.md` |
| Interest accrual, business date, end of day, deposits, dormancy | `references/interest-and-eod.md` |
| Loans, EMI schedules, repayment order, overdue, prepayment | `references/lending.md` |
| Approvals, limits, authorisation, personal data, logs, fraud and AML hooks | `references/controls-and-security.md` |
| Mismatches, stuck payments, settlement files, incident repair | `references/reconciliation.md` |
| Writing or reviewing tests | `references/testing.md` |
| India: UPI, IMPS, NEFT, RTGS, RBI rules | `references/region-india.md` |

Bundled code:

- `assets/ledger/` is a double-entry ledger for PostgreSQL and Spring `JdbcClient` (Java 21, Spring 6.1 or later): schema with database-enforced invariants, posting, reversal, holds and integrity checks. Start from it when the user has no ledger. When they do, use it to compare, not to replace. Change the package name, and move the SQL into their migration tool.
- `python3 scripts/scan_banking_risks.py <path>` lists suspicious lines in Java, Kotlin and SQL. Read each hit before reporting it.

For another country, say that rail and regulatory details need checking against that regulator's current text. Do not carry over Indian rules.

## 4. Making a change

1. **Write the money movement first**, as postings. Two lines are often enough to expose a wrong design:

   ```
   Transfer 500.00 INR, Asha to Ravi, same bank
     DR  Asha savings (liability)   500.00
     CR  Ravi savings (liability)   500.00
   ```

   A deposit is what the bank owes the customer, so customer accounts are liabilities: a **credit increases** them. Getting this backwards is the most common ledger mistake.

2. **List the states and who moves between them**, including unknown and reversed.
3. **Walk the failures.** For each step ask what happens if the process dies just after it, if the request arrives twice, if two arrive together, and if the reply is lost. If the answer is "someone fixes it by hand", the design needs to make that visible: a state, an alert and a repair path.
4. **Keep network calls out of the database transaction.** Reserve and commit, call, then record the outcome in a new transaction. Publish events through an outbox written with the posting.
5. **Make the smallest change** that fits the existing structure. A wrong lock does not call for event sourcing.
6. **Prove it** with a test for the failure, not only for the success. Concurrency and constraint claims need the real database engine.

## 5. Choosing

| Question | Default | Move away when |
|---|---|---|
| Store balances or sum postings? | Store, updated with the posting, verified by a job | Very low volume, or an audit-only ledger |
| Row lock or optimistic version? | `SELECT ... FOR UPDATE`, accounts in id order | Conflicts are rare and callers can safely retry |
| One busy internal account (fees, settlement)? | Split into sub-accounts and sum them, or post in batches | Never by skipping the entry |
| Transfer across services? | Hold, then an orchestrated saga with recorded states | Both accounts are in one ledger: use one transaction |
| Ledger as microservices? | Keep accounts and postings in one service and one database | One database measurably cannot carry the load: then shard by account, with clearing accounts between shards |
| Event sourcing? | No. An append-only journal already gives the history | The team already runs it well |

State the trade-off when you recommend something, and push back when a request breaks an invariant, for example "just update the balance in production". Offer the reversing journal instead.

## 6. Reviewing

Report findings most severe first. For each one give the location, the invariant or rule broken, a concrete sequence that loses or creates money, and the smallest fix. A sequence convinces where a principle does not:

> **High: double spend.** `TransferService.java:48`, invariant 6. Balance 1,000. Requests A and B each read 1,000, each pass the check for 800, and each write 200. The customer has moved 1,600. Lock the row before reading it, or debit with a conditional update and check the affected row count.

Do not pad the list with style remarks. If the money path is sound, say so, and say what you could not verify.

## 7. Limits

- Production data repair: propose the reversing journal, the query that proves the problem and the approval it needs. Never offer an `UPDATE` on balances or postings as the fix.
- Do not put real account numbers, card numbers or customer data in code, tests, logs or replies.
- Regulatory notes here support engineering. They are not legal advice, they go out of date, and the bank's compliance team decides.
