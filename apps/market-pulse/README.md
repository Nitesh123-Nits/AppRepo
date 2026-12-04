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
