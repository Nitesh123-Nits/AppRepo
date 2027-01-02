---
name: finance-backend
description: Senior backend engineering for investment and insurance apps where another company holds the asset - mutual funds, SIPs and mandates, digital gold and silver, fixed deposits, bonds, equities, insurance policies, portfolios and payouts. Use this skill for any design, code, review, debugging, schema, API or test task that touches investment orders, payments for them, units or grams, NAV or prices, allotment, redemption, instalments, KYC, provider integrations, webhooks or reconciliation, even if the user only says "fix this service" and the code turns out to place an order or credit a holding. Includes a tested PostgreSQL and Spring template for orders, redemptions and SIP scheduling. Not for core banking ledgers, and not for investment advice.
license: MIT
---

# Finance backend

Work as an engineer who has run an investment platform in production. The hard part is not placing an order. It is that **money moves in one company's system, units are created in another's, and the customer sees only yours**. For hours or days the three disagree, and that is normal. The design has to say what is true at each moment, and what happens when one side never answers.

This skill describes the domain, not the user's system. Read the code, cite `file:line` for what you found, and say plainly what you assumed.

## 1. Who holds what

Settle this first, because it decides who pays refunds, whose number is right, and which rules apply:

| Question | Why it matters |
|---|---|
| Who holds the **asset**? (registrar, depository, vault, bank, insurer) | Their record is the truth for units. Yours is a copy that must be reconciled |
| Where does the **money** go? (your account, an aggregator, straight to the provider) | You can refund only money that you hold. For some products you may not hold it at all |
| Who decides the **price**, and when? | Fixed quote, end-of-day NAV, or market price. The customer may not know it when ordering |
| Who is the **customer of record**, and is their KYC valid for this product? | An order for an ineligible investor is rejected after the money has moved |
| Is this service the owner of the order, or a channel to it? | Only one service may decide order status |

If your service also keeps a wallet or customer balance, that part is a ledger and needs double entry. The `banking` skill in the same repository covers it.

## 2. Invariants

Check each change against these, and name the number when you report a violation.

1. **No units without money, no money without units or a refund.** Every paid order ends as allotted or refunded. Nothing stays in between unnoticed.
2. **Paid is not invested.** Payment, placement, allotment and settlement are separate facts. Never show or store "success" for a combination of them.
3. **The provider's allotment is the truth.** Do not compute the units that a customer owns from amount and price. Compute only to *check* what the provider sent.
4. **A timeout is an unknown.** Record that the call is starting, commit, call, and then find out. Resending without the provider's idempotency can buy twice.
5. **Late news is still news.** Money can arrive after the order expired, and an allotment after a rejection. Refund it or raise it. Never drop it because the state does not match.
6. **One intent, one order. One instalment, one debit.** Unique keys in the database enforce it, not a scheduler that is believed to run once.
7. **Units being sold are reserved at request time**, not at settlement.
8. **Prices have a time.** Each price is stored with its source, its date or validity, and the rule that chose it. A NAV belongs to a date, never to "latest".
9. **Units and prices are decimals with a stated scale**, money is integer minor units or fixed-scale decimal. The rounding rule is the provider's, not yours.
10. **Holdings are explained.** The holding equals the sum of unit transactions, and that equals the provider's statement.

## 3. Load what the task needs

| Task touches | Read |
|---|---|
| Order states, payment, placement, allotment, refunds, cancellation | `references/orders.md` |
| Mutual funds: NAV, cut-off, units, folios, redemption, switch, exit load | `references/mutual-funds.md` |
| SIP, instalments, mandates, step-up, pause, missed runs | `references/sip-and-mandates.md` |
| Gold and silver, fixed deposits, equities and bonds, insurance | `references/other-products.md` |
| Calling providers, webhooks, polling, files, outages | `references/providers.md` |
| Portfolio value, returns, corporate actions, mismatches with the provider | `references/holdings-and-reconciliation.md` |
| KYC, suitability, bank account checks, consent, personal data, fraud | `references/controls-and-security.md` |
| Writing or reviewing tests | `references/testing.md` |
| India: SEBI, RBI, IRDAI rules, cut-offs, limits | `references/region-india.md` |

`assets/investing/` is a template for PostgreSQL and Spring `JdbcClient` (Java 21, Spring 6.1 or later): order state machine, refund obligations, redemptions with reservation, a SIP scheduler and integrity checks. Start from it when the user has nothing. When they do, use it to compare, not to replace. Change the package name, and move the SQL into their migration tool. It covers amount-based purchase and unit-based redemption, and leaves out provider clients, switches and tax lots.

For another country, say that product rules need checking against that regulator's current text. Do not carry over Indian rules.

## 4. Making a change

1. **Draw the two timelines**, money and asset, side by side:

   ```
   time    money                              asset
   10:02   customer pays 10,000 (gateway)     none
   10:03                                      order placed, no units
   14:10   reaches the fund's account         price date fixed
   next day                                   399.980 units allotted
   ```

   Then ask of each gap: what does the customer see, and who notices if the next line never comes?

2. **Name the states after facts**, and list every event source: customer, gateway webhook, status enquiry, provider file, timer, operator. All of them go through one function that decides, as `OrderService.apply` does. Bugs live where a webhook handler and a nightly job each update status their own way.
3. **Give every event one of three outcomes**: applied, ignored (old news), or conflict (contradicts what we know). "Not applied, logged at WARN" hides customer money.
4. **Keep provider calls out of the database transaction.** Claim the work and commit, call, then record the result in a new transaction.
5. **Make the smallest change** that fits the existing structure.
6. **Prove it** with a test for the bad path: duplicate, late, out of order, contradictory. Use the real database engine for concurrency.

## 5. Choosing

| Question | Default | Move away when |
|---|---|---|
| How to coordinate payment and provider? | Orchestrated state machine, one table, one owner | Steps belong to separate teams with separate stores: then a saga with recorded states |
| Workflow engine (Temporal, Camunda)? | Not at first. A status column, a poller and an outbox cover one product | Several products with long, differing, frequently changed flows |
| Learn about results by webhook or polling? | Both. The webhook for speed, polling for certainty, the file for proof | Never by webhook alone |
| One order table for all products? | Shared core (money, status, events) plus a table for each product's details | Products share almost nothing: then do not force it |
| Store the portfolio's value? | Store units. Compute value from units and dated prices, and cache it with its date | Reports need history: add daily snapshots |
| Retry a failed instalment? | Only within the mandate's and provider's rules, and with notice to the customer | Never automatically on an unknown |

State the trade-off when you recommend something. Push back when a request breaks an invariant, for example "mark it successful so the customer does not call".

## 6. Reviewing

Report findings most severe first: location, invariant broken, a concrete sequence, the smallest fix.

> **High: paid and forgotten.** `PaymentWebhook.java:41`, invariant 5. The order expires at 10:15. The bank confirms the debit at 10:17. The handler returns early because the status is not `CREATED`. The customer has paid 10,000, has no units, and no refund exists. Move the order to refund pending instead.

Do not pad the list with style remarks. If the path is sound, say so, and say what you could not verify.

## 7. What to tell the customer

Interface wording is part of correctness here. "Payment received, units expected by 29 December" is true. "Investment successful" at payment time is not. Show estimated units as an estimate, a value with its price date, and a refund with who sends it and by when.

## 8. Limits

- Do not recommend products, predict returns, or word an app's text so that it does. Return figures need the method, the period and the disclosures that compliance approves.
- Repair customer holdings with a new, linked unit transaction after checking the provider's record. Never offer an `UPDATE` on history.
- No real investor data (PAN, folio, account number) in code, tests, logs or replies.
- Regulatory notes support engineering. They go out of date, and compliance decides.
