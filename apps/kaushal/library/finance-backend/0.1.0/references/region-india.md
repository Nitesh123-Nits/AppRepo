# India

Checked on **27 December 2026**. Limits, cut-offs and timelines change often. Confirm against the linked source, keep each value in configuration with an effective date, and let compliance decide. This is not legal, tax or investment advice.

Where a row says "secondary", the figure comes from a commentary and not from the regulator's own page. Confirm it before use.

## Mutual funds (SEBI)

New base documents apply in 2026: the SEBI (Mutual Funds) Regulations, 2026, and the Master Circular for Mutual Funds of 20 March 2026. References in older code and documents to the 1996 regulations or earlier circulars need updating.

**Cut-off and NAV** (secondary):

| Transaction | Cut-off | NAV |
|---|---|---|
| Purchase, switch-in: equity, debt, hybrid | 3:00 pm | The business day on which the **money is available to the fund** before cut-off, whatever the amount |
| Purchase, switch-in: liquid and overnight | 1:30 pm | Runs one day behind: the day before the money is available |
| Redemption: equity and debt | 3:00 pm | Same day, or the next business day after cut-off |
| Redemption: liquid | 3:00 pm | The day before the next business day |
| Redemption: overnight | 3:00 pm, or 7:00 pm online | The day before the next business day |

Liquid and overnight funds have NAVs for non-business days, so "previous NAV" and "previous business day" differ over a weekend.

**Money path.** Distributors, advisers, brokers and platforms may not pool investors' money or units: it moves between the investor and the fund through recognised channels. So do not design a wallet or nodal account in the middle of a mutual fund purchase, and expect that refunds come from the fund's side. Payment must come from the investor's own account. A consultation in May 2026 proposed limited exceptions for third-party payments, so check its outcome.

**Payout.** Redemption proceeds are due within 3 working days, or 5 for schemes with at least 80% overseas. Interest of 15% a year is due for delay. Track the due date for each redemption.

**Stamp duty** is 0.005% on purchase, SIP instalment, switch-in and reinvestment, and not on redemption. Fund houses compute it *inclusively*: `net x 0.005 / 100.005`. For 10,000.00 that rounds to 0.50, so 9,999.50 buys units.

Sources: [Master Circular listing](https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=1&ssid=6&smid=0), [consultation on third-party payments](https://www.sebi.gov.in/sebi_data/attachdocs/may-2026/1779276447538.pdf), [cut-off, secondary](https://www.taxmann.com/post/blog/mutual-fund-cut-off-time-applicable-nav), [stamp duty, fund house](https://mf.nipponindiaim.com/investoreducation/stamp-duty).

## Recurring debits (RBI)

The E-mandate Framework of 21 April 2026 covers cards, UPI and prepaid instruments, and replaced eight circulars. The published summary does not mention NACH, which runs under its own NPCI rules.

| Rule | For the scheduler |
|---|---|
| Registration, change and withdrawal need an additional factor | Send the customer to the issuer's flow. Do not change the maximum silently |
| First debit needs an additional factor, which may be combined with registration | The first instalment is a separate path |
| Later debits need none up to 15,000 INR. For **mutual fund subscriptions, insurance premiums and credit card bills**, up to 1,00,000 INR | The limit depends on the category. Above it, plan for the customer to approve |
| The issuer notifies the customer at least 24 hours before the debit, and the customer can opt out of that one debit | Submit early enough. An opt-out is a **skipped** instalment, not a failure, and must not be retried |
| A mandate has a validity and, if variable, can have a customer maximum | Check both before each presentation |

Source: [text of the framework](https://taxguru.in/rbi/rbi-issues-consolidated-directions-digital-payments-e-mandate-framework-2026.html) (secondary copy).

## Digital gold

SEBI's press release 70/2025 of 8 November 2025 warned that digital gold sold by online platforms is neither a security nor a regulated commodity derivative, and lies outside its purview. Gold ETFs, exchange-traded commodity derivatives and electronic gold receipts are the regulated routes. For engineering: do not reuse mutual fund wording such as "SEBI regulated" in shared templates, keep the disclosures configurable for each product, and reconcile the vault's record with care, as no regulator's process stands behind it.

Source: [report on the release](https://taxguru.in/sebi/sebi-warns-investors-digital-gold-deals.html) (secondary).

## Insurance (IRDAI)

Under the 2024 policyholder protection rules and master circular:

- Free look: 30 days from **receiving** the policy document. The refund is due within 7 days of the request.
- For life and health, no premium deposit is to be taken with the proposal. Premium is collected after acceptance, and cover starts only when it is received.
- A decision on a proposal is due within 7 days.
- Bima-ASBA lets the premium be *blocked* in the customer's account until underwriting ends.

So "proposal accepted, waiting for premium" and "amount blocked, not debited" are real states. The circular has exceptions by product, so confirm them for yours.

Source: [IRDAI circular, September 2024](https://cdn.taxguru.in/wp-content/uploads/2024/09/IRDAI-Strengthens-measures-to-empower-the-Policyholders.pdf) (copy).

## Also ask compliance about

KYC registration and its status values, nomination, FATCA and CRS declarations, tax deducted at source and capital gains reporting, account aggregator consent, the DPDP Act and Rules, SEBI's cyber security framework, advertising codes, and whether the app counts as distributor, adviser or execution-only platform. This file does not summarise them.
