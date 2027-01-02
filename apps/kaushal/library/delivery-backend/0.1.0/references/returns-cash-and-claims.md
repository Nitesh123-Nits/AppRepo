# Returns, cash and claims

## Return to origin

A returned parcel travels the whole chain again, backwards. It needs the same scans, a destination that may differ from the sender's address, and its own promise and price.

- Once a return has started, delivery is no longer possible by accident. The template refuses "out for delivery" while returning. If the customer calls, stopping the return is an explicit action.
- Who pays, and how much, depends on the reason (refused, wrong address, carrier's fault). So the reason must be right, and evidence kept.
- The sender must accept the parcel, and can refuse it as damaged. That handover needs proof too.
- Returns that customers start themselves are *new* shipments, linked to the first. Do not reuse the old number.

## Cash on delivery

```mermaid
flowchart LR
    D[Taken at the door] --> K[Courier owes it]
    K --> H[Counted at the hub]
    H --> B[Banked]
    B --> S[Paid to the sender, less fees]
```

Each arrow is a handover with an amount, a time and two parties. Each step can be short.

- The debt arises with the delivery, in the same transaction. It is the **full** amount due, whatever was collected. A shortfall is a case to look at.
- The deposit closes everything open at that moment. The counted amount is what was counted, and the difference is stored. An app that makes the clerk type the expected figure hides each loss.
- Limit the cash a courier may carry, counting what is still to come. It is a matter of their safety as much as of loss.
- Paying by a code at the door goes directly to the company. Confirm it by the payment provider's server message before handing over the parcel, and never by a screenshot.
- Payment to senders: per parcel, so that they can reconcile. Never one sum without details.
- If you hold money for others for days, keep it in a proper ledger. The `banking` skill in this repository covers it.

## Damage and loss

Record condition where custody changes, or nobody can say where it happened. Photos at pickup and at the first hub are worth most.

A claim has its own life: opened, evidence, decided, paid, closed, with deadlines from the contract and liability limited by weight or declared value. Paying a claim does not change the parcel's history. If a lost parcel turns up after the claim is paid, there must be a rule for whose it is.

## Weight

Senders declare, hubs measure. Charge by the larger of actual and volumetric weight, commonly `L x W x H / 5000` in cm and kg. The divisor is part of the contract, so make it a setting for each. Store both figures, the machine and a photo: weight disputes are the most frequent billing dispute.

## Courier pay

Compute from recorded events under a rule with a version, and store the explanation with each amount: base, distance, waiting, bonus, deduction. Late scans change yesterday's work, so close a period and carry corrections into the next. Deductions for loss or missing cash need evidence and a way to object, and in many places are limited by law.

## Carrier invoices

Compare each line with your booking: service, weight, zone, surcharges, returns. Typical errors are duplicate lines, charged cancellations and wrong weight. Do it by code from the first month.
