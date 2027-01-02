# Controls and security

## Maker-checker

For manual postings, reversals, limit or rate changes, unfreezing, beneficiary overrides and user permissions:

- Store the *proposed change* as data. Approval executes exactly that stored payload, not something sent again with the approval.
- `checker != maker` is enforced on the server and as a database constraint. Compare people, not user names, if one person can hold two logins.
- Re-validate at approval. The balance, the account status or the limit may have changed since.
- Approval happens once: `UPDATE ... SET status = 'APPROVED' WHERE id = ? AND status = 'PENDING'`, then check the count.
- Requests expire. Larger amounts can need more approvers.
- No bypass flag, not even for administrators. Emergency access exists as its own audited path.

## Authorisation

Broken object-level authorisation is the classic banking API flaw: a valid token for customer A, and an account id that belongs to B. Put ownership in the query (`WHERE id = :accountId AND customer_id = :tokenCustomer`) and return 404. Random ids help, but they are not a control. For joint and corporate accounts, check the mandate too.

Require fresh, stronger authentication for a new beneficiary, a large payment or a changed phone number, and bind it to the payee and amount so that an approval cannot be reused for another payment. A cooling-off period with low limits after a new device or beneficiary stops much account-takeover fraud.

## Limits

Per transaction, per day, per channel, per beneficiary. Consume a limit in the same transaction as the hold, with a conditional update on a counter row for customer, limit and business date. Give it back only on a definite failure, not on an unknown.

## Audit

Append-only: who, what, before, after, when, from where, on whose approval, and with which correlation id. Write it in the same transaction as the change, or there will be changes with no trail. The application's database user has no `UPDATE` or `DELETE` on it. Application logs are not an audit trail.

## Data protection

- Mask account numbers in logs, URLs, error messages, support screens and analytics. Do not put them in query strings.
- `toString()` on entities and records, request logging filters and exception messages are the usual leaks.
- Encrypt identity documents and similar fields with keys from a KMS or HSM. For equality search store a keyed hash (HMAC), because a plain hash of a 10 to 16 digit number is quickly brute-forced.
- Non-production environments use synthetic data. Masked copies of production tend to be reversible.
- Retention and erasure pull against each other. Financial records usually have a legal minimum period, so record the basis, and delete the rest.

## Fraud and AML hooks

Engineering provides the hook, and the compliance team owns the rules.

- Screening has three results: clear, hit and **unavailable**. The last needs an explicit policy, normally hold and do not approve.
- Hold a suspicious payment in a neutral state such as "under review". In many countries telling a customer that a report was filed is an offence, so do not expose the reason through the API, a notification or an error code.
- Structuring means splitting amounts to stay under a threshold, so rules need aggregates over time, not only single amounts.
- Rescreen existing customers when lists change.

## Operations access

No direct writes to production tables. Repairs go through the application's own reversal or adjustment operations with maker-checker. Reads of customer data by staff are logged too.
