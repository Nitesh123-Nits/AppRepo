# Controls and security

## May this person buy this product?

Check at onboarding **and** at order time, because the answer changes:

- KYC status, by product. It can be valid for one and insufficient for another, and can lapse after approval.
- Residence, tax status, age, politically exposed person, sanctions.
- Risk profile against the product's risk, where suitability applies. Store the answers, the version of the questionnaire and the result. If the customer goes ahead despite a mismatch, store what they were told and accepted.
- Minor accounts: the guardian acts, and authority changes when the minor comes of age.

Fail closed for new purchases when the KYC service is down. Do **not** block a redemption for the same reason without asking compliance, as people must be able to get their money.

## The bank account

Money comes from and returns to an account in the investor's own name.

- Verify ownership by a name match with a threshold, and send unclear ones to review. Names are spelled differently, so exact matching rejects honest people.
- Payment from another person's account is third-party money. Detect it from the payer details that the gateway returns, and refund it.
- **Changing the payout account is the main attack.** Require strong authentication, notify the *old* contact details, and block payouts to the new account for a cooling-off period.

## Object access

Orders, folios, statements and mandates: put the investor from the token into every query, and return 404 when nothing matches. Statement downloads are the usual leak, through a guessable file name or a link that never expires. Partner and advisor access is scoped to their own clients, and logged.

## Consent

Store who agreed to which text version, when, and on which screen. For a changed price or premium the old consent does not count. Redemption needs confirmation by the investor with a second factor. An app session is not enough.

## Data

- Tax ids, account numbers, health answers and nominee details: encrypt, mask on display, and leave out of events. Send an id, and let the consumer that needs the detail ask for it.
- For lookups by tax id store a keyed hash (HMAC). A plain hash of a short, structured id can be brute-forced.
- `toString()`, HTTP client debug logs, exception messages and analytics events are the usual leaks.
- Share with each provider only the fields it needs, over mutual TLS or signed requests. Rotate keys with an overlap.

## Abuse to expect

- Quote sniping: ordering on a stale metal price after the market moved. Keep validity short and check it on the server.
- Buying with a stolen card or account and redeeming at once to another. Pay out only to the source, and hold recent purchases until the payment can no longer be reversed.
- Referral and cashback farming through many small orders and quick redemptions. Reward after the holding period.
- Changing the amount in the client between quote and payment. The server's order is the only amount.

## Manual operations

Correcting units, forcing a status, waiving a charge, releasing a payout: proposed by one person, approved by another, executed as the same events the system uses. "Set status" as an admin button bypasses every invariant.

## Words

Whether an app *advises*, *distributes* or only *executes* is a licensing question, and a "recommended for you" list may cross the line. When asked to build ranking, nudges or default choices for investments, raise it with compliance before writing code.
