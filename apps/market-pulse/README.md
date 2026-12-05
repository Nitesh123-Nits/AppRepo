# Market Pulse (Android)

Daily market briefing app: today's call for Nifty (bullish/bearish score, expected open, key levels, what to do),
GIFT Nifty, India indices + India VIX, world indices and US futures, crude/gold/USD-INR/DXY/yields/crypto,
FII/DII flows, IPOs with GMP and apply/avoid verdicts, market news, and a track record of past calls.

- **Data job:** `scripts/market/fetch.mjs`, run by `.github/workflows/market-data.yml` every 20 min on weekdays
  (6:30 AM–4:30 PM IST) and every ~3 h otherwise. It publishes `latest.json` + `history.json` to the
  `market-data` branch (single force-pushed commit), which the app reads.
- **Live quotes:** the Android build enables Capacitor native HTTP (`"nativeHttp": true` in `native/apps.json`),
  so the app refreshes Yahoo quotes every minute while open and re-scores the outlook on the phone.
- **Model:** `model.js`, shared by the app and the data job. Transparent weighted signals: GIFT Nifty, US close,
  Nasdaq, US futures, Asia, India VIX, FII flows, crude, USD/INR, dollar index, Nifty momentum. Each signal's
  value, weight and contribution is shown in the app.
- **Free sources (no API keys):** Yahoo Finance chart API, GIFT Nifty from public pages (several fallbacks),
  NSE FII/DII, InvestorGain / IPO Watch / Chittorgarh GMP, ET / Moneycontrol / LiveMint / Business Standard RSS,
  CNN Fear & Greed. Any source can fail; the app labels what's missing (ⓘ → Data sources).

Not investment advice: an algorithmic signal from public data for education.

## Stocks tab — search any Indian stock

Search by name or symbol (Screener.in search). Each stock opens a full screen with:

- **Price chart** — 1D / 1W / 1M / 6M / 1Y / 5Y, 50- and 200-day averages, volume, touch-to-read prices (Yahoo Finance; Screener chart as fallback)
- **Verdict** — Buy / Accumulate / Neutral / Avoid plus trend (Uptrend / Sideways / Downtrend), with Business, Valuation and Chart sub-scores and every rule that fired (`stockmodel.js`)
- **Key ratios** — market cap, P/E vs industry, P/B, ROCE, ROE, debt/equity, dividend yield, book value, 52-week range
- **Technicals** — RSI, 50/200-day averages, 1M/6M/1Y returns
- Quarterly sales and profit bars, growth CAGR table, shareholding with quarter-on-quarter change, full financial statements (Quarterly, P&L, Balance sheet, Cash flow, Ratios), pros and cons, and the company profile
- ★ Watchlist and recently viewed, saved on the phone

All requests go straight from the phone (Capacitor native HTTP), with no keys and no server. It works in the Android app only, because browsers block these sites with CORS. The verdict is a rule-based, educational signal, not investment advice.

## FII / DII activity

The Today tab shows the latest session's FII/FPI and DII **gross buy, gross sell and net** (₹ crore, cash market), the combined flow and the net for recent sessions. `scripts/market/fetch.mjs` reads the exchange-published provisional numbers from several broker pages (NSE blocks cloud IPs). It keeps the source with the most recent date and checks that buy − sell = net on every row.

## 💎 Multibagger ideas (Stocks tab)

`scripts/market/multibagger.mjs` runs once a day in the market-data workflow. It re-scores about 110 quality small/mid caps on live Screener fundamentals with `multibaggerScore()` (stockmodel.js):

- **Gates:** profitable, market cap ₹300–60,000 Cr, ROCE ≥ 15%, debt/equity ≤ 0.8, sales and profit growth ≥ 12%, P/E ≤ 80.
- **Score:** growth 35, ROCE/ROE 25, balance sheet 12, promoter holding and its trend 10, PEG 12, size runway 6. High is 70 or more; Good is 55 or more.

The app lists the top 20 with why each qualifies and its main risk. Tap a pick for its full stock screen. This is an educational screen, not investment advice.

## 🧮 Screener (Stocks tab → Screener)

There are 12 preset screens, grouped by horizon:

- **Long term:** Multibagger potential, Quality compounders, Value picks, Dividend income, Debt-free & cash rich
- **Medium term:** High growth, Promoters buying
- **Swing and short term:** pullback in uptrend, short-term momentum, 52-week high breakout, oversold quality
- **Intraday:** next-session watchlist

Tapping a screen shows its query, which you can edit, and runs it. You can change the sort, insert fields from the field picker, and save your own screens on the phone. Tap any result to open the full stock screen.

- **Query language** (`query.js`), Screener.in style: `ROCE > 20 AND (PEG < 1 OR Debt to equity < 0.1)`, `Current price > 1.02 * DMA 20`. It supports AND / OR, parentheses, `+ - * /` and `> < >= <= = !=`. There are 35 fields covering price, returns, RSI, DMAs, volume ratio, ATR %, valuation, quality, growth and ownership.
- **Data:** `scripts/market/screener-data.mjs` builds `screener.json` on the `market-data` branch for the Nifty 500, with fundamentals from Screener.in and daily technicals from Yahoo. It refreshes incrementally: fundamentals daily and technicals every few hours, each run within a time budget. Queries run on the phone, so they work offline once the dataset is cached.
