# SIP and mandates

Three separate things that are often merged into one table:

| Thing | What it is | Its own life |
|---|---|---|
| **Plan** | Invest this much in that, monthly on the 5th | Active, paused, cancelled, completed |
| **Mandate** | The bank's permission to debit up to a maximum | Pending, active, revoked, expired |
| **Instalment** | One due date of one plan | Scheduled, debited, failed, allotted, missed, skipped |

A mandate can serve many plans, and a plan can move to another mandate. Cancelling a plan does not revoke the mandate, and the customer should be told that.

## Dates

- Store the **chosen day** and compute from it. Adding a month to the last date turns the 31st into the 28th for ever after the first February.
- Keep the due date (identity) apart from the execution date (moved by holidays). Two instalments can be executed on one day. They are still two.
- Fund business days and bank business days differ, and both matter: the debit needs one and the allotment the other.
- Work in the market's time zone. A job at 00:10 UTC is already 05:40 in India.

## The scheduler

`SipScheduler` in the template:

1. Claims due plans with `FOR UPDATE SKIP LOCKED`, so that several instances share the work.
2. Inserts the instalment under a primary key of plan and due date. A repeat is impossible, whatever the scheduler does.
3. Creates the order under a key derived from both.
4. Moves the plan forward in the same transaction.

Run it *ahead* of the due date (`through` later than `today`) when a notice must be sent before the debit. An amount change or a pause after that point needs a rule: it applies from the next instalment, or cancels the one in flight if the provider still can. Tell the customer which.

**After an outage** do not debit three missed months in one morning. The template records them as `MISSED` and debits nothing. Asking the customer is the alternative.

ShedLock or a Quartz cluster reduces duplicate runs. It does not remove them, since a paused process can wake up after its lock expired. The unique key is the guarantee.

## The debit

- Presenting is not being paid. Results can take from seconds to days, depending on the kind of mandate.
- Check before each presentation: mandate active, amount within its maximum and its validity, notice sent in time.
- **Failure reasons differ.** Insufficient balance can be retried under the scheme's rules. Account closed or mandate revoked cannot: stop and tell the customer. Unknown is never retried.
- A retry is a new *attempt* on the same instalment. Both may succeed if the first was only slow, so the second payment has to be recognised as a conflict and refunded.
- After several failures in a row, providers or you may stop the plan. Make the number configurable, and the reason visible.

## Changes

- **Step-up** (10% more each year): store the rule and compute each instalment's amount when it is created. Then store that amount on it. Check that the mandate's maximum still covers it, well before the date.
- **Pause** has an end. The plan resumes by itself, on its chosen day.
- **Plan at the provider or with you?** If the registrar also holds the SIP registration, both sides can trigger an instalment. Decide who is the trigger, and reconcile the lists.

## Measure

Success rate by bank and by day, notices sent late, instalments not final after their usual time, mandates near expiry or below the next amount. Early in the month the volume is many times the average, so test with that and spread the load.
