---
name: payment-gateway-integration
description: "Integrates payment providers (Razorpay, Stripe, Adyen and similar) - order creation, webhook verification, state handling, refunds, timeouts and reconciliation. Use when adding checkout payments, handling payment webhooks, refunds or UPI flows, or fixing paid-but-not-confirmed orders."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Payment Gateway Integration

## Purpose

Confirm an order exactly when its money has arrived, whatever the network does.

## Scope

Covers card, UPI and wallet payments through a provider's hosted page or SDK. Your own ledger is in financial-transactions.

## When to use

- Adding or changing a payment provider.
- Customers paid, but their order is not confirmed.

## When not to use

- Storing or processing raw card numbers. That brings the full scope of PCI DSS. Use the provider's hosted fields.

## Prerequisites

- The provider's sandbox, its webhook secret and its documentation for status enquiry.

## Core principles

- The browser's redirect is a hint. The verified webhook or a status query is the truth.
- Webhooks arrive late, twice, in any order, or not at all.
- Your database decides the amount. The client never does.

## Mandatory engineering rules

1. Create your own payment record with an id before you call the provider, and pass that id as reference and idempotency key.
2. Compute the amount on the server from the stored order.
3. Verify the webhook signature over the **raw** request body with a constant-time comparison, before you parse it.
4. Store the event with its provider id under a unique constraint, answer 2xx fast, and process it afterwards.
5. Before confirming, compare amount, currency, order reference and merchant account with your record.
6. Move the state with a conditional update (`WHERE status IN (…)`), so that a late "pending" never overwrites "captured".
7. After a timeout, mark the payment unknown and query its status. Do not create a second charge.
8. Run a job that queries the provider for payments that stay pending beyond a few minutes.
9. Decide what happens when money arrives after the order expired: fulfil or refund, automatically.
10. Treat a refund as its own record with its own key and states. Never let refunds add up to more than the captured amount.
11. Reconcile the settlement file every day, including fees.
12. Keep keys per environment in a secret manager. Support two webhook secrets during rotation.

## Recommended implementation patterns

- A `PaymentProvider` interface in your own words, with one adapter per provider.
- Let the success page poll your backend and show "confirming" in the meantime.

## Project structure

```
payment/
├── PaymentService.java
├── PaymentProvider.java
├── webhook/WebhookController.java, WebhookVerifier.java
├── job/PendingPaymentSweeper.java
└── adapter/RazorpayProvider.java
```

## Naming conventions

- Keep three ids apart: `orderId` (yours), `paymentId` (yours), `providerPaymentId` (theirs).

## Security requirements

- Never log full provider payloads. They contain personal data.
- Accept webhooks without login, but only with a valid signature, a size limit and a timestamp tolerance if the provider sends one.
- Alert on mismatched amounts. They can be an attack.

## Performance considerations

- Acknowledge webhooks in well under a second, or the provider retries and adds load.

## Testing requirements

- Send each webhook twice, in reverse order, and with a wrong signature.
- Close the browser after paying: the order is still confirmed.
- Time out the create call: no second charge.
- Two parallel partial refunds never exceed the payment.

## Anti-patterns

- Confirming the order in the success redirect.
- Verifying the signature over JSON that was parsed and written again.
- Calling the provider inside a database transaction.
- Returning 500 for an event type you do not know. Store it and answer 2xx.

## Code examples

- [`examples/WebhookVerifier.java`](examples/WebhookVerifier.java): HMAC over the raw bytes, constant-time comparison, and two secrets during rotation.

## Implementation checklist

- [ ] No order is confirmed without a verified webhook or a status query.
- [ ] Amount and currency are compared before confirmation.
- [ ] Webhook events are unique in the database.
- [ ] A sweeper resolves payments that stay pending.
- [ ] Refunds cannot exceed the captured amount.

## Definition of Done

- With webhooks switched off for an hour, all payments still end in the right state.
- The daily reconciliation has no unexplained difference.

## References

- [Stripe: webhooks](https://docs.stripe.com/webhooks)
- [Razorpay: webhooks](https://razorpay.com/docs/webhooks/)
- [PCI Security Standards Council](https://www.pcisecuritystandards.org/)
