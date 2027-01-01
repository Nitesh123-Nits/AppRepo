BH.track({ id: "futures", title: "Futures", blurb: "Contracts on a future price: margin, leverage, rollover and hedging.", art: "futures" }, String.raw`
=== fut | What a futures contract is | An agreement today to buy or sell at a fixed price on a later date.
@pay_fut

A farmer and a miller agree in March on a price for wheat in June. That is a forward. A **future** is the same promise, standardised and traded on an exchange that guarantees it.

## The parts of a contract
@scr_future

- **Underlying:** Nifty, Bank Nifty or one of about 200 shares.
- **Lot size:** the minimum quantity. Nifty is {{lotNifty}} units and Bank Nifty {{lotBank}}.
- **Expiry:** three monthly contracts trade at once. NSE contracts end on the last Tuesday of the month, or the day before if that is a holiday.
- **Contract value:** price × lot size.

> Nifty futures at 25,000 × {{lotNifty}} = ₹16.25 lakh. One lot gives you that much exposure, for a deposit of roughly an eighth of it.

## One rupee for one rupee
If you are long and the price rises by 100 points, you make 100 × {{lotNifty}} = ₹6,500. If it falls by 100 you lose ₹6,500. There is no premium and no limit. That straight line is the whole picture.

! Stock futures are settled with **real shares**. Hold one to expiry and you must pay for, or deliver, the full lot, often worth ₹5 lakh to ₹10 lakh or more. Index futures settle in cash.

=== margin | Margin and mark-to-market | You put down a deposit, and profits and losses are paid in cash every single day.
@margin_bars

- **SPAN margin:** covers the worst likely one-day move.
- **Exposure margin:** an extra cushion on top.

Together these are often around 12% of contract value for an index and 15% to 40% for a share. They rise when markets get rough, sometimes overnight.

## Mark-to-market, day by day
> You buy one Nifty lot at 25,000. Day 1 closes at 25,080, so ₹5,200 is credited. Day 2 closes at 24,900. That is 180 lower, so ₹11,700 is debited. Day 3 closes at 24,950 and ₹3,250 is credited. Net: −50 points, or **−₹3,250**.

@mtm

## The margin call
If losses eat into your deposit, you must add money, usually by the next morning. If you do not, the broker closes your position, often at the worst moment.

## Leverage, honestly
With a 12.5% deposit, leverage is 8 times. A 1% fall in Nifty costs 8% of your deposit. A 5% fall costs 40%.

! Keep at least as much spare cash as the margin itself. Traders who use every rupee for margin are forced out by normal swings and then watch the market go their way.

=== basis | Basis and cost of carry | Futures usually trade slightly above the share, because holding shares costs money.
= Basis = Futures price − Spot price
= Fair futures price ≈ Spot × (1 + r × days ÷ 365) − Dividends due

> Spot ₹1,000, interest 7%, 30 days left, no dividend. Fair price ≈ 1,000 × (1 + 0.07 × 30 ÷ 365) = **₹1,005.75**.

@converge

As expiry comes closer, the basis shrinks to zero. On the last day a future is the same as the share.

## Reading it
- **Premium (contango):** futures above spot. Normal.
- **Discount (backwardation):** futures below spot. Either a dividend is due or there is heavy short selling.

## Arbitrage
If the future trades far above fair value, big firms buy the share and sell the future for a nearly risk-free gain. That pulls the two back together. It is also how arbitrage mutual funds earn their return.

=== oi | Open interest | The number of contracts still open. It shows whether new money is entering or leaving.
Volume counts trades. **Open interest (OI)** counts contracts that exist. When a new buyer meets a new seller, OI rises by one. When both are closing old positions, it falls by one.

@oi_quad

| Price | OI | Name | Meaning |
| Up | Up | Long build-up | New buyers. Strong |
| Down | Up | Short build-up | New sellers. Weak |
| Up | Down | Short covering | Shorts are exiting. The rise may not last |
| Down | Down | Long unwinding | Longs are leaving. The fall may be tiring |

## Why it is only a hint
Every contract has a buyer **and** a seller, so OI cannot tell you who is right. And many futures positions are one leg of an arbitrage with no view at all.

## The ban period
When total open positions in a share cross 95% of the market-wide limit, it enters the **F&O ban**. You may only reduce positions until it falls to 80%.

=== rollover | Expiry and rollover | Contracts end. To stay in, close this month's and open the next.
@rollover

**Rolling** means selling the near-month contract and buying the next one. You pay the price difference plus costs on both.

> You hold the January contract at 25,000. February trades at 25,140. You sell January, buy February, and carry on. The 140 points are the cost of staying in for another month.

## What rollover data says
If 75% of positions are rolled when 65% is usual, traders want to keep their bets. Combine it with price: high rollover in a rising market is bullish, and in a falling one bearish.

## How the final price is set
From December 2026, expiring contracts settle at the **average price of the last 30 minutes** of normal trading (3:00 to 3:30 pm), not at the last trade. A spike at 3:29 hardly matters.

! In the last days before expiry, margins on stock futures and in-the-money stock options rise sharply because of delivery. Exit or roll a few days early.

=== hedge | Hedging with futures | The original purpose: protect something you own.
@hedge

You own ₹16 lakh of large-company shares and fear a bad month, but do not want to sell. Short one Nifty future. If the market falls, the future gains roughly what the shares lose.

= Lots needed = Portfolio value × Beta ÷ Contract value

**Beta** shows how strongly your shares move with the market. A beta of 1.2 means they tend to move 1.2% for each 1% in Nifty.

> Portfolio ₹26 lakh with beta 1.25. Contract value ₹16.25 lakh. Lots = 26 × 1.25 ÷ 16.25 = **2 lots**. A 4% market fall costs the shares about ₹1.3 lakh, and the two lots gain 1,000 × {{lotNifty}} × 2 = ₹1.3 lakh.

## The price of safety
- A hedge cancels gains as well as losses.
- You need margin and daily cash if the market rises.
- It is never perfect. Your shares may fall while Nifty rises. That is **basis risk**.

To keep the upside and still be protected, use a [protective put](#l/hedges) instead.
`);
