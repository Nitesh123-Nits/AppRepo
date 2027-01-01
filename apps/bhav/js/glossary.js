BH.glossary = `
ADX|Measures how strong a trend is, not its direction.|adx
Ask|The lowest price a seller will accept right now.|depth
ATM|At the money: strike closest to the current price.|money
ATR|Average distance a price moves in a period.|atr
Auction|The exchange buys shares you failed to deliver, at your cost.|short
Averaging down|Buying more as the price falls.|mistakes
Basis|Futures price minus the spot price.|basis
Beta|How strongly a share moves with the market.|hedge
Bid|The highest price a buyer will pay right now.|depth
Book value|Assets minus liabilities, per share.|valuation
Bonus issue|Free extra shares. Your total value does not change.|actions
Breakout|A close beyond a level that held before.|breakout
Call option|The right to buy at a fixed price.|call
Cash flow|Money that actually came in and went out.|cashflow
Circuit breaker|A market-wide halt after a 10%, 15% or 20% move.|day
Clearing corporation|Guarantees that both sides of a trade deliver.|players
Closing auction|The 3:30 to 3:40 pm session that sets closing prices for shares with F&O.|day
Covered call|Owning a share and selling a call on it.|hedges
Current ratio|Current assets divided by current liabilities.|balance
DCF|Values a company by its future cash, in today's money.|intrinsic
Delivery|Buying shares to keep, paid in full.|orders
Delta|How much an option moves for each ₹1 in the underlying.|delta
Demat account|Where your shares are held electronically.|players
Derivative|A contract whose value depends on something else.|fut
Divergence|Price and an indicator moving in opposite directions.|rsi
Dividend|Profit paid to shareholders in cash.|actions
Drawdown|The fall from your highest balance.|drawdown
EBITDA|Operating profit before interest, tax and depreciation.|pnl
EMA|A moving average that gives recent prices more weight.|ma
EPS|Net profit divided by the number of shares.|pnl
European option|Can be exercised only at expiry. All Indian index and stock options are.|expiry
Ex-date|Buy on or after this day and you miss the dividend or bonus.|actions
Expectancy|Average profit or loss per trade over many trades.|rr
Expiry|The last day of a futures or options contract.|expiry
F&O ban|No new positions in a share whose open interest is too high.|oi
Face value|An accounting value per share. Unrelated to market price.|share
Free cash flow|Operating cash minus capital spending.|cashflow
Free float|Shares available for public trading.|share
Future|A contract to buy or sell later at a price fixed today.|fut
Gamma|How fast delta changes.|delta
Gap|A jump between one candle's range and the next.|gaps
Hedge|A position that offsets the risk of another.|hedge
Implied volatility|The size of move built into an option's price.|iv
India VIX|Expected 30-day volatility of Nifty, from option prices.|iv
Initial public offering|A company's first sale of shares to the public.|ipo
Intraday|Bought and sold on the same day.|reality
Intrinsic value|What an option is worth if used now.|money
Iron condor|A four-leg trade that earns if price stays in a range.|condor
ITM|In the money: the option already has intrinsic value.|money
Leverage|Controlling a large value with a small deposit.|margin
Limit order|Trade only at your price or better.|orders
Liquidity|How easily you can trade without moving the price.|depth
Lot size|The minimum quantity in an F&O contract.|fut
MACD|The gap between a fast and a slow moving average.|macd
Margin|The deposit needed to hold a position.|margin
Margin of safety|Buying well below your estimate of value.|intrinsic
Mark-to-market|Daily settlement of futures profit and loss.|margin
Market capitalisation|Share price times number of shares.|share
Market order|Trade now at the best available price.|orders
Max pain|The strike where option buyers lose most at expiry.|chain
Moat|What protects a company's profits from rivals.|business
Neckline|The line that confirms a reversal pattern.|reversal
NPA|A loan that is not being repaid.|balance
OBV|Running total of volume, added on up days and subtracted on down days.|obv
Open interest|The number of contracts still open.|oi
OTM|Out of the money: no intrinsic value yet.|money
Overbought|Has risen quickly. It does not mean it must fall.|rsi
P/B|Share price divided by book value per share.|valuation
P/E|Share price divided by earnings per share.|valuation
PCR|Put open interest divided by call open interest.|chain
Physical settlement|Stock F&O held to expiry ends in delivery of real shares.|expiry
Pivot point|A level calculated from yesterday's high, low and close.|pivots
Pledge|Promoters borrowing against their own shares.|redflags
Position size|How many shares to buy for a fixed risk.|sizing
Premium|The price of an option.|call
Promoter|The founders or controlling owners.|redflags
Protective put|Insurance for shares you own.|hedges
Put option|The right to sell at a fixed price.|put
Resistance|An area where rises tend to stop.|sr
Retracement|A partial pullback after a move.|fib
Rights issue|New shares offered to existing holders.|actions
ROCE|Operating profit as a percentage of all capital used.|profitability
ROE|Net profit as a percentage of shareholders' money.|profitability
Rollover|Moving a position to the next expiry.|rollover
RSI|Momentum on a scale of 0 to 100.|rsi
SEBI|The regulator of India's securities markets.|players
Short covering|Short sellers buying back.|oi
Short selling|Selling first and buying back later.|short
Slippage|The gap between the price you expected and the price you got.|depth
Split|One share divided into several smaller ones.|actions
Spread|The gap between the best bid and best ask.|depth
Stop-loss|An order that exits a losing trade at a set point.|orders
Straddle|A call and a put at the same strike.|straddle
Strike price|The fixed price in an option.|call
STT|Tax taken on each share and F&O trade.|costs
Supertrend|A trend line built from ATR that flips sides.|supertrend
Support|An area where falls tend to stop.|sr
T+1|Settlement one working day after the trade.|players
Theta|Value an option loses each day.|theta
Time value|The part of a premium above intrinsic value.|money
Trailing stop|A stop that follows price as it moves in your favour.|supertrend
Trend|A run of higher highs and lows, or lower highs and lows.|trend
Vega|How much a premium changes for 1 point of IV.|iv
Volume|The number of shares traded in a period.|volume
VWAP|The day's average price weighted by volume.|vwap
Whipsaw|Repeated false signals in a sideways market.|ma
`.trim().split("\n").map(l => { const [title, short, lesson] = l.split("|"); return { title, short, lesson }; });
