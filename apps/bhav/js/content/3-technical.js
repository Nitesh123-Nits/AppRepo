BH.track({ id: "technical", title: "Technical analysis", blurb: "Read price, volume, candles and patterns on a chart.", art: "technical" }, String.raw`
=== charts | Reading a chart | A chart is a record of every agreement between buyers and sellers. It shows behaviour, not the future.
Price runs up the side and time runs along the bottom. The same data can be drawn three ways.

@type_line
@type_bar
@type_candle

**Line** charts join closing prices and show the big picture. **Candles** show the open, high, low and close of each period, so you can see the fight inside the day. **Bars** hold the same facts as candles in a thinner shape. Most traders use candles.

@scr_chart

## Choosing a timeframe
Each candle covers one period: 5 minutes, a day, a week. Shorter periods contain more noise.

| You are | Main chart | Check the bigger picture on |
| Investing for years | Weekly | Monthly |
| Swing trading for days or weeks | Daily | Weekly |
| Trading intraday | 5 or 15 minutes | Hourly and daily |

## What technical analysis assumes
People react in similar ways to fear and greed, so some behaviour repeats. That gives you **odds**, not certainty. Every pattern here fails often. What makes money is losing small when it does.

! On long-term charts switch to a **log scale**. A move from ₹100 to ₹200 and one from ₹1,000 to ₹2,000 are both 100%, and only a log chart shows them the same size.

=== candle | Anatomy of a candle | The body shows who won the period. The wicks show where the loser pushed back.
@anatomy

- **Green (bullish):** the close is above the open.
- **Red (bearish):** the close is below the open.
- **Body:** the distance from open to close. A long body means conviction.
- **Upper wick:** buyers took price up here and were pushed back.
- **Lower wick:** sellers took price down here and were pushed back.

## Read the story, not the name
A long lower wick near a low says sellers tried, and buyers absorbed everything. A small body with wicks both sides says nobody won. If you can tell the story you do not need to memorise forty names.

> Open ₹500, low ₹480, high ₹506, close ₹504. Sellers pushed it down ₹20, yet it closed up ₹4. Buyers had the last word.

## Context decides
The same candle means different things in different places. A hammer after a long fall, at a price where buyers appeared before, is interesting. The same hammer in the middle of a sideways range is noise.

! Wait for the candle to **close**. A beautiful hammer at 2 pm can be a plain red candle by 3:30.

=== single | Single-candle signals | One candle can show a rejected price, but it needs the next candle to confirm.
@p_hammer
@p_star

**Hammer:** small body at the top and a lower wick at least twice the body, after a fall. Sellers were rejected. The same shape after a rise is a **hanging man**, a mild warning.

**Shooting star:** small body at the bottom and a long upper wick, after a rise. Buyers were rejected. After a fall the same shape is an **inverted hammer**.

@p_doji
@p_maru

**Doji:** open and close are almost equal. Neither side won. After a long run it hints that the push is tiring.

**Marubozu:** a full body with almost no wicks. One side controlled the whole period.

## How to trade one
1. The candle appears at a level that already matters.
2. Wait for the next candle to break its high (bullish) or low (bearish).
3. Put the stop beyond the far end of the wick.

See every shape side by side in the [pattern library](#patterns).

=== multi | Two and three-candle patterns | These show control passing from one side to the other.
@p_bull_engulf
@p_bear_engulf

**Engulfing:** the second body completely covers the first. Whoever was in control has been overrun. The larger the second body and its volume, the better.

@p_morning
@p_evening

**Morning star:** a big red candle, a small undecided one, then a big green one that closes well into the first. It is a turn told in three steps. The **evening star** is the mirror image at a top.

@p_harami
@p_piercing

**Harami:** a small body inside the previous large one. The push has stalled, but nobody has taken over. It is a pause, weaker than engulfing.

**Piercing line:** opens below the previous low and closes above the middle of the previous body. The bearish twin is **dark cloud cover**.

! Textbooks show gaps between these candles. Large Indian shares gap mostly at the open of the day, so on 5-minute charts the patterns look slightly different. Judge the meaning, not the millimetres.

=== trend | Trends and market structure | An uptrend is a staircase: each high is higher, and each low is higher.
@uptrend

- **Uptrend:** higher highs and higher lows.
- **Downtrend:** lower highs and lower lows.
- **Range:** highs and lows at about the same levels.

Mark the last few swing points and the trend is obvious. This works on every timeframe and needs no indicator.

## When does it end?
An uptrend is in doubt when price falls below the most recent **higher low**. It has probably turned when the next bounce also makes a lower high.

@trend_break

## Drawing trendlines
Join at least two higher lows in an uptrend, or two lower highs in a downtrend. A third touch makes the line worth respecting. Keep to touches that are obvious. If you have to force the line, it is not there.

## Dow's old idea
Trends have three sizes: the main tide (months to years), the waves against it (weeks) and ripples (days). Trade in the direction of the tide and use the waves to enter.

=== sr | Support and resistance | Price remembers. Levels where many people acted before tend to matter again.
@support

**Support** is an area where falls keep stopping because buyers appear. **Resistance** is where rises keep stopping because sellers appear.

## Why it works
At support, people who missed the last rise want in, and short sellers take profit. At resistance, people who bought the last top are relieved to get out at break-even. Human memory creates the level.

## Role reversal
@flip

Once resistance is broken, it often becomes support. People who sold there regret it and buy back when price returns.

## How to mark levels
- Use zones, not single lines. ₹495 to ₹500 is more honest than ₹498.35.
- Recent levels and levels with heavy volume matter most.
- Round numbers, last year's high and the previous day's high and low are watched by everyone.
- Each test uses up some of the waiting orders. A level hit five times is more likely to break, not less.

=== breakout | Breakouts and fakeouts | A real breakout closes beyond the level on heavy volume. Many breakouts fail.
@breakout

## What a good one looks like
1. Price presses against the level several times, with dips getting smaller.
2. It closes beyond the level, not just touching it.
3. Volume is clearly above its recent average, say 1.5 to 2 times.
4. The wider market is not falling.

## The fakeout
@fakeout

Price pokes through, traps the eager buyers, then falls back inside. Their stop-losses add to the fall. A fast return inside the range is itself a useful signal in the other direction.

## Two ways to enter
| Entry | Gain | Cost |
| On the breakout close | You never miss the move | More fakeouts, wider stop |
| On the retest of the level | Tighter stop, better price | Sometimes it never comes back |

> Resistance is ₹500. Price closes at ₹508 on twice the usual volume, then drifts back to ₹501 and turns up. Entry ₹504, stop ₹494 under the retest low. Risk is ₹10 a share.

=== reversal | Reversal chart patterns | They show a trend running out of strength, and the neckline is the trigger.
## Head and shoulders
@hs

Three peaks with the middle one highest. The right shoulder is the first lower high, which means buyers are weakening. The pattern is only complete when price closes below the **neckline**.

= Target = Neckline − (Head − Neckline)

Turned upside down at a bottom, it is an **inverse head and shoulders**.

## Double top and double bottom
@dtop
@dbottom

Price fails twice at the same level. A double top is confirmed when it falls below the valley between the peaks. Until then it is only a range.

## Rounding bottom
@rounding

Selling fades slowly and buying builds slowly, over months. It suits weekly charts.

! Do not act before the neckline breaks. Many heads and shoulders that look perfect simply resolve upward, and early sellers pay for it.

=== continuation | Continuation patterns | After a strong move, price often rests in a tidy shape and then carries on.
## Flags and pennants
@flag

A steep move (the **pole**), then a short, shallow drift against it on falling volume. The usual target is the pole's height added to the breakout point.

## Triangles
@tri_asc
@tri_sym

- **Ascending:** flat top and rising lows. Buyers grow more eager. It breaks upward more often than not.
- **Descending:** flat bottom and falling highs. The mirror image.
- **Symmetrical:** both sides narrow. Direction is unknown until it breaks.

## Cup and handle
@cup

A rounded bottom, then a small dip near the old high as the last sellers leave. The breakout above the rim is the trigger.

## Wedges
@wedge

A **rising wedge** climbs in a narrowing channel. Each push up gets weaker, so it usually breaks down. A **falling wedge** usually breaks up.

=== volume | Volume: the lie detector | Price tells you what happened. Volume tells you how many people meant it.
@vol_confirm

| Price | Volume | Usual reading |
| Up | Rising | Healthy. New buyers are arriving |
| Up | Falling | The rise is thinning out. Be careful |
| Down | Rising | Real selling |
| Down | Falling | Probably a normal pullback |

## Climax volume
A huge volume spike after a long run often marks exhaustion. At a top, the last eager buyers are served by sellers. At a bottom, the last frightened holders give up.

## Delivery percentage
NSE publishes how much of the day's volume was taken into demat accounts and not squared off intraday. Rising price with a high delivery percentage suggests investors, not day traders.

! Volume has a clock. The first and last half hours are always heavy, so compare 9:20 am with other days' 9:20 am, not with lunchtime.

=== gaps | Gaps | A gap is a price range where nobody traded. Why it happened decides what it means.
@gap

| Type | Where it appears | What often follows |
| Common | Inside a quiet range | Fills within days |
| Breakaway | Out of a long base, on volume | A new trend. Often does not fill soon |
| Runaway | Middle of a strong trend | The trend continues |
| Exhaustion | Late in a long run, on huge volume | Fills soon, and the trend turns |

"Gaps always fill" is a myth. Many take years, and some never fill.

## Trading the opening gap
Wait at least 15 minutes. If price holds above the first 15-minute high, buyers accept the gap. If it drops back below the first low, the gap is likely to fill at least partly.

! A stop-loss does not protect you from an overnight gap. If you hold at 500 with a stop at 490 and it opens at 460, you exit near 460. Only a smaller position helps.

=== fib | Fibonacci retracements | After a strong move, pullbacks often pause near 38%, 50% or 62% of it.
@fib

Draw it from the start of a swing to its end. Your app marks 23.6%, 38.2%, 50%, 61.8% and 78.6%.

> A share runs from ₹400 to ₹500, a move of ₹100. The 38.2% level is 500 − 38.2 = ₹461.80, and the 61.8% level is ₹438.20.

## Using it sensibly
- A shallow pullback to 38% shows strength. Beyond 62% the original move is in doubt.
- A level is worth attention when something else sits there too: old resistance, a moving average or a trendline. That overlap is called **confluence**.
- Wait for a candle that turns. The line alone is not a reason to buy.

! There is no natural law behind these numbers. With five lines on the chart, price is always near one of them. They help partly because so many people watch them, and mostly because they make you wait for a pullback.

=== mtf | Using more than one timeframe | The big chart gives direction, the small one gives timing.
@mtf_big
@mtf_small

1. **Weekly:** is the main trend up, down or flat?
2. **Daily:** where are the important levels? Is price near one?
3. **Hourly or 15-minute:** is there a trigger with a close stop?

> The weekly chart is rising. The daily chart has pulled back to old resistance near ₹500, now support. On the hourly chart a hammer forms at ₹499 and its high breaks. Buy, with a stop below the hammer.

## Keep the ratio about four to six
Weekly, daily and hourly work together. So do hourly, 15-minute and 3-minute. Charts that are too close tell you the same thing twice.

! A common mistake is changing timeframe after entry. A trade taken on a 5-minute chart and then held "because the weekly looks fine" has become an excuse, not a plan.
`);
