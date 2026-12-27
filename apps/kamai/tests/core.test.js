// Run: node --test apps/kamai/tests/*.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../js/core.js");
const D = require("../js/content.js");
const by = id => D.ideas.find(i => i.id === id);

test("money uses Indian units", () => {
  assert.equal(C.money(0), "₹0"); assert.equal(C.money(850), "₹850"); assert.equal(C.money(12500), "₹12.5k"); assert.equal(C.money(99999), "₹1 lakh");
  assert.equal(C.money(150000), "₹1.5 lakh"); assert.equal(C.money(25000000), "₹2.5 cr"); assert.equal(C.money(-4000), "-₹4k"); assert.equal(C.full(1234567), "₹12,34,567"); assert.equal(C.full(-500), "-₹500");
});
test("ranges share the unit only when both ends have it", () => {
  assert.equal(C.range([10000, 40000]), "₹10–40k"); assert.equal(C.range([80000, 300000]), "₹80k–3 lakh"); assert.equal(C.range([0, 10000]), "₹0–10k"); assert.equal(C.range([500, 15000]), "₹500–15k"); assert.equal(C.range([5000, 5000]), "₹5k");
});
test("month: profit, break-even and payback, including the impossible cases", () => {
  assert.deepEqual(C.month({ price: 100, vc: 60, qty: 500, fixed: 5000 }, 40000), { sales: 50000, margin: 40, profit: 15000, breakEven: 125, payback: 3 });
  const loss = C.month({ price: 50, vc: 60, qty: 10, fixed: 100 }, 1000); assert.equal(loss.profit, -200); assert.equal(loss.breakEven, null); assert.equal(loss.payback, null);
  assert.equal(C.month({ price: 10, vc: 5, qty: 0, fixed: 0 }, 0).payback, null);
});
test("filters combine and zero money is a real limit", () => {
  const zero = C.filterIdeas(D.ideas, { max: "0" }); assert.ok(zero.length > 5 && zero.every(i => i.cost[0] === 0));
  const r = C.filterIdeas(D.ideas, { mode: "side", place: "home", max: "50000", risk: "1", hours: "10" }); assert.ok(r.length); assert.ok(r.every(i => i.modes.includes("side") && i.place.includes("home") && i.cost[0] <= 50000 && i.risk === 1 && i.hours[0] <= 10));
  assert.equal(C.filterIdeas(D.ideas, {}).length, D.ideas.length); assert.ok(C.filterIdeas(D.ideas, { q: "Tiffin" }).some(i => i.id === "tiffin")); assert.equal(C.filterIdeas(D.ideas, { q: "zzzz" }).length, 0);
});
test("sorting never changes the source list", () => {
  const first = D.ideas[0].id, s = C.sortIdeas(D.ideas, "cost"); assert.equal(D.ideas[0].id, first); for (let i = 1; i < s.length; i++) assert.ok(s[i - 1].cost[0] <= s[i].cost[0]);
});
test("jobs: a qualification also shows jobs open to lower ones", () => {
  const ten = C.filterJobs(D.jobs, { qual: "10" }), grad = C.filterJobs(D.jobs, { qual: "grad" }); assert.ok(ten.length && ten.every(j => ["b10", "10"].includes(j.qual))); assert.ok(ten.every(j => grad.includes(j)));
});
test("match respects money, hours and mode, and rewards skills", () => {
  const a = { money: 40000, hours: 15, mode: "side", place: "home", risk: 1, skills: ["teaching"], who: "homemaker" }, r = C.match(D.ideas, a);
  assert.ok(r.length); assert.ok(r.every(m => m.idea.cost[0] <= 40000 && m.idea.hours[0] <= 15 && m.idea.modes.includes("side"))); assert.ok(r[0].idea.skills.includes("teaching"));
  assert.ok(C.match(D.ideas, { money: 0 }).length > 5);
});
test("every combination on the home screen gives at least three ideas", () => {
  for (const mode of Object.keys(D.MODES)) for (const money of [0, 5000, 10000, 25000, 50000, 100000, 5000000]) { const n = C.match(D.ideas, { money, mode, risk: 2 }).length; assert.ok(n >= 3, `${mode} ${money}: ${n}`); }
});
test("content: numbers agree and links resolve", () => {
  for (const i of D.ideas) {
    const t = C.total(i), p = C.month(i.unit).profit; assert.ok(t >= i.cost[0] && t <= i.cost[1], i.id); assert.ok(p >= i.income[0] && p <= i.income[1], i.id);
    i.lic.forEach(l => assert.ok(D.LICENCES[l], l)); C.schemesFor(i).forEach(s => assert.ok(D.SCHEMES.some(x => x.id === s), s)); assert.equal(C.similar(D.ideas, i).length, 3);
    if (i.sector === "food") assert.ok(i.lic.includes("fssai"), `${i.id} needs FSSAI`);
  }
  for (const k of Object.keys(D.SECTORS)) assert.ok(D.ideas.some(i => i.sector === k), k); for (const k of Object.keys(D.JOBSECTORS)) assert.ok(D.jobs.some(j => j.sector === k), k);
  for (const j of D.jobs) assert.ok(j.later[1] >= j.pay[1], j.id);
});
test("schemes fit the idea", () => { assert.ok(C.schemesFor(by("chaat")).includes("svanidhi")); assert.ok(C.schemesFor(by("tailoring")).includes("vishwakarma")); assert.ok(C.filterIdeas(D.ideas, { help: "subsidy" }).every(i => C.schemesFor(i).some(s => s === "pmegp" || s === "nlm"))); assert.ok(!C.schemesFor(by("blog")).includes("mudra")); });
test("saved list drops unknown and repeated ids", () => { assert.deepEqual(C.cleanSaved({ ideas: ["tiffin", "nope", "tiffin"], jobs: "x" }, D.ideas, D.jobs), { ideas: ["tiffin"], jobs: [] }); assert.deepEqual(C.cleanSaved(null, D.ideas, D.jobs), { ideas: [], jobs: [] }); });
test("scenarios and first year", () => {
  const u = { name: "x", price: 100, vc: 50, qty: 400, fixed: 5000 }; assert.deepEqual(C.scenarios(u).map(s => s.profit), [7000, 15000, 21000]);
  const y = C.year(u, 30000, 2); assert.equal(y.cash.length, 13); assert.equal(y.cash[0], -30000); assert.equal(y.ramp, 4); assert.equal(y.cash[1], -30000); assert.equal(y.cash[2], -25000); assert.equal(y.need, 30000); assert.equal(y.back, 4);
  const bad = C.year({ ...u, price: 40 }, 1000, 2); assert.equal(bad.back, null); assert.ok(bad.need > 1000);
});
test("EMI", () => { assert.deepEqual(C.emi(100000, 12, 12), { emi: 8885, total: 106619, interest: 6619 }); assert.equal(C.emi(12000, 0, 12).emi, 1000); assert.equal(C.emi(0, 10, 12), null); assert.equal(C.emi(1000, 10, 0), null); });
test("price covers cost, fee and margin exactly", () => {
  const p = C.price({ material: 100, waste: 10, hours: 1, rate: 40, other: 0, fee: 10, margin: 15 }); assert.deepEqual(p, { cost: 150, price: 200, profit: 30, fee: 20, least: 167 }); assert.equal(C.price({ material: 1, waste: 0, hours: 0, rate: 0, other: 0, fee: 50, margin: 50 }), null);
});
test("GST both ways", () => { assert.equal(C.gst(1000, 18, false).total, 1180); assert.ok(Math.abs(C.gst(1180, 18, true).base - 1000) < 1e-9); });
test("leaving a job", () => { const q = C.quit({ salary: 40000, expense: 20000, side: 10000, savings: 50000 }); assert.equal(q.runway, 5); assert.deepEqual(q.checks.map(c => c[1]), [false, false, false]); assert.equal(C.quit({ salary: 1, expense: 10, side: 10, savings: 60 }).runway, Infinity); });
test("a plan can be written for every idea", () => {
  for (const i of D.ideas) { const p = C.planText(i, { name: "", city: "Pune", own: 10000, rate: 11, years: 3 }, D); assert.ok(p.includes("Total money needed") && !/undefined|NaN|Infinity|null/.test(p), i.id); }
  assert.ok(C.planText(by("tiffin"), { own: 1e9, rate: 11, years: 3 }, D).includes("Loan needed: none"));
});
test("playbooks, collections and months are complete", () => {
  assert.ok(D.ideas.filter(i => i.book).length >= 30); assert.equal(D.MONTHS.length, 12); assert.ok(C.filterIdeas(D.ideas, { book: "1" }).every(i => i.book));
  for (const c of D.COLLECTIONS) assert.equal(new Set(c.ids).size, c.ids.length, c.id);
  for (const t of D.TEMPLATES) { assert.ok(/[\u0900-\u097f]/.test(t.hi), t.id); assert.equal((t.en.match(/\[/g) || []).length > 0, true); }
  for (const g of D.RESOURCES) for (const r of g.items) assert.ok(r.link.startsWith("https://"), r.name);
});
test("women section: groups, schemes and states are complete", () => {
  const w = D.ideas.filter(i => i.who.includes("women")); assert.ok(w.length >= 50); for (const g of D.WGROUPS) { assert.ok(g.ids.length >= 8 && g.tips.length >= 3, g.id); assert.equal(new Set(g.ids).size, g.ids.length, g.id); }
  for (const s of [...D.SCHEMES, ...D.STATES]) assert.ok(s.link.startsWith("https://") && s.status, s.name); assert.ok(D.SCHEMES.filter(s => s.w).length >= 7);
  for (const money of [0, 10000, 100000]) for (const hours of [15, 30]) assert.ok(C.match(w.filter(i => i.place.includes("home") || i.place.includes("online")), { money, hours, risk: 2 }).length >= 3, `${money} ${hours}`);
  // The page for young women must state the age rule.
  assert.ok(D.WGROUPS[0].tips.some(x => x.includes("18")));
});
