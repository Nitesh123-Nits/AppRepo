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
    gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    route: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/>',
    ticket: '<path d="M3 7h18v3.5a1.5 1.5 0 0 0 0 3V17H3v-3.5a1.5 1.5 0 0 0 0-3z"/><path d="M14 7v2M14 11v2M14 15v2"/>',
    next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    shuffle: '<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>',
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
    ai: '<path class="l" d="M23 5v8M32 5v8M41 5v8M23 51v8M32 51v8M41 51v8M5 23h8M5 32h8M5 41h8M51 23h8M51 32h8M51 41h8"/><rect x="12" y="12" width="40" height="40" rx="7"/><path class="k" d="M32 19c1.5 8 5 11.5 13 13-8 1.5-11.5 5-13 13-1.5-8-5-11.5-13-13 8-1.5 11.5-5 13-13z"/>',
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
    { href: "#/", label: "Home", key: "home" },
    { href: "#/roadmaps", label: "Roadmaps", key: "roadmaps" },
    { href: "#/sheets", label: "DSA sheets", key: "sheets" },
    { href: "#/companies", label: "Companies", key: "companies" },
    { href: "#/browse", label: "All questions", key: "browse" },
  ];
  const TABS = [["#/", "Home", "home", "home"], ["#/roadmaps", "Roadmap", "route", "roadmaps"], ["", "Search", "search", "search"], ["#/sheets", "Sheets", "ticket", "sheets"], ["#/learn", "More", "menu", "learn"]];
  const app = document.getElementById("app");
  app.innerHTML = `<a class="skip" href="#page">Skip to content</a>
    <header class="top"><a class="brand" href="#/"><img src="icons/icon.svg" alt="">Offer Ready</a><nav class="nav" id="nav" aria-label="Main"></nav>
      <div class="act"><button class="find-sm" data-act="search">${ico("search")}<span>Search</span><kbd>/</kbd></button><button class="btn ghost icon" data-act="theme" aria-label="Switch between light and dark" id="themeBtn"></button><a class="btn ghost icon" href="#/settings" aria-label="Settings">${ico("gear")}</a></div></header>
    <main class="page" id="page" tabindex="-1"></main>
    <nav class="tabs" id="tabs" aria-label="Main"></nav>`;
  const page = $("#page");

  // active: nav key or module id. crumbs: [label, href] pairs; the last one is the page itself.
  let crumbs = "";
  function setChrome(active, trail) {
    const mod = M.has(active), top = mod ? "roadmaps" : active, tab = NAV.slice(0, 3).some(n => n.key === top) ? top : "learn";
    $("#nav").innerHTML = NAV.map(l => `<a href="${l.href}"${l.key === top ? ' class="on" aria-current="page"' : ""}>${l.label}</a>`).join("");
    $("#themeBtn").innerHTML = ico(S.theme === "light" ? "moon" : "sun");
    $("#tabs").innerHTML = TABS.map(([h, l, i, k]) => h ? `<a href="${h}"${k === tab ? ' class="on" aria-current="page"' : ""}>${ico(i)}<span>${l}</span></a>` : `<button data-act="search">${ico(i)}<span>${l}</span></button>`).join("");
    crumbs = trail.length > 1 ? `<nav class="crumbs" aria-label="Breadcrumb">${trail.slice(0, -1).map(c => `<a href="${c[1]}">${esc(c[0])}</a>`).join("<i>/</i>")}</nav>` : "";
    document.title = (active === "home" ? "" : trail[trail.length - 1][0] + " · ") + "Offer Ready";
  }
  function applyTheme() { document.documentElement.dataset.theme = S.theme; const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = S.theme === "light" ? "#f4f6f3" : "#0b1622"; }
  applyTheme();

  let toastT;
  function toast(msg) { let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = msg; t.classList.remove("hide"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add("hide"), 1800); }

  // ---------- reusable fragments ----------
  function qRow(id, opts = {}) {
    const q = Q.get(id); if (!q) return "";
    const sub = opts.sub !== false ? `<span class="sub">${esc(M.get(q.module).title)} · ${esc(CH.get(q.chapter).title)}</span>` : "";
    return `<a class="qrow ln-${q.module}" href="#/q/${id}${opts.ctx ? "?ctx=" + encodeURIComponent(opts.ctx) : ""}"><span class="stop"></span>
      <span class="t">${esc(q.title)}${sub}</span>
      <span class="meta"><span class="lvl ${q.level}">${q.level}</span><span>${q.time} min</span>${q.lc ? `<span>#${q.lc}</span>` : ""}</span></a>`;
  }
  const qList = (ids, opts) => ids.length ? `<div class="qlist${opts && opts.line ? " line" : ""}">${ids.map(id => qRow(id, opts)).join("")}</div>` : `<div class="card empty">${opts && opts.empty || "Nothing here yet."}</div>`;

  const sheetTotal = SH.sheets.reduce((n, s) => n + sheetItems(s).length, 0);
  const bullet = (mid, icon) => `<span class="bullet">${art(icon || M.get(mid).icon)}</span>`;
  const secH = (title, deck, more = "") => `<div class="sec-h"><h2>${title}</h2>${more}${deck ? `<p class="deck">${deck}</p>` : ""}</div>`;

  // One module drawn as a line with its stops.
  const lineRow = m => { const st = C.roadmaps[m.id]; return `<a class="lrow ln-${m.id}" href="#/m/${m.id}">${bullet(m.id)}
      <span class="name">${esc(m.title)}</span><span class="cnt"><b>${byModule(m.id).length}</b> questions</span>
      <span class="track" aria-hidden="true">${st.map(() => "<i></i>").join("")}</span>
      <span class="ends">${esc(st[0].t)} to ${esc(st[st.length - 1].t)}</span></a>`; };

  const tickets = () => `<div class="tickets">${SH.sheets.map(s => `<a class="ticket" href="#/s/${s.id}"><span class="num">${sheetItems(s).length}</span><span class="t"><b>${esc(s.title)}</b><span>${esc(s.blurb)}</span></span></a>`).join("")}</div>`;
  const lists = () => `<div class="links">${C.lists.map(l => `<a class="biglink" href="#/browse?list=${l.id}&type=problem"><b>${esc(l.title)}</b><span>${l.ids.length} problems with full solutions</span></a>`).join("")}</div>`;

  // Roadmap of one module. Every topic is a link; the build fails if one has nowhere to go.
  const topics = (arr, cls) => arr.length ? `<div class="tps ${cls}"><span class="lab">${cls === "must" ? "Must know" : "Go deeper"}</span><ul>${arr.map(([l, h]) => `<li><a href="${h}">${esc(l)}</a></li>`).join("")}</ul></div>` : "";
  const roadmap = mid => `<ol class="rm ln-${mid}">${C.roadmaps[mid].map((st, i) => `<li id="stop${i}"><span class="st" aria-hidden="true">${i + 1}</span><div class="bd"><h3><a href="#/c/${st.ch}">${esc(st.t)}</a></h3>${topics(st.must, "must")}${topics(st.deep, "deep")}</div></li>`).join("")}
      <li class="end"><span class="st" aria-hidden="true">${ico("next")}</span><div class="bd"><b>Interview ready</b></div></li></ol>`;

  // Three questions that change every day: one problem, one design, one from the rest. Derived from the date, nothing is stored.
  const POOLS = [q => q.type === "problem", q => q.type === "design" || ((q.module === "lld" || q.module === "hld") && q.level !== "Easy"), q => !["dsa", "lld", "hld", "behavioral"].includes(q.module)].map(f => C.questions.filter(f));
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  function todays(d = new Date()) {
    const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
    return POOLS.map(p => { let step = 37; while (gcd(step, p.length) > 1) step++; return p[(day * step) % p.length]; });
  }

  // ---------- views ----------
  const HERO = `<svg class="map" viewBox="0 0 620 420" aria-hidden="true"><g fill="none" stroke-width="15" stroke-linecap="round" stroke-linejoin="round">
      <path stroke="#1c7f3d" d="M82 308H130L250 180H400L470 110H900"/><path stroke="#1259d6" d="M120 356H210L330 236H440L500 176V-300"/><path stroke="#d92d20" d="M60 800V330L190 200V110L260 40H360L440 120V800"/><path stroke="#7b2fbf" d="M-210 800L330 260H520L1060 800"/></g>
      <g fill="#fffdf5" stroke="#0d1b2a" stroke-width="5"><circle cx="82" cy="308" r="13"/><circle cx="190" cy="150" r="10"/><circle cx="310" cy="40" r="10"/><circle cx="300" cy="180" r="10"/><circle cx="120" cy="356" r="10"/><circle cx="560" cy="300" r="10"/><circle cx="500" cy="60" r="10"/><rect x="418" y="222" width="44" height="28" rx="14"/></g>
      <g><circle cx="440" cy="140" r="34" fill="#0d1b2a"/><path d="m425 141 11 11 20-24" fill="none" stroke="#ffd21f" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
  function viewHome() {
    setChrome("home", [["Home"]]);
    page.className = "page home";
    const first = ["lld-framework", "hld-framework", "star-method"].filter(id => Q.has(id));
    const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
    page.innerHTML = `
      <section class="hero"><div><h1>Your route to the offer</h1>
        <p class="deck">${C.questions.length} interview questions for senior Java backend engineers, answered from scratch and ready to say out loud.</p>
        <button class="find" data-act="search">${ico("search")}<span>Search any topic</span></button></div>${HERO}</section>

      ${secH("Today's three stops", `${date}. A fresh set every morning.`, `<button class="btn more" data-act="random">${ico("shuffle")}Surprise me</button>`)}
      <div class="today">${todays().map(q => `<a class="tcard ln-${q.module}" href="#/q/${q.id}"><span class="top-l">${bullet(q.module)}${esc(M.get(q.module).title)}</span><b>${esc(q.title)}</b><span class="foot">${q.level}, ${q.time} minutes</span></a>`).join("")}</div>

      ${secH("Pick a line", "Eleven roadmaps. Every stop opens the lesson behind it.")}
      <div class="lrows">${C.modules.map(lineRow).join("")}</div>

      ${secH("Learn these by heart", "Three answer structures that carry most rounds.")}
      <div class="links three">${first.map(id => { const q = Q.get(id); return `<a class="biglink ln-${q.module}" href="#/q/${id}"><b>${esc(q.title)}</b><span>${q.time} minutes</span></a>`; }).join("")}</div>

      ${secH("DSA sheets", `${sheetTotal.toLocaleString("en-IN")} problems across four sheets, each linked to where you can solve it.`, `<a class="more" href="#/sheets">All sheets</a>`)}
      ${tickets()}

      ${secH("Departures", "Where are you headed? See each company's loop and what to practise.", `<a class="more" href="#/companies">About these pages</a>`)}
      ${board()}`;
  }
  const board = () => `<div class="board">${C.companies.map(c => `<a href="#/co/${c.id}"><b>${esc(c.name)}</b><span>${c.kind === "finance" ? "Finance" : "Product"}</span><i>${c.practice.length} to practise</i></a>`).join("")}</div>`;

  function viewRoadmaps() {
    setChrome("roadmaps", [["Roadmaps"]]);
    page.className = "page";
    page.innerHTML = `<div class="p-head"><h1>Roadmaps</h1><p class="deck">Choose a line, or jump straight to a stop.</p></div>
      <div class="net">${C.modules.map(m => `<section class="ln-${m.id}"><a class="nh" href="#/m/${m.id}">${bullet(m.id)}<h2>${esc(m.long)}</h2></a>
        <ol>${C.roadmaps[m.id].map((st, i) => `<li><a href="#/m/${m.id}?stop=${i}">${esc(st.t)}</a></li>`).join("")}</ol></section>`).join("")}</div>`;
  }

  function viewLearn() {
    setChrome("learn", [["More"]]);
    page.className = "page";
    page.innerHTML = `<div class="p-head"><h1>More</h1></div>
      <div class="links">${[["#/companies", "Company preparation", "Interview loops and practice sets"], ["#/browse", "All questions", "Filter by topic, difficulty or type"], ["#/browse?list=top50&type=problem", "Top 50 must-solve", "DSA problems with full solutions"], ["#/settings", "Settings", "Theme and shortcuts"]].map(([h, t, d]) => `<a class="biglink" href="${h}"><b>${t}</b><span>${d}</span></a>`).join("")}</div>
      ${secH("All lines", "")}<div class="lrows">${C.modules.map(lineRow).join("")}</div>`;
  }

  function viewModule(mid, query) {
    const m = M.get(mid); if (!m) return notFound();
    setChrome(mid, [["Roadmaps", "#/roadmaps"], [m.title]]);
    page.className = `page ln-${mid}`;
    const groups = [];
    for (const cid of m.chapters) { const g = CH.get(cid).group || ""; let G = groups.find(x => x.g === g); if (!G) groups.push(G = { g, c: [] }); G.c.push(cid); }
    const total = C.roadmaps[mid].reduce((n, s) => n + s.must.length + s.deep.length, 0);
    page.innerHTML = `<header class="field">${crumbs}<h1>${esc(m.long)}</h1><p class="deck">${esc(m.blurb)}</p>
        <div class="acts"><a class="btn" href="#/c/${C.roadmaps[mid][0].ch}">Start at the first stop</a><a class="btn line" href="#/browse?module=${mid}">All ${byModule(mid).length} questions</a></div>${art(m.icon)}</header>
      ${secH("The roadmap", `${C.roadmaps[mid].length} stops and ${total} topics. Tap any topic to open it.`)}
      ${roadmap(mid)}
      ${mid === "dsa" ? secH("DSA sheets", "Prefer a list? Follow one sheet from start to finish.") + tickets() + `<div style="height:16px"></div>` + lists() : ""}
      ${secH("Every chapter", "")}
      ${groups.map(G => `${G.g && groups.length > 1 ? `<h3 class="group-h">${esc(G.g)}</h3>` : ""}<div class="chs">${G.c.map(cid => { const c = CH.get(cid); return `<a href="#/c/${cid}"><b>${esc(c.title)}</b><span>${esc(c.blurb)}</span><i>${c.questions.length} question${c.questions.length === 1 ? "" : "s"}</i></a>`; }).join("")}</div>`).join("")}`;
    const stop = query.get("stop"), el = stop !== null && document.getElementById("stop" + stop);
    if (el) { el.classList.add("here"); landAt = el; }
  }
  let landAt = null; // element the router scrolls to instead of the top

  // Left rail on wide screens: the stops around this page.
  const rail = (label, items) => `<aside class="rail" aria-label="${label}"><ol>${items.map(([h, t, on, jump]) => `<li${on ? ' class="on"' : ""}><a href="${h}"${jump ? ` data-jump="${jump}"` : ""}${on ? ' aria-current="page"' : ""}>${esc(t)}</a></li>`).join("")}</ol></aside>`;

  function viewChapter(cid) {
    const c = CH.get(cid); if (!c) return notFound();
    const m = M.get(c.module), i = m.chapters.indexOf(cid), nx = CH.get(m.chapters[i + 1]);
    setChrome(m.id, [["Roadmaps", "#/roadmaps"], [m.title, `#/m/${m.id}`], [c.title]]);
    page.className = `page split ln-${m.id}`;
    page.innerHTML = `${rail("Chapters", m.chapters.map(x => [`#/c/${x}`, CH.get(x).title, x === cid]))}<div class="col">
      <div class="p-head">${crumbs}<h1>${esc(c.title)}</h1><p class="deck">${esc(c.blurb)}</p></div>
      ${c.questions.length ? secH(c.questions.length === 1 ? "One question" : `${c.questions.length} questions`, "") + qList(c.questions, { sub: false, line: true }) : ""}
      ${c.intro ? `<div class="prose intro">${c.intro}</div>` : ""}
      ${nx ? `<a class="nextstop" href="#/c/${nx.id}"><span>Next chapter</span><b>${esc(nx.title)}</b>${ico("next")}</a>` : ""}</div>`;
    $$(".rmap", page).forEach(el => { el.outerHTML = roadmap(el.dataset.rm); });
    afterRender();
  }

  let qNav = null;
  function viewQuestion(id, query) {
    const q = Q.get(id); if (!q) return notFound();
    const c = CH.get(q.chapter), m = M.get(q.module);
    setChrome(m.id, [[m.title, `#/m/${m.id}`], [c.title, `#/c/${c.id}`], [q.title]]);
    page.className = `page split ln-${m.id}`;
    const ctx = query.get("ctx");
    let seq = c.questions;
    if (ctx && ctx.startsWith("list:")) seq = (C.lists.find(l => l.id === ctx.slice(5)) || { ids: c.questions }).ids;
    const i = seq.indexOf(id), prev = i > 0 ? seq[i - 1] : null, next = i >= 0 && i < seq.length - 1 ? seq[i + 1] : null;
    const pattern = q.pattern && q.pattern !== q.chapter ? CH.get(q.pattern) : null;
    const lc = leetUrl(q);
    const secT = s => s.k === "quick" ? "In short" : s.t;
    const toc = q.sections.length > 4 ? `<nav class="toc" aria-label="On this page">${q.sections.map((s, n) => `<a href="#" data-jump="s${n}">${esc(secT(s))}</a>`).join("")}</nav>` : "";
    const cx = ctx ? "?ctx=" + encodeURIComponent(ctx) : "";
    page.innerHTML = `${rail("On this page", q.sections.map((s, n) => ["#", secT(s), false, "s" + n]))}<div class="col">
      <div class="p-head">${crumbs}<h1>${esc(q.title)}</h1>
        <p class="facts"><span class="lvl ${q.level}">${q.level}</span><span>${TYPE_LABEL[q.type]}</span><span>${q.time} min read</span>
          ${pattern ? `<a href="#/c/${pattern.id}">${esc(pattern.title)} pattern</a>` : ""}${q.lists.map(l => `<span>${esc((C.lists.find(x => x.id === l) || {}).title || l)}</span>`).join("")}
          ${q.companies.length ? `<span>Verified at ${q.companies.map(esc).join(", ")}${q.source ? ` (${esc(q.source)})` : ""}</span>` : ""}</p>
        ${lc ? `<div class="acts"><a class="btn pri" href="${lc}" target="_blank" rel="noopener">${ico("ext")}Solve on LeetCode${q.lc ? ` #${q.lc}` : ""}</a>${q.premium ? `<span class="small faint">LeetCode Premium problem; the full statement and solution are below.</span>` : ""}</div>` : ""}</div>
      ${toc}
      <article class="answer">${q.sections.map((s, n) => `<section class="sec ${s.k}" id="s${n}"><h2 class="sec-t">${esc(secT(s))}</h2><div class="prose">${s.h}</div></section>`).join("")}</article>
      ${next ? `<a class="nextstop" href="#/q/${next}${cx}"><span>Next stop</span><b>${esc(Q.get(next).title)}</b>${ico("next")}</a>` : `<a class="nextstop" href="#/m/${m.id}"><span>End of this chapter</span><b>Back to the ${esc(m.title)} roadmap</b>${ico("next")}</a>`}
      ${prev ? `<a class="prevstop" href="#/q/${prev}${cx}">Previous: ${esc(Q.get(prev).title)}</a>` : ""}
      ${q.related.length || q.relatedChapters.length ? secH("Change here for", "") : ""}
      ${q.related.length ? qList(q.related) : ""}
      ${q.relatedChapters.length ? `<div class="chips">${q.relatedChapters.map(x => `<a class="chip" href="#/c/${x}">${esc(CH.get(x).title)}</a>`).join("")}</div>` : ""}
      <div class="chips tags">${q.tags.map(t => `<a class="chip" href="#/search?q=${encodeURIComponent(t)}">${esc(t)}</a>`).join("")}</div></div>`;
    afterRender();
    qNav = { next: () => next && go(`#/q/${next}${ctx ? "?ctx=" + encodeURIComponent(ctx) : ""}`), prev: () => prev && go(`#/q/${prev}${ctx ? "?ctx=" + ctx : ""}`) };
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
    page.innerHTML = `<div class="p-head">${crumbs}<h1>${esc(listTitle || (f.module ? M.get(f.module).long + " questions" : "All questions"))}</h1><p class="deck">${ids.length} question${ids.length === 1 ? "" : "s"}</p></div>
      <div class="filters">
        <input class="inp" data-f="text" placeholder="Filter by text…" value="${esc(f.text)}">
        ${sel("module", C.modules.map(m => [m.id, m.title]), f.module, "All modules")}
        ${sel("chapter", chs.map(c => [c, CH.get(c).title]), f.chapter, "All chapters")}
        ${sel("level", [["Easy", "Easy"], ["Medium", "Medium"], ["Hard", "Hard"]], f.level, "Any difficulty")}
        ${sel("type", Object.entries(TYPE_LABEL), f.type, "Any type")}
        ${sel("list", C.lists.map(l => [l.id, l.title]), f.list, "Any list")}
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
    page.innerHTML = `<div class="p-head"><h1>DSA sheets</h1><p class="deck">They overlap heavily, so pick one and finish it. Not sure? Start with the core problems in Offer Ready Special.</p></div>
      ${tickets()}
      ${secH("Shorter lists", "")}${lists()}
      <p class="small faint" style="margin-top:28px">The Love Babbar, Striver and NeetCode sheets are the work of their creators. Offer Ready is not affiliated with them; each page links to the original.</p>`;
  }

  function sheetRow(it, n) {
    const m = it.lc ? SH.lc[it.lc] : null, sol = it.lc && !it.v ? SOLVED.get(it.lc) : null;
    const notes = [it.n ? esc(it.n) : "", it.v ? `Similar on LeetCode: ${esc(m[1])}` : ""].filter(Boolean).join(" · ");
    const ext = (href, label, cls = "") => `<a class="btn sm ${cls}" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>`;
    return `<div class="srow"><span class="n">${n}</span><div class="t"><b>${esc(itemTitle(it))}</b>${notes ? `<span class="sub">${notes}</span>` : ""}
      <div class="links">${m ? ext(`https://leetcode.com/problems/${it.lc}/`, `LeetCode ${it.v ? "≈ " : ""}#${m[0]}`, "on") : ""}${it.u ? ext(it.u, linkName(it.u)) : ""}${sol ? `<a class="btn sm" href="#/q/${sol}">Solution</a>` : ""}${m && m[3] ? `<span class="tiny faint">Premium</span>` : ""}</div></div>
      <span class="meta">${it.s ? `<span class="chip on">${esc(it.star)}</span>` : ""}${m && !it.v ? `<span class="lvl ${m[2]}">${m[2]}</span>` : ""}</span></div>`;
  }

  let sheetPos = null; // where the reader left a sheet to open a solution, so Back returns to the same row
  function viewSheet(id, query) {
    const s = SHEET.get(id); if (!s) return notFound();
    setChrome("sheets", [["DSA sheets", "#/sheets"], [s.title]]);
    page.className = "page ln-sheets";
    const all = sheetItems(s), onLc = all.filter(it => it.lc && !it.v).length, near = all.filter(it => it.v).length;
    const f = { q: query.get("q") || "", level: query.get("level") || "", star: query.get("star") || "" };
    page.innerHTML = `<header class="field">${crumbs}<h1>${esc(s.title)}</h1><p class="deck">${esc(s.blurb)}</p>
        <p class="small">${all.length} problems, ${onLc} on LeetCode${near ? ` and ${near} with a close variant there (marked ≈)` : ""}.</p>
        ${s.url ? `<div class="acts"><a class="btn" href="${s.url}" target="_blank" rel="noopener">${ico("ext")}Original sheet by ${esc(s.by)}</a></div>` : ""}${art("list")}</header>
      <div class="filters"><input class="inp" id="shq" value="${esc(f.q)}" placeholder="Filter problems…" aria-label="Filter problems">
        <select class="inp" id="shl" aria-label="Difficulty"><option value="">Any difficulty</option>${["Easy", "Medium", "Hard"].map(l => `<option ${l === f.level ? "selected" : ""}>${l}</option>`).join("")}</select>
        ${s.star ? `<button class="chip ${f.star ? "on" : ""}" id="shs" aria-pressed="${!!f.star}">${esc(s.star)} only</button>` : ""}<span class="faint small" id="shc"></span></div>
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
        ${groups.map(g => `<section class="sgroup" id="g${g.gi}"><h2>${esc(g.t)}</h2><div class="qlist">${g.rows.join("")}</div></section>`).join("")}` : `<div class="card empty">No problems match these filters.</div>`;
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
    page.innerHTML = `<div class="p-head"><h1>Search</h1></div><div class="filters"><input class="inp" id="sq" value="${esc(qs)}" placeholder="HashMap internals, Kafka consumer lag, Parking Lot…" style="max-width:520px"></div>
      ${res.length ? `<div class="qlist">${res.map(d => `<a class="qrow" href="${d.href}"><span class="stop"></span><span class="t">${hl(d.title, qs)}<span class="sub">${d.kind} · ${esc(d.sub)}</span></span></a>`).join("")}</div>` : `<div class="card empty">${qs ? "No results." : "Type to search across every module."}</div>`}`;
    const inp = $("#sq"); inp.focus();
    inp.addEventListener("change", () => go("#/search?q=" + encodeURIComponent(inp.value), true));
  }

  function viewCompanies() {
    setChrome("companies", [["Companies"]]);
    page.className = "page";
    page.innerHTML = `<div class="p-head"><h1>Departures</h1><p class="deck">Interview loops as companies describe them publicly, and questions from this app that fit each style.</p></div>
      ${board()}
      <div class="banner">Practice sets are <b>commonly relevant</b> to each company's interview style. They are not a verified list of questions asked there, and nothing here guarantees what an interview will contain. Loops change; confirm the current format with your recruiter.</div>`;
  }

  function viewCompany(cid) {
    const c = CO.get(cid); if (!c) return notFound();
    setChrome("companies", [["Companies", "#/companies"], [c.name]]);
    page.className = "page";
    page.innerHTML = `<div class="p-head">${crumbs}<h1>${esc(c.name)}</h1><p class="deck">${c.kind === "finance" ? "Financial services" : "Product company"}. Lines to ride first:</p>
      <div class="chips big">${c.focus.map(m => `<a class="chip ln-${m}" href="#/m/${m}">${bullet(m)}${esc(M.get(m).title)}</a>`).join("")}</div></div>
      <article class="answer">${c.sections.map(s => `<section class="sec"><h2 class="sec-t">${esc(s.t)}</h2><div class="prose">${s.h}</div></section>`).join("")}</article>
      ${secH("Practice set", `${c.practice.length} general questions that match this style. Not verified as asked at ${esc(c.name)}.`)}
      ${qList(c.practice)}`;
  }

  function viewSettings() {
    setChrome("settings", [["Settings"]]);
    page.className = "page";
    page.innerHTML = `<div class="p-head"><h1>Settings</h1></div>
      <div class="sec-h"><h2>Appearance</h2></div>
      <div class="card pad row"><span class="grow">Theme</span><div class="seg"><button data-theme="dark" class="${S.theme === "dark" ? "on" : ""}">Dark</button><button data-theme="light" class="${S.theme === "light" ? "on" : ""}">Light</button></div></div>
      <div class="sec-h"><h2>Keyboard shortcuts</h2></div>
      <div class="card pad">${kbdHelp()}</div>
      <div class="sec-h"><h2>About the content</h2></div>
      <div class="card pad small muted">Questions are written for senior Java backend interviews. DSA problems link to their LeetCode pages. Company pages describe publicly documented interview formats and list questions that fit each style; they are not verified lists of questions asked, and no frequency data is invented. ${C.questions.length} questions in ${C.chapters.length} chapters. Nothing you read is tracked or sent anywhere.</div>`;
    $$("[data-theme]").forEach(b => b.addEventListener("click", () => { S.setTheme(b.dataset.theme); applyTheme(); viewSettings(); }));
  }
  const kbdHelp = () => `<div class="kbd-help">${[["/ or Ctrl K", "Search everything"], ["g then h", "Home"], ["g then r", "Roadmaps"], ["g then c", "Companies"], ["g then a", "All questions"], ["j / k or → / ←", "Next / previous question"], ["t", "Toggle theme"], ["?", "This help"]].map(([k, d]) => `<span>${k.split(" ").map(x => /^(or|then)$/.test(x) ? `<span class="faint small">${x}</span>` : `<kbd>${x}</kbd>`).join(" ")}</span><span class="small">${d}</span>`).join("")}</div>`;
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
      window.mermaid.initialize({ startOnLoad: false, theme: dark ? "dark" : "neutral", securityLevel: "strict", fontFamily: "Figtree, sans-serif", themeVariables: dark ? { background: "#101f2f", primaryColor: "#1b2e43", mainBkg: "#1b2e43", nodeBorder: "#7f93a8", primaryBorderColor: "#7f93a8", lineColor: "#93a5b8", primaryTextColor: "#f2f6f9" } : { primaryColor: "#ffffff", primaryBorderColor: "#9aa7b3", lineColor: "#566676", primaryTextColor: "#0d1b2a" } });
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
    if (fig && !e.target.closest("a") && !fig.closest(".zoom-wrap")) {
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
    else if (a === "random") go("#/q/" + C.questions[Math.floor(Math.random() * C.questions.length)].id);
    else if (a === "help") showHelp();
  });

  let gPending = 0;
  document.addEventListener("keydown", e => {
    const tag = (e.target.tagName || "").toLowerCase();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); return; }
    if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable || e.ctrlKey || e.metaKey || e.altKey) return;
    if ($(".pal-wrap") || $(".modal-wrap")) { if (e.key === "Escape") { const m = $(".modal-wrap"); if (m) m.remove(); } return; }
    const k = e.key;
    if (gPending && Date.now() - gPending < 1200) {
      gPending = 0;
      const dest = { h: "#/", d: "#/", r: "#/roadmaps", c: "#/companies", s: "#/settings", a: "#/browse" }[k];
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
  function notFound() { setChrome("", [["Not found"]]); page.className = "page"; page.innerHTML = `<div class="card empty">That stop isn't on the map. <a href="#/">Back to home</a>.</div>`; }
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
    else if (a === "roadmaps") viewRoadmaps();
    else if (a === "m") viewModule(b, query);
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
    if (landAt) { if (keepScroll !== true) landAt.scrollIntoView({ block: "start" }); landAt = null; }
  }
  window.addEventListener("hashchange", () => route());
  route();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http") && !window.Capacitor) navigator.serviceWorker.register("sw.js").catch(() => {});

  // test hook
  window.__OR = { search, leetUrl, todays };
})();
