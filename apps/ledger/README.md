# 📒 Ledger — Career & Brag Journal

Log your wins every day (2 minutes), then generate resume bullets, appraisal summaries, STAR interview stories and weekly updates in one tap.

Installable, offline-first PWA. Plain HTML/CSS/JS: no build step, no backend, no dependencies.

## Features
- Quick "log a win" with type, impact, metric, tags
- Optional STAR fields (Situation / Task / Action / Result) → story bank
- Generators: resume bullets, appraisal, STAR stories, weekly update (any date range)
- Streak + 16-week heatmap + daily prompt
- Imports resolved incidents from **Prod Diary** (same GitHub Pages site)
- Export / import JSON backup

## Deploy on GitHub Pages
```bash
cd ledger
git init && git add . && git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/Nitesh123-Nits/ledger.git
git push -u origin main
```
Then go to **Settings → Pages → Deploy from a branch → `main` / root**.
Live at `https://nitesh123-nits.github.io/ledger/`. On Android Chrome, use ⋮ → **Install app**.

## Data
Stored in this browser under the localStorage key `ledger.v1`. Use ⚙️ → **Export backup** regularly.
All your apps on `nitesh123-nits.github.io` share one origin, so Ledger, Prod Diary, Wealth OS and Today can read each other's data. Keys are namespaced so they never collide.

## Updating
The service worker is network-first, so a new deploy shows on the next online open. To force a full cache refresh, bump `CACHE` in `sw.js` (e.g. `ledger-v2`).

## Files
- `index.html`: markup and app-specific styles
- `app.js`: app logic (`store.js` / `admin.js` for the storefront)
- `core.css` / `core.js`: shared UI kit (sheets, tabs, charts, backup)
- `sw.js`, `manifest.webmanifest`, `icon-*.png`: PWA
