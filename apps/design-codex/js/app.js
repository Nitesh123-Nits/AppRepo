// Design Codex app: hash router, reader, search, progress. Content comes from js/content.js (window.CODEX).
(() => {
  "use strict";
  const { parts, chapters } = window.CODEX;
  const byId = new Map(chapters.map(c => [c.id, c]));
  const partById = new Map(parts.map(p => [p.id, p]));
  const order = parts.flatMap(p => p.chapters);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const main = $("#main"), sheet = $("#sheet"), scrim = $("#scrim");

  // ---------- Store ----------
  const KEY = "dc.v1";
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { S = {}; }
  S.done ||= {}; S.saved ||= {}; S.settings ||= {}; S.pos ||= {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
  const isDone = id => !!S.done[id], isSaved = id => !!S.saved[id];
  const doneIn = ids => ids.filter(isDone).length;

  // ---------- Icons ----------
  const P = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    hld: '<rect x="3" y="3" width="7" height="6" rx="1.5"/><rect x="14" y="3" width="7" height="6" rx="1.5"/><rect x="8.5" y="15" width="7" height="6" rx="1.5"/><path d="M6.5 9v3h11V9M12 12v3"/>',
    lld: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M9 9v12"/>',
    co: '<path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M9 21v-5h6v5M9 10h.01M15 10h.01"/>',
    saved: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
    play: '<path d="M7 5l12 7-12 7z"/>',
  };
  const icon = n => `<svg class="i" viewBox="0 0 24 24">${P[n]}</svg>`;

  // ---------- Theme ----------
  const sysLight = matchMedia("(prefers-color-scheme: light)");
  function applyTheme() {
    const t = S.settings.theme || "auto";
    document.documentElement.dataset.theme = t === "auto" ? (sysLight.matches ? "light" : "dark") : t;
    document.documentElement.dataset.size = S.settings.size || "m";
    $("#theme").innerHTML = icon(document.documentElement.dataset.theme === "dark" ? "sun" : "moon");
    $('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || "#0b1020";
  }
  sysLight.addEventListener?.("change", () => { if ((S.settings.theme || "auto") === "auto") { applyTheme(); rerenderDiagrams(); } });
  $("#theme").onclick = () => { S.settings.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; save(); applyTheme(); rerenderDiagrams(); };
  $("#settings").innerHTML = icon("gear");
  $("#search-btn").innerHTML = icon("search");
  $("#search-btn").onclick = () => go("#/search");

  let toastT;
  const toast = msg => { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1800); };

  // ---------- Helpers ----------
  const levelChip = l => l ? `<span class="chip lv-${l.toLowerCase()}">${esc(l)}</span>` : "";
  const isQ = c => c.part === "hld-questions" || c.part === "lld-questions";
  function itemRow(c, i) {
    const sub = isQ(c) && c.companies.length ? c.companies.slice(0, 5).join(" · ") : c.summary;
    return `<a class="item ${isDone(c.id) ? "done" : ""}" href="#/c/${c.id}">
      <span class="ix">${isDone(c.id) ? icon("check") : String(i + 1).padStart(2, "0")}</span>
      <span class="grow"><b>${esc(c.title)}</b><span class="sub">${esc(sub)}</span>
      ${isQ(c) ? `<span class="chips">${levelChip(c.level)}<span class="chip">${c.mins} min</span>${isSaved(c.id) ? '<span class="chip">★ saved</span>' : ""}</span>` : ""}</span>
      <span class="chev">${icon("chev")}</span></a>`;
  }
  function partCard(p) {
    const d = doneIn(p.chapters), n = p.chapters.length;
    return `<a class="card tap part ${p.track}" href="#/part/${p.id}">
      <span class="num">${p.n}</span>
      <span><h3>${esc(p.title)}</h3><p>${esc(p.blurb)}</p>
      <span class="row"><span class="bar grow"><i style="width:${n ? (d / n) * 100 : 0}%"></i></span><span class="tiny">${d}/${n}</span></span></span></a>`;
  }
  const allCompanies = () => {
    const m = new Map();
    for (const c of chapters) if (isQ(c)) for (const co of c.companies) m.set(co, (m.get(co) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };

  // ---------- Views ----------
  function home() {
    const total = order.length, done = doneIn(order);
    const hq = partById.get("hld-questions").chapters.length, lq = partById.get("lld-questions").chapters.length;
    const pats = partById.get("patterns").chapters.length;
    const last = S.last && byId.get(S.last);
    const next = order.find(id => !isDone(id));
    main.innerHTML = `<div class="stack">
      <section class="card hero">
        <div class="kicker">System design · LLD · Patterns</div>
        <h1>Crack the design rounds at top product companies.</h1>
        <p>Framework first, then the building blocks and theory, then every classic question solved end to end, for both HLD and LLD.</p>
        <div class="stats">
          <div class="stat"><b>${hq}</b><span>HLD questions</span></div>
          <div class="stat"><b>${lq}</b><span>LLD questions</span></div>
          <div class="stat"><b>${pats}</b><span>Pattern chapters</span></div>
        </div>
        <div class="row" style="margin-top:16px"><span class="bar grow"><i style="width:${(done / total) * 100}%"></i></span><span class="tiny">${done}/${total} done</span></div>
      </section>
      ${last ? `<a class="card tap" href="#/c/${last.id}"><div class="kicker">Continue reading</div><div class="row" style="margin-top:6px"><div class="grow"><h3>${esc(last.title)}</h3><div class="tiny">${esc(partById.get(last.part).title)}</div></div>${icon("play")}</div></a>`
        : next ? `<a class="card tap" href="#/c/${next}"><div class="kicker">Start here</div><div class="row" style="margin-top:6px"><div class="grow"><h3>${esc(byId.get(next).title)}</h3><div class="tiny">The framework comes first: it is how every answer is structured.</div></div>${icon("play")}</div></a>` : ""}
      <div class="sec-h"><h2>High-level design</h2><a class="small" href="#/hld">All</a></div>
      ${parts.filter(p => p.track === "hld").map(partCard).join("")}
      <div class="sec-h"><h2>Low-level design</h2><a class="small" href="#/lld">All</a></div>
      ${parts.filter(p => p.track === "lld").map(partCard).join("")}
      <div class="sec-h"><h2>Asked at</h2><a class="small" href="#/co">All companies</a></div>
      <div class="filters">${allCompanies().slice(0, 14).map(([co, n]) => `<button onclick="location.hash='#/co/${encodeURIComponent(co)}'">${esc(co)} · ${n}</button>`).join("")}</div>
    </div>`;
  }

  function track(t) {
    const ps = parts.filter(p => p.track === t);
    main.innerHTML = `<div class="stack">
      <div class="track-tabs"><a href="#/hld" class="${t === "hld" ? "on" : ""}">HLD · System design</a><a href="#/lld" class="${t === "lld" ? "on" : ""}">LLD · Object design</a></div>
      ${ps.map(p => `<div class="sec-h"><h2>${p.n}. ${esc(p.title)}</h2><a class="small" href="#/part/${p.id}">${doneIn(p.chapters)}/${p.chapters.length}</a></div>
        <div class="list">${p.chapters.map((id, i) => itemRow(byId.get(id), i)).join("")}</div>`).join("")}
    </div>`;
  }

  let qFilter = { co: "", lv: "" };
  function part(id) {
    const p = partById.get(id);
    if (!p) return home();
    const q = id === "hld-questions" || id === "lld-questions";
    let list = p.chapters.map(i => byId.get(i));
    let filters = "";
    if (q) {
      const cos = [...new Set(list.flatMap(c => c.companies))].sort();
      const lvls = ["Easy", "Medium", "Hard"].filter(l => list.some(c => c.level === l));
      if (qFilter.co && !cos.includes(qFilter.co)) qFilter.co = "";
      filters = `<div class="filters">${["", ...lvls].map(l => `<button data-lv="${l}" class="${qFilter.lv === l ? "on" : ""}">${l || "All levels"}</button>`).join("")}</div>
        <div class="filters">${["", ...cos].map(c => `<button data-co="${esc(c)}" class="${qFilter.co === c ? "on" : ""}">${esc(c || "All companies")}</button>`).join("")}</div>`;
      list = list.filter(c => (!qFilter.lv || c.level === qFilter.lv) && (!qFilter.co || c.companies.includes(qFilter.co)));
    }
    main.innerHTML = `<div class="stack">
      <div><div class="kicker">Part ${p.n} · ${p.track.toUpperCase()}</div><h1 style="margin-top:6px">${esc(p.title)}</h1><p class="muted" style="margin:8px 0 0">${esc(p.blurb)}</p></div>
      <div class="row"><span class="bar grow"><i style="width:${(doneIn(p.chapters) / p.chapters.length) * 100}%"></i></span><span class="tiny">${doneIn(p.chapters)}/${p.chapters.length} done</span></div>
      ${filters}
      ${list.length ? `<div class="list">${list.map(c => itemRow(c, p.chapters.indexOf(c.id))).join("")}</div>` : `<div class="empty">No questions match these filters.</div>`}
    </div>`;
    $$("[data-lv]").forEach(b => b.onclick = () => { qFilter.lv = b.dataset.lv; part(id); });
    $$("[data-co]").forEach(b => b.onclick = () => { qFilter.co = b.dataset.co; part(id); });
  }

  function companies(co) {
    if (co) {
      const list = chapters.filter(c => isQ(c) && c.companies.includes(co));
      const sec = (pid, label) => {
        const l = list.filter(c => c.part === pid);
        return l.length ? `<div class="sec-h"><h2>${label}</h2><span class="tiny">${l.length}</span></div><div class="list">${l.map((c, i) => itemRow(c, i)).join("")}</div>` : "";
      };
      main.innerHTML = `<div class="stack"><div><div class="crumb tiny"><a href="#/co">Companies</a></div><h1 style="margin-top:6px">${esc(co)}</h1>
        <p class="muted small" style="margin:6px 0 0">Questions frequently reported in ${esc(co)} design rounds. Interview loops change; treat this as a priority list, not a guarantee.</p></div>
        ${sec("hld-questions", "System design (HLD)")}${sec("lld-questions", "Low-level design (LLD)")}</div>`;
      return;
    }
    main.innerHTML = `<div class="stack"><div><div class="kicker">Asked at</div><h1 style="margin-top:6px">Companies</h1>
      <p class="muted small" style="margin:6px 0 0">Pick a company to see the HLD and LLD questions most often reported from its interviews.</p></div>
      <div class="cos">${allCompanies().map(([c, n]) => `<a class="card tap co" href="#/co/${encodeURIComponent(c)}"><b>${esc(c)}</b><span>${n} question${n > 1 ? "s" : ""}</span></a>`).join("")}</div></div>`;
  }

  function saved() {
    const sv = Object.keys(S.saved).filter(id => byId.has(id)).sort((a, b) => S.saved[b] - S.saved[a]);
    const dn = Object.keys(S.done).filter(id => byId.has(id)).sort((a, b) => S.done[b] - S.done[a]);
    main.innerHTML = `<div class="stack"><h1>Saved</h1>
      <div class="sec-h"><h2>Bookmarks</h2><span class="tiny">${sv.length}</span></div>
      ${sv.length ? `<div class="list">${sv.map((id, i) => itemRow(byId.get(id), i)).join("")}</div>` : `<div class="empty card">Tap ★ Save in any chapter to keep it here for revision.</div>`}
      <div class="sec-h"><h2>Completed</h2><span class="tiny">${dn.length}/${order.length}</span></div>
      ${dn.length ? `<div class="list">${dn.map((id, i) => itemRow(byId.get(id), i)).join("")}</div>` : `<div class="empty card">Chapters you mark as done show up here.</div>`}
    </div>`;
  }

  // ---------- Reader ----------
  let currentId = null;
  function reader(id, anchor) {
    const c = byId.get(id);
    if (!c) return home();
    currentId = id;
    S.last = id; save();
    const p = partById.get(c.part);
    const i = order.indexOf(id), prev = byId.get(order[i - 1]), next = byId.get(order[i + 1]);
    const h2s = c.headings;
    main.innerHTML = `<article>
      <div class="reader-head">
        <div class="crumb"><a href="#/${p.track}">${p.track.toUpperCase()}</a> › <a href="#/part/${p.id}">${p.n}. ${esc(p.title)}</a></div>
        <h1>${esc(c.title)}</h1>
        <div class="meta">${levelChip(c.level)}<span class="chip">${c.mins} min read</span>${c.diagrams ? `<span class="chip">${c.diagrams} diagram${c.diagrams > 1 ? "s" : ""}</span>` : ""}</div>
        ${c.companies.length ? `<div class="chips" style="margin-top:8px">${c.companies.map(co => `<a class="chip" href="#/co/${encodeURIComponent(co)}">${esc(co)}</a>`).join("")}</div>` : ""}
        <div class="actions">
          <button class="btn sm ${isDone(id) ? "ok" : ""}" id="done-top">${icon("check")}${isDone(id) ? "Done" : "Mark done"}</button>
          <button class="btn sm" id="save">${isSaved(id) ? "★ Saved" : "☆ Save"}</button>
        </div>
        ${h2s.length > 2 ? `<details class="outline"><summary>In this chapter <span class="tiny">${h2s.filter(h => h.d === 2).length} sections</span></summary><ol>${h2s.map(h => `<li class="h${h.d}"><a href="#/c/${id}/${h.id}">${esc(h.t)}</a></li>`).join("")}</ol></details>` : ""}
      </div>
      ${window.SCENES[id] ? `<div id="vx"></div>` : ""}
      <div class="prose" id="prose">${c.html}</div>
      <div class="card done-box">
        ${isDone(id) ? `<div class="muted small">You've completed this chapter.</div>` : `<button class="btn pri" id="done-bot">${icon("check")}Mark as done${next ? " & continue" : ""}</button>`}
      </div>
      <div class="pager">
        ${prev ? `<a class="prev" href="#/c/${prev.id}"><span>← Previous</span><b>${esc(prev.title)}</b></a>` : ""}
        ${next ? `<a class="next" href="#/c/${next.id}"><span>Next →</span><b>${esc(next.title)}</b></a>` : ""}
      </div>
    </article>`;
    const toggleDone = () => { if (isDone(id)) delete S.done[id]; else S.done[id] = Date.now(); save(); };
    $("#done-top").onclick = () => { const y = scrollY; toggleDone(); reader(id); scrollTo(0, y); toast(isDone(id) ? "Marked done" : "Marked not done"); };
    const db = $("#done-bot");
    if (db) db.onclick = () => { S.done[id] = Date.now(); save(); toast("Marked done"); if (next) go(`#/c/${next.id}`); else reader(id); };
    $("#save").onclick = () => { if (isSaved(id)) delete S.saved[id]; else S.saved[id] = Date.now(); save(); $("#save").textContent = isSaved(id) ? "★ Saved" : "☆ Save"; toast(isSaved(id) ? "Saved for revision" : "Removed from saved"); };
    $$(".code .copy").forEach(b => b.onclick = async () => {
      const txt = b.parentElement.querySelector("code").innerText;
      try { await navigator.clipboard.writeText(txt); b.textContent = "Copied"; } catch { b.textContent = "Select & copy"; }
      setTimeout(() => (b.textContent = "Copy"), 1500);
    });
    if (window.SCENES[id]) window.CodexVideo.mount($("#vx"), id, { title: c.title, autoplay: anchor === "video" && videoChain, onFinished: () => nextVideo(id), open: () => go(`#/c/${id}/video`) });
    renderDiagrams();
    if (anchor === "video") setTimeout(() => $("#vx")?.scrollIntoView(), 30);
    else if (anchor) { const el = document.getElementById(anchor); if (el) setTimeout(() => el.scrollIntoView(), 30); }
    else if (S.pos[id] && !isDone(id)) setTimeout(() => scrollTo(0, S.pos[id]), 30);
    else scrollTo(0, 0);
  }

  // ---------- Videos ----------
  let videoChain = false; // "Play all": move on to the next video when one finishes
  const videoIds = () => order.filter(id => window.SCENES[id]);
  function nextVideo(id) {
    const ids = videoIds(), n = ids[ids.indexOf(id) + 1];
    if (videoChain && n) go(`#/c/${n}/video`);
  }
  function videos() {
    const groups = parts.map(p => ({ p, ids: p.chapters.filter(id => window.SCENES[id]) })).filter(g => g.ids.length);
    main.innerHTML = `<div class="stack"><div><div class="kicker">Watch</div><h1 style="margin-top:6px">Video walkthroughs</h1>
      <p class="muted small" style="margin:6px 0 0">${videoIds().length} animated, narrated request flows. Each one is also at the top of its chapter.</p></div>
      <button class="btn pri" id="playall">${icon("play")}Play all, one after another</button>
      ${groups.map(g => `<div class="sec-h"><h2>${esc(g.p.title)}</h2><span class="tiny">${g.ids.length}</span></div><div class="list">${g.ids.map(id => {
        const c = byId.get(id), sc = window.SCENES[id];
        return `<a class="item" href="#/c/${id}/video" data-one><span class="ix">${icon("play")}</span><span class="grow"><b>${esc(c.title)}</b><span class="sub">${esc(sc.flows.map(f => f.title).join(" · "))}</span></span><span class="chev">${icon("chev")}</span></a>`;
      }).join("")}</div>`).join("")}</div>`;
    $("#playall").onclick = () => { videoChain = true; go(`#/c/${videoIds()[0]}/video`); };
    $$("[data-one]").forEach(a => a.onclick = () => (videoChain = false));
  }

  // Reading progress bar + remember scroll position
  let posT;
  addEventListener("scroll", () => {
    const bar = $("#progress");
    if (!currentId || !location.hash.startsWith("#/c/")) { bar.style.width = "0"; return; }
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.width = h > 0 ? Math.min(100, (scrollY / h) * 100) + "%" : "0";
    clearTimeout(posT);
    posT = setTimeout(() => { S.pos[currentId] = Math.round(scrollY); save(); }, 400);
  }, { passive: true });

  // ---------- Mermaid (lazy, offline: js/vendor/mermaid.min.js) ----------
  let mermaidP = null, mmdSeq = 0;
  function loadMermaid() {
    if (window.mermaid) return Promise.resolve(window.mermaid);
    return (mermaidP ||= new Promise((res, rej) => { const s = document.createElement("script"); s.src = "js/vendor/mermaid.min.js"; s.onload = () => res(window.mermaid); s.onerror = rej; document.head.appendChild(s); }));
  }
  function mermaidTheme() {
    const dark = document.documentElement.dataset.theme === "dark";
    const css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim();
    return {
      startOnLoad: false, securityLevel: "strict", theme: "base", fontFamily: "Inter, system-ui, sans-serif",
      flowchart: { htmlLabels: true, curve: "basis", useMaxWidth: true }, sequence: { useMaxWidth: true, mirrorActors: false }, class: { useMaxWidth: true },
      themeVariables: {
        darkMode: dark, background: v("--card"), fontSize: "14px",
        primaryColor: dark ? "#16213d" : "#eef4ff", primaryTextColor: v("--ink"), primaryBorderColor: dark ? "#3b82f6" : "#60a5fa",
        secondaryColor: dark ? "#1f1a3d" : "#f1efff", secondaryBorderColor: dark ? "#818cf8" : "#a5b4fc", secondaryTextColor: v("--ink"),
        tertiaryColor: dark ? "#122a2a" : "#ecfdf5", tertiaryBorderColor: dark ? "#34d399" : "#6ee7b7", tertiaryTextColor: v("--ink"),
        lineColor: dark ? "#7c8bb5" : "#64748b", textColor: v("--ink"), mainBkg: dark ? "#16213d" : "#eef4ff", nodeBorder: dark ? "#3b82f6" : "#60a5fa",
        clusterBkg: dark ? "rgba(56,189,248,.05)" : "rgba(2,132,199,.04)", clusterBorder: v("--line"), titleColor: v("--ink"), edgeLabelBackground: v("--card"),
        actorBkg: dark ? "#16213d" : "#eef4ff", actorBorder: dark ? "#3b82f6" : "#60a5fa", actorTextColor: v("--ink"), actorLineColor: dark ? "#3a4670" : "#cbd5e1",
        signalColor: v("--ink2"), signalTextColor: v("--ink"), labelBoxBkgColor: v("--card2"), labelBoxBorderColor: v("--line"), labelTextColor: v("--ink"),
        loopTextColor: v("--ink2"), noteBkgColor: dark ? "#2a2410" : "#fffbeb", noteTextColor: v("--ink"), noteBorderColor: dark ? "#a16207" : "#fcd34d",
        activationBkgColor: v("--card2"), activationBorderColor: v("--a1"), sequenceNumberColor: "#fff",
        classText: v("--ink"),
      },
    };
  }
  async function renderDiagrams() {
    const nodes = $$(".mmd[data-src]", main);
    if (!nodes.length) return;
    let m;
    try { m = await loadMermaid(); } catch { return; } // source stays visible as a fallback
    m.initialize(mermaidTheme());
    for (const el of nodes) {
      if (!el.isConnected) return;
      try {
        const { svg } = await m.render(`mmd${++mmdSeq}`, el.dataset.src);
        el.innerHTML = svg;
        // Wide diagrams: show at natural size (scroll sideways) so labels stay readable; button toggles fit-to-screen.
        const s = el.querySelector("svg"), w = parseFloat(s?.style.maxWidth || "0");
        if (w > el.clientWidth * 1.15) {
          const setWide = on => { el.classList.toggle("wide", on); s.style.width = on ? w + "px" : ""; };
          setWide(true);
          el.insertAdjacentHTML("beforeend", `<button class="zoom">Fit to screen</button>`);
          const b = el.querySelector(".zoom");
          b.onclick = () => { const on = !el.classList.contains("wide"); setWide(on); b.textContent = on ? "Fit to screen" : "Show full size ↔"; };
        }
      } catch (e) { el.insertAdjacentHTML("afterbegin", `<div class="tiny">Diagram could not render; source shown.</div>`); }
    }
  }
  function rerenderDiagrams() {
    if (!location.hash.startsWith("#/c/")) return;
    $$(".mmd[data-src]", main).forEach(el => { el.innerHTML = `<pre class="mmd-src">${esc(el.dataset.src)}</pre>`; });
    renderDiagrams();
  }

  // ---------- Search ----------
  let index = null, lastQ = "";
  const strip = h => h.replace(/<div class="mmd"[\s\S]*?<\/div>/g, " ").replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
  function search() {
    main.innerHTML = `<div class="stack"><div class="search">${icon("search")}<input id="q" type="search" placeholder="Search: consistent hashing, saga, Splitwise, observer…" autocomplete="off" value="${esc(lastQ)}"></div><div id="res"></div></div>`;
    const q = $("#q");
    q.focus();
    let t;
    q.oninput = () => { clearTimeout(t); t = setTimeout(() => runSearch(q.value), 120); };
    runSearch(lastQ);
  }
  function runSearch(raw) {
    lastQ = raw;
    const res = $("#res");
    const qs = raw.toLowerCase().trim();
    if (qs.length < 2) {
      res.innerHTML = `<div class="sec-h"><h2>Popular</h2></div><div class="filters" style="flex-wrap:wrap">${["Consistent hashing", "Rate limiter", "Saga", "Outbox", "CAP", "Kafka", "Singleton", "Strategy", "Splitwise", "Parking lot", "Idempotency", "Sharding"].map(s => `<button data-s="${s}">${s}</button>`).join("")}</div>`;
      $$("[data-s]", res).forEach(b => b.onclick = () => { $("#q").value = b.dataset.s; runSearch(b.dataset.s); });
      return;
    }
    index ||= chapters.map(c => ({ c, title: c.title.toLowerCase(), text: strip(c.html), low: null }));
    const terms = qs.split(/\s+/).filter(Boolean);
    const hits = [];
    for (const e of index) {
      e.low ||= e.text.toLowerCase();
      let score = 0, ok = true;
      for (const term of terms) {
        const inT = e.title.includes(term), inB = e.low.includes(term);
        if (!inT && !inB && !e.c.companies.some(co => co.toLowerCase().includes(term))) { ok = false; break; }
        score += (inT ? 20 : 0) + (inB ? Math.min(10, e.low.split(term).length - 1) : 0);
      }
      if (e.title.includes(qs)) score += 30;
      if (ok) hits.push({ e, score });
    }
    hits.sort((a, b) => b.score - a.score);
    const re = new RegExp(`(${terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
    const snip = e => {
      let i = e.low.indexOf(qs);
      if (i < 0) i = e.low.indexOf(terms[0]);
      if (i < 0) return esc(e.c.summary);
      const s = Math.max(0, i - 60);
      return (s ? "…" : "") + esc(e.text.slice(s, i + 120)).replace(re, "<mark>$1</mark>") + "…";
    };
    res.innerHTML = hits.length ? `<div class="tiny" style="margin:4px 2px 10px">${hits.length} chapter${hits.length > 1 ? "s" : ""}</div><div class="list">${hits.slice(0, 60).map(({ e }) =>
      `<a class="item hit" href="#/c/${e.c.id}"><span class="ix">${partById.get(e.c.part).n}</span><span class="grow"><b>${esc(e.c.title).replace(re, "<mark>$1</mark>")}</b><span class="sub">${snip(e)}</span></span><span class="chev">${icon("chev")}</span></a>`).join("")}</div>`
      : `<div class="empty">No matches for “${esc(raw)}”.</div>`;
  }

  // ---------- Settings sheet ----------
  function openSheet(html) { sheet.innerHTML = html; sheet.hidden = false; scrim.hidden = false; }
  function closeSheet() { sheet.hidden = true; scrim.hidden = true; }
  scrim.onclick = closeSheet;
  $("#settings").onclick = () => {
    const t = S.settings.theme || "auto", sz = S.settings.size || "m";
    openSheet(`<h2>Settings</h2>
      <div class="field"><label>Theme</label><div class="seg" id="th">${["auto", "light", "dark"].map(v => `<button data-v="${v}" class="${t === v ? "on" : ""}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div></div>
      <div class="field"><label>Reading text size</label><div class="seg" id="sz">${[["s", "Small"], ["m", "Medium"], ["l", "Large"], ["xl", "XL"]].map(([v, l]) => `<button data-v="${v}" class="${sz === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="field"><label>Progress backup</label><div class="row"><button class="btn sm grow" id="exp">Export backup</button><button class="btn sm grow" id="imp">Import backup</button></div>
        <input type="file" id="impf" accept="application/json,.json" hidden></div>
      <div class="field"><label>Reset</label><button class="btn sm" id="reset" style="color:var(--bad)">Clear progress and bookmarks</button></div>
      <p class="tiny" style="margin-top:18px">Design Codex · ${chapters.length} chapters across ${parts.length} parts. Works offline. Company tags reflect questions widely reported by candidates; interview loops change over time.</p>`);
    $$("#th button").forEach(b => b.onclick = () => { S.settings.theme = b.dataset.v; save(); applyTheme(); $$("#th button").forEach(x => x.classList.toggle("on", x === b)); rerenderDiagrams(); });
    $$("#sz button").forEach(b => b.onclick = () => { S.settings.size = b.dataset.v; save(); applyTheme(); $$("#sz button").forEach(x => x.classList.toggle("on", x === b)); });
    $("#exp").onclick = exportBackup;
    $("#imp").onclick = () => $("#impf").click();
    $("#impf").onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (d.app !== "design-codex" || !d.state) throw 0;
        S = { done: {}, saved: {}, settings: {}, pos: {}, ...d.state }; save(); applyTheme(); closeSheet(); route(); toast("Backup restored");
      } catch { toast("That file isn't a Design Codex backup"); }
    };
    $("#reset").onclick = () => { if (confirm("Clear all progress and bookmarks?")) { S.done = {}; S.saved = {}; S.pos = {}; delete S.last; save(); closeSheet(); route(); toast("Progress cleared"); } };
  };
  async function exportBackup() {
    const text = JSON.stringify({ app: "design-codex", version: 1, exported: new Date().toISOString(), state: S }, null, 1);
    const name = `design-codex-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const cap = window.Capacitor;
    if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem && cap.Plugins?.Share) {
      try { const r = await cap.Plugins.Filesystem.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" }); await cap.Plugins.Share.share({ title: "Design Codex backup", url: r.uri }); return; }
      catch (e) { if (/cancel/i.test(e?.message || "")) return; }
    }
    const file = new File([text], name, { type: "application/json" });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: "Design Codex backup" }); return; } catch (e) { if (e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // ---------- Router ----------
  const NAV = [["#/", "home", "Home"], ["#/hld", "hld", "HLD"], ["#/lld", "lld", "LLD"], ["#/videos", "play", "Videos"], ["#/co", "co", "Companies"], ["#/saved", "saved", "Saved"]];
  $("#nav").innerHTML = NAV.map(([h, ic, l]) => `<a href="${h}" data-nav="${h}">${icon(ic)}<span>${l}</span></a>`).join("");
  const go = h => { location.hash = h; };
  function route() {
    closeSheet();
    window.CodexVideo.unmount();
    const seg = (location.hash.slice(2) || "").split("/").map(decodeURIComponent);
    let top = { "": "#/", hld: "#/hld", lld: "#/lld", co: "#/co", saved: "#/saved", videos: "#/videos" }[seg[0]];
    if (seg[0] === "part" || seg[0] === "c") { const c = seg[0] === "c" ? byId.get(seg[1]) : null; const p = partById.get(c ? c.part : seg[1]); top = p ? `#/${p.track}` : "#/"; }
    $$("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === top));
    if (seg[0] !== "c") { currentId = null; $("#progress").style.width = "0"; }
    switch (seg[0]) {
      case "hld": case "lld": track(seg[0]); break;
      case "part": part(seg[1]); break;
      case "c": reader(seg[1], seg[2]); return;
      case "co": companies(seg[1]); break;
      case "saved": saved(); break;
      case "search": search(); break;
      case "videos": videos(); break;
      default: home();
    }
    scrollTo(0, 0);
  }
  addEventListener("hashchange", route);
  applyTheme(); route();

  const screenId = () => { const s = location.hash.split("/"); return s[1] === "c" && byId.has(s[2]) ? s[2] : null; };
  window.Listen.init({
    app: "dc",
    items: () => order.map(id => ({ id, title: byId.get(id).title, group: partById.get(byId.get(id).part).title })),
    currentId: screenId,
    open: id => go(`#/c/${id}`),
    root: () => (screenId() && $("#prose") ? $("article", main) : null),
  });
  window.Listen.hooks.onTakeover = () => { videoChain = false; };

  window.Capacitor?.Plugins?.App?.addListener("backButton", () => {
    if (window.Listen.back() || window.CodexVideo.exitFull()) return;
    if (!sheet.hidden) return closeSheet();
    if (location.hash && location.hash !== "#/") history.back(); else window.Capacitor.Plugins.App.exitApp();
  });
  if ("serviceWorker" in navigator && !window.Capacitor?.isNativePlatform?.() && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
