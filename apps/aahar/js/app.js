// Aahar views and hash routing. All user data stays on the device.
(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const main = $("#main");
const KEY = "aahar.v2";
let state = { profile: null, skin: null, dosha: null, fav: [], done: {}, swaps: {}, bought: [], food: "all", theme: "", lang: "" };
try { const old = JSON.parse(localStorage.getItem("aahar.v1")) || {}; state = { ...state, profile: old.profile || null, skin: old.skin || null, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
if (!I18N.LANGS[state.lang]) state.lang = (navigator.language || "").startsWith("hi") ? "hi" : "en";
const t = s => I18N.translate(s, state.lang);
// Page-level choices that need not survive a restart
const ui = { tab: "options", slot: "l", day: (new Date().getDay() + 6) % 7, planTab: "meals", servings: 1, q: "", rslot: "", rcuisine: "", limit: 24, explore: "goal" };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SLOT_NAME = Object.fromEntries(ENGINE.SLOTS.map(([k, n]) => [k, n]));
const FOODS_PREF = [["all", "All"], ["veg", "Vegetarian"], ["egg", "Eggetarian"], ["nonveg", "Non-veg"], ["vegan", "Vegan"], ["jain", "Jain"]];
const KINDS = { goal: ["Goals", GOALS], condition: ["Health", CONDITIONS], diet: ["Diets", DIETS], cuisine: ["Cuisines", CUISINES] };
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const img = (r, cls = "") => `<img class="${cls}" src="img/${r.id}.webp" alt="${esc(r.name)}" width="640" height="480" loading="lazy">`;
const cover = (kind, id) => {
  const pool = ["l", "d", "b"].flatMap(s => RULES.pick(kind, id, s, "all")).slice(0, 12);
  return pool.length ? pool[hash(kind + id) % pool.length] : RECIPES[hash(kind + id) % RECIPES.length];
};

const I = {
  home: '<path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  cal: '<rect x="3" y="4.500" width="18" height="16.500" rx="3"/><path d="M3 9.500h18M8 2.500v4M16 2.500v4"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 20a2 2 0 0 0 2 1h13v-3M8 7h7M8 11h5"/>',
  drop: '<path d="M12 3s6.500 7 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10 12 3 12 3z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
  heart: '<path d="M12 20s-8-4.800-8-11a4.500 4.500 0 0 1 8-2.800A4.500 4.500 0 0 1 20 9c0 6.200-8 11-8 11z"/>',
  moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/>',
  back: '<path d="m14 18-6-6 6-6"/>',
  swap: '<path d="M4 8h13l-3.500-3.500M20 16H7l3.500 3.500"/>',
  alert: '<path d="M12 4 2.500 20h19zM12 10v4M12 17h.01"/>',
  leaf: '<path d="M5 19C4 9 11 4 20 4c0 10-5 16-15 15zM5 19 14 10"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

// ---------- shared pieces ----------
const EV = { strong: "Strong evidence", moderate: "Moderate evidence", limited: "Traditional / limited", none: "Not recommended" };
const ev = l => `<span class="ev ev-${l}">${EV[l]}</span>`;
const dot = r => `<i class="dot ${r.type === 3 ? "nv" : r.type === 2 ? "eg" : ""}" title="${r.type === 3 ? "Non-vegetarian" : r.type === 2 ? "Contains egg" : r.type === 1 ? "Vegetarian" : "Vegan"}"></i>`;
const card = (r, x = 1) => `<a class="rcard" href="#/r/${r.id}">${img(r)}<div>${dot(r)}<h3>${esc(r.name)}</h3><p><b>${Math.round(r.kcal * x)}</b> kcal<span><b>${Math.round(r.p * x)} g</b> protein</span><span>${mins(r.prep + r.cook)}</span></p></div></a>`;
const mins = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
const level = r => r.prep + r.cook <= 25 ? "Easy" : r.prep + r.cook <= 55 ? "Medium" : "Takes time";
const yt = q => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
const cat = (kind, x) => `<a class="cat" href="#/c/${kind}/${x.id}">${img(cover(kind, x.id))}<span><b>${esc(x.name)}</b></span></a>`;
const rail = items => `<div class="rail">${items}</div>`;
const head = (title, href, label = "See all") => `<div class="shead"><h2>${title}</h2>${href ? `<a href="${href}">${label}</a>` : ""}</div>`;
const chips = (name, list, on) => `<div class="chips" role="group">${list.map(([v, t]) => `<button class="chip${v === on ? " on" : ""}" data-set="${name}" data-v="${v}">${esc(t)}</button>`).join("")}</div>`;
const seg = (name, list, on) => `<div class="seg">${list.map(([v, t]) => `<button class="${v === on ? "on" : ""}" data-set="${name}" data-v="${v}">${t}</button>`).join("")}</div>`;
const list = (s, cls = "ticks") => `<ul class="${cls}">${s.split(",").map(x => `<li>${esc(x.trim())}</li>`).join("")}</ul>`;
const panel = (t, body, cls = "") => `<section class="panel ${cls}">${t ? `<h3>${t}</h3>` : ""}${body}</section>`;
const warn = t => `<div class="warn">${icon("alert")}<p>${t}</p></div>`;
const DISCLAIMER = `<p class="fine">Educational guidance, not medical advice. It has not been reviewed by a clinician and does not diagnose or treat. Check with a doctor or registered dietitian before changing your diet for any condition.</p>`;
const title = (eyebrow, t, sub = "") => `<header class="ph"><small>${eyebrow}</small><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ""}</header>`;
const measure = (ing, grams) => {
  if (ing.key === "spice") return "to taste";
  const unit = ["ml", "g"][["milk", "soymilk", "almondmilk", "water", "buttermilk"].includes(ing.key) ? 0 : 1];
  if (["g", "to taste"].includes(ing.unit) || !ing.per) return `${Math.round(grams)} ${unit}`;
  const n = Math.round(grams / ing.per * 4) / 4;
  if (!n) return `${Math.round(grams)} ${unit}`;
  const frac = { 0.25: "¼", 0.5: "½", 0.75: "¾" }[n % 1] || "", whole = Math.floor(n) || "";
  const u = ing.unit === ing.name.toLowerCase() || ["egg", "white"].includes(ing.unit) ? "" : ` ${ing.unit}${n > 1 && !["tsp", "tbsp"].includes(ing.unit) ? "s" : ""}`;
  return `${whole}${frac}${u} · ${Math.round(grams)} ${unit}`;
};
const grocery = entries => Object.entries(ENGINE.groceries(entries)).map(([aisle, l]) => panel(aisle, l.map(i => `<label class="buy"><input type="checkbox" data-buy="${i.key}"${state.bought.includes(i.key) ? " checked" : ""}><span>${esc(i.name)}</span><small>${i.grams >= 1000 ? (i.grams / 1000).toFixed(1) + " kg" : i.grams + " g"}</small></label>`).join(""))).join("");

// ---------- category pages ----------
function guide(kind, x) {
  if (kind === "diet") return `<div class="two">${panel("Good for", `<p>${esc(x.good)}</p>`)}${panel("Avoid or get advice first", `<p>${esc(x.avoidIf)}</p>`, "amber")}${panel("Eat", list(x.eat))}${panel("Limit or skip", list(x.limit, "cross"))}</div>`;
  if (kind === "condition") {
    const ds = x.diets.map(i => DIETS.find(d => d.id === i)).filter(Boolean);
    return `<div class="two">${panel("Eat more", list(x.eat))}${panel("Avoid or limit", list(x.avoid, "cross"))}${panel("Good to know", `<p>${esc(x.tips)}</p>`)}${panel("When to see a doctor", `<p>${esc(x.doc)}</p>`, "amber")}</div>
      ${ds.length ? head("Diets that fit") + rail(ds.map(d => cat("diet", d)).join("")) : ""}`;
  }
  if (kind === "goal") return `<div class="stats"><div><small>Calories</small><b>${esc(x.energy)}</b></div><div><small>Protein a day</small><b>${esc(x.protein)}</b></div></div>
    <div class="two">${panel("Eat", list(x.eat))}${panel("Avoid", list(x.avoid, "cross"))}${panel("Movement and lifestyle", `<p>${esc(x.move)}</p>`, "wide")}</div>`;
  const day = a => `<ol class="timeline">${a.map((m, i) => `<li><small>${["Breakfast", "Lunch", "Snack", "Dinner"][i]}</small><p>${esc(m)}</p></li>`).join("")}</ol>`;
  return `<div class="two">${panel("A classic vegetarian day", day(x.veg))}${panel("A classic non-veg day", day(x.nonveg))}${panel("Smart swaps", `<p>${esc(x.swaps)}</p>`, "wide")}</div>`;
}
const weekFor = (kind, id, food) => DAYS.map((_, d) => ["b", "l", "s", "d"].map((slot, i) => {
  const pool = RULES.pick(kind, id, slot, food);
  return pool.length ? { slot, recipe: pool[(d * (pool.length > 14 ? 2 : 1) + i) % pool.length], x: 1 } : { slot };
}));

// ---------- views ----------
const views = {
  home() {
    const hr = new Date().getHours(), greet = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
    const slot = hr < 11 ? "b" : hr < 15 ? "l" : hr < 18 ? "s" : "d";
    const featured = ["vegetable-poha-with-peanuts", "rajma-chawal-with-salad", "sprouts-chaat", "palak-paneer-with-roti"][["b", "l", "s", "d"].indexOf(slot)];
    const f = RECIPE[featured] || RECIPES[0];
    let today = "";
    if (state.profile) { const p = ENGINE.dayPlan(state.profile, ui.day, state.swaps); const m = !p.blocked && p.items.find(i => i.slot === slot && i.recipe);
      if (m) today = head("Up next in your plan", "#/plan", "Open plan") + `<a class="next" href="#/r/${m.recipe.id}">${img(m.recipe)}<div><small>${m.label}</small><b>${esc(m.recipe.name)}</b><span>${m.kcal} kcal · ${m.protein} g protein</span></div></a>`; }
    return `<section class="hero">${img(f)}<div><small>${greet}</small><h1>Eat well,<br><em>the way you live.</em></h1><p>${RECIPES.length} illustrated recipes, Indian first, with diets for your goals and health.</p>
      <a class="btn" href="#/plan">${state.profile ? "See today's plan" : "Build my plan"}</a></div></section>
      ${today}
      ${head("Your goal", "#/explore/goal")}${rail(GOALS.map(x => cat("goal", x)).join(""))}
      ${head(`${SLOT_NAME[slot]} ideas`, "#/recipes")}${rail(RULES.pick("diet", "balanced", slot, state.food).slice(0, 10).map(r => card(r)).join(""))}
      ${head("For your health", "#/explore/condition")}${rail(CONDITIONS.map(x => cat("condition", x)).join(""))}
      <a class="banner ayu" href="#/ayurveda"><div><small>Ayurveda</small><b>Dinacharya and home remedies</b><span>${season(new Date()).name} routine, ${REMEDIES.length} remedy guides, medicines with cautions</span></div>${bottle("#d9b26f", "jar")}</a>
      <a class="banner watchb" href="#/watch"><div><small>Videos</small><b>Learn from good cooks</b><span>Indian, sattvic, Japanese, Chinese, Mediterranean and more</span></div><span class="play">▶</span></a>
      ${head("Popular diets", "#/explore/diet")}${rail(DIETS.filter(d => d.ev !== "none").map(x => cat("diet", x)).join(""))}
      ${head("Across India and the world", "#/explore/cuisine")}${rail(CUISINES.map(x => cat("cuisine", x)).join(""))}
      <a class="banner" href="#/skin"><div><small>Skin studio</small><b>A routine made for your skin type</b><span>Morning, night, weekly plan and Ayurveda-style care</span></div>${bottle("#f3b98a", "serum")}${bottle("#a9cfc0", "tube")}</a>
      ${DISCLAIMER}`;
  },
  explore(kind) {
    if (KINDS[kind]) ui.explore = kind;
    const k = ui.explore, [label, items] = KINDS[k];
    return `${title("Explore", label, { goal: "Pick what you want to achieve.", condition: "Food guidance alongside your doctor's care.", diet: "What each diet is, who it suits, and what to cook.", cuisine: "Eat the food you grew up with, or travel." }[k])}
      <div class="seg">${Object.entries(KINDS).map(([v, [t]]) => `<a class="${v === k ? "on" : ""}" href="#/explore/${v}">${t}</a>`).join("")}</div>
      ${[...new Set(items.map(x => x.group || x.region || ""))].map(grp => `${grp ? head(grp) : ""}<div class="cats">${items.filter(x => (x.group || x.region || "") === grp).map(x => cat(k, x)).join("")}</div>`).join("")}`;
  },
  c(kind, id) {
    const x = KINDS[kind]?.[1].find(o => o.id === id); if (!x) return views.explore();
    const c = cover(kind, id);
    const intro = { diet: x.what, condition: `Food choices that support ${x.name.toLowerCase()}.`, goal: x.how, cuisine: `Everyday ${x.name} food, balanced.` }[kind];
    const hero = `<section class="hero slim">${img(c)}<div><small>${{ diet: "Diet", condition: "Health", goal: "Goal", cuisine: "Cuisine" }[kind]}</small><h1>${esc(x.name)}</h1><p>${esc(intro)}</p>${x.ev ? ev(x.ev) : ""}</div></section>`;
    const caution = kind === "diet" && ["keto", "if", "lowfodmap", "elimination", "carnivore", "detox", "paleo", "satvik-fast"].includes(id) ? warn(esc(x.avoidIf)) : kind === "condition" ? warn(`<b>Doctor:</b> ${esc(x.doc)}`) : "";
    const has = ["b", "l", "s", "d"].some(s => RULES.pick(kind, id, s, "all").length);
    if (!has) return `${hero}${caution}${warn(id === "kidney" ? "We do not list meals for kidney disease: safe foods depend on your stage and blood reports. Please use a renal dietitian's plan." : "We do not offer meals for this diet because it is not recommended.")}${guide(kind, x)}${DISCLAIMER}`;
    let body;
    if (ui.tab === "guide") body = guide(kind, x);
    else {
      const filter = chips("food", FOODS_PREF, state.food);
      if (ui.tab === "options") {
        const slots = ["e", "b", "l", "s", "d", "n"].filter(s => RULES.pick(kind, id, s, state.food).length);
        const slot = slots.includes(ui.slot) ? ui.slot : slots[0];
        const pool = slot ? RULES.pick(kind, id, slot, state.food) : [];
        body = `${filter}${seg("slot", slots.map(s => [s, SLOT_NAME[s]]), slot)}<p class="count">${pool.length ? `${pool.length} options for ${SLOT_NAME[slot].toLowerCase()}. Tap one for quantities and method.` : "No dishes match this food preference yet."}</p><div class="rgrid">${pool.map(r => card(r)).join("")}</div>`;
      } else {
        const week = weekFor(kind, id, state.food);
        if (ui.tab === "week") {
          const meals = week[ui.day];
          const tot = meals.reduce((s, m) => s + (m.recipe?.kcal || 0), 0), prot = meals.reduce((s, m) => s + (m.recipe?.p || 0), 0);
          body = `${filter}${seg("day", DAYS.map((d, i) => [i, d]), ui.day)}<p class="count">Sample day, one serving each: <b>${tot} kcal</b>, <b>${prot} g</b> protein. Use My plan for portions sized to you.</p>
            ${meals.map(m => m.recipe ? meal(m, SLOT_NAME[m.slot]) : `<p class="count">${SLOT_NAME[m.slot]}: no match for this preference.</p>`).join("")}`;
        } else body = `${filter}<p class="count">Shopping list for the whole sample week, one person.</p>${grocery(week.flat().filter(m => m.recipe))}`;
      }
    }
    return `${hero}${caution}<div class="tabs">${[["options", "Meal options"], ["week", "7-day plan"], ["shop", "Groceries"], ["guide", "Guide"]].map(([v, t]) => `<button class="${ui.tab === v ? "on" : ""}" data-set="tab" data-v="${v}">${t}</button>`).join("")}</div>${body}${DISCLAIMER}`;
  },
  recipes() {
    return `${title("Recipe library", "What shall we cook?", `${RECIPES.length} dishes with quantities, timings and full method.`)}
      <p class="count"><a href="#/watch">▶ Cooking video channels</a></p>
      <label class="search">${icon("search")}<input id="q" type="search" placeholder="Search dish or ingredient: paneer, ragi, fish…" value="${esc(ui.q)}" aria-label="Search recipes"></label>
      ${chips("rslot", [["", "Any meal"], ...ENGINE.SLOTS.map(([k, n]) => [k, n])], ui.rslot)}
      ${chips("food", FOODS_PREF, state.food)}
      <select id="rcuisine" aria-label="Cuisine"><option value="">All cuisines</option>${CUISINES.map(c => `<option value="${c.id}"${ui.rcuisine === c.id ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
      <div id="results">${results()}</div>`;
  },
  r(id) {
    const r = RECIPE[id]; if (!r) return views.recipes();
    const n = ui.servings, fav = state.fav.includes(id);
    const pc = r.p * 4, cc = r.c * 4, fc = r.f * 9, sum = pc + cc + fc || 1;
    const ring = `conic-gradient(var(--acc) 0 ${pc / sum * 100}%,var(--sun) 0 ${(pc + cc) / sum * 100}%,var(--rose) 0)`;
    const swaps = r.keys.filter(k => SWAPS[k]);
    const similar = RECIPES.filter(o => o.id !== id && o.slots.some(s => r.slots.includes(s)) && (state.food === "all" ? o.type <= r.type : RULES.matchesFood(o, state.food)))
      .sort((a, b) => Math.abs(a.kcal - r.kcal) + Math.abs(a.p - r.p) * 8 - Math.abs(b.kcal - r.kcal) - Math.abs(b.p - r.p) * 8).slice(0, 8);
    const allergens = [["D", "Dairy"], ["G", "Gluten"], ["N", "Nuts"], ["S", "Soy"], ["E", "Egg"], ["F", "Fish"]].filter(([f]) => r.has(f)).map(a => a[1]);
    return `<figure class="dish">${img(r)}<button class="fav${fav ? " on" : ""}" data-fav="${id}" aria-pressed="${fav}" aria-label="Save recipe">${icon("heart")}</button><figcaption>Illustration</figcaption></figure>
      <header class="ph"><small>${r.slots.map(s => SLOT_NAME[s]).join(" · ")}</small><h1>${esc(r.name)}</h1><p>${dot(r)} ${r.jain ? "Jain-friendly · " : ""}${allergens.length ? "Contains " + allergens.join(", ").toLowerCase() : "No common allergens listed"}</p></header>
      <section class="macros"><div class="ring" style="background:${ring}"><span><b>${r.kcal}</b>kcal</span></div>
        <ul><li class="p"><b>${r.p} g</b>Protein</li><li class="c"><b>${r.c} g</b>Carbs</li><li class="f"><b>${r.f} g</b>Fat</li><li><b>${r.fib} g</b>Fibre</li></ul></section>
      <p class="fine">Per serving, estimated from ingredient averages.</p>
      <dl class="times"><div><dt>Prep</dt><dd>${mins(r.prep)}</dd></div><div><dt>Cook</dt><dd>${r.cook ? mins(r.cook) : "No cooking"}</dd></div>${r.wait ? `<div><dt>Soak / rest</dt><dd>${mins(r.wait)}</dd></div>` : ""}<div><dt>Total</dt><dd>${mins(r.prep + r.cook + r.wait)}</dd></div><div><dt>Level</dt><dd>${level(r)}</dd></div></dl>
      ${panel("", `<div class="shead"><h3>Ingredients</h3><div class="step"><button data-serv="-1" aria-label="Fewer servings">−</button><b>${n} serving${n > 1 ? "s" : ""}</b><button data-serv="1" aria-label="More servings">+</button></div></div>
        <ul class="ings">${r.items.map(({ key, g: grams }) => `<li><i style="background:${ING[key].color}"></i><span>${esc(ING[key].name)}</span><small>${measure(ING[key], grams * n)}</small></li>`).join("")}</ul>`)}
      ${panel("How to make it", `<ol class="steps">${r.method.map(m => `<li>${esc(m)}</li>`).join("")}</ol><p class="tip"><b>Cook's tip:</b> ${esc(r.tip)}</p><p class="fine">Steps also use everyday pantry items such as salt, oil and aromatics; check those for allergies. Bigger batches can take longer.</p>`)}
      <a class="watch" href="${yt(r.name + (state.lang === "hi" ? " recipe in Hindi" : " healthy recipe"))}" target="_blank" rel="noopener"><span>▶</span><div><b>Watch videos for this dish</b><small>Opens a YouTube search. Videos may use other ingredients.</small></div></a>
      ${swaps.length ? panel("Ingredient alternatives", swaps.map(k => `<p class="swap">${icon("swap")}<span><b>${esc(ING[k].name)}</b> → <span>${esc(SWAPS[k])}</span></span></p>`).join("") + `<p class="fine">A swap can change allergens and suitability for a diet.</p>`) : ""}
      ${head("Similar dishes to have instead")}${rail(similar.map(o => card(o)).join(""))}`;
  },
  watch() {
    return `${title("Watch and learn", "Cooking channels", "Channels by cuisine and style. Each opens on YouTube.")}
      ${CHANNELS.map(([grp, items]) => `${head(grp)}<div class="two">${items.map(([n, about]) => `<a class="watch" href="${yt(n + " healthy recipes")}" target="_blank" rel="noopener"><span>▶</span><div><b>${esc(n)}</b><small>${esc(about)}</small></div></a>`).join("")}</div>`).join("")}
      <p class="fine">These are independent channels, not part of Aahar. Not every video on them is healthy or suits your diet, so check ingredients, oil, sugar and salt.</p>`;
  },
  plan() {
    const p = state.profile || { sex: "male", age: 26, cm: 170, kg: 70, activity: "sedentary", goal: "longevity", food: "veg", cuisine: "indian", conditions: [], avoid: [] };
    const opt = (name, pairs) => `<select name="${name}">${pairs.map(([v, t]) => `<option value="${v}"${p[name] === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    const num = (name, t, min, max) => `<label>${t}<input type="number" name="${name}" min="${min}" max="${max}" value="${p[name]}" required></label>`;
    const checks = (name, pairs) => `<div class="checks">${pairs.map(([v, t]) => `<label><input type="checkbox" name="${name}" value="${v}"${(p[name] || []).includes(v) ? " checked" : ""}><span>${esc(t)}</span></label>`).join("")}</div>`;
    let out = "";
    if (state.profile) {
      const r = ENGINE.dayPlan(p, ui.day, state.swaps);
      if (r.blocked) out = warn(esc(r.blocked));
      else {
        const t = r.target, done = state.done[ui.day] || [];
        const pct = (a, b) => Math.min(100, Math.round(a / b * 100));
        out = `<section class="targets"><div><small>Daily target</small><b>${t.kcal}<em> kcal</em></b><span>Maintenance ≈ ${t.tdee}</span></div>
          <div class="bars">${[["Calories in plan", r.total.kcal, t.kcal, ""], ["Protein in plan", r.total.protein, t.protein, " g"]].map(([n, a, b, u]) => `<p><span>${n}</span><b>${a}${u} / ${b}${u}</b><i><u style="width:${pct(a, b)}%"></u></i></p>`).join("")}</div>
          <div class="mini"><span>BMI <b>${t.bmi}</b> ${ENGINE.bmiClass(t.bmi)}</span><span>Carbs <b>${t.carbs} g</b></span><span>Fat <b>${t.fat} g</b></span><span>Water <b>${t.water} L</b></span></div></section>
          ${t.notes.map(n => warn(esc(n))).join("")}
          ${seg("day", DAYS.map((d, i) => [i, d]), ui.day)}${seg("planTab", [["meals", "Meals"], ["shop", "Week groceries"]], ui.planTab)}
          ${ui.planTab === "shop" ? grocery(DAYS.flatMap((_, d) => ENGINE.dayPlan(p, d, state.swaps).items.filter(m => m.recipe)))
            : r.items.map(m => m.missing ? `<p class="count">${m.label}: no dish matches all your filters.</p>` : meal(m, m.label, { done: done.includes(m.slot), swap: m.choices > 1 })).join("")}
          ${ui.planTab === "meals" && r.proteinGap > 10 ? warn(`About ${r.proteinGap} g short on protein today. Add curd, dal, soya, paneer or ${["egg", "nonveg"].includes(p.food) ? "eggs" : "sprouts"}, as your diet allows, or swap a meal.`) : ""}`;
      }
    }
    return `${title("Personal", "My meal plan", state.profile ? "Seven days, sized to you. Swap any meal." : "Tell us about you to size portions and filter dishes.")}${out}
      <details class="panel"${state.profile ? "" : " open"}><summary>My details</summary><form id="pf">
      <label>Sex${opt("sex", [["male", "Male"], ["female", "Female"]])}</label>${num("age", "Age", 10, 100)}${num("cm", "Height (cm)", 120, 220)}${num("kg", "Weight (kg)", 30, 250)}
      <label>Activity${opt("activity", [["sedentary", "Desk job"], ["light", "Light (1–3 days)"], ["moderate", "Moderate (3–5 days)"], ["active", "Very active"]])}</label>
      <label>Goal${opt("goal", GOALS.map(x => [x.id, x.name]))}</label>
      <label>Food${opt("food", FOODS_PREF.slice(1))}</label>
      <label>Cuisine${opt("cuisine", [["indian", "All Indian"], ["world", "International"], ["any", "Everything"], ...CUISINES.map(c => [c.id, c.name])])}</label>
      <fieldset><legend>Health conditions</legend>${checks("conditions", CONDITIONS.map(c => [c.id, c.name]))}</fieldset>
      <fieldset><legend>Allergies / I don't eat</legend>${checks("avoid", [["D", "Dairy"], ["G", "Gluten"], ["N", "Nuts"], ["S", "Soy"], ["E", "Egg"], ["F", "Fish"]])}</fieldset>
      <p class="fine">With a severe allergy, always check every ingredient yourself.</p><button class="btn">Save and build my week</button></form></details>${DISCLAIMER}`;
  },
  saved() {
    const favs = state.fav.map(i => RECIPE[i]).filter(Boolean);
    return `${title("Yours", "Saved recipes")}${favs.length ? `<div class="rgrid">${favs.map(r => card(r)).join("")}</div>` : `<div class="empty">${icon("heart")}<p>Tap the heart on any recipe to keep it here.</p><a class="btn" href="#/recipes">Browse recipes</a></div>`}`;
  },
  skin() {
    const t = state.skin, s = t && SKIN[t];
    const step = ([k, v], i) => `<li>${bottle(["#a9cfc0", "#f3b98a", "#c9b8e6", "#f5d36b"][i % 4], /Sunscreen/.test(k) ? "tube" : /Treat/.test(k) ? "serum" : /Moist/.test(k) ? "jar" : "pump")}<div><small>Step ${i + 1}</small><b>${k}</b><p>${esc(v)}</p></div></li>`;
    return `${title("Skin studio", "Care that suits your skin", "Fewer, better steps. Sunscreen first.")}
      <div class="types">${Object.entries(SKIN).map(([k, v]) => `<button class="${k === t ? "on" : ""}" data-skin="${k}">${face(k)}<b>${v.name}</b></button>`).join("")}</div>
      <details class="panel"><summary>Not sure? Take the 5-question quiz</summary><form id="quiz">${QUIZ.map((q, i) => `<fieldset><legend>${esc(q.q)}</legend>${q.a.map(([txt, v]) => `<label class="radio"><input type="radio" name="q${i}" value="${v}" required> ${esc(txt)}</label>`).join("")}</fieldset>`).join("")}<button class="btn">Find my type</button></form></details>
      ${s ? `${head(`${s.name} skin`)}<p class="count">${esc(s.look)}</p>${panel("Morning", `<ol class="routine">${s.am.map(step).join("")}</ol>`, "am")}${panel("Night", `<ol class="routine">${s.pm.map(step).join("")}</ol>`, "pm")}
        ${panel("Your week (nights)", `<ul class="week">${SKIN_WEEK[t].map((v, i) => `<li><b>${DAYS[i]}</b><span>${esc(v)}</span></li>`).join("")}</ul>`)}<div class="two">${panel("Weekly extra", `<p>${esc(s.weekly)}</p>`)}${panel("Skip", `<p>${esc(s.skip)}</p>`, "amber")}</div>` : `<p class="count">Pick a skin type to see your routine.</p>`}
      ${warn("Patch test new products for a few days. Add one active at a time. No retinoids and acids on the same night. Pregnant or breastfeeding: ask your doctor before using actives.")}
      ${head("Concerns")}<div class="two">${CONCERNS.map(([n, w, c]) => panel(esc(n), `<p>${esc(w)}</p><p class="fine">${esc(c)}</p>`)).join("")}</div>
      ${head("Creams and ingredients")}<p class="fine">Examples sold in India, not endorsements. Check the current label and price.</p><div class="two">${PRODUCTS.map(([n, w, h, e], i) => `<section class="panel product">${bottle(["#a9cfc0", "#c9b8e6", "#f5d36b", "#f3b98a", "#f2a7a0"][i % 5], ["pump", "jar", "tube", "serum", "serum"][Math.min(i, 4)])}<div><h3>${esc(n)}</h3><p>${esc(w)} · ${esc(h)}</p><p class="fine">${esc(e)}</p></div></section>`).join("")}</div>
      ${head("Eat for your skin", "#/c/goal/skin", "Skin recipes")}${panel("", SKIN_FOOD.map(([a, b]) => `<p class="swap">${icon("check")}<span><b>${a}</b> · <span>${b}</span></span></p>`).join(""))}
      <a class="banner" href="#/ayurveda/mask"><div><small>Traditional care</small><b>Ayurveda-style masks and herbs</b><span>With evidence and safety labels</span></div>${bottle("#d9b26f", "jar")}</a>${DISCLAIMER}`;
  },
  ayurveda(tabArg) {
    const tabs = [["routine", "Dinacharya"], ["season", "Seasons"], ["remedy", "Remedies"], ["herb", "Medicines"], ["dosha", "Prakriti"], ["mask", "Skin & hair"]];
    const tab = tabs.some(t => t[0] === tabArg) ? tabArg : "routine";
    let body;
    if (tab === "routine") body = `<ol class="day-line">${DINCHARYA.map(d => `<li><time>${d.time}</time><div><b>${esc(d.name)}</b><small>${esc(d.sk)}</small><p>${esc(d.how)}</p>${d.care ? `<p class="care">${esc(d.care)}</p>` : ""}</div></li>`).join("")}</ol>
      ${panel("For long desk days", `<ul class="ticks">${DESK.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`)}
      ${head("Ahara: how to eat")}<div class="two">${AHARA.map(([n, t]) => panel(esc(n), `<p>${esc(t)}</p>`)).join("")}</div>`;
    if (tab === "season") { const now = season(new Date());
      body = [now, ...RITU.filter(r => r !== now)].map(r => `<section class="panel season ${r.id}${r === now ? " now" : ""}"><small>${r === now ? "Now · " : ""}${r.months}</small><h3>${r.name}</h3><p>${esc(r.feel)}</p><div class="two"><div><b>Eat</b>${list(r.eat)}</div><div><b>Avoid</b>${list(r.avoid, "cross")}</div></div><p class="fine">${esc(r.routine)}</p></section>`).join(""); }
    if (tab === "remedy") body = `<p class="count">Choose what is troubling you. Each guide says when home care is not enough.</p>${[...new Set(REMEDIES.map(r => r.group))].map(grp => `${head(grp)}<div class="tiles">${REMEDIES.filter(r => r.group === grp).map(r => `<a class="tile" href="#/remedy/${r.id}">${RECIPE[r.dishes[0]] ? img(RECIPE[r.dishes[0]]) : ""}<b>${esc(r.name)}</b></a>`).join("")}</div>`).join("")}`;
    if (tab === "herb") body = `${warn("Tablets and powders are medicines. Take the dose on the label or from a registered Ayurvedic practitioner, and tell your doctor.")}<div class="two">${HERBS.map(herbCard).join("")}</div>`;
    if (tab === "dosha") { const res = state.dosha, top = res && DOSHA[res[0].k];
      body = `<p class="count">Prakriti is a traditional idea of constitution. It is not a medical test.</p>
        ${res ? `<section class="targets"><small>Your leaning</small><div><b>${top.name}</b></div><span>${esc(top.trait)}</span><div class="bars">${res.map(x => `<p><span>${DOSHA[x.k].name}</span><b>${x.pct}%</b><i><u style="width:${x.pct}%"></u></i></p>`).join("")}</div></section>
        <div class="two">${panel("Eat", list(top.eat))}${panel("Avoid", list(top.avoid, "cross"))}${panel("Routine", `<p>${esc(top.routine)}</p>`)}${panel("Movement", `<p>${esc(top.move)}</p>`)}</div>` : ""}
        <details class="panel"${res ? "" : " open"}><summary>${res ? "Retake the quiz" : "Find your prakriti"}</summary><form id="dq">${PRAKRITI_Q.map(([q, a], i) => `<fieldset><legend>${esc(q)}</legend>${a.map((t, v) => `<label class="radio"><input type="radio" name="d${i}" value="${v}" required> ${esc(t)}</label>`).join("")}</fieldset>`).join("")}<button class="btn">See result</button></form></details>`; }
    if (tab === "mask") body = `${head("Home masks")}<div class="two">${MASKS.map(([n, who, ing, steps, care, col]) => `<section class="panel mask">${bottle(col, "jar")}<h3>${esc(n)}</h3><small>${esc(who)}</small><ul class="ticks">${ing.split("|").map(x => `<li>${esc(x)}</li>`).join("")}</ul><ol class="steps">${steps.split("|").map(x => `<li>${esc(x)}</li>`).join("")}</ol><p class="fine">${esc(care)}</p></section>`).join("")}</div>
      ${head("Herbs and oils for skin and hair")}<div class="two">${AYUR.map(([n, e, h, c]) => panel(esc(n), `${ev(e)}<p>${esc(h)}</p><p class="fine">${esc(c)}</p>`)).join("")}</div>
      ${panel("Never do this", `<ul class="cross">${NEVER.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`, "amber")}`;
    return `${title("Ayurveda", "Live in rhythm", "Daily routine, seasonal eating and traditional remedies, with honest cautions.")}
      <div class="seg">${tabs.map(([v, t]) => `<a class="${v === tab ? "on" : ""}" href="#/ayurveda/${v}">${t}</a>`).join("")}</div>${body}
      ${panel("Before you use any remedy", `<ul class="ticks">${AYU_SAFETY.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`, "amber")}${DISCLAIMER}`;
  },
  remedy(id) {
    const r = REMEDIES.find(x => x.id === id); if (!r) return views.ayurveda("remedy");
    const meds = r.meds.map(m => HERBS.find(h => h.id === m)).filter(Boolean), dishes = r.dishes.map(d => RECIPE[d]).filter(Boolean);
    return `${title(r.group, esc(r.name), esc(r.about))}${warn(`<b>See a doctor:</b> ${esc(r.doc)}`)}
      ${panel("Home care", `<ol class="steps">${r.home.map(h => `<li>${esc(h)}</li>`).join("")}</ol>`)}
      <div class="two">${panel("Eat", list(r.eat))}${panel("Avoid", list(r.avoid, "cross"))}${panel("Daily habits", `<p>${esc(r.routine)}</p>`, "wide")}</div>
      ${dishes.length ? head("What to cook") + rail(dishes.map(d => card(d)).join("")) : ""}
      ${meds.length ? `${head("Traditional medicines and herbs")}<p class="fine">Options to discuss, not all to take together. Follow the label or your practitioner for dose.</p><div class="two">${meds.map(herbCard).join("")}</div>` : ""}
      ${panel("Safety", `<ul class="ticks">${AYU_SAFETY.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join("")}</ul>`, "amber")}${DISCLAIMER}`;
  },
  about() {
    return `${title("About", "Sources and privacy")}${panel("Guidance drawn from", `<ul class="ticks">
      <li><a href="https://www.nin.res.in/dietaryguidelines/pdfjs/locale/DGI24thJune2024fin.pdf" target="_blank" rel="noopener">ICMR-NIN Dietary Guidelines for Indians, 2024</a></li>
      <li><a href="https://pubmed.ncbi.nlm.nih.gov/19582986/" target="_blank" rel="noopener">Consensus BMI cut-offs for Asian Indians, 2009</a></li>
      <li><a href="https://pubmed.ncbi.nlm.nih.gov/39814628/" target="_blank" rel="noopener">Revised definition of obesity in Asian Indians, 2025</a></li>
      <li><a href="https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf" target="_blank" rel="noopener">KDIGO 2024 kidney guideline</a></li>
      <li><a href="https://www.aad.org/skin-care-basics/skin-care-tips-dermatologists-use" target="_blank" rel="noopener">American Academy of Dermatology skin care tips</a></li>
      <li><a href="https://vikaspedia.in/health/ayush/ayurveda-1/a-healthy-daily-routine" target="_blank" rel="noopener">CCRAS / Ministry of AYUSH daily routine</a></li>
      <li><a href="https://vikaspedia.in/health/ayush/ayush-iec-material-for-frontline-workers/preventive-and-promotive-measures-in-ayush-for-healthy-living" target="_blank" rel="noopener">Ministry of AYUSH seasonal regimen</a></li>
      <li><a href="https://nccih.nih.gov/health/ashwagandha" target="_blank" rel="noopener">NCCIH: ashwagandha safety</a></li>
      <li><a href="https://pubmed.ncbi.nlm.nih.gov/35037744/" target="_blank" rel="noopener">Giloy and liver injury, Indian multicentre study</a></li>
      <li><a href="https://www.fda.gov/drugs/information-consumers-and-patients-drugs/fda-warns-about-heavy-metal-poisoning-associated-certain-unapproved-ayurvedic-drug-products" target="_blank" rel="noopener">FDA: heavy metals in some Ayurvedic products</a></li></ul>`)}
      ${panel("About the content", `<p>Recipes, guides and illustrations were made for this app. Nutrition values are estimates from typical ingredient averages. No clinician has reviewed the content. Your details are stored only on this device.</p><button class="btn ghost" id="reset">Delete my data</button>`)}`;
  },
};
function meal(m, label, o = {}) {
  const r = m.recipe;
  return `<article class="meal${o.done ? " done" : ""}"><a href="#/r/${r.id}">${img(r)}</a><a class="info" href="#/r/${r.id}"><small>${label}</small><b>${esc(r.name)}</b><span>${m.x !== 1 ? m.x + "× serving · " : ""}${Math.round(r.kcal * m.x)} kcal · ${Math.round(r.p * m.x)} g protein</span></a>
    ${"done" in o ? `<div class="act"><button data-done="${m.slot}" class="${o.done ? "on" : ""}" aria-label="Mark as eaten">${icon("check")}</button>${o.swap ? `<button data-swap="${m.slot}" aria-label="Swap this meal">${icon("swap")}</button>` : ""}</div>` : ""}</article>`;
}
// Flags medicines that clash with conditions saved in the user's plan.
function herbCard(h) {
  const clash = (state.profile?.conditions || []).filter(c => h.not.includes(c)).map(c => CONDITIONS.find(x => x.id === c).name);
  return `<section class="panel herb${clash.length ? " clash" : ""}">${bottle(/Tablet|tablet/.test(h.form) ? "#c9b8e6" : /Powder|Husk|Seeds/.test(h.form) ? "#d9b26f" : "#a9cfc0", /^(Tablet)/.test(h.form) ? "pump" : "jar")}<h3>${esc(h.name)}</h3><small>${esc(h.form)}</small>${ev(h.ev)}
    ${clash.length ? `<p class="stop">Not suitable for you: ${esc(clash.join(", "))}</p>` : ""}<p><b>Used for:</b> ${esc(h.use)}</p><p><b>Usually taken:</b> ${esc(h.how)}</p><p class="fine"><b>Cautions:</b> ${esc(h.care)}</p></section>`;
}
function results() {
  const q = ui.q.trim().toLowerCase();
  const found = RECIPES.filter(r => (!ui.rslot || r.slots.includes(ui.rslot)) && RULES.matchesFood(r, state.food) && (!ui.rcuisine || r.cuisines.includes(ui.rcuisine)) &&
    (!q || searchText(r).includes(q)));
  return `<p class="count">${found.length} recipes</p><div class="rgrid">${found.slice(0, ui.limit).map(r => card(r)).join("")}</div>${found.length > ui.limit ? `<button class="btn ghost more" data-more>Show more</button>` : ""}`;
}
// Matches English always, and the chosen language too.
function searchText(r) {
  const words = [r.name, ...r.keys.map(k => ING[k].name)];
  return [...words, ...words.map(t)].join(" ").toLowerCase();
}
// Tiny original product and face illustrations
function bottle(col, kind) {
  const body = {
    pump: `<rect x="17" y="24" width="30" height="34" rx="9" fill="${col}"/><rect x="27" y="14" width="10" height="11" fill="#6c7a74"/><path d="M24 12h20v5H24z" fill="#46524c"/>`,
    serum: `<rect x="20" y="28" width="24" height="30" rx="8" fill="${col}"/><rect x="26" y="19" width="12" height="10" fill="#46524c"/><rect x="28" y="6" width="8" height="15" rx="4" fill="#6c7a74"/>`,
    jar: `<rect x="12" y="30" width="40" height="28" rx="10" fill="${col}"/><rect x="14" y="20" width="36" height="11" rx="4" fill="#46524c"/>`,
    tube: `<path d="M19 12h26l-3 38H22z" fill="${col}"/><rect x="19" y="8" width="26" height="5" fill="#6c7a74"/><rect x="23" y="50" width="18" height="9" rx="3" fill="#46524c"/>`,
  }[kind];
  return `<svg class="bottle" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="59" rx="22" ry="3" fill="#000" opacity=".1"/>${body}<rect x="24" y="38" width="16" height="11" rx="2" fill="#fff" opacity=".75"/><path d="M22 30v22" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/></svg>`;
}
function face(type) {
  const mark = { oily: '<circle cx="23" cy="22" r="2.500" fill="#fff"/><circle cx="41" cy="22" r="2.500" fill="#fff"/><circle cx="32" cy="34" r="2" fill="#fff"/>',
    dry: '<path d="M17 37l4 2-3 3M47 37l-4 2 3 3" stroke="#a5653f" fill="none" stroke-width="1.500"/>',
    combination: '<path d="M27 17h10v20h-10z" fill="#fff" opacity=".45"/>', normal: '<circle cx="20" cy="38" r="4" fill="#ef9a8c" opacity=".5"/><circle cx="44" cy="38" r="4" fill="#ef9a8c" opacity=".5"/>',
    sensitive: '<circle cx="20" cy="38" r="6" fill="#e4685a" opacity=".55"/><circle cx="44" cy="38" r="6" fill="#e4685a" opacity=".55"/>' }[type];
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="34" r="24" fill="#eab892"/><path d="M8 32C6 4 58 4 56 32 50 18 40 15 32 14c-9 1-19 6-24 18z" fill="#3d2a22"/>${mark}<path d="M22 31q3-3 6 0M36 31q3-3 6 0M26 45q6 5 12 0" stroke="#3d2a22" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
}

const NAV = [["", "home", "Home"], ["explore", "grid", "Explore"], ["recipes", "book", "Recipes"], ["plan", "cal", "My plan"], ["skin", "drop", "Skin"], ["ayurveda", "leaf", "Ayurveda"]];
let lastRoute = "";
function render() {
  const [name = "", a, b] = location.hash.replace(/^#\/?/, "").split("/");
  const route = location.hash, fresh = route !== lastRoute;
  if (fresh) { lastRoute = route; if (name === "c") { ui.tab = "options"; ui.slot = "l"; } if (name === "r") ui.servings = 1; if (name === "recipes") ui.limit = 24; }
  const scrolls = fresh ? [] : $$(".seg,.chips").map(e => e.scrollLeft);
  main.innerHTML = (views[name || "home"] || views.home)(a, b);
  const section = { c: "explore", r: "recipes", remedy: "ayurveda", watch: "recipes" }[name] || name;
  $("#nav").innerHTML = NAV.map(([r, i, t]) => `<a href="#/${r}" class="${r === section ? "on" : ""}">${icon(i)}<span>${t}</span></a>`).join("");
  $("#back").hidden = !name;
  if (fresh) window.scrollTo(0, 0); else $$(".seg,.chips").forEach((e, i) => e.scrollLeft = scrolls[i] || 0);
  bind();
  localise();
}
function localise() {
  const next = state.lang === "en" ? "hi" : "en";
  document.documentElement.lang = state.lang;
  $("#lang").textContent = I18N.LANGS[next].short;
  $("#lang").setAttribute("aria-label", `Language: ${I18N.LANGS[next].name}`);
  document.title = t("Aahar – Diet & Skin Guide");
  [$(".top .brand"), $(".top #back"), $(".top #savedlink"), $(".top #aboutlink"), $(".top #theme"), main, $("#nav")].forEach(el => I18N.apply(el, state.lang));
}
function bind() {
  const q = $("#q"), refresh = () => { $("#results").innerHTML = results(); I18N.apply($("#results"), state.lang); };
  if (q) { q.oninput = () => { ui.q = q.value; ui.limit = 24; refresh(); }; $("#rcuisine").onchange = e => { ui.rcuisine = e.target.value; ui.limit = 24; refresh(); }; }
  const pf = $("#pf");
  if (pf) pf.onsubmit = e => { e.preventDefault(); const f = new FormData(pf);
    state.profile = { sex: f.get("sex"), age: +f.get("age"), cm: +f.get("cm"), kg: +f.get("kg"), activity: f.get("activity"), goal: f.get("goal"), food: f.get("food"), cuisine: f.get("cuisine"), conditions: f.getAll("conditions"), avoid: f.getAll("avoid") };
    state.swaps = {}; state.done = {}; save(); render(); window.scrollTo(0, 0); };
  const dq = $("#dq"); if (dq) dq.onsubmit = e => { e.preventDefault(); state.dosha = prakriti([...new FormData(dq).values()]); save(); render(); window.scrollTo(0, 0); };
  const qz = $("#quiz"); if (qz) qz.onsubmit = e => { e.preventDefault(); state.skin = ENGINE.skinType([...new FormData(qz).values()]); save(); render(); };
}
main.addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return;
  const d = t.dataset, toggle = (l, v) => l.includes(v) ? l.filter(x => x !== v) : [...l, v];
  if (d.set === "food") { state.food = d.v; ui.limit = 24; }
  else if (d.set) ui[d.set] = d.set === "day" ? +d.v : d.v;
  else if (d.fav) state.fav = toggle(state.fav, d.fav);
  else if (d.serv) ui.servings = Math.min(8, Math.max(1, ui.servings + +d.serv));
  else if (d.done) state.done[ui.day] = toggle(state.done[ui.day] || [], d.done);
  else if (d.swap) { const k = `${ui.day}:${d.swap}`; state.swaps[k] = (state.swaps[k] || 0) + 1; }
  else if (d.skin) state.skin = d.skin;
  else if ("more" in d) ui.limit += 24;
  else if (t.id === "reset") { if (!confirm(t("Delete your saved details and recipes?"))) return; try { localStorage.removeItem(KEY); localStorage.removeItem("aahar.v1"); } catch {} location.hash = "#/"; location.reload(); return; }
  else return;
  save(); render();
});
main.addEventListener("change", e => { const k = e.target.dataset.buy; if (!k) return; state.bought = e.target.checked ? [...state.bought, k] : state.bought.filter(x => x !== k); save(); });
const theme = () => document.documentElement.dataset.theme = state.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
$("#theme").innerHTML = icon("moon"); $("#savedlink").innerHTML = icon("heart"); $("#aboutlink").innerHTML = icon("info"); $("#back").innerHTML = icon("back");
$("#back").onclick = () => history.length > 1 ? history.back() : location.hash = "#/";
$("#lang").onclick = () => { state.lang = state.lang === "en" ? "hi" : "en"; save(); render(); };
$("#theme").onclick = () => { state.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; save(); theme(); };
theme(); addEventListener("hashchange", render); render();
if ("serviceWorker" in navigator && location.protocol.startsWith("http") && !/nkApp/.test(navigator.userAgent)) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
