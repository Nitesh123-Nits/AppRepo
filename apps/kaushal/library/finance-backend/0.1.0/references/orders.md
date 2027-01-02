# Orders

## States

```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> PAID: payment confirmed
    CREATED --> PAYMENT_FAILED
    CREATED --> EXPIRED: no payment in time
    PAID --> PLACING: worker claims it
    PLACING --> PLACED: provider accepts
    PLACING --> ALLOTTED: allotment overtakes the reply
    PLACED --> ALLOTTED: units confirmed
    PLACING --> REFUND_PENDING: rejected
    PLACED --> REFUND_PENDING: rejected
    PAYMENT_FAILED --> REFUND_PENDING: money arrives late
    EXPIRED --> REFUND_PENDING: money arrives late
    REFUND_PENDING --> REFUNDED
    ALLOTTED --> [*]
    REFUNDED --> [*]
```

`PLACING` means *we may have called the provider and do not know the result*. Nothing leaves it by a blind retry: enquire with your own order reference first.

`EXPIRED` and `PAYMENT_FAILED` look final and are not, because a bank can confirm a debit after the gateway gave up.

## Three outcomes

| Event | State | Outcome |
|---|---|---|
| The same payment confirmed again | Paid or later | Ignored |
| A **different** payment for the same order | Paid or later | Conflict: the customer paid twice |
| Payment for another amount or currency | Any | Conflict |
| Acceptance after allotment | Allotted | Ignored |
| The same allotment, now from the file | Allotted | Ignored |
| Another number of units for the same order | Allotted | Conflict: a provider correction |
| Allotment | Refund pending | Conflict: they would get both |
| Rejection | Allotted | Conflict |

A conflict changes nothing, is stored, raises an alert, and lands in a queue that someone owns. In the template it is a row in `order_event`. Return HTTP 200 to the webhook once it is stored, or the provider will resend it for days.

## Placement worker

```java
Transition claim = orders.apply(orderId, "placement-worker", attemptId, new PlacementStarted()); // commits
if (claim.outcome() != Outcome.APPLIED) return;           // someone else has it
ProviderReply reply = provider.place(orderId, request);   // outside any transaction
switch (reply) {
    case Accepted a -> orders.apply(orderId, "placement-reply", a.reference(), new PlacementAccepted());
    case Rejected r -> orders.apply(orderId, "placement-reply", r.reference(), new PlacementRejected());
    case Unknown u  -> { }  // stays PLACING; the enquiry job resolves it
}
```

Send your order id as the provider's client reference, so that an enquiry is possible when their reference never reached you.

If the enquiry says that the order does not exist, wait out the provider's processing window. After that, send again with the *same* reference, and only if they reject duplicates. Otherwise it goes to a person.

## Refunds

- The refund row is an **obligation**, written in the same transaction as the state change. Paying it is separate work, with the order id as its key.
- Refund to the source account. Sending it elsewhere is a money-laundering route.
- Whoever holds the money sends the refund. If the provider holds it, your job is to track and chase, and to say so in the app.
- Refunds also time out. `REFUND_PENDING` ends on confirmation, not on "request accepted".
- Partial allotment exists for some products (IPOs, bonds): part allotted, part refunded. Model it as two amounts, not as a status.

## Cancellation

Before placement it is a refund. After placement it is a *request* to the provider, which can lose the race against allotment. Do not show "cancelled" until they confirm.

## Creating an order

- The client generates the id once for each review screen, and it is unique per investor. A repeat with other details is an error.
- Validate again on the server at order time: minimum and multiple amounts, product open, KYC, bank account verified, limits, quote still valid.
- Store the terms that the customer saw: quote or price rule, charges, plan and option, document versions, consent time.

## Stuck orders

Alert on age by state, with a limit that fits each one: `PLACING` minutes, `PAID` minutes, `PLACED` until the expected allotment date, `REFUND_PENDING` days. Count business days with the provider's calendar.
