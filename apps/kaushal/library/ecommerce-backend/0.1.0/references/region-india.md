# India

Checked on **27 December 2026**. Rules, rates and dates change. Confirm against official text, keep each value in configuration with an effective date, and let a professional decide. This is not legal or tax advice. Most sources below are commentaries and not the official text, and are marked so.

## Consumer rules: changes from 1 January 2027

The Consumer Protection (E-Commerce) (Amendment) Rules, 2026, notified on 9 September 2026 (G.S.R. 789(E)), amend the 2020 rules and apply from **1 January 2027**. What needs code:

| Duty | What to build |
|---|---|
| With a price reduction, show the **prior price: the lowest in the 30 days before** the announcement | Price history, and `PriceBook.lowestBefore(sku, announcedAt, 30 days)` |
| Follow the 2023 dark pattern guidelines, audit yourself **every year**, display a certificate | A list of screens and flows to audit, evidence kept |
| Mark sponsored listings distinctly and prominently | A `sponsored` flag from ranking to interface, in the API contract |
| Do not manipulate results away from what was searched | Record the ranking factors for each result set |
| Marketplaces explain their main ranking parameters, in order of importance | The explanation must match the code, so version both |
| Grievance: acknowledge within 48 hours, solve within one month (as before), and now give a **copy of the complaint as recorded** | Ticket with both deadlines, copy sent automatically |
| Country of origin in full, and importer or seller, for imported goods | Mandatory fields at listing |
| Seller name on the invoice, as large as the platform's | Invoice template |
| Best-before or use-before date shown | Field for each batch or offer |
| Marketplaces need express consent for some uses of customer data to push related sellers | A separate, unticked consent |
| Marketplaces may not collect bundled fees for unrelated services, with an exception for loyalty and membership programmes | Fee lines with a clear purpose |

A searchable and sortable filter for country of origin is reported as a separate Legal Metrology requirement from 1 July 2027.

Sources (secondary): [Legal 500](https://www.legal500.com/intelligence/india/consumer-protection/consumer-protection-e-commerce-amendment-rules-2026-what-online-platforms-and-sellers-must-change-by-1-january-2027), [LexComply, clause by clause](https://lexcomply.com/blog/consumer-protection-ecommerce-amendment-rules-2026-6ab1fea397f24).

## Dark patterns

The 2023 guidelines name thirteen: false urgency, basket sneaking, confirm shaming, forced action, subscription trap, interface interference, bait and switch, drip pricing, disguised advertisement, nagging, trick question, SaaS billing, rogue malware. Several are backend decisions:

- "Only 2 left" comes from real stock, and a countdown from a real end time stored on the server.
- Nothing enters the basket without an action by the customer. No insurance, donation or membership by default.
- The first price shown and the total at payment differ only by things already announced. Return fees early from the API.
- Cancelling has an endpoint as easy to reach as subscribing.

Source: [Press Information Bureau](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2191948&reg=3&lang=2).

## Tax collected or withheld by marketplaces (secondary)

| What | Rate | Base | Since |
|---|---|---|---|
| GST TCS, section 52 CGST Act | 0.5% (0.25 + 0.25, or 0.5 IGST) | Net taxable value: sales **less returns**, without GST | 10 July 2024, 1% before |
| Income tax TDS, section 393(1) of the Income-tax Act, 2025 | 0.1% | Gross sales | Section number since 1 April 2026. It replaced 194-O |

They have different bases, so compute them separately and store both on the payout line. TDS has an exemption for small individual sellers who give their PAN. Old section numbers in code, exports and statements need updating.

GST has mostly 5% and 18% slabs, plus 40% for a few goods, since the reform of September 2025. Rates by product code belong in a table with dates. Place of supply decides between CGST with SGST, and IGST, so the delivery address is a tax input. Certain services through platforms are taxed at the platform itself, under section 9(5).

Sources: [TCS](https://one.vittsphere.com/blog/gst/tcs-by-e-commerce-operators-section-52/), [both deductions](https://www.incorpx.io/blog/marketplace-tcs-tds-entries-seller-books), [slabs](https://tallysolutions.com/gst/gst-for-e-commerce-sellers-marketplace-vs-d2c-explained/).

## Payments

- RBI's payment aggregator directions of 2025: refunds go to the **original method of payment**, unless the customer specifically agrees to another. Store that agreement.
- Card details may not be stored by merchants. Use network tokens through the aggregator.
- A marketplace that collects for sellers does so through a licensed aggregator or bank arrangement. Do not design your own pool account without legal advice.
- For failed UPI and card transactions there are deadlines for reversal with compensation. The `banking` skill's India file lists them.

Source: [RBI Master Direction on Payment Aggregators](https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12896).

## Practical

- Cash on delivery and refusals at the door are normal. Design for returns to origin.
- Addresses are free text with landmarks. The PIN code is the reliable field: use it for serviceability, tax state and delivery promise.
- Show MRP where it applies, and never sell above it.
- Sales follow the festivals, and the dates move each year.
- Also ask about: Legal Metrology declarations, FSSAI for food, drug licences, the DPDP Act and Rules, e-invoicing and e-way bills, plastic and battery waste rules. This file does not summarise them.
