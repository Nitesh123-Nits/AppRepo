BH.track({ id: "intraday", title: "Intraday trading", blurb: "Buying and selling within one day: setups, sizing and the odds.", art: "intraday" }, String.raw`
=== reality | What intraday trading really is | You open and close on the same day. SEBI found 7 in 10 individuals lost money doing it.
@loss_intra

Intraday traders try to catch a move of half a percent to two percent and go home with no position. Brokers lend up to about five times your money on liquid shares, so small moves become large ones in both directions.

| | Delivery | Intraday |
| Holding | Days to years | Hours |
| Money needed | Full value | As low as one fifth |
| Can you sell first? | No | Yes, short selling is allowed |
| Main enemy | A bad business | Costs, speed and your own temper |

## The facts before the methods
SEBI studied 2022-23. About 71% of individual intraday traders lost money. Among those who made more than 500 trades a year, 80% did. Trading more made results worse.

> ₹1 lakh with 5× margin controls ₹5 lakh. A 2% fall costs ₹10,000, which is **10% of your money** in one trade.

! Learn on paper first. If you cannot make imaginary money over 50 trades after costs, real money will not fix it.

=== pick | Choosing what to trade | You need movement and liquidity. Without both, no setup works.
@scr_scanner

## The filter
1. **Liquid:** among the most traded shares, with a spread of a few paise. Shares that have futures are a good start.
2. **Moving today:** volume above normal, or a gap with a reason.
3. **Enough range:** ATR of at least 1.5% of price.
4. **Clean chart:** you can see clear levels on the daily chart.
5. **Agreement:** it moves with its sector, and its sector moves with or ahead of Nifty.

## Relative strength
When Nifty falls 0.5% and a share rises 0.3%, someone is buying it on a bad day. If the market turns up, that share often leads.

@rel_strength

## Keep the list short
Three to five shares prepared the evening before beat forty seen for the first time at 9:16. Mark yesterday's high, low and close on each.

! Avoid shares in a narrow price band, tiny companies and anything from a tip group. You may not be able to exit, which turns intraday into an unplanned investment.

=== orb | Opening range breakout | The first 15 minutes set the boundaries. A clean break of them often sets the day.
@orb

## The rules
1. Mark the high and low of the first 15 minutes.
2. Buy when a 5-minute candle **closes** above the high with strong volume. Sell short on the mirror image.
3. Stop on the other side of the range, or at its middle if the range is wide.
4. First target: the height of the range. Then trail.

> The range is ₹498 to ₹504. A candle closes at ₹505 with heavy volume. Entry ₹505, stop ₹501 (the middle), risk ₹4. First target ₹505 + 6 = ₹511, a reward of 1.5 times the risk.

## Skip it when
- The opening range is already bigger than half the daily ATR. Most of the move is done.
- Nifty is going the other way.
- A major event is due that day.

! This setup fails often on quiet days. It survives on a few large winners, so cutting those early breaks the whole method.

=== pullback | The VWAP pullback | Do not chase. Let price come back to value, then join.
@vwap_pull

## The rules
1. The day has a clear direction: price is above a rising VWAP.
2. Price pulls back to VWAP or the 20 EMA on **falling** volume.
3. A candle turns up there and closes strong.
4. Enter above its high, with the stop just below VWAP.
5. Target the day's high first. Trail the rest.

## Why it suits beginners
The stop is close and clear. You are buying after a dip, not at the top of a rush. And you have time to think, because the setup takes 20 minutes to form.

## When VWAP breaks
If price closes below VWAP with volume, the idea is over. Do not wait to see. The same picture upside down is a short setup.

! One touch of VWAP is a pullback. Four touches in an hour mean there is no trend, and you are paying brokerage for nothing.

=== range | Trading a range day | Most days go nowhere. On those days, buy low, sell high and expect little.
@range_day

## Spotting one early
- The first hour's high and low hold through 11 am.
- VWAP is flat and price crosses it repeatedly.
- ADX on the 15-minute chart is below 20.

## The rules
1. Buy near the bottom of the range only after a candle rejects it.
2. Stop just outside the range.
3. Take profit near the middle or the other side. Do not hope for a breakout.
4. Stop trading it once a candle closes outside with volume.

Costs matter most here because targets are small. If the range is only 0.4% wide, there is nothing left after charges. Do nothing.

=== short | Short selling intraday | You sell first and buy back later, and profit when price falls.
@short_flow

Your broker lets you sell shares you do not own, as long as you buy them back the same day.

> You sell 100 shares at ₹600 and buy them back at ₹588. Profit is ₹12 × 100 = ₹1,200 before costs. If instead it rises to ₹615, you lose ₹1,500.

## What is different
- **Loss has no ceiling.** A share can fall at most 100% but can rise without limit.
- **Falls are faster** than rises, and so are the bounces.
- **Squeezes:** when many shorts rush to buy back, price shoots up.

## The auction danger
If the share locks at its upper circuit, nobody is selling and you cannot buy back. You fail to deliver, and the exchange buys the shares in an auction at your cost, possibly with a penalty. Short only liquid shares with wide or flexible price bands.

To stay short for more than a day you need [futures](#l/fut) or [put options](#l/put).

=== sizing | How many shares to buy | Decide the loss first. The quantity follows from it.
= Quantity = Money you will risk ÷ (Entry − Stop)

@size_bars

> Capital ₹2,00,000. You risk 1%, which is ₹2,000. Entry ₹505, stop ₹501, so ₹4 a share. Quantity = 2,000 ÷ 4 = **500 shares**. Check the value: ₹2,52,500, so you would need some intraday margin. If you do not want to use it, buy fewer.

## The 1% rule
Risk at most 1% of your capital on a trade, and 0.5% while learning. Ten losses in a row then cost about 10%, which hurts but can be recovered. At 10% a trade, the same streak costs about 65%.

## A daily limit
Stop for the day after losing 2% to 3%, or after three losing trades. Most blown accounts come from the fourth trade, taken in anger.

Use the [position size calculator](#tool/size) until this is automatic.

! Never work backwards from "how much can I buy". Margin tells you what the broker allows, not what you can afford to lose.

=== routine | A full day's routine | Preparation and review take longer than the trading.
@timeline_trader

## Before 9:15
- Check overnight global markets, GIFT Nifty and the day's events.
- Mark levels on your three to five shares.
- Write the plan: "If X breaks ₹504 with volume, buy, stop ₹501."

## 9:15 to 9:30
Watch. Spreads are wide and moves are jumpy. Professionals with faster machines own these minutes.

## 9:30 to 11:30
The best window for trends and breakouts. Most of your trades should be here.

## 11:30 to 1:30
Volume dries up and false breaks are common. Trade less, or not at all.

## 1:30 to 3:15
Trends often resume as Europe opens. Be out before your broker's square-off time, which is usually 10 to 15 minutes before the close. Look up the exact time for your broker.

## After the close
Save a screenshot of each trade. Write the reason, the result and one line on whether you followed the plan. Once a week, read them all.

=== mistakes | The mistakes that end accounts | The methods are easy to learn. These habits are what actually decide the result.
@death_spiral

1. **Averaging a loser.** Buying more as it falls turns a small planned loss into a large unplanned one.
2. **Moving the stop.** The stop was decided when you were calm. Trust that version of you.
3. **Turning intraday into delivery** because the trade is losing.
4. **Revenge trading** after a loss, usually at double size.
5. **Overtrading.** Every trade pays costs. Boredom is not a setup.
6. **Trading the news** at 2 pm when machines read it at 1:59:59.
7. **Borrowed money** or money needed for rent.

## Costs at real size
> 500 shares bought at ₹505 and sold at ₹507. Gross profit is ₹1,000. Charges come to about ₹140. Do that five times a day and you need about ₹700 a day just to stand still.

## When to stop altogether
If after three months and 100 recorded trades you are losing after costs, the market has answered. An index fund earned more than most intraday traders, with no screen time. Choosing it is a good decision, not a failure.
`);
