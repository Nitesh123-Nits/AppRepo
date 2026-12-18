// Life Vault core: pure date, money, status, forecast, reminder and calendar logic. No DOM, so it runs in Node tests too.
// Money is stored as integer paise (₹1 = 100); dates as local "YYYY-MM-DD" strings.
const Core = (() => {
  const pad = n => String(n).padStart(2, "0");
  const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const valid = k => typeof k === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k) && dkey(parse(k)) === k;
  const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return dkey(d); };
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5); // b - a, DST-safe via rounding
  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();               // m is 0-based
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // Adds months but clamps the day (Jan 31 + 1 month → Feb 28/29). With `anchor` the original day is kept, so Jan 31 → Feb 28 → Mar 31.
  function addMonths(k, n, anchor) {
    const d = parse(k), day = anchor || d.getDate();
    const t = d.getMonth() + n, y = d.getFullYear() + Math.floor(t / 12), m = ((t % 12) + 12) % 12;
    return dkey(new Date(y, m, Math.min(day, daysInMonth(y, m))));
  }
  const longDate = k => { const d = parse(k); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
  const shortDate = (k, today) => { const d = parse(k); return `${d.getDate()} ${MON[d.getMonth()]}` + (today && parse(today).getFullYear() === d.getFullYear() ? "" : ` ${d.getFullYear()}`); };

  // ---------- Money ----------
  function toPaise(s) {
    if (typeof s === "number") return Number.isFinite(s) && s >= 0 ? Math.round(s * 100) : 0;
    const t = String(s ?? "").replace(/[₹,\s]/g, "");
    if (!/^\d*\.?\d{0,2}$/.test(t) || t === "" || t === ".") return 0;
    return Math.round(parseFloat(t) * 100);
  }
  const fromPaise = p => (p % 100 === 0 ? String(p / 100) : (p / 100).toFixed(2));
  function money(p) {
    const r = p / 100, whole = Math.abs(p) % 100 === 0;
    return "₹" + r.toLocaleString("en-IN", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
  }
  function compact(p) {
    const r = Math.abs(p) / 100, s = p < 0 ? "−" : "";
    const f = (v, u) => s + "₹" + (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10) + u;
    if (r >= 1e7) return f(r / 1e7, "Cr");
    if (r >= 1e5) return f(r / 1e5, "L");
    if (r >= 1e4) return f(r / 1e3, "K");
    return s + "₹" + Math.round(r).toLocaleString("en-IN");
  }

  // ---------- Categories, cycles ----------
  const CATS = [
    { id: "insurance", name: "Insurance", emoji: "🛡️", color: "#6ea8ff" },
    { id: "vehicle", name: "Vehicle", emoji: "🚗", color: "#ff9f6b" },
    { id: "identity", name: "ID & government", emoji: "🪪", color: "#b69cff" },
    { id: "health", name: "Health", emoji: "🩺", color: "#4fd1a5" },
    { id: "home", name: "Home", emoji: "🏠", color: "#f2c14e" },
    { id: "subscription", name: "Subscriptions", emoji: "🔁", color: "#ff7fb0" },
    { id: "money", name: "Money & bills", emoji: "💳", color: "#5fd0e0" },
    { id: "warranty", name: "Warranty", emoji: "🧾", color: "#c9b27a" },
    { id: "other", name: "Other", emoji: "📌", color: "#9aa3b2" },
  ];
  const CYCLES = [[0, "One-off"], [1, "Monthly"], [3, "Quarterly"], [6, "6 months"], [12, "Yearly"], [24, "2 years"], [36, "3 years"], [60, "5 years"], [120, "10 years"]];
  const cycleLabel = m => !m ? "One-off" : (CYCLES.find(c => c[0] === m) || [0, `Every ${m} months`])[1];
  const REMIND = [90, 60, 30, 15, 7, 3, 1, 0];
  const DEFAULT_REMIND = [30, 7, 1];
  const cat = id => CATS.find(c => c.id === id) || CATS[CATS.length - 1];

  // ---------- Status ----------
  // overdue < 0 days; urgent ≤ 7; soon ≤ 30; upcoming ≤ 90; ok beyond; none = no date yet
  function status(item, today) {
    if (!item.date) return { key: "none", days: null };
    const days = daysBetween(today, item.date);
    return { key: days < 0 ? "overdue" : days <= 7 ? "urgent" : days <= 30 ? "soon" : days <= 90 ? "upcoming" : "ok", days };
  }
  const STATUS_LABEL = { none: "Set a date", overdue: "Overdue", urgent: "This week", soon: "This month", upcoming: "Next 3 months", ok: "All good" };
  function rel(days) {
    if (days == null) return "No date";
    if (days === 0) return "Today";
    if (days === 1) return "Tomorrow";
    if (days === -1) return "Yesterday";
    const a = Math.abs(days);
    const span = a < 60 ? `${a} days` : a < 730 ? `${Math.round(a / 30.44)} months` : `${(a / 365.25).toFixed(1).replace(/\.0$/, "")} years`;
    return days < 0 ? `${span} overdue` : `in ${span}`;
  }
  const remindMax = it => Math.max(0, ...(it.remind && it.remind.length ? it.remind : DEFAULT_REMIND));
  // Shows in "Needs attention": overdue, or inside its own reminder window (at least 7 days)
  function needsAttention(item, today) {
    if (item.archived) return false;
    const s = status(item, today);
    return s.key === "overdue" || (s.days != null && s.days <= Math.max(7, remindMax(item)));
  }
  const live = items => items.filter(i => !i.archived);
  const byDate = (a, b) => (a.date || "9999").localeCompare(b.date || "9999") || a.name.localeCompare(b.name);

  function counts(items, today) {
    const c = { none: 0, overdue: 0, urgent: 0, soon: 0, upcoming: 0, ok: 0, total: 0 };
    for (const i of live(items)) { c[status(i, today).key]++; c.total++; }
    return c;
  }
  // Vault health 0-100: an overdue item costs a full point, an item with no date half a point.
  function score(items, today) {
    const c = counts(items, today);
    if (!c.total) return 100;
    return Math.max(0, Math.round(100 * (1 - (c.overdue + c.none * 0.5) / c.total)));
  }

  // ---------- Dates & renewal ----------
  const warrantyEnd = (buy, months) => (valid(buy) && months > 0 ? addMonths(buy, months) : "");
  // Next due date after renewing: one cycle from the old date; keeps rolling if that is still in the past.
  function nextDue(item, today) {
    if (!item.date || !item.months) return "";
    const anchor = item.anchor || parse(item.date).getDate();
    let d = addMonths(item.date, item.months, anchor);
    for (let i = 0; i < 600 && d <= today; i++) d = addMonths(d, item.months, anchor);
    return d;
  }
  function renew(item, today, { cost, date, note } = {}) {
    const to = date || nextDue(item, today);
    if (!valid(to)) return item;
    const paid = cost != null ? cost : item.cost || 0;
    const entry = { on: today, from: item.date || "", to, cost: paid, note: note || "" };
    return { ...item, date: to, anchor: parse(to).getDate(), cost: item.cost || paid, history: [entry, ...(item.history || [])].slice(0, 60), updated: Date.now() };
  }

  // ---------- Costs ----------
  const annualCost = i => (i.months > 0 && i.cost > 0 ? Math.round(i.cost * 12 / i.months) : 0);
  function totals(items) {
    const a = live(items);
    const year = a.reduce((s, i) => s + annualCost(i), 0);
    const subs = a.filter(i => i.cat === "subscription").reduce((s, i) => s + annualCost(i), 0);
    return { year, month: Math.round(year / 12), subsYear: subs, subsMonth: Math.round(subs / 12), oneOff: a.filter(i => !i.months && i.cost > 0).reduce((s, i) => s + i.cost, 0) };
  }
  function byCategory(items) {
    const m = new Map();
    for (const i of live(items)) { const v = annualCost(i); if (v) m.set(i.cat, (m.get(i.cat) || 0) + v); }
    return [...m].map(([id, value]) => ({ id, value })).sort((a, b) => b.value - a.value);
  }
  // Every payment that falls in the next `n` months (overdue ones count in the current month), grouped by month.
  function forecast(items, today, n = 12) {
    const y0 = parse(today).getFullYear(), m0 = parse(today).getMonth();
    const out = Array.from({ length: n }, (_, k) => { const t = m0 + k, y = y0 + Math.floor(t / 12), m = t % 12; return { key: `${y}-${pad(m + 1)}`, label: MON[m], year: y, total: 0, list: [] }; });
    const idx = Object.fromEntries(out.map((o, k) => [o.key, k]));
    const end = addMonths(`${out[n - 1].key}-01`, 1);
    for (const it of live(items)) {
      if (!it.date || !(it.cost > 0)) continue;
      let d = it.date; const anchor = it.anchor || parse(d).getDate();
      for (let guard = 0; guard < 400 && d < end; guard++) {
        const k = idx[(d < today ? today : d).slice(0, 7)];
        if (k != null) { out[k].total += it.cost; out[k].list.push({ id: it.id, name: it.name, cat: it.cat, date: d, cost: it.cost }); }
        if (!it.months) break;
        d = addMonths(d, it.months, anchor);
      }
    }
    return out;
  }
  // Everything on a calendar: overdue, each of the next n months (recurring items repeat, flagged projected), later, and undated.
  function timeline(items, today, n = 12) {
    const f = forecast([], today, n), idx = Object.fromEntries(f.map((o, k) => [o.key, k]));
    const months = f.map(o => ({ key: o.key, label: o.label, year: o.year, total: 0, list: [] })), overdue = [], later = [], none = [];
    const end = addMonths(`${f[n - 1].key}-01`, 1);
    for (const it of live(items)) {
      if (!it.date) { none.push(it); continue; }
      if (it.date < today) overdue.push({ item: it, date: it.date, projected: false });
      let d = it.date < today ? (it.months ? nextDue(it, today) : "") : it.date, first = it.date >= today;
      const anchor = it.anchor || parse(it.date).getDate();
      for (let g = 0; d && g < 400; g++) {
        if (d >= end) { if (first) later.push({ item: it, date: d, projected: false }); break; }
        const m = months[idx[d.slice(0, 7)]];
        if (m) { m.list.push({ item: it, date: d, projected: !first }); m.total += it.cost || 0; }
        if (!it.months) break;
        first = false; d = addMonths(d, it.months, anchor);
      }
    }
    const cmp = (a, b) => a.date.localeCompare(b.date) || a.item.name.localeCompare(b.item.name);
    months.forEach(m => m.list.sort(cmp)); overdue.sort(cmp); later.sort(cmp); none.sort(byDate);
    return { overdue, months, later, none };
  }
  const upcoming = (items, today, days) => live(items).filter(i => { const s = status(i, today); return s.days != null && s.days >= 0 && s.days <= days; }).sort(byDate);

  // ---------- Search / filter ----------
  function filter(items, { q = "", cat: c = "all", state = "all", today, archived = false } = {}) {
    const t = q.trim().toLowerCase();
    return items.filter(i => !!i.archived === archived
      && (c === "all" || i.cat === c)
      && (state === "all" || status(i, today).key === state || (state === "attention" && needsAttention(i, today)))
      && (!t || `${i.name} ${i.provider || ""} ${i.ref || ""} ${i.notes || ""}`.toLowerCase().includes(t))).sort(byDate);
  }

  // ---------- Calendar export (.ics) ----------
  const icsEsc = s => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const bytes = ch => { const c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; };
  function fold(line) { // RFC 5545: lines ≤ 75 octets, continuation lines start with one space. Splits on whole characters, never inside a UTF-8 sequence.
    const out = []; let cur = "", n = 0;
    for (const ch of line) {
      if (n + bytes(ch) > 74) { out.push(cur); cur = " "; n = 1; }
      cur += ch; n += bytes(ch);
    }
    out.push(cur); return out.join("\r\n");
  }
  function alarm(n, label) { // reminder at 9:00 local time, n days before the all-day event
    const trig = n <= 0 ? "PT9H" : `-P${n - 1}DT15H`;
    return ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(label)}`, `TRIGGER:${trig}`, "END:VALARM"];
  }
  function toICS(items, now = new Date()) {
    const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
    const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Life Vault//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Life Vault"];
    for (const it of live(items)) {
      if (!valid(it.date)) continue;
      const c = cat(it.cat), desc = [it.provider && `Provider: ${it.provider}`, it.cost > 0 && `Amount: ${money(it.cost)}`, it.months > 0 && `Repeats: ${cycleLabel(it.months)}`, it.notes].filter(Boolean).join("\n");
      L.push("BEGIN:VEVENT", `UID:${it.id}@life-vault`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${it.date.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${addDays(it.date, 1).replace(/-/g, "")}`,
        fold(`SUMMARY:${icsEsc(`${c.emoji} ${it.name} due`)}`), ...(desc ? [fold(`DESCRIPTION:${icsEsc(desc)}`)] : []));
      if (it.months > 0 && it.months % 12 === 0) L.push(`RRULE:FREQ=YEARLY;INTERVAL=${it.months / 12}`);
      else if (it.months > 0) L.push(`RRULE:FREQ=MONTHLY;INTERVAL=${it.months}`);
      for (const n of (it.remind && it.remind.length ? it.remind : DEFAULT_REMIND)) L.push(...alarm(n, `${it.name} ${n ? `due in ${n} day${n > 1 ? "s" : ""}` : "is due today"}`));
      L.push("END:VEVENT");
    }
    L.push("END:VCALENDAR");
    return L.join("\r\n") + "\r\n";
  }

  // ---------- CSV ----------
  const csvCell = v => { const s = String(v ?? ""); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  function toCSV(items, today) {
    const head = ["Name", "Category", "Provider", "Reference", "Due date", "Days left", "Repeats", "Amount (INR)", "Yearly cost (INR)", "Notes"];
    const rows = live(items).sort(byDate).map(i => [i.name, cat(i.cat).name, i.provider, i.ref, i.date, status(i, today).days ?? "", cycleLabel(i.months), i.cost ? i.cost / 100 : "", annualCost(i) ? annualCost(i) / 100 : "", i.notes]);
    return [head, ...rows].map(r => r.map(csvCell).join(",")).join("\r\n");
  }

  // ---------- Starter packs ----------
  // [name, category, months, remind[], docs[]]
  const PACKS = [
    { id: "vehicle", name: "Vehicle", emoji: "🚗", blurb: "Insurance, PUC, service, licence", items: [
      ["Motor insurance", "insurance", 12, [30, 7, 1], ["RC copy", "Previous policy", "Valid PUC certificate"]],
      ["PUC certificate", "vehicle", 12, [15, 3], ["RC copy"]],
      ["Vehicle service", "vehicle", 6, [15, 3], ["Service book"]],
      ["Driving licence", "identity", 0, [90, 30, 7], ["Old licence", "Address proof", "Passport photo", "Medical certificate (if 40+)"]],
      ["Fitness certificate / RC renewal", "vehicle", 0, [90, 30], ["RC copy", "Insurance copy", "PUC certificate"]],
    ] },
    { id: "health", name: "Health & family", emoji: "🩺", blurb: "Health, term and check-ups", items: [
      ["Health insurance", "insurance", 12, [30, 15, 7, 1], ["Previous policy", "ID proof", "Claim history"]],
      ["Term life insurance", "insurance", 12, [30, 7, 1], ["Policy document", "Nominee details"]],
      ["Annual health check-up", "health", 12, [15, 3], []],
      ["Eye check-up", "health", 12, [15], []],
      ["Dental check-up", "health", 6, [15], []],
    ] },
    { id: "identity", name: "ID & government", emoji: "🪪", blurb: "Passport, ITR, licence", items: [
      ["Passport", "identity", 120, [90, 30], ["Old passport", "Address proof", "Birth certificate", "Passport photos"]],
      ["Income tax return (ITR)", "money", 12, [60, 30, 7], ["Form 16", "AIS / 26AS", "Investment proofs", "Bank interest certificates"]],
      ["Driving licence", "identity", 0, [90, 30, 7], ["Old licence", "Address proof", "Passport photo"]],
      ["Voter ID / address update", "identity", 0, [30], ["Address proof"]],
    ] },
    { id: "home", name: "Home", emoji: "🏠", blurb: "Rent, insurance, AMCs", items: [
      ["Rent agreement", "home", 11, [30, 15, 7], ["Previous agreement", "Landlord ID", "Stamp paper"]],
      ["Home insurance", "insurance", 12, [30, 7], ["Previous policy", "Property papers"]],
      ["Property tax", "home", 12, [30, 7], ["Previous receipt", "Property ID"]],
      ["Water purifier service", "home", 12, [15, 3], ["AMC contract"]],
      ["AC service", "home", 12, [15, 3], []],
      ["Society maintenance", "home", 3, [7, 1], []],
    ] },
    { id: "subs", name: "Subscriptions", emoji: "🔁", blurb: "Streaming, cloud, apps", items: [
      ["Netflix", "subscription", 1, [3, 1], []], ["Amazon Prime", "subscription", 12, [15, 3], []], ["Disney+ Hotstar", "subscription", 12, [15, 3], []],
      ["YouTube Premium", "subscription", 1, [3, 1], []], ["Spotify", "subscription", 1, [3, 1], []], ["Google One", "subscription", 12, [15, 3], []],
      ["iCloud+", "subscription", 1, [3, 1], []], ["ChatGPT / Claude Pro", "subscription", 1, [3, 1], []], ["Gym membership", "health", 12, [15, 3], []],
    ] },
    { id: "money", name: "Money", emoji: "💳", blurb: "Cards, FDs, EMIs, PPF", items: [
      ["Credit card annual fee", "money", 12, [30, 7], []],
      ["Home / car loan EMI", "money", 1, [3, 1], []],
      ["Fixed deposit maturity", "money", 0, [30, 7, 1], ["FD receipt"]],
      ["PPF yearly deposit", "money", 12, [30, 7], ["Passbook"]],
      ["Mutual fund SIP check-in", "money", 12, [7], []],
      ["Domain / hosting renewal", "subscription", 12, [30, 7, 1], []],
    ] },
  ];
  const fromTemplate = (t, id, now = Date.now()) => ({ id, name: t[0], cat: t[1], months: t[2], remind: t[3], docs: t[4].map(x => ({ t: x, done: false })),
    provider: "", ref: "", date: "", buy: "", wm: 0, anchor: 0, cost: 0, auto: false, notes: "", history: [], archived: false, created: now, updated: now });

  // Checks and cleans a backup before it touches the database
  function sanitize(it) {
    if (!it || typeof it !== "object" || typeof it.id !== "string") return null;
    const id = it.id.replace(/[^\w-]/g, "").slice(0, 40); if (!id) return null;
    const n = v => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0);
    return { id, name: String(it.name || "Untitled").slice(0, 120), cat: CATS.some(c => c.id === it.cat) ? it.cat : "other",
      provider: String(it.provider || "").slice(0, 120), ref: String(it.ref || "").slice(0, 120), date: valid(it.date) ? it.date : "", buy: valid(it.buy) ? it.buy : "", wm: Math.min(n(it.wm), 600), anchor: n(it.anchor) <= 31 ? n(it.anchor) : 0,
      months: Math.min(n(it.months), 600), cost: n(it.cost), auto: !!it.auto, notes: String(it.notes || "").slice(0, 2000),
      remind: Array.isArray(it.remind) ? [...new Set(it.remind.map(Number).filter(x => Number.isInteger(x) && x >= 0 && x <= 365))].sort((a, b) => b - a) : DEFAULT_REMIND,
      docs: (Array.isArray(it.docs) ? it.docs : []).slice(0, 40).map(d => ({ t: String(d?.t || "").slice(0, 120), done: !!d?.done })).filter(d => d.t),
      history: (Array.isArray(it.history) ? it.history : []).slice(0, 60).map(h => ({ on: valid(h?.on) ? h.on : "", from: valid(h?.from) ? h.from : "", to: valid(h?.to) ? h.to : "", cost: n(h?.cost), note: String(h?.note || "").slice(0, 200) })),
      archived: !!it.archived, created: n(it.created) || Date.now(), updated: n(it.updated) || Date.now() };
  }

  return { pad, dkey, parse, valid, addDays, addMonths, daysBetween, daysInMonth, longDate, shortDate, MON, toPaise, fromPaise, money, compact,
    CATS, CYCLES, cycleLabel, REMIND, DEFAULT_REMIND, cat, status, STATUS_LABEL, rel, remindMax, needsAttention, live, byDate, counts, score,
    warrantyEnd, nextDue, renew, annualCost, totals, byCategory, forecast, timeline, upcoming, filter, toICS, toCSV, PACKS, fromTemplate, sanitize };
})();
if (typeof module !== "undefined") module.exports = Core;
