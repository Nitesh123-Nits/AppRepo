// Kamai UI. Routes: #/ · #/ideas?mode=&max= · #/idea/<id> · #/match · #/jobs · #/job/<id> · #/guide/<tab> · #/saved
(() => {
  const C = Core, D = DATA, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const WEB = "https://nitesh123-nits.github.io/AppRepo/kamai/";
  const ideaBy = new Map(D.ideas.map(i => [i.id, i])), jobBy = new Map(D.jobs.map(j => [j.id, j]));
  const LADDER = [0, 5000, 10000, 25000, 50000, 100000, 200000, 500000, 1000000, 2500000, 5000000];
  const RISK = { 1: "Low", 2: "Medium", 3: "High" }, TYPE = { gov: "Government", private: "Private", trade: "Skilled trade" };
  const main = $("#main"), top = $("#top"), nav = $("#nav"), toastEl = $("#toast");

  // ---------- Saved state (this device only) ----------
  const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem("kamai." + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("kamai." + k, JSON.stringify(v)); } catch { /* storage blocked: the session still works */ } } };
  let saved = C.cleanSaved(LS.get("saved", null), D.ideas, D.jobs);
  const start = { step: 3, mode: "side", ...LS.get("start", {}) }; if (!(start.step in LADDER)) start.step = 3; if (!(start.mode in D.MODES)) start.mode = "side";
  const answers = { money: 50000, hours: 20, mode: "", place: "", risk: 2, skills: [], who: "", ...LS.get("answers", {}) };
  const isSaved = (kind, id) => saved[kind].includes(id);
  function toggleSave(kind, id) { saved[kind] = isSaved(kind, id) ? saved[kind].filter(x => x !== id) : [id, ...saved[kind]]; LS.set("saved", saved); toast(isSaved(kind, id) ? "Saved" : "Removed from saved"); }

  let toastT; function toast(m) { toastEl.textContent = m; toastEl.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("show"), 2000); }
  async function share(title, text, hash) {
    const url = WEB + hash, cap = window.Capacitor;
    try {
      if (cap?.isNativePlatform?.() && cap.Plugins?.Share) return void await cap.Plugins.Share.share({ title, text, url });
      if (navigator.share) return void await navigator.share({ title, text, url });
    } catch (e) { if (/abort|cancel/i.test(e.name + e.message)) return; }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); toast("Link copied"); } catch { toast("Sharing is not available here"); }
  }

  // ---------- Shell ----------
  const NAV = [["", "Home", "home"], ["ideas", "Ideas", "ideas"], ["jobs", "Jobs", "jobs"], ["guide", "Guide", "guide"], ["saved", "Saved", "saved"]];
  function shell(on, title, tools = "") {
    top.innerHTML = `${title ? `<button class="ib" id="back" aria-label="Back">${Icons("back")}</button><strong class="ttl">${esc(title)}</strong>` : `<a class="brand" href="#/"><b>Kamai</b><span>Business and income ideas for India</span></a>`}<span class="tools">${tools}<button class="ib" id="theme" aria-label="Change light or dark theme">${Icons("theme")}</button></span>`;
    nav.innerHTML = NAV.map(([h, l, i]) => `<a href="#/${h}"${h === on ? ' class="on" aria-current="page"' : ""}>${Icons(i)}<span>${l}</span></a>`).join("");
    if (title) $("#back").onclick = () => trail.length > 1 ? history.back() : (location.hash = "#/" + on);
    $("#theme").onclick = () => { const r = document.documentElement, t = r.dataset.theme === "dark" ? "light" : "dark"; r.dataset.theme = t; try { localStorage.setItem("kamai.theme", t); } catch { } };
    document.title = title ? `${title} – Kamai` : "Kamai – Business and income ideas for India";
  }
  const saveBtn = (kind, id) => `<button class="ib save${isSaved(kind, id) ? " on" : ""}" data-save="${kind}:${id}" aria-pressed="${isSaved(kind, id)}" aria-label="Save">${Icons("saved")}</button>`;
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-save]"); if (!b) return; e.preventDefault();
    const [k, id] = b.dataset.save.split(":"); toggleSave(k, id);
    $$(`[data-save="${b.dataset.save}"]`).forEach(x => { x.classList.toggle("on", isSaved(k, id)); x.setAttribute("aria-pressed", isSaved(k, id)); });
    if (location.hash.startsWith("#/saved")) render();
  });

  // ---------- Pieces ----------
  const ideaRow = (i, note = "") => `<li class="row"><a href="#/idea/${i.id}"><span class="ic">${Icons(i.sector)}</span><span class="mid"><b>${esc(i.name)}</b><span class="rates"><span><i>Start</i> ${C.range(i.cost)}</span><span class="earn"><i>Earn</i> ${C.range(i.income)}<small>/month</small></span></span>${note ? `<span class="note">${note}</span>` : ""}</span></a>${saveBtn("ideas", i.id)}</li>`;
  const jobRow = j => `<li class="row"><a href="#/job/${j.id}"><span class="ic">${Icons(j.sector)}</span><span class="mid"><b>${esc(j.name)}</b><span class="rates"><span>${esc(D.QUALS[j.qual])}</span><span class="earn"><i>Start at</i> ${C.range(j.pay)}<small>/month</small></span></span></span></a>${saveBtn("jobs", j.id)}</li>`;
  const list = (rows) => `<ul class="list">${rows.join("")}</ul>`;
  const sel = (name, label, opts, val) => `<label class="sel${val ? " on" : ""}"><span class="vh">${label}</span><select name="${name}"><option value="">${label}</option>${opts.map(([v, l]) => `<option value="${v}"${String(val ?? "") === String(v) ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  const ext = (url, label) => `<a class="ext" href="${url}" target="_blank" rel="noopener">${label} ${Icons("out")}</a>`;
  const bullets = xs => `<ul class="dots">${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const host = u => new URL(u).hostname.replace(/^www\./, "");

  // ---------- Home ----------
  function home() {
    shell("");
    const today = D.ideas[C.dayIndex(D.ideas.length)];
    main.innerHTML = `<section class="hero"><h1>How much can you start with?</h1>
        <div class="amt"><output id="amt" for="money"></output><input type="range" id="money" min="0" max="${LADDER.length - 1}" step="1" value="${start.step}" aria-label="Money you can start with"></div>
        <div class="seg" role="group" aria-label="Type of income">${Object.entries(D.MODES).map(([k, l]) => `<button data-mode="${k}">${l}</button>`).join("")}</div>
      </section>
      <section><div class="sh"><h2 id="fitH" aria-live="polite"></h2><a id="fitAll" href="#/ideas">See all</a></div><div id="fit"></div></section>
      <a class="banner" href="#/match"><span><b>Not sure what suits you?</b><span>Answer seven short questions about your time, skills and risk.</span></span>${Icons("next")}</a>
      <section><div class="sh"><h2>Looking for a permanent job?</h2><a href="#/jobs">See all ${D.jobs.length}</a></div>
        <div class="quals">${[["10", "After Class 10"], ["iti", "After ITI"], ["12", "After Class 12"], ["grad", "After graduation"]].map(([q, l]) => `<a href="#/jobs?qual=${q}"><b>${l}</b><span>${C.filterJobs(D.jobs, { qual: q }).length} career paths</span></a>`).join("")}</div></section>
      <section><h2>Browse by sector</h2><div class="sectors">${Object.entries(D.SECTORS).map(([k, l]) => `<a href="#/ideas?sector=${k}">${Icons(k)}<b>${l}</b><span>${D.ideas.filter(i => i.sector === k).length}</span></a>`).join("")}</div></section>
      <section><h2>Good for</h2><div class="pills">${Object.entries(D.WHO).map(([k, l]) => `<a href="#/ideas?who=${k}">${l}</a>`).join("")}<a href="#/ideas?place=home">Working from home</a><a href="#/ideas?risk=1">Low risk</a><a href="#/ideas?sort=fast">Quick to start</a></div></section>
      <section><h2>Idea of the day</h2>${list([ideaRow(today, esc(today.what))])}</section>
      <a class="banner warn" href="#/guide/scams"><span><b>Before you pay anyone for "work"</b><span>Eight common frauds, and what to do if you are caught in one.</span></span>${Icons("next")}</a>
      <p class="fine">All costs and incomes are planning estimates, not promises. Prices differ by city. Check local rates before you spend.</p>`;
    const paint = () => {
      const max = LADDER[start.step], f = { mode: start.mode, max }, all = C.match(D.ideas, { money: max, mode: start.mode, risk: 2, hours: start.mode === "side" ? 25 : 0 });
      $("#amt").textContent = start.step === LADDER.length - 1 ? "₹50 lakh+" : max ? C.full(max) : "₹0";
      $("#money").style.setProperty("--p", start.step / (LADDER.length - 1) * 100 + "%"); $("#money").setAttribute("aria-valuetext", C.full(max));
      $$("[data-mode]").forEach(b => { b.classList.toggle("on", b.dataset.mode === start.mode); b.setAttribute("aria-pressed", b.dataset.mode === start.mode); });
      // Show variety: at most one idea per sector in the short list.
      const seen = new Set(), pick = all.filter(m => !seen.has(m.idea.sector) && seen.add(m.idea.sector)).slice(0, 5);
      $("#fitH").textContent = `${all.length} idea${all.length === 1 ? "" : "s"} you can begin`; $("#fitAll").href = `#/ideas?mode=${f.mode}&max=${max}`;
      $("#fit").innerHTML = list(pick.map(m => ideaRow(m.idea)));
    };
    $("#money").oninput = e => { start.step = +e.target.value; paint(); LS.set("start", start); };
    $$("[data-mode]").forEach(b => b.onclick = () => { start.mode = b.dataset.mode; paint(); LS.set("start", start); });
    paint();
  }

  // ---------- Lists with filters kept in the address ----------
  function listPage({ route, title, intro, fields, run, row, noun }) {
    const f = Object.fromEntries(new URLSearchParams(location.hash.split("?")[1] || ""));
    main.innerHTML = `<h1 class="ph">${title}</h1><p class="lead">${intro}</p>
      <form class="filters" role="search"><label class="search">${Icons("search")}<span class="vh">Search</span><input type="search" name="q" placeholder="Search ${noun}s" value="${esc(f.q || "")}" autocomplete="off"></label><div class="sels">${fields.map(([n, l, o]) => sel(n, l, o, f[n])).join("")}</div></form>
      <div class="sh"><p id="count" aria-live="polite"></p><button class="link" id="clear" type="button">Clear filters</button></div><div id="out"></div>`;
    const form = $("form"), paint = () => {
      const rows = run(f); $("#count").textContent = `${rows.length} ${noun}${rows.length === 1 ? "" : "s"}`;
      $("#out").innerHTML = rows.length ? list(rows.map(r => row(r))) : `<div class="empty"><b>Nothing matches all these filters.</b><p>Remove one filter, or clear them and search by a simple word such as "food" or "bank".</p></div>`;
      $("#clear").hidden = !Object.values(f).some(Boolean);
      $$(".sel").forEach(s => s.classList.toggle("on", !!$("select", s).value));
    };
    const read = () => {
      for (const k of Object.keys(f)) delete f[k];
      for (const [k, v] of new FormData(form)) if (String(v).trim()) f[k] = String(v).trim();
      const q = new URLSearchParams(f).toString(), h = `#/${route}${q ? "?" + q : ""}`; history.replaceState(null, "", h); trail[trail.length - 1] = h; paint();
    };
    form.oninput = read; form.onsubmit = e => { e.preventDefault(); document.activeElement.blur(); };
    $("#clear").onclick = () => { $("[name=q]").value = ""; $$("select", form).forEach(s => s.value = ""); read(); }; paint();
  }
  const pairs = o => Object.entries(o);
  function ideas() {
    shell("ideas");
    listPage({ route: "ideas", title: "Business and income ideas", intro: `${D.ideas.length} ideas from ₹0 to ₹50 lakh, each with a budget, sample month and first steps.`, noun: "idea", row: i => ideaRow(i),
      fields: [["mode", "Type", pairs(D.MODES)], ["max", "Money I have", LADDER.map(n => [n, n ? "Up to " + C.money(n) : "No money"])], ["sector", "Sector", pairs(D.SECTORS)], ["place", "Where", pairs(D.PLACES)], ["hours", "Time a week", [[10, "Up to 10 hours"], [20, "Up to 20 hours"], [40, "Up to 40 hours"]]], ["risk", "Risk", [[1, "Low only"], [2, "Low or medium"]]], ["who", "Good for", pairs(D.WHO)], ["sort", "Sort by", [["cost", "Lowest cost"], ["income", "Highest sample income"], ["fast", "Fastest to start"], ["name", "A to Z"]]]],
      run: f => C.sortIdeas(C.filterIdeas(D.ideas, f), f.sort) });
  }
  function jobs() {
    shell("jobs");
    listPage({ route: "jobs", title: "Permanent jobs and careers", intro: `${D.jobs.length} career paths in government, private companies and skilled trades, with the route to enter each.`, noun: "career path", row: jobRow,
      fields: [["qual", "I have passed", C.QORDER.map(q => [q, D.QUALS[q]])], ["type", "Type", pairs(TYPE)], ["sector", "Field", pairs(D.JOBSECTORS)]], run: f => C.filterJobs(D.jobs, f) });
  }

  // ---------- Idea ----------
  function idea(id) {
    const i = ideaBy.get(id); if (!i) return missing("ideas");
    shell("ideas", i.name, saveBtn("ideas", id) + `<button class="ib" id="share" aria-label="Share">${Icons("share")}</button>`);
    const t = C.total(i), u = { ...i.unit }, schemes = C.schemesFor(i).map(s => D.SCHEMES.find(x => x.id === s));
    main.innerHTML = `<article><header class="head"><h1>${esc(i.name)}</h1><p>${esc(i.what)}</p><p class="tags">${[D.SECTORS[i.sector], ...i.modes.map(m => D.MODES[m]), ...i.place.map(p => D.PLACES[p])].map(x => `<span>${x}</span>`).join("")}</p></header>
      <dl class="board"><div><dt>Money to start</dt><dd>${C.range(i.cost)}</dd></div><div><dt>Monthly profit once settled</dt><dd class="g">${C.range(i.income)}</dd></div><div><dt>Time</dt><dd>${i.hours[0]}–${i.hours[1]} hrs/week</dd></div><div><dt>Ready in about</dt><dd>${i.setup < 9 ? `${i.setup} week${i.setup > 1 ? "s" : ""}` : `${Math.round(i.setup / 4.3)} months`}</dd></div><div><dt>Risk</dt><dd>${RISK[i.risk]}</dd></div><div><dt>Skills used</dt><dd class="sm">${i.skills.map(s => D.SKILLS[s]).join(", ")}</dd></div></dl>
      <section><h2>Why it can work</h2><p>${esc(i.why)}</p>${i.who.length ? `<p class="mut">Often suits: ${i.who.map(w => D.WHO[w].toLowerCase()).join(", ")}.</p>` : ""}</section>
      <section><h2>Where the starting money goes</h2><table class="tb"><tbody>${i.budget.map(([n, v]) => `<tr><td>${esc(n)}</td><td>${C.full(v)}</td></tr>`).join("")}</tbody><tfoot><tr><td>Sample budget</td><td>${C.full(t)}</td></tr></tfoot></table></section>
      <section><h2>What one month could look like</h2><p class="mut">Change the numbers to match your area. Try cutting sales by 30% to see a bad month.</p>
        <div class="calc">${[["price", `Price of one ${u.name}`, "₹"], ["vc", `Direct cost of one ${u.name}`, "₹"], ["qty", "Sold in a month", ""], ["fixed", "Rent, wages and other monthly costs", "₹"]].map(([k, l, p]) => `<label><span>${esc(l)}</span><span class="num">${p}<input type="number" inputmode="decimal" min="0" step="any" name="${k}" value="${u[k]}"></span></label>`).join("")}</div>
        <div class="res" aria-live="polite" id="res"></div><button class="link" id="reset" type="button">Reset numbers</button></section>
      <section><h2>How to start</h2><ol class="steps">${i.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol></section>
      <section><h2>Your first customers</h2><p>${esc(i.first)}</p></section>
      <section><h2>Licences and paperwork</h2><ul class="lic">${i.lic.map(k => D.LICENCES[k]).map(l => `<li><b>${l.name}</b><span>${l.note}</span>${l.link ? ext(l.link, host(l.link)) : ""}</li>`).join("")}</ul></section>
      <section><h2>Mistakes that hurt</h2>${bullets(i.risks)}</section>
      <section><h2>How to grow it</h2><p>${esc(i.grow)}</p></section>
      ${schemes.length ? `<section><h2>Government money help to check</h2>${schemes.map(schemeCard).join("")}</section>` : ""}
      <section><h2>Similar ideas</h2>${list(C.similar(D.ideas, i).map(x => ideaRow(x)))}</section>
      <p class="fine">Figures are planning estimates for a small, well-run set-up. Your result can be lower, including a loss.</p></article>`;
    $("#share").onclick = () => share(i.name, `${i.name}: ${i.what} Start with ${C.range(i.cost)}.`, `#/idea/${id}`);
    const paint = () => {
      const r = C.month(u, t);
      $("#res").innerHTML = `<div class="big ${r.profit > 0 ? "g" : "r"}"><span>${r.profit >= 0 ? "Profit in the month" : "Loss in the month"}</span><b>${C.full(Math.abs(r.profit))}</b></div>
        <p>${r.breakEven === null ? "The price is not above the direct cost, so every sale loses money." : `You need <b>${r.breakEven.toLocaleString("en-IN")}</b> sales a month to cover costs.`} ${r.payback ? `At this rate you recover ${C.full(t)} in about <b>${r.payback} month${r.payback > 1 ? "s" : ""}</b>.` : ""}</p>`;
    };
    $$(".calc input").forEach(x => x.oninput = () => { u[x.name] = Math.max(0, +x.value || 0); paint(); });
    $("#reset").onclick = () => { Object.assign(u, i.unit); $$(".calc input").forEach(x => x.value = u[x.name]); paint(); }; paint();
  }

  // ---------- Job ----------
  function job(id) {
    const j = jobBy.get(id); if (!j) return missing("jobs");
    shell("jobs", j.name, saveBtn("jobs", id) + `<button class="ib" id="share" aria-label="Share">${Icons("share")}</button>`);
    const m = n => n < 12 ? `${n} month${n > 1 ? "s" : ""}` : `${+(n / 12).toFixed(1)} year${n > 12 ? "s" : ""}`;
    main.innerHTML = `<article><header class="head"><h1>${esc(j.name)}</h1><p>${esc(j.what)}</p><p class="tags"><span>${D.JOBSECTORS[j.sector]}</span><span>${TYPE[j.type]}</span></p></header>
      <dl class="board"><div><dt>Minimum education</dt><dd>${D.QUALS[j.qual]}</dd></div><div><dt>Starting pay a month</dt><dd class="g">${C.range(j.pay)}</dd></div><div><dt>After about 7 to 10 years</dt><dd class="g">${C.range(j.later)}</dd></div><div><dt>Time to get ready</dt><dd>${j.months[1] <= 24 ? `${j.months[0]}–${j.months[1]} months` : `${m(j.months[0])} to ${m(j.months[1])}`}</dd></div></dl>
      <section><h2>What to know</h2><p>${esc(j.why)}</p></section>
      <section><h2>How to get in</h2><ol class="steps">${j.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol></section>
      <section><h2>Where to apply</h2><p>${esc(j.where)}</p></section>
      <section><h2>Be careful</h2>${bullets(j.watch)}</section>
      <section><h2>Where it can lead</h2><p>${esc(j.grow)}</p></section>
      <section><h2>Related career paths</h2>${list(D.jobs.filter(x => x.id !== id && (x.sector === j.sector || x.qual === j.qual && x.type === j.type)).sort((a, b) => (b.sector === j.sector) - (a.sector === j.sector)).slice(0, 3).map(jobRow))}</section>
      <p class="fine">Pay ranges are estimates. Government pay depends on level, city and allowances, and is due to change with the 8th Pay Commission. Age limits and eligibility change, so always read the current official notification.</p></article>`;
    $("#share").onclick = () => share(j.name, `${j.name}: ${j.what}`, `#/job/${id}`);
  }

  // ---------- Match ----------
  const QS = [
    ["money", "How much money can you risk without trouble at home?", LADDER.map(n => [n, n ? C.money(n) : "Nothing now"])],
    ["hours", "How many hours a week can you give?", [[10, "Up to 10"], [20, "Up to 20"], [40, "Up to 40"], [70, "Full time"]]],
    ["mode", "What do you want?", [["side", "Extra income with my job"], ["full", "A full-time business"], ["online", "Online income"], ["", "Open to anything"]]],
    ["skills", "What are you good at, or happy to learn? Choose up to four.", pairs(D.SKILLS)],
    ["place", "Where would you like to work?", [...pairs(D.PLACES), ["", "Anywhere"]]],
    ["risk", "How do you feel about risk?", [[1, "Keep it safe"], [2, "Some risk is fine"], [3, "I can take a big risk"]]],
    ["who", "Does one of these describe you?", [["homemaker", "Homemaker"], ["student", "Student"], ["retired", "Retired"], ["village", "Village or small town"], ["", "None of these"]]],
  ];
  function matchPage() {
    shell("ideas", "Find what suits you");
    main.innerHTML = `<h1 class="ph">Find what suits you</h1><p class="lead">Your answers stay on this device. Change any answer and the list updates.</p>
      ${QS.map(([k, q, o]) => `<fieldset class="q" data-k="${k}"><legend>${q}</legend><div class="opts">${o.map(([v, l]) => `<button type="button" data-v="${v}">${esc(l)}</button>`).join("")}</div></fieldset>`).join("")}
      <section id="mres"><h2 aria-live="polite"></h2><div id="mout"></div></section>`;
    const on = (k, v) => k === "skills" ? answers.skills.includes(v) : String(answers[k]) === v;
    const paint = () => {
      $$(".q").forEach(q => $$("button", q).forEach(b => { const o = on(q.dataset.k, b.dataset.v); b.classList.toggle("on", o); b.setAttribute("aria-pressed", o); }));
      const res = C.match(D.ideas, answers), best = res.slice(0, 12), word = w => typeof w === "string" ? w : w.skills ? `uses ${w.skills.map(s => D.SKILLS[s].toLowerCase()).join(" and ")}` : w.place ? `works ${D.PLACES[w.place].toLowerCase()}` : `suits ${D.WHO[w.who].toLowerCase()}`;
      $("#mres h2").textContent = res.length ? `Best ${best.length} of ${res.length} that fit your limits` : "No idea fits these limits";
      $("#mout").innerHTML = res.length ? list(best.map(m => ideaRow(m.idea, esc(m.why.map(word).join("; ")) + "."))) : `<div class="empty"><p>Give a few more hours, or choose "Open to anything".</p></div>`;
    };
    main.onclick = e => {
      const b = e.target.closest(".opts button"); if (!b) return; const k = b.closest(".q").dataset.k, v = b.dataset.v;
      if (k === "skills") { if (answers.skills.includes(v)) answers.skills = answers.skills.filter(s => s !== v); else if (answers.skills.length < 4) answers.skills = [...answers.skills, v]; else return toast("Choose up to four"); }
      else answers[k] = ["money", "hours", "risk"].includes(k) ? +v : v;
      LS.set("answers", answers); paint();
    };
    paint();
  }

  // ---------- Guide ----------
  const schemeCard = s => `<div class="sch"><h3>${s.name}</h3><p class="get">${s.get}</p><p>${s.who}</p>${bullets(s.detail)}<p class="st"><b>Status:</b> ${s.status}.</p>${ext(s.link, host(s.link))}</div>`;
  const block = x => `<li><h3>${x.t}</h3>${bullets(x.p)}</li>`;
  const TABS = {
    start: ["Start right", () => `<h1 class="ph">Eight steps before you spend big</h1><ol class="blocks">${D.STEPS.map(block).join("")}</ol><h2>Words you will hear</h2><dl class="gl">${D.GLOSSARY.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>`],
    job: ["With a job", () => `<h1 class="ph">Earning on the side while employed</h1><ol class="blocks">${D.SIDE.map(block).join("")}</ol>`],
    money: ["Loans and schemes", () => `<h1 class="ph">Government loans and subsidies</h1><p class="lead">Applying is free. Nobody can "guarantee approval" for a fee. Last checked on ${D.checked}; confirm on the official site.</p>${D.SCHEMES.map(schemeCard).join("")}<p>To see central and state schemes for your own situation, use ${ext("https://www.myscheme.gov.in", "myscheme.gov.in")}</p>`],
    licences: ["Licences", () => `<h1 class="ph">Licences in plain words</h1><p class="lead">Last checked on ${D.checked}. State and city rules differ.</p><ul class="lic">${Object.values(D.LICENCES).map(l => `<li><b>${l.name}</b><span>${l.note}</span>${l.link ? ext(l.link, host(l.link)) : ""}</li>`).join("")}</ul>`],
    scams: ["Scams", () => `<h1 class="ph">Frauds that target people looking for income</h1><div class="sos"><b>Lost money online? Call 1930 at once</b><p>Then report on ${ext("https://cybercrime.gov.in", "cybercrime.gov.in")} and tell your bank. The first few hours matter most.</p></div><ol class="blocks">${D.SCAMS.map(s => `<li><h3>${s.t}</h3><p>${s.p}</p></li>`).join("")}</ol>`],
  };
  function guide(tab) {
    if (!(tab in TABS)) tab = "start"; shell("guide");
    main.innerHTML = `<nav class="tabs" aria-label="Guide sections">${pairs(TABS).map(([k, [l]]) => `<a href="#/guide/${k}"${k === tab ? ' class="on" aria-current="page"' : ""}>${l}</a>`).join("")}</nav><article class="guide">${TABS[tab][1]()}<p class="fine">General information, not legal, tax or financial advice.</p></article>`;
    const on = $(".tabs .on"); on.parentNode.scrollLeft = on.offsetLeft - 20;
  }

  // ---------- Saved and compare ----------
  function savedPage() {
    shell("saved"); const is = saved.ideas.map(i => ideaBy.get(i)), js = saved.jobs.map(j => jobBy.get(j));
    const cmp = [["Money to start", i => C.range(i.cost)], ["Monthly profit", i => C.range(i.income)], ["Sample month", i => C.full(C.month(i.unit).profit)], ["Months to recover money", i => C.month(i.unit, C.total(i)).payback], ["Hours a week", i => `${i.hours[0]}–${i.hours[1]}`], ["Ready in", i => `${i.setup} week${i.setup > 1 ? "s" : ""}`], ["Risk", i => RISK[i.risk]], ["Where", i => i.place.map(p => D.PLACES[p]).join(", ")]];
    main.innerHTML = `<h1 class="ph">Saved</h1>${!is.length && !js.length ? `<div class="empty"><b>Nothing saved yet.</b><p>Tap the bookmark on any idea or job. Save two or more ideas to compare them side by side.</p><a class="btn" href="#/ideas">Browse ideas</a></div>` : ""}
      ${is.length > 1 ? `<section><h2>Compare your ideas</h2><div class="scroll" tabindex="0"><table class="cmp"><thead><tr><th></th>${is.map(i => `<th scope="col"><a href="#/idea/${i.id}">${esc(i.name)}</a></th>`).join("")}</tr></thead><tbody>${cmp.map(([l, f]) => `<tr><th scope="row">${l}</th>${is.map(i => `<td>${f(i)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>` : ""}
      ${is.length ? `<section><h2>Ideas</h2>${list(is.map(i => ideaRow(i)))}</section>` : ""}${js.length ? `<section><h2>Jobs</h2>${list(js.map(jobRow))}</section>` : ""}`;
  }
  function missing(on) { shell(on, "Not found"); main.innerHTML = `<div class="empty"><b>This page does not exist.</b><p>The link may be old.</p><a class="btn" href="#/${on}">Go to the list</a></div>`; }

  // ---------- Router ----------
  const trail = [], ys = new Map(); let lastY = 0;
  addEventListener("scroll", () => { lastY = scrollY; }, { passive: true });
  const ROUTES = { "": home, ideas, idea, match: matchPage, jobs, job, guide, saved: savedPage };
  function render() { main.onclick = null; const [r, id] = location.hash.replace(/^#\/?/, "").split("?")[0].split("/"); (ROUTES[r] || (() => missing("")))(decodeURIComponent(id || "")); }
  function go() {
    const h = location.hash || "#/"; if (trail.length) ys.set(trail.at(-1), lastY);
    const back = trail.length > 1 && trail.at(-2) === h; back ? trail.pop() : trail.push(h);
    render(); scrollTo(0, back ? ys.get(h) || 0 : 0); lastY = scrollY;
  }
  history.scrollRestoration = "manual"; addEventListener("hashchange", go); go();

  window.Capacitor?.Plugins?.App?.addListener("backButton", () => { if (trail.length > 1) history.back(); else if (location.hash && location.hash !== "#/") location.hash = "#/"; else window.Capacitor.Plugins.App.exitApp(); });
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register("sw.js").catch(() => { });
})();
