// Kamai logic: money formatting, filters, matching and the profit calculator. Pure functions, no DOM.
const Core = (() => {
  const trim = n => String(+n.toFixed(n < 10 ? 1 : 0));
  // 850 → ₹850 · 12500 → ₹12.5k · 150000 → ₹1.5 lakh · 25000000 → ₹2.5 cr
  function parts(n) {
    const a = Math.abs(n);
    if (a >= 9950000) return [trim2(n / 1e7), " cr"]; if (a >= 99950) return [trim2(n / 1e5), " lakh"];
    if (a >= 1000) return [trim2(n / 1e3), "k"]; return [trim(n), ""];
  }
  const trim2 = x => String(+x.toFixed(Math.abs(x) < 100 ? 1 : 0));
  const money = n => { const [v, u] = parts(n); return (n < 0 ? "-₹" + v.slice(1) : "₹" + v) + u; };
  const full = n => (n < 0 ? "-₹" : "₹") + Math.abs(Math.round(n)).toLocaleString("en-IN");
  function range([a, b]) {
    if (a === b) return money(a);
    const [x, u] = parts(a), [y, w] = parts(b);
    return u === w || a === 0 ? `₹${x}–${y}${w}` : `₹${x}${u}–${y}${w}`;
  }

  const total = idea => idea.budget.reduce((s, b) => s + b[1], 0);
  // One month at the given numbers. breakEven and payback are null when they can never be reached.
  function month(unit, outlay = 0) {
    const margin = unit.price - unit.vc, profit = Math.round(unit.qty * margin - unit.fixed);
    return { sales: unit.qty * unit.price, margin, profit, breakEven: margin > 0 ? Math.ceil(unit.fixed / margin) : null, payback: profit > 0 ? Math.max(1, Math.ceil(outlay / profit)) : null };
  }

  // Slow, normal and good months: same prices, different sales.
  const scenarios = unit => [["Slow month", .6], ["Normal month", 1], ["Good month", 1.3]].map(([name, k]) => ({ name, k, profit: month({ ...unit, qty: unit.qty * k }).profit }));
  // Money position over the first year. Sales climb in a straight line to the normal level; ideas that take long to set up climb slower.
  function year(unit, outlay, setup = 4) {
    const ramp = Math.min(12, Math.max(4, Math.round(setup / 4.3) + 3)), cash = [-outlay];
    for (let m = 1; m <= 12; m++) cash.push(Math.round(cash[m - 1] + month({ ...unit, qty: unit.qty * Math.min(1, m / ramp) }).profit));
    const back = cash.findIndex((c, i) => i > 0 && c >= 0);
    return { cash, ramp, need: Math.max(0, -Math.min(...cash)), back: back === -1 ? null : back };
  }

  // ---------- Toolkit ----------
  function emi(p, rate, months) {
    if (!(p > 0) || !(months > 0)) return null; const r = rate / 1200;
    const e = r ? p * r * (1 + r) ** months / ((1 + r) ** months - 1) : p / months;
    return { emi: Math.round(e), total: Math.round(e * months), interest: Math.round(e * months - p) };
  }
  // Fee and margin are shares of the selling price, so they are taken out of it and not added on top of cost.
  function price({ material, waste, hours, rate, other, fee, margin }) {
    const cost = material * (1 + waste / 100) + hours * rate + other, left = 1 - (fee + margin) / 100;
    if (left <= 0) return null; const p = cost / left; return { cost: Math.round(cost), price: Math.ceil(p), profit: Math.round(p * margin / 100), fee: Math.round(p * fee / 100), least: Math.ceil(cost / (1 - fee / 100)) };
  }
  const gst = (amount, rate, inclusive) => { const base = inclusive ? amount / (1 + rate / 100) : amount; return { base, tax: base * rate / 100, total: base * (1 + rate / 100) }; };
  function quit({ salary, expense, side, savings }) {
    const gap = expense - side;
    return { runway: gap <= 0 ? Infinity : savings / gap, checks: [["Side income covers your home expenses", side >= expense, Math.max(0, expense - side)], ["Side income is at least 60% of your salary", side >= salary * .6, Math.max(0, salary * .6 - side)], ["You have saved six months of expenses", savings >= expense * 6, Math.max(0, expense * 6 - savings)]] };
  }
  function planText(i, { name, city, own, rate, years }, D) {
    const t = total(i), y = year(i.unit, t, i.setup), need = Math.max(t, y.need), loan = Math.max(0, need - own), e = loan ? emi(loan, rate, years * 12) : null, m = month(i.unit, t), u = i.unit, after = m.profit - (e ? e.emi : 0);
    return [`BUSINESS PLAN: ${(name || i.name).toUpperCase()}`, city ? `Place: ${city}` : "", "", "1. THE BUSINESS", i.what, `Why it can work: ${i.why}`, "", "2. CUSTOMERS", i.first, "", "3. MONEY NEEDED", ...i.budget.map(([n, v]) => `- ${n}: ${full(v)}`), `Start-up cost: ${full(t)}`, need > t ? `Cash for the first slow months: ${full(need - t)}` : "", `Total money needed: ${full(need)}`, `My own money: ${full(Math.min(own, need))}`, loan ? `Loan needed: ${full(loan)}` : "Loan needed: none", e ? `EMI at ${rate}% for ${years} year${years > 1 ? "s" : ""}: ${full(e.emi)} a month` : "",
      "", "4. A NORMAL MONTH", `- Sales: ${u.qty.toLocaleString("en-IN")} x ${full(u.price)} (${u.name}) = ${full(m.sales)}`, `- Direct cost: ${full(u.qty * u.vc)}`, `- Rent, wages and other costs: ${full(u.fixed)}`, `- Profit before EMI: ${full(m.profit)}`, e ? `- ${after >= 0 ? "Left" : "Short"} after EMI: ${full(Math.abs(after))}` : "", `- Sales needed to cover costs${e ? " and EMI" : ""}: ${Math.ceil((u.fixed + (e ? e.emi : 0)) / m.margin).toLocaleString("en-IN")} a month`, ...scenarios(u).filter(s => s.k !== 1).map(s => `- ${s.name}: ${s.profit >= 0 ? "profit" : "loss"} ${full(Math.abs(s.profit))}${e ? " before EMI" : ""}`),
      "", "5. FIRST STEPS", ...i.steps.map((s, n) => `${n + 1}. ${s}`), "", "6. REGISTRATIONS", ...i.lic.map(k => `- ${D.LICENCES[k].name}`), "", "7. RISKS I WILL WATCH", ...i.risks.map(r => `- ${r}`), "", "8. GROWTH", i.grow, "", "Figures are planning estimates to be replaced with local quotes."].filter((l, n, a) => l !== "" || (n && a[n - 1] !== "")).join("\n");
  }

  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9₹ ]+/g, " ").trim();
  function hit(text, q) { const t = norm(text); return norm(q).split(/\s+/).filter(Boolean).every(w => t.includes(w)); }
  const ideaText = i => [i.name, i.what, i.sector, i.grow, i.first].join(" ");

  // f: { q, mode, sector, place, who, risk, max (start-up money), hours }
  function filterIdeas(ideas, f = {}) {
    return ideas.filter(i => (!f.mode || i.modes.includes(f.mode)) && (!f.sector || i.sector === f.sector) && (!f.place || i.place.includes(f.place))
      && (!f.who || i.who.includes(f.who)) && (!f.risk || i.risk <= +f.risk) && (f.max === undefined || f.max === "" || i.cost[0] <= +f.max)
      && (!f.book || i.book) && (!f.help || helped(i, f.help)) && (!f.hours || i.hours[0] <= +f.hours) && (!f.q || hit(ideaText(i), f.q)));
  }
  const SORTS = {
    fit: null,
    cost: (a, b) => a.cost[0] - b.cost[0] || total(a) - total(b),
    income: (a, b) => month(b.unit).profit - month(a.unit).profit,
    fast: (a, b) => a.setup - b.setup || a.cost[0] - b.cost[0],
    name: (a, b) => a.name.localeCompare(b.name),
  };
  const sortIdeas = (list, by) => SORTS[by] ? [...list].sort(SORTS[by]) : list;

  function filterJobs(jobs, f = {}) {
    return jobs.filter(j => (!f.sector || j.sector === f.sector) && (!f.type || j.type === f.type) && (!f.qual || QORDER.indexOf(j.qual) <= QORDER.indexOf(f.qual))
      && (!f.q || hit([j.name, j.what, j.sector, j.grow].join(" "), f.q)));
  }
  const QORDER = ["b10", "10", "iti", "12", "dip", "grad", "pg"];

  // a: { money, hours, mode, place, risk, skills: [], who }. Money, hours and mode are hard limits; the rest only ranks.
  function match(ideas, a) {
    return ideas.map(i => {
      if (i.cost[0] > a.money || (a.mode && !i.modes.includes(a.mode)) || (a.hours && i.hours[0] > a.hours)) return null;
      let score = 0; const why = [], t = total(i);
      if (t <= a.money) { score += 3; why.push(`Our sample budget of ${money(t)} is within your ${money(a.money)}`); } else why.push(`You can begin small at about ${money(i.cost[0])}`);
      const sk = i.skills.filter(s => (a.skills || []).includes(s));
      if (sk.length) { score += sk.length * 3 + (i.skills[0] === sk[0] ? 1 : 0); why.push({ skills: sk }); }
      if (a.place && i.place.includes(a.place)) { score += 2; why.push({ place: a.place }); }
      if (a.who && i.who.includes(a.who)) { score += 2; why.push({ who: a.who }); }
      if (a.risk) { if (i.risk <= a.risk) score += 2; else score -= (i.risk - a.risk) * 3; }
      // A small idea is a poor answer for a big budget: prefer ideas that can use a fair part of it.
      if (a.money >= 100000 && i.cost[1] < a.money / 8) score -= 2;
      return { idea: i, score, why };
    }).filter(Boolean).sort((x, y) => y.score - x.score || x.idea.risk - y.idea.risk || x.idea.setup - y.idea.setup || month(y.idea.unit).profit - month(x.idea.unit).profit);
  }

  const similar = (ideas, idea, n = 3) => ideas.filter(i => i.id !== idea.id).map(i => ({ i, s: (i.sector === idea.sector ? 3 : 0) + i.skills.filter(s => idea.skills.includes(s)).length + i.modes.filter(m => idea.modes.includes(m)).length * .5 - Math.abs(Math.log10(total(i)) - Math.log10(total(idea))) }))
    .sort((a, b) => b.s - a.s).slice(0, n).map(x => x.i);

  // "subsidy" means a scheme that pays part of the cost; any other value is a scheme id.
  const SUBSIDY = ["pmegp", "nlm"];
  const helped = (i, want) => { const s = schemesFor(i); return want === "subsidy" ? s.some(x => SUBSIDY.includes(x)) : s.includes(want); };
  const ARTISAN = new Set(["tailoring", "carpentry"]);
  function schemesFor(i) {
    const t = total(i), out = [];
    if (i.lic.includes("vending")) out.push("svanidhi");
    if (ARTISAN.has(i.id)) out.push("vishwakarma");
    if (t >= 20000 && !["creator", "freelance"].includes(i.sector)) out.push("mudra");
    if (i.cost[1] > 1000000) out.push("standup");
    if (["goat", "poultry", "cattlefeed"].includes(i.id)) out.push("nlm");
    if (["farmprocessing", "agriservice"].includes(i.id)) out.push("aif");
    if (["make", "craft", "repair", "beauty", "food"].includes(i.sector) && t >= 50000) out.push("pmegp");
    return out;
  }

  // Keep only known ids, so an old or edited save can never break the app.
  function cleanSaved(raw, ideas, jobs) {
    const pick = (xs, src) => { const ids = new Set(src.map(x => x.id)); return Array.isArray(xs) ? [...new Set(xs)].filter(x => ids.has(x)) : []; };
    return { ideas: pick(raw && raw.ideas, ideas), jobs: pick(raw && raw.jobs, jobs) };
  }
  return { money, full, range, total, month, filterIdeas, sortIdeas, filterJobs, match, similar, schemesFor, cleanSaved, scenarios, year, emi, price, gst, quit, planText, QORDER };
})();
if (typeof module !== "undefined") module.exports = Core;
