# India: rails and rules

Checked against RBI pages on **27 December 2026**. Rules, limits and dates change often. Open the linked source before relying on a number, keep every limit in configuration with an effective date, and let compliance decide. This is not legal advice.

## Rails

| Rail | Works | Engineering notes |
|---|---|---|
| **UPI** | Instant, all day, through NPCI | A pending or "deemed" outcome is normal, so status enquiry and reconciliation are core features. Limits differ by use case |
| **IMPS** | Instant, all day, through NPCI | A timeout is unknown. Use the verification request that NPCI's specification provides |
| **NEFT** | All day, settled in batches | Accepted is not credited. Unplaceable credits are returned. RBI sets no upper limit, though a bank may |
| **RTGS** | Real time, gross, available 24x7 since 14 December 2020 | Minimum 2,00,000 INR, no upper limit set by RBI. Final and irrevocable once settled. The UTR has 22 characters |
| **NACH / e-mandate** | Bulk debits and credits | Presentation, then a response file. Handle bounces and cancelled mandates |

Credits go by **account number**: RBI's RTGS FAQ warns that the beneficiary's name is not what routes the money. So confirm the name with the payer before sending, and validate IFSC against a list that is refreshed.

Sources: [RTGS FAQ](https://www.rbi.org.in/Scripts/FAQDisplay.aspx?Id=65), [NEFT FAQ](https://www.rbi.org.in/Scripts/FAQDisplay.aspx?Id=60).

## Failed transactions: deadlines and compensation

RBI's 2019 circular sets the outer limit for putting a failed transaction right. T is the calendar date of the transaction. Past the limit, compensation is 100 INR a day, and the bank must pay it **without waiting for a complaint**.

| Failure | Put right by |
|---|---|
| ATM: account debited, no cash | T + 5 |
| Card at a shop: debited, no confirmation | T + 5 |
| IMPS: debited, beneficiary not credited | T + 1 |
| UPI transfer: debited, beneficiary not credited | T + 1 |
| UPI to merchant: debited, merchant not confirmed | T + 5 |
| NACH: credit delayed or not reversed | T + 1 |

In code: store the deadline on the payment when it becomes unknown or failed, alert before it passes, and have a daily job compute and post the compensation with a key for each payment and day.

Source: [RBI/2019-20/67](https://www.rbi.org.in/scripts/NotificationUser.aspx?Id=11693&Mode=0). The page carries later status notes, so check them.

## Authentication

RBI's 2025 authentication directions had to be met by 1 April 2026. For domestic digital payments, unless exempted:

- at least two distinct factors;
- outside card-present payments, at least one factor is dynamic, unique to that transaction;
- compromising one factor must not weaken the other;
- the issuer may add risk-based checks.

SMS OTP is still allowed, but is no longer the only pattern to design for. Make factors pluggable, and bind the dynamic one to payee and amount.

Source: [Authentication mechanisms directions, 2025](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12898&Mode=0).

## Fraudulent transactions: new rules from 1 January 2027

Amendment directions of 24 June 2026 replace the older customer-liability framework for electronic transactions made **on or after 1 January 2027**. Separate versions exist for small finance, payments, rural and co-operative banks. For commercial banks, the parts that need code:

| Requirement | What to build |
|---|---|
| Bank's own deficiency: zero liability, whether or not the customer reported it | Cause recorded on the case |
| Third-party breach reported within 5 calendar days: zero liability | Store notification time separately from case creation |
| Loss after the customer reported is the bank's | Block the instrument at once on notification |
| The bank must prove customer liability | Keep authentication and device evidence |
| Provisional ("shadow") credit that the customer cannot spend and which costs them no interest or charges. For credit card fraud, within 5 calendar days | A credit with a matching hold, plus interest and fee treatment |
| Reversal is value-dated to the original transaction | Backdated value date, and interest recomputed (see `interest-and-eod.md`) |
| Decision within 45 days (domestic) or 60 days (cross-border) | Deadline and alert on the case |
| Instant SMS above 500 INR, and email for all when an address is held | Alert outbox, with delivery evidence |
| Small-value compensation for losses up to 50,000 INR, for one year, once per person | A separate claim flow with its own eligibility checks |

Transactions made before that date stay under the earlier rules, so choose the rule set by **transaction date**, not by complaint date.

Source: [Commercial Banks, Responsible Business Conduct, Third Amendment Directions, 2026](https://rbi.org.in/Scripts/NotificationUser.aspx?Id=13543&Mode=0).

## Also ask compliance about

Storage of payment data in India, KYC and periodic updates, reporting to FIU-IND, card tokenisation, cyber incident reporting, outsourcing and cloud, digital lending, and the DPDP Act and Rules. They shape architecture (regions, retention, vendors), so raise them during design. This file does not summarise them.

## Local details

- Format as lakh and crore (`12,34,567.00`) at the edge only. Store paise.
- Holidays differ by state, and rails that run all day still have non-working days for other processes.
- IST has no daylight saving, but servers usually run in UTC: 00:00 to 05:30 IST is the previous UTC date. This is a frequent cause of wrong daily limits and reports.
- PAN also means the tax identifier here, not only the card number. Name fields accordingly.
