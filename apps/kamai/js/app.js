// Kamai UI. Routes: #/ · #/ideas?mode=&max= · #/idea/<id> · #/match · #/jobs · #/job/<id> · #/guide/<tab> · #/set/<id> · #/tools/<id> · #/women/<group> · #/help?kind=&for=&state= · #/saved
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

  async function copy(text, done = "Copied") {
    try { await navigator.clipboard.writeText(text); return toast(done); } catch { /* fall through to the older way */ }
    const t = document.createElement("textarea"); t.value = text; t.style.cssText = "position:fixed;opacity:0"; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand("copy"); } catch { } t.remove(); toast(ok ? done : "Select the text to copy it");
  }
  async function shareText(title, text) {
    const cap = window.Capacitor;
    try { if (cap?.isNativePlatform?.() && cap.Plugins?.Share) return void await cap.Plugins.Share.share({ title, text }); if (navigator.share) return void await navigator.share({ title, text }); } catch (e) { if (/abort|cancel/i.test(e.name + e.message)) return; }
    copy(text);
  }

  // ---------- Shell ----------
  const NAV = [["", "Home", "home"], ["ideas", "Ideas", "ideas"], ["jobs", "Jobs", "jobs"], ["tools", "Toolkit", "tools"], ["guide", "Guide", "guide"]];
  function shell(on, title, tools = "") {
    top.innerHTML = `${title ? `<button class="ib" id="back" aria-label="Back">${Icons("back")}</button><strong class="ttl">${esc(title)}</strong>` : `<a class="brand" href="#/"><b>Kamai</b><span>Income ideas for India</span></a>`}<span class="tools">${tools}${on === "saved" || tools ? "" : `<a class="ib" href="#/saved" aria-label="Saved ideas and jobs">${Icons("saved")}</a>`}<button class="ib" id="theme" aria-label="Change light or dark theme">${Icons("theme")}</button></span>`;
    nav.innerHTML = NAV.map(([h, l, i]) => `<a href="#/${h}"${h === on ? ' class="on" aria-current="page"' : ""}>${Icons(i)}<span>${l}</span></a>`).join("");
    if (title) $("#back").onclick = () => trail.length > 1 ? history.back() : (location.hash = on === "saved" ? "#/" : "#/" + on);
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
  const ideaRow = (i, note = "") => `<li class="row"><a href="#/idea/${i.id}"><span class="ic">${Icons(i.sector)}</span><span class="mid"><b>${esc(i.name)}</b><span class="rates"><span><i>Start</i> ${C.range(i.cost)}</span><span class="earn"><i>Earn</i> ${C.range(i.income)}<small>/month</small></span></span>${i.book && !note ? `<span class="pb">Full playbook</span>` : ""}${note ? `<span class="note">${note}</span>` : ""}</span></a>${saveBtn("ideas", i.id)}</li>`;
  const jobRow = j => `<li class="row"><a href="#/job/${j.id}"><span class="ic">${Icons(j.sector)}</span><span class="mid"><b>${esc(j.name)}</b><span class="rates"><span>${esc(D.QUALS[j.qual])}</span><span class="earn"><i>Start at</i> ${C.range(j.pay)}<small>/month</small></span></span></span></a>${saveBtn("jobs", j.id)}</li>`;
  const list = (rows) => `<ul class="list">${rows.join("")}</ul>`;
  const sel = (name, label, opts, val) => `<label class="sel${val ? " on" : ""}"><span class="vh">${label}</span><select name="${name}"><option value="">${label}</option>${opts.map(([v, l]) => `<option value="${v}"${String(val ?? "") === String(v) ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  const ext = (url, label) => `<a class="ext" href="${url}" target="_blank" rel="noopener">${label} ${Icons("out")}</a>`;
  const bullets = xs => `<ul class="dots">${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const host = u => new URL(u).hostname.replace(/^www\./, "");

  // ---------- Home ----------
  function home() {
    shell("");
    const now = new Date().getMonth(), M = D.MONTHS[now], monthName = new Date().toLocaleString("en", { month: "long" });
    main.innerHTML = `<section class="hero"><h1>How much can you start with?</h1>
        <div class="amt"><output id="amt" for="money"></output><input type="range" id="money" min="0" max="${LADDER.length - 1}" step="1" value="${start.step}" aria-label="Money you can start with"></div>
        <div class="seg" role="group" aria-label="Type of income">${Object.entries(D.MODES).map(([k, l]) => `<button data-mode="${k}">${l}</button>`).join("")}</div>${Icons.bazaar}
      </section>
      <section><div class="sh"><h2 id="fitH" aria-live="polite"></h2><a id="fitAll" href="#/ideas">See all</a></div><div id="fit"></div></section>
      <a class="banner wb" href="#/women"><span><b>For women and girls</b><span>Earn from home or build a business: students, working women, homemakers, mothers, and those starting again.</span></span>${Icons("next")}</a>
      <a class="banner alt" href="#/help"><span><b>Government help and subsidies</b><span>Find loans, subsidies and free training that may fit you.</span></span>${Icons("next")}</a>
      <a class="banner alt" href="#/match"><span><b>Not sure what suits you?</b><span>Answer seven short questions about your time, skills and risk.</span></span>${Icons("next")}</a>
      <section><h2>What sells in ${monthName}</h2><p class="mon">${esc(M.now)}</p><p class="mon"><b>Get ready:</b> ${esc(M.prep)}</p>${list(M.ids.map(x => ideaRow(ideaBy.get(x))))}</section>
      <section><h2>Collections</h2><div class="sets">${D.COLLECTIONS.map(c => `<a href="#/set/${c.id}"><b>${c.name}</b><span>${c.note}</span></a>`).join("")}</div></section>
      <section><div class="sh"><h2>Toolkit</h2><a href="#/tools">See all</a></div><div class="tk">${TOOLS.slice(0, 4).map(toolLink).join("")}</div></section>
      <section><div class="sh"><h2>Looking for a permanent job?</h2><a href="#/jobs">See all ${D.jobs.length}</a></div>
        <div class="quals">${[["10", "After Class 10"], ["iti", "After ITI"], ["12", "After Class 12"], ["grad", "After graduation"]].map(([q, l]) => `<a href="#/jobs?qual=${q}"><b>${l}</b><span>${C.filterJobs(D.jobs, { qual: q }).length} career paths</span></a>`).join("")}</div></section>
      <section><h2>Browse by sector</h2><div class="sectors">${Object.entries(D.SECTORS).map(([k, l]) => `<a href="#/ideas?sector=${k}">${Icons(k)}<b>${l}</b><span>${D.ideas.filter(i => i.sector === k).length}</span></a>`).join("")}</div></section>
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
      fields: [["mode", "Type", pairs(D.MODES)], ["max", "Money I have", LADDER.map(n => [n, n ? "Up to " + C.money(n) : "No money"])], ["sector", "Sector", pairs(D.SECTORS)], ["place", "Where", pairs(D.PLACES)], ["hours", "Time a week", [[10, "Up to 10 hours"], [20, "Up to 20 hours"], [40, "Up to 40 hours"]]], ["help", "Government help", [["subsidy", "Subsidy may apply"], ["mudra", "Mudra loan"], ["pmegp", "PMEGP"], ["svanidhi", "PM SVANidhi"], ["standup", "Stand-Up India"]]], ["book", "Detail", [[1, "With full playbook"]]], ["risk", "Risk", [[1, "Low only"], [2, "Low or medium"]]], ["who", "Good for", pairs(D.WHO)], ["sort", "Sort by", [["cost", "Lowest cost"], ["income", "Highest sample income"], ["fast", "Fastest to start"], ["name", "A to Z"]]]],
      run: f => C.sortIdeas(C.filterIdeas(D.ideas, f), f.sort) });
  }
  function jobs() {
    shell("jobs");
    listPage({ route: "jobs", title: "Permanent jobs and careers", intro: `${D.jobs.length} career paths in government, private companies and skilled trades, with the route to enter each.`, noun: "career path", row: jobRow,
      fields: [["qual", "I have passed", C.QORDER.map(q => [q, D.QUALS[q]])], ["type", "Type", pairs(TYPE)], ["sector", "Field", pairs(D.JOBSECTORS)]], run: f => C.filterJobs(D.jobs, f) });
  }

  // ---------- Collection ----------
  function setPage(id) {
    const c = D.COLLECTIONS.find(x => x.id === id); if (!c) return missing("ideas"); shell("ideas", c.name);
    main.innerHTML = `<h1 class="ph">${c.name}</h1><p class="lead">${c.note}</p><section>${list(c.ids.map(x => ideaRow(ideaBy.get(x), esc(ideaBy.get(x).what))))}</section><section><h2>More collections</h2><div class="sets">${D.COLLECTIONS.filter(x => x !== c).slice(0, 4).map(x => `<a href="#/set/${x.id}"><b>${x.name}</b><span>${x.note}</span></a>`).join("")}</div></section>`;
  }

  // ---------- Idea ----------
  function yearChart(y) {
    const W = 360, H = 176, L = 8, R = 8, T = 24, B = 22, hi = Math.max(0, ...y.cash), lo = Math.min(0, ...y.cash), X = m => L + m / 12 * (W - L - R), Y = v => T + (hi - v) / (hi - lo || 1) * (H - T - B), pts = y.cash.map((v, m) => `${X(m).toFixed(1)},${Y(v).toFixed(1)}`), low = y.cash.indexOf(lo), end = y.cash[12];
    const side = low === 0 ? "start" : low > 9 ? "end" : "middle";
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Money position over 12 months, from ${C.full(y.cash[0])} to ${C.full(end)}"><path class="area" d="M${X(0)},${Y(0)} L${pts.join(" L")} L${X(12)},${Y(0)}Z"/><path class="zero" d="M${L},${Y(0)}H${W - R}"/><path class="line" d="M${pts.join(" L")}"/><circle cx="${X(low)}" cy="${Y(lo)}" r="5"/><circle cx="${X(12)}" cy="${Y(end)}" r="5"/>
      ${low < 12 ? `<text x="${X(low)}" y="${Y(0) - 8}" text-anchor="${side}">${C.money(lo)}</text>` : ""}<text x="${W - R}" y="${Y(end) - 11}" text-anchor="end">${C.money(end)}</text>${[0, 3, 6, 9, 12].map(m => `<text class="ax" x="${X(m)}" y="${H - 5}" text-anchor="${m === 0 ? "start" : m === 12 ? "end" : "middle"}">${m === 12 ? "12 months" : m || "Start"}</text>`).join("")}</svg>`;
  }
  function idea(id) {
    const i = ideaBy.get(id); if (!i) return missing("ideas");
    shell("ideas", i.name, saveBtn("ideas", id) + `<button class="ib" id="share" aria-label="Share">${Icons("share")}</button>`);
    const t = C.total(i), u = { ...i.unit }, B = i.book, schemes = C.schemesFor(i).map(s => D.SCHEMES.find(x => x.id === s));
    main.innerHTML = `<article><header class="head"><span class="wm">${Icons(i.sector)}</span><h1>${esc(i.name)}</h1><p>${esc(i.what)}</p><p class="tags">${[D.SECTORS[i.sector], ...i.modes.map(m => D.MODES[m]), ...i.place.map(p => D.PLACES[p])].map(x => `<span>${x}</span>`).join("")}</p></header>
      <dl class="board"><div><dt>Money to start</dt><dd>${C.range(i.cost)}</dd></div><div><dt>Monthly profit once settled</dt><dd class="g">${C.range(i.income)}</dd></div><div><dt>Time</dt><dd>${i.hours[0]}–${i.hours[1]} hrs/week</dd></div><div><dt>Ready in about</dt><dd>${i.setup < 9 ? `${i.setup} week${i.setup > 1 ? "s" : ""}` : `${Math.round(i.setup / 4.3)} months`}</dd></div><div><dt>Risk</dt><dd>${RISK[i.risk]}</dd></div><div><dt>Skills used</dt><dd class="sm">${i.skills.map(s => D.SKILLS[s]).join(", ")}</dd></div></dl>
      <div class="jump" role="group" aria-label="Go to a section">${[["money", "Money"], ["start", "Start"], ...(B ? [["sell", "Prices and script"]] : []), ["rules", "Licences"], ["grow", "Grow"]].map(([k, l]) => `<button data-jump="${k}">${l}</button>`).join("")}</div>
      <section><h2>Why it can work</h2><p>${esc(i.why)}</p>${i.who.some(w => w !== "women") ? `<p class="mut">Often suits: ${i.who.filter(w => w !== "women").map(w => D.WHO[w].toLowerCase()).join(", ")}.</p>` : ""}</section>
      <section id="s-money"><h2>Where the starting money goes</h2><table class="tb"><tbody>${i.budget.map(([n, v]) => `<tr><td>${esc(n)}</td><td>${C.full(v)}</td></tr>`).join("")}</tbody><tfoot><tr><td>Sample budget</td><td>${C.full(t)}</td></tr></tfoot></table></section>
      <section><h2>What one month could look like</h2><p class="mut">Change the numbers to match your area. Everything below updates.</p>
        <div class="calc">${[["price", `Price of one ${u.name}`, "₹"], ["vc", `Direct cost of one ${u.name}`, "₹"], ["qty", "Sold in a month", ""], ["fixed", "Rent, wages and other monthly costs", "₹"]].map(([k, l, p]) => `<label><span>${esc(l)}</span><span class="num">${p}<input type="number" inputmode="decimal" min="0" step="any" name="${k}" value="${u[k]}"></span></label>`).join("")}</div>
        <div class="res" aria-live="polite" id="res"></div><button class="link" id="reset" type="button">Reset numbers</button></section>
      <section><h2>Your first year</h2><div id="yr"></div></section>
      <a class="banner" href="#/tools/plan?idea=${id}"><span><b>Make my business plan</b><span>A ready plan with money needed, loan and EMI, to copy or share with a bank or family.</span></span>${Icons("next")}</a>
      <section id="s-start"><h2>How to start</h2><ol class="steps">${i.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol></section>
      <section><h2>Your first customers</h2><p>${esc(i.first)}</p></section>
      ${B ? `<section><h2>Your plan, stage by stage</h2><ol class="tl">${B.weeks.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join("")}</ol></section>
      <section id="s-sell"><h2>Price list to begin with</h2><table class="tb pr"><tbody>${B.prices.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join("")}</tbody></table></section>
      <section><h2>Message you can send</h2><blockquote>${esc(B.script)}</blockquote><button class="btn sm" data-copy>${Icons("copy")} Copy message</button></section>
      <section><h2>Where to buy and learn</h2><p>${esc(B.source)}</p></section>` : ""}
      <section id="s-rules"><h2>Licences and paperwork</h2><ul class="lic">${i.lic.map(k => D.LICENCES[k]).map(l => `<li><b>${l.name}</b><span>${l.note}</span>${l.link ? ext(l.link, host(l.link)) : ""}</li>`).join("")}</ul></section>
      <section><h2>Mistakes that hurt</h2>${bullets(i.risks)}</section>
      ${B ? `<section><h2>Questions people ask</h2><dl class="faq">${B.faq.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join("")}</dl></section>` : ""}
      <section id="s-grow"><h2>How to grow it</h2><p>${esc(i.grow)}</p></section>
      ${schemes.length ? `<section><h2>Government money help to check</h2>${schemes.map(schemeCard).join("")}</section>` : ""}
      <section><h2>Similar ideas</h2>${list(C.similar(D.ideas, i).map(x => ideaRow(x)))}</section>
      <p class="fine">Figures are planning estimates for a small, well-run set-up. Your result can be lower, including a loss.</p></article>`;
    $("#share").onclick = () => share(i.name, `${i.name}: ${i.what} Start with ${C.range(i.cost)}.`, `#/idea/${id}`);
    $$("[data-jump]").forEach(b => b.onclick = () => $("#s-" + b.dataset.jump).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
    if (B) $("[data-copy]").onclick = () => copy(B.script, "Message copied");
    const paint = () => {
      const r = C.month(u, t), sc = C.scenarios(u), top = Math.max(1, ...sc.map(s => Math.abs(s.profit))), y = C.year(u, t, i.setup);
      $("#res").innerHTML = `<div class="big ${r.profit > 0 ? "g" : "r"}"><span>${r.profit >= 0 ? "Profit in the month" : "Loss in the month"}</span><b>${C.full(Math.abs(r.profit))}</b></div>
        <p>${r.breakEven === null ? "The price is not above the direct cost, so every sale loses money." : `You need <b>${r.breakEven.toLocaleString("en-IN")}</b> sales a month to cover costs.`}</p>
        <div class="sc">${sc.map(s => `<div><span>${s.name}</span><i><u class="${s.profit < 0 ? "r" : ""}" style="width:${Math.max(1, Math.abs(s.profit) / top * 100)}%"></u></i><b class="${s.profit < 0 ? "r" : ""}">${s.profit < 0 ? "Loss " : ""}${C.full(Math.abs(s.profit))}</b></div>`).join("")}</div><p class="mut">Slow means 40% fewer sales. Good means 30% more.</p>`;
      $("#yr").innerHTML = `${yearChart(y)}<p>Sales rarely start at full speed. If yours reach the normal level by month ${y.ramp}, you should keep about <b>${C.full(Math.max(y.need, t))}</b> ready and ${y.back ? `recover it in about <b>month ${y.back}</b>` : "would <b>not recover it</b> within the first year"}.</p>`;
    };
    $$(".calc input").forEach(x => x.oninput = () => { u[x.name] = Math.max(0, +x.value || 0); paint(); });
    $("#reset").onclick = () => { Object.assign(u, i.unit); $$(".calc input").forEach(x => x.value = u[x.name]); paint(); }; paint();
  }

  // ---------- Toolkit ----------
  const TOOLS = [["plan", "Business plan maker", "Choose an idea and get a complete plan to share", "plan"], ["price", "Price calculator", "Find a selling price that covers your time, waste and fees", "tag"], ["templates", "Ready messages", "Quotation, payment reminder, agreement and more, in English and Hindi", "chat"], ["emi", "Loan EMI", "Monthly EMI and total interest", "bank"], ["quit", "Can I leave my job?", "Three checks before you resign", "exit"], ["gst", "GST calculator", "Add GST or take it out of a price", "percent"]];
  const toolLink = ([id, n, d, ic]) => `<a href="#/tools/${id}">${Icons(ic)}<span><b>${n}</b><span>${d}</span></span></a>`;
  const inp = ([k, l, pre, , post = ""], v) => `<label><span>${l}</span><span class="num">${pre}<input type="number" inputmode="decimal" min="0" step="any" name="${k}" value="${v}">${post ? `<em>${post}</em>` : ""}</span></label>`;
  const line = (l, v, c = "") => `<tr><td>${l}</td><td class="${c}">${v}</td></tr>`, big = (l, v, c = "g") => `<div class="big ${c}"><span>${l}</span><b>${v}</b></div>`;
  const CALC = {
    emi: { intro: "Take a loan only if a slow month can still pay the EMI.", f: [["p", "Loan amount", "₹", 200000], ["r", "Interest a year", "", 11, "%"], ["y", "Years to repay", "", 5]], out: v => { const e = C.emi(v.p, v.r, v.y * 12); return e ? big("EMI every month", C.full(e.emi), "") + `<table class="tb"><tbody>${line("Total interest", C.full(e.interest))}${line("Total you pay back", C.full(e.total))}</tbody></table><p class="mut">Banks may add processing fees and insurance. Ask for the full cost in writing.</p>` : "<p>Enter an amount and the years.</p>"; } },
    price: { intro: "Many small sellers forget their own time. Count it here.", f: [["material", "Material for one piece", "₹", 120], ["waste", "Waste and damage", "", 5, "%"], ["hours", "Your time for one piece", "", .5, "hours"], ["rate", "Value of one hour", "₹", 120], ["other", "Packing, delivery, power", "₹", 25], ["fee", "Marketplace or payment fee", "", 5, "%"], ["margin", "Profit you want", "", 20, "% of price"]], out: v => { const p = C.price(v); return p ? big("Sell at", C.full(p.price)) + `<table class="tb"><tbody>${line("Your full cost", C.full(p.cost))}${line("Fees at this price", C.full(p.fee))}${line("Profit on each piece", C.full(p.profit), "g")}${line("Never go below", C.full(p.least), "r")}</tbody></table><p class="mut">If the market price is lower, reduce time or material first. Do not reduce your own wage to zero.</p>` : "<p>Fees and profit together must be below 100%.</p>"; } },
    gst: { intro: "Check the correct rate for your item on the GST portal.", f: [["a", "Amount", "₹", 1000], ["r", "GST rate", "", 18, "%"]], out: v => [["Adding GST to this price", C.gst(v.a, v.r, false)], ["If this price already includes GST", C.gst(v.a, v.r, true)]].map(([l, g]) => `<h3 class="gh">${l}</h3><table class="tb"><tbody>${line("Price before GST", money2(g.base))}${line("GST", money2(g.tax))}${line("Total", `<b>${money2(g.total)}</b>`)}</tbody></table><p class="mut">Within one state, half is CGST and half is SGST.</p>`).join("") },
    quit: { intro: "Use six-month averages, not your best month.", f: [["salary", "Salary in hand, a month", "₹", 40000], ["expense", "Home expenses with EMIs, a month", "₹", 28000], ["side", "Side income after costs, a month", "₹", 15000], ["savings", "Savings you can use", "₹", 100000]], out: v => { const q = C.quit(v), ok = q.checks.filter(c => c[1]).length; return big(ok === 3 ? "All three checks passed" : `${ok} of 3 checks passed`, ok === 3 ? "Ready" : "Not yet", ok === 3 ? "g" : "r") + `<ul class="chk">${q.checks.map(([l, y, gap]) => `<li class="${y ? "y" : ""}"><b>${l}</b><span>${y ? "Yes" : `Short by ${C.full(gap)}${l.includes("saved") ? "" : " a month"}`}</span></li>`).join("")}</ul><p>${q.runway === Infinity ? "Your side income already pays your home expenses." : `If you resigned today, your savings and side income would last about <b>${Math.floor(q.runway)} month${Math.floor(q.runway) === 1 ? "" : "s"}</b>.`}</p><p class="mut">Also arrange your own health insurance first, and check your notice period.</p>`; } },
  };
  const money2 = n => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function tools(id) {
    if (!id) { shell("tools"); main.innerHTML = `<h1 class="ph">Toolkit</h1><p class="lead">Calculators and ready papers for the daily work of a small business. Your entries stay on this device.</p><div class="tk big-tk">${TOOLS.map(toolLink).join("")}</div>`; return; }
    const T = TOOLS.find(x => x[0] === id); if (!T) return missing("tools"); shell("tools", T[1]);
    if (id === "plan") return planPage(T); if (id === "templates") return templatesPage(T);
    const c = CALC[id], v = { ...Object.fromEntries(c.f.map(x => [x[0], x[3]])), ...LS.get("calc." + id, {}) };
    main.innerHTML = `<h1 class="ph">${T[1]}</h1><p class="lead">${c.intro}</p><div class="calc one">${c.f.map(x => inp(x, +v[x[0]] || 0)).join("")}</div><div class="res" aria-live="polite" id="res"></div><button class="link" id="reset" type="button">Reset numbers</button><p class="fine">A planning aid, not financial or tax advice.</p>`;
    const paint = () => $("#res").innerHTML = c.out(v), save = () => { LS.set("calc." + id, v); paint(); };
    $$(".calc input").forEach(x => x.oninput = () => { v[x.name] = Math.max(0, +x.value || 0); save(); });
    $("#reset").onclick = () => { c.f.forEach(x => v[x[0]] = x[3]); $$(".calc input").forEach(x => x.value = v[x.name]); save(); }; for (const x of c.f) v[x[0]] = +v[x[0]] || 0; paint();
  }
  function planPage(T) {
    const q = new URLSearchParams(location.hash.split("?")[1] || "").get("idea"), v = { idea: "tiffin", name: "", city: "", own: 20000, rate: 11, years: 3, ...LS.get("plan", {}) };
    if (ideaBy.has(q)) v.idea = q; if (!ideaBy.has(v.idea)) v.idea = "tiffin";
    main.innerHTML = `<h1 class="ph">${T[1]}</h1><p class="lead">Fill in five things. The plan below writes itself.</p>
      <div class="form"><label><span>Idea</span><select name="idea">${Object.entries(D.SECTORS).map(([k, l]) => `<optgroup label="${l}">${D.ideas.filter(i => i.sector === k).map(i => `<option value="${i.id}"${i.id === v.idea ? " selected" : ""}>${esc(i.name)}</option>`).join("")}</optgroup>`).join("")}</select></label>
      <label><span>Business name (optional)</span><input name="name" maxlength="60" autocomplete="off" value="${esc(v.name)}"></label><label><span>Town or area (optional)</span><input name="city" maxlength="60" autocomplete="off" value="${esc(v.city)}"></label></div>
      <div class="calc one">${[["own", "Money I can put in", "₹"], ["rate", "Loan interest a year", "", 0, "%"], ["years", "Years to repay a loan", ""]].map(x => inp(x, +v[x[0]] || 0)).join("")}</div>
      <div class="acts"><button class="btn" id="pshare">${Icons("share")} Share plan</button><button class="btn alt" id="pcopy">${Icons("copy")} Copy</button><a class="btn alt" id="popen">Open idea</a></div><pre class="paper" id="paper" tabindex="0"></pre><p class="fine">The numbers come from the sample on the idea page. Replace them with local quotes before you take the plan to a bank.</p>`;
    const text = () => C.planText(ideaBy.get(v.idea), { ...v, years: Math.max(1, v.years || 1) }, D), paint = () => { $("#paper").textContent = text(); $("#popen").href = "#/idea/" + v.idea; };
    $$("select,input", main).forEach(x => x.oninput = () => { v[x.name] = x.type === "number" ? Math.max(0, +x.value || 0) : x.value; LS.set("plan", v); paint(); });
    $("#pshare").onclick = () => shareText("Business plan", text()); $("#pcopy").onclick = () => copy(text(), "Plan copied"); paint();
  }
  function templatesPage(T) {
    let lang = LS.get("lang", "en") === "hi" ? "hi" : "en";
    const draw = () => {
      main.innerHTML = `<h1 class="ph">${T[1]}</h1><p class="lead">Copy, then replace the words in [brackets].</p><div class="opts lang" role="group" aria-label="Language">${[["en", "English"], ["hi", "हिन्दी"]].map(([k, l]) => `<button class="${k === lang ? "on" : ""}" aria-pressed="${k === lang}" data-l="${k}">${l}</button>`).join("")}</div>
        <div class="tpl">${D.TEMPLATES.map(t => `<section><h2>${t.name}</h2><p class="mut">${t.when}</p><pre class="paper" lang="${lang}">${esc(t[lang])}</pre><button class="btn sm" data-t="${t.id}">${Icons("copy")} Copy</button></section>`).join("")}</div>`;
      $$("[data-l]").forEach(b => b.onclick = () => { lang = b.dataset.l; LS.set("lang", lang); draw(); }); $$("[data-t]").forEach(b => b.onclick = () => copy(D.TEMPLATES.find(t => t.id === b.dataset.t)[lang]));
    }; draw();
  }

  // ---------- Job ----------
  function job(id) {
    const j = jobBy.get(id); if (!j) return missing("jobs");
    shell("jobs", j.name, saveBtn("jobs", id) + `<button class="ib" id="share" aria-label="Share">${Icons("share")}</button>`);
    const m = n => n < 12 ? `${n} month${n > 1 ? "s" : ""}` : `${+(n / 12).toFixed(1)} year${n > 12 ? "s" : ""}`;
    main.innerHTML = `<article><header class="head"><span class="wm">${Icons(j.sector)}</span><h1>${esc(j.name)}</h1><p>${esc(j.what)}</p><p class="tags"><span>${D.JOBSECTORS[j.sector]}</span><span>${TYPE[j.type]}</span></p></header>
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
    ["who", "Does one of these describe you?", [["women", "Woman"], ["homemaker", "Homemaker"], ["student", "Student"], ["retired", "Retired"], ["village", "Village or small town"], ["", "None of these"]]],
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
  const schemeCard = s => `<div class="sch"><h3>${s.name}</h3><p class="get">${s.get}</p>${s.w ? `<p class="wl">${s.w}</p>` : ""}<p>${s.who}</p>${bullets(s.detail)}<p class="st"><b>Status:</b> ${s.status}.</p>${ext(s.link, host(s.link))}</div>`;
  const block = x => `<li><h3>${x.t}</h3>${bullets(x.p)}</li>`;
  const TABS = {
    start: ["Start right", () => `<h1 class="ph">Eight steps before you spend big</h1><ol class="blocks">${D.STEPS.map(block).join("")}</ol><h2>Words you will hear</h2><dl class="gl">${D.GLOSSARY.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>`],
    job: ["With a job", () => `<h1 class="ph">Earning on the side while employed</h1><ol class="blocks">${D.SIDE.map(block).join("")}</ol>`],
    licences: ["Licences", () => `<h1 class="ph">Licences in plain words</h1><p class="lead">Last checked on ${D.checked}. State and city rules differ.</p><ul class="lic">${Object.values(D.LICENCES).map(l => `<li><b>${l.name}</b><span>${l.note}</span>${l.link ? ext(l.link, host(l.link)) : ""}</li>`).join("")}</ul>`],
    learn: ["Learn free", () => `<h1 class="ph">Free training and useful sites</h1><p class="lead">Official or well-known sources. None of them pays this app.</p>${D.RESOURCES.map(g => `<h2>${g.t}</h2><ul class="lic">${g.items.map(r => `<li><b>${r.name}</b><span>${r.what}</span>${ext(r.link, host(r.link))}</li>`).join("")}</ul>`).join("")}`],
    scams: ["Scams", () => `<h1 class="ph">Frauds that target people looking for income</h1><div class="sos"><b>Lost money online? Call 1930 at once</b><p>Then report on ${ext("https://cybercrime.gov.in", "cybercrime.gov.in")} and tell your bank. The first few hours matter most.</p></div><ol class="blocks">${D.SCAMS.map(s => `<li><h3>${s.t}</h3><p>${s.p}</p></li>`).join("")}</ol>`],
  };
  function guide(tab) {
    if (tab === "money") { trail.pop(); return location.replace("#/help"); }
    if (!(tab in TABS)) tab = "start"; shell("guide");
    main.innerHTML = `<nav class="tabs" aria-label="Guide sections">${pairs(TABS).flatMap(([k, [l]]) => k === "licences" ? [["help", "Government help"], [k, l]] : [[k, l]]).map(([k, l]) => `<a href="${k === "help" ? "#/help" : "#/guide/" + k}"${k === tab ? ' class="on" aria-current="page"' : ""}>${l}</a>`).join("")}</nav><article class="guide">${TABS[tab][1]()}<p class="fine">General information, not legal, tax or financial advice.</p></article>`;
    const on = $(".tabs .on"); on.parentNode.scrollLeft = on.offsetLeft - 20;
  }

  // ---------- Government help ----------
  function help() {
    shell("guide", "Government help");
    const q = Object.fromEntries(new URLSearchParams(location.hash.split("?")[1] || "")), names = [...new Set(D.STATES.map(s => s.state))], f = { kind: q.kind in D.KINDS ? q.kind : "", for: q.for === "women" ? "women" : "", state: names.includes(q.state) ? q.state : "" };
    main.innerHTML = `<h1 class="ph">Government help and subsidies</h1><p class="lead">Applying is free. Nobody can sell you an approval. Last checked on ${D.checked}; confirm on the official site before you spend.</p>
      <fieldset class="q" data-k="for"><legend>Who is it for?</legend><div class="opts"><button type="button" data-v="">Everyone</button><button type="button" data-v="women">Women</button></div></fieldset>
      <fieldset class="q" data-k="kind"><legend>What do you need?</legend><div class="opts"><button type="button" data-v="">Anything</button>${pairs(D.KINDS).map(([k, l]) => `<button type="button" data-v="${k}">${l}</button>`).join("")}</div></fieldset>
      <section><h2 id="hn" aria-live="polite"></h2><div id="hs"></div></section>
      <section><h2>Your state</h2><div class="sels">${sel("state", "All nine states listed", names.map(n => [n, n]), f.state)}</div><div id="st"></div><p class="mut">Not listed? Most states have their own schemes. Check ${ext("https://www.myscheme.gov.in", "myscheme.gov.in")} with your state, age and income.</p></section>
      <section><h2>Ideas where help may apply</h2><div class="sets"><a href="#/ideas?help=subsidy"><b>Part of the cost may be paid</b><span>${C.filterIdeas(D.ideas, { help: "subsidy" }).length} ideas that may suit PMEGP or livestock subsidies</span></a><a href="#/ideas?help=mudra"><b>Loan without collateral</b><span>${C.filterIdeas(D.ideas, { help: "mudra" }).length} ideas that may suit a Mudra loan</span></a><a href="#/ideas?help=subsidy&who=women"><b>For women, with subsidy</b><span>${C.filterIdeas(D.ideas, { help: "subsidy", who: "women" }).length} ideas</span></a></div></section>
      <section><h2>Papers to keep ready</h2>${bullets(["Aadhaar, PAN, two photos and a bank account in your own name", "Address proof, and a rent agreement if the place is rented", "Udyam registration, which is free", "A business plan with quotations. The Toolkit writes one for you", "Education, skill, category or income certificate if the scheme asks for it"])}<a class="btn" href="#/tools/plan">Make a business plan</a></section>
      <section><h2>If the bank says no</h2>${bullets(["Ask for the reason in writing and fix that one thing.", "Try the branch where you have saved for the longest time, and one more bank.", "Banks may not ask micro and small enterprises for collateral on loans up to ₹20 lakh sanctioned since 1 April 2026.", "Ask the District Industries Centre for help. It costs nothing."])}</section>`;
    const paint = () => {
      $$(".q").forEach(x => $$("button", x).forEach(b => { const o = f[x.dataset.k] === b.dataset.v; b.classList.toggle("on", o); b.setAttribute("aria-pressed", o); }));
      const xs = D.SCHEMES.filter(s => (!f.kind || s.kind.includes(f.kind)) && (!f.for || s.w)), all = f.for ? D.SCHEMES.filter(s => !s.w && (!f.kind || s.kind.includes(f.kind))) : [];
      $("#hn").textContent = xs.length ? `${xs.length} central scheme${xs.length > 1 ? "s" : ""}${f.for ? " with special terms for women" : ""}` : "No special central scheme for this choice";
      $("#hs").innerHTML = xs.map(schemeCard).join("") + (all.length ? `<h2 class="mt">Also open to women, on the same terms as men</h2>${all.map(schemeCard).join("")}` : "");
      $("#st").innerHTML = stateList(f.state); $(".sel").classList.toggle("on", !!f.state);
      const u = new URLSearchParams(Object.entries(f).filter(x => x[1])).toString(), h = "#/help" + (u ? "?" + u : ""); history.replaceState(null, "", h); trail[trail.length - 1] = h;
    };
    main.onclick = e => { const b = e.target.closest(".opts button"); if (b) { f[b.closest(".q").dataset.k] = b.dataset.v; paint(); } };
    $("[name=state]").onchange = e => { f.state = e.target.value; paint(); }; paint();
  }
  const stateList = st => `<ul class="lic">${D.STATES.filter(s => !st || s.state === st).map(s => `<li><b>${s.name}${st ? "" : `, ${s.state}`}</b><span class="get2">${s.get}</span><span>${s.who} ${s.status}.</span>${ext(s.link, host(s.link))}</li>`).join("")}</ul>`;

  // ---------- Women ----------
  const wpick = { money: 10000, hours: 15, home: true, ...LS.get("women", {}) };
  const groupLinks = skip => `<div class="tk">${D.WGROUPS.filter(g => g.id !== skip).map(g => `<a href="#/women/${g.id}">${Icons(g.icon)}<span><b>${g.name}</b><span>${g.note}</span></span></a>`).join("")}</div>`;
  function women(id) {
    if (id) {
      const g = D.WGROUPS.find(x => x.id === id); if (!g) return missing("women"); shell("", g.name);
      main.innerHTML = `<h1 class="ph">${g.name}</h1><p class="lead">${g.note} Plan for ${g.hours}.</p><section><h2>${g.ids.length} ideas to look at first</h2>${list(g.ids.map(x => ideaRow(ideaBy.get(x), esc(ideaBy.get(x).what))))}</section><section><h2>Advice for this stage</h2>${bullets(g.tips)}</section>
        <a class="banner" href="#/help?for=women"><span><b>Loans, subsidies and training for women</b><span>Central schemes and nine states.</span></span>${Icons("next")}</a><section><h2>Other stages</h2>${groupLinks(id)}</section>`; return;
    }
    shell("", "For women and girls");
    const pool = D.ideas.filter(i => i.who.includes("women"));
    main.innerHTML = `<section class="hero wh"><h1>Earning ideas for women and girls</h1><p>From home, beside studies or a job, or as your own business. ${pool.length} ideas chosen for you.</p>${Icons.women}</section>
      <section><h2>Which is closest to you?</h2>${groupLinks()}</section>
      <section><h2>What can I start now?</h2>
        <fieldset class="q" data-k="money"><legend>Money I can use</legend><div class="opts">${[0, 5000, 10000, 25000, 100000, 1000000].map(n => `<button type="button" data-v="${n}">${n ? C.money(n) : "Nothing"}</button>`).join("")}</div></fieldset>
        <fieldset class="q" data-k="hours"><legend>Hours a week</legend><div class="opts">${[[8, "Up to 8"], [15, "Up to 15"], [30, "Up to 30"], [70, "Full time"]].map(([v, l]) => `<button type="button" data-v="${v}">${l}</button>`).join("")}</div></fieldset>
        <fieldset class="q" data-k="home"><legend>Where</legend><div class="opts"><button type="button" data-v="true">From home only</button><button type="button" data-v="false">Anywhere</button></div></fieldset>
        <h3 class="gh" id="wn" aria-live="polite"></h3><div id="wo"></div></section>
      <section><h2>Ready to build something bigger</h2><p class="mut">With a shop, a team or a loan. A subsidy may cover part of the cost of some of these.</p>${list(D.WTEAM.map(x => ideaRow(ideaBy.get(x))))}</section>
      <section><div class="sh"><h2>Government help for women</h2><a href="#/help?for=women">See all</a></div>${["shg", "pmegp", "standup", "bimasakhi"].map(x => schemeCard(D.SCHEMES.find(s => s.id === x))).join("")}<h3 class="gh">In your state</h3><div class="sels">${sel("wstate", "Choose your state", [...new Set(D.STATES.map(s => s.state))].map(n => [n, n]), LS.get("state", ""))}</div><div id="ws"></div></section>
      <section><h2>Start as a group (SHG)</h2><ol class="steps">${D.WSHG.map(x => `<li>${x}</li>`).join("")}</ol></section>
      <section><h2>Safe and in control</h2><ol class="blocks">${D.WSAFE.map(block).join("")}</ol></section>
      <div class="sos"><b>Need help now?</b><p>Women helpline <a href="tel:181">181</a>. Emergency <a href="tel:112">112</a>. Online fraud or blackmail <a href="tel:1930">1930</a>.</p></div>
      <section><h2>Prefer a steady job?</h2>${list(D.WJOBS.map(x => jobRow(jobBy.get(x))))}</section>
      <p class="fine">Any idea in Kamai can be run by a woman. These are only starting points. Costs and incomes are planning estimates.</p>`;
    const paint = () => {
      $$(".q").forEach(x => $$("button", x).forEach(b => { const o = String(wpick[x.dataset.k]) === b.dataset.v; b.classList.toggle("on", o); b.setAttribute("aria-pressed", o); }));
      const res = C.match(wpick.home ? pool.filter(i => i.place.includes("home") || i.place.includes("online")) : pool, { money: wpick.money, hours: wpick.hours, risk: 2 });
      $("#wn").textContent = res.length ? `${res.length} idea${res.length > 1 ? "s" : ""} fit` : "Nothing fits yet. Add a few hours or choose Anywhere."; $("#wo").innerHTML = res.length ? list(res.slice(0, 6).map(m => ideaRow(m.idea))) : "";
    };
    main.onclick = e => { const b = e.target.closest(".opts button"); if (!b) return; const k = b.closest(".q").dataset.k; wpick[k] = k === "home" ? b.dataset.v === "true" : +b.dataset.v; LS.set("women", wpick); paint(); };
    const st = $("[name=wstate]"), ps = () => { $("#ws").innerHTML = st.value ? stateList(st.value) : ""; st.parentNode.classList.toggle("on", !!st.value); }; st.onchange = () => { LS.set("state", st.value); ps(); }; ps(); paint();
  }

  // ---------- Saved and compare ----------
  function savedPage() {
    shell("saved", "Saved"); const is = saved.ideas.map(i => ideaBy.get(i)), js = saved.jobs.map(j => jobBy.get(j));
    const cmp = [["Money to start", i => C.range(i.cost)], ["Monthly profit", i => C.range(i.income)], ["Sample month", i => C.full(C.month(i.unit).profit)], ["Months to recover money", i => C.month(i.unit, C.total(i)).payback], ["Hours a week", i => `${i.hours[0]}–${i.hours[1]}`], ["Ready in", i => `${i.setup} week${i.setup > 1 ? "s" : ""}`], ["Risk", i => RISK[i.risk]], ["Where", i => i.place.map(p => D.PLACES[p]).join(", ")]];
    main.innerHTML = `<h1 class="ph">Saved</h1>${!is.length && !js.length ? `<div class="empty"><b>Nothing saved yet.</b><p>Tap the bookmark on any idea or job. Save two or more ideas to compare them side by side.</p><a class="btn" href="#/ideas">Browse ideas</a></div>` : ""}
      ${is.length > 1 ? `<section><h2>Compare your ideas</h2><div class="scroll" tabindex="0"><table class="cmp"><thead><tr><th></th>${is.map(i => `<th scope="col"><a href="#/idea/${i.id}">${esc(i.name)}</a></th>`).join("")}</tr></thead><tbody>${cmp.map(([l, f]) => `<tr><th scope="row">${l}</th>${is.map(i => `<td>${f(i)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>` : ""}
      ${is.length ? `<section><h2>Ideas</h2>${list(is.map(i => ideaRow(i)))}</section>` : ""}${js.length ? `<section><h2>Jobs</h2>${list(js.map(jobRow))}</section>` : ""}`;
  }
  function missing(on) { shell(on, "Not found"); main.innerHTML = `<div class="empty"><b>This page does not exist.</b><p>The link may be old.</p><a class="btn" href="#/${on}">Go to the list</a></div>`; }

  // ---------- Router ----------
  const trail = [], ys = new Map(); let lastY = 0;
  addEventListener("scroll", () => { lastY = scrollY; }, { passive: true });
  const ROUTES = { "": home, ideas, idea, match: matchPage, jobs, job, set: setPage, women, help, tools, guide, saved: savedPage };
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
