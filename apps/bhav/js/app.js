(() => {
  const C = BH.core, { esc, inr } = C, D = BH.draw, T = BH.tools, main = document.getElementById("main"), $ = (s, e = main) => e.querySelector(s), $$ = (s, e = main) => [...e.querySelectorAll(s)];
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const lessons = BH.tracks.flatMap(t => t.lessons.map(l => Object.assign(l, { track: t }))), byId = Object.fromEntries(lessons.map(l => [l.id, l]));
  const title = t => { document.title = t ? `${t} | Bhav` : "Bhav: the Indian stock market, explained"; };

  // ---- figures: drawn at the width they get, and redrawn when that changes ----
  const watch = new ResizeObserver(es => es.forEach(e => { const w = Math.round(e.contentRect.width); if (w && w !== e.target._w) { e.target._w = w; paint(e.target); } }));
  const pct = (a, b) => `${a >= b ? "+" : "−"}${Math.abs((a / b - 1) * 100).toFixed(1)}%`;
  function paint(el) {
    const s = el._spec, r = D[s.kind](s, el._w); el._r = r; el.innerHTML = (r.key || "") + r.svg;
    if (!r.data || s.bare) return;
    const svg = el.firstChild, cross = svg.querySelector(".cross"), read = el.previousElementSibling;
    const at = e => { if (e.target.closest("a")) return; const i = Math.max(0, Math.min(r.data.length - 1, Math.floor((e.clientX - svg.getBoundingClientRect().left - r.x0) / r.step))), d = r.data[i], x = r.x0 + r.step * (i + .5), f = v => v.toFixed(d.c > 2000 ? 0 : 1); cross.setAttribute("d", `M${x} 0V${cross.dataset.h}`); read.innerHTML = `O <b>${f(d.o)}</b> H <b>${f(d.h)}</b> L <b>${f(d.l)}</b> C <b>${f(d.c)}</b> <b class="${d.c >= d.o ? "gu" : "gd"}">${pct(d.c, d.o)}</b>`; };
    svg.onpointermove = svg.onpointerdown = at; svg.onpointerleave = e => { if (e.pointerType === "touch") return; // keep the reading after the finger lifts
      cross.setAttribute("d", ""); read.textContent = read.dataset.t; };
  }
  function mount(box, spec) {
    if (spec.kind === "html") { box.innerHTML = spec.html; hydrate(box); return; }
    const read = spec.kind === "candles" && !spec.bare;
    box.innerHTML = (read ? `<p class="read" data-t="Example prices. Touch the chart to read a candle.">Example prices. Touch the chart to read a candle.</p>` : "") + `<div class="plot"></div>` + (spec.kind === "payoff" ? T.facts(C.payoffFacts(spec.legs), spec.lot || 1) + `<p class="note">${spec.lot > 1 ? `Chart per unit. Amounts for one lot of ${spec.lot}.` : "Per share."} Before costs.</p>` : "");
    const el = $(".plot", box); el._spec = spec; watch.observe(el);
  }
  function hydrate(root) {
    for (const f of $$("[data-fig]", root)) {
      const s = BH.figs[f.dataset.fig]; if (!s || f._done) continue; f._done = true;
      if (s.half) f.classList.add("half");
      const box = document.createElement("div"); box.className = "fbox"; f.append(box); mount(box, s);
      if (s.cap && f.tagName === "FIGURE") f.insertAdjacentHTML("beforeend", `<figcaption>${esc(s.cap)}</figcaption>`);
    }
  }

  const ART = { // one small drawing per track, in the same hand as the charts
    basics: '<circle cx="45" cy="45" r="32"/><path class="k" d="M45 45V13A32 32 0 0 1 75 34Z"/>', fundamental: '<path d="M10 78H82"/><path class="k" d="M16 78V52h12v26zM38 78V36h12v42zM60 78V16h12v62z"/>',
    technical: '<path d="M22 12v68M46 8v60M70 18v52"/><path class="k" d="M14 30h16v34H14zM62 26h16v30H62z"/><path class="p" d="M38 18h16v34H38z"/>', indicators: '<path d="M6 60C18 60 20 24 34 24S50 66 62 66 76 34 86 30"/><path class="d" d="M6 30H86M6 66H86"/>',
    intraday: '<circle cx="45" cy="46" r="32"/><path class="t" d="M45 24V46L60 56"/>', futures: '<path class="d" d="M6 46H86"/><path class="t" d="M12 78 80 14"/>', options: '<path class="d" d="M6 50H86"/><path class="t" d="M8 66H44L80 18"/>', risk: '<path class="d" d="M6 18H86"/><path class="t" d="M6 62 24 30 36 18 46 66 58 54 84 20"/>'
  };
  const art = k => `<svg class="art" viewBox="0 0 92 92" aria-hidden="true">${ART[k]}</svg>`;
  const item = (l, sub) => `<li><a href="#l/${l.id}"><b>${esc(l.title)}</b><span>${esc(sub || l.short)}</span></a></li>`;

  BH.figs.hero = { kind: "candles", alt: "Example price chart. Its parts link to lessons.", path: [[0, 430], [26, 436], [34, 462], [42, 449], [54, 492], [62, 474], [66, 478], [80, 524]], n: 81, noise: 4, seed: 26, from: 27, h: 300, over: { ema: [20] }, volume: true, marks: [[34, "Resistance", "up", "#l/sr"], [42, "Moving average", "dn", "#l/ma"], [55, "A candle", "up", "#l/candle"], [63, "Support", "dn", "#l/sr", 8], [77, "Trend", "up", "#l/trend"]] };
  function home() {
    main.innerHTML = `<section class="hero"><div class="in"><div><h1>The stock market, explained one picture at a time</h1><p>${lessons.length} short lessons from your first share to option strategies. Tap a label on the chart to begin there.</p><a class="btn" href="#l/share">Start with lesson 1</a></div><div class="fbox" data-fig="hero"></div></div></section>
      <div class="wrap"><ol class="tracks">${BH.tracks.map(t => `<li><a href="#t/${t.id}">${art(t.art)}<div><h2>${esc(t.title)}</h2><p>${esc(t.blurb)}</p><small>${t.lessons.length} lessons</small></div></a></li>`).join("")}</ol>
      <section class="two"><a href="#patterns"><h2>Pattern library</h2><p>${BH.candles.length} candle patterns and ${BH.shapes.length} chart patterns, side by side.</p></a><a href="#tools"><h2>Calculators</h2><p>Option payoffs, position size, trading costs, SIP, fair value and more.</p></a><a href="#rules"><h2>Current rules and rates</h2><p>Timings, taxes, lot sizes and expiry days, checked on ${BH.rules.asOf}.</p></a></section>
      <p class="note">Bhav is for learning. It does not recommend any share or trade, and it is not investment advice. Charts use invented prices.</p></div>`;
    title();
  }
  function track(t) {
    main.innerHTML = `<section class="hero slim"><div class="in"><div><h1>${esc(t.title)}</h1><p>${esc(t.blurb)}</p></div>${art(t.art)}</div></section><div class="wrap"><ol class="list">${t.lessons.map(l => item(l)).join("")}</ol></div>`; title(t.title);
  }
  function lesson(l) {
    const i = lessons.indexOf(l), p = lessons[i - 1], n = lessons[i + 1], link = (x, s) => x ? `<a href="#l/${x.id}"><small>${s}</small>${esc(x.title)}</a>` : "<span></span>";
    main.innerHTML = `<div class="page"><aside><b><a href="#t/${l.track.id}">${esc(l.track.title)}</a></b><ol>${l.track.lessons.map(x => `<li><a href="#l/${x.id}"${x === l ? ' aria-current="page"' : ""}>${esc(x.title)}</a></li>`).join("")}</ol></aside>
      <article><p class="crumb"><a href="#t/${l.track.id}">${esc(l.track.title)}</a>, lesson ${l.track.lessons.indexOf(l) + 1} of ${l.track.lessons.length}</p><h1>${esc(l.title)}</h1><p class="lead">${esc(C.fill(l.short))}</p>${C.html(l.body)}<nav class="pn" aria-label="Lessons">${link(p, "Previous")}${link(n, "Next")}</nav></article></div>`; title(l.title);
  }
  const bias = b => `<small class="${b === "Bullish" ? "gu" : b === "Bearish" ? "gd" : ""}">${b}</small>`;
  function patterns() {
    const F = ["All", "Bullish", "Bearish", "Other"];
    main.innerHTML = `<div class="wrap"><h1>Pattern library</h1><p class="lead">The shaded candles are the pattern. The ones before it show where it should appear.</p><div class="chips" role="group" aria-label="Filter">${F.map((f, i) => `<button type="button" aria-pressed="${!i}">${f}</button>`).join("")}</div><div id="pl"></div><p class="note">No pattern works every time. Learn how to use them in <a href="#l/single">Single-candle signals</a> and <a href="#l/reversal">Reversal chart patterns</a>.</p></div>`;
    const show = f => { const ok = b => f === "All" || b === f || (f === "Other" && b !== "Bullish" && b !== "Bearish");
      $("#pl").innerHTML = `<h2>Candle patterns</h2><div class="pgrid">${BH.candles.map((p, i) => ok(p.bias) ? `<div><div class="fbox" data-p="${i}"></div><h3>${p.title} ${bias(p.bias)}</h3><p>${p.text}</p></div>` : "").join("")}</div><h2>Chart patterns</h2><div class="pgrid wide">${BH.shapes.map(([k, n, b]) => ok(b) ? `<div><div class="fbox" data-s="${k}"></div><h3>${n} ${bias(b)}</h3><p>${BH.figs[k].cap}</p></div>` : "").join("")}</div>`;
      $$("[data-p]").forEach(e => mount(e, BH.candles[e.dataset.p].spec)); $$("[data-s]").forEach(e => mount(e, { ...BH.figs[e.dataset.s], h: 190, bare: true, volume: false, alt: "" })); };
    show("All"); $(".chips").onclick = e => { if (e.target.tagName !== "BUTTON") return; $$(".chips button").forEach(b => b.setAttribute("aria-pressed", b === e.target)); show(e.target.textContent); }; title("Pattern library");
  }
  function tools() { main.innerHTML = `<div class="wrap"><h1>Calculators</h1><ul class="list">${T.list.map(t => `<li><a href="#tool/${t.id}"><b>${t.title}</b><span>${t.short}</span></a></li>`).join("")}</ul></div>`; title("Calculators"); }
  const field = ([k, label, v, step, min, max]) => `<label>${label}<input name="${k}" type="number" inputmode="decimal" value="${v}" step="any" data-step="${step}"${min != null ? ` min="${min}"` : ""}${max != null ? ` max="${max}"` : ""}></label>`;
  /** Reads the form; returns null and marks the field when something is missing or out of range. */
  function values(form) { const x = {}; let ok = true; for (const e of form.elements) { if (!e.name) continue; if (e.type === "number" || e.type === "range") { const v = e.valueAsNumber, good = Number.isFinite(v) && e.checkValidity(); e.setAttribute("aria-invalid", !good); ok &&= good; x[e.name] = v; } else x[e.name] = e.value; } return ok ? x : null; }
  function tool(t) {
    const shell = b => main.innerHTML = `<div class="wrap tool"><p class="crumb"><a href="#tools">Calculators</a></p><h1>${t.title}</h1><p class="lead">${t.short}</p>${b}</div>`; title(t.title);
    if (t.id === "payoff") return payoffTool(shell); if (t.id === "lab") return lab(shell);
    shell(`<form class="form">${t.inputs.map(i => Array.isArray(i[3]) ? `<label>${i[1]}<select name="${i[0]}">${i.slice(3).map(([v, n]) => `<option value="${v}"${v === i[2] ? " selected" : ""}>${n}</option>`).join("")}</select></label>` : field(i)).join("")}</form><div id="res" aria-live="polite"></div><div id="fig" class="fbox"></div>`);
    const f = $("form"), run = () => { const x = values(f), r = x ? t.run(x) : { html: '<p class="warn">Check the highlighted field.</p>' }; $("#res").innerHTML = r.html; $("#fig").innerHTML = ""; if (r.fig) mount($("#fig"), r.fig); };
    f.oninput = run; f.onsubmit = e => e.preventDefault(); run();
  }
  function payoffTool(shell) {
    shell(`<form class="form"><label>Start from<select id="pre">${Object.keys(T.PRE).map(k => `<option>${k}</option>`).join("")}</select></label><label>Lot size<input name="lot" type="number" inputmode="numeric" min="1" step="1" value="1"></label></form><div id="res"></div><div id="legs"></div><button type="button" class="btn alt" id="add">Add a leg</button><p class="note">A share you own counts as a future with no expiry. Premiums are examples; type real ones from an option chain.</p>`);
    let legs, spot, span; const types = { C: "Call", P: "Put", F: "Share or future" };
    const calc = () => {
      const lot = $("[name=lot]"), rows = $$(".leg"), bad = []; legs = rows.map(r => { const v = n => $(`[name=${n}]`, r), k = v("k").valueAsNumber, p = v("t").value === "F" ? 0 : v("p").valueAsNumber, q = v("q").valueAsNumber; [[v("k"), k > 0], [v("p"), p >= 0], [v("q"), q >= 1 && Number.isInteger(q)]].forEach(([e, g]) => { e.setAttribute("aria-invalid", !g); if (!g) bad.push(e); }); v("p").disabled = v("t").value === "F"; return [v("t").value, k, p, q * +v("s").value]; });
      if (bad.length || !(lot.valueAsNumber >= 1)) { $("#res").innerHTML = '<p class="warn">Check the highlighted field.</p>'; return; }
      const ks = legs.map(l => l[1]), prem = Math.max(...legs.map(l => l[2])); mount($("#res"), { kind: "payoff", legs, lot: lot.valueAsNumber, spot: (Math.min(...ks) + Math.max(...ks)) / 2, span: Math.max(prem * 2.2, (Math.max(...ks) - Math.min(...ks)) * .6, ks[0] * .012) });
    };
    const draw = () => { $("#legs").innerHTML = legs.map(([t, k, p, q], i) => `<fieldset class="leg"><legend>Leg ${i + 1}</legend><label>Side<select name="s"><option value="1"${q > 0 ? " selected" : ""}>Buy</option><option value="-1"${q < 0 ? " selected" : ""}>Sell</option></select></label><label>Type<select name="t">${Object.entries(types).map(([v, n]) => `<option value="${v}"${v === t ? " selected" : ""}>${n}</option>`).join("")}</select></label><label>Strike or price<input name="k" type="number" inputmode="decimal" step="any" value="${k}"></label><label>Premium<input name="p" type="number" inputmode="decimal" step="any" value="${p}"></label><label>Lots<input name="q" type="number" inputmode="numeric" min="1" value="${Math.abs(q)}"></label>${legs.length > 1 ? `<button type="button" data-x="${i}">Remove</button>` : ""}</fieldset>`).join(""); $("#add").hidden = legs.length > 3; calc(); };
    const load = k => { const s = BH.figs[T.PRE[k]]; legs = s.legs.map(l => [...l]); $("[name=lot]").value = s.lot; draw(); };
    $("#pre").onchange = e => load(e.target.value); $("form").oninput = e => { if (e.target.name === "lot") calc(); }; $("form").onsubmit = e => e.preventDefault(); $("#legs").oninput = calc;
    $("#legs").onclick = e => { if (e.target.dataset.x) { legs.splice(+e.target.dataset.x, 1); draw(); } }; $("#add").onclick = () => { legs.push(["C", legs.at(-1)[1] || 25000, 100, 1]); draw(); }; load("Bull call spread");
  }
  function lab(shell) {
    shell(`<form class="form"><label>Indicator<select id="ind">${Object.keys(T.LAB).map(k => `<option>${k}</option>`).join("")}</select></label><label>Market<select id="mk"><option value="demo">Trending</option><option value="demoFlat">Sideways</option></select></label><div id="ps"></div></form><div id="res" class="fbox"></div><p class="note" id="ln"></p>`);
    const run = () => { const x = T.LAB[$("#ind").value], v = $$("#ps input").map(i => +i.value); $$("#ps output").forEach((o, i) => o.textContent = v[i]); mount($("#res"), { kind: "candles", ...BH[$("#mk").value], ...x.spec(...v) }); };
    const pick = () => { const x = T.LAB[$("#ind").value]; $("#ps").innerHTML = x.ps.map(([n, d, lo, hi]) => `<label>${n} <output>${d}</output><input type="range" min="${lo}" max="${hi}" value="${d}"></label>`).join(""); $("#ln").innerHTML = `Read the lesson: <a href="#l/${x.l}">${esc(byId[x.l].title)}</a>`; run(); };
    $("#ind").onchange = pick; $("#mk").onchange = run; $("#ps").oninput = run; pick();
  }
  function words() {
    main.innerHTML = `<div class="wrap"><h1>Words</h1><input id="q" type="search" placeholder="Find a word" aria-label="Find a word"><dl class="words"></dl></div>`;
    const show = q => { const r = q.trim() ? C.search(BH.glossary, q) : BH.glossary; $(".words").innerHTML = r.map(w => `<div><dt><a href="#l/${w.lesson}">${esc(w.title)}</a></dt><dd>${esc(w.short)}</dd></div>`).join("") || "<p>No word matches. Try a shorter one.</p>"; };
    $("#q").oninput = e => show(e.target.value); show(""); title("Words");
  }
  const INDEX = [...lessons.map(l => ({ title: l.title, short: l.short, body: l.body, href: "#l/" + l.id, where: l.track.title })), ...T.list.map(t => ({ ...t, body: "calculator", href: "#tool/" + t.id, where: "Calculator" })), ...BH.candles.map(p => ({ title: p.title, short: p.text, href: "#patterns", where: "Candle pattern" })), ...BH.shapes.map(([k, n]) => ({ title: n, short: BH.figs[k].cap, href: "#patterns", where: "Chart pattern" })), ...BH.glossary.map(g => ({ ...g, href: "#l/" + g.lesson, where: "Word" }))];
  let lastQ = "";
  function search() {
    main.innerHTML = `<div class="wrap"><h1>Search</h1><input id="q" type="search" placeholder="Try: theta, stop loss, P/E" aria-label="Search everything"><ul class="list" id="sr" aria-live="polite"></ul></div>`;
    const show = q => { lastQ = q; const r = C.search(INDEX, q).slice(0, 40); $("#sr").innerHTML = r.map(x => `<li><a href="${x.href}"><b>${esc(x.title)}</b><span>${esc(x.short)}</span><small>${x.where}</small></a></li>`).join("") || (q.trim() ? "<p>Nothing matches. Try one simple word.</p>" : ""); };
    $("#q").value = lastQ; show(lastQ); $("#q").oninput = e => show(e.target.value); $("#q").focus(); title("Search");
  }
  function rules() {
    const R = BH.rules, tb = (h, r) => `<div class="tbl"><table><thead><tr>${h.map(x => `<th>${x}</th>`).join("")}</tr></thead><tbody>${r.map(x => `<tr>${x.map(y => `<td>${y}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    main.innerHTML = `<div class="wrap"><h1>Current rules and rates</h1><p class="lead">Checked on ${R.asOf}. Exchanges, SEBI and the yearly budget change these, so confirm with your broker before you rely on one.</p>
      <h2>Trading hours</h2>${tb(["Session", "Time"], [["Pre-open", "9:00 to 9:15 am"], ["Shares", "9:15 am to 3:30 pm"], ["Closing auction (shares with F&O)", "3:30 to 3:40 pm"], ["Futures and options", "9:15 am to 3:45 pm"], ["Index contracts on their expiry day", "Until 3:30 pm"]])}
      <h2>Lot size and expiry</h2>${tb(["Index", "Lot", "Weekly", "Monthly"], [["Nifty 50", R.lotNifty, "Tuesday", "Last Tuesday"], ["Bank Nifty", R.lotBank, "None", "Last Tuesday"], ["Sensex", R.lotSensex + " (from January 2027)", "Thursday", "Last Thursday"]])}<p>Expiring contracts settle on the average price from 3:00 to 3:30 pm.</p>
      <h2>Charges</h2>${tb(["", "Delivery", "Intraday", "Futures", "Options"], [["STT", ...Object.values(R.stt).map(x => x + "%")], ["NSE charge", ...Object.values(R.txn).map(x => x + "%")], ["Stamp duty, buy side", ...Object.values(R.stamp).map(x => x + "%")]])}<p>STT is paid on both sides for delivery and on the sell side for the rest. For options, rates apply to the premium.</p>
      <h2>Tax on gains, 2026-27</h2>${tb(["Income", "Rate"], [["Shares, 12 months or less", R.stcg + "%"], ["Shares, over 12 months", `${R.ltcg}% above ${R.ltcgFree} a year`], ["Intraday, futures, options", "Your income slab"]])}
      <h2>Sources</h2><ul>${BH.sources.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join("")}</ul></div>`; title("Current rules and rates");
  }

  function show() {
    const [a, b] = location.hash.slice(1).split("/"), t = BH.tracks.find(x => x.id === b), k = T.list.find(x => x.id === b); watch.disconnect(); let nav = "learn";
    if (a === "l" && byId[b]) lesson(byId[b]); else if (a === "t" && t) track(t); else if (a === "tool" && k) { nav = "tools"; tool(k); }
    else if (a === "patterns") { nav = a; patterns(); } else if (a === "tools") { nav = a; tools(); } else if (a === "words") { nav = a; words(); } else if (a === "search") { nav = a; search(); } else if (a === "rules") rules(); else home();
    hydrate(main); document.querySelectorAll("header nav a").forEach(x => x.dataset.n === nav ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"));
  }
  const pos = {}; let here = location.hash;
  addEventListener("scroll", () => { pos[here] = scrollY; }, { passive: true });
  let back = false; addEventListener("popstate", () => { back = true; }); document.addEventListener("click", e => { if (e.target.closest?.("a")) setTimeout(() => { back = false; }); }, true);
  addEventListener("hashchange", () => { if (location.hash === "#main") { history.replaceState(null, "", here || "#home"); main.focus(); return; } const y = back ? pos[location.hash] || 0 : 0; here = location.hash; show(); scrollTo(0, y); if (!here.startsWith("#search")) main.focus({ preventScroll: true }); back = false; });

  const btn = document.getElementById("theme"), root = document.documentElement, dark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const label = () => { btn.textContent = dark() ? "Light" : "Dark"; btn.setAttribute("aria-label", `Switch to ${dark() ? "light" : "dark"} mode`); document.querySelector("meta[name=theme-color]").content = dark() ? "#131b30" : "#ffcdbd"; };
  btn.onclick = () => { root.dataset.theme = dark() ? "light" : "dark"; set("bhav.theme", root.dataset.theme); label(); }; label(); show();
  // Offline support for the web version. The Android app already bundles its files.
  if ("serviceWorker" in navigator && location.protocol === "https:" && !/nkApp/.test(navigator.userAgent)) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
