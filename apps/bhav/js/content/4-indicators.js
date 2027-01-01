BH.track({ id: "indicators", title: "Indicators", blurb: "What each one measures, its settings, and when it misleads.", art: "indicators" }, String.raw`
=== map | What indicators can and cannot do | Every indicator is arithmetic on past price and volume. None of them knows the future.
There are hundreds, but they answer only four questions.

| Question | Indicators | Works best in |
| Which way is it going? (trend) | Moving averages, MACD, Supertrend, ADX, Ichimoku | Trending markets |
| How fast, and is it stretched? (momentum) | RSI, Stochastic | Ranges |
| How wide are the swings? (volatility) | Bollinger Bands, ATR | Setting stops and targets |
| Is there real participation? (volume) | VWAP, OBV, volume | Confirming moves |

## Pick one from each row, not four from one
RSI, Stochastic and Williams %R all measure momentum. When they agree, you have heard one opinion three times.

@over_clean

## Lagging and leading
Trend indicators **lag**: they confirm after the move has begun. Momentum indicators try to **lead** and are early or wrong more often. Shorter settings react faster and give more false signals. Longer settings are calmer and later. No setting escapes that trade.

Try each of them on the same chart in the [indicator lab](#tool/lab).

! Settings that were perfect on last year's chart were fitted to last year's noise. Use the standard ones unless you have tested properly.

=== ma | Moving averages: SMA and EMA | The average price of the last n periods. It smooths noise so you can see the trend.
@ma_two

= SMA = Sum of last n closes ÷ n
= EMA = Close × k + Previous EMA × (1 − k),  k = 2 ÷ (n + 1)

The **SMA** treats all days equally. The **EMA** gives recent days more weight, so it turns sooner.

| Length | What people use it for |
| 9 or 20 | Short-term trend, pullback entries |
| 50 | Medium trend |
| 200 | The long-term line between bull and bear |

## Three uses
- **Direction:** price above a rising average is an uptrend.
- **Moving support:** in strong trends, pullbacks often stop near the 20 or 50.
- **Crossovers:** 50 above 200 is a **golden cross**. 50 below 200 is a **death cross**. Both come late, by design.

@ma_chop

! In a sideways market, crossovers lose again and again. This is called **whipsaw**. Check that there is a trend first, for instance with [ADX](#l/adx).

=== macd | MACD | It measures the gap between a fast and a slow average, so it shows momentum building or fading.
@macd

= MACD line = EMA 12 − EMA 26
= Signal line = EMA 9 of the MACD line
= Histogram = MACD − Signal

## Reading it
- **MACD crosses above signal:** momentum is turning up.
- **MACD above zero:** the fast average is above the slow one, so the trend is up.
- **Histogram shrinking:** the push is losing speed, even if price still rises.

A bullish crossover above the zero line goes with the trend. One far below zero is a bounce inside a downtrend until proven otherwise.

## Divergence
Price makes a higher high but MACD makes a lower high. The climb is running on less fuel. Treat it as a reason to tighten stops, not as a reason to go short straight away.

! MACD has no upper or lower limit, so "overbought" means nothing here. You also cannot compare the MACD value of a ₹200 share with that of a ₹4,000 share.

=== rsi | RSI | It compares recent gains with recent losses on a scale of 0 to 100.
@rsi

= RSI = 100 − 100 ÷ (1 + Average gain ÷ Average loss), usually over 14 periods

Above 70 is called **overbought**, below 30 **oversold**. These words mislead. They mean "has moved fast", not "must reverse".

> Over 14 days the average gain is ₹6 and the average loss is ₹2. The ratio is 3, so RSI = 100 − 100 ÷ 4 = **75**.

## The zones shift with the trend
| Market | RSI usually lives between | Buy or sell zone |
| Uptrend | 40 and 80 | Pullbacks to 40–50 are entries |
| Downtrend | 20 and 60 | Bounces to 50–60 are exits |
| Range | 30 and 70 | The classic rules work |

## Divergence
@rsi_div

Price falls to a lower low, but RSI makes a higher low. Selling pressure is easing. It is stronger at support and needs a price trigger.

! In a powerful rally RSI can stay above 70 for weeks. Shorting only because RSI is 75 is one of the most common ways beginners lose money.

=== stoch | Stochastic oscillator | It asks where the close sits within the recent high-low range.
@stoch

= %K = 100 × (Close − Lowest low) ÷ (Highest high − Lowest low), over 14 periods
= %D = 3-period average of %K

Near 100, price closes at the top of its range. Near 0, at the bottom. Above 80 is overbought and below 20 is oversold.

## When to use it
It is quicker and jumpier than RSI, which suits **sideways** markets. The common signal is %K crossing %D while both are below 20 (buy) or above 80 (sell).

> In 14 days the low was ₹480 and the high ₹520. Today closed at ₹512. %K = 100 × 32 ÷ 40 = **80**.

! In a trend it sticks at the extreme and keeps giving signals against the move. Take only the signals that agree with the larger trend.

=== bb | Bollinger Bands | Bands that widen when price is wild and narrow when it is calm.
@bb

= Middle = 20-period SMA
= Upper and lower = Middle ± 2 standard deviations

Price spends most of its time inside. That makes the bands a moving ruler for what counts as a normal move.

## The squeeze
@bb_squeeze

When the bands pinch together, volatility is unusually low. Quiet periods tend to be followed by large moves. The squeeze does not tell you the direction, so wait for the break.

## Walking the band
In a strong trend, price rides along the upper band for days. Touching the upper band is a sign of strength, not an automatic sell.

## In a range
Touches of the lower band, with RSI below 30 and support nearby, are reasonable places to look for a bounce towards the middle line.

! A break from a squeeze often starts with a false move the other way. A close outside the band with volume is better evidence than a touch.

=== atr | ATR | The average distance price travels in a period. It is the best tool for placing stops.
@atr

**True range** is the largest of: high − low, high − previous close, and previous close − low. So it counts gaps as well. **ATR** averages it over 14 periods.

ATR has no direction. It only tells you how much this share normally moves.

## Stops that fit the share
A ₹5 stop on a share that moves ₹20 a day will be hit by ordinary noise. A common choice is 1.5 to 3 ATR from entry.

> Entry ₹800, ATR ₹16. A 2 ATR stop sits at 800 − 32 = ₹768. If you will risk ₹4,800, buy 4,800 ÷ 32 = **150 shares**.

## Other uses
- **Position size:** wilder shares automatically get smaller positions.
- **Targets:** if a share has already moved 1.5 ATR today, expecting much more is optimistic.
- **Comparing shares:** divide ATR by price to get a percentage.

=== supertrend | Supertrend | An ATR-based line that flips sides when the trend changes.
@supertrend

= Bands = (High + Low) ÷ 2 ± Multiplier × ATR

The usual setting is 10 periods and a multiplier of 3. The line sits below price in an uptrend and above it in a downtrend. It only moves in the direction of the trend, like a ratchet.

## Using it
- As a **trailing stop:** stay in while price closes above the line.
- As a **filter:** take only buy setups while it is green.
- On a higher timeframe to set direction, with entries on a lower one.

! It is always either long or short, so in a sideways market it flips back and forth and loses each time. Most of the "90% accurate Supertrend" videos show one trending week.

=== vwap | VWAP | The average price paid today, weighted by volume. Large funds judge their own trades against it.
@vwap

= VWAP = Total (Price × Volume) ÷ Total volume, since the open

It restarts every morning, so it belongs on intraday charts only.

## Reading it
- **Price above VWAP:** today's average buyer is in profit. Buyers are in charge.
- **Price below VWAP:** the average buyer is losing, and rises meet selling.
- **Flat VWAP with price crossing often:** no trend. Stay out.

## The common setup
In a trending session, wait for price to pull back to VWAP, hold, and turn with a strong candle. Enter above that candle with the stop on the other side of VWAP.

> A fund must buy 5 lakh shares. If it buys below VWAP it has done better than the day's average. That is why real orders often sit near this line.

! By afternoon VWAP has so much volume behind it that it hardly moves. Touches late in the day carry less information.

=== adx | ADX | It measures how strong a trend is, without saying which way.
@adx

ADX runs from 0 to 100, though it seldom goes above 60. Two partner lines give direction: **+DI** for buyers and **−DI** for sellers.

| ADX | Market | Suitable tools |
| Below 20 | No trend | RSI and Stochastic at range edges |
| 20 to 25 | Something may be starting | Wait |
| Above 25 | Trending | Moving averages, MACD, Supertrend |
| Falling from above 40 | Trend is cooling | Protect profits |

## Its real job
Use ADX to choose your **other** tools. Most indicator losses come from using a trend tool in a range or a range tool in a trend. ADX is the switch.

! Rising ADX does not mean rising price. A steady crash has a very high ADX.

=== obv | On-balance volume | It adds volume on up days and subtracts it on down days, to show quiet buying or selling.
@obv

If a share closes higher, the whole day's volume is added to a running total. If it closes lower, the volume is subtracted. The number itself is meaningless. Its **direction** is what counts.

## What to look for
- **Price flat, OBV rising:** someone may be accumulating before a breakout.
- **Price rising, OBV flat:** few people are backing the move.
- **Both breaking out together:** good confirmation.

! One huge block deal or an index rebalancing day can distort OBV for months. Check for odd single bars before drawing conclusions.

=== psar | Parabolic SAR | Dots that trail price and speed up, built for exits.
@psar

Dots below price mean an uptrend. Dots above mean a downtrend. When price touches a dot, the signal flips. SAR stands for **stop and reverse**.

The dots accelerate as the trend makes new highs. The default step is 0.02, up to a maximum of 0.20. That forces you out when a move slows.

## Best use
As a trailing stop once you are already in profit. It is a poor entry tool, because it always has a position and gets chopped up in ranges.

> You bought at ₹420 and the share climbs to ₹480. Today's dot is at ₹466, so your stop moves up to ₹466. Tomorrow's dot may be ₹469. If price touches it, you leave with most of the gain.

! Do not raise the step to react faster. Dots that sit closer to price are hit by ordinary noise, and you are out just before the move continues.

=== ichimoku | Ichimoku cloud | One indicator that shows trend, momentum and support together.
@ichimoku

- **Conversion line (9)** and **base line (26):** the midpoint of the high-low range, used like fast and slow averages.
- **Cloud:** the zone between two leading lines, drawn 26 periods ahead. It acts as support or resistance with thickness.
- **Lagging line:** today's close drawn 26 periods back, for comparison.

## A simple reading
1. Price above the cloud: uptrend. Below: downtrend. Inside: stay out.
2. A thick cloud is stronger support than a thin one.
3. Conversion line crossing above base line while price is above the cloud is the strongest buy signal.

! It looks complicated because five lines are drawn at once. Start with the cloud alone and add the others later. It suits daily and weekly charts.

=== pivots | Pivot points | Levels worked out from yesterday's prices that many intraday traders share.
@pivots

= Pivot P = (High + Low + Close) ÷ 3
= R1 = 2P − Low
= S1 = 2P − High
= R2 = P + (High − Low)
= S2 = P − (High − Low)

> Yesterday: high ₹520, low ₹500, close ₹516. P = 512, R1 = 524, S1 = 504, R2 = 532, S2 = 492.

Price above P means a bullish bias for the day. R1 and S1 are common first targets. Strong trend days go through R2 or S2 and keep going.

Work yours out in the [pivot calculator](#tool/pivots).

! Because everyone can calculate them, short-term traders react there. That makes pivots useful for targets and weaker as a reason to enter.

=== combine | Combining indicators into a plan | Direction first, then location, then trigger, then the stop. One tool for each.
@combo

| Step | Question | Tool |
| 1. Direction | Is the trend up? | Price above a rising 50 EMA |
| 2. Strength | Is it a real trend? | ADX above 25 |
| 3. Location | Is this a good price? | Pullback to the 20 EMA or support, RSI 40–50 |
| 4. Trigger | Are buyers back? | Close above the previous candle's high |
| 5. Exit if wrong | Where am I wrong? | Below the swing low, or 2 ATR |

## Test before you trust
Take 50 past examples and write down every one, including those you would like to skip. Record win rate, average win and average loss. Then put them in the expectancy formula from [risk and reward](#l/rr).

! More conditions make a backtest look better and real trading worse. If a rule needs six filters, it has probably learned the past by heart.
`);
