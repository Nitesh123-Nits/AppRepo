// Calculations and meal planning (no DOM), unit-tested with node --test.
(g => {
const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
const GOAL_FACTOR = { fatloss: 0.82, weightloss: 0.82, recomp: 0.95, weightgain: 1.15, fatgain: 1.15, muscle: 1.1 };
const PROTEIN_PER_KG = { fatloss: 1.6, weightloss: 1.4, recomp: 1.8, weightgain: 1.6, fatgain: 1.3, muscle: 1.8 };
const INDIAN = ["north", "punjabi", "tamil", "kerala", "karnataka", "andhra", "bengali", "gujarati", "marathi", "rajasthani", "east", "ne"];

const bmi = (kg, cm) => +(kg / (cm / 100) ** 2).toFixed(1);
// region "asian": Indian consensus cut-offs; anything else: WHO international.
function bmiClass(v, region = "asian") {
  const [over, obese] = region === "asian" ? [23, 25] : [25, 30];
  return v < 18.5 ? "Underweight" : v < over ? "Healthy range" : v < obese ? "Overweight" : "Obesity";
}
const bmr = p => 10 * p.kg + 6.25 * p.cm - 5 * p.age + (p.sex === "male" ? 5 : -161); // Mifflin-St Jeor

function targets(p) {
  const notes = [], conditions = p.conditions || [];
  let goal = p.goal || "longevity";
  const b = bmi(p.kg, p.cm);
  const losing = ["fatloss", "weightloss", "recomp"].includes(goal);
  if (p.age < 18) return { blocked: "These calculations are for adults. Under 18, please plan food with a parent and a paediatrician.", bmi: b };
  if (conditions.includes("pregnancy")) return { blocked: "Pregnancy and breastfeeding need a plan from your doctor or dietitian. No calorie targets are calculated.", bmi: b };
  if (losing && b < 18.5) { goal = "weightgain"; notes.push("Your BMI is in the underweight range, so a calorie deficit is not offered. Showing a healthy-gain target instead."); }
  const tdee = bmr(p) * (ACTIVITY[p.activity] || ACTIVITY.sedentary);
  let kcal = tdee * (GOAL_FACTOR[goal] || 1);
  const floor = p.sex === "male" ? 1500 : 1200;
  if (kcal < floor) { kcal = floor; notes.push(`Raised to a safe minimum of ${floor} kcal.`); }
  const refKg = Math.min(p.kg, 25 * (p.cm / 100) ** 2); // capped so protein does not balloon at high BMI
  let perKg = PROTEIN_PER_KG[goal] || 1.0;
  if (conditions.includes("kidney")) { perKg = 0.8; notes.push("Kidney disease: protein shown at 0.8 g/kg (not for dialysis). Confirm with your nephrologist."); }
  const protein = Math.round(refKg * perKg), fat = Math.round(kcal * 0.28 / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmi: b, goal, tdee: Math.round(tdee / 10) * 10, kcal: Math.round(kcal / 10) * 10, protein, fat, carbs,
    water: +(Math.min(3.5, Math.max(2, p.kg * 0.033))).toFixed(1), notes };
}

const inCuisine = (r, c) => !c || c === "any" || (c === "indian" ? r.cuisines.some(x => INDIAN.includes(x)) : c === "world" ? r.cuisines.some(x => !INDIAN.includes(x)) : r.cuisines.includes(c));
// Hard safety filters: food type, allergies and every selected condition. These are never relaxed.
function allowed(r, o) {
  return g.RULES.matchesFood(r, o.food || "veg") && !(o.avoid || []).some(a => r.has(a)) &&
    (o.conditions || []).every(c => g.RULES.COND[c] && g.RULES.fits(r, g.RULES.COND[c]));
}
const SLOTS = [["e", "Early morning", 0], ["b", "Breakfast", 0.27], ["l", "Lunch", 0.33], ["s", "Snack", 0.13], ["d", "Dinner", 0.27], ["n", "Bedtime", 0]];
// Ranked candidates for one slot. Cuisine is a preference: relaxed only if fewer than 3 dishes match.
function options(o, slot) {
  const safe = g.RECIPES.filter(r => r.slots.includes(slot) && allowed(r, o));
  const local = safe.filter(r => inCuisine(r, o.cuisine));
  const pool = local.length >= 3 ? local : safe;
  const goal = g.RULES.GOAL[o.goal];
  if (!goal) return pool;
  const onGoal = pool.filter(r => g.RULES.fits(r, goal)).sort((a, b) => goal.rank(b) - goal.rank(a));
  return onGoal.length >= 5 ? onGoal : pool;
}
const scale = (r, kcal) => Math.min(2, Math.max(0.5, Math.round(kcal / r.kcal * 4) / 4));
// One day. swaps = { "day:slot": offset } lets the user cycle a single meal.
function dayPlan(o, day = 0, swaps = {}) {
  if ((o.conditions || []).includes("kidney")) return { blocked: "Meal plans are not generated for kidney disease: potassium, phosphorus and fluid limits depend on your blood reports." };
  const t = targets(o);
  if (t.blocked) return t;
  const choose = ([slot, label], i) => {
    const pool = options({ ...o, goal: t.goal }, slot);
    if (!pool.length) return { slot, label, missing: true };
    // Stride through the pool so consecutive days differ.
    return { slot, label, recipe: pool[(day * (pool.length > 14 ? 3 : 1) + i + (swaps[`${day}:${slot}`] || 0)) % pool.length], choices: pool.length };
  };
  const items = SLOTS.map(choose);
  // Drinks (no share) are fixed; the meals split whatever calories are left.
  const fixed = items.reduce((s, m, i) => s + (!SLOTS[i][2] && m.recipe ? m.recipe.kcal : 0), 0);
  items.forEach((m, i) => {
    if (!m.recipe) return;
    const share = SLOTS[i][2];
    m.x = share ? scale(m.recipe, (t.kcal - fixed) * share) : 1;
    m.kcal = Math.round(m.recipe.kcal * m.x);
    m.protein = Math.round(m.recipe.p * m.x);
  });
  const total = items.reduce((s, m) => ({ kcal: s.kcal + (m.kcal || 0), protein: s.protein + (m.protein || 0) }), { kcal: 0, protein: 0 });
  return { target: t, items, total, proteinGap: Math.max(0, t.protein - total.protein) };
}
// entries: [{ recipe, x }] -> { aisle: [{ name, grams, ing }] }
function groceries(entries) {
  const sum = {};
  for (const { recipe, x = 1 } of entries) for (const { key, g: grams } of recipe.items) if (key !== "water" && key !== "spice") sum[key] = (sum[key] || 0) + grams * x;
  const out = {};
  for (const [key, grams] of Object.entries(sum)) { const ing = g.ING[key]; (out[ing.aisle] ||= []).push({ key, name: ing.name, grams: Math.round(grams), ing }); }
  Object.values(out).forEach(l => l.sort((a, b) => a.name.localeCompare(b.name)));
  return out;
}
const skinType = answers => {
  const n = {}; answers.forEach(a => n[a] = (n[a] || 0) + 1);
  if ((n.sensitive || 0) >= 1) return "sensitive";
  return ["combination", "oily", "dry", "normal"].reduce((best, k) => (n[k] || 0) > (n[best] || 0) ? k : best, "normal");
};
g.ENGINE = { bmi, bmiClass, bmr, targets, allowed, options, dayPlan, groceries, inCuisine, skinType, SLOTS, INDIAN };
})(typeof globalThis !== "undefined" ? globalThis : this);
