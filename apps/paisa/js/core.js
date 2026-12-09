// Paisa core: pure money, date-range and aggregation logic. No DOM, so it runs in Node tests too.
// Amounts are stored as integer paise (₹1 = 100) to avoid floating-point drift; dates as local "YYYY-MM-DD".
const Core = (() => {
  const pad = n => String(n).padStart(2, "0");
  const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return dkey(d); };
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5); // b - a, DST-safe via rounding
  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();               // m is 0-based

  // Adds months but clamps the day: Jan 31 + 1 month → Feb 28/29 (used by recurring entries)
  function addMonths(k, n, anchorDay) {
    const d = parse(k), day = anchorDay || d.getDate();
    const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
    t.setDate(Math.min(day, daysInMonth(t.getFullYear(), t.getMonth())));
    return dkey(t);
  }

  // ---------- Money ----------
  // "1,234.5" / "1234.50" / "₹ 99" → paise. Returns NaN for anything that isn't a positive amount.
  function toPaise(input) {
    const s = String(input ?? "").replace(/[₹,\s]/g, "");
    if (!/^\d+(\.\d{0,2})?$/.test(s) && !/^\.\d{1,2}$/.test(s)) return NaN;
    const [i, f = ""] = s.split(".");
    return Number(i || 0) * 100 + Number((f + "00").slice(0, 2));
  }
  const fmtCache = {};
  function money(paise, currency = "INR", { sign = false, compact = false } = {}) {
    const key = currency + compact;
    const f = fmtCache[key] ||= new Intl.NumberFormat("en-IN", { style: "currency", currency,
      maximumFractionDigits: compact ? 1 : 2, minimumFractionDigits: 0, notation: compact ? "compact" : "standard" });
    const v = paise / 100, out = f.format(Math.abs(v));
    if (v < 0) return "−" + out;
    return sign && v > 0 ? "+" + out : out;
  }
  // Input-friendly value: 123456 → "1234.56", 50000 → "500"
  const plain = paise => (paise % 100 ? (paise / 100).toFixed(2) : String(paise / 100));

  // ---------- Periods ----------
  // A period is { kind, from, to } with inclusive local-date bounds.
  function startOfWeek(k, weekStart = 1) { const d = parse(k); const diff = (d.getDay() - weekStart + 7) % 7; return addDays(k, -diff); }
  function period(kind, anchor = dkey(), weekStart = 1) {
    const d = parse(anchor), y = d.getFullYear(), m = d.getMonth();
    switch (kind) {
      case "day": return { kind, from: anchor, to: anchor };
      case "week": { const from = startOfWeek(anchor, weekStart); return { kind, from, to: addDays(from, 6) }; }
      case "month": return { kind, from: dkey(new Date(y, m, 1)), to: dkey(new Date(y, m + 1, 0)) };
      case "year": return { kind, from: `${y}-01-01`, to: `${y}-12-31` };
      default: throw new Error("Unknown period " + kind);
    }
  }
  // Step a period forward/back by n units. Custom ranges shift by their own length.
  function shift(p, n, weekStart = 1) {
    if (p.kind === "custom") { const len = daysBetween(p.from, p.to) + 1; return { kind: "custom", from: addDays(p.from, n * len), to: addDays(p.to, n * len) }; }
    if (p.kind === "day") return period("day", addDays(p.from, n));
    if (p.kind === "week") return period("week", addDays(p.from, 7 * n), weekStart);
    if (p.kind === "month") return period("month", addMonths(p.from, n, 1));
    return period("year", `${parse(p.from).getFullYear() + n}-01-01`);
  }
  const custom = (from, to) => (from <= to ? { kind: "custom", from, to } : { kind: "custom", from: to, to: from });
  const inRange = (k, p) => k >= p.from && k <= p.to; // ISO date strings compare lexically

  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function shortDate(k, withYear = false) { const d = parse(k); return `${d.getDate()} ${MON[d.getMonth()]}${withYear ? " " + d.getFullYear() : ""}`; }
  function label(p, today = dkey()) {
    const y = k => parse(k).getFullYear();
    if (p.kind === "day") return p.from === today ? "Today" : p.from === addDays(today, -1) ? "Yesterday" : `${DOW[parse(p.from).getDay()]}, ${shortDate(p.from, y(p.from) !== y(today))}`;
    if (p.kind === "month") { const d = parse(p.from); return `${MON[d.getMonth()]} ${d.getFullYear()}`; }
    if (p.kind === "year") return String(y(p.from));
    const sameYear = y(p.from) === y(p.to);
    return `${shortDate(p.from, !sameYear || y(p.from) !== y(today))} – ${shortDate(p.to, !sameYear || y(p.to) !== y(today))}`;
  }

  // ---------- Aggregation ----------
  const sum = (list, type) => list.reduce((a, t) => (t.type === type ? a + t.amount : a), 0);
  const within = (txns, p) => txns.filter(t => inRange(t.date, p));

  function totals(txns, p) {
    const list = p ? within(txns, p) : txns;
    const income = sum(list, "income"), expense = sum(list, "expense");
    return { income, expense, net: income - expense, count: list.length,
      savingsRate: income > 0 ? (income - expense) / income : null };
  }

  // Sum by a key (category, method) for one type, largest first.
  function breakdown(txns, p, type = "expense", key = "category") {
    const m = new Map();
    for (const t of txns) if (t.type === type && inRange(t.date, p)) m.set(t[key], (m.get(t[key]) || 0) + t.amount);
    const total = [...m.values()].reduce((a, b) => a + b, 0);
    return [...m].map(([k, v]) => ({ key: k, amount: v, share: total ? v / total : 0 })).sort((a, b) => b.amount - a.amount);
  }

  // Bucket size for a trend chart: day for ≤ 45 days, week for ≤ 26 weeks, month beyond.
  function bucketUnit(p) { const n = daysBetween(p.from, p.to) + 1; return n <= 45 ? "day" : n <= 182 ? "week" : "month"; }
  function series(txns, p, weekStart = 1) {
    const unit = bucketUnit(p), buckets = [], index = new Map();
    const keyOf = k => unit === "day" ? k : unit === "week" ? startOfWeek(k, weekStart) : k.slice(0, 7);
    let cur = unit === "week" ? startOfWeek(p.from, weekStart) : p.from;
    while (cur <= p.to) {
      const key = keyOf(cur);
      if (!index.has(key)) { index.set(key, buckets.length); buckets.push({ key, income: 0, expense: 0,
        label: unit === "day" ? String(parse(cur).getDate()) : unit === "week" ? shortDate(key) : MON[parse(cur).getMonth()] }); }
      cur = unit === "day" ? addDays(cur, 1) : unit === "week" ? addDays(cur, 7) : addMonths(cur.slice(0, 7) + "-01", 1, 1);
    }
    for (const t of txns) {
      if (!inRange(t.date, p)) continue;
      const i = index.get(keyOf(t.date)); if (i === undefined) continue;
      buckets[i][t.type === "income" ? "income" : "expense"] += t.amount;
    }
    return { unit, buckets };
  }

  // Days elapsed in a period, capped at today, so "average per day" isn't diluted by future days.
  function elapsedDays(p, today = dkey()) {
    if (today < p.from) return 0;
    return daysBetween(p.from, today < p.to ? today : p.to) + 1;
  }

  function insights(txns, p, prev, today = dkey()) {
    const days = elapsedDays(p, today), cur = totals(txns, p), before = totals(txns, prev);
    // Mid-period, compare with the same number of days at the start of the previous period (a fair "so far" comparison)
    const partial = p.kind !== "day" && today >= p.from && today < p.to;
    const prevCmp = partial ? { from: prev.from, to: (d => (d < prev.to ? d : prev.to))(addDays(prev.from, days - 1)) } : prev;
    const cmp = partial ? totals(txns, prevCmp) : before;
    const spendDays = new Set(within(txns, p).filter(t => t.type === "expense").map(t => t.date));
    const exp = within(txns, p).filter(t => t.type === "expense");
    const biggest = exp.reduce((a, t) => (!a || t.amount > a.amount ? t : a), null);
    const total = daysBetween(p.from, p.to) + 1;
    const avg = days ? Math.round(cur.expense / days / 100) * 100 : 0; // whole rupees
    const projectable = days > 0 && days < total && today <= p.to && p.kind !== "day";
    return {
      avgPerDay: avg,
      noSpendDays: Math.max(0, days - [...spendDays].filter(k => k <= today).length),
      elapsed: days, totalDays: total,
      biggest,
      projected: projectable ? Math.round(cur.expense / days * total / 100) * 100 : null,
      change: cmp.expense ? (cur.expense - cmp.expense) / cmp.expense : null,
      incomeChange: cmp.income ? (cur.income - cmp.income) / cmp.income : null,
      partial, prev: before,
    };
  }

  // ---------- Recurring ----------
  // A rule { id, every: day|week|month|year, next: "YYYY-MM-DD", day?, template } → the transactions due up to today.
  function nextDate(rule, k) {
    if (rule.every === "day") return addDays(k, 1);
    if (rule.every === "week") return addDays(k, 7);
    if (rule.every === "month") return addMonths(k, 1, rule.day);
    if (rule.every === "year") return addMonths(k, 12, rule.day);
    throw new Error("Unknown interval " + rule.every);
  }
  function dueOccurrences(rule, today = dkey(), cap = 400) {
    const out = []; let k = rule.next;
    while (k <= today && out.length < cap && (!rule.until || k <= rule.until)) { out.push(k); k = nextDate(rule, k); }
    return { dates: out, next: k };
  }

  // ---------- CSV ----------
  const csvCell = v => { const s = String(v ?? ""); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s; };
  function toCSV(txns, catName, methodName) {
    const head = ["Date", "Type", "Category", "Amount", "Payment method", "Note"];
    const rows = [...txns].sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created)
      .map(t => [t.date, t.type, catName(t.category), plain(t.amount), methodName(t.method), t.note || ""]);
    return [head, ...rows].map(r => r.map(csvCell).join(",")).join("\r\n");
  }

  return { pad, dkey, parse, addDays, addMonths, daysBetween, daysInMonth, toPaise, money, plain,
    startOfWeek, period, shift, custom, inRange, label, shortDate, MON, DOW,
    totals, breakdown, bucketUnit, series, elapsedDays, insights, nextDate, dueOccurrences, toCSV, within };
})();
if (typeof module !== "undefined") module.exports = Core;
