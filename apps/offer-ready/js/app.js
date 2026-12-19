// Offer Ready: interview preparation app (web, PWA and Android via Capacitor share this file).
// Content comes from js/content.js (generated from tools/content), state from js/store.js.
(function () {
  "use strict";
  const C = window.OR_CONTENT, S = window.ORStore;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const plain = h => h.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();

  // ---------- indexes ----------
  const Q = new Map(C.questions.map(q => [q.id, q]));
  const CH = new Map(C.chapters.map(c => [c.id, c]));
  const M = new Map(C.modules.map(m => [m.id, m]));
  const CO = new Map(C.companies.map(c => [c.id, c]));
  const ORDER = new Map(); // global progression order
  C.modules.forEach(m => m.chapters.forEach(cid => CH.get(cid).questions.forEach(qid => ORDER.set(qid, ORDER.size))));
  const byModule = id => C.questions.filter(q => q.module === id);
  const TYPE_LABEL = { concept: "Concept", coding: "Coding", problem: "Problem", design: "Design", scenario: "Scenario", behavioral: "Behavioral" };
  const SEC_ORDER_QUICK = ["quick", "keypoints"];
  const OPEN_DEEP = new Set(["quick", "answer", "statement", "example", "approach", "intuition", "complexity", "code", "requirements", "functional-requirements", "problem"]);
  const DESIGN_MODS = new Set(["lld", "hld"]);

  // ---------- icons ----------
  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    dsa: '<path d="M4 6h6M4 12h10M4 18h16"/><circle cx="17" cy="6" r="2.5"/>',
    java: '<path d="M7 18h9a3 3 0 0 0 0-6H7v6zM7 12V7h8"/><path d="M5 21h13"/>',
    spring: '<path d="M20 4c-9 0-15 5-15 11 0 2 1 4 3 5 1-6 5-10 10-12-4 3-7 7-7 12 6 0 9-7 9-16z"/>',
    backend: '<rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 7h.01M7 17h.01"/>',
    lld: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="8.5" y="14" width="7" height="7" rx="1"/><path d="M6.5 10v2h11v-2M12 12v2"/>',
    hld: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7.5v4M12 11.5l-6 5M12 11.5l6 5"/>',
    db: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.5"/><path d="M4.5 5.5v13c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5v-13M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 8.5a4.5 4.5 0 0 1-.5 9.5z"/>',
    ai: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 10h4v4h-4z"/>',
    prod: '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
    talk: '<path d="M4 5h16v11H9l-5 4z"/>',
    company: '<path d="M4 21V5l8-2v18M12 8h8v13M8 8v.01M8 12v.01M8 16v.01M16 12v.01M16 16v.01"/>',
    mock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    rev: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 0 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 1.2 14H1a2 2 0 0 1 0-4h.1A1.7 1.7 0 0 0 2.6 7a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 1.2V1a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 22.8 10H23a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" transform="scale(.75) translate(4 4)"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    play: '<path d="M7 4v16l13-8z"/>',
    today: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  };
  const ico = (n, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;

  // ---------- progress helpers ----------
  const st = id => S.item(id).s || "ns";
  const isDone = id => st(id) === "done";
  const pctOf = ids => ids.length ? Math.round(ids.filter(isDone).length * 100 / ids.length) : 0;
  const chapterIds = cid => CH.get(cid).questions;
  const moduleIds = mid => byModule(mid).map(q => q.id);
  const dotCls = id => ({ done: "done", ip: "prog", rev: "rev" })[st(id)] || "";

  // ---------- daily plan ----------
  const BUCKETS = [
    { k: "dsa", label: "DSA problems", pick: q => q.module === "dsa" && q.type === "problem" },
    { k: "java", label: "Java", pick: q => q.module === "java" },
    { k: "spring", label: "Spring Boot", pick: q => q.module === "spring" },
    { k: "backend", label: "Microservices / backend", pick: q => q.module === "backend" },
    { k: "design", label: "LLD / HLD", pick: q => DESIGN_MODS.has(q.module) },
    { k: "production", label: "Production scenario", pick: q => q.module === "production" && q.type === "scenario" },
    { k: "database", label: "Database & SQL", pick: q => q.module === "database" },
    { k: "cloud", label: "Cloud & DevOps", pick: q => q.module === "cloud" },
    { k: "ai", label: "AI engineering", pick: q => q.module === "ai" },
    { k: "behavioral", label: "Behavioral", pick: q => q.module === "behavioral" },
  ];
  function buildDaily(date, fresh) {
    const db = S.db;
    if (!fresh && db.daily[date] && db.daily[date].every(id => Q.has(id))) return db.daily[date];
    const used = new Set(), out = [];
    const recent = new Set(Object.entries(db.daily).filter(([d]) => d !== date).sort().slice(-3).flatMap(([, ids]) => ids));
    for (const b of BUCKETS) {
      const n = Math.max(0, Math.min(10, +db.settings.target[b.k] || 0));
      if (!n) continue;
      const pool = C.questions.filter(b.pick).sort((a, c) => ORDER.get(a.id) - ORDER.get(c.id));
      const due = pool.filter(q => S.isDue(q.id));
      const prog = pool.filter(q => st(q.id) === "ip" && !recent.has(q.id));
      const fresh_ = pool.filter(q => st(q.id) === "ns" && !recent.has(q.id));
      const rest = pool.filter(q => !recent.has(q.id));
      for (const q of [...due, ...prog, ...fresh_, ...rest, ...pool]) {
        if (out.filter(id => b.pick(Q.get(id))).length >= n) break;
        if (!used.has(q.id)) { used.add(q.id); out.push(q.id); }
      }
    }
    db.daily[date] = out;
    const keys = Object.keys(db.daily).sort();
    while (keys.length > 30) delete db.daily[keys.shift()];
    S.save();
    return out;
  }

  // ---------- weak areas ----------
  function weakAreas() {
    const agg = new Map();
    for (const [id, it] of Object.entries(S.db.items)) {
      const q = Q.get(id); if (!q) continue;
      const a = agg.get(q.chapter) || { ch: q.chapter, touched: 0, bad: 0, ratings: [] };
      if (it.srs && it.srs.last) { a.touched++; a.ratings.push(it.srs.last); if (it.srs.last <= 2) a.bad++; }
      if (it.hard) { a.bad++; a.touched = Math.max(a.touched, 1); }
      if (it.s === "rev") { a.bad++; a.touched = Math.max(a.touched, 1); }
      agg.set(q.chapter, a);
    }
    return [...agg.values()].filter(a => a.bad > 0)
      .map(a => ({ ...a, avg: a.ratings.length ? a.ratings.reduce((x, y) => x + y, 0) / a.ratings.length : 0, score: a.bad / Math.max(1, a.touched) }))
      .sort((x, y) => y.score - x.score || y.bad - x.bad);
  }

  // ---------- company readiness ----------
  function companyReady(co) {
    const ids = co.practice.length ? co.practice : [];
    const focus = co.focus.flatMap(m => moduleIds(m));
    const a = pctOf(ids), b = pctOf(focus);
    return ids.length ? Math.round(a * 0.6 + b * 0.4) : b;
  }

  // ---------- search ----------
  const IDX = [
    ...C.questions.map(q => ({ kind: TYPE_LABEL[q.type] || "Question", href: `#/q/${q.id}`, title: q.title, sub: `${M.get(q.module).title} · ${CH.get(q.chapter).title}`,
      t: q.title.toLowerCase(), tags: (q.tags.join(" ") + " " + (q.pattern || "") + " " + q.id.replace(/-/g, " ")).toLowerCase(), ch: (CH.get(q.chapter).title + " " + M.get(q.module).title + " " + M.get(q.module).id).toLowerCase(),
      quick: plain((q.sections.find(s => s.k === "quick") || { h: "" }).h).toLowerCase(), body: q.sections.map(s => plain(s.h)).join(" ").toLowerCase().slice(0, 3000) })),
    ...C.chapters.map(c => ({ kind: "Chapter", href: `#/c/${c.id}`, title: c.title, sub: `${M.get(c.module).long} · ${c.questions.length} questions`,
      t: c.title.toLowerCase(), tags: c.id.replace(/-/g, " "), ch: (M.get(c.module).title + " " + M.get(c.module).id).toLowerCase(), quick: c.blurb.toLowerCase(), body: plain(c.intro).toLowerCase().slice(0, 2000) })),
    ...C.companies.map(c => ({ kind: "Company", href: `#/co/${c.id}`, title: c.name, sub: "Company preparation path", t: c.name.toLowerCase(), tags: "company interview", ch: "", quick: "", body: "" })),
  ];
  const STOP = new Set(["the", "a", "an", "of", "in", "to", "and", "how", "what", "is", "for", "does", "do", "vs", "issue", "problem", "question"]);
  function search(qs, limit = 40) {
    const terms = qs.toLowerCase().split(/[^a-z0-9+#]+/).filter(t => t && !STOP.has(t));
    if (!terms.length) return [];
    const out = [];
    for (const d of IDX) {
      let score = 0, ok = true;
      for (const t of terms) {
        const word = new RegExp("(^|[^a-z0-9])" + t.replace(/[+#]/g, "\\$&"));
        let s = 0;
        if (d.t.includes(t)) s += word.test(d.t) ? 12 : 7;
        if (d.tags.includes(t)) s += 6;
        if (d.ch.includes(t)) s += 3;
        if (d.quick.includes(t)) s += 2;
        if (!s && d.body.includes(t)) s += 1;
        if (!s) { ok = false; break; }
        score += s;
      }
      if (!ok) continue;
      if (d.t === qs.toLowerCase().trim()) score += 20;
      if (d.kind === "Chapter") score += 2;
      out.push({ d, score });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, limit).map(x => x.d);
  }
  const hl = (text, qs) => {
    let h = esc(text);
    for (const t of qs.toLowerCase().split(/[^a-z0-9]+/).filter(t => t.length > 1 && !STOP.has(t))) h = h.replace(new RegExp("(" + t + ")", "ig"), "<mark>$1</mark>");
    return h;
  };

  // ---------- shell ----------
  const NAV = [
    { href: "#/", label: "Dashboard", icon: "home", key: "home" },
    ...C.modules.filter(m => m.id !== "behavioral").map(m => ({ href: `#/m/${m.id}`, label: m.title, icon: m.icon, key: m.id, mod: m.id })),
  ];
  const NAV2 = [
    { href: "#/companies", label: "Company Prep", icon: "company", key: "companies" },
    { href: "#/m/behavioral", label: "Behavioral", icon: "talk", key: "behavioral", mod: "behavioral" },
    { href: "#/mock", label: "Mock Interview", icon: "mock", key: "mock" },
    { href: "#/revision", label: "Revision", icon: "rev", key: "revision" },
    { href: "#/browse", label: "All questions", icon: "list", key: "browse" },
  ];
  function navHtml(active) {
    const a = l => `<a href="${l.href}" class="${l.key === active ? "on" : ""}">${ico(l.icon)}<span>${l.label}</span>${l.mod ? `<span class="pct">${pctOf(moduleIds(l.mod))}%</span>` : ""}</a>`;
    return `<div class="brand"><span class="logo">OR</span>Offer Ready</div>
      <button class="search-btn" data-act="search">${ico("search")}Search everything<kbd>/</kbd></button>
      <nav class="nav">${a(NAV[0])}<div class="nav-sec">Learn</div>${NAV.slice(1).map(a).join("")}<div class="nav-sec">Prepare</div>${NAV2.map(a).join("")}</nav>
      <div class="side-foot"><a class="btn sm ghost" href="#/settings">${ico("gear")}Settings</a><button class="btn sm ghost icon" data-act="theme" aria-label="Toggle theme">${ico(S.db.settings.theme === "light" ? "moon" : "sun")}</button><button class="btn sm ghost" data-act="help" aria-label="Keyboard shortcuts"><kbd>?</kbd></button></div>`;
  }
  const app = document.getElementById("app");
  app.innerHTML = `<div class="shell">
    <aside class="side" id="side"></aside>
    <div class="main">
      <header class="top"><button class="btn ghost icon menu" data-act="drawer" aria-label="Open menu">${ico("menu")}</button><div class="crumbs" id="crumbs"></div>
        <div class="act"><button class="btn ghost icon" data-act="search" aria-label="Search">${ico("search")}</button><button class="btn ghost icon" data-act="theme" aria-label="Toggle theme" id="themeBtn"></button></div></header>
      <main class="page" id="page"></main>
    </div></div>
    <aside class="side drawer" id="drawer"></aside><div class="scrim" id="scrim"></div>
    <nav class="bnav" id="bnav"></nav>`;
  const page = $("#page");

  function setChrome(active, crumbs) {
    $("#side").innerHTML = navHtml(active);
    $("#drawer").innerHTML = navHtml(active);
    $("#themeBtn").innerHTML = ico(S.db.settings.theme === "light" ? "moon" : "sun");
    $("#crumbs").innerHTML = crumbs.map((c, i) => i === crumbs.length - 1 ? `<b>${esc(c[0])}</b>` : `<a href="${c[1]}">${esc(c[0])}</a><span class="sep">/</span>`).join("");
    const b = [["#/", "Home", "home", "home"], ["#/learn", "Learn", "list", "learn"], ["#/mock", "Mock", "mock", "mock"], ["#/revision", "Revise", "rev", "revision"], ["#/companies", "Companies", "company", "companies"]];
    const learnKeys = new Set(["learn", "browse", ...C.modules.map(m => m.id)]);
    $("#bnav").innerHTML = b.map(([h, l, i, k]) => `<a href="${h}" class="${k === active || (k === "learn" && learnKeys.has(active)) ? "on" : ""}">${ico(i)}${l}</a>`).join("");
    closeDrawer();
  }
  const closeDrawer = () => { $("#drawer").classList.remove("open"); $("#scrim").classList.remove("open"); };
  function applyTheme() { document.documentElement.dataset.theme = S.db.settings.theme; const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = S.db.settings.theme === "light" ? "#fbfbfc" : "#0c0d10"; }
  applyTheme();

  let toastT;
  function toast(msg) { let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = msg; t.classList.remove("hide"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add("hide"), 1800); }

  // ---------- reusable fragments ----------
  function qRow(id, opts = {}) {
    const q = Q.get(id); if (!q) return "";
    const it = S.item(id);
    const sub = opts.sub !== false ? `<span class="sub">${esc(opts.subText || `${M.get(q.module).title} · ${CH.get(q.chapter).title}`)}</span>` : "";
    return `<a class="qrow" href="#/q/${id}${opts.ctx ? "?ctx=" + encodeURIComponent(opts.ctx) : ""}"><span class="dot ${dotCls(id)}" title="${S.STATUS[st(id)]}"></span>
      <span class="t">${esc(q.title)}${sub}</span>
      <span class="meta">${it.bm ? `<span class="bm" title="Bookmarked">${ico("bookmark")}</span>` : ""}${q.lc ? `<span class="mono">#${q.lc}</span>` : ""}<span class="lvl ${q.level}">${q.level}</span><span>${q.time}m</span></span></a>`;
  }
  const qList = (ids, opts) => ids.length ? `<div class="qlist">${ids.map(id => qRow(id, opts)).join("")}</div>` : `<div class="card empty">${opts && opts.empty || "Nothing here yet."}</div>`;
  const bar = (p, cls = "") => `<div class="bar ${cls}"><i style="width:${p}%"></i></div>`;

  // ---------- views ----------
  function viewDashboard() {
    setChrome("home", [["Dashboard"]]);
    const db = S.db, all = C.questions.map(q => q.id);
    const done = all.filter(isDone).length;
    const due = all.filter(S.isDue);
    const dsa = C.questions.filter(q => q.module === "dsa" && q.type === "problem").map(q => q.id);
    const daily = buildDaily(S.today());
    const dailyDone = daily.filter(id => S.item(id).u && new Date(S.item(id).u).toISOString().slice(0, 10) === S.today() && st(id) !== "ns").length;
    const last = db.last && Q.get(db.last);
    const weak = weakAreas().slice(0, 5);
    const bm = Object.entries(db.items).filter(([id, v]) => v.bm && Q.has(id)).sort((a, b) => b[1].u - a[1].u).map(([id]) => id).slice(0, 5);
    const h = new Date().getHours();
    const greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    const overall = Math.round(done * 100 / all.length);
    const lld = moduleIds("lld"), hld = moduleIds("hld");
    const cos = C.companies.map(c => ({ c, r: companyReady(c) })).sort((a, b) => b.r - a.r).slice(0, 4);
    page.className = "page wide";
    page.innerHTML = `
      <div class="hello"><div class="grow"><h1>${greet}</h1><p class="muted">${due.length ? `${due.length} question${due.length > 1 ? "s" : ""} due for revision, ` : ""}${daily.length - dailyDone} left in today's plan.${S.streak() ? ` ${S.streak()}-day streak.` : ""}</p></div>
        <a class="btn pri" href="#/daily">${ico("play")}Start today's plan</a><a class="btn" href="#/mock">${ico("mock")}Mock interview</a></div>
      <div class="grid4">
        <div class="card stat row"><div class="ring" style="--p:${overall}" data-l="${overall}%"></div><div><div class="k">Overall</div><div class="v">${done}<small>/ ${all.length}</small></div></div></div>
        <div class="card stat"><div class="k">DSA solved</div><div class="v">${dsa.filter(isDone).length}<small>/ ${dsa.length}</small></div>${bar(pctOf(dsa), "ok")}</div>
        <div class="card stat"><div class="k">LLD · HLD</div><div class="v">${pctOf(lld)}%<small>· ${pctOf(hld)}%</small></div>${bar(Math.round((pctOf(lld) + pctOf(hld)) / 2))}</div>
        <div class="card stat"><div class="k">Due for revision</div><div class="v">${due.length}<small>today</small></div><div class="tiny faint">${db.mocks.length} mock interview${db.mocks.length === 1 ? "" : "s"} taken</div></div>
      </div>
      <div class="grid2" style="margin-top:12px;align-items:start">
        <div>
          <div class="sec-h"><h2>Today's plan</h2><span class="faint small">${dailyDone}/${daily.length}</span><a class="more" href="#/settings#daily">Customize</a></div>
          ${qList(daily, { ctx: "daily" })}
          ${last ? `<div class="sec-h"><h2>Continue where you left off</h2></div>${qList([last.id])}` : ""}
          <div class="sec-h"><h2>Pending revision</h2><a class="more" href="#/revision">Open revision</a></div>
          ${qList(due.slice(0, 5), { empty: "Nothing due. Rate questions in a mock interview or mark them “Needs revision” to schedule them." })}
        </div>
        <div>
          <div class="sec-h"><h2>Weak topics</h2><a class="more" href="#/revision?tab=weak">Analysis</a></div>
          ${weak.length ? `<div class="card">${weak.map(w => `<a class="weak" href="#/c/${w.ch}"><span class="grow"><b class="small">${esc(CH.get(w.ch).title)}</b><span class="tiny faint" style="display:block">${M.get(CH.get(w.ch).module).title} · ${w.bad} weak signal${w.bad > 1 ? "s" : ""}${w.avg ? ` · avg rating ${w.avg.toFixed(1)}/4` : ""}</span></span><span style="width:70px">${bar(Math.round(100 - w.score * 100))}</span></a>`).join("")}</div>` : `<div class="card empty">Weak topics appear after you rate answers in mock interviews or flag questions as difficult.</div>`}
          <div class="sec-h"><h2>Bookmarked</h2><a class="more" href="#/revision?tab=bm">All</a></div>
          ${qList(bm, { empty: "Bookmark questions with <kbd>b</kbd> to keep them here." })}
          <div class="sec-h"><h2>Company readiness</h2><a class="more" href="#/companies">All companies</a></div>
          <div class="card">${cos.map(({ c, r }) => `<a class="weak" href="#/co/${c.id}"><span class="grow small"><b>${esc(c.name)}</b></span><span class="mono tiny faint">${r}%</span><span style="width:90px">${bar(r)}</span></a>`).join("")}</div>
          <div class="sec-h"><h2>Mock interviews</h2><a class="more" href="#/mock">History</a></div>
          ${mockHistoryHtml(4)}
        </div>
      </div>
      <div class="sec-h"><h2>Progress by module</h2></div>
      <div class="mods">${C.modules.map(m => { const ids = moduleIds(m.id); const p = pctOf(ids); return `<a class="card mod-tile" href="#/m/${m.id}"><span class="row">${ico(m.icon)}${esc(m.title)}<span class="grow"></span><span class="mono tiny faint">${ids.filter(isDone).length}/${ids.length}</span></span>${bar(p)}</a>`; }).join("")}</div>`;
  }

  function viewDaily() {
    const ids = buildDaily(S.today());
    const next = ids.find(id => st(id) !== "done") || ids[0];
    if (next) return go(`#/q/${next}?ctx=daily`, true);
    viewDashboard();
  }

  function viewLearn() {
    setChrome("learn", [["Learn"]]);
    page.className = "page";
    page.innerHTML = `<h1>Learn</h1><p class="muted">Pick a module. Progress is saved as you go.</p>
      <div class="qlist" style="margin-top:16px">${C.modules.map((m, i) => { const ids = moduleIds(m.id); return `<a class="ch-row" href="#/m/${m.id}">${ico(m.icon)}<span class="t"><b>${esc(m.long)}</b><span>${esc(m.blurb)}</span></span><span class="p"><small>${ids.filter(isDone).length}/${ids.length}</small>${bar(pctOf(ids))}</span></a>`; }).join("")}</div>
      <div class="qlist" style="margin-top:12px">${NAV2.map(l => `<a class="ch-row" href="${l.href}">${ico(l.icon)}<span class="t"><b>${l.label}</b></span></a>`).join("")}<a class="ch-row" href="#/settings">${ico("gear")}<span class="t"><b>Settings</b></span></a></div>`;
  }

  function chapterRows(cids, numbered = true) {
    return `<div class="qlist">${cids.map((cid, i) => { const c = CH.get(cid), ids = c.questions; return `<a class="ch-row" href="#/c/${cid}">${numbered ? `<span class="n">${String(i + 1).padStart(2, "0")}</span>` : ""}<span class="t"><b>${esc(c.title)}</b><span>${esc(c.blurb)}</span></span><span class="p"><small>${ids.filter(isDone).length}/${ids.length}</small>${bar(pctOf(ids))}</span></a>`; }).join("")}</div>`;
  }

  function viewModule(mid, query) {
    const m = M.get(mid); if (!m) return notFound();
    setChrome(mid, [[m.title]]);
    page.className = "page";
    const ids = moduleIds(mid);
    const groups = [];
    for (const cid of m.chapters) { const g = CH.get(cid).group || ""; let G = groups.find(x => x.g === g); if (!G) groups.push(G = { g, c: [] }); G.c.push(cid); }
    let extra = "";
    if (mid === "dsa") {
      const problems = ids.filter(id => Q.get(id).type === "problem");
      extra = `<div class="sec-h"><h2>Preparation lists</h2></div>
        <div class="grid3">${C.lists.map(l => `<a class="card mod-tile" href="#/browse?list=${l.id}&type=problem"><span class="row">${ico("list")}${esc(l.title)}</span><span class="tiny faint">${l.ids.filter(isDone).length}/${l.ids.length} solved</span>${bar(pctOf(l.ids), "ok")}</a>`).join("")}
        <a class="card mod-tile" href="#/browse?module=dsa&type=problem"><span class="row">${ico("dsa")}Complete pattern-wise collection</span><span class="tiny faint">${problems.filter(isDone).length}/${problems.length} solved</span>${bar(pctOf(problems), "ok")}</a></div>
        <p class="tiny faint" style="margin-top:8px">Lists are views over one problem set: a problem appears once and is shared by every list it belongs to. No company frequency data is shown because none is verified; see each company page for the interview style it is relevant to.</p>`;
    }
    page.innerHTML = `<div class="q-head"><div class="row">${ico(m.icon)}<span class="faint small">${ids.length} questions · ${m.chapters.length} chapters</span></div><h1>${esc(m.long)}</h1><p class="muted" style="margin:0 0 12px">${esc(m.blurb)}</p>
      <div class="row"><div class="grow">${bar(pctOf(ids))}</div><span class="mono tiny faint">${pctOf(ids)}%</span></div>
      <div class="q-actions"><a class="btn sm" href="#/browse?module=${mid}">${ico("list")}All ${m.title} questions</a><a class="btn sm" href="#/mock?kind=${mid}">${ico("mock")}Mock ${m.title} interview</a></div></div>
      ${extra}
      ${groups.map(G => `${G.g ? `<div class="group-h">${esc(G.g)}</div>` : `<div style="height:14px"></div>`}${chapterRows(G.c)}`).join("")}`;
  }

  function viewChapter(cid) {
    const c = CH.get(cid); if (!c) return notFound();
    const m = M.get(c.module);
    setChrome(m.id, [[m.title, `#/m/${m.id}`], [c.title]]);
    page.className = "page";
    page.innerHTML = `<div class="q-head"><span class="faint small">${esc(m.long)}${c.group ? " · " + esc(c.group) : ""}</span><h1>${esc(c.title)}</h1><p class="muted" style="margin:0 0 10px">${esc(c.blurb)}</p>
      <div class="row"><div class="grow">${bar(pctOf(c.questions))}</div><span class="mono tiny faint">${c.questions.filter(isDone).length}/${c.questions.length}</span></div>
      <div class="q-actions">${c.questions.length ? `<a class="btn sm pri" href="#/q/${c.questions.find(id => !isDone(id)) || c.questions[0]}">${ico("play")}${c.questions.some(id => st(id) !== "ns") ? "Continue" : "Start"}</a>` : ""}<a class="btn sm" href="#/mock?chapter=${cid}">${ico("mock")}Mock this chapter</a></div></div>
      ${c.intro ? `<div class="card pattern-intro"><div class="prose">${c.intro}</div></div>` : ""}
      ${qList(c.questions, { sub: false })}`;
    afterRender();
  }

  function viewQuestion(id, query) {
    const q = Q.get(id); if (!q) return notFound();
    const c = CH.get(q.chapter), m = M.get(q.module);
    setChrome(m.id, [[m.title, `#/m/${m.id}`], [c.title, `#/c/${c.id}`], [q.title]]);
    page.className = "page";
    const db = S.db;
    if (st(id) === "ns") S.patch(id, { s: "ip" });
    db.last = id; S.save();
    const ctx = query.get("ctx");
    let seq = c.questions;
    if (ctx === "daily") seq = buildDaily(S.today());
    else if (ctx && ctx.startsWith("list:")) seq = (C.lists.find(l => l.id === ctx.slice(5)) || { ids: c.questions }).ids;
    const i = seq.indexOf(id), prev = i > 0 ? seq[i - 1] : null, next = i >= 0 && i < seq.length - 1 ? seq[i + 1] : null;
    const view = query.get("view") || localStorage.getItem("or:view") || "deep";
    render();
    function render() {
      const it = S.item(id);
      const secs = view === "quick" ? q.sections.filter(s => SEC_ORDER_QUICK.includes(s.k)) : q.sections;
      const pattern = q.pattern && q.pattern !== q.chapter ? CH.get(q.pattern) : null;
      page.innerHTML = `<div class="q-head">
          <div class="q-meta"><span class="lvl ${q.level}">${q.level}</span><span>${TYPE_LABEL[q.type]}</span><span>~${q.time} min</span>
            ${q.lc ? `<a href="https://leetcode.com/problemset/?search=${encodeURIComponent(q.title)}" target="_blank" rel="noopener">LeetCode #${q.lc}</a>` : ""}
            ${pattern ? `<a href="#/c/${pattern.id}">Pattern: ${esc(pattern.title)}</a>` : q.module === "dsa" && q.type === "problem" ? `<span>Pattern: ${esc(c.title)}</span>` : ""}
            ${q.lists.map(l => `<span class="chip">${esc((C.lists.find(x => x.id === l) || {}).title || l)}</span>`).join("")}
            ${q.companies.length ? `<span>Verified at: ${q.companies.map(esc).join(", ")}${q.source ? ` (${esc(q.source)})` : ""}</span>` : ""}</div>
          <h1>${esc(q.title)}</h1>
          <div class="q-meta">${q.tags.map(t => `<a class="chip" href="#/search?q=${encodeURIComponent(t)}">${esc(t)}</a>`).join("")}</div>
          <div class="q-actions">
            <button class="btn sm ${it.s === "done" ? "on" : ""}" data-q="done" title="Mark completed (c)">${ico("check")}${it.s === "done" ? "Completed" : "Mark complete"}</button>
            <button class="btn sm ${it.s === "rev" ? "on" : ""}" data-q="rev" title="Needs revision (r)">${ico("rev")}Revise</button>
            <button class="btn sm ${it.bm ? "on" : ""}" data-q="bm" title="Bookmark (b)">${ico("bookmark")}${it.bm ? "Saved" : "Bookmark"}</button>
            <button class="btn sm ${it.hard ? "on" : ""}" data-q="hard" title="Difficult (d)">${ico("flag")}Difficult</button>
            <a class="btn sm ghost" href="#/mock?q=${id}">${ico("mock")}Practice</a>
            <div class="seg" role="tablist" aria-label="View"><button data-view="quick" class="${view === "quick" ? "on" : ""}">Quick</button><button data-view="deep" class="${view === "deep" ? "on" : ""}">Deep</button></div>
          </div>
          ${it.srs && it.srs.due ? `<div class="tiny faint">Next revision: ${it.srs.due}${it.srs.last ? ` · last rating ${it.srs.last}/4` : ""}</div>` : ""}
        </div>
        ${secs.map(s => `<details class="sec ${s.k}" ${view === "quick" || OPEN_DEEP.has(s.k) ? "open" : ""}><summary>${esc(s.t)}</summary><div class="prose">${s.h}</div></details>`).join("")}
        ${view === "quick" ? `<p class="small faint" style="margin-top:12px">Quick view shows the short answer and what the interviewer listens for. <a href="#" data-view="deep">Open the deep explanation</a>.</p>` : `<div class="row" style="margin-top:8px"><button class="btn sm ghost" data-act="expand">Expand all</button><button class="btn sm ghost" data-act="collapse">Collapse all</button></div>`}
        <details class="sec note-box" ${it.note ? "open" : ""}><summary>My notes</summary><div class="prose"><textarea class="inp" id="note" placeholder="Your own words, a story from your project, a gotcha to remember…">${esc(it.note || "")}</textarea><div class="tiny faint" id="noteSaved" style="margin-top:4px">Saved on this device${S.db.settings.token ? " and synced" : ""}.</div></div></details>
        ${q.relatedChapters && q.relatedChapters.length ? `<div class="sec-h"><h2>Related chapters</h2></div><div class="filters" style="margin-top:0">${q.relatedChapters.map(c => `<a class="chip" href="#/c/${c}">${esc(CH.get(c).title)}</a>`).join("")}</div>` : ""}
        ${q.related.length ? `<div class="sec-h"><h2>Related questions</h2></div>${qList(q.related)}` : ""}
        <div class="q-nav">${prev ? `<a class="card" href="#/q/${prev}${ctx ? "?ctx=" + ctx : ""}"><small>← Previous</small>${esc(Q.get(prev).title)}</a>` : "<span class='grow'></span>"}${next ? `<a class="card nx" href="#/q/${next}${ctx ? "?ctx=" + ctx : ""}"><small>Next →</small>${esc(Q.get(next).title)}</a>` : ""}</div>`;
      afterRender();
      let nt;
      $("#note").addEventListener("input", e => { clearTimeout(nt); nt = setTimeout(() => { S.patch(id, { note: e.target.value }); $("#noteSaved").textContent = "Saved."; }, 400); });
      $$("[data-view]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); localStorage.setItem("or:view", b.dataset.view); viewQuestion(id, new URLSearchParams(ctx ? { ctx, view: b.dataset.view } : { view: b.dataset.view })); }));
    }
    qActions = {
      done: () => { const d = st(id) === "done"; S.setStatus(id, d ? "ip" : "done"); toast(d ? "Marked in progress" : "Completed"); render(); },
      rev: () => { const r = st(id) === "rev"; S.setStatus(id, r ? "ip" : "rev"); toast(r ? "Removed from revision" : "Added to revision (due today)"); render(); },
      bm: () => { const v = !S.item(id).bm; S.patch(id, { bm: v }); toast(v ? "Bookmarked" : "Bookmark removed"); render(); },
      hard: () => { const v = !S.item(id).hard; S.patch(id, { hard: v }); toast(v ? "Flagged as difficult" : "Flag removed"); render(); },
      next: () => next && go(`#/q/${next}${ctx ? "?ctx=" + ctx : ""}`),
      prev: () => prev && go(`#/q/${prev}${ctx ? "?ctx=" + ctx : ""}`),
      view: () => { const v = view === "quick" ? "deep" : "quick"; localStorage.setItem("or:view", v); viewQuestion(id, new URLSearchParams(ctx ? { ctx, view: v } : { view: v })); },
    };
  }
  let qActions = null;

  function viewBrowse(query) {
    setChrome("browse", [["All questions"]]);
    page.className = "page";
    const f = { module: query.get("module") || "", chapter: query.get("chapter") || "", level: query.get("level") || "", type: query.get("type") || "", status: query.get("status") || "", list: query.get("list") || "", text: query.get("text") || "" };
    let ids = C.questions.filter(q =>
      (!f.module || q.module === f.module) && (!f.chapter || q.chapter === f.chapter) && (!f.level || q.level === f.level) && (!f.type || q.type === f.type) &&
      (!f.list || q.lists.includes(f.list))).map(q => q.id);
    if (f.status) ids = ids.filter(id => f.status === "bm" ? S.item(id).bm : f.status === "hard" ? S.item(id).hard : f.status === "due" ? S.isDue(id) : st(id) === f.status);
    if (f.text) { const hits = new Set(search(f.text, 999).map(d => d.href.slice(4))); ids = ids.filter(id => hits.has(id)); }
    const chs = f.module ? M.get(f.module).chapters : C.chapters.map(c => c.id);
    const sel = (name, opts, val, all) => `<select class="inp" data-f="${name}" aria-label="${name}"><option value="">${all}</option>${opts.map(([v, l]) => `<option value="${v}" ${v === val ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
    const listTitle = f.list && (C.lists.find(l => l.id === f.list) || {}).title;
    page.innerHTML = `<h1>${esc(listTitle || (f.module ? M.get(f.module).long + " questions" : "All questions"))}</h1>
      <div class="filters">
        <input class="inp" data-f="text" placeholder="Filter by text…" value="${esc(f.text)}" style="width:180px;height:30px;font-size:13px">
        ${sel("module", C.modules.map(m => [m.id, m.title]), f.module, "All modules")}
        ${sel("chapter", chs.map(c => [c, CH.get(c).title]), f.chapter, "All chapters")}
        ${sel("level", [["Easy", "Easy"], ["Medium", "Medium"], ["Hard", "Hard"]], f.level, "Any difficulty")}
        ${sel("type", Object.entries(TYPE_LABEL), f.type, "Any type")}
        ${sel("status", [["ns", "Not started"], ["ip", "In progress"], ["done", "Completed"], ["rev", "Needs revision"], ["due", "Due today"], ["bm", "Bookmarked"], ["hard", "Difficult"]], f.status, "Any status")}
        ${sel("list", C.lists.map(l => [l.id, l.title]), f.list, "Any list")}
        <span class="faint small">${ids.length} questions</span>
      </div>
      ${qList(ids.sort((a, b) => ORDER.get(a) - ORDER.get(b)), { ctx: f.list ? "list:" + f.list : "", empty: "No questions match these filters." })}`;
    $$("[data-f]").forEach(el => el.addEventListener(el.tagName === "INPUT" ? "change" : "change", () => {
      const p = new URLSearchParams();
      $$("[data-f]").forEach(x => { if (x.value) p.set(x.dataset.f, x.value); });
      if (el.dataset.f === "module") p.delete("chapter");
      go("#/browse?" + p.toString(), true);
    }));
  }

  function viewSearch(query) {
    const qs = query.get("q") || "";
    setChrome("browse", [["Search"]]);
    page.className = "page";
    const res = search(qs, 80);
    page.innerHTML = `<h1>Search</h1><div class="filters"><input class="inp" id="sq" value="${esc(qs)}" placeholder="HashMap internals, Kafka consumer lag, Parking Lot…" style="max-width:520px"></div>
      ${res.length ? `<div class="qlist">${res.map(d => `<a class="qrow" href="${d.href}"><span class="mono tiny faint" style="width:70px;flex:none">${d.kind}</span><span class="t">${hl(d.title, qs)}<span class="sub">${esc(d.sub)}</span></span></a>`).join("")}</div>` : `<div class="card empty">${qs ? "No results." : "Type to search across every module."}</div>`}`;
    const inp = $("#sq"); inp.focus();
    inp.addEventListener("change", () => go("#/search?q=" + encodeURIComponent(inp.value), true));
  }

  function viewCompanies() {
    setChrome("companies", [["Company prep"]]);
    page.className = "page wide";
    page.innerHTML = `<h1>Company preparation</h1>
      <p class="muted">Interview loops as companies describe them publicly, what each round emphasises, and a practice set of questions from this app that fit that style.</p>
      <div class="banner" style="margin:12px 0 16px">Practice sets are <b>commonly relevant</b> to each company's interview style. They are not a verified list of questions asked there, and nothing here guarantees what an interview will contain. Loops change; confirm the current format with your recruiter.</div>
      <div class="grid3">${C.companies.map(c => { const r = companyReady(c); return `<a class="card co-card" href="#/co/${c.id}"><span class="row"><b class="grow">${esc(c.name)}</b><span class="mono tiny faint">${r}%</span></span><span class="tiny faint">${c.kind === "finance" ? "Financial services" : "Product company"} · ${c.practice.length} practice questions</span>${bar(r)}</a>`; }).join("")}</div>`;
  }

  function viewCompany(cid) {
    const c = CO.get(cid); if (!c) return notFound();
    setChrome("companies", [["Company prep", "#/companies"], [c.name]]);
    page.className = "page";
    const r = companyReady(c);
    page.innerHTML = `<div class="q-head"><span class="faint small">${c.kind === "finance" ? "Financial services" : "Product company"}</span><h1>${esc(c.name)}</h1>
      <div class="row"><div class="grow">${bar(r)}</div><span class="mono tiny faint">${r}% ready</span></div>
      <div class="q-actions"><a class="btn sm pri" href="#/mock?company=${c.id}">${ico("mock")}Mixed ${esc(c.name)}-style mock</a>${c.focus.map(m => `<a class="btn sm" href="#/m/${m}">${esc(M.get(m).title)} · ${pctOf(moduleIds(m))}%</a>`).join("")}</div></div>
      ${c.sections.map(s => `<details class="sec" open><summary>${esc(s.t)}</summary><div class="prose">${s.h}</div></details>`).join("")}
      <div class="sec-h"><h2>Practice set</h2><span class="faint small">${c.practice.filter(isDone).length}/${c.practice.length} done</span></div>
      <p class="tiny faint" style="margin:-4px 0 10px">General questions that match this company's interview style. Not verified as asked at ${esc(c.name)}.</p>
      ${qList(c.practice)}`;
  }

  // ---------- revision ----------
  function viewRevision(query) {
    setChrome("revision", [["Revision"]]);
    page.className = "page";
    const tab = query.get("tab") || "due";
    const items = Object.entries(S.db.items).filter(([id]) => Q.has(id));
    const lists = {
      due: { t: "Due today", ids: items.filter(([id]) => S.isDue(id)).sort((a, b) => (a[1].srs.due > b[1].srs.due ? 1 : -1)).map(([id]) => id) },
      rev: { t: "Needs revision", ids: items.filter(([, v]) => v.s === "rev").map(([id]) => id) },
      hard: { t: "Difficult", ids: items.filter(([, v]) => v.hard).map(([id]) => id) },
      bm: { t: "Bookmarked", ids: items.filter(([, v]) => v.bm).map(([id]) => id) },
      upcoming: { t: "Upcoming", ids: items.filter(([id, v]) => v.srs && v.srs.due && !S.isDue(id)).sort((a, b) => (a[1].srs.due > b[1].srs.due ? 1 : -1)).map(([id]) => id) },
      weak: { t: "Weak areas" },
    };
    const counts = { ns: 0, ip: 0, done: 0, rev: 0 };
    C.questions.forEach(q => counts[st(q.id)]++);
    let body;
    if (tab === "weak") {
      const w = weakAreas();
      const byMod = C.modules.map(m => { const ids = moduleIds(m.id); const touched = ids.filter(id => S.item(id).srs && S.item(id).srs.last); const avg = touched.length ? touched.reduce((a, id) => a + S.item(id).srs.last, 0) / touched.length : 0; return { m, avg, n: touched.length }; }).filter(x => x.n);
      body = `${byMod.length ? `<div class="sec-h"><h2>Average self-rating by module</h2></div><div class="card">${byMod.map(x => `<a class="weak" href="#/m/${x.m.id}"><span class="grow small"><b>${esc(x.m.title)}</b> <span class="faint">· ${x.n} rated</span></span><span class="mono tiny">${x.avg.toFixed(1)}/4</span><span style="width:110px">${bar(Math.round(x.avg * 25), x.avg >= 3 ? "ok" : "")}</span></a>`).join("")}</div>` : ""}
        <div class="sec-h"><h2>Weakest chapters</h2></div>
        ${w.length ? `<div class="card">${w.map(x => `<a class="weak" href="#/c/${x.ch}"><span class="grow"><b class="small">${esc(CH.get(x.ch).title)}</b><span class="tiny faint" style="display:block">${M.get(CH.get(x.ch).module).title} · ${x.bad} weak signal${x.bad > 1 ? "s" : ""} across ${x.touched} touched${x.avg ? ` · avg ${x.avg.toFixed(1)}/4` : ""}</span></span><a class="btn sm" href="#/mock?chapter=${x.ch}">Drill</a></a>`).join("")}</div>` : `<div class="card empty">No weak signals yet. Ratings of 1–2 in mock interviews, “Needs revision” and “Difficult” flags feed this view.</div>`}`;
    } else body = qList(lists[tab].ids, { empty: tab === "due" ? "Nothing due today." : "Empty." });
    page.innerHTML = `<h1>Revision</h1><p class="muted">Spaced repetition: rate an answer 1–4 and the next review is scheduled for you (missed → tomorrow; nailed → days to weeks later).</p>
      <div class="grid4" style="margin:14px 0">${Object.entries(S.STATUS).map(([k, l]) => `<a class="card stat" href="#/browse?status=${k}" style="text-decoration:none;color:inherit"><div class="k">${l}</div><div class="v">${counts[k]}</div></a>`).join("")}</div>
      <div class="filters">${Object.entries(lists).map(([k, v]) => `<a class="chip ${k === tab ? "on" : ""}" href="#/revision?tab=${k}">${v.t}${v.ids ? ` · ${v.ids.length}` : ""}</a>`).join("")}
        ${lists.due.ids.length && tab === "due" ? `<a class="btn sm pri" style="margin-left:auto" href="#/mock?source=due">${ico("play")}Review due as a quiz</a>` : ""}</div>
      ${body}`;
  }

  // ---------- mock interviews ----------
  const MOCK_KINDS = [
    { k: "dsa", t: "DSA coding", f: q => q.module === "dsa" && q.type === "problem", mins: 25 },
    { k: "java", t: "Java technical", f: q => q.module === "java", mins: 4 },
    { k: "spring", t: "Spring Boot", f: q => q.module === "spring", mins: 4 },
    { k: "backend", t: "Backend engineering", f: q => q.module === "backend" || q.module === "database", mins: 5 },
    { k: "lld", t: "LLD", f: q => q.module === "lld" && q.type === "design", mins: 35, alt: q => q.module === "lld" },
    { k: "hld", t: "HLD", f: q => q.module === "hld" && q.type === "design", mins: 35, alt: q => q.module === "hld" },
    { k: "production", t: "Production troubleshooting", f: q => q.module === "production" && q.type === "scenario", mins: 8 },
    { k: "cloud", t: "Cloud & DevOps", f: q => q.module === "cloud", mins: 4 },
    { k: "ai", t: "AI engineering", f: q => q.module === "ai", mins: 5 },
    { k: "database", t: "Database & SQL", f: q => q.module === "database", mins: 5 },
    { k: "behavioral", t: "Behavioral", f: q => q.module === "behavioral", mins: 5 },
  ];
  const minsFor = q => ({ problem: 25, design: 35, scenario: 8, coding: 10, behavioral: 5 })[q.type] || 4;
  let mock = null;
  let aiStatus = null;

  function mockHistoryHtml(n) {
    const ms = S.db.mocks.slice(0, n);
    if (!ms.length) return `<div class="card empty">No mock interviews yet.</div>`;
    return `<div class="card">${ms.map(m => { const rated = m.results.filter(r => r.rating); const avg = rated.length ? rated.reduce((a, r) => a + r.rating, 0) / rated.length : 0;
      return `<div class="weak"><span class="grow small"><b>${esc(m.title || m.kind)}</b><span class="tiny faint" style="display:block">${new Date(m.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })} · ${m.results.length} questions</span></span><span class="mono tiny">${avg ? avg.toFixed(1) + "/4" : "–"}</span><span style="width:80px">${bar(Math.round(avg * 25), avg >= 3 ? "ok" : "")}</span></div>`; }).join("")}</div>`;
  }

  function viewMockSetup(query) {
    setChrome("mock", [["Mock interview"]]);
    page.className = "page";
    if (mock && !mock.finished && !query.toString()) return viewMockRun();
    const pre = { kind: query.get("kind") || "", company: query.get("company") || "", chapter: query.get("chapter") || "", q: query.get("q") || "", source: query.get("source") || "" };
    if (pre.q && Q.has(pre.q)) return startMock({ title: `Practice: ${Q.get(pre.q).title}`, kind: Q.get(pre.q).module, ids: [pre.q] });
    if (pre.chapter && CH.has(pre.chapter)) { const c = CH.get(pre.chapter); return startMock({ title: `Chapter drill: ${c.title}`, kind: c.module, ids: pickIds(c.questions, 5, "mixed") }); }
    if (pre.source === "due") { const due = C.questions.filter(q => S.isDue(q.id)).map(q => q.id); if (due.length) return startMock({ title: "Revision quiz", kind: "revision", ids: due.slice(0, 15) }); }
    const kinds = [...MOCK_KINDS.map(k => [k.k, k.t]), ["company", "Mixed company-specific"]];
    page.innerHTML = `<h1>Mock interview</h1><p class="muted">One question at a time. Think, write your answer, then reveal what the interviewer expects, tick the points you covered and rate yourself. Ratings feed revision and weak-area analysis.</p>
      <div class="card pad stack" style="margin-top:14px">
        <div class="field"><label for="mk">Interview type</label><select class="inp" id="mk">${kinds.map(([k, t]) => `<option value="${k}" ${k === (pre.company ? "company" : pre.kind) ? "selected" : ""}>${t}</option>`).join("")}</select></div>
        <div class="field ${pre.company ? "" : "hide"}" id="coF"><label for="mco">Company</label><select class="inp" id="mco">${C.companies.map(c => `<option value="${c.id}" ${c.id === pre.company ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
        <div class="grid2"><div class="field"><label for="mn">Questions</label><select class="inp" id="mn">${[1, 3, 5, 8, 10].map(n => `<option ${n === 5 ? "selected" : ""}>${n}</option>`).join("")}</select></div>
        <div class="field"><label for="ms">Pick from</label><select class="inp" id="ms"><option value="mixed">Balanced mix</option><option value="new">Not yet completed</option><option value="weak">Weak and flagged first</option><option value="any">Anything (random)</option></select></div></div>
        <div class="row"><label class="row small"><input type="checkbox" id="mt" checked> Show a timer</label><span class="grow"></span><button class="btn pri" id="mgo">${ico("play")}Start interview</button></div>
        <div class="tiny faint" id="aiNote"></div>
      </div>
      <div class="sec-h"><h2>History</h2></div>${mockHistoryHtml(20)}`;
    $("#mk").addEventListener("change", e => $("#coF").classList.toggle("hide", e.target.value !== "company"));
    checkAi().then(ok => { const n = $("#aiNote"); if (n) n.textContent = ok ? "AI interviewer available: after each answer you can ask it for feedback and a follow-up question." : S.db.settings.server ? "AI interviewer is not enabled on your sync server." : "Optional AI interviewer: connect a sync server with AI enabled in Settings. Everything else works offline."; });
    $("#mgo").addEventListener("click", () => {
      const k = $("#mk").value, n = +$("#mn").value, src = $("#ms").value;
      let ids, title;
      if (k === "company") { const c = CO.get($("#mco").value); ids = pickIds(c.practice, n, src); title = `${c.name}-style mixed interview`; }
      else { const K = MOCK_KINDS.find(x => x.k === k); let pool = C.questions.filter(K.f); if (pool.length < n && K.alt) pool = C.questions.filter(K.alt); ids = pickIds(pool.map(q => q.id), n, src); title = `${K.t} interview`; }
      if (!ids.length) return toast("No questions for this selection yet");
      startMock({ title, kind: k, ids, company: k === "company" ? $("#mco").value : null, timer: $("#mt").checked });
    });
  }
  function pickIds(pool, n, src) {
    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    if (src === "new") return shuffle(pool.filter(id => !isDone(id))).concat(shuffle(pool.filter(isDone))).slice(0, n);
    if (src === "weak") { const w = id => { const it = S.item(id); return (it.hard ? 2 : 0) + (it.s === "rev" ? 2 : 0) + (S.isDue(id) ? 1 : 0) + (it.srs && it.srs.last <= 2 ? 2 : 0); }; return shuffle(pool).sort((a, b) => w(b) - w(a)).slice(0, n); }
    if (src === "any") return shuffle(pool).slice(0, n);
    // balanced: spread across chapters and difficulty
    const byCh = new Map(); for (const id of shuffle(pool)) { const c = Q.get(id).chapter; if (!byCh.has(c)) byCh.set(c, []); byCh.get(c).push(id); }
    const out = [], lanes = shuffle([...byCh.values()]);
    while (out.length < n && lanes.some(l => l.length)) for (const l of lanes) { if (l.length && out.length < n) out.push(l.shift()); }
    return out;
  }
  function startMock(o) {
    mock = { id: "m" + Date.now().toString(36), at: Date.now(), title: o.title, kind: o.kind, company: o.company || null, ids: o.ids, i: 0, timer: o.timer !== false, results: o.ids.map(id => ({ id })), phase: "think", t0: Date.now() };
    go("#/mock/run", true);
  }
  let tick = 0;
  function viewMockRun() {
    if (!mock) return go("#/mock", true);
    setChrome("mock", [["Mock interview", "#/mock"], [mock.title]]);
    page.className = "page";
    clearInterval(tick);
    if (mock.finished) return mockSummary();
    const q = Q.get(mock.ids[mock.i]), r = mock.results[mock.i];
    const limit = minsFor(q) * 60;
    const sec = k => q.sections.find(s => s.k === k);
    const kps = keyPoints(q);
    const statement = q.type === "problem" ? (sec("statement") ? sec("statement").h : "") + (sec("example") ? sec("example").h : "") + (sec("constraints") ? sec("constraints").h : "") : "";
    page.innerHTML = `<div class="row" style="margin-bottom:12px"><span class="small faint">Question ${mock.i + 1} of ${mock.ids.length}</span><span class="grow"></span>${mock.timer ? `<span class="timer" id="tm">0:00</span><span class="faint small">/ ${minsFor(q)}:00</span>` : ""}<button class="btn sm ghost" data-m="quit">End</button></div>
      ${bar(Math.round(mock.i * 100 / mock.ids.length))}
      <div class="card mock-q" style="margin-top:14px"><div class="q-meta"><span class="lvl ${q.level}">${q.level}</span><span>${TYPE_LABEL[q.type]}</span><span>${esc(M.get(q.module).title)} · ${esc(CH.get(q.chapter).title)}</span></div>
        <div class="qt">${esc(q.type === "problem" ? q.title : interviewPrompt(q))}</div>${statement ? `<div class="prose" style="padding:6px 0 0">${statement}</div>` : ""}</div>
      ${r.phase === "reveal" || mock.phase === "reveal" ? revealHtml(q, r, kps) : `<div class="field" style="margin-top:14px"><label for="ans">Your answer${q.type === "problem" ? " (approach, complexity, code)" : q.type === "design" ? " (requirements, components, data model, trade-offs)" : ""}</label>
        <textarea class="inp" id="ans" rows="9" placeholder="Answer as you would out loud. Bullet points are fine.">${esc(r.answer || "")}</textarea></div>
        <div class="row" style="margin-top:12px"><button class="btn ghost" data-m="skip">Skip</button><span class="grow"></span><button class="btn pri" data-m="submit">Submit & reveal</button></div>`}`;
    if (mock.timer && mock.phase === "think") {
      const tm = $("#tm");
      const upd = () => { const s = Math.floor((Date.now() - mock.t0) / 1000); tm.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; tm.classList.toggle("over", s > limit); };
      upd(); tick = setInterval(() => { if (!document.body.contains(tm)) return clearInterval(tick); upd(); }, 1000);
    } else if (mock.timer && $("#tm")) { const s = r.secs || 0; $("#tm").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
    const ans = $("#ans"); if (ans) { ans.focus(); ans.addEventListener("input", () => { r.answer = ans.value; }); }
    afterRender();
  }
  function interviewPrompt(q) {
    // Titles are written as questions already ("How does HashMap work internally?"); designs read "Design X".
    if (q.type === "design" && !/^design\b/i.test(q.title)) return `Design: ${q.title}`;
    if (q.type === "scenario") return `Production incident: ${q.title}. How do you investigate and fix it?`;
    return q.title;
  }
  function keyPoints(q) {
    const s = q.sections.find(x => x.k === "keypoints");
    const src = s ? s.h : (q.sections.find(x => x.k === "quick") || { h: "" }).h;
    const lis = [...src.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => plain(m[1])).filter(Boolean);
    if (lis.length) return lis.slice(0, 8);
    return plain(src).split(/(?<=[.!?])\s+/).filter(x => x.length > 12).slice(0, 5);
  }
  function revealHtml(q, r, kps) {
    const quick = q.sections.find(s => s.k === "quick");
    const rest = q.sections.filter(s => !["quick", "keypoints", "statement", "example", "constraints"].includes(s.k));
    return `${r.answer ? `<details class="sec"><summary>Your answer</summary><div class="prose" style="white-space:pre-wrap">${esc(r.answer)}</div></details>` : ""}
      <details class="sec quick" open><summary>Expected answer</summary><div class="prose">${quick ? quick.h : ""}</div></details>
      <details class="sec keypoints" open><summary>What the interviewer listens for · tick what you covered</summary><div class="prose kp-check">${kps.map((k, i) => `<label><input type="checkbox" data-kp="${i}" ${(r.hits || []).includes(i) ? "checked" : ""}><span>${esc(k)}</span></label>`).join("")}</div></details>
      <details class="sec"><summary>Full explanation</summary><div class="prose">${rest.map(s => `<h4>${esc(s.t)}</h4>${s.h}`).join("")}</div></details>
      <div class="ai-box hide" id="aiBox" style="margin-top:10px"></div>
      <div class="sec-h"><h2>How did you do?</h2><span class="grow"></span><button class="btn sm ghost hide" id="aiBtn">${ico("ai")}Ask the AI interviewer</button></div>
      <div class="rate">${[[1, "Missed", "Couldn't answer"], [2, "Partial", "Gaps or errors"], [3, "Good", "Solid, minor gaps"], [4, "Nailed", "Interview-ready"]].map(([n, l, d]) => `<button class="r${n} ${r.rating === n ? "on" : ""}" data-rate="${n}">${l}<small>${d}</small></button>`).join("")}</div>
      <div class="row" style="margin-top:14px"><a class="btn ghost sm" href="#/q/${q.id}" target="_blank">Open question page</a><span class="grow"></span><button class="btn pri" data-m="next" ${r.rating ? "" : "disabled"}>${mock.i === mock.ids.length - 1 ? "Finish" : "Next question"}</button></div>`;
  }
  async function checkAi() {
    if (aiStatus !== null) return aiStatus;
    if (!S.db.settings.server || !S.db.settings.token) return (aiStatus = false);
    try { const r = await S.api("/api/ai/status"); aiStatus = !!(r && r.enabled); } catch { aiStatus = false; }
    return aiStatus;
  }
  function mockAction(a, el) {
    if (!mock) return;
    const r = mock.results[mock.i], q = Q.get(mock.ids[mock.i]);
    if (a === "submit" || a === "skip") {
      r.secs = Math.round((Date.now() - mock.t0) / 1000); r.of = keyPoints(q).length; r.hits = r.hits || []; r.skipped = a === "skip";
      mock.phase = "reveal"; viewMockRun();
      checkAi().then(ok => { const b = $("#aiBtn"); if (ok && b) b.classList.remove("hide"); });
    } else if (a === "next") {
      if (!r.rating) return;
      if (mock.i < mock.ids.length - 1) { mock.i++; mock.phase = "think"; mock.t0 = Date.now(); viewMockRun(); }
      else finishMock();
    } else if (a === "quit") {
      if (mock.results.some(x => x.rating)) finishMock(); else { mock = null; go("#/mock", true); }
    }
  }
  function finishMock() {
    mock.finished = true;
    const results = mock.results.filter(r => r.rating).map(r => ({ id: r.id, rating: r.rating, secs: r.secs || 0, hit: (r.hits || []).length, of: r.of || 0 }));
    S.addMock({ id: mock.id, at: mock.at, kind: mock.kind, title: mock.title, company: mock.company, results });
    viewMockRun();
  }
  function mockSummary() {
    const rs = mock.results.filter(r => r.rating);
    const avg = rs.length ? rs.reduce((a, r) => a + r.rating, 0) / rs.length : 0;
    const kp = rs.reduce((a, r) => a + (r.hits || []).length, 0), kpOf = rs.reduce((a, r) => a + (r.of || 0), 0);
    const weak = rs.filter(r => r.rating <= 2);
    page.innerHTML = `<h1>Interview complete</h1><p class="muted">${esc(mock.title)}</p>
      <div class="grid3" style="margin:14px 0"><div class="card stat"><div class="k">Average rating</div><div class="v">${avg.toFixed(1)}<small>/ 4</small></div></div>
      <div class="card stat"><div class="k">Key points covered</div><div class="v">${kp}<small>/ ${kpOf}</small></div></div>
      <div class="card stat"><div class="k">Scheduled for revision</div><div class="v">${weak.length}</div></div></div>
      <div class="qlist">${rs.map(r => `<a class="qrow" href="#/q/${r.id}"><span class="dot ${r.rating >= 3 ? "done" : "rev"}"></span><span class="t">${esc(Q.get(r.id).title)}<span class="sub">${esc(CH.get(Q.get(r.id).chapter).title)} · ${Math.round((r.secs || 0) / 60)} min · ${(r.hits || []).length}/${r.of || 0} points</span></span><span class="meta mono">${r.rating}/4</span></a>`).join("")}</div>
      ${weak.length ? `<div class="banner info" style="margin-top:14px">Revisit: ${[...new Set(weak.map(r => CH.get(Q.get(r.id).chapter).title))].map(esc).join(", ")}. These questions are due again tomorrow.</div>` : ""}
      <div class="row" style="margin-top:16px"><a class="btn" href="#/revision?tab=weak">Weak-area analysis</a><span class="grow"></span><button class="btn pri" data-m="again">New interview</button></div>`;
  }
  async function askAi() {
    const r = mock.results[mock.i], q = Q.get(mock.ids[mock.i]);
    const box = $("#aiBox"), btn = $("#aiBtn");
    box.classList.remove("hide"); box.innerHTML = `<span class="faint small">The AI interviewer is reading your answer…</span>`; btn.disabled = true;
    try {
      const res = await S.api("/api/ai/evaluate", { method: "POST", body: JSON.stringify({ questionId: q.id, answer: r.answer || "", followUpAnswer: r.followUpAnswer || null, followUpQuestion: r.followUp || null }) });
      r.followUp = res.followUpQuestion;
      box.innerHTML = `<b class="small">AI interviewer</b> ${res.suggestedRating ? `<span class="mono tiny faint">suggested rating ${res.suggestedRating}/4</span>` : ""}
        <div class="prose" style="padding:6px 0 0;white-space:pre-wrap">${esc(res.feedback)}</div>
        ${res.followUpQuestion ? `<div class="field" style="margin-top:8px"><label>Follow-up: ${esc(res.followUpQuestion)}</label><textarea class="inp" id="fu" rows="4" style="min-height:90px"></textarea><div class="row" style="margin-top:8px"><span class="grow"></span><button class="btn sm" id="fuGo">Answer follow-up</button></div></div>` : ""}`;
      const fu = $("#fuGo"); if (fu) fu.addEventListener("click", () => { r.followUpAnswer = $("#fu").value; askAi(); });
    } catch (e) { box.innerHTML = `<span class="small" style="color:var(--bad)">AI interviewer unavailable: ${esc(e.message)}</span>`; }
    btn.disabled = false;
  }

  // ---------- settings ----------
  function viewSettings() {
    setChrome("settings", [["Settings"]]);
    page.className = "page";
    const s = S.db.settings;
    page.innerHTML = `<h1>Settings</h1>
      <div class="sec-h"><h2>Appearance</h2></div>
      <div class="card pad row"><span class="grow">Theme</span><div class="seg"><button data-theme="dark" class="${s.theme === "dark" ? "on" : ""}">Dark</button><button data-theme="light" class="${s.theme === "light" ? "on" : ""}">Light</button></div></div>
      <div class="sec-h" id="daily"><h2>Daily target</h2><span class="faint small">questions per day</span></div>
      <div class="card pad"><div class="daily-cfg">${BUCKETS.map(b => `<label for="t-${b.k}">${b.label}</label><input class="inp" type="number" min="0" max="10" id="t-${b.k}" data-t="${b.k}" value="${+s.target[b.k] || 0}">`).join("")}</div>
        <div class="row" style="margin-top:12px"><span class="tiny faint grow">Due revisions are picked first, then questions in progress, then new ones in beginner-to-advanced order.</span><button class="btn sm" id="regen">Rebuild today's plan</button></div></div>
      <div class="sec-h"><h2>Sync & AI interviewer</h2><span class="faint small">optional</span></div>
      <div class="card pad stack">
        <p class="small muted" style="margin:0">Everything works offline on this device. To keep web and Android in step, run the Offer Ready server (see the repository README) and sign in. The server can also host the optional AI interviewer.</p>
        <div class="field"><label for="srv">Server URL</label><input class="inp" id="srv" placeholder="https://your-server.example.com" value="${esc(s.server)}"></div>
        ${s.token ? `<div class="row"><span class="grow small">Signed in as <b>${esc(s.user)}</b>${s.lastSync ? ` · last sync ${new Date(s.lastSync).toLocaleString()}` : ""}</span><button class="btn sm" id="syncNow">Sync now</button><button class="btn sm ghost" id="signOut">Sign out</button></div>`
        : `<div class="grid2"><div class="field"><label for="em">Email</label><input class="inp" id="em" type="email" autocomplete="username"></div><div class="field"><label for="pw">Password</label><input class="inp" id="pw" type="password" autocomplete="current-password"></div></div>
          <div class="row"><span class="grow tiny faint">Your password goes only to the server above.</span><button class="btn sm" id="reg">Create account</button><button class="btn sm pri" id="login">Sign in</button></div>`}
        <div class="tiny" id="syncMsg"></div>
      </div>
      <div class="sec-h"><h2>Your data</h2></div>
      <div class="card pad row wrap"><button class="btn sm" id="exp">Export backup</button><label class="btn sm">Import backup<input type="file" id="imp" accept="application/json" class="sr"></label><span class="grow"></span><button class="btn sm ghost" id="rst" style="color:var(--bad)">Reset progress</button></div>
      <div class="sec-h"><h2>Keyboard shortcuts</h2></div>
      <div class="card pad">${kbdHelp()}</div>
      <div class="sec-h"><h2>About the content</h2></div>
      <div class="card pad small muted">Questions are curated for senior Java backend interviews. Company pages describe publicly documented interview formats and list questions that fit each style; they are not verified lists of questions asked, and no frequency data is invented. Version: ${C.questions.length} questions in ${C.chapters.length} chapters.</div>`;
    $$("[data-theme]").forEach(b => b.addEventListener("click", () => { S.db.settings.theme = b.dataset.theme; S.save(); applyTheme(); viewSettings(); }));
    $$("[data-t]").forEach(i => i.addEventListener("change", () => { S.db.settings.target[i.dataset.t] = Math.max(0, Math.min(10, +i.value || 0)); S.save(); }));
    $("#regen").addEventListener("click", () => { buildDaily(S.today(), true); toast("Today's plan rebuilt"); });
    $("#srv").addEventListener("change", e => { S.db.settings.server = e.target.value.trim(); aiStatus = null; S.save(); });
    const msg = t => { $("#syncMsg").textContent = t; };
    const doAuth = kind => async () => { const em = $("#em").value.trim(), pw = $("#pw").value; if (!S.db.settings.server) return msg("Enter the server URL first."); if (!em || pw.length < 8) return msg("Enter your email and a password of at least 8 characters."); msg("Connecting…"); try { await S.auth(kind, em, pw); aiStatus = null; toast("Signed in and synced"); viewSettings(); } catch (e) { msg(e.message); } };
    if ($("#login")) { $("#login").addEventListener("click", doAuth("login")); $("#reg").addEventListener("click", doAuth("register")); }
    if ($("#syncNow")) { $("#syncNow").addEventListener("click", async () => { msg("Syncing…"); try { await S.sync(); toast("Synced"); viewSettings(); } catch (e) { msg(e.message); } }); $("#signOut").addEventListener("click", () => { S.signOut(); aiStatus = null; viewSettings(); }); }
    $("#exp").addEventListener("click", () => { const blob = new Blob([S.exportJson()], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `offer-ready-backup-${S.today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
    $("#imp").addEventListener("change", async e => { const f = e.target.files[0]; if (!f) return; try { S.importJson(await f.text()); toast("Backup restored"); viewSettings(); } catch (err) { toast(err.message); } });
    $("#rst").addEventListener("click", () => confirmBox("Reset all progress?", "Statuses, notes, bookmarks, revision schedule and mock history on this device will be deleted. Export a backup first if you may want them back.", "Reset", () => { S.reset(); toast("Progress reset"); viewSettings(); }));
  }
  const kbdHelp = () => `<div class="kbd-help">${[["/ or Ctrl K", "Search everything"], ["g then d", "Dashboard"], ["g then m", "Mock interview"], ["g then r", "Revision"], ["g then c", "Company prep"], ["c", "Mark question complete"], ["r", "Toggle needs revision"], ["b", "Bookmark"], ["d", "Flag difficult"], ["v", "Quick / deep view"], ["j / k or → / ←", "Next / previous question"], ["1–4", "Rate answer (mock interview)"], ["?", "This help"]].map(([k, d]) => `<span>${k.split(" ").map(x => /^(or|then)$/.test(x) ? `<span class="faint small">${x}</span>` : `<kbd>${x}</kbd>`).join(" ")}</span><span class="small">${d}</span>`).join("")}</div>`;

  function confirmBox(title, text, okLabel, onOk) {
    const w = document.createElement("div"); w.className = "modal-wrap";
    w.innerHTML = `<div class="card modal" role="dialog" aria-modal="true"><h2>${esc(title)}</h2><p class="small muted">${esc(text)}</p><div class="row"><span class="grow"></span><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>${esc(okLabel)}</button></div></div>`;
    document.body.appendChild(w);
    const close = () => w.remove();
    w.addEventListener("click", e => { if (e.target === w || e.target.hasAttribute("data-x")) close(); if (e.target.hasAttribute("data-ok")) { close(); onOk(); } });
  }
  function showHelp() {
    const w = document.createElement("div"); w.className = "modal-wrap";
    w.innerHTML = `<div class="card modal"><div class="row" style="margin-bottom:12px"><h2 class="grow">Keyboard shortcuts</h2><button class="btn sm ghost" data-x>Close</button></div>${kbdHelp()}</div>`;
    document.body.appendChild(w);
    w.addEventListener("click", e => { if (e.target === w || e.target.hasAttribute("data-x")) w.remove(); });
  }

  // ---------- search palette ----------
  function openPalette() {
    if ($(".pal-wrap")) return;
    const w = document.createElement("div"); w.className = "pal-wrap";
    w.innerHTML = `<div class="pal" role="dialog" aria-label="Search"><input placeholder="Search questions, chapters, companies…" aria-label="Search" autocomplete="off" spellcheck="false"><div class="res"></div><div class="foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></div></div>`;
    document.body.appendChild(w);
    const inp = $("input", w), res = $(".res", w);
    let hits = [], sel = 0;
    const draw = () => {
      const v = inp.value.trim();
      hits = v ? search(v, 30) : [];
      if (!v) {
        const recent = [S.db.last, ...buildDaily(S.today())].filter((x, i, a) => x && Q.has(x) && a.indexOf(x) === i).slice(0, 6);
        hits = recent.map(id => IDX.find(d => d.href === `#/q/${id}`));
      }
      sel = Math.min(sel, Math.max(0, hits.length - 1));
      res.innerHTML = hits.length ? (v ? "" : `<div class="tiny faint" style="padding:6px 12px">Recent and today</div>`) + hits.map((d, i) => `<a class="hit ${i === sel ? "sel" : ""}" href="${d.href}"><span class="ty">${d.kind}</span><span class="grow"><b>${hl(d.title, v)}</b><span>${esc(d.sub)}</span></span></a>`).join("") : `<div class="empty">No results for “${esc(v)}”.</div>`;
    };
    const close = () => w.remove();
    inp.addEventListener("input", () => { sel = 0; draw(); });
    inp.addEventListener("keydown", e => {
      if (e.key === "ArrowDown") { sel = Math.min(hits.length - 1, sel + 1); draw(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
      else if (e.key === "Enter") { if (hits[sel]) { close(); go(hits[sel].href); } else if (inp.value.trim()) { close(); go("#/search?q=" + encodeURIComponent(inp.value.trim())); } }
      else if (e.key === "Escape") close();
    });
    w.addEventListener("click", e => { if (e.target === w) close(); else if (e.target.closest(".hit")) close(); });
    draw(); inp.focus();
  }

  // ---------- post-render: copy buttons + diagrams ----------
  let mermaidP = null;
  function afterRender() {
    const mm = $$(".mmd:not([data-done])", page);
    if (!mm.length) return;
    mermaidP = mermaidP || new Promise((res, rej) => { const s = document.createElement("script"); s.src = "js/vendor/mermaid.min.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    mermaidP.then(async () => {
      const dark = S.db.settings.theme !== "light";
      window.mermaid.initialize({ startOnLoad: false, theme: dark ? "dark" : "neutral", securityLevel: "strict", fontFamily: "Inter, sans-serif", themeVariables: dark ? { background: "#111216", primaryColor: "#1b1d23", primaryBorderColor: "#3a3d46", lineColor: "#6f747e", primaryTextColor: "#e7e8eb" } : {} });
      for (const el of mm) {
        if (!document.body.contains(el)) continue;
        el.dataset.done = "1";
        try { const { svg } = await window.mermaid.render("mmd" + Math.random().toString(36).slice(2), el.dataset.src); el.innerHTML = svg; }
        catch { el.dataset.done = "err"; }
      }
    }).catch(() => {});
  }

  // ---------- events ----------
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-act],[data-q],[data-m],[data-rate],.copy,[data-kp]");
    if (!t) return;
    if (t.classList.contains("copy")) {
      const code = t.parentElement.querySelector("code").innerText;
      (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => { t.textContent = "Copied"; setTimeout(() => (t.textContent = "Copy"), 1200); }).catch(() => toast("Copy failed"));
      return;
    }
    if (t.dataset.kp !== undefined && mock) { const r = mock.results[mock.i]; r.hits = $$("[data-kp]").filter(x => x.checked).map(x => +x.dataset.kp); return; }
    const a = t.dataset.act;
    if (a === "search") openPalette();
    else if (a === "theme") { S.db.settings.theme = S.db.settings.theme === "light" ? "dark" : "light"; S.save(); applyTheme(); route(); }
    else if (a === "drawer") { $("#drawer").classList.add("open"); $("#scrim").classList.add("open"); }
    else if (a === "help") showHelp();
    else if (a === "expand") $$("details.sec", page).forEach(d => (d.open = true));
    else if (a === "collapse") $$("details.sec", page).forEach(d => (d.open = false));
    if (t.dataset.q && qActions) qActions[t.dataset.q]();
    if (t.dataset.m) { if (t.dataset.m === "again") { mock = null; go("#/mock", true); } else mockAction(t.dataset.m, t); }
    if (t.dataset.rate && mock) { mock.results[mock.i].rating = +t.dataset.rate; $$(".rate button").forEach(b => b.classList.toggle("on", b === t)); const n = $('[data-m="next"]'); if (n) n.disabled = false; }
  });
  document.addEventListener("click", e => { if (e.target.id === "aiBtn" || e.target.closest("#aiBtn")) askAi(); }, true);
  $("#scrim").addEventListener("click", closeDrawer);

  let gPending = 0;
  document.addEventListener("keydown", e => {
    const tag = (e.target.tagName || "").toLowerCase();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); return; }
    if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable || e.ctrlKey || e.metaKey || e.altKey) return;
    if ($(".pal-wrap") || $(".modal-wrap")) { if (e.key === "Escape") { const m = $(".modal-wrap"); if (m) m.remove(); } return; }
    const k = e.key;
    if (gPending && Date.now() - gPending < 1200) {
      gPending = 0;
      const dest = { d: "#/", h: "#/", m: "#/mock", r: "#/revision", c: "#/companies", s: "#/settings", a: "#/browse" }[k];
      if (dest) { go(dest); e.preventDefault(); }
      return;
    }
    if (k === "/") { e.preventDefault(); openPalette(); }
    else if (k === "g") gPending = Date.now();
    else if (k === "?") showHelp();
    else if (/^#\/q\//.test(location.hash) && qActions) {
      const map = { c: "done", r: "rev", b: "bm", d: "hard", v: "view", j: "next", ArrowRight: "next", k: "prev", ArrowLeft: "prev" };
      if (map[k]) { e.preventDefault(); qActions[map[k]](); }
    } else if (/^#\/mock\/run/.test(location.hash) && mock && /^[1-4]$/.test(k) && $(".rate")) {
      const b = $(`[data-rate="${k}"]`); if (b) b.click();
    }
  });

  // ---------- router ----------
  function go(h, replace) { if (replace) { history.replaceState(null, "", h); route(); } else if (location.hash === h) route(); else location.hash = h; }
  function notFound() { setChrome("", [["Not found"]]); page.innerHTML = `<div class="card empty">That page doesn't exist. <a href="#/">Back to the dashboard</a>.</div>`; }
  function route() {
    const h = location.hash.slice(1) || "/";
    const [path0, qs] = h.split("?");
    const path = path0.split("#")[0];
    const query = new URLSearchParams(qs || "");
    const parts = path.split("/").filter(Boolean);
    qActions = null;
    clearInterval(tick);
    window.scrollTo(0, 0);
    const [a, b] = parts;
    if (!a) viewDashboard();
    else if (a === "daily") viewDaily();
    else if (a === "learn") viewLearn();
    else if (a === "m") viewModule(b, query);
    else if (a === "c") viewChapter(b);
    else if (a === "q") viewQuestion(b, query);
    else if (a === "browse") viewBrowse(query);
    else if (a === "search") viewSearch(query);
    else if (a === "companies") viewCompanies();
    else if (a === "co") viewCompany(b);
    else if (a === "revision") viewRevision(query);
    else if (a === "mock" && b === "run") viewMockRun();
    else if (a === "mock") viewMockSetup(query);
    else if (a === "settings") { viewSettings(); if (location.hash.includes("#daily")) { const d = $("#daily"); if (d) d.scrollIntoView(); } }
    else notFound();
    document.title = (($("#crumbs b") || {}).textContent || "Offer Ready") + " · Offer Ready";
  }
  window.addEventListener("hashchange", route);
  route();
  if (S.db.settings.server && S.db.settings.token) S.sync().catch(() => {});
  window.addEventListener("online", () => S.sync().catch(() => {}));
  if ("serviceWorker" in navigator && location.protocol.startsWith("http") && !window.Capacitor) navigator.serviceWorker.register("sw.js").catch(() => {});

  // test hook
  window.__OR = { search, buildDaily, weakAreas, keyPoints, pickIds, companyReady };
})();
