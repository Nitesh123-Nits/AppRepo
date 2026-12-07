# 🌿 Glow & Grow – Personal Care Companion

A mobile-first, offline PWA (and Android app) for a personal hair, beard and skin routine, plus the PDF
**The Personal Hair, Beard & Skin Care Playbook**. No login, no server, no paid APIs.

## What's inside
| Screen | What it does |
|---|---|
| **Today** | Date, today's completion ring, hair/beard/skin progress, streak (days ≥ 80 %), 7-day average, weekly bars, upcoming weekly treatments, current phase, monthly check-in reminder, PDF link |
| **Routine** | Morning / Daytime / Evening / Night checklist with time estimates and "how" for each step. Tick/untick, filter All/Pending/Done, go back up to 30 days to fix a day. Resets automatically at midnight; history is kept |
| **Calendar** | This week's treatments per day, the standard weekly plan, introduction phases, monthly checks |
| **Progress** | Monthly entries: six 1–10 scores (hair density, shedding, cheek coverage, beard thickness, skin glow, texture), 60-s shedding count, notes, six photo slots. Trend chart, timeline, first-vs-latest photo comparison |
| **Library** | Hair Care, Beard Growth, Skin Care, Nutrition, Products, Medical & Safety, Evidence table, sources, PDF |
| **Products** | India picks with category, price, ingredients, usage, frequency, budget/premium alternatives, Cosmetic vs Medical badge, Amazon.in search link; mark Using / Planned / Stopped |
| **Settings** ⚙️ | Light/dark/system theme, routine start date, dermatologist-guided add-ons (scalp minoxidil, facial minoxidil, ketoconazole) that are **off by default**, export/import backup, erase |

The routine introduces actives gradually from your start date: vitamin C 3×/week (weeks 1–2) → daily + niacinamide (week 3) → retinol Tue/Thu/Sat (week 5).

## Files
```
index.html             app shell
manifest.webmanifest   PWA manifest (installable, shortcuts)
sw.js                  service worker: app, guide and PDF work offline
css/app.css            design system (light + dark)
js/data.js             ALL content: tasks, weekly plan, phases, products, evidence, guide, sources
js/store.js            localStorage (checklist, settings, products) + IndexedDB (progress, photos)
js/app.js              views and routing
playbook.pdf           generated from js/data.js
tools/build_pdf.mjs    PDF generator (headless Chrome)
icons/                 PWA icons (native icons in /native/icons/glow-grow)
```

## Run locally
```bash
cd apps/glow-grow
python3 -m http.server 8080      # any static server; service workers need http(s), not file://
# open http://localhost:8080
```

## Install on Android
- **APK:** repo → Releases → Latest → `Glow-Grow-Android-<version>.apk` → open → allow "Install unknown apps".
- **PWA:** open https://nitesh123-nits.github.io/AppRepo/glow-grow/ in Chrome → ⋮ → *Add to Home screen / Install app*.

## Change the routine or products
Edit `js/data.js`, then regenerate the PDF so both stay identical:
```bash
npm i --no-save playwright-core
node apps/glow-grow/tools/build_pdf.mjs /path/to/chrome   # writes apps/glow-grow/playbook.pdf
```
Bump `VERSION` in `sw.js` when you ship changes.

## Privacy
All data, including photos, stays on the device. Export a backup monthly (Settings → Export backup); the file contains your photos, so keep it private.

## Medical note
Educational only; not a diagnosis. Minoxidil, finasteride, ketoconazole and retinoids should be started after a dermatologist's examination. Prices are approximate (Dec 2026).
