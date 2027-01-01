BH.track({ id: "fundamental", title: "Fundamental analysis", blurb: "Read a company's accounts and judge what it is worth.", art: "fundamental" }, String.raw`
=== business | Start with the business | If you cannot explain how a company makes money in two sentences, stop there.
Numbers come second. First answer five plain questions.

1. What does it sell, and who pays for it?
2. Why do customers choose it over a rival?
3. Could a rival with plenty of money copy it in three years?
4. What could make the product unnecessary?
5. Who runs it, and have they treated small shareholders fairly?

@moat

## Moats: why profits survive
- **Brand:** people ask for it by name and pay more.
- **Switching cost:** leaving is painful, as with a bank account or core software.
- **Network:** each new user makes it more useful, as with payment apps and exchanges.
- **Cost advantage:** it can sell at a price where rivals lose money.
- **Licence or scarce asset:** a mine, a port or a hard-to-get approval.

## Cyclical or steady?
Steel, cement, sugar and cars rise and fall with the economy. Soap, medicine and electricity are steadier. A cyclical company looks cheapest, with a tiny P/E, right at the peak of its profits. That trap catches beginners every cycle.

> "It sells low-price biscuits through 60 lakh shops. Rivals struggle because reaching those shops took forty years." That is two sentences, and it names the moat.

=== pnl | The profit and loss statement | It tells you how much was sold, what it cost, and what was left over.
Read it from the top down. Each line takes something away.

@scr_pnl

## The lines that matter
- **Revenue:** total sales. Is it growing by selling more, or only by raising prices?
- **EBITDA:** profit from operations before interest, tax and wear on assets.
- **EBIT:** after depreciation. Machines do wear out, so this is more honest than EBITDA.
- **Net profit (PAT):** what belongs to shareholders.
- **EPS:** net profit ÷ number of shares.

@waterfall

## Margins
= Operating margin = EBIT ÷ Revenue
= Net margin = Net profit ÷ Revenue

Compare margins with direct rivals and with the company's own last five years. A 4% margin is excellent for a supermarket and terrible for software.

! Watch **other income**. Profit that jumped because land was sold will not repeat next year.

=== balance | The balance sheet | A photograph of what a company owns and owes on one day.
= Assets = Liabilities + Shareholders' equity

@balance_stack

## What to look for
- **Debt against equity.** More debt means less room for a bad year.
- **Receivables.** Money customers owe. If this grows faster than sales, the company may be pushing goods out on credit to look good.
- **Inventory.** Piling up faster than sales often means the product is not moving.
- **Cash.** Comfort in a crisis. But large cash alongside large debt deserves a question.
- **Goodwill.** What was overpaid for past acquisitions. It can be written off in one stroke.

= Debt to equity = Total debt ÷ Equity
= Current ratio = Current assets ÷ Current liabilities

> Equity is ₹400 crore and debt is ₹200 crore, so debt to equity is 0.5. Current assets of ₹300 crore against current liabilities of ₹200 crore give a current ratio of 1.5. It can pay its near-term bills comfortably.

! Do not judge banks and lenders with debt to equity. Borrowing is their raw material. Look at capital adequacy and bad loans (gross and net NPA) instead.

=== cashflow | The cash flow statement | Profit is an opinion. Cash is a fact.
A company can report profit on goods it has not been paid for. The cash flow statement shows the money that actually moved.

@cash_bars

- **Operating:** cash from running the business. This should be positive and close to net profit over time.
- **Investing:** cash spent on plants, machines and acquisitions. Usually negative for a growing company.
- **Financing:** loans taken or repaid, shares issued, dividends paid.

= Free cash flow = Operating cash flow − Capital spending

Free cash flow is what is left for owners. It pays dividends, clears debt and funds growth without asking anyone for money.

## The single most useful check
Add five years of operating cash flow and five years of net profit. If cash is about 80% or more of profit, earnings are probably real. If it is far below, find out why before you go further.

@profit_vs_cash

=== profitability | ROE, ROCE and quality | A good business earns a lot on each rupee put into it, without leaning on debt.
= ROE = Net profit ÷ Shareholders' equity
= ROCE = EBIT ÷ (Equity + Debt)

**ROE** is the return on owners' money. **ROCE** is the return on all money used, borrowed or not. Look at both, because debt can make ROE look brilliant.

> Two companies each earn a 20% ROE. Company A has no debt and a 26% ROCE. Company B has borrowed twice its equity and has an 11% ROCE. A has the better business. B has the bigger loan.

@roe_split

## Taking ROE apart
= ROE = Net margin × Asset turnover × Leverage

A jeweller gets there through fast turnover, a software company through fat margins and a weak company through leverage. Know which one you are buying.

## Rules of thumb
- ROCE above 15% for many years is good. It should at least beat the company's borrowing cost.
- Rising ROCE with growing sales is the combination that tends to create wealth.
- One great year proves nothing. Look at ten.

=== valuation | P/E, P/B and EV/EBITDA | Valuation ratios tell you the price of each rupee of profit, not whether the share will rise.
= P/E = Share price ÷ Earnings per share

A P/E of 20 means you pay ₹20 for each ₹1 of yearly profit.

@scr_ratios

| Ratio | Best for | Weak for |
| P/E | Steady, profitable companies | Loss-makers and cyclicals |
| P/B (price ÷ book value) | Banks and lenders | Software and brands, whose value is not in assets |
| EV/EBITDA | Comparing companies with different debt | Businesses that must keep replacing machines |
| PEG (P/E ÷ growth) | Growing companies | Anything with unstable growth |
| Dividend yield | Mature payers | Growth companies |

## A high P/E is not always dear
@pe_growth

A company growing 25% a year can "grow into" a P/E of 40. One growing 5% cannot. Always compare P/E with growth, with rivals and with the company's own history.

! A low P/E is often a warning. The market may expect profits to fall. If they halve, a P/E of 8 was really 16 all along.

=== intrinsic | Estimating what a share is worth | Value is the cash a business will produce, brought back to today's money.
₹100 next year is worth less than ₹100 now, because today's ₹100 could be earning. **Discounted cash flow (DCF)** applies that to a whole company.

@flow_dcf

= Value today = Cash in year n ÷ (1 + discount rate)ⁿ

> ₹110 due in one year, discounted at 10%, is worth ₹100 today. ₹121 due in two years is also worth ₹100 today.

## Be honest about the inputs
Change growth from 12% to 15% and the answer can move by a quarter. So do not hunt for one exact number. Work out a bad, normal and good case in the [fair value calculator](#tool/dcf), then look at the range.

@dcf_range

## Margin of safety
If your normal case says ₹500, buying at ₹480 leaves no room for error. Buying at ₹350 does. The gap is your **margin of safety**, and it is the one part you control.

## Run it backwards
Put in today's price and ask what growth it assumes. If the price needs 30% growth for ten years, you know what you are betting on.

=== sector | Different sectors, different numbers | The right ratio depends on what the business actually does.
| Sector | Look at first | Warning sign |
| Banks, lenders | Net interest margin, net NPA, capital adequacy, P/B | Fast loan growth followed by rising bad loans |
| IT services | Revenue growth in constant currency, margin, staff attrition | A few clients bring most of the revenue |
| Consumer goods | Volume growth, gross margin, distribution | Growth only from price rises |
| Pharma | US and India mix, drug approvals, regulator inspections | Warning letters to key plants |
| Cement, steel | Capacity use, cost per tonne, debt | Expanding at the top of the cycle |
| Real estate | Pre-sales, collections, net debt | Bookings up, cash collections flat |
| Insurance | New business margin, persistency, claims ratio | Policies lapsing early |

@cycle

## Top-down or bottom-up
**Top-down** starts with the economy, then picks sectors, then shares. **Bottom-up** starts with one excellent company. Most individual investors do better bottom-up, because judging a company is easier than forecasting an economy.

## What moves whole sectors
- **Interest rates up:** hurts real estate, cars and indebted companies.
- **Rupee weaker:** helps IT and pharma exporters, hurts importers.
- **Crude oil up:** hurts paints, tyres, airlines and oil retailers.

=== redflags | Red flags in an annual report | Most disasters left clues for years. Few people read the notes.
@flags

## The checklist
1. **Promoter pledge.** Promoters have borrowed against their shares. If the price falls, lenders sell, and it falls further.
2. **Cash far below profit** for several years.
3. **Auditor resigns** midway, or the audit report has a qualification.
4. **Related-party deals:** loans or sales to companies owned by the promoter's family.
5. **Frequent share issues** that keep diluting you.
6. **Top finance people keep leaving.**
7. **Debt rising while cash is also "high".** Ask why it is not repaid.
8. **Unrelated diversification.** A textile company announces an AI venture.

## Where to look in the report
Start with the auditor's report, then related-party transactions, contingent liabilities and the cash flow statement. Read the chairman's letter last, because it is written to please you.

> Profits: ₹100 crore, ₹130 crore, ₹170 crore. Operating cash: ₹20 crore, ₹5 crore, −₹40 crore. Receivables have tripled. The profit exists only on paper. Walk away.

=== checklist | A complete fundamental checklist | Put it together on one page before you buy anything.
@scr_screener

| Question | Comfortable | Worrying |
| Sales growth, 5 years | Above 10% a year | Flat or jumpy |
| ROCE, 5 years | Above 15% | Below borrowing cost |
| Debt to equity (non-lenders) | Below 0.5 | Above 1.5 |
| Operating cash ÷ profit, 5 years | Above 80% | Below 50% |
| Interest cover | Above 4 times | Below 2 times |
| Promoter pledge | None | Above 20% |
| Valuation | Below its own average, or below rivals | Priced for perfection |

These cut-offs are rules of thumb for non-financial companies. They start a question; they do not end it.

## Write the reason down
Before buying, write three lines: why you own it, what would prove you wrong, and what price is too high. When the share falls 20%, those lines tell you whether to buy more or sell. Without them, fear decides.

## Where to find the data
The company's annual report and quarterly results are on the NSE and BSE websites. Free screeners collect ten years of numbers on one page. Check anything important against the original filing.
`);
