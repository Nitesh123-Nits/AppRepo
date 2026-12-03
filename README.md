# nk Suite: native apps for Android, iOS, Windows and macOS

## Download
**[Releases -> Latest](https://github.com/Nitesh123-Nits/AppRepo/releases/latest)**: Android APK, Windows EXE, Mac DMG, iPhone IPA, Linux AppImage.
Web versions: https://nitesh123-nits.github.io/AppRepo/

One native app that bundles all five of your daily apps:
**Today** (home), **Ledger**, **Prod Diary**, **Wealth OS** and **Storefront admin**.

They live in one app so they share one storage. Today shows live Ledger, Prod Diary and Wealth data, and Ledger imports incidents from Prod Diary, exactly like the web versions.

| Platform | Built with | Output |
|---|---|---|
| Android | Capacitor 9 | `nk-Suite-android.apk` (signed) |
| iOS | Capacitor 9 | `nk-Suite-ios-unsigned.ipa` |
| Windows | Electron | `nk-Suite-Setup-x.y.z.exe` + portable `.exe` |
| macOS | Electron | `nk-Suite-x.y.z-mac-arm64.dmg` / `-x64.dmg` |
| Linux | Electron | `nk-Suite-x.y.z.AppImage` |

Everything builds in **GitHub Actions**. You don't need Android Studio, Xcode or a Mac.

---

## 1. Repo
Lives at **github.com/Nitesh123-Nits/AppRepo**. Every push to `main` builds the installers (`build.yml`) and redeploys the web apps (`pages.yml`).

**Web versions:** enable once in **Settings → Pages → Source: GitHub Actions**. The apps are then live at:
- https://nitesh123-nits.github.io/AppRepo/ (opens Today)
- `…/AppRepo/ledger/`, `…/prod-diary/`, `…/wealth-os/`, `…/storefront/` (public store), `…/storefront/admin.html`

Each one can be installed as a PWA from Chrome or Safari.
Keep the repo **private** if you like. Actions minutes are free for public repos and include a monthly free quota for private ones (macOS runners use it fastest).

## 2. Add the Android signing secrets (once)
Open `android-signing-KEEP-PRIVATE.zip` (sent separately, **never commit it**) and add the 4 secrets listed in its README under
**Settings → Secrets and variables → Actions**.
Without the secrets, CI still builds a *debug* APK, but each build has a different key, so updates won't install over the old app.

## 3. Get the installers
- **Every push to `main`:** Actions → latest run → *Artifacts* (android, ios, desktop-*).
- **Proper release:** `git tag v1.0.0 && git push origin v1.0.0` creates a GitHub Release with every installer attached.

## 4. Install

**Android:** download the APK on your phone, tap it, and allow "Install unknown apps" for your browser/Files app. Later APKs install as updates and keep your data.

**Windows:** run `nk-Suite-Setup-*.exe`. SmartScreen will warn because the app isn't code-signed: *More info → Run anyway*. The portable `.exe` needs no install.

**macOS:** open the `.dmg` (arm64 for M1/M2/M3/M4, x64 for Intel) and drag the app to Applications. The first time, right-click → **Open**. If macOS says the app is damaged, run:
```bash
xattr -cr "/Applications/nk Suite.app"
```

**iPhone:** Apple allows only signed apps. Pick one:
1. **Free, 7-day:** sideload the `.ipa` with **Sideloadly** or **AltStore** from a Windows/Mac PC using your free Apple ID. Re-sign every 7 days. AltStore can auto-refresh over Wi-Fi.
2. **Apple Developer Program (₹8,700 / $99 per year):** proper signing, TestFlight and the App Store. Signing steps can be added to the workflow when you have it.
3. **No install at all:** open the web version in Safari → Share → **Add to Home Screen**. It runs full-screen and offline, but its data is separate from the native app.

## Desktop extras
- `Ctrl/Cmd + 1…6` jumps between Today, Ledger, Prod Diary, Wealth OS, Store Admin and the public store.
- `Alt+←` / `Cmd+[` goes back. External links open in your normal browser.

## Updating the apps
`apps/` holds a copy of the five web apps. After changing a web app, copy its folder into `apps/`, commit, and push or tag. CI rebuilds every platform. Android and iOS build numbers come from the run number, so each APK installs as an update.

## Run locally (optional)
```bash
npm ci
npm run desktop          # desktop app in dev mode
npm run dist             # installers for your current OS → dist/
npm run android:sync     # then: npx cap open android  (needs Android Studio)
```
Node 24+ is required (Capacitor 9).

## Data & backup
Data lives inside each installed app (phone/PC). Use ⚙️ → **Export backup** in each app. On phones this opens the share sheet, so you can save the file to Drive or send it to yourself. Import works the same way on any platform, so you can move data between phone, PC and the web version.

## How it works
- `scripts/assemble.mjs` copies `apps/*` → `www/` with a root redirect to Today.
- **Mobile:** Capacitor serves `www/` from inside the app. Plugins: App (Android back button), Filesystem + Share (backup export).
- **Desktop:** Electron serves `www/` via a private `app://suite` protocol (one origin, so storage is shared). Sandboxed renderer, no Node access, and no remote code is loaded.
- The web apps detect the native shell (`nkSuite` user agent), add a ⌂ Home button, handle the Android back button, and skip the service worker.
