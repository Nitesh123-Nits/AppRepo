# Kirana Khata — billing, stock & udhaar for a kirana shop

An installable, fully offline PWA for a small Indian grocery shop. It is built for one-handed use on an Android phone at the counter. It has no backend and no login. All data stays on the phone in IndexedDB.

**PDF invoices:** every bill can be shared as an A4 PDF through the phone's share sheet (WhatsApp, Gmail, Drive, Telegram…) or saved to the phone. The PDF has shop details, optional GSTIN, item table, discounts, round-off, amount in words and a GST breakup. In **Bills → Select bills**, pick bills (or Today / Yesterday / All) to get them as one PDF. Undone bills are stamped CANCELLED.

**Shop name and customer on bills:** when you start an empty shop, the app asks for the shop name, phone and address, which print on every bill. A reminder stays on the home screen until a name is set. Forgot to add the customer before checkout? Use **Add customer to this bill** on the success screen or on any Cash/UPI bill in **Bills**. This only labels the bill; money, stock and udhaar don't change.

**Packing units (bag, carton, dozen, tin…):** stock is always counted in kg / L / pieces underneath, and each product can add packs in **Products → edit → Packing**:
- **Bag**, e.g. 50 kg. Bags whose weight differs can be weighed: at Stock In, type each bag's real weight (51, 52, 50.5) and the stock gets the exact total. When a bag is sold, the app asks for its actual weight.
- **Carton / box / pack** with pieces per pack, entered as pieces or dozens (e.g. 6 dozen = 72). An optional carton rate (e.g. ₹450) is used when selling a whole carton.
- **Tin / can**, e.g. 15 L or 15 kg.
- **Dozen** is built into every piece item.

At Stock In, pick **Bought in: Bag / Carton / kg**, then enter the count, price per pack or per kg, or the bill total; the cost per kg or per piece is worked out. When selling, the keypad has 📦 pack buttons. Bills, PDFs and statements show lines like "1 Carton (48 pkt) × ₹450/Carton" or "1 Bag 50kg (51 kg)". Stock shows "2 Carton + 4 pkt" or "≈ 4.4 Bag".

**Sizes (oil 500 ml / 1 L / 5 L, ghee 200 g / 500 g / 1 kg, honey, milk…):** in **Products → +**, tap **📏 This item comes in different sizes**. Then:
- Write the item name once, e.g. "Fortune Sunflower Oil".
- Tap the sizes you stock (50 g … 5 kg, 100 ml … 15 L, packs of pieces) or type any size ("750 ml").
- Fill each size's sale price, MRP, buy price, opening stock and barcode.

Each size becomes its own product, so it has its own price, MRP, barcode, stock and FIFO cost, and the size is added to the name ("Fortune Sunflower Oil 1 L"). Searching "oil" or "ghee" at the counter shows one row per item. Tapping it opens a **size picker** with big buttons showing price, MRP, stock and ₹ per kg/L, so you can compare value across sizes. Each tap adds one more of that size (e.g. 2 × 1 L and 1 × 500 ml), then tap **Done**. Scanning a size's barcode adds that size directly. The Products list groups sizes under the item, and **+ Add more sizes** adds new ones later. An existing product can join an item from **edit → 📏 Size / variant**: give it the same item name and its size.

**Part payment / split:** tap **➗ Part payment / split** under the pay buttons. Enter what the customer pays now in cash and/or UPI; the rest goes to their udhaar. Bills, PDFs and statements show "Cash ₹200 + Udhaar ₹540". Reports count each part under its own mode. Undo reverses only the udhaar part.

**Hold bills:** **⏸ Hold** puts the current bill aside so you can serve the next customer. A bar shows held bills; tap it to resume one (up to 8).

**MRP savings:** when you sell below MRP, the bill (WhatsApp, image, PDF, print) shows "🎉 You saved ₹X (vs MRP)", and the checkout bar shows the saving.

**Udhaar limit:** **Udhaar → customer → 🚦 Set udhaar limit**. Before a bill would take the customer over the limit, you get a warning: give it anyway, or cancel.

**Expenses (kharcha):** **More → Expenses** records rent, electricity, salary/helper, tea-snacks, transport, bags, repairs, phone and other costs, each paid by cash or UPI. **Reports** subtract them from gross profit to show **net profit**, and show cash in hand after cash expenses.

**Order list:** **More → Order list** lists items that are out, at the low-stock level, or will run out within 3 days at the last 30 days' pace. Suggested quantities cover about 2 weeks of sales (at least twice the low-stock level), and items are grouped by the supplier you last bought from. Edit the quantities and untick what you don't need, then send the list on WhatsApp to that supplier's number, or copy it.

**Customer-specific prices:** a customer can have their own price for any product (**Udhaar → customer → ⭐ Special prices**). Adding them to a bill applies their prices automatically: lines are marked ⭐, and search results and tiles show their price. Removing the customer restores normal prices. If you change a price by hand on a customer's bill, the app asks whether to **Remember** it for that customer or use it **Only this bill**. Old bills keep the price they were sold at. Every change is recorded in the product's price history.

**PIN lock and protected actions:** set a 4-digit PIN in **More → Settings → PIN lock**. Then:
- **App lock:** the app asks for the PIN every time it opens, and again after you leave it for a set time (at once, 1, 5 or 15 min). **More → Lock now** locks it straight away. On Android, the back button on the lock screen sends the app to the background.
- **Critical actions ask for the PIN every time**, even right after unlocking: erase all data, clear demo, load demo over real data, restore a backup, undo a bill, adjust stock, apply a stock count, deactivate a product, remove a payment method or a customer's special price, disconnect Google Drive. Turning these protections off also needs the PIN.
- **Reports, Settings and profit** have their own PIN check. Unlocking the app doesn't open them, so you can hand the phone to a helper for billing.
- **Wrong PINs slow down:** after 5 misses the pad waits 30 s, and the wait doubles up to 15 min.
- **The PIN stays on this phone** as a salted hash. It isn't in backups, and restoring a backup never changes it.
- **Forgot PIN?** For safety it can't be shown or reset. The lock screen offers to erase this phone's shop data (type ERASE). Your backup files aren't touched, so restore one from **More → Backup**.

**Payment details (UPI & QR), optional:** add as many UPI IDs and QR codes as you like in **More → Settings → Payment details**. Give each a name (PhonePe, Shop GPay…), a UPI ID, and/or a QR picture: upload a screenshot from your UPI app or a photo of the shop QR stand. **Nothing is shared by default.** Every place you share from (after-sale screen, Bills, multi-bill PDF, customer statement) has a **💳 Payment details: None · Change** row. Pick a method and tick **Show UPI ID** and/or **Show QR code**. The UPI ID then goes on the WhatsApp text, bill image, PDF invoice, statement and udhaar reminder; the QR goes on the bill image and the PDFs. The choice is remembered until you change it. The statement sheet also has **Share QR code** to send just the QR. A UPI ID saved in an older version is moved into this list automatically and is not shared until you choose it.

**Customer statements:** add a customer to any bill (Cash, UPI or Udhaar) with **+ Customer** on the sale screen. Then **Udhaar → tap a customer** shows totals for This month / Last 3 months / All time: everything they bought, item by item, what they paid and what is pending. **Share statement** sends the A4 statement PDF to any app through the share sheet; **Save PDF** saves it to the phone. The PDF lists every bill with its items, payments received, the running pending balance, a product summary and, if you choose, your UPI ID and QR code.

**Screens:** Quick Sale (home) · Stock In · Inventory + Stock Count · Udhaar · Products · Returns · Suppliers · Bills · Reports · Backup · Settings. Labels switch between English and Hindi, and there are light and dark themes.

---

## Setup

You don't need a build step: the app is plain ES modules plus a vendored copy of Dexie.js.

```bash
# Run locally (any static server works)
python3 -m http.server 8080
# then open http://localhost:8080
```

Tests use Node 20 or later:

```bash
npm install        # dev-only: dexie + fake-indexeddb for tests
npm test           # 111 tests: core logic, IndexedDB integration, PWA checks
```

The service worker and camera only work on `https://` or `localhost`.

## Where it lives (AppRepo)

This app is `apps/kirana-khata/` in [AppRepo](https://github.com/Nitesh123-Nits/AppRepo). Every push to `main` that touches it:

- **Web / PWA:** `pages.yml` publishes it to **https://nitesh123-nits.github.io/AppRepo/kirana-khata/**. Open it in Chrome on the phone, then **⋮ → Install app**.
- **Android APK:** `build.yml` builds `Kirana-Khata-Android-<version>.apk` into **Releases → Latest**. The entry is in `native/apps.json`, with `"platforms": ["android"]` and `"camera": true` for barcode scanning.
- **Tests:** `kirana-tests.yml` runs `npm test`.

**When you change any file, bump `VERSION` in `sw.js`.** That is how installed web versions pick up new files. The APK bundles its files and doesn't use the service worker. If you add a new JS or CSS file, add it to `ASSETS` in `sw.js` too; `npm test` fails if you forget.

Inside the Android app, backups, CSV exports and bill images open the share sheet. The phone's Back button closes a sheet first, then goes back a screen. Thermal printing works from the web version (Chrome's print dialog), not from inside the APK.

## Backup (important)

Data lives on the phone, so the app keeps backups for you. Everything is under **More → Backup**:

- **Backup now** saves one file named by date and time, e.g. `KiranaKhata_Backup_2026-12-04_22-15-08.json`.
  - **Android app:** saved in the app's own folder, **`Documents/KiranaKhata/Backups/`**, which the app creates itself. Files there survive uninstalling the app.
  - **Web version:** saved to Downloads.
  - Both: also uploaded to **Google Drive** when connected.
- **Automatic backup** (Daily / Weekly / Off, default Daily) runs by itself when the app is opened or brought back and a backup is due. Older automatic backups beyond the chosen number (7 / 30 / 90) are cleaned up. Manual backups are never deleted.
- **Backup history** lists every backup: date and time, file name, size, contents (products / bills / customers), and where it was saved (📱 phone folder, ☁️ Drive, ⬇️ downloaded). Tap one to **restore** it or share or save the file.
- **Restore from a file**: on a new phone or after reinstalling, pick a backup from `Documents/KiranaKhata/Backups`, Downloads or Google Drive. Android only lets a reinstalled app open older files through this picker.
- Restoring replaces shop data but keeps this phone's backup history and Drive connection.
- **Export sales / purchases / inventory** gives CSV files that open in Excel or Google Sheets.

### Google Drive setup (one time, developer)

Drive backup uses only the `drive.file` permission: the app can see just the "Kirana Khata Backups" folder and files it creates. It stays hidden until a client ID is set.

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and enable the **Google Drive API**.
2. Set up the **OAuth consent screen** (External, app name "Kirana Khata", support email, scope `.../auth/drive.file`). While it is in Testing, add the Google accounts that may use it as test users, then publish it for everyone.
3. Go to **Credentials → Create credentials → OAuth client ID → Web application**, and add the authorized JavaScript origin `https://nitesh123-nits.github.io`.
4. Put the client ID in `js/config.js` (`GOOGLE_CLIENT_ID`), bump `VERSION` in `sw.js`, and push.

In the Android app, the Drive card saves the latest backup to Drive through the share sheet. Automatic Drive upload inside the APK needs native Google sign-in, which needs a fixed signing key (see the AppRepo README `ANDROID_*` secrets) plus an Android OAuth client with that key's SHA-1.

## Barcode scanning

- **Android app:** Google ML Kit's native scanner (`@capacitor-mlkit/barcode-scanning`). It is fast, works in poor light and needs no camera permission (Google Play services shows the camera). The scanner module downloads once on first use.
- **Web version:** the browser's camera view.
- Both: USB / Bluetooth scanners that type into the search box work too.

## First run

You choose **Try with demo shop** or **Start my shop (empty)**:

- The demo has 37 items (including oil, ghee, honey and milk in several sizes), 3 suppliers, 4 udhaar customers and 3 weeks of bills, built through the real billing code.
- **Clear demo** (a banner on the home screen) erases it in one tap. Shop name, language and theme stay.

---

## Architecture

```
js/core/   Pure functions: no DOM, no storage. All business rules live here.
  money.js      paise helpers, round-to-rupee, proportional split
  units.js      base units (g/ml/pcs), kg↔g, "₹50 worth" → grams
  dates.js      Asia/Kolkata day boundaries, report ranges
  fifo.js       FIFO allocation, deficit settlement (negative-stock reconciliation)
  stock.js      ledger → stock, ledger/batch invariant, valuation, expiry
  billing.js    bill totals, line + bill discounts, round-off, profit, GST breakup
  statement.js  customer statement: bills with items, paid vs udhaar, running pending
  packs.js      packing units: bags (variable weight), cartons, dozen, tins
  variants.js   sizes of one item (500 ml / 1 L / 5 L): parse, group, ₹/kg-L, validate
  reorder.js    order list: what to buy, how much, WhatsApp text
  expenses.js   shop expense categories and totals
  pricing.js    customer special price vs normal price, cart re-pricing
  pdf.js        minimal PDF writer (one JPEG page image per page, no library)
  ledgers.js    udhaar and supplier balances, WhatsApp text/link
  reports.js    summaries, top/slow products, wastage, daily series
  search.js     fuzzy search (English, Hindi script, Hinglish keywords, typos)
  csv.js        CSV parse/serialise, product import
  validation.js input rules, suggested sale price
js/data/   Dexie schema (db.js) and thin repositories (repos.js)
js/app/    Use cases: each runs in one IndexedDB transaction
           sales, purchases, inventory, catalog, credit (udhaar + returns), reports, backup, seed
js/ui/     Screens and widgets (vanilla DOM, no framework)
```

```mermaid
flowchart LR
  UI[UI screens] --> UC[Use cases<br/>js/app]
  UC --> CORE[Pure rules<br/>js/core]
  UC --> REPO[Repositories<br/>js/data]
  REPO --> IDB[(IndexedDB<br/>Dexie)]
```

### Data rules

- **Money** is stored as integer paise. **Quantity** is an integer in the base unit (grams, ml, pieces). Prices are paise per *sell unit*, for example ₹48/kg = `4800`, with a factor of 1000.
- **The StockMovement ledger is append-only** and is the source of truth for stock: `stock = Σ movement.qty`. Corrections are new entries. An undone sale gets `RETURN` entries, and the sale is marked `VOIDED`, not deleted.
- **Batches** are the FIFO cost layers. Every sale records which batches it consumed and at what cost, so profit per bill is exact.
- **Negative stock is allowed for sales.** The shortfall becomes a *deficit* with a provisional cost (the latest buy price). The next stock that arrives settles the deficit first and posts a cost adjustment against that sale. The invariant `ledger stock == Σ batch.remaining − Σ open deficits` is checked in tests after every scenario.
- **Prices on bills are frozen** at the time of sale. Price changes are kept in `priceHistory`.
- Bill discount and round-off are spread over the bill's lines with the largest-remainder method. This makes product-level profit add up exactly to bill profit.
- Products are never deleted: **Deactivate** hides an item from sale and keeps its history.
- Udhaar and supplier balances are always worked out from their ledger entries, never stored as one editable number.

### Known limits / next steps

- Barcode scanning uses Chrome's built-in `BarcodeDetector`, which works on Android Chrome. Elsewhere you can type the code, and USB/Bluetooth scanners that act as a keyboard work in the search box.
- 58mm printing goes through the system print dialog. With a Bluetooth thermal printer, use a print-service app such as RawBT.
- Stock is worked out from the full ledger each time. That's fast for years of normal kirana volume. If it ever slows down, add a daily snapshot table.
