// Run: node --test apps/life-vault/tests
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../js/core.js");

const T = "2026-12-18";
const it = (o = {}) => ({ id: "i" + Math.random().toString(36).slice(2), name: "X", cat: "insurance", date: "", months: 0, cost: 0, remind: [30, 7, 1], docs: [], history: [], ...o });

test("addMonths clamps month ends and honours the anchor day", () => {
  assert.equal(C.addMonths("2027-01-31", 1), "2027-02-28");
  assert.equal(C.addMonths("2028-01-31", 1), "2028-02-29");
  assert.equal(C.addMonths("2027-02-28", 1, 31), "2027-03-31");
  assert.equal(C.addMonths("2026-12-18", 12), "2027-12-18");
  assert.equal(C.addMonths("2026-01-15", -2), "2025-11-15");
  assert.equal(C.addMonths("2026-12-18", 120), "2036-12-18");
});

test("valid rejects impossible dates", () => {
  assert.ok(C.valid("2028-02-29")); assert.ok(!C.valid("2027-02-29")); assert.ok(!C.valid("2027-13-01")); assert.ok(!C.valid("")); assert.ok(!C.valid(null));
});

test("money parsing and formatting in Indian grouping", () => {
  assert.equal(C.toPaise("₹1,250.50"), 125050); assert.equal(C.toPaise("abc"), 0); assert.equal(C.toPaise("12.345"), 0); assert.equal(C.toPaise(""), 0);
  assert.equal(C.money(12345678), "₹1,23,456.78"); assert.equal(C.money(500000), "₹5,000");
  assert.equal(C.compact(25000000), "₹2.5L"); assert.equal(C.compact(1500000000), "₹1.5Cr"); assert.equal(C.compact(120000), "₹1,200"); assert.equal(C.compact(1500000), "₹15K");
  assert.equal(C.fromPaise(125050), "1250.5".replace(".5", ".50")); assert.equal(C.fromPaise(100000), "1000");
});

test("status buckets", () => {
  const s = d => C.status(it({ date: d }), T).key;
  assert.equal(s("2026-12-17"), "overdue"); assert.equal(s("2026-12-18"), "urgent"); assert.equal(s("2026-12-25"), "urgent");
  assert.equal(s("2026-12-26"), "soon"); assert.equal(s("2027-01-17"), "soon"); assert.equal(s("2027-01-18"), "upcoming");
  assert.equal(s("2027-03-18"), "upcoming"); assert.equal(s("2027-03-19"), "ok"); assert.equal(s(""), "none");
});

test("relative wording", () => {
  assert.equal(C.rel(0), "Today"); assert.equal(C.rel(1), "Tomorrow"); assert.equal(C.rel(-1), "Yesterday"); assert.equal(C.rel(12), "in 12 days");
  assert.equal(C.rel(-5), "5 days overdue"); assert.equal(C.rel(90), "in 3 months"); assert.equal(C.rel(800), "in 2.2 years"); assert.equal(C.rel(null), "No date");
});

test("needsAttention follows each item's own reminder window", () => {
  assert.ok(C.needsAttention(it({ date: "2027-01-10", remind: [30] }), T));            // 23 days, window 30
  assert.ok(!C.needsAttention(it({ date: "2027-01-10", remind: [7] }), T));            // window 7
  assert.ok(C.needsAttention(it({ date: "2026-12-01" }), T));                          // overdue
  assert.ok(!C.needsAttention(it({ date: "" }), T));
  assert.ok(!C.needsAttention(it({ date: "2026-12-20", archived: true }), T));
});

test("renew rolls one cycle and keeps the anchor day", () => {
  const a = it({ date: "2027-01-31", months: 1, cost: 10000, anchor: 31 });
  const r = C.renew(a, "2027-01-30");
  assert.equal(r.date, "2027-02-28"); assert.equal(r.anchor, 28);
  assert.equal(C.nextDue(a, "2027-01-30"), "2027-02-28");
  assert.equal(r.history.length, 1); assert.equal(r.history[0].from, "2027-01-31"); assert.equal(r.history[0].to, "2027-02-28");
});

test("renew of a long-overdue item lands in the future, not in the past", () => {
  const a = it({ date: "2025-03-10", months: 12, cost: 500000 });
  assert.equal(C.nextDue(a, T), "2027-03-10");
  assert.equal(C.renew(a, T).date, "2027-03-10");
});

test("one-off items need an explicit date to renew", () => {
  const a = it({ date: "2026-12-20", months: 0 });
  assert.equal(C.nextDue(a, T), ""); assert.equal(C.renew(a, T), a); assert.equal(C.renew(a, T, { date: "2036-12-20" }).date, "2036-12-20");
  assert.equal(C.renew(a, T, { date: "nope" }), a);
});

test("annual cost and totals", () => {
  const items = [it({ months: 1, cost: 19900, cat: "subscription" }), it({ months: 12, cost: 1200000 }), it({ months: 0, cost: 99900 }), it({ months: 3, cost: 300000, archived: true })];
  assert.equal(C.annualCost(items[0]), 238800); assert.equal(C.annualCost(items[2]), 0);
  const t = C.totals(items);
  assert.equal(t.year, 238800 + 1200000); assert.equal(t.subsYear, 238800); assert.equal(t.oneOff, 99900); assert.equal(t.month, Math.round((238800 + 1200000) / 12));
});

test("byCategory sorts by yearly cost", () => {
  const r = C.byCategory([it({ cat: "home", months: 12, cost: 100 }), it({ cat: "money", months: 1, cost: 100 })]);
  assert.deepEqual(r.map(x => x.id), ["money", "home"]);
});

test("forecast: recurring items repeat, overdue lands in the current month, one-offs happen once", () => {
  const items = [it({ name: "Monthly", date: "2026-12-25", months: 1, cost: 1000 }), it({ name: "Late", date: "2026-11-01", months: 0, cost: 5000 }), it({ name: "Yearly", date: "2027-03-05", months: 12, cost: 70000 }), it({ name: "NoCost", date: "2026-12-30", months: 1 })];
  const f = C.forecast(items, T, 12);
  assert.equal(f.length, 12); assert.equal(f[0].key, "2026-12"); assert.equal(f[11].key, "2027-11");
  assert.equal(f[0].total, 6000);                       // monthly + overdue one-off
  assert.equal(f[1].total, 1000); assert.equal(f[3].total, 1000 + 70000);
  assert.equal(f[11].total, 1000);
  assert.equal(f.reduce((s, m) => s + m.total, 0), 12 * 1000 + 5000 + 70000);
});

test("forecast ignores items beyond the window and archived ones", () => {
  const f = C.forecast([it({ date: "2029-01-01", months: 0, cost: 100 }), it({ date: "2026-12-20", cost: 100, archived: true })], T, 6);
  assert.equal(f.reduce((s, m) => s + m.total, 0), 0);
});

test("score punishes overdue more than undated", () => {
  assert.equal(C.score([], T), 100);
  assert.equal(C.score([it({ date: "2027-06-01" }), it({ date: "2027-07-01" })], T), 100);
  assert.equal(C.score([it({ date: "2026-12-01" }), it({ date: "2027-07-01" })], T), 50);
  assert.equal(C.score([it({ date: "" }), it({ date: "2027-07-01" })], T), 75);
  assert.equal(C.score([it({ date: "2026-12-01" })], T), 0);
});

test("warranty end date", () => {
  assert.equal(C.warrantyEnd("2026-01-15", 24), "2028-01-15"); assert.equal(C.warrantyEnd("2026-08-31", 6), "2027-02-28"); assert.equal(C.warrantyEnd("", 12), "");
});

test("filter by text, category and state; sorted by date with undated last", () => {
  const items = [it({ name: "Zeta", date: "2027-05-01" }), it({ name: "Alpha", cat: "home", provider: "HDFC ERGO", date: "2026-12-20" }), it({ name: "Nodate" })];
  assert.deepEqual(C.filter(items, { today: T }).map(i => i.name), ["Alpha", "Zeta", "Nodate"]);
  assert.deepEqual(C.filter(items, { today: T, q: "hdfc" }).map(i => i.name), ["Alpha"]);
  assert.deepEqual(C.filter(items, { today: T, cat: "home" }).map(i => i.name), ["Alpha"]);
  assert.deepEqual(C.filter(items, { today: T, state: "none" }).map(i => i.name), ["Nodate"]);
  assert.deepEqual(C.filter(items, { today: T, state: "attention" }).map(i => i.name), ["Alpha"]);
});

test("ICS: valid structure, escaping, recurrence and alarms", () => {
  const items = [it({ id: "a1", name: "Health; policy, plan", date: "2027-02-10", months: 12, cost: 1500000, remind: [7, 0], notes: "line1\nline2", provider: "Star" }), it({ id: "a2", name: "No date" })];
  const raw = C.toICS(items, new Date(Date.UTC(2026, 11, 18, 10, 0, 0))), s = raw.replace(/\r\n /g, "");
  assert.ok(s.startsWith("BEGIN:VCALENDAR\r\n")); assert.ok(s.endsWith("END:VCALENDAR\r\n"));
  assert.equal((s.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.ok(s.includes("DTSTART;VALUE=DATE:20270210")); assert.ok(s.includes("DTEND;VALUE=DATE:20270211"));
  assert.ok(s.includes("RRULE:FREQ=YEARLY;INTERVAL=1")); assert.ok(s.includes("TRIGGER:-P6DT15H")); assert.ok(s.includes("TRIGGER:PT9H"));
  assert.ok(s.includes("Health\\; policy\\, plan")); assert.ok(s.includes("line1\\nline2")); assert.ok(s.includes("DTSTAMP:20261218T100000Z"));
  assert.ok(raw.split("\r\n").every(l => Buffer.byteLength(l) <= 75));
  const long = C.toICS([it({ date: "2027-02-10", notes: "₹".repeat(90) + " 😀".repeat(30) })]).split("\r\n");
  assert.ok(long.every(l => Buffer.byteLength(l) <= 75)); assert.ok(!long.join("").includes("\ufffd"));
});

test("ICS uses monthly recurrence for non-yearly cycles", () => {
  assert.ok(C.toICS([it({ date: "2027-02-10", months: 3 })]).includes("RRULE:FREQ=MONTHLY;INTERVAL=3"));
  assert.ok(!C.toICS([it({ date: "2027-02-10", months: 0 })]).includes("RRULE"));
});

test("CSV quotes cells and skips archived", () => {
  const s = C.toCSV([it({ name: 'A "quoted", name', date: "2027-01-01", months: 12, cost: 120000 }), it({ name: "gone", archived: true })], T);
  const rows = s.split("\r\n"); assert.equal(rows.length, 2); assert.ok(rows[1].startsWith('"A ""quoted"", name",Insurance'));
});

test("packs produce well-formed items and every category exists", () => {
  for (const p of C.PACKS) for (const t of p.items) {
    const x = C.fromTemplate(t, "id");
    assert.ok(C.CATS.some(c => c.id === x.cat), `${p.id}/${x.name}: unknown category`);
    assert.ok(x.months >= 0 && Array.isArray(x.remind) && x.remind.length, `${x.name}: bad cycle/remind`);
    assert.ok(x.remind.every(n => C.REMIND.includes(n) || n === 180), `${x.name}: odd reminder ${x.remind}`);
  }
});

test("sanitize repairs or rejects junk from a backup", () => {
  assert.equal(C.sanitize(null), null); assert.equal(C.sanitize({ name: "no id" }), null);
  const s = C.sanitize({ id: "z", name: "N", cat: "bogus", date: "2027-02-30", cost: "abc", months: -4, remind: [7, 7, 30, "x"], docs: [{ t: "ok", done: 1 }, { t: "" }, null] });
  assert.equal(s.cat, "other"); assert.equal(s.date, ""); assert.equal(s.cost, 0); assert.equal(s.months, 0);
  assert.deepEqual(s.remind, [30, 7]); assert.deepEqual(s.docs, [{ t: "ok", done: true }]);
});

test("timeline groups overdue, months, later and undated; recurring items repeat as projected", () => {
  const items = [it({ name: "Late", date: "2026-12-01", months: 0 }), it({ name: "Sub", date: "2026-12-25", months: 1, cost: 500 }), it({ name: "Far", date: "2030-01-01" }), it({ name: "Nodate" }), it({ name: "Old yearly", date: "2026-06-10", months: 12, cost: 900 })];
  const t = C.timeline(items, T, 12);
  assert.deepEqual(t.overdue.map(x => x.item.name), ["Old yearly", "Late"]);
  assert.equal(t.months.length, 12);
  assert.deepEqual(t.months[0].list.map(x => x.item.name), ["Sub"]); assert.equal(t.months[0].list[0].projected, false);
  assert.equal(t.months[1].list[0].projected, true); assert.equal(t.months[1].total, 500);
  assert.ok(t.months[6].list.some(x => x.item.name === "Old yearly" && x.date === "2027-06-10"));
  assert.deepEqual(t.later.map(x => x.item.name), ["Far"]); assert.deepEqual(t.none.map(x => x.name), ["Nodate"]);
});

test("sanitize keeps warranty fields", () => {
  const s = C.sanitize({ id: "w", name: "TV", cat: "warranty", buy: "2026-01-02", wm: 24, date: "2028-01-02" });
  assert.equal(s.buy, "2026-01-02"); assert.equal(s.wm, 24);
});

test("sanitize strips unsafe characters from ids", () => {
  assert.equal(C.sanitize({ id: 'a"><img src=x>' }).id, "aimgsrcx"); assert.equal(C.sanitize({ id: '"<>' }), null);
});
