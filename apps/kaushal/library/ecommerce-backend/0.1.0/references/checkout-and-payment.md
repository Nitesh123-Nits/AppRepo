# Checkout and payment

## Cart

- Low stakes: last write wins is mostly fine. Reserve nothing in it, or a few abandoned carts empty the shop.
- Merging a guest cart after login: the higher quantity is the usual choice. Adding them surprises people. Make the merge repeatable, as the login may be retried.
- On each view refresh price and availability, and say what changed.

## Placing the order

`OrderService.place` in the template, in one transaction:

1. Compute the total on the server.
2. Insert the order under the unique checkout id. On a repeat return the existing one, *before* comparing prices, since the retry must find its order.
3. Refuse when the total differs from what the customer saw.
4. Reserve stock in SKU order, all or nothing.
5. Write the lines with their prices and shares of the discount.
6. Take the coupon.

After the commit create the payment at the gateway, with the order id as the reference and idempotency key. If that call times out, asking again with the same key is safe where the gateway documents it.

The checkout id is made when the *screen* opens. Made on each click, it protects against nothing.

## Payment results

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT
    PENDING_PAYMENT --> CONFIRMED: right amount, in time
    PENDING_PAYMENT --> CANCELLED: expired or cancelled
    CONFIRMED --> [*]
    CANCELLED --> [*]
```

| Arrives | Do |
|---|---|
| Confirmation, right amount | Confirm, and turn the reservation into a sale |
| The same one again | Nothing |
| Confirmation after cancellation | Refund. Or, if stock is still there and the customer wants it, a *new* reservation |
| A second payment for a paid order | Refund the second |
| Another amount or currency | Refund, and alert |
| Failure | Keep the order open until it expires. The customer will try another method |
| Nothing | Ask the gateway before expiring, if it can be asked |

**The webhook or a server-side enquiry confirms an order. The browser's return page never does**, because the customer controls it. Verify the signature on the raw body, and compare order, amount and currency with your own record.

Payment and expiry race, and both lock the order row. Whoever comes second sees the other's result.

## Authorise and capture

With cards you can block the amount at checkout and capture at dispatch. It avoids refunds for items that were not found. But authorisations lapse after some days, captures can fail, and several shipments need several captures, which not every gateway allows.

## Cash on delivery

- Nothing is paid at checkout, so confirming an order is a *risk* decision: value limits, refusal history, address quality, and a confirmation step for new customers.
- A refused parcel comes back, and its stock with it, after days.
- The courier holds the money and pays out later in one sum. Reconcile the remittance for each parcel. Collected and remitted are two states.
- Refunds need a bank account or store credit, as there is no card to send it to. Verify it.

## Saga across services

If stock, order and payment are separate services: create the order as pending, reserve with an expiry, charge, confirm. Each step has an undo, and each undo can be repeated. The *expiry* is what makes it safe: even if the orchestrator dies, the reservation frees itself. Payment is the pivot. Before it, undo. After it, go forward or refund.

## Card data

Use the gateway's hosted fields or page, so that numbers never reach your servers, logs or analytics. Keep the token, the last four digits and the brand.
