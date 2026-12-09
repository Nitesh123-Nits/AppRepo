# Paisa: private finance tracker (Android)

Log what you spend and earn, then see the totals for any time frame. Android only (built by `build.yml` like the other apps). There is no web version.

## Features
- **Quick entry**: Spent/Earned toggle, amount, category grid, Today/Yesterday/any date, payment method (UPI, cash, cards, net banking, wallet), note, and Repeat (daily/weekly/monthly/yearly).
- **Home**: this month's balance (earned − spent, savings rate), spent today / this week / this month / this year, a 7-day chart, budget ring with a daily allowance, insights (vs the same days last month, projected month-end spend, top category, no-spend days), recent entries.
- **Reports**: Day / Week / Month / Year / Custom with ◀ ▶ stepping. The custom picker takes any From → To dates, plus presets (last 7/30 days, 3/6/12 months, current and last Indian FY, all time). Each shows earned, spent, net, savings rate, average per day, change vs the previous period (same elapsed days while a period is in progress), a trend chart (by day, week or month depending on the range), category donut and list (spent or earned), payment-method split, biggest expense, top 5 expenses, and CSV export of that period.
- **Activity**: every entry grouped by day with day totals; search (notes, categories, methods, amounts); filter by type, date range and category.
- **Budgets**: a monthly budget plus per-category limits, with "₹x/day for the next n days" and the spending that has no limit.
- **More**: name, currency symbol, week start (Mon/Sun), dark/light/system theme, custom categories (emoji, colour, hide), recurring rules, a 4-digit PIN lock (locks again after 30 s in the background), JSON backup and restore, CSV export, and erase.

## Design notes
- Amounts are integer **paise** and dates are local `YYYY-MM-DD` strings, so there is no float drift and no timezone off-by-one.
- `js/core.js` holds all the logic (periods, totals, breakdowns, series, insights, recurring, CSV) with no DOM, unit-tested in `tests/`.
- `js/store.js` keeps one IndexedDB record per transaction (no 5 MB localStorage ceiling), and settings, categories, budgets and rules in one meta record. Recurring rules catch up on every occurrence missed while the app was closed (a rule on the 31st falls on the 28th/29th/30th in shorter months).
- The PIN is a privacy screen (salted SHA-256), not encryption. A forgotten PIN means erasing the data on the phone and restoring from a backup.
- CSV export escapes formula-like cells (`=`, `+`, `-`, `@`) so spreadsheets don't execute them.

```bash
node --test apps/paisa/tests/*.test.js
```
