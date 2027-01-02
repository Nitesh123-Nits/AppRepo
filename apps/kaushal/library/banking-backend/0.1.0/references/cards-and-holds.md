# Cards and holds

## A hold is not a posting

A hold lowers the available balance and leaves the ledger balance alone. It appears as "pending", earns interest like the rest of the balance, and has no journal. `HoldService` in the template implements place, capture and release.

| Event | Ledger | Held | Available |
|---|---|---|---|
| Start | 1,000 | 0 | 1,000 |
| Authorise 800 | 1,000 | 800 | 200 |
| Clear 750 and release the rest | 250 | 0 | 250 |

Releasing the hold and posting the debit must be one transaction. Separately, a crash between them either frees money already spent or charges twice against the available balance.

Every hold has a reference (unique, so that retries are harmless), an expiry and a reason. An expiry job must release holds, because `expires_at` in the past frees nothing by itself.

## Card life cycle

1. **Authorisation**: real time, usually within a second or two. Approve or decline, and place a hold.
2. **Clearing**: a file or message, often one to several days later, with the final amount. This is when the debit is booked.
3. **Settlement**: net amounts move between the banks and the network.
4. **Dispute**: possible for months afterwards.

What goes wrong in practice:

- **The clearing amount differs** from the authorisation: tips, fuel, hotels, foreign exchange. Match on network identifiers, not on amount.
- **One authorisation, several clearings** (split shipments), or a clearing with **no** authorisation (offline terminal, force post). The bank generally still has to book it, even beyond the available balance. That is a deliberate forced posting path with its own type and permission, not a relaxed check for everyone. The template does not include one.
- **Clearing after the hold expired.** Book it anyway.
- **Reversal messages** can arrive before the authorisation they reverse, or twice. Store them, and match when the original arrives.
- **Stand-in processing**: the network approved while the bank was down. Those approvals arrive later as facts.

## Disputes

Model a dispute as its own case, linked to the transaction, with reason, evidence, deadlines and outcome. A temporary credit to the customer is a posting against a disputes receivable account, not an edit of the purchase. If the dispute is lost, a further posting takes the credit back.

## Card data

- Full card numbers belong in a tokenisation vault. Other services carry a token and the last four digits. This also keeps them out of PCI DSS scope as far as possible.
- PCI DSS forbids keeping sensitive authentication data (CVV, full track data, PIN blocks) after authorisation, even encrypted. Issuers have a narrow exception, which the security team must confirm.
- PIN verification happens inside a hardware security module. Application code never sees a clear PIN.
