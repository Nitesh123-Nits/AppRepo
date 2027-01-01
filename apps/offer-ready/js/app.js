// Offer Ready: interview preparation reader (web, PWA and Android via Capacitor share this file).
// Content comes from js/content.js, generated from tools/content. Nothing about the reader is tracked;
// the only stored preference is the theme (js/store.js).
(function () {
  "use strict";
  const C = window.OR_CONTENT, S = window.ORStore, SH = window.OR_SHEETS;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const plain = h => h.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();

  // ---------- indexes ----------
  const Q = new Map(C.questions.map(q => [q.id, q]));
  const CH = new Map(C.chapters.map(c => [c.id, c]));
  const M = new Map(C.modules.map(m => [m.id, m]));
  const CO = new Map(C.companies.map(c => [c.id, c]));
  const ORDER = new Map();
  C.modules.forEach(m => m.chapters.forEach(cid => CH.get(cid).questions.forEach(qid => ORDER.set(qid, ORDER.size))));
  const byModule = id => C.questions.filter(q => q.module === id);
  const TYPE_LABEL = { concept: "Concept", coding: "Coding", problem: "Problem", design: "Design", scenario: "Scenario", behavioral: "Behavioral" };
  const leetUrl = q => q.leetcode ? `https://leetcode.com/problems/${q.leetcode}/` : q.lc ? `https://leetcode.com/problemset/?search=${encodeURIComponent(q.title)}` : "";

  // ---------- DSA sheets (js/sheets.js) ----------
  const SHEET = new Map(SH.sheets.map(s => [s.id, s]));
  const SOLVED = new Map(C.questions.filter(q => q.leetcode).map(q => [q.leetcode, q.id])); // problems with a full solution in this app
  const sheetItems = s => s.groups.flatMap(g => g.items);
  const itemTitle = it => it.t || SH.lc[it.lc][1];
  const linkName = u => /takeuforward\.org/.test(u) ? "TUF" : /geeksforgeeks\.org/.test(u) ? "GFG" : /youtube\.com|youtu\.be/.test(u) ? "Video" : /spoj\.com/.test(u) ? "SPOJ" : /hackerearth\.com/.test(u) ? "HackerEarth" : /hackerrank\.com/.test(u) ? "HackerRank" : "Read";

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
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  };
  // Cover artwork, 64 x 64. Plain shapes take the ink; .k cuts back to the cover colour, .w/.wl is the text colour.
  const ART = {
    dsa: '<rect x="4" y="40" width="11" height="18" rx="2.5"/><rect x="19" y="30" width="11" height="28" rx="2.5"/><rect x="34" y="19" width="11" height="39" rx="2.5"/><rect class="w" x="49" y="6" width="11" height="52" rx="2.5"/>',
    java: '<path d="M8 27h38v17a13 13 0 0 1-13 13H21A13 13 0 0 1 8 44z"/><path class="l" d="M46 32h4a7 7 0 0 1 0 14h-5"/><path class="wl" d="M20 20c-4-5 4-7 0-13M33 20c-4-5 4-7 0-13"/>',
    spring: '<path d="M58 6C27 6 9 19 9 39c0 6 2 11 5 15 27 5 46-12 44-48z"/><path class="kl" d="M8 59c6-15 17-27 34-36"/>',
    backend: '<rect x="6" y="6" width="52" height="15" rx="4"/><rect x="6" y="25" width="52" height="15" rx="4"/><rect class="w" x="6" y="44" width="52" height="15" rx="4"/><g class="k"><circle class="k" cx="15" cy="13.5" r="2.8"/><circle class="k" cx="15" cy="32.5" r="2.8"/><circle class="k" cx="15" cy="51.5" r="2.8"/><rect class="k" x="34" y="11.5" width="17" height="4" rx="2"/><rect class="k" x="34" y="30.5" width="17" height="4" rx="2"/><rect class="k" x="34" y="49.5" width="17" height="4" rx="2"/></g>',
    lld: '<path class="l" d="M16 26v8h32v-8M32 34v8"/><rect x="4" y="6" width="24" height="21" rx="4"/><rect x="36" y="6" width="24" height="21" rx="4"/><rect class="w" x="20" y="38" width="24" height="21" rx="4"/><rect class="k" x="4" y="13" width="24" height="3"/><rect class="k" x="36" y="13" width="24" height="3"/><rect class="k" x="20" y="45" width="24" height="3"/>',
    hld: '<path class="l" d="M32 32 12 13M32 32l20-19M32 32 12 51M32 32l20 19"/><circle cx="11" cy="12" r="8"/><circle cx="53" cy="12" r="8"/><circle cx="11" cy="52" r="8"/><circle cx="53" cy="52" r="8"/><circle class="w" cx="32" cy="32" r="12"/>',
    db: '<path d="M8 14v36c0 5 11 9 24 9s24-4 24-9V14z"/><ellipse class="w" cx="32" cy="14" rx="24" ry="9"/><path class="kl" d="M8 27c0 5 11 9 24 9s24-4 24-9M8 40c0 5 11 9 24 9s24-4 24-9"/>',
    cloud: '<path d="M18 52a14 14 0 0 1-2-27.800A18 18 0 0 1 50 24a14 14 0 0 1-3 28z"/><path class="kl" d="M32 45V30M25 36l7-7 7 7"/>',
    ai: '<path class="l" d="M23 5v8M32 5v8M41 5v8M23 51v8M32 51v8M41 51v8M5 23h8M5 32h8M5 41h8M51 23h8M51 32h8M51 41h8"/><rect x="12" y="12" width="40" height="40" rx="7"/><path class="k" d="M32 19c1.500 8 5 11.500 13 13-8 1.500-11.500 5-13 13-1.500-8-5-11.500-13-13 8-1.500 11.500-5 13-13z"/>',
    prod: '<rect x="4" y="8" width="56" height="40" rx="6"/><rect class="w" x="21" y="53" width="22" height="5" rx="2.5"/><path class="kl" d="M11 29h9l6-11 9 21 6-10h12"/>',
    talk: '<path class="w" d="M28 22h26a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6v9l-10-9H28a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6z"/><path stroke="var(--field)" stroke-width="3" d="M10 5h28a6 6 0 0 1 6 6v17a6 6 0 0 1-6 6H21L10 44V34a6 6 0 0 1-6-6V11a6 6 0 0 1 6-6z"/><circle class="k" cx="15" cy="19.5" r="2.8"/><circle class="k" cx="24" cy="19.5" r="2.8"/><circle class="k" cx="33" cy="19.5" r="2.8"/>',
    list: '<rect x="9" y="7" width="46" height="53" rx="6"/><rect class="w" x="21" y="3" width="22" height="10" rx="3"/><path class="kl" d="m17 25 4 4 6-7M35 26h12M17 42l4 4 6-7M35 43h12"/>',
    offer: '<path d="M14 4h26l14 14v36a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6z"/><path class="w" d="M40 4l14 14H43a3 3 0 0 1-3-3z"/><path class="kl" d="m20 37 8 8 16-19"/>',
  };
  const art = n => `<svg class="art" viewBox="0 0 64 64" aria-hidden="true">${ART[n] || ART.list}</svg>`;
  const ico = (n, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;

  // ---------- search ----------
  const IDX = [
    ...C.questions.map(q => ({ kind: TYPE_LABEL[q.type] || "Question", href: `#/q/${q.id}`, title: q.title, sub: `${M.get(q.module).title} · ${CH.get(q.chapter).title}`,
      t: q.title.toLowerCase(), tags: (q.tags.join(" ") + " " + (q.pattern || "") + " " + q.id.replace(/-/g, " ")).toLowerCase(), ch: (CH.get(q.chapter).title + " " + M.get(q.module).title + " " + M.get(q.module).id).toLowerCase(),
      quick: plain((q.sections.find(s => s.k === "quick") || { h: "" }).h).toLowerCase(), body: q.sections.map(s => plain(s.h)).join(" ").toLowerCase().slice(0, 3000) })),
    ...C.chapters.map(c => ({ kind: "Chapter", href: `#/c/${c.id}`, title: c.title, sub: `${M.get(c.module).long} · ${c.questions.length} questions`,
      t: c.title.toLowerCase(), tags: c.id.replace(/-/g, " "), ch: (M.get(c.module).title + " " + M.get(c.module).id).toLowerCase(), quick: c.blurb.toLowerCase(), body: plain(c.intro).toLowerCase().slice(0, 2000) })),
    ...C.companies.map(c => ({ kind: "Company", href: `#/co/${c.id}`, title: c.name, sub: "Company preparation path", t: c.name.toLowerCase(), tags: "company interview", ch: "", quick: "", body: "" })),
    ...SH.sheets.map(s => ({ kind: "Sheet", href: `#/s/${s.id}`, title: s.title, sub: `DSA sheet · ${sheetItems(s).length} problems`, t: s.title.toLowerCase(), tags: "dsa sheet problems leetcode", ch: "", quick: "", body: "" })),
    ...sheetIndex(),
  ];
  // Sheet problems without a solution in the app, one entry per title, so search still finds them.
  function sheetIndex() {
    const seen = new Set(C.questions.map(q => q.title.toLowerCase())), out = [];
    for (const s of SH.sheets) for (const g of s.groups) for (const it of g.items) {
      const title = itemTitle(it), t = title.toLowerCase();
      if (SOLVED.has(it.lc) && !it.v || seen.has(t)) continue;
      seen.add(t);
      out.push({ kind: "Sheet", href: `#/s/${s.id}?q=${encodeURIComponent(title)}`, title, sub: `${s.title} · ${g.t}`, t, tags: "", ch: "", quick: "", body: "", low: true });
    }
    return out;
  }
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
      if (d.low) score -= 4; // full answers first, sheet links after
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
    { href: "#/", label: "Home", icon: "home", key: "home" },
    ...C.modules.filter(m => m.id !== "behavioral").map(m => ({ href: `#/m/${m.id}`, label: m.title, icon: m.icon, key: m.id, mod: m.id })),
  ];
  const NAV2 = [
    { href: "#/sheets", label: "DSA Sheets", icon: "dsa", key: "sheets" },
    { href: "#/companies", label: "Company Prep", icon: "company", key: "companies" },
    { href: "#/m/behavioral", label: "Behavioral", icon: "talk", key: "behavioral", mod: "behavioral" },
    { href: "#/browse", label: "All questions", icon: "list", key: "browse" },
  ];
  function navHtml(active) {
    const a = l => `<a href="${l.href}" class="${l.key === active ? "on" : ""}">${ico(l.icon)}<span>${l.label}</span>${l.mod ? `<span class="pct">${byModule(l.mod).length}</span>` : ""}</a>`;
    return `<div class="brand"><img class="logo" src="icons/icon.svg" alt="">Offer Ready</div>
      <button class="search-btn" data-act="search">${ico("search")}Search everything<kbd>/</kbd></button>
      <nav class="nav">${a(NAV[0])}<div class="nav-sec">Learn</div>${NAV.slice(1).map(a).join("")}<div class="nav-sec">Prepare</div>${NAV2.map(a).join("")}</nav>
      <div class="side-foot"><a class="btn sm ghost" href="#/settings">${ico("gear")}Settings</a><button class="btn sm ghost icon" data-act="theme" aria-label="Toggle theme">${ico(S.theme === "light" ? "moon" : "sun")}</button><button class="btn sm ghost" data-act="help" aria-label="Keyboard shortcuts"><kbd>?</kbd></button></div>`;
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
    $("#themeBtn").innerHTML = ico(S.theme === "light" ? "moon" : "sun");
    $("#crumbs").innerHTML = crumbs.map((c, i) => i === crumbs.length - 1 ? `<b>${esc(c[0])}</b>` : `<a href="${c[1]}">${esc(c[0])}</a><span class="sep">/</span>`).join("");
    const b = [["#/", "Home", "home", "home"], ["#/m/dsa", "DSA", "dsa", "dsa"], ["#/m/lld", "LLD", "lld", "lld"], ["#/m/hld", "HLD", "hld", "hld"], ["#/learn", "More", "list", "learn"]];
    const more = new Set(["learn", "sheets", "browse", "companies", "settings", ...C.modules.map(m => m.id).filter(x => !["dsa", "lld", "hld"].includes(x))]);
    $("#bnav").innerHTML = b.map(([h, l, i, k]) => `<a href="${h}" class="${k === active || (k === "learn" && more.has(active)) ? "on" : ""}">${ico(i)}${l}</a>`).join("");
    closeDrawer();
  }
  const closeDrawer = () => { $("#drawer").classList.remove("open"); $("#scrim").classList.remove("open"); };
  function applyTheme() { document.documentElement.dataset.theme = S.theme; const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = S.theme === "light" ? "#fcfcfa" : "#0f1013"; }
  applyTheme();

  let toastT;
  function toast(msg) { let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = msg; t.classList.remove("hide"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add("hide"), 1800); }

  // ---------- reusable fragments ----------
  function qRow(id, opts = {}) {
    const q = Q.get(id); if (!q) return "";
    const sub = opts.sub !== false ? `<span class="sub">${esc(opts.subText || `${M.get(q.module).title} · ${CH.get(q.chapter).title}`)}</span>` : "";
    return `<a class="qrow" href="#/q/${id}${opts.ctx ? "?ctx=" + encodeURIComponent(opts.ctx) : ""}"><span class="dot ty-${q.type}"></span>
      <span class="t">${esc(q.title)}${sub}</span>
      <span class="meta">${q.lc ? `<span class="mono">#${q.lc}</span>` : ""}<span class="lvl ${q.level}">${q.level}</span><span>${q.time}m</span></span></a>`;
  }
  const qList = (ids, opts) => ids.length ? `<div class="qlist">${ids.map(id => qRow(id, opts)).join("")}</div>` : `<div class="card empty">${opts && opts.empty || "Nothing here yet."}</div>`;

  // Cover colour by kind: blue = coding, red = design and data, green = services and operations, gold = the rest.
  const COVER = { dsa: "blue", java: "blue", sheets: "blue", lld: "red", hld: "red", database: "red", spring: "green", backend: "green", cloud: "green", production: "green", ai: "gold", behavioral: "gold" };
  const volume = (href, key, title, count, icon) => `<a class="vol cover ${COVER[key] || "gold"}" href="${href}"><b>${esc(title)}</b>${art(icon)}<span class="foot">${count} ${key === "sheets" ? "problems" : "questions"}</span></a>`;
  const sheetTotal = SH.sheets.reduce((n, s) => n + sheetItems(s).length, 0);

  const sheetCards = () => `<div class="grid2">${SH.sheets.map(s => { const all = sheetItems(s); return `<a class="card mod-tile" href="#/s/${s.id}"><span class="row">${ico("dsa")}<b>${esc(s.title)}</b><span class="grow"></span><span class="num">${all.length}</span></span><span class="small muted">${esc(s.blurb)}</span></a>`; }).join("")}</div>`;

  // ---------- views ----------
  function viewHome() {
    setChrome("home", [["Home"]]);
    page.className = "page wide";
    const starts = ["dsa-fundamentals", "lld-concepts", "hld-fundamentals", "system-design-building-blocks", "java-fundamentals", "spring-core"].filter(id => CH.has(id));
    const frameworks = ["lld-framework", "hld-framework", "production-framework"].filter(id => Q.has(id));
    page.innerHTML = `
      <section class="hero cover">${art("offer")}<h1>Offer Ready</h1>
        <p>${C.questions.length} questions and designs for senior Java backend interviews. Each answer starts from scratch and ends with something you can say out loud.</p>
        <button class="find" data-act="search">${ico("search")}Search questions and topics<kbd>/</kbd></button></section>
      <div class="sec-h" style="margin-top:28px"><h2>Modules</h2></div>
      <div class="mods">${C.modules.map(m => volume(`#/m/${m.id}`, m.id, m.title, byModule(m.id).length, m.icon)).join("")}${volume("#/sheets", "sheets", "DSA Sheets", sheetTotal, "list")}</div>
      ${frameworks.length ? `<div class="sec-h"><h2>Read these first</h2></div>${qList(frameworks)}` : ""}
      <div class="sec-h"><h2>DSA sheets</h2><a class="more" href="#/sheets">All sheets</a></div>
      ${sheetCards()}
      <div class="sec-h"><h2>DSA lists</h2></div>
      <div class="grid3">${C.lists.map(l => `<a class="card mod-tile" href="#/browse?list=${l.id}&type=problem"><span class="row">${ico("list")}<b>${esc(l.title)}</b></span><span class="small muted">${l.ids.length} problems, each linked to LeetCode</span></a>`).join("")}</div>
      ${starts.length ? `<div class="sec-h"><h2>Start with the fundamentals</h2></div>${chapterRows(starts, false)}` : ""}
      <div class="sec-h"><h2>Company preparation</h2><a class="more" href="#/companies">All companies</a></div>
      <div class="filters" style="margin-top:0">${C.companies.map(c => `<a class="chip" href="#/co/${c.id}">${esc(c.name)}</a>`).join("")}</div>`;
  }

  function viewLearn() {
    setChrome("learn", [["All modules"]]);
    page.className = "page";
    page.innerHTML = `<h1>All modules</h1>
      <div class="qlist" style="margin-top:16px">${C.modules.map(m => `<a class="ch-row" href="#/m/${m.id}">${ico(m.icon)}<span class="t"><b>${esc(m.long)}</b><span>${esc(m.blurb)}</span></span><span class="p"><small>${byModule(m.id).length} questions</small></span></a>`).join("")}</div>
      <div class="qlist" style="margin-top:12px">${NAV2.filter(l => l.key !== "behavioral").map(l => `<a class="ch-row" href="${l.href}">${ico(l.icon)}<span class="t"><b>${l.label}</b></span></a>`).join("")}<a class="ch-row" href="#/settings">${ico("gear")}<span class="t"><b>Settings</b></span></a></div>`;
  }

  function chapterRows(cids, numbered = true) {
    return `<div class="qlist">${cids.map((cid, i) => { const c = CH.get(cid); return `<a class="ch-row" href="#/c/${cid}">${numbered ? `<span class="n">${String(i + 1).padStart(2, "0")}</span>` : ""}<span class="t"><b>${esc(c.title)}</b><span>${esc(c.blurb)}</span></span><span class="p"><small>${c.questions.length} questions</small></span></a>`; }).join("")}</div>`;
  }

  function viewModule(mid) {
    const m = M.get(mid); if (!m) return notFound();
    setChrome(mid, [[m.title]]);
    page.className = "page";
    const ids = byModule(mid).map(q => q.id);
    const groups = [];
    for (const cid of m.chapters) { const g = CH.get(cid).group || ""; let G = groups.find(x => x.g === g); if (!G) groups.push(G = { g, c: [] }); G.c.push(cid); }
    let extra = "";
    if (mid === "dsa") {
      const problems = ids.filter(id => Q.get(id).type === "problem");
      extra = `<div class="sec-h"><h2>DSA sheets</h2></div>${sheetCards()}
        <div class="sec-h"><h2>Preparation lists</h2></div>
        <div class="grid3">${C.lists.map(l => `<a class="card mod-tile" href="#/browse?list=${l.id}&type=problem"><span class="row">${ico("list")}${esc(l.title)}</span><span class="small muted">${l.ids.length} problems</span></a>`).join("")}
        <a class="card mod-tile" href="#/browse?module=dsa&type=problem"><span class="row">${ico("dsa")}Every problem, pattern by pattern</span><span class="small muted">${problems.length} problems</span></a></div>
        <p class="tiny faint" style="margin-top:8px">Every problem links to its LeetCode page so you can submit your solution there.</p>`;
    }
    page.innerHTML = `<div class="q-head cover ${COVER[mid] || "gold"}">${art(m.icon)}<span class="faint small">${ids.length} questions in ${m.chapters.length} chapters</span><h1>${esc(m.long)}</h1><p class="muted" style="margin:0 0 12px">${esc(m.blurb)}</p>
      <div class="q-actions"><a class="btn sm" href="#/browse?module=${mid}">${ico("list")}All ${esc(m.title)} questions</a></div></div>
      ${extra}
      ${groups.map(G => `${G.g ? `<div class="group-h">${esc(G.g)}</div>` : `<div style="height:14px"></div>`}${chapterRows(G.c)}`).join("")}`;
  }

  function viewChapter(cid) {
    const c = CH.get(cid); if (!c) return notFound();
    const m = M.get(c.module);
    setChrome(m.id, [[m.title, `#/m/${m.id}`], [c.title]]);
    page.className = "page";
    page.innerHTML = `<div class="q-head"><span class="faint small">${esc(m.long)}${c.group ? " · " + esc(c.group) : ""}</span><h1>${esc(c.title)}</h1><p class="muted" style="margin:0 0 10px">${esc(c.blurb)}</p>
      ${c.questions.length ? `<div class="q-actions"><a class="btn sm pri" href="#/q/${c.questions[0]}">${ico("book")}Read from the start</a></div>` : ""}</div>
      ${c.intro ? `<div class="card pattern-intro"><div class="prose">${c.intro}</div></div>` : ""}
      ${qList(c.questions, { sub: false })}`;
    afterRender();
  }

  let qNav = null;
  function viewQuestion(id, query) {
    const q = Q.get(id); if (!q) return notFound();
    const c = CH.get(q.chapter), m = M.get(q.module);
    setChrome(m.id, [[m.title, `#/m/${m.id}`], [c.title, `#/c/${c.id}`], [q.title]]);
    page.className = "page";
    const ctx = query.get("ctx");
    let seq = c.questions;
    if (ctx && ctx.startsWith("list:")) seq = (C.lists.find(l => l.id === ctx.slice(5)) || { ids: c.questions }).ids;
    const i = seq.indexOf(id), prev = i > 0 ? seq[i - 1] : null, next = i >= 0 && i < seq.length - 1 ? seq[i + 1] : null;
    const pattern = q.pattern && q.pattern !== q.chapter ? CH.get(q.pattern) : null;
    const lc = leetUrl(q);
    const toc = q.sections.length > 4 ? `<nav class="toc" aria-label="On this page">${q.sections.map((s, n) => `<a href="#" data-jump="s${n}">${esc(s.k === "quick" ? "In short" : s.t)}</a>`).join("")}</nav>` : "";
    page.innerHTML = `<div class="q-head">
        <div class="q-meta"><span class="lvl ${q.level}">${q.level}</span><span>${TYPE_LABEL[q.type]}</span><span>~${q.time} min read</span>
          ${pattern ? `<a href="#/c/${pattern.id}">Pattern: ${esc(pattern.title)}</a>` : q.module === "dsa" && q.type === "problem" ? `<a href="#/c/${c.id}">Pattern: ${esc(c.title)}</a>` : ""}
          ${q.lists.map(l => `<span class="chip">${esc((C.lists.find(x => x.id === l) || {}).title || l)}</span>`).join("")}
          ${q.companies.length ? `<span>Verified at: ${q.companies.map(esc).join(", ")}${q.source ? ` (${esc(q.source)})` : ""}</span>` : ""}</div>
        <h1>${esc(q.title)}</h1>
        ${lc ? `<div class="q-actions"><a class="btn sm pri" href="${lc}" target="_blank" rel="noopener">${ico("ext")}Solve on LeetCode${q.lc ? ` · #${q.lc}` : ""}</a>${q.premium ? `<span class="tiny faint">LeetCode Premium problem; the full statement and solution are below.</span>` : ""}</div>` : ""}
        <div class="q-meta">${q.tags.map(t => `<a class="chip" href="#/search?q=${encodeURIComponent(t)}">${esc(t)}</a>`).join("")}</div>
      </div>
      ${toc}
      <article class="answer">${q.sections.map((s, n) => `<section class="sec ${s.k}" id="s${n}"><h2 class="sec-t">${esc(s.k === "quick" ? "In short" : s.t)}</h2><div class="prose">${s.h}</div></section>`).join("")}</article>
      ${q.relatedChapters && q.relatedChapters.length ? `<div class="sec-h"><h2>Related chapters</h2></div><div class="filters" style="margin-top:0">${q.relatedChapters.map(x => `<a class="chip" href="#/c/${x}">${esc(CH.get(x).title)}</a>`).join("")}</div>` : ""}
      ${q.related.length ? `<div class="sec-h"><h2>Related questions</h2></div>${qList(q.related)}` : ""}
      <div class="q-nav">${prev ? `<a class="card" href="#/q/${prev}${ctx ? "?ctx=" + ctx : ""}"><small>← Previous</small>${esc(Q.get(prev).title)}</a>` : "<span class='grow'></span>"}${next ? `<a class="card nx" href="#/q/${next}${ctx ? "?ctx=" + ctx : ""}"><small>Next →</small>${esc(Q.get(next).title)}</a>` : ""}</div>`;
    afterRender();
    qNav = { next: () => next && go(`#/q/${next}${ctx ? "?ctx=" + ctx : ""}`), prev: () => prev && go(`#/q/${prev}${ctx ? "?ctx=" + ctx : ""}`) };
  }

  function viewBrowse(query) {
    setChrome("browse", [["All questions"]]);
    page.className = "page";
    const f = { module: query.get("module") || "", chapter: query.get("chapter") || "", level: query.get("level") || "", type: query.get("type") || "", list: query.get("list") || "", text: query.get("text") || "" };
    let ids = C.questions.filter(q =>
      (!f.module || q.module === f.module) && (!f.chapter || q.chapter === f.chapter) && (!f.level || q.level === f.level) && (!f.type || q.type === f.type) &&
      (!f.list || q.lists.includes(f.list))).map(q => q.id);
    if (f.text) { const hits = new Set(search(f.text, 999).map(d => d.href.slice(4))); ids = ids.filter(id => hits.has(id)); }
    const chs = f.module ? M.get(f.module).chapters : C.chapters.map(c => c.id);
    const sel = (name, opts, val, all) => `<select class="inp" data-f="${name}" aria-label="${name}"><option value="">${all}</option>${opts.map(([v, l]) => `<option value="${v}" ${v === val ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
    const listTitle = f.list && (C.lists.find(l => l.id === f.list) || {}).title;
    page.innerHTML = `<h1>${esc(listTitle || (f.module ? M.get(f.module).long + " questions" : "All questions"))}</h1>
      <div class="filters">
        <input class="inp" data-f="text" placeholder="Filter by text…" value="${esc(f.text)}" style="width:180px;height:34px;font-size:14px">
        ${sel("module", C.modules.map(m => [m.id, m.title]), f.module, "All modules")}
        ${sel("chapter", chs.map(c => [c, CH.get(c).title]), f.chapter, "All chapters")}
        ${sel("level", [["Easy", "Easy"], ["Medium", "Medium"], ["Hard", "Hard"]], f.level, "Any difficulty")}
        ${sel("type", Object.entries(TYPE_LABEL), f.type, "Any type")}
        ${sel("list", C.lists.map(l => [l.id, l.title]), f.list, "Any list")}
        <span class="faint small">${ids.length} questions</span>
      </div>
      ${qList(ids.sort((a, b) => ORDER.get(a) - ORDER.get(b)), { ctx: f.list ? "list:" + f.list : "", empty: "No questions match these filters." })}`;
    $$("[data-f]").forEach(el => el.addEventListener("change", () => {
      const p = new URLSearchParams();
      $$("[data-f]").forEach(x => { if (x.value) p.set(x.dataset.f, x.value); });
      if (el.dataset.f === "module") p.delete("chapter");
      go("#/browse?" + p.toString(), true);
    }));
  }

  function viewSheets() {
    setChrome("sheets", [["DSA Sheets"]]);
    page.className = "page";
    page.innerHTML = `<h1>DSA Sheets</h1>
      <p class="muted">Pick one and finish it; they overlap heavily. If you're unsure, start with the core problems in Offer Ready Special.</p>
      ${sheetCards()}
      <p class="tiny faint" style="margin-top:14px">The Love Babbar, Striver and NeetCode sheets are the work of their creators. Offer Ready is not affiliated with them; each page links to the original.</p>`;
  }

  function sheetRow(it, n) {
    const m = it.lc ? SH.lc[it.lc] : null, sol = it.lc && !it.v ? SOLVED.get(it.lc) : null;
    const notes = [it.n ? esc(it.n) : "", it.v ? `Similar on LeetCode: ${esc(m[1])}` : ""].filter(Boolean).join(" · ");
    const ext = (href, label, cls = "") => `<a class="btn sm ${cls}" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>`;
    return `<div class="srow"><span class="n mono">${n}</span><div class="t"><b>${esc(itemTitle(it))}</b>${notes ? `<span class="sub">${notes}</span>` : ""}
      <div class="links">${m ? ext(`https://leetcode.com/problems/${it.lc}/`, `LeetCode ${it.v ? "≈ " : ""}#${m[0]}`, "on") : ""}${it.u ? ext(it.u, linkName(it.u)) : ""}${sol ? `<a class="btn sm" href="#/q/${sol}">Solution</a>` : ""}${m && m[3] ? `<span class="tiny faint">Premium</span>` : ""}</div></div>
      <span class="meta">${it.s ? `<span class="chip on">${esc(it.star)}</span>` : ""}${m && !it.v ? `<span class="lvl ${m[2]}">${m[2]}</span>` : ""}</span></div>`;
  }

  let sheetPos = null; // where the reader left a sheet to open a solution, so Back returns to the same row
  function viewSheet(id, query) {
    const s = SHEET.get(id); if (!s) return notFound();
    setChrome("sheets", [["DSA Sheets", "#/sheets"], [s.title]]);
    page.className = "page";
    const all = sheetItems(s), onLc = all.filter(it => it.lc && !it.v).length, near = all.filter(it => it.v).length;
    const f = { q: query.get("q") || "", level: query.get("level") || "", star: query.get("star") || "" };
    page.innerHTML = `<div class="q-head cover blue">${art("list")}<span class="faint small">${all.length} problems · ${onLc} on LeetCode${near ? ` · ${near} with a similar LeetCode problem` : ""}</span>
        <h1>${esc(s.title)}</h1><p class="muted" style="margin:0 0 10px">${esc(s.blurb)}</p>
        ${s.url ? `<div class="q-actions"><a class="btn sm" href="${s.url}" target="_blank" rel="noopener">${ico("ext")}Original sheet by ${esc(s.by)}</a></div>` : ""}
        ${near ? `<p class="tiny faint" style="margin:0">≈ marks a close LeetCode variant, not the identical task.</p>` : ""}</div>
      <div class="filters"><input class="inp" id="shq" value="${esc(f.q)}" placeholder="Filter problems…" aria-label="Filter problems" style="width:180px;height:34px;font-size:14px">
        <select class="inp" id="shl" aria-label="Difficulty"><option value="">Any difficulty</option>${["Easy", "Medium", "Hard"].map(l => `<option ${l === f.level ? "selected" : ""}>${l}</option>`).join("")}</select>
        ${s.star ? `<button class="chip ${f.star ? "on" : ""}" id="shs" aria-pressed="${!!f.star}" style="height:34px">${esc(s.star)} only</button>` : ""}<span class="faint small" id="shc"></span></div>
      <div id="shbody"></div>`;
    const draw = () => {
      const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0, shown = 0;
      const groups = s.groups.map((g, gi) => {
        const rows = g.items.map(it => {
          n++;
          const m = it.lc && !it.v ? SH.lc[it.lc] : null;
          const text = `${itemTitle(it)} ${g.t} ${it.lc ? SH.lc[it.lc][1] + " " + SH.lc[it.lc][0] : ""}`.toLowerCase();
          if ((f.level && (!m || m[2] !== f.level)) || (f.star && !it.s) || !words.every(w => text.includes(w))) return "";
          shown++;
          return sheetRow(it.s ? { ...it, star: s.star } : it, n);
        }).filter(Boolean);
        return { t: g.t, gi, rows };
      }).filter(g => g.rows.length);
      $("#shc").textContent = shown === all.length ? "" : `${shown} of ${all.length}`;
      $("#shbody").innerHTML = shown ? `<nav class="toc" aria-label="Topics">${groups.map(g => `<a href="#" data-jump="g${g.gi}">${esc(g.t)} ${g.rows.length}</a>`).join("")}</nav>
        ${groups.map(g => `<section class="sgroup" id="g${g.gi}"><h2 class="group-h">${esc(g.t)}</h2><div class="qlist">${g.rows.join("")}</div></section>`).join("")}` : `<div class="card empty">No problems match these filters.</div>`;
      // keep the filters in the address, so Back returns to the same view
      const p = new URLSearchParams(); for (const k of Object.keys(f)) if (f[k]) p.set(k, f[k]);
      history.replaceState(null, "", `#/s/${id}${p.toString() ? "?" + p : ""}`);
    };
    $("#shbody").addEventListener("click", e => { if (e.target.closest('a[href^="#/q/"]')) sheetPos = { hash: location.hash, y: window.scrollY }; });
    $("#shq").addEventListener("input", e => { f.q = e.target.value; draw(); });
    $("#shl").addEventListener("change", e => { f.level = e.target.value; draw(); });
    if (s.star) $("#shs").addEventListener("click", e => { f.star = f.star ? "" : "1"; e.currentTarget.classList.toggle("on", !!f.star); e.currentTarget.setAttribute("aria-pressed", String(!!f.star)); draw(); });
    draw();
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
      <p class="muted">Interview loops as companies describe them publicly, what each round emphasises, and questions from this app that fit that style.</p>
      <div class="banner" style="margin:12px 0 16px">Practice sets are <b>commonly relevant</b> to each company's interview style. They are not a verified list of questions asked there, and nothing here guarantees what an interview will contain. Loops change; confirm the current format with your recruiter.</div>
      <div class="grid3">${C.companies.map(c => `<a class="card co-card" href="#/co/${c.id}"><b>${esc(c.name)}</b><span class="tiny faint">${c.kind === "finance" ? "Financial services" : "Product company"} · ${c.practice.length} practice questions</span></a>`).join("")}</div>`;
  }

  function viewCompany(cid) {
    const c = CO.get(cid); if (!c) return notFound();
    setChrome("companies", [["Company prep", "#/companies"], [c.name]]);
    page.className = "page";
    page.innerHTML = `<div class="q-head"><span class="faint small">${c.kind === "finance" ? "Financial services" : "Product company"}</span><h1>${esc(c.name)}</h1>
      <div class="q-actions">${c.focus.map(m => `<a class="btn sm" href="#/m/${m}">${esc(M.get(m).title)}</a>`).join("")}</div></div>
      <article class="answer">${c.sections.map(s => `<section class="sec"><h2 class="sec-t">${esc(s.t)}</h2><div class="prose">${s.h}</div></section>`).join("")}</article>
      <div class="sec-h"><h2>Practice set</h2><span class="faint small">${c.practice.length} questions</span></div>
      <p class="tiny faint" style="margin:-4px 0 10px">General questions that match this company's interview style. Not verified as asked at ${esc(c.name)}.</p>
      ${qList(c.practice)}`;
  }

  function viewSettings() {
    setChrome("settings", [["Settings"]]);
    page.className = "page";
    page.innerHTML = `<h1>Settings</h1>
      <div class="sec-h"><h2>Appearance</h2></div>
      <div class="card pad row"><span class="grow">Theme</span><div class="seg"><button data-theme="dark" class="${S.theme === "dark" ? "on" : ""}">Dark</button><button data-theme="light" class="${S.theme === "light" ? "on" : ""}">Light</button></div></div>
      <div class="sec-h"><h2>Keyboard shortcuts</h2></div>
      <div class="card pad">${kbdHelp()}</div>
      <div class="sec-h"><h2>About the content</h2></div>
      <div class="card pad small muted">Questions are written for senior Java backend interviews. DSA problems link to their LeetCode pages. Company pages describe publicly documented interview formats and list questions that fit each style; they are not verified lists of questions asked, and no frequency data is invented. ${C.questions.length} questions in ${C.chapters.length} chapters. Nothing you read is tracked or sent anywhere.</div>`;
    $$("[data-theme]").forEach(b => b.addEventListener("click", () => { S.setTheme(b.dataset.theme); applyTheme(); viewSettings(); }));
  }
  const kbdHelp = () => `<div class="kbd-help">${[["/ or Ctrl K", "Search everything"], ["g then h", "Home"], ["g then c", "Company prep"], ["g then a", "All questions"], ["j / k or → / ←", "Next / previous question"], ["t", "Toggle theme"], ["?", "This help"]].map(([k, d]) => `<span>${k.split(" ").map(x => /^(or|then)$/.test(x) ? `<span class="faint small">${x}</span>` : `<kbd>${x}</kbd>`).join(" ")}</span><span class="small">${d}</span>`).join("")}</div>`;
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
      sel = Math.min(sel, Math.max(0, hits.length - 1));
      res.innerHTML = hits.length ? hits.map((d, i) => `<a class="hit ${i === sel ? "sel" : ""}" href="${d.href}"><span class="ty">${d.kind}</span><span class="grow"><b>${hl(d.title, v)}</b><span>${esc(d.sub)}</span></span></a>`).join("") : (v ? `<div class="empty">No results for “${esc(v)}”.</div>` : `<div class="empty">Try “HashMap”, “Kafka”, “parking lot” or “two pointers”.</div>`);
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

  // ---------- post-render: diagrams ----------
  let mermaidP = null;
  function afterRender() {
    const mm = $$(".mmd:not([data-done])", page);
    if (!mm.length) return;
    mermaidP = mermaidP || new Promise((res, rej) => { const s = document.createElement("script"); s.src = "js/vendor/mermaid.min.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    mermaidP.then(async () => {
      const dark = S.theme !== "light";
      window.mermaid.initialize({ startOnLoad: false, theme: dark ? "dark" : "neutral", securityLevel: "strict", fontFamily: "Hanken Grotesk, sans-serif", themeVariables: dark ? { background: "#15171b", primaryColor: "#212429", mainBkg: "#212429", nodeBorder: "#7d8290", primaryBorderColor: "#7d8290", lineColor: "#90939d", primaryTextColor: "#f3f3f1" } : { primaryColor: "#ffffff", primaryBorderColor: "#a9abb5", lineColor: "#6b6d77", primaryTextColor: "#15161c" } });
      for (const el of mm) {
        if (!document.body.contains(el)) continue;
        el.dataset.done = "1";
        try { const { svg } = await window.mermaid.render("mmd" + Math.random().toString(36).slice(2), el.dataset.src); el.innerHTML = svg; const d = el.querySelector("svg"); if (d && d.viewBox.baseVal) d.style.minWidth = Math.min(d.viewBox.baseVal.width, 680) + "px"; } // readable on phones: scroll instead of shrinking
        catch { el.dataset.done = "err"; }
      }
    }).catch(() => {});
  }

  // ---------- events ----------
  document.addEventListener("click", e => {
    const fig = e.target.closest("figure.illus");
    if (fig && !fig.closest(".zoom-wrap")) {
      const w = document.createElement("div");
      w.className = "modal-wrap zoom-wrap";
      w.innerHTML = `<button class="btn sm zoom-x" type="button" aria-label="Close">Close</button><div class="zoom-body">${fig.outerHTML}</div>`;
      w.addEventListener("click", ev => { if (ev.target === w || ev.target.closest(".zoom-x")) w.remove(); });
      document.body.appendChild(w);
      return;
    }
    const t = e.target.closest("[data-act],[data-jump],.copy");
    if (!t) return;
    if (t.classList.contains("copy")) {
      const code = t.parentElement.querySelector("code").innerText;
      (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => { t.textContent = "Copied"; setTimeout(() => (t.textContent = "Copy"), 1200); }).catch(() => toast("Copy failed"));
      return;
    }
    if (t.dataset.jump) { e.preventDefault(); const s = document.getElementById(t.dataset.jump); if (s) s.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    const a = t.dataset.act;
    if (a === "search") openPalette();
    else if (a === "theme") { S.toggleTheme(); applyTheme(); route(true); }
    else if (a === "drawer") { $("#drawer").classList.add("open"); $("#scrim").classList.add("open"); }
    else if (a === "help") showHelp();
  });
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
      const dest = { h: "#/", d: "#/", c: "#/companies", s: "#/settings", a: "#/browse" }[k];
      if (dest) { go(dest); e.preventDefault(); }
      return;
    }
    if (k === "/") { e.preventDefault(); openPalette(); }
    else if (k === "g") gPending = Date.now();
    else if (k === "?") showHelp();
    else if (k === "t") { S.toggleTheme(); applyTheme(); route(true); }
    else if (/^#\/q\//.test(location.hash) && qNav) {
      const map = { j: "next", ArrowRight: "next", k: "prev", ArrowLeft: "prev" };
      if (map[k]) { e.preventDefault(); qNav[map[k]](); }
    }
  });

  // ---------- router ----------
  function go(h, replace) { if (replace) { history.replaceState(null, "", h); route(); } else if (location.hash === h) route(); else location.hash = h; }
  function notFound() { setChrome("", [["Not found"]]); page.innerHTML = `<div class="card empty">That page doesn't exist. <a href="#/">Back to home</a>.</div>`; }
  function route(keepScroll) {
    const h = location.hash.slice(1) || "/";
    const [path0, qs] = h.split("?");
    const path = path0.split("#")[0];
    const query = new URLSearchParams(qs || "");
    const [a, b] = path.split("/").filter(Boolean);
    qNav = null;
    const y = window.scrollY;
    if (!a) viewHome();
    else if (a === "learn") viewLearn();
    else if (a === "m") viewModule(b);
    else if (a === "c") viewChapter(b);
    else if (a === "q") viewQuestion(b, query);
    else if (a === "browse") viewBrowse(query);
    else if (a === "search") viewSearch(query);
    else if (a === "sheets") viewSheets();
    else if (a === "s") viewSheet(b, query);
    else if (a === "companies") viewCompanies();
    else if (a === "co") viewCompany(b);
    else if (a === "settings") viewSettings();
    else if (["daily", "revision", "mock"].includes(a)) return go("#/", true); // old tracking pages
    else notFound();
    const back = sheetPos && a === "s" && sheetPos.hash === location.hash ? sheetPos.y : 0;
    if (a !== "q") sheetPos = null;
    window.scrollTo(0, keepScroll === true ? y : back);
    document.title = (($("#crumbs b") || {}).textContent || "Offer Ready") + " · Offer Ready";
  }
  window.addEventListener("hashchange", () => route());
  route();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http") && !window.Capacitor) navigator.serviceWorker.register("sw.js").catch(() => {});

  // test hook
  window.__OR = { search, leetUrl };
})();
