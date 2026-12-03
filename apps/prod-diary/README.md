# 🔥 Prod Diary — Incident & Runbook Vault

Your personal SRE knowledge base: every production issue with symptoms, root cause, fix, prevention and the exact commands you used.

Installable, offline-first PWA. Plain HTML/CSS/JS: no build step, no backend, no dependencies.

## Features
- Incidents with severity, status, category, time-to-restore, tags
- Full-text search across everything (symptoms, commands, root cause)
- Insights: incidents/month, MTTR, where things break, recurring tags
- Runbooks with steps + copyable commands; 5 starter runbooks (JVM CPU, OOM, Kafka lag, Hikari pool, CrashLoopBackOff)
- Copy as Markdown postmortem or STAR story
- Feeds Ledger (Stories → Import)

## Deploy on GitHub Pages
```bash
cd prod-diary
git init && git add . && git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/Nitesh123-Nits/prod-diary.git
git push -u origin main
```
Then go to **Settings → Pages → Deploy from a branch → `main` / root**.
Live at `https://nitesh123-nits.github.io/prod-diary/`. On Android Chrome, use ⋮ → **Install app**.

## Data
Stored in this browser under the localStorage key `prodDiary.v1`. Use ⚙️ → **Export backup** regularly.
All your apps on `nitesh123-nits.github.io` share one origin, so Ledger, Prod Diary, Wealth OS and Today can read each other's data. Keys are namespaced so they never collide.

## Updating
The service worker is network-first, so a new deploy shows on the next online open. To force a full cache refresh, bump `CACHE` in `sw.js` (e.g. `prod-diary-v2`).

## Files
- `index.html`: markup and app-specific styles
- `app.js`: app logic (`store.js` / `admin.js` for the storefront)
- `core.css` / `core.js`: shared UI kit (sheets, tabs, charts, backup)
- `sw.js`, `manifest.webmanifest`, `icon-*.png`: PWA
