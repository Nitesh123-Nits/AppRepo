# ☀️ Today — Daily Command Center

One morning screen for your whole day, and a launcher for all your other apps.

Installable, offline-first PWA. Plain HTML/CSS/JS: no build step, no backend, no dependencies.

## Features
- Top-3 priorities with carry-over from yesterday
- Mood / energy / sleep check-in
- Habit toggles with streaks (editable)
- DSA problem of the day from 74 curated LeetCode problems by pattern, tracked
- Focus timer (25/50/90 + break), minutes logged per day
- Live cards from Ledger, Prod Diary and Wealth OS (same site)
- Week review: focus, priorities, habits, 30-day mood trend
- App launcher (edit links; defaults point to your GitHub Pages apps)

## Deploy on GitHub Pages
```bash
cd today
git init && git add . && git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/Nitesh123-Nits/today.git
git push -u origin main
```
Then go to **Settings → Pages → Deploy from a branch → `main` / root**.
Live at `https://nitesh123-nits.github.io/today/`. On Android Chrome, use ⋮ → **Install app**.

## Data
Stored in this browser under the localStorage key `today.v1`. Use ⚙️ → **Export backup** regularly.
All your apps on `nitesh123-nits.github.io` share one origin, so Ledger, Prod Diary, Wealth OS and Today can read each other's data. Keys are namespaced so they never collide.

## Updating
The service worker is network-first, so a new deploy shows on the next online open. To force a full cache refresh, bump `CACHE` in `sw.js` (e.g. `today-v2`).

## Files
- `index.html`: markup and app-specific styles
- `app.js`: app logic (`store.js` / `admin.js` for the storefront)
- `core.css` / `core.js`: shared UI kit (sheets, tabs, charts, backup)
- `sw.js`, `manifest.webmanifest`, `icon-*.png`: PWA
