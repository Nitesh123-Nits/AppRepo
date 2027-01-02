# Testing investment flows

`tests/finance` in this skill's repository shows the order, redemption and SIP cases below as working JUnit, on PostgreSQL.

## Cases every order flow needs

| Case | Passes when |
|---|---|
| Same allotment by webhook, poll and file at the same moment | Units credited once |
| Allotment before the acceptance reply | Allotted, and the later acceptance is ignored |
| Payment confirmed after expiry | Refund obligation exists |
| Second payment with another id | Conflict recorded, first order unaffected |
| Rejected after payment | One refund, even when the rejection arrives twice |
| Allotment while the refund is pending | Conflict, no units |
| Provider timeout, then "accepted" on enquiry | One order at the provider |
| Two workers pick up the same order | One call |
| Units off by a factor of ten | Conflict, not a credit |
| 16 parallel redemptions, enough for 3 | Exactly 3 accepted |
| Redemption rejected | Units free again |
| Another investor's order id | 404 |

After every test run the integrity checks. They find the wrong credit that the assertion did not think of.

## SIP

- 29, 30 and 31 across February, in leap and normal years
- Due on a holiday that follows a weekend
- Scheduler killed after the order and before the plan moved: rerun, one debit
- Several schedulers at once
- Down for two months: nothing debited for the past
- Paused, amount changed, or cancelled between notice and debit
- Mandate maximum below a stepped-up amount

## Cut-off

Table-driven, one row per case: category, type, accepted at, funds at, expected NAV date. Include one second either side, a holiday, a weekend, and money that arrives a day late. Pass time in. Never read the clock inside the function.

## The fake provider

A small HTTP stub with switches: slow, reply lost after processing, duplicate webhook, webhook before reply, unknown code, wrong amount, missing file, corrected file. It keeps its own list of orders, and the last assertion compares its list with yours. That comparison is the test that matters.

## Property tests

Generate random sequences of events for one order, in any order, with duplicates. Always: units are credited at most once; never both a confirmed refund and units; money received always leads to units, a refund or a recorded conflict; no event vanishes without a row.

## Check the tests

Remove the lock, the reservation check or the unique key, and see the test fail. This repository's CI does that on each push.
