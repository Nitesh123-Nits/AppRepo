// Stoa app shell: router, helpers, Today, Path, Module and Lesson screens. More screens are registered in views.js.
globalThis.StoaApp = (() => {
  const C = StoaCore, A = StoaArt, S = StoaStore, D = STOA, esc = C.esc, ic = A.ic;
  const $ = (s, r = document) => r.querySelector(s);
  const main = () => $("#main");
  const App = { routes: {}, actions: {}, cleanup: null, C, A, S, D, esc, ic, $ };

  const today = () => C.dkey();
  const VCOL = Object.fromEntries(D.virtues.map(v => [v.id, v.c]));
  const VICON = { wisdom: "eye", courage: "flame", justice: "scales", temperance: "vase" };
  const lessonById = id => { for (const m of D.path) for (const l of m.lessons) if (l.id === id) return { m, l }; return null; };
  Object.assign(App, { today, VCOL, VICON, lessonById });

  // ---------- small UI helpers ----------
  let toastT;
  App.toast = msg => { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2200); };
  App.copy = async text => {
    try { await navigator.clipboard.writeText(text); } catch { const ta = document.createElement("textarea"); ta.value = text; ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch {} ta.remove(); }
    App.toast("Copied");
  };
  App.isBm = id => S.get().bm.includes(id);
  App.toggleBm = id => { const s = S.get(), i = s.bm.indexOf(id); if (i < 0) s.bm.push(id); else s.bm.splice(i, 1); S.save(); return i < 0; };
  const quoteCard = (q, id, opts = {}) => `<figure class="quote ${opts.cls || ""}">
    <div class="qmark">${ic("quote", 26, 1.4)}</div>
    <blockquote>${esc(q.t)}</blockquote>
    <figcaption><b>${esc(q.by)}</b><span>${esc(q.ref)}</span></figcaption>
    <div class="qtools">
      <button class="icbtn ${App.isBm(id) ? "on" : ""}" data-act="bm" data-arg="${esc(id)}" aria-label="Save quote">${ic("bookmark", 20)}</button>
      <button class="icbtn" data-act="copyq" data-arg="${esc(id)}" aria-label="Copy quote">${ic("download", 20)}</button>
      ${opts.more ? `<button class="icbtn" data-act="${opts.more}" aria-label="Another quote">${ic("wave", 20)}</button>` : ""}
    </div></figure>`;
  const quoteById = id => { const i = Number(String(id).slice(2)); return D.quotes[i]; };
  const banner = (scene, eyebrow, title, sub, cls = "") => `<section class="banner ${cls}">${A.scene(scene)}<div class="banner-in">${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ""}<h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ""}</div></section>`;
  const progressBar = pct => `<div class="bar"><i style="width:${Math.round(pct * 100)}%"></i></div>`;
  Object.assign(App, { quoteCard, quoteById, banner, progressBar });

  // ---------- TODAY ----------
  function greeting() { const h = new Date().getHours(), n = S.get().name; return (h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening") + (n ? `, ${n}` : ""); }
  const ratingRow = (v, cur) => `<div class="rate"><div class="rl">${ic(VICON[v.id], 18)}<span>${v.t}</span></div><div class="dots">${[1, 2, 3, 4, 5].map(n => `<button class="dot ${cur >= n ? "on" : ""}" style="--c:${v.c}" data-act="rate" data-arg="${v.id}:${n}" aria-label="${v.t} ${n} of 5"></button>`).join("")}</div></div>`;

  App.routes.today = () => {
    const t = today(), s = S.get(), dd = s.days[t] || {}, th = D.weekdayThemes[C.weekday(t)];
    const qi = C.pickIndex(D.quotes.length, t) + (App.qoff || 0), qidx = ((qi % D.quotes.length) + D.quotes.length) % D.quotes.length, q = D.quotes[qidx];
    const pr = C.progress(s.done, D.path), nl = C.nextLesson(s.done, D.path), st = C.streak(s.days, t), rk = C.rank(C.points(s, D.path));
    const chIdx = Number.isInteger(dd.chal) && dd.chal !== 0 ? dd.chal : C.pickIndex(D.challenges.length, t, 3), ch = D.challenges[((chIdx % D.challenges.length) + D.challenges.length) % D.challenges.length];
    const rv = dd.review || {}, hour = new Date().getHours(), va = C.virtueAverages(s.days, t, 7);
    const due = (s.entries.decisions || []).filter(e => e.v.review && e.v.review <= t && !e.after).slice(0, 2);
    const virtue = dd.virtue || th.v;
    return `
    <section class="hero">${A.scene("porch")}<div class="hero-in"><div class="eyebrow">${esc(C.longDate(t))}</div><h1>${esc(greeting())}</h1><p><b>${esc(th.t)}</b> day. ${esc(th.p)}</p></div></section>
    <div class="stats">
      <div class="stat">${ic("flame", 20)}<b>${st}</b><span>day streak</span></div>
      <div class="stat ringstat"><div class="ringbox">${A.ring(pr.pct, 44, 5)}<i>${pr.done}</i></div><span>of ${pr.total} lessons</span></div>
      <div class="stat">${ic("star", 20)}<b class="rk">${esc(rk.title)}</b><span>${rk.next ? rk.next + " pts to next" : "top rank"}</span></div>
    </div>
    ${due.length ? `<div class="card due"><div class="eyebrow">Decision review due</div>${due.map(e => `<a class="rowlink" href="#/tool/decide">${ic("compass", 18)}<span>${esc(e.v.decision)}</span>${ic("chevron", 16)}</a>`).join("")}</div>` : ""}
    <h2 class="sec">Daily wisdom</h2>
    ${quoteCard(q, "Q:" + qidx, { more: "moreq" })}
    <h2 class="sec">Morning intention</h2>
    <div class="card">
      <div class="lbl">Virtue to practise today</div>
      <div class="chips">${D.virtues.map(v => `<button class="chip ${virtue === v.id ? "on" : ""}" style="--c:${v.c}" data-act="virtue" data-arg="${v.id}">${ic(VICON[v.id], 16)} ${v.t}</button>`).join("")}</div>
      <label class="lbl" for="f-intent">My intention</label>
      <input id="f-intent" class="in" data-f="intent" maxlength="500" placeholder="Today I will practise ___ by ___" value="${esc(dd.intent || "")}">
      <label class="lbl" for="f-risk">What could go wrong today, and how will I respond?</label>
      <input id="f-risk" class="in" data-f="risk" maxlength="500" placeholder="e.g. a tense meeting: I will listen first" value="${esc(dd.risk || "")}">
    </div>
    <div class="card chal ${dd.chalDone ? "done" : ""}">
      <div class="eyebrow">Today's challenge · ${esc(D.virtues.find(v => v.id === ch.v).t)}</div>
      <p class="chal-t">${esc(ch.t)}</p>
      <div class="row"><button class="btn ${dd.chalDone ? "ghost" : "gold"}" data-act="chal">${dd.chalDone ? ic("check", 16) + " Done" : "Mark as done"}</button><button class="btn ghost" data-act="chalnew">Another</button></div>
    </div>
    <h2 class="sec">Evening review</h2>
    <details class="card rev" ${(hour >= 16 || dd.review) ? "open" : ""}>
      <summary>${ic("moon", 18)} <b>Seneca's three questions</b><span class="muted">${dd.review ? " · started" : ""}</span></summary>
      <label class="lbl" for="r-well">What did I do well today?</label>
      <textarea id="r-well" class="in" rows="2" maxlength="1500" data-r="well">${esc(rv.well || "")}</textarea>
      <label class="lbl" for="r-better">What could I have done better?</label>
      <textarea id="r-better" class="in" rows="2" maxlength="1500" data-r="better">${esc(rv.better || "")}</textarea>
      <label class="lbl" for="r-undone">What did I leave undone?</label>
      <textarea id="r-undone" class="in" rows="2" maxlength="1500" data-r="undone">${esc(rv.undone || "")}</textarea>
      <div class="lbl">How did I practise each virtue? (1 to 5)</div>
      ${D.virtues.map(v => ratingRow(v, (rv.rate || {})[v.id] || 0)).join("")}
      <label class="lbl" for="r-grat">One thing I am grateful for</label>
      <input id="r-grat" class="in" maxlength="300" data-r="grat" value="${esc(rv.grat || "")}">
      <p class="muted sm">Judge yourself like a fair judge, not an executioner. End on something you did right.</p>
    </details>
    ${va.days ? `<div class="card"><div class="eyebrow">Your week in the virtues · ${va.days} review${va.days > 1 ? "s" : ""}</div>${D.virtues.map(v => `<div class="vbar"><span>${v.t}</span><div class="bar" style="--c:${v.c}"><i style="width:${Math.round(va.avg[v.id] / 5 * 100)}%"></i></div><b>${va.avg[v.id] ? va.avg[v.id].toFixed(1) : "-"}</b></div>`).join("")}</div>` : ""}
    ${nl ? `<h2 class="sec">Continue your path</h2><a class="card cont" href="#/lesson/${nl.id}"><div class="thumb">${A.scene(lessonById(nl.id).m.art)}</div><div><div class="eyebrow">Module ${lessonById(nl.id).m.n} · Lesson ${nl.id.replace("-", ".")}</div><b class="serif">${esc(nl.t)}</b><small class="muted">${C.readMins(nl)} min read</small></div>${ic("chevron", 18)}</a>` : `<div class="card"><b class="serif">You have completed the course.</b><p class="muted">Keep the practice going: daily review, discomfort tracker and your charter.</p></div>`}
    <h2 class="sec">Quick resets</h2>
    <div class="grid3">${["stop", "cooldown", "control"].map(id => { const t0 = D.tools.find(x => x.id === id); return `<a class="mini" href="#/tool/${id}">${ic(t0.icon, 22)}<b>${esc(t0.t)}</b><small>${t0.mins} min</small></a>`; }).join("")}</div>
    <p class="foot"><a href="#/journal">Open my journal</a></p>`;
  };

  // ---------- PATH ----------
  App.routes.path = () => {
    const s = S.get(), pr = C.progress(s.done, D.path);
    return `<section class="pathhead"><div class="ringbox big">${A.ring(pr.pct, 76, 7)}<i>${Math.round(pr.pct * 100)}%</i></div><div><h1>The Stoic Path</h1><p class="muted">${pr.done} of ${pr.total} lessons complete. Twelve modules take you from fundamentals to a written personal charter.</p></div></section>
    <div class="mods">${D.path.map(m => { const p = pr.mods.find(x => x.id === m.id); return `<a class="mod ${p.complete ? "done" : ""}" href="#/module/${m.id}"><div class="mod-art">${A.scene(m.art)}<span class="mnum">${m.n}</span></div><div class="mod-in"><b class="serif">${esc(m.title)}</b><small>${esc(m.tag)}</small>${progressBar(p.done / p.total)}<span class="muted sm">${p.done}/${p.total} lessons</span></div></a>`; }).join("")}</div>`;
  };

  App.routes.module = id => {
    const m = D.path.find(x => x.id === id); if (!m) return App.routes.path();
    const s = S.get();
    return `${banner(m.art, "Module " + m.n, m.title, m.tag)}
    <p class="lead">${esc(m.blurb)}</p>
    <div class="list">${m.lessons.map(l => `<a class="les ${s.done[l.id] ? "done" : ""}" href="#/lesson/${l.id}"><span class="num">${l.id.replace("-", ".")}</span><div><b>${esc(l.t)}</b><small>${esc(l.idea)}</small><span class="muted sm">${C.readMins(l)} min</span></div><span class="tick">${s.done[l.id] ? ic("check", 18, 2.4) : ic("chevron", 16)}</span></a>`).join("")}</div>`;
  };

  App.routes.lesson = id => {
    const f = lessonById(id); if (!f) return App.routes.path();
    const { m, l } = f, s = S.get(), all = C.allLessons(D.path), i = all.findIndex(x => x.id === id), prev = all[i - 1], next = all[i + 1];
    const relTools = D.tools.filter(t => t.lesson === id), relSit = D.situations.filter(x => x.lesson === id);
    const done = !!s.done[id], act = !!s.actDone[id];
    return `<section class="banner small">${A.scene(m.art)}<div class="banner-in"><div class="eyebrow">Module ${m.n}: ${esc(m.title)}</div></div></section>
    <article class="lesson">
      <div class="eyebrow">Lesson ${id.replace("-", ".")}</div>
      <h1>${esc(l.t)}</h1>
      <div class="meta">${C.readMins(l)} min · plain-English paraphrase of the ancient texts</div>
      <p class="idea">${esc(l.idea)}</p>
      ${l.body.map(p => `<p>${esc(p)}</p>`).join("")}
      ${quoteCard(l.q, "L:" + id)}
      <div class="card do"><div class="eyebrow">${ic("flag", 16)} Do this today</div><p>${esc(l.do)}</p><label class="check"><input type="checkbox" data-act="actdone" data-arg="${id}" ${act ? "checked" : ""}><span>I did this</span></label></div>
      <div class="card ask"><div class="eyebrow">${ic("lens", 16)} Reflect</div><p>${esc(l.ask)}</p><textarea class="in" rows="3" maxlength="4000" placeholder="Your private notes" data-note="${id}">${esc(s.notes[id] || "")}</textarea></div>
      ${relTools.length ? `<div class="eyebrow">Try it</div><div class="grid3">${relTools.map(t => `<a class="mini" href="#/tool/${t.id}">${ic(t.icon, 22)}<b>${esc(t.t)}</b><small>${t.mins} min</small></a>`).join("")}</div>` : ""}
      ${relSit.length ? `<div class="eyebrow" style="margin-top:14px">Useful in these moments</div><div class="chips wrap">${relSit.map(x => `<a class="chip" href="#/sos/${x.id}">${esc(x.t)}</a>`).join("")}</div>` : ""}
      <div class="row lesson-actions"><button class="btn ${done ? "ghost" : "gold"} grow" data-act="complete" data-arg="${id}">${done ? ic("check", 16) + " Completed" : "Mark lesson complete"}</button><button class="icbtn ${App.isBm("L:" + id) ? "on" : ""}" data-act="bm" data-arg="L:${id}" aria-label="Save lesson">${ic("bookmark", 22)}</button></div>
      <div class="pn">${prev ? `<a href="#/lesson/${prev.id}">${ic("back", 16)}<span>${esc(prev.t)}</span></a>` : "<span></span>"}${next ? `<a href="#/lesson/${next.id}"><span>${esc(next.t)}</span>${ic("chevron", 16)}</a>` : "<span></span>"}</div>
      <p class="foot muted">Stoicism is a practical philosophy, not medical or financial advice.</p>
    </article>`;
  };

  // ---------- actions (delegated clicks) ----------
  const A2 = App.actions;
  A2.bm = id => { const on = App.toggleBm(id); App.toast(on ? "Saved" : "Removed"); App.render(true); };
  A2.copyq = id => { const q = id.startsWith("Q:") ? quoteById(id) : (lessonById(id.slice(2)) || {}).l?.q; if (q) App.copy(`"${q.t}" ${q.by}, ${q.ref}`); };
  A2.moreq = () => { App.qoff = (App.qoff || 0) + 1; App.render(true); };
  A2.virtue = v => { S.day(today()).virtue = v; S.save(); App.render(true); };
  A2.chal = () => { const d = S.day(today()); d.chalDone = !d.chalDone; S.save(); App.render(true); if (d.chalDone) App.toast("Well done. A rep is a rep."); };
  A2.chalnew = () => { const d = S.day(today()); const cur = Number.isInteger(d.chal) && d.chal !== 0 ? d.chal : C.pickIndex(D.challenges.length, today(), 3); d.chal = (cur + 1) % D.challenges.length || 1; d.chalDone = false; S.save(); App.render(true); };
  A2.rate = arg => { const [v, n] = arg.split(":"), d = S.day(today()); d.review = d.review || {}; d.review.rate = d.review.rate || {}; d.review.rate[v] = d.review.rate[v] === +n ? +n - 1 || undefined : +n; if (!d.review.rate[v]) delete d.review.rate[v]; S.save(); App.render(true); };
  A2.actdone = (id, el) => { const s = S.get(); if (el.checked) s.actDone[id] = true; else delete s.actDone[id]; S.save(); if (el.checked) App.toast("Good. Action beats intention."); };
  A2.complete = id => { const s = S.get(), f = lessonById(id); if (s.done[id]) { delete s.done[id]; S.save(); App.render(true); return; }
    s.done[id] = Date.now(); S.save();
    const mod = C.progress(s.done, D.path).mods.find(x => x.id === f.m.id);
    App.toast(mod.complete ? `Module ${f.m.n} complete. Well done.` : "Lesson complete"); App.render(true); };

  // text inputs: delegated 'input' for autosave
  document.addEventListener("input", e => {
    const t = e.target, s = S.get();
    if (t.dataset.f) { S.day(today())[t.dataset.f] = t.value; S.save(); }
    else if (t.dataset.r) { const d = S.day(today()); d.review = d.review || {}; d.review[t.dataset.r] = t.value; S.save(); }
    else if (t.dataset.note) { if (t.value.trim()) s.notes[t.dataset.note] = t.value; else delete s.notes[t.dataset.note]; S.save(); }
  });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b || b.tagName === "INPUT") return; // inputs are handled by their 'change' event
    const fn = A2[b.dataset.act]; if (fn) { e.preventDefault(); fn(b.dataset.arg, b, e); }
  });
  document.addEventListener("change", e => { const b = e.target.closest("input[data-act]"); if (b && A2[b.dataset.act]) A2[b.dataset.act](b.dataset.arg, b, e); });

  // ---------- router / shell ----------
  const TABS = [["today", "Today", "sun", "#/"], ["path", "Path", "path", "#/path"], ["sos", "Now", "sos", "#/sos"], ["practice", "Practice", "practice", "#/practice"], ["lib", "Library", "library", "#/lib"]];
  const TITLES = { today: "Stoa", path: "The Path", sos: "Right now", practice: "Practice", lib: "Library", settings: "Settings", search: "Search", journal: "Journal" };
  function parseHash() { const h = (location.hash || "#/").replace(/^#\/?/, ""), p = h.split("/").filter(Boolean).map(decodeURIComponent); return { name: p[0] || "today", args: p.slice(1) }; }
  const ROOTS = new Set(["today", "path", "sos", "practice", "lib"]);

  App.render = keepScroll => {
    const { name, args } = parseHash(), y = window.scrollY;
    if (App.cleanup) { try { App.cleanup(); } catch {} App.cleanup = null; }
    const fn = App.routes[name] || App.routes.today;
    let html; try { html = fn(...args); } catch (err) { console.error(err); html = `<div class="card"><b>Something went wrong.</b><p class="muted">${esc(err.message)}</p><a class="btn gold" href="#/">Go home</a></div>`; }
    main().innerHTML = `<div class="screen">${html}</div>`;
    const sec = ["today", "path", "sos", "practice", "lib"].includes(name) ? name : ({ module: "path", lesson: "path", tool: "practice", person: "lib", journal: "today", search: "today", settings: "today" }[name] || "today");
    $("#nav").innerHTML = TABS.map(([id, t, i, h]) => `<a href="${h}" class="${id === sec ? "on" : ""}" ${id === sec ? 'aria-current="page"' : ""}>${ic(i, 22)}<span>${t}</span></a>`).join("");
    const root = ROOTS.has(name), title = name === "today" ? "" : (TITLES[name] || "");
    $("#top").innerHTML = `${root ? `<span class="brand">${ic("library", 20)}<b>Stoa</b></span>` : `<button class="icbtn" data-act="back" aria-label="Back">${ic("back", 22)}</button>`}<span class="ttl">${root ? (name === "today" ? "" : esc(title)) : ""}</span><span class="topr"><a class="icbtn" href="#/search" aria-label="Search">${ic("search", 21)}</a><a class="icbtn" href="#/settings" aria-label="Settings">${ic("gear", 21)}</a></span>`;
    if (App.after) { const f = App.after; App.after = null; f(); }
    if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  };
  A2.back = () => { if (history.length > 1) history.back(); else location.hash = "#/"; };

  function welcome() {
    const s = S.get(); if (s.seen) return;
    const el = document.createElement("div"); el.className = "welcome";
    el.innerHTML = `${A.scene("porch")}<div class="w-in"><div class="eyebrow">Welcome</div><h1>Stoa</h1><p class="lead">The practical philosophy of Seneca, Epictetus and Marcus Aurelius, organised as a daily training. Strength of mind, clear decisions, steady nerves, good people skills and a prosperous life, built one small rep at a time.</p><p class="muted">Real power, to a Stoic, is a mind that cannot be knocked off course. Everything here is built to train that.</p><label class="lbl" for="w-name">What should I call you? (optional)</label><input id="w-name" class="in" maxlength="40" placeholder="Your name"><button class="btn gold wide" id="w-go">Begin</button></div>`;
    document.body.appendChild(el);
    $("#w-go", el).onclick = () => { s.name = $("#w-name", el).value.trim().slice(0, 40); s.seen = true; S.flush(); el.remove(); App.render(); };
  }

  App.applyTheme = () => {
    const s = S.get(), t = s.theme === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : s.theme;
    document.documentElement.dataset.theme = t; document.documentElement.style.setProperty("--scale", s.scale);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === "light" ? "#f5efe2" : "#0b0e14";
    try { localStorage.setItem("stoa.theme", s.theme); localStorage.setItem("stoa.scale", String(s.scale)); } catch {}
  };

  App.start = () => {
    App.applyTheme();
    addEventListener("hashchange", () => App.render());
    matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", () => App.applyTheme());
    App.render(); welcome();
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});
  };
  return App;
})();
