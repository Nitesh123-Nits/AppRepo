// Pure calculation and meal-planning logic (no DOM), unit-tested with node --test.
(g => {
const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
const GOAL_FACTOR = { fatloss: 0.82, weightloss: 0.82, recomp: 0.95, weightgain: 1.15, fatgain: 1.15, muscle: 1.1 };
const PROTEIN_PER_KG = { fatloss: 1.6, weightloss: 1.4, recomp: 1.8, weightgain: 1.6, fatgain: 1.3, muscle: 1.8 };

const bmi = (kg, cm) => +(kg / (cm / 100) ** 2).toFixed(1);
// region "asian": Indian consensus cut-offs; anything else: WHO international.
function bmiClass(v, region = "asian") {
  const [over, obese] = region === "asian" ? [23, 25] : [25, 30];
  return v < 18.5 ? "Underweight" : v < over ? "Healthy range" : v < obese ? "Overweight" : "Obesity";
}
// Mifflin-St Jeor
const bmr = p => 10 * p.kg + 6.25 * p.cm - 5 * p.age + (p.sex === "male" ? 5 : -161);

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
  // Protein uses a capped reference weight so it does not balloon at high BMI.
  const refKg = Math.min(p.kg, 25 * (p.cm / 100) ** 2);
  let perKg = PROTEIN_PER_KG[goal] || 1.0;
  if (conditions.includes("kidney")) { perKg = 0.8; notes.push("Kidney disease: protein shown at 0.8 g/kg (not for dialysis). Confirm with your nephrologist."); }
  const protein = Math.round(refKg * perKg);
  const fat = Math.round(kcal * 0.28 / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmi: b, goal, tdee: Math.round(tdee / 10) * 10, kcal: Math.round(kcal / 10) * 10, protein, fat, carbs,
    water: +(Math.min(3.5, Math.max(2, p.kg * 0.033))).toFixed(1), notes };
}

const TYPE = { vegan: 0, veg: 1, jain: 1, egg: 2, nonveg: 3 };
function allowed(meal, o) {
  const c = o.conditions || [], avoid = new Set(o.avoid || []);
  if (meal.type > TYPE[o.food || "veg"]) return false;
  if (o.food === "jain" && !meal.fl.includes("j")) return false;
  if (o.cuisine && o.cuisine !== "any" && meal.cuisine !== "a" && meal.cuisine !== o.cuisine) return false;
  if (c.includes("lactose")) avoid.add("d");
  if (c.includes("celiac")) avoid.add("g");
  if ([...meal.al].some(a => avoid.has(a))) return false;
  if ((c.includes("diabetes") || c.includes("type1")) && meal.fl.includes("h")) return false;
  if ((c.includes("htn") || c.includes("heart")) && meal.fl.includes("s")) return false;
  if (c.includes("gout") && meal.fl.includes("p")) return false;
  return true;
}
const SLOTS = [["b", "Breakfast", 0.27], ["l", "Lunch", 0.33], ["s", "Snack", 0.13], ["d", "Dinner", 0.27]];
// Deterministic for a given seed, so "shuffle" is just seed + 1.
function plan(o, meals, seed = 0) {
  const c = o.conditions || [];
  if (c.includes("kidney")) return { blocked: "Meal plans are not generated for kidney disease: potassium, phosphorus and fluid limits depend on your blood reports." };
  const t = targets(o);
  if (t.blocked) return t;
  const items = SLOTS.map(([slot, label, share], i) => {
    const pool = meals.filter(m => m.slot === slot && allowed(m, o));
    if (!pool.length) return { label, missing: true };
    const m = pool[(seed * (i + 2) + i) % pool.length];
    const x = Math.min(2, Math.max(0.5, Math.round(t.kcal * share / m.kcal * 4) / 4));
    return { label, name: m.name, portion: m.portion, x, kcal: Math.round(m.kcal * x), protein: Math.round(m.protein * x) };
  });
  const total = items.reduce((s, m) => ({ kcal: s.kcal + (m.kcal || 0), protein: s.protein + (m.protein || 0) }), { kcal: 0, protein: 0 });
  return { target: t, items, total, proteinGap: Math.max(0, t.protein - total.protein) };
}
const skinType = answers => {
  const n = {}; answers.forEach(a => n[a] = (n[a] || 0) + 1);
  if ((n.sensitive || 0) >= 1) return "sensitive";
  return ["combination", "oily", "dry", "normal"].reduce((best, k) => (n[k] || 0) > (n[best] || 0) ? k : best, "normal");
};
g.ENGINE = { bmi, bmiClass, bmr, targets, allowed, plan, skinType, SLOTS };
})(typeof globalThis !== "undefined" ? globalThis : this);
