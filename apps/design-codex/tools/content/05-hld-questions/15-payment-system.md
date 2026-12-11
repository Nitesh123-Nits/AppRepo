---
id: payment-system
title: Design a Payment System (Stripe / Razorpay / PayPal checkout)
level: Hard
companies: Stripe, Razorpay, PayPal, Amazon, PhonePe, Paytm, Google, Uber, Cred
summary: Accept payments via external PSPs reliably — idempotency, state machine, double-entry ledger, webhooks and reconciliation.
---
## 1. Requirements

**Functional**
- Merchant/e-commerce checkout: pay for an order using cards, UPI, wallets, net banking through payment service providers (PSPs).
- Refunds (full/partial); payouts to sellers; payment history.

**Non-functional**
- **Correctness above all:** never charge twice, never lose a payment, money always balances.
- Reliability: handle PSP timeouts, duplicate webhooks, retries.
- Security & compliance: PCI DSS (don't store raw card data), audit trail.
- Scale: ~1M transactions/day (~10/s avg, peaks ×20 on sale days) — throughput is modest; correctness is the hard part.

## 2. High-level design

```mermaid
flowchart TB
  C[Client checkout] --> OS[Order service]
  OS --> PS[Payment service]
  PS --> PDB[(Payments DB: payment intents, attempts, idempotency)]
  PS --> EX[PSP executor / router]
  EX --> PSP1[PSP A]
  EX --> PSP2[PSP B]
  C -->|card details via PSP hosted fields / SDK| PSP1
  PSP1 -.webhooks.-> WH[Webhook handler]
  WH --> PS
  PS --> LED[Ledger service: double-entry]
  LED --> LDB[(Ledger DB: append-only)]
  PS --> K[[Kafka via outbox: payment events]]
  K --> OS
  REC[Reconciliation job] --> LDB
  REC --> SET[(PSP settlement files)]
```

## 3. Payment flow

```mermaid
sequenceDiagram
  participant C as Client
  participant P as Payment service
  participant PSP as PSP
  participant L as Ledger
  C->>P: POST /payments {orderId, amount} Idempotency-Key
  P->>P: create PaymentIntent (CREATED), unique on key
  P->>PSP: create payment (amount, our paymentId as PSP idempotency key)
  PSP-->>P: pspPaymentId + client secret / redirect
  P-->>C: client secret → client completes 3DS / UPI with PSP
  PSP-->>P: webhook payment.succeeded (signed)
  P->>P: verify signature, idempotent transition PENDING → SUCCEEDED
  P->>L: post entries (debit customer funds/receivable, credit merchant payable)
  P-->>C: order confirmed (event to order service)
```

- The client sends **card data directly to the PSP** (hosted fields/SDK, tokenisation) so your servers stay mostly out of PCI scope.
- Never trust the client's "success" redirect alone — confirm via **server-side webhook or status query**.

## 4. Payment state machine

```mermaid
stateDiagram-v2
  [*] --> CREATED
  CREATED --> PENDING: sent to PSP
  PENDING --> SUCCEEDED: webhook / status = captured
  PENDING --> FAILED: declined / expired
  PENDING --> UNKNOWN: timeout, no response
  UNKNOWN --> SUCCEEDED: status poll
  UNKNOWN --> FAILED: status poll
  SUCCEEDED --> REFUNDED: refund completed
  SUCCEEDED --> PARTIALLY_REFUNDED
```

Every transition is a conditional update (`WHERE status = :expected`) → duplicate or out-of-order webhooks can't move state backwards.

## 5. Deep dive — exactly-once charging

1. **Client → us:** `Idempotency-Key` per checkout attempt; unique constraint; replay stored response. See [[idempotency]].
2. **Us → PSP:** pass our `paymentId` as the PSP's idempotency key — retries after timeouts can't create a second charge.
3. **Timeouts:** treat as UNKNOWN, never as failure; query the PSP for status (with backoff) before telling the user to retry.
4. **Webhooks:** verify HMAC signature; dedupe by PSP event id; process idempotently; respond 2xx quickly and process async.
5. **Events out:** write payment state + outbox row in one transaction → order service learns reliably.

## 6. Deep dive — the double-entry ledger

Every money movement is recorded as entries that **sum to zero** across accounts. Balances are derived from entries, never updated in place.

| Txn | Account | Debit | Credit |
|---|---|---|---|
| Payment ₹1,000 | PSP receivable | 1,000 | |
| | Merchant payable | | 970 |
| | Platform fee revenue | | 30 |
| Payout to merchant | Merchant payable | 970 | |
| | Bank cash | | 970 |

```sql
CREATE TABLE ledger_entries (
  entry_id BIGINT PRIMARY KEY, txn_id BIGINT NOT NULL, account_id BIGINT NOT NULL,
  direction CHAR(1) CHECK (direction IN ('D','C')), amount_minor BIGINT CHECK (amount_minor > 0),
  currency CHAR(3), created_at TIMESTAMPTZ NOT NULL
);  -- append-only; corrections are new reversing entries; SUM(D) = SUM(C) per txn enforced in the service
```

- Amounts in **integer minor units** (paise), never floating point.
- Immutable, auditable; corrections via reversing entries.
- Account balances via materialised running totals updated in the same transaction (or snapshots + recent entries).

## 7. Reconciliation

Daily (or hourly) job compares our ledger/payment records with PSP **settlement reports** and bank statements: missing, duplicated or amount-mismatched transactions are flagged for automated fixes or ops review. This is the safety net that catches every bug the online path misses.

## 8. Other concerns

- **PSP routing & failover:** choose PSP by method, cost, success rate; circuit-break unhealthy PSPs.
- **Refunds:** their own state machine and ledger entries; idempotent with refund ids.
- **Fraud/risk checks** before authorisation (velocity limits, device fingerprint, rules + ML).
- **Data:** payments DB in strongly consistent SQL with synchronous replication; encryption at rest; strict access controls and audit logs.
- **Currency/FX**, taxes, and settlement timing (T+1/T+2) for multi-country systems.

> [!INTERVIEW] Say these out loud: **idempotency keys end to end, UNKNOWN state on timeouts with status polling, signed + deduped webhooks, double-entry immutable ledger in minor units, and daily reconciliation.**
