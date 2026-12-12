const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
// Load the data and logic scripts in the same order as index.html.
for (const [, f] of fs.readFileSync(path.join(__dirname, "../index.html"), "utf8").matchAll(/src="(js\/[\w-]+\.js)"/g))
  if (f !== "js/app.js") require(`../${f}`);
const { bmi, bmiClass, targets, dayPlan, options, allowed, groceries, skinType } = globalThis.ENGINE;
const base = { sex: "male", age: 26, cm: 175, kg: 75, activity: "light", goal: "fatloss", food: "nonveg", cuisine: "any", conditions: [], avoid: [] };

test("BMI uses Indian cut-offs for asian, WHO otherwise", () => {
  assert.equal(bmi(75, 175), 24.5);
  assert.equal(bmiClass(24.5), "Overweight");
  assert.equal(bmiClass(24.5, "intl"), "Healthy range");
});
test("no targets for minors or pregnancy; no deficit when underweight", () => {
  assert.ok(targets({ ...base, age: 16 }).blocked);
  assert.ok(targets({ ...base, conditions: ["pregnancy"] }).blocked);
  const t = targets({ ...base, kg: 50 });
  assert.equal(t.goal, "weightgain");
  assert.ok(t.kcal > t.tdee);
});
test("calorie floor and kidney rules", () => {
  assert.ok(targets({ ...base, sex: "female", cm: 145, kg: 45, age: 70, activity: "sedentary" }).kcal >= 1200);
  assert.equal(targets({ ...base, goal: "muscle", conditions: ["kidney"] }).protein, 60);
  assert.ok(dayPlan({ ...base, conditions: ["kidney"] }).blocked);
  for (const s of "eblsdn") assert.equal(RULES.pick("condition", "kidney", s, "all").length, 0);
});
test("library: unique ids, valid rows, plausible macros, one illustration each", () => {
  assert.ok(RECIPES.length >= 270);
  assert.equal(new Set(RECIPES.map(r => r.id)).size, RECIPES.length);
  for (const r of RECIPES) {
    assert.ok(r.method.length >= 2 && r.kcal < 800 && r.slots.every(s => "eblsdn".includes(s)), r.name);
    assert.ok(r.cuisines.every(c => CUISINES.some(x => x.id === c)), r.name);
    assert.ok(fs.existsSync(path.join(__dirname, `../img/${r.id}.webp`)), `missing image ${r.id}`);
  }
});
test("dietary rules hold", () => {
  for (const s of "eblsdn") {
    for (const r of RULES.pick("diet", "vegan", s, "all")) assert.ok(r.type === 0 && !r.has("D") && !r.has("X"), r.name);
    for (const r of RULES.pick("diet", "jain", s, "all")) assert.ok(!r.has("O") && !r.has("T") && r.type <= 1, r.name);
    for (const r of RULES.pick("diet", "glutenfree", s, "all")) assert.ok(!r.has("G"), r.name);
    for (const r of RULES.pick("diet", "keto", s, "all")) assert.ok(r.c - r.fib <= 15, r.name);
    for (const r of RULES.pick("diet", "paleo", s, "all")) assert.ok(!r.has("R") && !r.has("L") && !r.has("D"), r.name);
    for (const r of RULES.pick("condition", "pregnancy", s, "all")) assert.ok(!r.has("Y"), r.name);
  }
});
test("every offered category has several lunch and dinner options", () => {
  const none = ["carnivore", "detox", "kidney"];
  for (const [kind, list] of [["diet", DIETS], ["condition", CONDITIONS], ["goal", GOALS], ["cuisine", CUISINES]])
    for (const x of list.filter(x => !none.includes(x.id))) for (const s of "ld")
      assert.ok(RULES.pick(kind, x.id, s, "all").length >= 3, `${kind}/${x.id}/${s}`);
});
test("personal plan never leaks a filtered dish, on any day or swap", () => {
  const cases = [{ food: "vegan" }, { food: "jain" }, { food: "veg", conditions: ["celiac", "lactose"] },
    { food: "nonveg", conditions: ["gout", "diabetes", "htn"], cuisine: "bengali" }, { food: "egg", avoid: ["N", "S", "D"], cuisine: "japanese" }];
  for (const c of cases) for (let day = 0; day < 7; day++) for (let swap = 0; swap < 6; swap++) {
    const o = { ...base, ...c }, swaps = { [`${day}:l`]: swap, [`${day}:d`]: swap };
    for (const m of dayPlan(o, day, swaps).items.filter(i => i.recipe)) assert.ok(allowed(m.recipe, o), `${m.recipe.name} leaked for ${JSON.stringify(c)}`);
  }
});
test("common profiles get a full day near the calorie target, with variety", () => {
  for (const food of ["veg", "egg", "nonveg", "vegan", "jain"]) {
    const o = { ...base, food, cuisine: "indian" };
    const lunches = new Set();
    for (let day = 0; day < 7; day++) {
      const r = dayPlan(o, day);
      assert.equal(r.items.filter(i => i.missing && "blsd".includes(i.slot)).length, 0, food);
      assert.ok(Math.abs(r.total.kcal - r.target.kcal) / r.target.kcal < 0.2, `${food}/${day}: ${r.total.kcal} vs ${r.target.kcal}`);
      lunches.add(r.items[2].recipe.id);
    }
    assert.ok(lunches.size >= 5, `${food} lunches: ${lunches.size}`);
    assert.ok(options(o, "l").length >= 8);
  }
});
test("grocery list adds up quantities", () => {
  const r = RECIPE["rajma-chawal-with-salad"];
  const rice = Object.values(groceries([{ recipe: r, x: 1 }, { recipe: r, x: 2 }])).flat().find(i => i.key === "rice");
  assert.equal(rice.grams, 180);
});
test("ayurveda: links resolve, every remedy says when to see a doctor, risky herbs are flagged", () => {
  const herbs = new Set(HERBS.map(h => h.id));
  for (const r of REMEDIES) {
    assert.ok(r.doc.length > 20 && r.home.length >= 2, r.id);
    for (const m of r.meds) assert.ok(herbs.has(m), `${r.id} -> ${m}`);
    for (const d of r.dishes) assert.ok(RECIPE[d], `${r.id} -> ${d}`);
  }
  for (const h of HERBS) for (const c of h.not) assert.ok(CONDITIONS.some(x => x.id === c), `${h.id} -> ${c}`);
  for (const id of ["ashwagandha", "neem", "giloy", "mulethi", "guggulu"]) assert.ok(HERBS.find(h => h.id === id).not.includes("pregnancy"), id);
  assert.equal(season(new Date(2026, 11, 12)).id, "hemant");
  assert.equal(season(new Date(2026, 0, 5)).id, "hemant");
  assert.equal(season(new Date(2026, 4, 20)).id, "grishma");
  assert.equal(prakriti(["1", "1", "0"])[0].k, "pitta");
});
test("every recipe has a full method, timings and a tip; no unflagged garlic or onion", () => {
  assert.equal(Object.keys(METHODS).length, RECIPES.length);
  for (const r of RECIPES) {
    assert.ok(r.method.length >= 4, r.id);
    assert.ok(r.method.every(s => s.length > 3) && r.tip.length > 10, r.id);
    assert.ok(Number.isFinite(r.prep) && Number.isFinite(r.cook) && Number.isFinite(r.wait) && r.prep + r.cook > 0, r.id);
    if (!r.has("O")) assert.ok(!/garlic|onion/i.test(r.method.join(" ").replace(/(without|no) onion( or garlic)?|in place of onion/gi, "")), r.id);
  }
});
test("skin quiz: any reactivity wins", () => {
  assert.equal(skinType(["oily", "oily", "dry"]), "oily");
  assert.equal(skinType(["oily", "oily", "sensitive"]), "sensitive");
});
