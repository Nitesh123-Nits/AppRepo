# Ledger, balances and locking

## Contents
Sides and account types · Common journals · Posting algorithm · Locking · Hot accounts · Reversals · Splitting amounts · Foreign currency · Sharding

## Sides and account types

From the bank's side of the books:

| Type | Examples | Increased by | Normal balance |
|---|---|---|---|
| Asset | Cash, loans given, balance at the central bank, settlement receivable | Debit | Debit |
| Liability | Customer savings and current accounts, term deposits, suspense payable | Credit | Credit |
| Income | Fees, interest earned on loans | Credit | Credit |
| Expense | Interest paid on deposits, losses | Debit | Debit |

A customer's statement says "credited" when money arrives, which matches the bank's books because their deposit is the bank's liability.

Store a balance on its normal side, so that a healthy account is positive whatever its type. Then `change = side == normalSide ? +amount : -amount`.

## Common journals

| Event | Debit | Credit |
|---|---|---|
| Transfer inside the bank | Sender's account | Receiver's account |
| Outgoing payment, accepted by the rail | Sender's account | Rail settlement payable |
| Rail settles that payment | Rail settlement payable | Balance at central bank |
| Incoming payment | Rail settlement receivable | Customer's account |
| Incoming payment, account cannot be matched | Rail settlement receivable | Suspense payable |
| Fee with tax | Customer's account (total) | Fee income (net), tax payable (tax) |
| Interest accrued on deposits (daily) | Interest expense | Interest payable |
| Interest paid to customer | Interest payable | Customer's account |
| Loan paid out | Loan asset | Borrower's account |
| Loan instalment | Borrower's account | Loan asset (principal), interest receivable or income (interest) |

Money that cannot be placed goes to a **suspense** account with an owner, a reason and an age. It never goes nowhere, and a growing suspense balance is an alert.

## Posting algorithm

`assets/ledger/java/.../PostingService.java` implements this in one transaction:

1. Validate that the lines balance per currency and every amount is positive.
2. Read the business date with a shared lock.
3. Insert the journal with `ON CONFLICT (client_id, idempotency_key) DO NOTHING`. No row inserted means a duplicate: compare the request hash, then return the original result or reject.
4. Lock all accounts in id order.
5. Check status, currency and available balance.
6. Insert the postings with the running balance, then update the account rows.

Inserting the key first matters. A concurrent duplicate waits on the unique index until the first one finishes, and so cannot post in parallel. "Select the key, and insert it if missing" has a gap between the two steps.

Step 3 relies on `READ COMMITTED`, so that the waiter can then see the row it lost to. Under `REPEATABLE READ` or `SERIALIZABLE`, PostgreSQL raises a serialization error instead, and the whole transaction must be retried.

A rejected attempt (insufficient funds) rolls back and leaves no key behind, so the same key can succeed later. If the caller must get the same rejection on every retry, record the rejection in its own table in a separate transaction.

## Locking

- **Order.** Lock accounts in one global order everywhere. A to B and B to A at the same moment otherwise deadlock. This includes holds, fees and jobs, not only transfers.
- **Conditional update.** For a single-account debit this is enough, and short:

  ```sql
  UPDATE ledger_account SET balance_minor = balance_minor - :amount
  WHERE id = :id AND status = 'ACTIVE'
    AND balance_minor - held_minor + overdraft_limit_minor >= :amount
  ```

  Zero rows updated means rejected. Ignoring that count is a bug.
- **JPA.** `findById` followed by `setBalance` is a lost update unless the entity has `@Version` or was loaded with `PESSIMISTIC_WRITE`. With `@Version`, retry the *whole* transaction in a new persistence context, with the same idempotency key.
- **Self-calls.** A `@Transactional` method called from the same Spring bean gets no transaction. `synchronized` protects one instance only.
- **Redis locks** can expire while the holder is still working. They may reduce contention, but the database constraint must be what guarantees correctness.
- **Timeouts.** Set `lock_timeout` and a statement timeout, so a stuck transaction does not take the pool down with it. A lock timeout is safe to retry with the same key.

## Hot accounts

Every transfer credits a different customer but the same fee or settlement account, so that one row serialises the system. In order of preference:

1. Sub-accounts: `FEE_INCOME_00` to `FEE_INCOME_15`, chosen by hashing the journal id. Reports sum them.
2. Book the customer leg against an unsettled account that keeps no cached balance, and roll it up periodically.
3. Batch many movements into one journal, keeping the item detail.

A cached balance on an internal account is optional. A posting on it is not.

## Reversals

- One reversal for each journal, guaranteed by a unique `reversal_of`.
- Lines are the exact mirror of the original. A partial refund is not a reversal: it is a new journal of its own type, linked to the original, with the total refunded capped in the same transaction.
- The customer may have spent the money already. Decide with the business: refuse, create a hold for future credits, or book a receivable. The template refuses.
- Fees, tax and interest that came from the original usually need reversing too. Ask.

## Splitting amounts

Dividing 100.00 by 3 gives 33.33 three times and loses 0.01. Allocate by largest remainder: floor each share in minor units, then hand the leftover units out one by one in a fixed order. Assert that the shares sum to the total.

## Foreign currency

A journal balances *per currency*. An exchange has four lines, through the bank's position accounts:

```
DR customer INR   8,300.00 INR      CR FX position INR   8,300.00 INR
DR FX position USD  100.00 USD      CR customer USD        100.00 USD
```

Store the rate, its source, its timestamp and the quote id. Do not assume two decimals: JPY has none and KWD has three.

## Sharding

Do this last. When accounts live on different shards, one transaction cannot cover both. Post on the sender's shard against a clearing account, deliver a message, and post on the receiver's shard from its own clearing account. The clearing accounts net to zero across shards once nothing is in flight, and that is the check to monitor.
