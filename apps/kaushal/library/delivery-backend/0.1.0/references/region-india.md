# India

Checked on **27 December 2026**. Rules, rates and dates change. Confirm against official text, keep each value in configuration with an effective date, and let a professional decide. This is not legal or tax advice. The sources below are **commentaries and news**, not the official text.

## E-way bill (GST, rule 138)

Needed before moving goods when the consignment is worth more than 50,000 INR including tax. Some states set another limit for movement within the state, so the limit is a table by state.

| Rule | For the system |
|---|---|
| Valid one day for each 200 km *or part of it* (20 km for over-dimensional cargo) | Compute the expiry, and compare it with the plan *before* departure |
| A day ends at midnight of the following day | Do not add 24 hours |
| Extension only from 8 hours before to 8 hours after expiry | Alert before the window opens. A missed window needs a new bill |
| No bill for a document older than 180 days. No extension beyond 360 days from generation | Matters for long returns and stored goods |
| Part B holds the vehicle | A change of vehicle at a hub is an update, so it belongs to the line-haul departure step |
| Cancellation within 24 hours, unless checked on the way | A state of its own |

One vehicle carries many consignments, and one consignment may change vehicles several times. Model bill, consignment and trip separately. Returns need documents too.

A closure step for e-way bills was announced and then paused in 2026. Check its state before building it.

Sources: [rules and limits](https://subsidysetu.com/blog/e-way-bill-rules-msme), [extension and caps](https://accountune.com/e-way-bill-2026-complete-guide), [closure paused](https://takkada.com/blog/e-way-bill-closure-rule-2026/).

## Addresses

- The PIN code is the most reliable field, but one covers a large area with many thousands of homes. Use it for serviceability, not for the door.
- **DIGIPIN** from India Post is a 10-character code computed from latitude and longitude, for cells of about 4 x 4 m. It is open, needs no lookup, names a *place* and not a person, and adds to the postal address. Store it as an additional position with its source. It does not contain the floor or flat.
- **DHRUVA**, a layer of address labels (like `name@provider`) shared by consent, was in trials during 2026. Do not depend on it yet. If you prepare for it: the address may then be available only for a time, and with permission.
- Landmarks and phone calls are how addresses really work. Keep the landmark, and show it first.

Sources: [DIGIPIN and DHRUVA](https://transclew.com/stories/pin-code-digipin-india-post/), [trial in May 2026](https://www.onmanorama.com/news/business/2026/05/09/india-post-digital-ids-precision-delivery.html).

## Platform workers

The Code on Social Security, 2020 has been in force since 21 November 2025, and the central rules were notified on 8 May 2026. If the operator is an *aggregator* under it:

| Duty | For the system |
|---|---|
| Register gig and platform workers on the government portal, and report joining and leaving | An integration with states and retries, driven by onboarding and exit |
| Benefits depend on 90 days of engagement with one aggregator, or 120 over several, in the past financial year | Count engagement days per worker, by financial year, so that it can be explained |
| Contribution of 1 to 2% of annual turnover, at most 5% of what is paid to these workers | Reports of payments to workers. The exact rate was reported as not yet notified, so make it a setting |

Several states have or plan their own laws, some with a levy per transaction and rules on explaining automated decisions. Ask which apply.

Sources: [duties and thresholds](https://www.indianhrm.com/guides/gig-workers-social-security-code), [rate not yet notified](https://www.retailtribe.in/people/gig-worker-social-security-what-aggregators-will-owe).

## Data protection

Most duties of the DPDP Act and its 2025 Rules (notice, consent, security, breach reports, rights, erasure) apply from about **13 May 2027**. One source computes 14 May from the date of publication. Detailed breach information is due to the Board within 72 hours.

Prepare now: a purpose and a retention time for positions, proof photos, call records and addresses, and deletion that also reaches partners, couriers' phones and backups by a stated rule.

Sources: [timeline](https://www.brb-legal.com/insights/dpdp-rules-2025-what-applies-when.html), [breach report](https://www.agicentral.com/resources/dpdp-rules).

## Practical

- Cash on delivery and refusal at the door are common. Confirm orders with high risk before dispatch, and plan the way back.
- UPI at the door: wait for the server confirmation, not for the customer's screen.
- Many gated communities have their own entry systems and times. Store them as notes on the *place*.
- Monsoon, festivals, elections and local closures change capacity by district. Let operations change promises by area quickly.
- Also ask about: the Carriage by Road Act, permits and vehicle rules by state, fleet rules for electric vehicles, drone rules, cold chain rules for food and medicine, GST on transport services and reverse charge. This file does not summarise them.
