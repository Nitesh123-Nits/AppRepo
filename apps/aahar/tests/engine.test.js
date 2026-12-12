const { test } = require("node:test");
const assert = require("node:assert/strict");
for (const f of ["diets", "conditions", "goals", "cuisines", "foods", "skin", "engine"]) require(`../js/${f}.js`);
const { bmi, bmiClass, targets, plan, allowed, skinType } = globalThis.ENGINE;
const base = { sex: "male", age: 26, cm: 175, kg: 75, activity: "light", goal: "fatloss", food: "nonveg", cuisine: "any", conditions: [], avoid: [] };

test("BMI uses Indian cut-offs for asian, WHO otherwise", () => {
  assert.equal(bmi(75, 175), 24.5);
  assert.equal(bmiClass(24.5), "Overweight");
  assert.equal(bmiClass(24.5, "intl"), "Healthy range");
});
test("no targets for minors or pregnancy", () => {
  assert.ok(targets({ ...base, age: 16 }).blocked);
  assert.ok(targets({ ...base, conditions: ["pregnancy"] }).blocked);
});
test("underweight user is never given a deficit", () => {
  const t = targets({ ...base, kg: 50 });
  assert.equal(t.goal, "weightgain");
  assert.ok(t.kcal > t.tdee);
});
test("calorie floor and kidney protein cap", () => {
  assert.ok(targets({ ...base, sex: "female", cm: 145, kg: 45, age: 70, activity: "sedentary" }).kcal >= 1200);
  assert.equal(targets({ ...base, goal: "muscle", conditions: ["kidney"] }).protein, 60);
  assert.ok(plan({ ...base, conditions: ["kidney"] }, MEALS).blocked);
});
test("filters are respected for every seed", () => {
  const cases = [
    { food: "vegan", conditions: [] }, { food: "jain", conditions: [] }, { food: "veg", conditions: ["celiac", "lactose"] },
    { food: "nonveg", conditions: ["gout", "diabetes", "htn"] }, { food: "veg", avoid: ["n", "s"] },
  ];
  for (const c of cases) for (let seed = 0; seed < 40; seed++) {
    const o = { ...base, ...c };
    for (const item of plan(o, MEALS, seed).items.filter(i => !i.missing))
      assert.ok(allowed(MEALS.find(m => m.name === item.name), o), `${item.name} leaked for ${JSON.stringify(c)}`);
  }
});
test("common profiles get all four meals near the calorie target", () => {
  for (const food of ["veg", "egg", "nonveg", "vegan", "jain"]) for (const cuisine of ["i", "any"]) for (let seed = 0; seed < 20; seed++) {
    const r = plan({ ...base, food, cuisine }, MEALS, seed);
    assert.equal(r.items.filter(i => i.missing).length, 0, `${food}/${cuisine}`);
    assert.ok(Math.abs(r.total.kcal - r.target.kcal) / r.target.kcal < 0.2, `${food}/${cuisine}/${seed}: ${r.total.kcal} vs ${r.target.kcal}`);
  }
});
test("data integrity: ids unique and diet links resolve", () => {
  for (const list of [DIETS, CONDITIONS, GOALS, CUISINES]) assert.equal(new Set(list.map(x => x.id)).size, list.length);
  for (const c of CONDITIONS) for (const d of c.diets) assert.ok(DIETS.some(x => x.id === d), `${c.id} -> ${d}`);
  for (const c of CUISINES) { assert.equal(c.veg.length, 4, c.id); assert.equal(c.nonveg.length, 4, c.id); }
  for (const m of MEALS) assert.ok(m.kcal > 0 && m.protein >= 0 && "blsd".includes(m.slot), m.name);
});
test("skin quiz: any reactivity wins", () => {
  assert.equal(skinType(["oily", "oily", "dry"]), "oily");
  assert.equal(skinType(["oily", "oily", "sensitive"]), "sensitive");
});
