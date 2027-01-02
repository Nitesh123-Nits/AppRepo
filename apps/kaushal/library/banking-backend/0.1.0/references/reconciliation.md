# Reconciliation and repair

Reconciliation is part of the design, not a report added later. Distributed parts will disagree. The question is whether you find out before the customer does.

## Three levels

1. **Internal**: cached balance = sum of postings, debits = credits, held amount = active holds. Queries in `assets/ledger/integrity-checks.sql`, and any row is an incident.
2. **Between services**: every completed payment has exactly one journal, and every payment journal has a payment.
3. **External**: your settlement account and payments against the rail's or partner bank's file.

## External matching

```mermaid
flowchart LR
    F[Settlement file] --> V{Count and total valid?}
    V -- no --> Q[Quarantine and alert]
    V -- yes --> S[(Staged lines)]
    S --> M{Match on reference}
    M -- both, same amount --> OK[Matched]
    M -- file only --> A[Investigate: missing here]
    M -- ours only --> B[Wait one cycle, then investigate]
    M -- amount differs --> C[Fee, FX or error]
```

- Load the file idempotently (hash of the file, unique line reference) and keep the raw original.
- Match on the shared reference first. Amount plus date is a fallback which suggests a match, and a person confirms it.
- "Ours only" may just be timing around the cut-off. Give it an age before it becomes a break.
- A break has a type, an owner, an age and a resolution. Resolving it means posting a journal or changing a payment through its normal state machine.
- Track the number, value and oldest age of breaks. A total that nets to zero can hide two large errors.

| Found | Likely cause | Action |
|---|---|---|
| We say FAILED, rail settled it | Timeout treated as failure | Money left. If the hold was released, debit now or book a receivable. Fix the timeout handling |
| We say COMPLETED, not in the file | Cut-off timing, or a false success | Wait a cycle, enquire, then reverse if confirmed |
| Twice in the file, once here | Resent under a new reference | Claim a return from the other bank |
| Unknown incoming credit | Wrong or closed account | Suspense, then return within the rail's time limit |

## Repairing an incident

1. **Stop the cause** first: feature flag, paused consumer. Repairing while it still happens doubles the work.
2. **Measure with a query**: which accounts, how much, since when. Save the query and its result.
3. **Find the pattern and confirm it on a few cases by hand**, including one that should not match.
4. **Book corrections** as journals of their own type, with a key derived from the incident and item (`inc-142:{paymentId}`), so that a rerun corrects nothing twice. Dry-run, get a second person's approval, start with a small batch.
5. **Follow the consequences**: interest, fees, tax, statements, customer messages, regulatory reporting.
6. **Prove it**: the detection query returns zero, the integrity checks pass. Then add the missing constraint, test and alert.

## What to monitor

Oldest `UNKNOWN` payment, suspense balance and age, outbox lag, integrity check result, end-of-day duration and completeness, idempotent replay rate (a jump means that a client is retrying hard), lock waits and deadlocks. Alert on *age*: one payment stuck for six hours matters, and it does not move an average.
