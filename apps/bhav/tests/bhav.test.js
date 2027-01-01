const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const root = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(root, f), "utf8");
// Load the scripts in the same order as the page does.
const scripts = [...read("index.html").matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
for (const f of scripts) if (f !== "js/app.js") vm.runInThisContext(read(f), { filename: f });
const C = BH.core, lessons = BH.tracks.flatMap(t => t.lessons), near = (a, b, e = .01) => assert.ok(Math.abs(a - b) <= e, `${a} is not near ${b}`);

test("lessons are complete and unique", () => {
  assert.equal(lessons.length, 83);
  assert.equal(new Set(lessons.map(l => l.id)).size, lessons.length);
  for (const l of lessons) { assert.ok(l.title && l.short && l.body.length > 500, l.id); assert.ok(l.figs.length, l.id + " has no figure"); assert.equal((C.html(l.body).match(/<figure /g) || []).length, l.figs.length, l.id + " figures shown"); assert.doesNotMatch(C.html(l.body), /\{\{|undefined|\*\*/, l.id); }
});
test("every link, figure and glossary entry resolves", () => {
  const ids = new Set(lessons.map(l => l.id)), tools = new Set(BH.tools.list.map(t => t.id)), used = new Set();
  for (const l of lessons) {
    for (const f of l.figs) { assert.ok(BH.figs[f], `${l.id}: ${f}`); used.add(f); }
    for (const [, h] of l.body.matchAll(/\]\(#([\w/-]+)\)/g)) { const [a, b] = h.split("/"); assert.ok(a === "l" ? ids.has(b) : a === "tool" ? tools.has(b) : a === "patterns", `${l.id}: ${h}`); }
  }
  for (const g of BH.glossary) assert.ok(g.short && ids.has(g.lesson), g.title);
  for (const [k, v] of Object.entries(BH.tools.LAB)) assert.ok(ids.has(v.l), k);
  for (const k of Object.values(BH.tools.PRE)) assert.ok(BH.figs[k].legs, k);
});
test("every chart draws without bad numbers, on phone and desktop", () => {
  const all = [...Object.entries(BH.figs), ...BH.candles.map(p => [p.id, p.spec])];
  for (const [k, f] of all) if (f.kind !== "html") for (const w of [140, 330, 690]) assert.doesNotMatch(BH.draw[f.kind](f, w).svg, /NaN|undefined|Infinity/, k);
});
test("candle data is possible: high is the highest, low is the lowest", () => {
  for (const p of BH.candles) for (const [o, h, l, c] of p.spec.data) assert.ok(h >= Math.max(o, c) && l <= Math.min(o, c), p.id);
  const P = id => BH.candles.find(p => p.id === id).spec.data.slice(-2), [[o1, , , c1], [o2, , , c2]] = P("bull_engulf");
  assert.ok(c1 < o1 && c2 > o2 && o2 <= c1 && c2 >= o1);
  const [[a, , , b], [c, , , d]] = P("piercing"); assert.ok(c < b && d > (a + b) / 2 && d < a);
});
test("strategy figures match the numbers in the lessons", () => {
  const f = k => C.payoffFacts(BH.figs[k].legs), is = (k, p, l, ...be) => { const x = f(k); assert.equal(x.maxProfit, p, k); assert.equal(x.maxLoss, l, k); assert.deepEqual(x.breakevens, be, k); };
  is("pay_call", Infinity, -200, 25200); is("pay_scall", 200, -Infinity, 25200); is("pay_put", 24820, -180, 24820); is("st_bullcall", 190, -110, 25110); is("st_bearput", 200, -100, 24900); is("st_bullput", 40, -160, 24660);
  is("st_straddle", Infinity, -380, 24620, 25380); is("st_condor", 85, -115, 24615, 25385); is("st_fly", 155, -45, 24845, 25155); is("st_protput", Infinity, -52, 1012); is("st_covered", 55, -985, 985);
});
test("Black-Scholes agrees with a textbook value and put-call parity", () => {
  const c = C.option("C", 100, 100, 365, 20, 5), p = C.option("P", 100, 100, 365, 20, 5);
  near(c.price, 10.4506, .0005); near(p.price, 5.5735, .0005); near(c.delta, .6368, .0005); near(c.price - p.price, 100 - 100 * Math.exp(-.05), 1e-5); near(c.vega, .3752, .0005);
  const e = 1e-3; near(c.gamma, (C.option("C", 100 + e, 100, 365, 20, 5).delta - C.option("C", 100 - e, 100, 365, 20, 5).delta) / (2 * e), .001);
  assert.equal(C.option("C", 110, 100, 0, 20).price, 10);
});
test("indicators", () => {
  assert.deepEqual(C.sma([1, 2, 3, 4], 2), [null, 1.5, 2.5, 3.5]);
  assert.deepEqual(C.ema([2, 4, 6, 8], 2).map(x => x && +x.toFixed(4)), [null, 3, 5, 7]);
  const up = Array.from({ length: 30 }, (_, i) => i + 1); assert.equal(C.rsi(up).at(-1), 100); assert.equal(C.rsi(up.toReversed()).at(-1), 0); assert.equal(C.rsi(Array(30).fill(5)).at(-1), 50);
  // Wilder's RSI on the widely published 15-price example: about 70.5
  near(C.rsi([44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28]).at(-1), 70.46, .1);
  const b = C.bollinger([1, 2, 3, 4, 5], 5); near(b.up.at(-1), 3 + 2 * Math.SQRT2, 1e-9);
  const d = C.series(BH.demo), r = C.rsi(d.map(x => x.c)); assert.ok(r.every(x => x == null || (x >= 0 && x <= 100)));
  const st = C.supertrend(d); st.line.forEach((v, i) => v != null && assert.ok(st.dir[i] === 1 ? d[i].c >= v : d[i].c <= v, "supertrend side " + i));
  const a = C.adx(d).adx; assert.ok(a.every(x => x == null || (x >= 0 && x <= 100)));
  const p = C.pivots(520, 500, 516); assert.deepEqual([p.p, p.r1, p.s1, p.r2, p.s2], [512, 524, 504, 532, 492]);
});
test("money calculators", () => {
  const c = C.costs("intraday", 500, 505, 200); near(c.brokerage, 40); near(c.stt, 25.25); near(c.stamp, 3); near(c.net, c.gross - c.total, 1e-9);
  near(C.costs("delivery", 500, 505, 200).stt, 201); near(C.costs("options", 200, 220, 65).stt, 21.45); near(C.costs("futures", 25000, 25050, 65).stt, 814.125);
  assert.equal(C.positionSize(200000, 1, 505, 501).qty, 500); assert.equal(C.positionSize(200000, 1, 200, 150, 65).qty, 0); assert.equal(C.positionSize(1, 1, 5, 5), null);
  near(C.expectancy(40, 3000, 1500), 300); near(C.sip(0, 1000, 10, 2).at(-1).v, 1210); near(C.sip(10000, 0, 12, 25).at(-1).v / 1e7, 1.70, .01);
  assert.equal(C.dcf(100, 10, 10, 5, 5, 0, 1), null); near(C.dcf(100, 0, 10, 10, 0, 0, 1).perShare, 1000);
});
test("search finds and ranks", () => { assert.equal(C.search(lessons, "theta")[0].id, "theta"); assert.equal(C.search(lessons, "zzzz").length, 0); assert.equal(C.search(lessons, " ").length, 0); });
test("text is escaped", () => assert.equal(C.inline("<b>&"), "&lt;b&gt;&amp;"));
test("offline cache lists every file the page needs", () => {
  const sw = read("sw.js"), list = JSON.parse(sw.match(/FILES = (\[.*?\]);/s)[1]); for (const f of list) assert.ok(f === "./" || fs.existsSync(path.join(root, f)), f);
  const need = [...scripts, ...[...read("css/app.css").matchAll(/url\(\.\.\/([^)]+)\)/g)].map(m => m[1])]; for (const f of need) assert.ok(list.includes(f), f + " is not cached");
});
