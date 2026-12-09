// Run: node --test apps/paisa/tests
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../js/core.js");

const tx = (date, amount, type = "expense", category = "food", method = "upi") => ({ id: date + amount, date, amount, type, category, method, created: 0 });

test("toPaise parses rupee input and rejects junk", () => {
  assert.equal(C.toPaise("1,234.5"), 123450);
  assert.equal(C.toPaise("₹ 99"), 9900);
  assert.equal(C.toPaise("0.05"), 5);
  assert.equal(C.toPaise(".5"), 50);
  assert.equal(C.toPaise("10.999"), NaN);
  assert.ok(Number.isNaN(C.toPaise("-5")));
  assert.ok(Number.isNaN(C.toPaise("abc")));
  assert.ok(Number.isNaN(C.toPaise("")));
});

test("money formats in Indian grouping, no float drift", () => {
  assert.equal(C.money(12345678), "₹1,23,456.78");
  assert.equal(C.money(10 + 20), "₹0.3");
  assert.equal(C.money(-50000), "−₹500");
  assert.equal(C.money(50000, "INR", { sign: true }), "+₹500");
  assert.equal(C.plain(123456), "1234.56");
  assert.equal(C.plain(50000), "500");
});

test("periods: week starts Monday by default, Sunday on request", () => {
  // 2026-12-09 is a Wednesday
  assert.deepEqual(C.period("week", "2026-12-09"), { kind: "week", from: "2026-12-07", to: "2026-12-13" });
  assert.deepEqual(C.period("week", "2026-12-09", 0), { kind: "week", from: "2026-12-06", to: "2026-12-12" });
  assert.deepEqual(C.period("week", "2026-12-07"), { kind: "week", from: "2026-12-07", to: "2026-12-13" });
  assert.deepEqual(C.period("week", "2026-12-13"), { kind: "week", from: "2026-12-07", to: "2026-12-13" });
});

test("periods: month, leap February, year", () => {
  assert.deepEqual(C.period("month", "2028-02-10"), { kind: "month", from: "2028-02-01", to: "2028-02-29" });
  assert.deepEqual(C.period("month", "2026-02-10"), { kind: "month", from: "2026-02-01", to: "2026-02-28" });
  assert.deepEqual(C.period("year", "2026-06-01"), { kind: "year", from: "2026-01-01", to: "2026-12-31" });
});

test("shift moves periods across boundaries", () => {
  assert.deepEqual(C.shift(C.period("month", "2026-01-31"), 1), { kind: "month", from: "2026-02-01", to: "2026-02-28" });
  assert.deepEqual(C.shift(C.period("month", "2026-01-15"), -1), { kind: "month", from: "2025-12-01", to: "2025-12-31" });
  assert.deepEqual(C.shift(C.period("week", "2026-12-31"), 1), { kind: "week", from: "2027-01-04", to: "2027-01-10" });
  assert.deepEqual(C.shift(C.period("year", "2026-01-01"), -1).from, "2025-01-01");
  assert.deepEqual(C.shift(C.custom("2026-12-01", "2026-12-10"), -1), { kind: "custom", from: "2026-11-21", to: "2026-11-30" });
  assert.deepEqual(C.custom("2026-12-10", "2026-12-01"), { kind: "custom", from: "2026-12-01", to: "2026-12-10" });
});

test("addMonths clamps to month end and keeps the anchor day", () => {
  assert.equal(C.addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(C.addMonths("2026-02-28", 1, 31), "2026-03-31");
  assert.equal(C.addMonths("2024-02-29", 12), "2025-02-28");
});

test("totals, savings rate and inclusive ranges", () => {
  const list = [tx("2026-12-01", 10000), tx("2026-12-31", 5000), tx("2027-01-01", 99900), tx("2026-12-05", 100000, "income", "salary")];
  const t = C.totals(list, C.period("month", "2026-12-15"));
  assert.equal(t.expense, 15000);
  assert.equal(t.income, 100000);
  assert.equal(t.net, 85000);
  assert.equal(t.savingsRate, 0.85);
  assert.equal(t.count, 3);
  assert.equal(C.totals([], C.period("day")).savingsRate, null);
});

test("breakdown groups by category, largest first, shares sum to 1", () => {
  const p = C.period("month", "2026-12-01");
  const b = C.breakdown([tx("2026-12-01", 300, "expense", "rent"), tx("2026-12-02", 100), tx("2026-12-03", 600, "expense", "rent"), tx("2026-12-03", 500, "income", "salary")], p);
  assert.deepEqual(b.map(x => [x.key, x.amount]), [["rent", 900], ["food", 100]]);
  assert.equal(b.reduce((a, x) => a + x.share, 0), 1);
});

test("series picks day/week/month buckets and places every amount", () => {
  const m = C.series([tx("2026-12-01", 100), tx("2026-12-31", 200)], C.period("month", "2026-12-01"));
  assert.equal(m.unit, "day");
  assert.equal(m.buckets.length, 31);
  assert.equal(m.buckets[30].expense, 200);

  const y = C.series([tx("2026-03-15", 700), tx("2026-03-01", 300, "income")], C.period("year", "2026-01-01"));
  assert.equal(y.unit, "month");
  assert.equal(y.buckets.length, 12);
  assert.deepEqual([y.buckets[2].expense, y.buckets[2].income], [700, 300]);

  const q = C.series([tx("2026-01-01", 50), tx("2026-03-31", 70)], C.custom("2026-01-01", "2026-03-31"));
  assert.equal(q.unit, "week");
  assert.equal(q.buckets.reduce((a, b) => a + b.expense, 0), 120);
});

test("insights: average over elapsed days, projection, change vs previous", () => {
  const p = C.period("month", "2026-12-09"), prev = C.shift(p, -1);
  const list = [tx("2026-12-01", 9000), tx("2026-12-09", 9000), tx("2026-11-05", 9000), tx("2026-11-20", 50000)];
  const i = C.insights(list, p, prev, "2026-12-09");
  assert.equal(i.elapsed, 9);
  assert.equal(i.avgPerDay, 2000);
  assert.equal(i.projected, 62000);
  assert.equal(C.insights([tx("2026-12-01", 1000)], p, prev, "2026-12-03").avgPerDay, 300); // ₹3.33 → ₹3
  assert.equal(i.partial, true);
  assert.equal(i.change, 1); // vs 1–9 Nov only (₹90), not the whole of November
  assert.equal(i.prev.expense, 59000);
  assert.equal(i.noSpendDays, 7);
  assert.equal(i.biggest.amount, 9000);
  // A finished period has no projection
  assert.equal(C.insights(list, prev, C.shift(prev, -1), "2026-12-09").projected, null);
});

test("recurring: monthly on the 31st, catch-up after a gap, until date", () => {
  const r = { every: "month", day: 31, next: "2026-01-31" };
  assert.deepEqual(C.dueOccurrences(r, "2026-04-15"), { dates: ["2026-01-31", "2026-02-28", "2026-03-31"], next: "2026-04-30" });
  assert.deepEqual(C.dueOccurrences({ every: "week", next: "2026-12-01", until: "2026-12-10" }, "2026-12-31").dates, ["2026-12-01", "2026-12-08"]);
  assert.deepEqual(C.dueOccurrences({ every: "day", next: "2026-12-10" }, "2026-12-09").dates, []);
});

test("CSV escapes quotes, commas and spreadsheet formulas", () => {
  const csv = C.toCSV([{ ...tx("2026-12-01", 12345), note: 'tea, "chai"' }, { ...tx("2026-12-02", 100), note: "=HYPERLINK(1)" }], () => "Food", () => "UPI");
  const lines = csv.split("\r\n");
  assert.equal(lines[1], '2026-12-01,expense,Food,123.45,UPI,"tea, ""chai"""');
  assert.equal(lines[2], `2026-12-02,expense,Food,1,UPI,"'=HYPERLINK(1)"`);
});
