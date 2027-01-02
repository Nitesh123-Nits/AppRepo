# Other products

The order machine stays the same. What changes is the price rule, the asset record and the end of life.

## Gold and silver (digital)

- **A quote is an offer with an expiry.** Store the quote id, buy and sell price, tax, and validity. Recheck at *order* time. When payment outlives the quote, there is a rule: honour, requote or refund. Pick it before launch.
- Buy and sell prices differ (the spread). A portfolio is valued at the **sell** price, or the customer sees a loss as an error.
- Grams to 4 decimals are common. When buying by amount, truncate the grams and never round up: you cannot credit metal that nobody bought.
- Tax is part of the paid amount at purchase and is not metal. Keep three figures: paid, metal value, tax.
- The vault or its provider holds the metal. Reconcile grams per customer **and** the total.
- Physical delivery turns grams into a coin of a fixed weight plus making charge and shipping. Reserve the grams at order, remove them at dispatch, and define failed delivery and return. From dispatch on this is a parcel, with a parcel's problems.
- A gift is a transfer with a recipient who may not exist yet as a customer. Reserve the sender's grams, set an expiry, and return them when it is not claimed. The recipient needs KYC before owning.

## Fixed deposits

- The rate is fixed on the date the *issuer* books it, not at payment. Store the rate, tenure, payout option, compounding frequency and issue date from the issuer's confirmation.
- Compute maturity value only for display before booking. Afterwards show the issuer's.
- Maturity instruction: pay out, renew all, or renew principal only. Changes are cut off some days before. A maturity needs a verified payout account, so check it weeks earlier.
- Early closure reduces the interest and may be refused in a minimum period. Ask the issuer for the figure, and do not estimate one.
- Renewal is a new deposit linked to the old one, at the new rate.

## Equities and bonds

- Orders fill in parts. Quantity ordered, filled and cancelled are three numbers, and average price comes from the trades.
- Trade date and settlement date differ. Sellable is not the same as visible.
- Corporate actions (split, bonus, merger, dividend) change quantity or price overnight. Adjust history for charts, but never the original trades.
- Bonds trade at clean price plus accrued interest. Which one you show matters.
- Tick size, lot size, price bands and market hours are data from the exchange, refreshed daily.

## Insurance

- The flow is quote, proposal, premium, underwriting, **issue**. Payment is not cover. Only the insurer's policy number is, and "You are covered" before it can be a costly sentence.
- Underwriting can accept, reject, ask for documents or change the premium. A changed premium needs a new consent and a second payment, or a refund.
- Premium is priced from the answers given. Store the answers, the version of the questions, and the quote's validity. Age changes the premium on a birthday or half-birthday.
- Renewal has a due date and a grace period. A late or duplicate renewal payment has consequences for cover, so treat an unknown payment as urgent and enquire.
- The free-look period starts when the customer *receives* the policy, so store that date.
- Health answers and nominee data are sensitive. Few services need them, and logs never do.
- Claims belong to the insurer. Show their status, and do not interpret it.
