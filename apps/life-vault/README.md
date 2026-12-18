# Life Vault

Private life-admin vault: insurance, vehicle papers, ID, warranties, subscriptions and bills in one place, with a warning before anything lapses.

- **Dashboard:** vault health score, needs-attention list, next 90 days, money due in 30 days.
- **Vault / Timeline / Insights:** search and filters, 12-month calendar view (recurring items repeat), cash-out forecast, yearly cost by category, subscription audit.
- **Starter packs:** vehicle, health, ID, home, subscriptions, money, then a guided "set the dates" flow.
- **Per item:** reminders (3 months to on-the-day), mark renewed (rolls the date, logs history, undo), "keep ready" document checklist, up to 8 document photos, warranty end from purchase date.
- **Export:** calendar (.ics with alarms), CSV, JSON backup with photos (never includes the PIN). 4-digit PIN lock, dark/light/system theme.
- **Privacy:** everything stays on the device (IndexedDB). No account, no network calls.

## Files
```
js/core.js    pure logic: dates, status, renewal, forecast, timeline, .ics, CSV, packs, backup sanitising (tested)
js/store.js   IndexedDB storage, photos, PIN hash, backup/restore
js/charts.js  ring, bar and donut SVG
js/app.js     UI and router (#/ #/vault #/timeline #/insights #/item/<id> #/settings #/archive)
tests/        node --test apps/life-vault/tests/*.test.js
```

## Launch edition
`Plus` in `js/app.js` holds the future free-tier limits (items, photos). `Plus.launch = true` keeps every feature free; flip it to enforce limits when a paid tier is added.

## Not yet
Background push reminders need a native local-notifications plugin (the web view cannot fire them when the app is closed). Until then reminders are in-app plus the calendar export, which uses the phone's own calendar alarms.
