BH.track({ id: "basics", title: "Market basics", blurb: "What a share is, how an order becomes a trade, and what it costs.", art: "basics" }, String.raw`
=== share | What a share is | A share is a small piece of a real business, and its price is what buyers and sellers agree on right now.
A company needs money to grow. It can borrow, or it can sell part of itself. When it sells part of itself, each equal piece is called a **share**. Buy one and you own that fraction of everything: the factories, the brand, the debts and every future rupee of profit.

@pie

## How you make money
- **Price rise.** The business earns more, or people expect it to, and someone pays you more than you paid.
- **Dividends.** The company hands some of its profit to shareholders in cash.

> A company is split into 1,00,000 shares and earns ₹20 lakh a year. Each share has a claim on ₹20 of profit. If profit doubles to ₹40 lakh, each share's claim becomes ₹40, and over time the price tends to follow.

## Why the price moves every second
A share has no fixed price. It has a last traded price, which is simply where the most recent buyer and seller met. News, results, interest rates and mood change what people will pay. In the short run that is mostly opinion. Over many years it follows profits.

## Words you will hear
- **Market capitalisation:** share price × number of shares. The price tag of the whole company.
- **Face value:** an accounting number such as ₹1 or ₹10. It says nothing about what the share is worth.
- **Free float:** shares that can actually trade, leaving out the promoters' locked holding.

! A ₹50 share is not "cheaper" than a ₹5,000 share. Price per share depends on how many pieces the company was cut into. Compare market capitalisation and profits instead.

=== players | How the market is wired | Your broker passes the order, the exchange matches it, and the clearing corporation makes sure both sides deliver.
You never deal with the seller directly. Five institutions stand between you, and each has one job.

@flow_trade

- **Broker:** your licensed gateway. It takes your order and checks your money.
- **Exchange:** NSE or BSE. Its computers match buyers with sellers by best price first, then earliest time.
- **Clearing corporation:** steps into the middle and guarantees the trade, so you do not depend on a stranger keeping their word.
- **Depository:** NSDL or CDSL. It holds your shares electronically in your **demat account**.
- **SEBI:** the regulator that writes the rules for everyone above.

## Settlement: T+1
If you buy on Monday (T), the shares reach your demat account on Tuesday (T+1). Sellers get their money on the same schedule. Weekends and holidays do not count.

## Your three accounts
- **Bank account:** holds your money.
- **Trading account:** places orders.
- **Demat account:** stores your shares. They stay yours even if the broker shuts down.

! Check a broker, adviser or research analyst on SEBI's website before you send money. Real brokers never ask you to transfer funds to a personal account or a UPI ID of an individual.

=== index | Indices: Nifty, Sensex and the rest | An index is a basket that tells you how a group of shares moved as a whole.
"The market rose 1%" means an index rose 1%. **Nifty 50** tracks 50 large companies on NSE. **Sensex** tracks 30 on BSE. Sector indices such as Nifty Bank or Nifty IT track one industry.

@index_weights

## Bigger companies move it more
Both indices are weighted by **free-float market capitalisation**. A 2% move in the largest member shifts the index far more than a 2% move in the smallest. That is why Nifty can rise on a day when most shares fall.

> Two shares make up an index. A has 80% weight and rises 2%. B has 20% weight and falls 3%. The index moves 0.8 × 2 − 0.2 × 3 = **+1%**, although half the shares fell.

## What to use an index for
- **A benchmark.** If your picks earned 9% in a year when a Nifty index fund earned 12%, the picking cost you 3%.
- **Context.** Most shares move with the market. A strong share in a falling market is telling you something.
- **An investment.** An index fund buys the whole basket at very low cost.

## Breadth
Compare the number of rising shares with the number falling (the **advance-decline ratio**). A rising index with poor breadth is being carried by a few heavyweights and is less healthy than it looks.

=== orders | Placing an order | The order type decides whether you control the price or control whether you get filled.
This is the screen you will use most. Learn what every box does before real money is in it.

@scr_order

## The four order types
| Type | What it says | Use it when |
| Market | Buy now at whatever price is available | The share is very liquid and speed matters |
| Limit | Buy only at my price or better | Almost always. You control the price |
| Stop-loss limit (SL) | When the trigger is touched, place my limit order | You want to cap a loss and accept the order may not fill |
| Stop-loss market (SL-M) | When the trigger is touched, exit at market | Getting out matters more than the exact price |

> You bought at ₹500 and will accept a ₹10 loss. Place a sell SL order with trigger ₹490 and limit ₹489. If the price touches 490, a sell order at 489 or better goes in.

## Product type matters as much
- **Delivery (CNC):** you pay in full and keep the shares as long as you like.
- **Intraday (MIS):** you must close the same day. The broker closes it for you if you forget, usually for a fee.
- **Normal (NRML):** for futures and options you carry overnight.

! In a fast fall, price can jump straight past an SL limit order and leave you holding the share. An SL-M order exits, but the price can be much worse than your trigger. No order type removes gap risk.

=== depth | Market depth and liquidity | The order book shows who is waiting to trade, and how much a large order would move the price.
Every share has a queue of buyers below the price and sellers above it. Your app shows the best five of each.

@scr_depth

## Three things to read
- **Spread:** the gap between the best bid and best ask. Here it is ₹0.10. You lose the spread the moment you buy at market.
- **Quantity at each level:** how many shares you can trade before the price shifts.
- **Lopsided queues:** interesting, not reliable. Large orders can be cancelled in a blink.

> You want 2,000 shares at market. The book offers 500 at 250.10, 800 at 250.20 and 900 at 250.30. You get all three prices and an average near ₹250.21. The difference from the price you saw is called **slippage**.

## What liquid looks like
A liquid share has a tiny spread, thick quantities and steady volume. An illiquid one may show a spread of 1% or more, and there may be no buyer when you want out.

! Penny shares that hit the upper circuit daily look exciting. When they turn, they hit the lower circuit with no buyers at all, and you cannot sell at any price.

=== day | The trading day, hour by hour | The first and last half hours are the busiest, and closing times changed in December 2026.
@timeline_day

## Before the open
From 9:00 orders are collected and matched at one price. That sets the **opening price**, which is why a share can open far from yesterday's close.

## The regular session
Shares trade continuously from 9:15 am to 3:30 pm. Volume is heaviest at the start and the end, and usually thinnest around lunch.

@volume_smile

## The new close
Since 7 December 2026, shares that have futures and options go through a **closing auction** from 3:30 to 3:40 pm, which sets their official closing price. Futures and options trade until 3:45 pm. The exception is an index contract on its own expiry day, which stops at 3:30 pm.

## Brakes
- **Price bands:** most shares may move only 2%, 5%, 10% or 20% in a day. Shares with futures and options have flexible bands instead.
- **Market-wide circuit breakers:** if Nifty or Sensex moves 10%, 15% or 20%, trading stops everywhere, for 15 minutes or longer depending on the size and the time. A 20% move ends the day.

=== costs | What a trade really costs | Brokerage is often the smallest part. Tax and exchange fees come out of every trade, win or lose.
| Charge | Delivery | Intraday | Futures | Options |
| STT (tax) | {{stt.delivery}}% both sides | {{stt.intraday}}% on sell | {{stt.futures}}% on sell | {{stt.options}}% on sell |
| NSE charge | {{txn.delivery}}% | {{txn.intraday}}% | {{txn.futures}}% | {{txn.options}}% |
| Stamp duty (buy) | {{stamp.delivery}}% | {{stamp.intraday}}% | {{stamp.futures}}% | {{stamp.options}}% |
| Typical brokerage | ₹0 | 0.03%, max ₹20 | 0.03%, max ₹20 | ₹20 an order |

For options, the percentages apply to the premium. Add 18% GST on brokerage and exchange fees, a small SEBI fee, and about ₹15 each time you sell a share from your demat account.

@cost_bars

## Why small targets fail
Charges depend on the size of the trade, not on your profit. So the smaller your profit target, the larger the share they eat. Try your own numbers in the [cost calculator](#tool/costs).

## Tax on profits
| Income | How it is taxed (2026-27) |
| Shares held 12 months or less | {{stcg}}% of the gain |
| Shares held over 12 months | {{ltcg}}% of gains above {{ltcgFree}} a year |
| Intraday | Speculative business income, at your slab |
| Futures and options | Business income, at your slab |
| Dividends | Added to income, at your slab |

! If you trade futures, options or intraday you must report it as business income even when you made a loss. Filing on time is also what lets you carry the loss forward. Ask a chartered accountant about your own case.

=== actions | Dividends, bonuses, splits and rights | Most corporate actions change the number of shares, not your wealth.
@split

- **Dividend:** cash per share. The price usually drops by about the dividend amount on the ex-date, so buying just before it is not free money.
- **Bonus 1:1:** one free share for each you hold. You have twice the shares at about half the price.
- **Split 10 to 1:** each ₹1,000 share becomes ten of ₹100. Same pie, more slices.
- **Rights issue:** existing holders may buy new shares at a discount. Ignore it and your ownership is diluted, though you can often sell the entitlement.
- **Buyback:** the company buys its own shares, often above the market price. Fewer shares remain, so each owns a bit more.

## The dates
**Ex-date** is the one that matters. Own the share before the ex-date to qualify. Buy on or after it and the seller keeps the benefit.

! A chart that is not adjusted for a split shows a sudden 90% "crash". Check for a corporate action before you panic or call it a bargain.

=== ipo | IPOs: buying a company's first shares | In an IPO you apply at a price and may get nothing. Popular ones are a lottery.
An **initial public offering** is the first time a company sells shares to the public.

@flow_ipo

## Reading the offer document
- **Fresh issue or offer for sale?** In a fresh issue the money goes to the company. In an offer for sale it goes to existing owners who are cashing out.
- **Use of funds:** paying off debt or building a plant is clear. "General corporate purposes" is not.
- **Valuation:** compare its P/E with listed rivals, not with the story.
- **Risk factors:** the dullest and most honest section. Read the first ten.

## Allotment
Individual investors can apply for up to ₹2 lakh in the retail category. If demand is greater than supply, lots are drawn and applying for more lots does not raise your chance. Your money stays blocked in your own bank account until allotment.

! The **grey market premium** is an unofficial, unregulated quote that anyone can push around. It can vanish overnight, and it tells you about mood, not about the business.
`);
