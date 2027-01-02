# Testing banking code

Use the real database engine (Testcontainers, or a service in CI). H2 does not reproduce PostgreSQL's locking, `ON CONFLICT` or deferred constraints, so a green H2 concurrency test means nothing.

`tests/banking` in this skill's repository shows every ledger test below as working JUnit.

## What each money path needs

| Test | Passes when |
|---|---|
| Same request twice, one after the other | One journal, same result |
| Same request 16 times at once | One journal, 15 replays |
| Same key, different amount | Rejected |
| 16 parallel debits of 100 from 1,000 | Exactly 10 succeed, balance 0 |
| A to B and B to A in parallel, many rounds | No deadlock, total unchanged |
| Unbalanced, edited or deleted entry by raw SQL | The database refuses |
| Reversal twice | The second is refused |
| Rail times out | Status is unknown, hold kept, no second send |
| Late success after unknown | Completes once |
| Duplicate and out-of-order callback | No effect |
| Crash between send and record | Recovery enquires and does not resend |
| Batch killed halfway and rerun | The same result as one clean run |
| Another customer's account id | 404 |
| Maker approves own request | Refused |

After *every* test, run the integrity checks. A test that asserts only the API response can pass while the ledger is wrong.

## Making concurrency tests mean something

- Release all threads from one latch, and give each its own connection. A pool smaller than the thread count can hide the race, or hang.
- Do not put `@Transactional` on the test. The threads would not see its uncommitted data, and it rolls back what you want to check.
- **Break the code to check the test.** Remove the lock or the sort, and see it fail. If it still passes, it proves nothing.
- Repeat ordering tests for several rounds: a deadlock needs luck.

## Property tests

Generate random sequences of deposit, transfer, hold, capture, release and reverse. After each one: debits equal credits, no customer account is below its floor, cached balances equal the sums. For allocation and schedules: the parts sum to the whole, for any amount and any count.

## Dates and amounts

Fix the clock and set the business date. Cover: 29 February, month ends, year end, a holiday, one second either side of cut-off, a zero-decimal currency, one minor unit, the largest amount, a zero interest rate.

## Rail simulator

Contract-test against the provider's sandbox, but simulate failure locally. WireMock can delay, reset the connection or answer twice. The valuable case is *the rail processed it and the reply was lost*, which sandboxes rarely offer.
