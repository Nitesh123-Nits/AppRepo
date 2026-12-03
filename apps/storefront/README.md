# 📚 nk.books — Storefront for your ebooks

A public bookstore page for your PDF books, plus a private admin dashboard for sales, subscribers and the catalog.

Installable, offline-first PWA. Plain HTML/CSS/JS: no build step, no backend, no dependencies.

## Features
- Public store (`index.html`): generated book covers, category filter, detail sheet, bundles, FAQ, newsletter signup
- Catalog lives in `books.json`. Edit it directly or via the admin page and export
- Buy buttons use your payment links (Razorpay Payment Pages / Gumroad / Topmate). Empty link = "Coming soon — notify me"
- Admin (`admin.html`, noindex): revenue dashboard, sales log + CSV import, subscribers, catalog editor
- Admin data stays in your browser only (export backups)

## Before going live (checklist)
1. **Payment links.** Create a Payment Page per book in Razorpay (or a Gumroad/Topmate product), with the PDF delivered automatically. Paste each link into `buyUrl` in `books.json`, or set it in `admin.html` → Catalog → Export books.json → commit.
2. **Prices.** The current prices are placeholders. Set your own.
3. **Newsletter.** Create a free Formspree form and put its URL in `store.formEndpoint`. Until then, "Notify me" opens an email to you.
4. **Samples.** Optionally host a 10–15 page sample PDF (Google Drive "anyone with link") and set `sampleUrl`.
5. **FAQ.** Check the FAQ answers match how you actually deliver and handle refunds.
6. Only list books whose content is entirely your own.

## Deploy on GitHub Pages
```bash
cd storefront
git init && git add . && git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/Nitesh123-Nits/storefront.git
git push -u origin main
```
Then go to **Settings → Pages → Deploy from a branch → `main` / root**.
Live at `https://nitesh123-nits.github.io/storefront/`. On Android Chrome, use ⋮ → **Install app**.

## Data
Stored in this browser under the localStorage key `storefront.admin.v1`. Use ⚙️ → **Export backup** regularly.
All your apps on `nitesh123-nits.github.io` share one origin, so Ledger, Prod Diary, Wealth OS and Today can read each other's data. Keys are namespaced so they never collide.

## Updating
The service worker is network-first, so a new deploy shows on the next online open. To force a full cache refresh, bump `CACHE` in `sw.js` (e.g. `storefront-v2`).

## Files
- `index.html`: markup and app-specific styles
- `app.js`: app logic (`store.js` / `admin.js` for the storefront)
- `core.css` / `core.js`: shared UI kit (sheets, tabs, charts, backup)
- `sw.js`, `manifest.webmanifest`, `icon-*.png`: PWA
