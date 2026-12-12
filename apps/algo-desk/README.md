# AlgoDesk

Algo trading lab for NSE stocks: backtest, optimise, scan and run strategy bots on a **paper account**. Android app (live candles) + web version (delayed snapshot).

## What it does
| Tab | |
|---|---|
| **Markets** | Indices + watchlist with sparklines, candlestick chart (1m–daily, pinch/drag/crosshair) with strategy overlays and signal markers, Buy/Sell ticket |
| **Lab** | 10 strategies (EMA cross, golden cross, RSI reversion, MACD, Bollinger bounce, Supertrend, Donchian breakout, opening-range breakout, VWAP trend, custom rule builder). Stops, targets, trailing and ATR stops, % / risk / fixed-qty sizing, CNC or MIS with square-off, Zerodha charges, slippage. Results: P&L, CAGR, max DD, Sharpe/Sortino, PF, expectancy, equity + drawdown vs buy & hold, monthly heatmap, trade list (CSV). Optimizer with 70/30 in/out-of-sample split, walk-forward check, presets |
| **Scanner** | One strategy across the watchlist: fresh signals plus each stock's backtest |
| **Bots** | Deploy a Lab strategy as a bot. It decides on each **closed** candle and trades the paper account; SL/TP/trailing on the live price; MIS square-off; daily-loss kill switch, max open positions, max position size; activity log; keep-screen-on |
| **Portfolio** | Equity, day/total P&L, positions, open LIMIT/SL orders, order book, trade book, equity history, reset |
| **Guide** | *The Complete Guide* PDF (`guide.pdf`, 46 pages): every indicator, strategy and screen, risk, costs, buy/sell framework. Opens from Markets, Lab and Settings; on Android it opens via the share sheet in a PDF viewer |

## Honest limits
- **Paper only.** Live API trading in India needs a broker API subscription, a server that signs requests and, under SEBI's retail algo rules, a registered static IP. The engine is broker-agnostic, so the path to live is a small server running the same `engine.js`.
- Bots run **while the app is open** (phones stop background web code). Turn on *Keep screen on* in Bots.
- Web prices are a snapshot refreshed ~every 15 min in market hours (`.github/workflows/algo-data.yml` → `algo-data` branch). The Android app reads Yahoo Finance live for any NSE/BSE symbol.
- Exchange holidays aren't modelled; no new candles simply means no signals.

## Code
```
js/engine.js     indicators, strategies, charges, backtester, optimizer, decide(), paper broker (pure, Node-testable)
js/runtime.js    live bot loop + risk limits on the paper account
js/data.js       candles: Yahoo (Android) / snapshot (web) / IndexedDB cache / demo / CSV import
js/chart.js      canvas candlesticks, equity/drawdown, sparklines
js/app.js        UI
js/universe.js   symbols + timeframes (shared with scripts/algo/snapshot.mjs)
```
Tests: `node --test apps/algo-desk/tests/*.test.js` (run in CI by `algodesk-tests.yml`).

Not investment advice.
