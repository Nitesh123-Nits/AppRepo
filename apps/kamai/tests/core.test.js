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
test("schemes fit the idea", () => { assert.ok(C.schemesFor(by("chaat")).includes("svanidhi")); assert.ok(C.schemesFor(by("tailoring")).includes("vishwakarma")); assert.ok(!C.schemesFor(by("blog")).includes("mudra")); });
test("saved list drops unknown and repeated ids", () => { assert.deepEqual(C.cleanSaved({ ideas: ["tiffin", "nope", "tiffin"], jobs: "x" }, D.ideas, D.jobs), { ideas: ["tiffin"], jobs: [] }); assert.deepEqual(C.cleanSaved(null, D.ideas, D.jobs), { ideas: [], jobs: [] }); });
test("idea of the day is stable in a day and in range", () => { const d = new Date(2026, 11, 26, 1), e = new Date(2026, 11, 26, 23); assert.equal(C.dayIndex(111, d), C.dayIndex(111, e)); assert.notEqual(C.dayIndex(111, d), C.dayIndex(111, new Date(2026, 11, 27))); });
