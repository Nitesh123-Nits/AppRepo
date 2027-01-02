# Payments and transfers

## States

Name states after what is *known*, not after what is hoped.

```mermaid
stateDiagram-v2
    [*] --> RECEIVED
    RECEIVED --> REJECTED: validation, limits, risk
    RECEIVED --> RESERVED: hold placed
    RESERVED --> SUBMITTED: committed, then sent to rail
    SUBMITTED --> COMPLETED: rail confirms
    SUBMITTED --> FAILED: rail definitively rejects
    SUBMITTED --> UNKNOWN: timeout or unclear reply
    UNKNOWN --> COMPLETED: enquiry or settlement file
    UNKNOWN --> FAILED: enquiry or settlement file
    COMPLETED --> RETURNED: beneficiary bank sends it back
    REJECTED --> [*]
    FAILED --> [*]
    RETURNED --> [*]
```

- Persist `SUBMITTED` **before** the network call. If the process dies after sending, recovery finds the row and enquires. Written afterwards, the payment is invisible.
- Change state with a guard and check the count: `UPDATE payment SET status = 'COMPLETED' WHERE id = ? AND status IN ('SUBMITTED','UNKNOWN')`. Late, duplicate and out-of-order callbacks then do nothing.
- Keep each transition in a history table, with its source: API reply, webhook, enquiry, file or operator.
- `COMPLETED` is not `SETTLED`. Settlement between banks comes later and is tracked separately.

## Sequence

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Payment service
    participant L as Ledger
    participant R as Rail
    C->>P: POST /payments (Idempotency-Key)
    P->>L: place hold (reference = payment id)
    P->>P: commit SUBMITTED
    P->>R: send (end-to-end id = payment id)
    alt confirmed
        R-->>P: accepted
        P->>L: capture hold to settlement payable
    else rejected
        R-->>P: rejected
        P->>L: release hold
    else no answer
        P->>P: UNKNOWN, keep the hold
        P->>R: status enquiry with backoff
    end
```

Some banks debit at once and reverse on failure instead of using a hold. Both are valid. With debit-then-reverse the customer sees two statement lines, and the reversal must be guaranteed.

## Timeouts and retries

| What came back | Meaning | Do |
|---|---|---|
| Connection refused, DNS failure | Not sent | Retry with the same id |
| Read timeout, connection reset, HTTP 502 or 504 | Unknown | Enquire. Resend only if the rail documents that the same id is deduplicated |
| HTTP 500 | Usually unknown | Treat as unknown unless the provider's document says otherwise |
| Business rejection code | Failed | Release the hold. Do not retry automatically |
| Unrecognised code | Unknown | Enquire and alert. Never default to failed or success |
| Enquiry says "not found" | Possibly still in flight | Wait out the rail's window before treating it as failed |

Put a deadline on enquiries, after which the payment goes to an operations queue. It does not silently become failed.

## Idempotency at the API

- The client creates the key once per user intent (one tap of "Pay"), not once per HTTP attempt.
- Scope the key to the authenticated client, store a hash of the payload, and return the original status and body on a replay.
- Keep keys longer than the longest retry window, including mobile clients that come back online days later. Storing the key on the payment row avoids an expiry problem altogether.
- Respond `202` with the payment resource when the outcome is not final. `200 {"status":"SUCCESS"}` for something that was only accepted is a lie that support staff will pay for.

## Webhooks and messages

Verify the signature on the raw body, store the event under a unique provider event id, reply quickly, and process afterwards. Compare amount, currency and reference with your own record before acting. A forged or crossed callback must not be able to complete a payment.

Delivery is at least once. A consumer records the message id in the same transaction as its effect. Kafka's exactly-once semantics cover Kafka to Kafka, not your database or a bank's API.

**Outbox.** Write the event row in the posting transaction and publish it afterwards. Publishing inside the transaction announces money that may roll back. Publishing after commit without an outbox loses events in a crash. Key by account id where order matters.

## Scheduled and bulk payments

- Derive the key from the schedule: `standing-order:{id}:{due-date}`. A job that runs twice then pays once.
- Claim work with `FOR UPDATE SKIP LOCKED` or a unique run row, not by hoping that only one scheduler is alive.
- Decide what happens on a holiday, on the 31st, and after an outage (catch up, or skip). Write it down.
- A bulk file has a control total and count, is rejected if a file with the same hash was already processed, and reports a result for every line.

## Validation before money moves

Amount positive and within the currency's scale, accounts operable, sender owns the debit account (check on the server, from the token), limits consumed atomically, beneficiary allowed, cut-off time, screening result. Check limits where they are consumed: two parallel requests can both pass a "sum of today's payments" query.

## ISO 20022 names worth knowing

| Message | Purpose |
|---|---|
| `pain.001` | Customer asks their bank to pay |
| `pacs.008` | Bank to bank customer credit transfer |
| `pacs.002` | Payment status report |
| `pacs.004` | Payment return |
| `camt.056` | Request to cancel |
| `camt.053` / `camt.054` | Statement / debit and credit notification |

Carry the end-to-end id unchanged through every hop. It is what makes reconciliation possible. Character sets and field lengths vary by rail, so validate at entry instead of truncating silently.
