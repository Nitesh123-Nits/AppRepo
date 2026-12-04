# Ledger · Prod Diary · Wealth OS · Today · System Design Library

Five premium, offline-first apps. Each one is a **separate app** on every platform: Android, iPhone, Windows, macOS and Linux, plus the web/PWA version.

## ⬇️ Download
**[Releases → Latest](https://github.com/Nitesh123-Nits/AppRepo/releases/latest)**: every app's APK, Windows EXE, Mac DMG, iPhone IPA and Linux AppImage.
A new release is published automatically on every push that changes an app.

| App | What it does |
|---|---|
| 📒 **Ledger** | Career & brag journal: log wins, then generate resume bullets, appraisal notes, STAR stories and weekly updates |
| 🔥 **Prod Diary** | Incident & runbook vault: root causes, fixes, commands, MTTR insights, postmortem export |
| 💎 **Wealth OS** | Personal finance: net worth, budgets, bills, SIPs, IPO tracker, goals, privacy blur |
| ☀️ **Today** | Daily command center: top-3 priorities, habits, check-in, DSA of the day, focus timer, app launcher |
| 🛒 **Kirana Khata** | Billing, stock and udhaar for a kirana shop: quick sale with barcode scan, FIFO profit, stock in, expiry alerts, WhatsApp bills, Hindi/English. Android + web |
| 😂 **Chuckle & Chisel** | Endless memes (8 categories, NSFW filtered), wisdom wall of attributed quotes by mood, swipe-up motivation reel, Java/Spring/system-design code bytes, daily dose + streak. Android + web |
| 📐 **System Design Library** | *System Design Interview Masterbook* + *System Design Playbook*, rendered exactly from the original PDFs: chapters, full-text search, zoom, resume where you left off, works offline |

## 🌐 Web versions (PWA)
One-time setup: **Settings → Pages → Source: GitHub Actions**. Then:
- https://nitesh123-nits.github.io/AppRepo/today/
- https://nitesh123-nits.github.io/AppRepo/ledger/
- https://nitesh123-nits.github.io/AppRepo/prod-diary/
- https://nitesh123-nits.github.io/AppRepo/wealth-os/
- https://nitesh123-nits.github.io/AppRepo/sd-library/
- https://nitesh123-nits.github.io/AppRepo/kirana-khata/
- https://nitesh123-nits.github.io/AppRepo/chuckle-chisel/

## Installing
- **Android:** open the APK → allow "Install unknown apps" → Install. Updates install over the old version and keep your data (needs the signing secrets below).
- **Windows:** run `<App>-Setup-x.y.z.exe`. SmartScreen: **More info → Run anyway** (not code-signed). `<App>-Portable` needs no install.
- **Mac:** open the DMG (arm64 = M1–M4, x64 = Intel) and drag the app to Applications. First launch: right-click → **Open**. If macOS says it's damaged: `xattr -cr "/Applications/Ledger.app"`.
- **iPhone:** Apple only runs signed apps. Sideload the IPA with **Sideloadly** / **AltStore** and your Apple ID (free accounts re-sign every 7 days), or use the web version via Safari → Share → **Add to Home Screen**.

## Android signing (one time)
Add these repo secrets (**Settings → Secrets and variables → Actions**) from the private `android-signing-KEEP-PRIVATE.zip`:
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
Without them, CI builds `-test` APKs that can't update in place. Never commit the keystore.

## Repo layout
```
apps/<app>/            web app (HTML/CSS/JS, PWA). Source of truth for every platform
apps/sd-library/books/ the two PDFs; lib/ holds pdf.js (Apache-2.0) used to render them
native/apps.json       which apps get native builds (name, file name, app id, icon colours)
native/icons/<app>/    icon + splash sources per app
native/electron/       desktop shell (sandboxed, serves the bundled app from app://local)
scripts/               prepare-web, build-mobile (Capacitor 9), build-desktop (Electron)
.github/workflows/     build.yml → all installers + Release · pages.yml → web versions
```
`apps/kirana-khata` has its own unit and IndexedDB tests (`cd apps/kirana-khata && npm ci && npm test`), run in CI by `kirana-tests.yml`.
`apps/storefront` (nk.books) is web-only for now and is not built as a native app.

**Updating a book:** replace the PDF in `apps/sd-library/books/` (same file name), bump `CACHE` in `apps/sd-library/sw.js`, push. Every platform rebuilds.

## Build locally (optional, Node 24+)
```bash
npm ci
node scripts/build-desktop.mjs ledger      # desktop installer for your OS → dist/
bash scripts/build-mobile.sh android today # needs Android SDK + JDK 21 → out/
```

## Data
Each app stores its data on the device. Use ⚙️ → **Export backup** regularly. On phones it opens the share sheet (save to Drive or send to yourself). Backups import on any platform, so you can move data between phone, PC and web.
