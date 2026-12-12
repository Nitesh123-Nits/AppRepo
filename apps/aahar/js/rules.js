// Which recipes suit which diet / condition / goal. One declarative rule per category (open for extension):
//   no: flags that disqualify, not: ingredient keys that disqualify, ok(r): numeric test, rank(r): higher = shown first
(g => {
const net = r => r.c - r.fib;
const density = r => r.p / (r.kcal || 1);
const light = r => -r.kcal, protein = density, fibre = r => r.fib, lowCarb = r => -net(r);
const FRIED_SWEET = ["jaggery", "honey", "dates"];
const whole = r => r.fib * 2 + r.p * 0.5 - (r.has("H") ? 8 : 0);
const rule = (o = {}) => ({ no: "", not: [], ok: () => true, rank: whole, ...o });
const DIET = {
  balanced: rule(), veg: rule({ no: "MFE" }), vegan: rule({ no: "MFEDX", rank: protein }),
  sattvic: rule({ no: "MFEOZ", not: ["kimchi", "mushroom", "miso", "soysauce"] }),
  jain: rule({ ok: r => r.jain }),
  "satvik-fast": rule({ no: "MFEOGL", not: ["rice", "brownrice", "jowar", "bajra", "ragi", "poha", "makki", "idlib", "tofu", "soymilk", "miso", "corn", "kimchi"], ok: r => r.jain || !r.has("O") }),
  med: rule({ no: "CZ", not: ["ghee", "mutton"] }), dash: rule({ no: "Z", not: ["ghee", "mutton", "cashew"], rank: fibre }),
  mind: rule({ no: "CZ", not: ["ghee", "mutton", "cheese"] }), plant: rule({ not: ["mutton"] }),
  highprotein: rule({ ok: r => density(r) >= 0.06, rank: protein }),
  lowcarb: rule({ no: "C", ok: r => net(r) <= 30, rank: lowCarb }),
  keto: rule({ no: "CGRLH", not: ["banana", "mango", "apple", "potato", "sweetpotato", "dates", "orange", "milk", "pomegranate"], ok: r => net(r) <= 15, rank: lowCarb }),
  paleo: rule({ no: "RLDCZX", not: ["miso", "soysauce", "tofu", "soymilk", "potato", "samak", "kuttu"], rank: protein }),
  carnivore: rule({ ok: () => false }), detox: rule({ ok: () => false }),
  if: rule({ ok: r => r.p >= 8 }),
  lowfodmap: rule({ no: "OPG", not: ["cauli", "mushroom"] }),
  glutenfree: rule({ no: "G" }),
  elimination: rule({ no: "DGNSEFO", rank: fibre }),
  softgi: rule({ no: "OZC", not: ["rajma", "chana", "kalachana", "lobia", "cabbage", "cauli", "broccoli", "kimchi", "peanut"], ok: r => r.f <= 14 && r.fib <= 10, rank: light }),
  antiinflam: rule({ no: "CZH", not: ["mutton", "ghee", "cheese"] }),
};
const healthy = { no: "CHZ" };
const COND = {
  diabetes: rule({ ...healthy, no: "CHZX", ok: r => net(r) <= 60 }), type1: rule({ no: "CX" }),
  pcos: rule({ ...healthy, ok: r => net(r) <= 60, rank: protein }), hypothyroid: rule({ no: "CZ" }),
  htn: rule({ no: "Z", not: ["ghee", "mutton"], rank: fibre }), cholesterol: rule({ no: "CZ", not: ["ghee", "mutton", "cheese", "coconut"], ok: r => r.f <= 22, rank: fibre }),
  heart: rule({ no: "CZ", not: ["ghee", "mutton", "cheese", "coconut", "egg"], rank: fibre }),
  fattyliver: rule({ no: "CHZX", not: ["ghee", "mutton", "cheese"] }),
  kidney: rule({ ok: () => false }),
  stones: rule({ no: "UZ", not: ["spinach", "beet", "almond", "cashew", "peanut", "peanutbutter", "sesame"], rank: fibre }),
  gout: rule({ no: "UCX", not: ["mutton", "salmon"] }),
  anemia: rule({ not: ["tea"], rank: r => r.p * 0.3 + r.fib + (r.keys.some(k => ["spinach", "greens", "ragi", "rajma", "kalachana", "dates", "amla", "lemon", "guava"].includes(k)) ? 10 : 0) }),
  b12d: rule({ rank: r => (r.has("F") || r.has("E") ? 20 : r.has("D") ? 12 : 0) + r.p * 0.2 }),
  acidity: rule({ no: "Z", not: ["tomato", "lemon", "orange", "amla", "kimchi", "salsa"], ok: r => r.f <= 18, rank: light }),
  constipation: rule({ ok: r => r.fib >= 3, rank: fibre }),
  ibs: rule({ no: "OPG", not: ["cauli", "mushroom"] }),
  celiac: rule({ no: "G" }), lactose: rule({ not: ["milk", "paneer", "cheese", "feta", "buttermilk"] }),
  obesity: rule({ no: "CHX", ok: r => r.kcal <= 500, rank: r => protein(r) * 100 + r.fib }),
  underweight: rule({ rank: r => r.kcal }),
  acne: rule({ no: "CHX", not: ["milk"] }),
  pregnancy: rule({ no: "YZ", not: ["salmon", "tuna", "tea", "papaya", "kimchi", "seaweed", "miso"], rank: r => r.p + r.fib }),
};
const GOAL = {
  fatloss: rule({ no: "CHX", ok: r => r.kcal <= 480, rank: protein }), weightloss: rule({ no: "CHX", ok: r => r.kcal <= 450, rank: r => r.fib * 100 / (r.kcal || 1) }),
  weightgain: rule({ ok: r => r.kcal >= 150, rank: r => r.kcal }), muscle: rule({ rank: r => r.p }),
  recomp: rule({ no: "C", ok: r => density(r) >= 0.055, rank: protein }), fatgain: rule({ rank: r => r.f * 9 + r.kcal * 0.3 }),
  digestion: rule({ no: "Z", ok: r => r.f <= 18, rank: r => r.fib + (r.has("D") ? 6 : 0) }),
  skin: rule({ ...healthy, rank: r => r.fib + (r.keys.some(k => ["amla", "guava", "papaya", "carrot", "orange", "berries", "almond", "walnut", "fish", "salmon", "flax", "spinach", "capsicum"].includes(k)) ? 10 : 0) }),
  hair: rule({ rank: r => r.p * 0.6 + (r.keys.some(k => ["egg", "spinach", "pumpseed", "kalachana", "moong", "walnut", "greens"].includes(k)) ? 8 : 0) }),
  immunity: rule({ no: "CZ" }), energy: rule({ no: "C" }),
  sleep: rule({ no: "Z", not: ["tea"], ok: r => r.kcal <= 450 && r.f <= 16, rank: light }),
  longevity: rule({ no: "CZ", not: ["mutton"], rank: fibre }),
};
const CUISINE_RULE = id => rule({ ok: r => r.cuisines.includes(id) });
const TYPES = { veg: 1, egg: 2, nonveg: 3, vegan: 0 };
const fits = (r, ru) => ![...ru.no].some(f => r.has(f)) && !ru.not.some(k => r.keys.includes(k)) && ru.ok(r);
// food: all | veg | egg | nonveg | vegan | jain
const matchesFood = (r, food) => !food || food === "all" || (food === "jain" ? r.jain : food === "nonveg" ? true : r.type <= TYPES[food]);
const ruleFor = (kind, id) => kind === "cuisine" ? CUISINE_RULE(id) : ({ diet: DIET, condition: COND, goal: GOAL })[kind]?.[id];
function pick(kind, id, slot, food) {
  const ru = ruleFor(kind, id);
  if (!ru) return [];
  return g.RECIPES.filter(r => r.slots.includes(slot) && matchesFood(r, food) && fits(r, ru)).sort((a, b) => ru.rank(b) - ru.rank(a) || a.name.localeCompare(b.name));
}
g.RULES = { DIET, COND, GOAL, ruleFor, fits, matchesFood, pick };
})(typeof globalThis !== "undefined" ? globalThis : this);
