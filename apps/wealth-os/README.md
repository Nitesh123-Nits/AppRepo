# 💎 Wealth OS — Personal Finance Command Center

Net worth, monthly spending, budgets, SIPs, IPO applications, loans and goals. Private, on-device, no bank login.

Installable, offline-first PWA. Plain HTML/CSS/JS: no build step, no backend, no dependencies.

## Features
- Net worth with monthly history chart (auto snapshot)
- Income / expense log, category donut, savings rate, month switcher
- Budgets per category with over-limit warnings
- Recurring bills with due-day reminders and one-tap "Paid"
- Holdings with P&L and asset allocation; liabilities with EMI
- IPO tracker: allotment rate and net gains
- Goals with required monthly amount
- 👁️ Privacy blur for amounts; CSV export of transactions

## Deploy on GitHub Pages
```bash
cd wealth-os
git init && git add . && git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/Nitesh123-Nits/wealth-os.git
git push -u origin main
```
Then go to **Settings → Pages → Deploy from a branch → `main` / root**.
Live at `https://nitesh123-nits.github.io/wealth-os/`. On Android Chrome, use ⋮ → **Install app**.

## Data
Stored in this browser under the localStorage key `wealth.v1`. Use ⚙️ → **Export backup** regularly.
All your apps on `nitesh123-nits.github.io` share one origin, so Ledger, Prod Diary, Wealth OS and Today can read each other's data. Keys are namespaced so they never collide.

## Updating
The service worker is network-first, so a new deploy shows on the next online open. To force a full cache refresh, bump `CACHE` in `sw.js` (e.g. `wealth-os-v2`).

## Files
- `index.html`: markup and app-specific styles
- `app.js`: app logic (`store.js` / `admin.js` for the storefront)
- `core.css` / `core.js`: shared UI kit (sheets, tabs, charts, backup)
- `sw.js`, `manifest.webmanifest`, `icon-*.png`: PWA
