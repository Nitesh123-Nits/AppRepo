// Aahar views and hash routing. All data stays on the device.
(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const KEY = "aahar.v1";
let state = { profile: null, seed: 0, skin: null, log: {}, theme: "" };
try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
const main = $("#main");
const day = () => new Date().toLocaleDateString("en-CA");
const list = s => `<ul>${s.split(",").map(x => `<li>${esc(x.trim())}</li>`).join("")}</ul>`;
const meals4 = a => `<ol class="day">${a.map((m, i) => `<li><b>${["Breakfast", "Lunch", "Snack", "Dinner"][i] || ""}</b><span>${esc(m.trim())}</span></li>`).join("")}</ol>`;
const dayPlan = s => s.includes("|") ? meals4(s.split("|")) : `<p>${esc(s)}</p>`;
const ev = l => `<span class="ev ev-${l}">${{ strong: "Strong evidence", moderate: "Moderate evidence", limited: "Limited / traditional", none: "Not recommended" }[l]}</span>`;
const card = (href, title, sub, extra = "") => `<a class="card" href="${href}"><h3>${esc(title)}</h3><p>${esc(sub)}</p>${extra}</a>`;
const sec = (t, body) => `<section class="box"><h2>${t}</h2>${body}</section>`;
const groups = (arr, key, render) => [...new Set(arr.map(x => x[key]))].map(k => `<h2>${esc(k)}</h2><div class="grid">${arr.filter(x => x[key] === k).map(render).join("")}</div>`).join("");
const searchBox = ph => `<input type="search" id="q" placeholder="${ph}" aria-label="${ph}">`;
const bindSearch = () => { const q = $("#q"); if (!q) return; q.oninput = () => { const v = q.value.toLowerCase();
  $$("[data-s], .grid .card").forEach(e => e.hidden = !(e.dataset.s || e.textContent).toLowerCase().includes(v)); }; };
const DISCLAIMER = `<p class="note">Educational guidance, not medical advice. It does not diagnose or treat. Check with a doctor or registered dietitian before changing your diet for any condition.</p>`;

const views = {
  home() {
    return `<div class="hero"><h1>Eat right. Care for your skin.</h1><p>Indian-first diet and skincare guide, with world cuisines.</p>
      <a class="btn" href="#/plan">${state.profile ? "Today's plan" : "Build my plan"}</a></div>
      <h2>What do you want?</h2><div class="grid tiles">${GOALS.map(x => `<a class="card tile" href="#/goal/${x.id}"><span>${x.icon}</span><h3>${esc(x.name)}</h3></a>`).join("")}</div>
      <h2>Explore</h2><div class="grid">
      ${card("#/conditions", "Diet for a health condition", `${CONDITIONS.length} guides: diabetes, PCOS, thyroid, BP, liver, digestion…`)}
      ${card("#/diets", "All diet types", `${DIETS.length} diets: keto, paleo, Mediterranean, DASH, sattvic, Jain…`)}
      ${card("#/cuisines", "Indian & world cuisines", `${CUISINES.length} regional day plans, veg and non-veg`)}
      ${card("#/foods", "Food calories & protein", `${FOODS.length} common foods`)}
      ${card("#/skin", "Skincare by skin type", "Quiz, morning and night routines, ingredients")}
      ${card("#/ayurveda", "Ayurveda-style natural care", "Traditional remedies with evidence and safety labels")}
      </div>${DISCLAIMER}`;
  },
  diets() { return `<h1>Diet types</h1>${searchBox("Search diets")}${groups(DIETS, "group", d => card(`#/diet/${d.id}`, d.name, d.what, ev(d.ev)))}`; },
  diet(id) {
    const d = DIETS.find(x => x.id === id); if (!d) return views.diets();
    return `<h1>${esc(d.name)}</h1>${ev(d.ev)}<p>${esc(d.what)}</p>
      ${sec("Good for", `<p>${esc(d.good)}</p>`)}${sec("⚠️ Avoid or get advice first", `<p>${esc(d.avoidIf)}</p>`)}
      ${sec("Eat", `<p>${esc(d.eat)}</p>`)}${sec("Limit or skip", `<p>${esc(d.limit)}</p>`)}
      ${sec("🇮🇳 Indian sample day", dayPlan(d.indian))}${sec("🌍 International sample day", dayPlan(d.global))}${DISCLAIMER}`;
  },
  conditions() { return `<h1>Diet by condition</h1>${searchBox("Search conditions")}${groups(CONDITIONS, "group", c => card(`#/condition/${c.id}`, c.name, c.eat))}`; },
  condition(id) {
    const c = CONDITIONS.find(x => x.id === id); if (!c) return views.conditions();
    const ds = c.diets.map(i => DIETS.find(d => d.id === i)).filter(Boolean);
    return `<h1>${esc(c.name)}</h1><p class="warn"><b>Doctor:</b> ${esc(c.doc)}</p>
      ${ds.length ? `<p>Diets that fit: ${ds.map(d => `<a class="chip" href="#/diet/${d.id}">${esc(d.name)}</a>`).join(" ")}</p>` : ""}
      ${sec("Eat more", list(c.eat))}${sec("Avoid or limit", `<p>${esc(c.avoid)}</p>`)}${sec("Sample day (Indian)", dayPlan(c.day))}${sec("Good to know", `<p>${esc(c.tips)}</p>`)}${DISCLAIMER}`;
  },
  goal(id) {
    const x = GOALS.find(o => o.id === id); if (!x) return views.home();
    return `<h1>${x.icon} ${esc(x.name)}</h1><p>${esc(x.how)}</p>
      <div class="stats"><div><b>${esc(x.energy)}</b><span>Calories</span></div><div><b>${esc(x.protein)}</b><span>Protein per day</span></div></div>
      ${sec("Eat", list(x.eat))}${sec("Avoid", `<p>${esc(x.avoid)}</p>`)}${sec("Sample day", dayPlan(x.day))}${sec("Lifestyle", `<p>${esc(x.move)}</p>`)}${DISCLAIMER}`;
  },
  cuisines() { return `<h1>Cuisines</h1>${searchBox("Search cuisine")}${groups(CUISINES, "region", c => card(`#/cuisine/${c.id}`, c.name, c.veg[1]))}`; },
  cuisine(id) {
    const c = CUISINES.find(x => x.id === id); if (!c) return views.cuisines();
    return `<h1>${esc(c.name)}</h1>${sec("🥦 Vegetarian day", meals4(c.veg))}${sec("🍗 Non-veg day", meals4(c.nonveg))}${sec("Smart swaps", `<p>${esc(c.swaps)}</p>`)}${DISCLAIMER}`;
  },
  foods() { return `<h1>Foods</h1><p class="note">Approximate values; recipes and portions vary.</p>${searchBox("Search food")}<table><thead><tr><th>Food</th><th>kcal</th><th>Protein</th></tr></thead><tbody>
    ${FOODS.map(f => `<tr data-s="${esc(f.name)}"><td>${esc(f.name)}<small>${esc(f.portion)}</small></td><td>${f.kcal}</td><td>${f.protein} g</td></tr>`).join("")}</tbody></table>`; },
  plan() {
    const p = state.profile || { sex: "male", age: 26, cm: 170, kg: 70, activity: "sedentary", goal: "longevity", food: "veg", cuisine: "i", conditions: [], avoid: [] };
    const opt = (name, pairs) => `<select name="${name}">${pairs.map(([v, t]) => `<option value="${v}"${p[name] === v ? " selected" : ""}>${t}</option>`).join("")}</select>`;
    const num = (name, t, min, max) => `<label>${t}<input type="number" name="${name}" min="${min}" max="${max}" value="${p[name]}" required></label>`;
    const checks = (name, pairs) => `<div class="checks">${pairs.map(([v, t]) => `<label><input type="checkbox" name="${name}" value="${v}"${(p[name] || []).includes(v) ? " checked" : ""}> ${esc(t)}</label>`).join("")}</div>`;
    let out = "";
    if (state.profile) {
      const r = ENGINE.plan(p, MEALS, state.seed);
      if (r.blocked) out = `<p class="warn">${esc(r.blocked)}</p>`;
      else {
        const t = r.target, done = state.log[day()] || [];
        out = `<div class="stats"><div><b>${t.bmi}</b><span>BMI · ${ENGINE.bmiClass(t.bmi, p.cuisine === "w" ? "intl" : "asian")}</span></div><div><b>${t.kcal}</b><span>kcal target</span></div><div><b>${t.protein} g</b><span>protein</span></div><div><b>${t.water} L</b><span>water</span></div></div>
          <p class="note">Carbs ≈ ${t.carbs} g · fat ≈ ${t.fat} g · maintenance ≈ ${t.tdee} kcal</p>${t.notes.map(n => `<p class="warn">${esc(n)}</p>`).join("")}
          <h2>Today's meals</h2>${r.items.map((m, i) => m.missing ? `<div class="box">${m.label}: no match for your filters. Try "Any cuisine".</div>` :
            `<label class="box meal"><input type="checkbox" data-meal="${i}"${done.includes(i) ? " checked" : ""}><span><small>${m.label}</small><b>${esc(m.name)}</b><small>${m.x}× (${esc(m.portion)}) · ${m.kcal} kcal · ${m.protein} g protein</small></span></label>`).join("")}
          <p>Plan total: <b>${r.total.kcal} kcal</b>, <b>${r.total.protein} g</b> protein.${r.proteinGap > 10 ? ` About ${r.proteinGap} g short on protein: add curd, dal, paneer, soya or ${["egg", "nonveg"].includes(p.food) ? "eggs" : "sprouts"}, as your diet allows.` : ""}</p>
          <button class="btn" id="shuffle">Shuffle meals</button>`;
      }
    }
    return `<h1>My plan</h1>${out}<details class="box"${state.profile ? "" : " open"}><summary>My details</summary><form id="pf">
      <label>Sex${opt("sex", [["male", "Male"], ["female", "Female"]])}</label>${num("age", "Age", 10, 100)}${num("cm", "Height (cm)", 120, 220)}${num("kg", "Weight (kg)", 30, 250)}
      <label>Activity${opt("activity", [["sedentary", "Desk job"], ["light", "Light (1–3 days)"], ["moderate", "Moderate (3–5 days)"], ["active", "Very active"]])}</label>
      <label>Goal${opt("goal", GOALS.map(x => [x.id, x.name]))}</label>
      <label>Food${opt("food", [["veg", "Vegetarian"], ["egg", "Eggetarian"], ["nonveg", "Non-vegetarian"], ["vegan", "Vegan"], ["jain", "Jain"]])}</label>
      <label>Cuisine${opt("cuisine", [["i", "Indian"], ["w", "International"], ["any", "Any cuisine"]])}</label>
      <fieldset><legend>Conditions</legend>${checks("conditions", CONDITIONS.filter(c => ["diabetes", "type1", "htn", "heart", "gout", "celiac", "lactose", "kidney", "pregnancy"].includes(c.id)).map(c => [c.id, c.name]))}</fieldset>
      <fieldset><legend>I don't eat (allergy)</legend>${checks("avoid", [["d", "Dairy"], ["g", "Gluten"], ["n", "Nuts"], ["s", "Soy"], ["f", "Fish"]])}</fieldset>
      <p class="note">Severe allergy? Always check ingredients yourself.</p><button class="btn">Save & build plan</button></form></details>${DISCLAIMER}`;
  },
  skin() {
    const t = state.skin;
    const steps = a => `<ol class="day">${a.map(([k, v]) => `<li><b>${k}</b><span>${esc(v)}</span></li>`).join("")}</ol>`;
    const s = t && SKIN[t];
    return `<h1>Skincare</h1><div class="chips">${Object.entries(SKIN).map(([k, v]) => `<button class="chip${k === t ? " on" : ""}" data-skin="${k}">${v.name}</button>`).join("")}</div>
      <details class="box"><summary>Not sure? Take the 5-question quiz</summary><form id="quiz">${QUIZ.map((q, i) => `<fieldset><legend>${esc(q.q)}</legend>${q.a.map(([txt, v]) => `<label class="radio"><input type="radio" name="q${i}" value="${v}" required> ${esc(txt)}</label>`).join("")}</fieldset>`).join("")}<button class="btn">Find my type</button></form></details>
      ${s ? `<h2>${s.name} skin</h2><p>${esc(s.look)}</p>${sec("☀️ Morning", steps(s.am))}${sec("🌙 Night", steps(s.pm))}${sec("Weekly", `<p>${esc(s.weekly)}</p>`)}${sec("Skip", `<p>${esc(s.skip)}</p>`)}` : `<p>Pick a skin type to see your routine.</p>`}
      <p class="note">Patch test new products for a few days. Add one active at a time. Don't use retinoids and acids on the same night. Pregnant or breastfeeding: ask your doctor before using actives.</p>
      <h2>Concerns</h2>${CONCERNS.map(([n, w, c]) => `<div class="box"><h3>${esc(n)}</h3><p>${esc(w)}</p><p class="note">${esc(c)}</p></div>`).join("")}
      <h2>Creams & ingredients</h2><p class="note">Examples sold in India, not endorsements. Check the current label and price.</p>${PRODUCTS.map(([n, w, h, e]) => `<div class="box"><h3>${esc(n)}</h3><p>${esc(w)} · ${esc(h)}</p><p class="note">${esc(e)}</p></div>`).join("")}${DISCLAIMER}`;
  },
  ayurveda() {
    return `<h1>Ayurveda-style care</h1><p>Traditional practices, to use alongside sunscreen and moisturiser. Most have little clinical evidence.</p>
      ${sec("By constitution (traditional idea)", AYUR_DOSHA.map(([n, v]) => `<p><b>${esc(n)}:</b> ${esc(v)}</p>`).join(""))}
      ${AYUR.map(([n, e, h, c]) => `<div class="box"><h3>${esc(n)}</h3>${ev(e)}<p>${esc(h)}</p><p class="note">⚠️ ${esc(c)}</p></div>`).join("")}
      ${sec("🚫 Never do this", `<ul>${NEVER.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`)}${DISCLAIMER}`;
  },
  about() {
    return `<h1>Sources & privacy</h1><ul>
      <li><a href="https://www.nin.res.in/dietaryguidelines/pdfjs/locale/DGI24thJune2024fin.pdf" target="_blank" rel="noopener">ICMR-NIN Dietary Guidelines for Indians, 2024</a></li>
      <li><a href="https://pubmed.ncbi.nlm.nih.gov/19582986/" target="_blank" rel="noopener">Consensus BMI cut-offs for Asian Indians, 2009</a></li>
      <li><a href="https://pubmed.ncbi.nlm.nih.gov/39814628/" target="_blank" rel="noopener">Revised definition of obesity in Asian Indians, 2025</a></li>
      <li><a href="https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf" target="_blank" rel="noopener">KDIGO 2024 kidney guideline</a></li>
      <li><a href="https://www.aad.org/skin-care-basics/skin-care-tips-dermatologists-use" target="_blank" rel="noopener">American Academy of Dermatology skin care tips</a></li></ul>
      <p>Guides are summaries written for this app and have not been reviewed by a clinician. Your details are stored only on this device.</p>
      <button class="btn" id="reset">Delete my data</button>`;
  },
};

const NAV = [["", "🏠", "Home"], ["plan", "🍽️", "My plan"], ["diets", "🥗", "Diets"], ["conditions", "🩺", "Health"], ["skin", "✨", "Skin"]];
function render(keepScroll) {
  const [name = "", id] = location.hash.replace(/^#\/?/, "").split("/");
  main.innerHTML = (views[name || "home"] || views.home)(id);
  $("#nav").innerHTML = NAV.map(([r, i, t]) => `<a href="#/${r}" class="${r === name ? "on" : ""}"><span>${i}</span>${t}</a>`).join("");
  if (!keepScroll) window.scrollTo(0, 0);
  bindSearch();
  const pf = $("#pf");
  if (pf) pf.onsubmit = e => { e.preventDefault(); const f = new FormData(pf);
    state.profile = { sex: f.get("sex"), age: +f.get("age"), cm: +f.get("cm"), kg: +f.get("kg"), activity: f.get("activity"), goal: f.get("goal"), food: f.get("food"), cuisine: f.get("cuisine"), conditions: f.getAll("conditions"), avoid: f.getAll("avoid") };
    state.log = {}; save(); render(); };
  const sh = $("#shuffle"); if (sh) sh.onclick = () => { state.seed++; delete state.log[day()]; save(); render(true); };
  $$("[data-meal]").forEach(c => c.onchange = () => { const d = day(), set = new Set(state.log[d]); c.checked ? set.add(+c.dataset.meal) : set.delete(+c.dataset.meal); state.log = { [d]: [...set] }; save(); });
  $$("[data-skin]").forEach(b => b.onclick = () => { state.skin = b.dataset.skin; save(); render(true); });
  const qz = $("#quiz"); if (qz) qz.onsubmit = e => { e.preventDefault(); state.skin = ENGINE.skinType([...new FormData(qz).values()]); save(); render(); };
  const rs = $("#reset"); if (rs) rs.onclick = () => { if (confirm("Delete your saved details?")) { try { localStorage.removeItem(KEY); } catch {} location.hash = "#/"; location.reload(); } };
}
const theme = () => document.documentElement.dataset.theme = state.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
$("#theme").onclick = () => { state.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; save(); theme(); };
theme(); addEventListener("hashchange", () => render()); render();
if ("serviceWorker" in navigator && location.protocol.startsWith("http") && !/nkApp/.test(navigator.userAgent)) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
