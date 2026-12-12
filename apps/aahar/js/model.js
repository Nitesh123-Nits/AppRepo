// Turns the raw recipe rows into objects with computed macros and dietary flags. Pure, no DOM.
(g => {
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function parse(row) {
  const [name, slots, cuisines, ings, style] = row.split("|");
  const m = g.METHODS[name];
  if (!m) throw new Error(`No method for ${name}`);
  const items = ings.split(",").map(x => { const [key, grams] = x.split(":"); if (!g.ING[key]) throw new Error(`Unknown ingredient ${key} in ${name}`); return { key, g: +grams }; });
  const total = { kcal: 0, p: 0, c: 0, f: 0, fib: 0 };
  const flags = new Set();
  for (const { key, g: grams } of items) {
    const ing = g.ING[key];
    for (const k in total) total[k] += ing[k] * grams / 100;
    [...ing.flags].forEach(f => flags.add(f));
  }
  for (const k in total) total[k] = Math.round(total[k]);
  const has = f => flags.has(f);
  const keys = items.map(i => i.key);
  const type = has("M") || has("F") ? 3 : has("E") ? 2 : has("D") || has("X") ? 1 : 0;
  return { id: slug(name), name, slots: slots.split(" "), cuisines: cuisines.split(" "), items, style, method: m.steps, prep: m.prep, cook: m.cook, wait: m.wait, tip: m.tip, ...total,
    flags, has, keys, type, jain: type <= 1 && !has("O") && !has("T") && !has("X") };
}
g.RECIPES = g.RAW_RECIPES.map(parse);
g.RECIPE = Object.fromEntries(g.RECIPES.map(r => [r.id, r]));
})(typeof globalThis !== "undefined" ? globalThis : this);
