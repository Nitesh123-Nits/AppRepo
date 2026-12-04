# Kirana Khata — billing, stock & udhaar for a kirana shop

An installable, fully offline PWA for a small Indian grocery shop. It is built for one-handed use on an Android phone at the counter. It has no backend and no login. All data stays on the phone in IndexedDB.

**PDF invoices:** every bill can be shared as an A4 PDF through the phone's share sheet (WhatsApp, Gmail, Drive, Telegram…) or saved to the phone. The PDF has shop details, optional GSTIN, item table, discounts, round-off, amount in words and a GST breakup. In **Bills → Select bills**, pick bills (or Today / Yesterday / All) to get them as one PDF. Undone bills are stamped CANCELLED.

**Shop name and customer on bills:** when you start an empty shop, the app asks for the shop name, phone, address and UPI ID, which print on every bill. A reminder stays on the home screen until a name is set. Forgot to add the customer before checkout? Use **Add customer to this bill** on the success screen or on any Cash/UPI bill in **Bills**. This only labels the bill; money, stock and udhaar don't change.

**Packing units (bag, carton, dozen, tin…):** stock is always counted in kg / L / pieces underneath, and each product can add packs in **Products → edit → Packing**:
- **Bag**, e.g. 50 kg. Bags whose weight differs can be weighed: at Stock In, type each bag's real weight (51, 52, 50.5) and the stock gets the exact total. When a bag is sold, the app asks for its actual weight.
- **Carton / box / pack** with pieces per pack, entered as pieces or dozens (e.g. 6 dozen = 72). An optional carton rate (e.g. ₹450) is used when selling a whole carton.
- **Tin / can**, e.g. 15 L or 15 kg.
- **Dozen** is built into every piece item.

At Stock In, pick **Bought in: Bag / Carton / kg**, then enter the count, price per pack or per kg, or the bill total; the cost per kg or per piece is worked out. When selling, the keypad has 📦 pack buttons. Bills, PDFs and statements show lines like "1 Carton (48 pkt) × ₹450/Carton" or "1 Bag 50kg (51 kg)". Stock shows "2 Carton + 4 pkt" or "≈ 4.4 Bag".

**Customer-specific prices:** a customer can have their own price for any product (**Udhaar → customer → ⭐ Special prices**). Adding them to a bill applies their prices automatically: lines are marked ⭐, and search results and tiles show their price. Removing the customer restores normal prices. If you change a price by hand on a customer's bill, the app asks whether to **Remember** it for that customer or use it **Only this bill**. Old bills keep the price they were sold at. Every change is recorded in the product's price history.

**Customer statements:** add a customer to any bill (Cash, UPI or Udhaar) with **+ Customer** on the sale screen. Then **Udhaar → tap a customer** shows totals for This month / Last 3 months / All time: everything they bought, item by item, what they paid and what is pending. **Share statement** sends the A4 statement PDF to any app through the share sheet; **Save PDF** saves it to the phone. The PDF lists every bill with its items, payments received, the running pending balance, a product summary and the UPI ID to pay.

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
npm test           # 56 tests: core logic, IndexedDB integration, PWA checks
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

Everything lives only on this phone. If the phone is lost, reset, or Chrome's site data is cleared, the data is gone unless you have a backup.

- **More → Backup → Backup now** saves `kirana-backup-YYYY-MM-DD.json`. On Android the share sheet opens, so you can send it to yourself on WhatsApp or save it to Google Drive.
- The home screen reminds you if you haven't backed up for 7 days.
- **Restore from backup** replaces all data on the phone with the file. It runs as one step, so a damaged file changes nothing.
- **Export sales / purchases / inventory** gives CSV files that open in Excel or Google Sheets.
- The app asks Chrome for persistent storage so the browser doesn't clear data on its own. Even so, take backups.

## First run

You choose **Try with demo shop** or **Start my shop (empty)**:

- The demo has 30 items, 3 suppliers, 4 udhaar customers and 3 weeks of bills, built through the real billing code.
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
