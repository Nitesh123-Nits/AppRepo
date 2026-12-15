// Backend Forge UI: hash-routed single page. Views: Home, Checklist, Roadmap, Review, Guide.
(() => {
  const $ = (q, el = document) => el.querySelector(q);
  const $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const main = $("#main");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const md = s => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
  // Short answer card: what it is · in real systems · remember
  const ANS = [["What it is", ""], ["In real systems", ""], ["Remember", "key"]];
  const answer = id => { const a = BF.answers?.[id]; return a ? `<div class="answer">${a.map((x, i) => `<div class="a-row ${ANS[i][1]}"><div class="a-h">${ANS[i][0]}</div><p>${md(x)}</p></div>`).join("")}</div>` : ""; };
  // Section drill; questions that carry a short answer (s.qa) reveal it on tap.
  const drill = s => s.qa ? `<div class="qa">${s.qa.map(([q, ans]) => `<details><summary>${md(q)}</summary><p>${md(ans)}</p></details>`).join("")}</div>`
    : `<ul class="drill">${s.drill.map(x => `<li>${md(x)}</li>`).join("")}</ul>`;
  const coreCount = () => Store.topics.filter(t => !t.dom.track).length;
  const LV = ["", "Core", "Advanced", "Expert"];
  const ST = ["To learn", "Learning", "Mastered"];
  const I = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    check: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17"/>',
    road: '<path d="M4 19c4 0 4-6 8-6s4-6 8-6"/><circle cx="4" cy="19" r="1.6"/><circle cx="20" cy="7" r="1.6"/><circle cx="12" cy="13" r="1.6"/>',
    review: '<rect x="3" y="5" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/><path d="M7 12l2.5 2.5L14 10"/>',
    guide: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6M9 11h6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    chev: '<path d="M9 6l6 6-6 6"/>', back: '<path d="M15 6l-6 6 6 6"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'
  };
  const icon = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

  let toastT;
  const toast = msg => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 1900); };

  // ---------- Theme ----------
  const applyTheme = () => { document.documentElement.dataset.theme = Store.theme(); $("#theme").innerHTML = icon(Store.theme() === "dark" ? "sun" : "moon");
    $('meta[name="theme-color"]').content = Store.theme() === "dark" ? "#09090b" : "#ffffff"; };
  $("#theme").onclick = () => { Store.setTheme(Store.theme() === "dark" ? "light" : "dark"); applyTheme(); };
  $("#settings").innerHTML = icon("gear");

  // ---------- Shared pieces ----------
  const bar = s => `<div class="bar"><i class="m" style="width:${100 * s.m / (s.n || 1)}%"></i><i class="l" style="width:${100 * s.l / (s.n || 1)}%"></i></div>`;
  const progLine = s => `${bar(s)}<div class="row between tiny" style="margin-top:6px"><span>${s.m} mastered · ${s.l} learning</span><span class="mono">${s.n} topics</span></div>`;
  const listFor = key => {
    const [k, a, b] = key.split(":");
    if (k === "all") return Store.topics;
    if (k === "dom") return BF.domains.find(d => d.id === a).sections.flatMap(s => s.items);
    if (k === "sec") return Store.sectionById[a].items;
    if (k === "entry") return Store.sectionTopics(Store.roadmap(a).items[+b].s);
    return [];
  };
  // Elements with data-p="<key>" show progress for that topic list; refresh them after any status change.
  const refreshProgress = () => $$("[data-p]").forEach(el => { el.innerHTML = progLine(Store.statsOf(listFor(el.dataset.p))); });
  const dot = t => `<button class="dot s${Store.st(t.id)}" data-dot="${t.id}" aria-label="${esc(t.title)}: ${ST[Store.st(t.id)]}. Tap to change"></button>`;
  const topicRow = (t, showSec = false) => `<div class="topic">${dot(t)}<div class="txt" data-open="${t.id}"><b>${esc(t.title)}<span class="lv l${t.level}">${LV[t.level]}</span></b>
    <p>${showSec ? `<span class="mono" style="color:var(--ink3)">${esc(t.dom.name)} › ${esc(t.sec.name)}</span><br>` : ""}${md(t.detail)}</p></div></div>`;
  main.addEventListener("click", e => {
    const d = e.target.closest("[data-dot]");
    if (d) { const v = Store.cycle(d.dataset.dot); d.className = `dot s${v}`; d.setAttribute("aria-label", `${ST[v]}`); refreshProgress(); toast(ST[v]); return; }
    const o = e.target.closest("[data-open]");
    if (o) openTopic(o.dataset.open);
  });

  // ---------- Sheet ----------
  const sheet = $("#sheet"), scrim = $("#scrim");
  const openSheet = html => { sheet.innerHTML = `<div class="grab"></div>${html}`; sheet.hidden = scrim.hidden = false; sheet.scrollTop = 0; };
  const closeSheet = () => { sheet.hidden = scrim.hidden = true; sheet.innerHTML = ""; };
  scrim.onclick = closeSheet;

  function openTopic(id) {
    const t = Store.byId[id];
    const v = Store.st(id);
    openSheet(`<div class="stack">
      <div><div class="kicker">${t.dom.icon} ${esc(t.dom.name)} · ${esc(t.sec.name)}</div><h2 style="margin-top:6px">${esc(t.title)} <span class="lv l${t.level}">${LV[t.level]}</span></h2></div>
      <p class="muted" style="margin:0">${md(t.detail)}</p>
      ${answer(id)}
      <div class="seg" id="stseg">${ST.map((s, i) => `<button class="${i === v ? "on" : ""}" data-v="${i}">${i === 2 ? "<b>●</b> " : i === 1 ? "◐ " : "○ "}${s}</button>`).join("")}</div>
      <div class="card" style="background:var(--card2)"><div class="tiny mono" style="text-transform:uppercase;letter-spacing:.08em">Mastered means you can</div>
        <div class="small" style="margin-top:4px">explain it in 2 minutes · use it in code · debug it in production · name the trade-offs</div></div>
      <div><h3>Section drill</h3>${drill(t.sec)}</div>
      <div><h3 style="margin-bottom:6px">Your notes</h3><textarea class="note" id="note" placeholder="Key points, links, gotchas…">${esc(Store.note(id))}</textarea></div>
      <button class="btn block" id="quiz">${icon("spark")} Copy an AI quiz prompt</button>
      <p class="tiny" style="margin:0">Paste it into Claude or any assistant: it will quiz you on this topic one question at a time.</p>
    </div>`);
    $$("#stseg button", sheet).forEach(b => b.onclick = () => {
      Store.setSt(id, +b.dataset.v); $$("#stseg button", sheet).forEach(x => x.classList.toggle("on", x === b));
      $$(`[data-dot="${id}"]`).forEach(d => d.className = `dot s${b.dataset.v}`); refreshProgress();
    });
    $("#note", sheet).oninput = e => Store.setNote(id, e.target.value);
    $("#quiz", sheet).onclick = async () => {
      const p = `You are a senior backend engineer interviewing me. Quiz me on "${t.title}" (${t.sec.name}, ${t.dom.name}). Scope: ${t.detail.replace(/`/g, "")}.\nAsk 5 questions one at a time, from fundamentals to production scenarios and trade-offs, using Java/Spring Boot examples where relevant. Wait for my answer each time, then tell me what I got right, what I missed, and the ideal answer. End with my weak spots and what to study next.`;
      try { await navigator.clipboard.writeText(p); toast("Prompt copied"); }
      catch { openSheet(`<h3>Copy this prompt</h3><textarea class="note" style="min-height:220px">${esc(p)}</textarea>`); }
    };
  }

  // ---------- Views ----------
  function home() {
    const s = Store.statsOf(Store.topics);
    const rid = Store.active(), r = rid && Store.roadmap(rid);
    let today = "";
    if (r) {
      const i = Store.todayIndex(rid), rs = Store.roadStats(rid);
      if (i < 0) today = `<div class="card hot"><div class="kicker">${esc(r.name)}</div><h2 style="margin-top:4px">Starts ${Store.startDate(rid)}</h2></div>`;
      else {
        const e = r.items[i], done = Store.entryDone(rid, i);
        today = `<a class="card tap hot" href="#/road/${rid}/${i}" style="display:block;color:inherit;text-decoration:none">
          <div class="row between"><span class="kicker">${esc(r.name)} · ${r.unit} ${i + 1} of ${r.items.length}</span><span class="tiny mono">${rs.pct}%</span></div>
          <h2 style="margin:6px 0 4px">${esc(e.t)}</h2>
          <div class="tags">${e.s.map(id => `<span class="tag">${esc(Store.sectionById[id].name)}</span>`).join("") || '<span class="tag">Project / review</span>'}</div>
          <p class="small muted" style="margin:10px 0 0"><b style="color:var(--ink)">Build:</b> ${md(e.b)}</p>
          <div class="row" style="margin-top:12px"><span class="btn ${done ? "ok" : "pri"}" style="padding:9px 14px">${done ? "✓ Completed" : `Open ${r.unit.toLowerCase()} ${i + 1} →`}</span></div></a>`;
      }
    } else {
      today = `<a class="card tap hot" href="#/road" style="display:block;color:inherit;text-decoration:none"><div class="kicker">Start here</div>
        <h2 style="margin:6px 0">Pick your roadmap</h2><p class="small muted" style="margin:0">30-day sprint, 60-day deep dive or 6-month mastery, each covering all ${coreCount()} core topics. Or take the 12-week Forward Deployed Engineer path.</p></a>`;
    }
    const next = Store.topics.filter(t => Store.st(t.id) === 1).slice(0, 3);
    main.innerHTML = `<div class="stack">
      <div class="card hero"><div class="ring" style="--p:${s.mpct}"><b>${s.mpct}<small>%</small></b></div>
        <div><div class="kicker">Mastery</div><h2 style="margin-top:2px">Hardcore Backend + AI Engineer</h2>
          <div class="tiny" style="margin-top:2px">🔥 ${Store.streak()}-day streak</div>
          <div class="stats"><div class="stat m"><b>${s.m}</b><span>Mastered</span></div><div class="stat l"><b>${s.l}</b><span>Learning</span></div><div class="stat"><b>${s.todo}</b><span>To learn</span></div></div></div></div>
      ${today}
      ${next.length ? `<div class="card sec open" style="padding:0"><header style="cursor:default"><h3 class="grow">Currently learning</h3><a class="small" href="#/review">Review →</a></header><div class="body">${next.map(t => topicRow(t, true)).join("")}</div></div>` : ""}
      <div class="row between"><h2>Domains</h2><span class="tiny mono">${BF.domains.length} · ${Store.topics.length} topics</span></div>
      <div class="grid">${BF.domains.map(d => { const ds = Store.statsOf(listFor(`dom:${d.id}`));
        return `<a class="card tap dom" href="#/d/${d.id}" style="--c:${d.color};color:inherit;text-decoration:none">
          <div class="row"><div class="ic">${d.icon}</div><div class="grow"><h3>${esc(d.name)}</h3><div class="tiny mono">${ds.m}/${ds.n} mastered</div></div></div>${bar(ds)}</a>`; }).join("")}</div>
    </div>`;
  }

  let filter = { st: -1, lv: 0 }, query = "";
  function checklist() {
    main.innerHTML = `<div class="stack">
      <div><div class="kicker">The checklist</div><h1>Everything you must know</h1></div>
      <div class="search">${icon("search")}<input id="q" type="search" placeholder="Search ${Store.topics.length} topics… (e.g. Kafka, MVCC, RAG)" value="${esc(query)}" autocomplete="off"></div>
      <div id="results"></div>
    </div>`;
    const q = $("#q"), res = $("#results");
    const draw = () => {
      query = q.value.trim();
      if (query.length >= 2) {
        const words = query.toLowerCase().split(/\s+/);
        const hits = Store.topics.filter(t => { const h = `${t.title} ${t.detail} ${t.sec.name} ${t.dom.name} ${(BF.answers?.[t.id] || []).join(" ")}`.toLowerCase(); return words.every(w => h.includes(w)); });
        res.innerHTML = hits.length ? `<div class="tiny mono" style="margin-bottom:8px">${hits.length} matches</div><div class="card sec open" style="padding:0"><div class="body">${hits.slice(0, 80).map(t => topicRow(t, true)).join("")}</div></div>`
          : `<div class="empty">No topics match "${esc(query)}".</div>`;
        return;
      }
      res.innerHTML = `<div class="card" data-p="all"></div><div class="stack" style="margin-top:14px">${BF.domains.map(d =>
        `<a class="card tap" href="#/d/${d.id}" style="display:block;color:inherit;text-decoration:none;--c:${d.color}">
          <div class="row"><div class="dom" style="padding:0"><div class="ic">${d.icon}</div></div><div class="grow"><h3>${esc(d.name)}</h3><div class="tiny">${esc(d.blurb)}</div></div>${icon("chev")}</div>
          <div style="margin-top:10px" data-p="dom:${d.id}"></div></a>`).join("")}</div>`;
      refreshProgress();
    };
    q.oninput = draw; draw();
  }

  function domain(id) {
    const d = BF.domains.find(x => x.id === id);
    if (!d) return go("#/check");
    const open = new Set(JSON.parse(sessionStorage.getItem("bf.open") || "[]"));
    const pass = t => (filter.st < 0 || Store.st(t.id) === filter.st) && (!filter.lv || t.level === filter.lv);
    main.innerHTML = `<div class="stack">
      <a class="row small" href="#/check" style="text-decoration:none;color:var(--ink2)">${icon("back")} Checklist</a>
      <div class="row" style="--c:${d.color}"><div class="dom" style="padding:0"><div class="ic" style="width:48px;height:48px;font-size:26px">${d.icon}</div></div><div class="grow"><h1 style="font-size:24px">${esc(d.name)}</h1></div></div>
      <p class="muted" style="margin:0">${esc(d.blurb)}</p>
      <div class="card" data-p="dom:${d.id}"></div>
      <div class="chips">${[-1, 0, 1, 2].map(v => `<button class="chip ${filter.st === v ? "on" : ""}" data-st="${v}">${v < 0 ? "All" : ST[v]}</button>`).join("")}
        <span style="width:8px;flex:none"></span>${[0, 1, 2, 3].map(v => `<button class="chip ${filter.lv === v ? "on" : ""}" data-lv="${v}">${v ? LV[v] : "Any level"}</button>`).join("")}</div>
      ${d.sections.map(s => { const items = s.items.filter(pass); if (!items.length) return "";
        return `<div class="card sec ${open.has(s.id) || filter.st >= 0 || filter.lv ? "open" : ""}" data-sec="${s.id}">
          <header><div class="grow"><h3>${esc(s.name)}</h3><div style="margin-top:8px" data-p="sec:${s.id}"></div></div>${icon("chev", "i chev")}</header>
          <div class="body">${items.map(t => topicRow(t)).join("")}
            <div class="drill-h kicker">Prove it</div>${drill(s)}</div></div>`; }).join("") || '<div class="empty">Nothing matches this filter.</div>'}
    </div>`;
    refreshProgress();
    $$("[data-st]").forEach(b => b.onclick = () => { filter.st = +b.dataset.st; domain(id); });
    $$("[data-lv]").forEach(b => b.onclick = () => { filter.lv = +b.dataset.lv; domain(id); });
    $$(".sec > header").forEach(h => h.onclick = () => { const c = h.parentElement; c.classList.toggle("open");
      c.classList.contains("open") ? open.add(c.dataset.sec) : open.delete(c.dataset.sec); sessionStorage.setItem("bf.open", JSON.stringify([...open])); });
  }

  let shownRoad = null;
  function roads(rid) {
    rid = rid || shownRoad || Store.active() || "r30"; shownRoad = rid;
    const r = Store.roadmap(rid); if (!r) return go("#/road/r30");
    const started = Store.startDate(rid), ti = Store.todayIndex(rid), rs = Store.roadStats(rid);
    main.innerHTML = `<div class="stack">
      <div><div class="kicker">Roadmaps</div><h1>Forge plan</h1></div>
      <div class="seg">${BF.roadmaps.map(x => `<button class="${x.id === rid ? "on" : ""}" data-r="${x.id}">${x.id === Store.active() ? "<b>●</b> " : ""}${x.short}</button>`).join("")}</div>
      <div class="card"><div class="row between"><h2>${esc(r.name)}</h2><span class="tag mono">${esc(r.pace)}</span></div>
        <p class="small muted" style="margin:8px 0 12px">${esc(r.intro)}</p>
        ${started ? `<div class="bar"><i class="e" style="width:${rs.pct}%"></i></div><div class="row between tiny" style="margin-top:6px"><span>${rs.done}/${rs.n} ${r.unit.toLowerCase()}s complete</span><span class="mono">started ${started}</span></div>
          <div class="row" style="margin-top:12px;gap:8px">${Store.active() !== rid ? `<button class="btn pri" id="act">Make active</button>` : ""}<button class="btn" id="restart">Restart from today</button><button class="btn" id="stop">Stop</button></div>`
        : `<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri" id="go">Start today</button><label class="btn" style="cursor:pointer">Pick start date <input id="date" type="date" style="width:0;height:0;opacity:0;position:absolute"></label></div>`}
      </div>
      <div class="card" style="background:var(--card2)"><div class="kicker">Capstone · ${esc((r.capstone || BF.capstone).name)}</div><p class="small muted" style="margin:6px 0 0">${esc((r.capstone || BF.capstone).pitch)}</p></div>
      ${r.items.map((e, i) => { const done = Store.entryDone(rid, i), d = Store.dateOf(rid, i);
        return `<a class="card tap entry ${done ? "done" : ""} ${i === ti && !done ? "today" : ""}" href="#/road/${rid}/${i}" style="color:inherit;text-decoration:none">
          <div class="num"><div>${done ? "✓" : i + 1}<small>${r.unit === "Week" ? "WK" : "DAY"}</small></div></div>
          <div class="grow"><div class="row between"><h3>${esc(e.t)}</h3>${i === ti ? '<span class="kicker">Now</span>' : ""}</div>
            ${d ? `<div class="tiny mono">${d.toLocaleDateString(undefined, { day: "numeric", month: "short", weekday: "short" })}</div>` : ""}
            <div class="tags">${e.s.map(id => `<span class="tag">${esc(Store.sectionById[id].name)}</span>`).join("") || '<span class="tag">Project / review</span>'}</div></div></a>`; }).join("")}
    </div>`;
    $$("[data-r]").forEach(b => b.onclick = () => go(`#/road/${b.dataset.r}`));
    const startOn = date => { Store.start(rid, date); toast(`${r.name} started`); roads(rid); };
    $("#go") && ($("#go").onclick = () => startOn(Store.dkey()));
    $("#date") && ($("#date").onchange = e => e.target.value && startOn(e.target.value));
    $("#act") && ($("#act").onclick = () => { Store.setActive(rid); roads(rid); });
    $("#restart") && ($("#restart").onclick = () => { if (confirm("Restart this roadmap from today? Completed days are kept.")) { Store.start(rid, Store.dkey()); roads(rid); } });
    $("#stop") && ($("#stop").onclick = () => { if (confirm("Stop this roadmap and clear its progress? Topic progress is kept.")) { Store.stop(rid); roads(rid); } });
    if (ti >= 0) setTimeout(() => $(".entry.today")?.scrollIntoView({ block: "center" }), 60);
  }

  function entry(rid, i) {
    const r = Store.roadmap(rid), e = r?.items[i];
    if (!e) return go("#/road");
    const sections = e.s.map(id => Store.sectionById[id]);
    const draw = () => {
      const done = Store.entryDone(rid, i), b = Store.built(rid, i);
      main.innerHTML = `<div class="stack">
        <div class="row between"><a class="row small" href="#/road/${rid}" style="text-decoration:none;color:var(--ink2)">${icon("back")} ${esc(r.name)}</a>
          <div class="row" style="gap:4px">${i > 0 ? `<a class="ib" href="#/road/${rid}/${i - 1}" aria-label="Previous">${icon("back")}</a>` : ""}${i < r.items.length - 1 ? `<a class="ib" href="#/road/${rid}/${i + 1}" aria-label="Next">${icon("chev")}</a>` : ""}</div></div>
        <div><div class="kicker">${r.unit} ${i + 1} of ${r.items.length}</div><h1 style="margin-top:4px">${esc(e.t)}</h1></div>
        ${sections.length ? `<div class="card" data-p="entry:${rid}:${i}"></div>` : ""}
        ${e.goal ? `<div class="card"><div class="kicker">Goal</div><p style="margin:4px 0 0">${md(e.goal)}</p>${e.done ? `<div class="kicker" style="margin-top:10px">Done when</div><p style="margin:4px 0 0">${md(e.done)}</p>` : ""}</div>` : ""}
        <div class="card"><div class="check" id="built"><div class="box ${b ? "on" : ""}"></div><div><div class="kicker" style="color:var(--ink3)">Build / practice</div><div style="margin-top:2px">${md(e.b)}</div></div></div></div>
        ${e.ai ? `<div class="ai-box"><b>AI angle:</b> ${md(e.ai)}</div>` : ""}
        ${sections.map(s => `<div class="card sec open"><header><div class="grow"><div class="tiny mono">${Store.domainOfSection[s.id].icon} ${esc(Store.domainOfSection[s.id].name)}</div><h3>${esc(s.name)}</h3></div>${icon("chev", "i chev")}</header>
          <div class="body">${s.items.map(t => topicRow(t)).join("")}<div class="drill-h kicker">Prove it</div>${drill(s)}</div></div>`).join("")}
        ${!sections.length ? `<div class="card"><p class="muted" style="margin:0">Project / review ${r.unit.toLowerCase()}: no new topics. Integrate what you learned, then use Review to re-test anything still marked Learning.</p></div>` : ""}
        <button class="btn block ${done ? "ok" : "pri"}" id="done">${done ? `✓ ${r.unit} completed` : `Mark ${r.unit.toLowerCase()} ${i + 1} complete`}</button>
        ${sections.length ? `<button class="btn block" id="allm">Mark all ${Store.sectionTopics(e.s).length} topics as Learning</button>` : ""}
      </div>`;
      refreshProgress();
      $("#built").onclick = () => { Store.toggleBuilt(rid, i); draw(); };
      $("#done").onclick = () => { const v = Store.toggleEntry(rid, i); toast(v ? "Nice. Forged." : "Marked not done"); draw(); };
      $("#allm") && ($("#allm").onclick = () => { for (const t of Store.sectionTopics(e.s)) if (Store.st(t.id) === 0) Store.setSt(t.id, 1); draw(); });
      $$(".sec > header").forEach(h => h.onclick = () => h.parentElement.classList.toggle("open"));
    };
    if (!Store.startDate(rid)) toast("Tip: start this roadmap to track dates");
    draw();
  }

  let rq = null, rIdx = 0, revealed = false, includeNew = false, reviewedCount = 0;
  function review() {
    if (!rq) { rq = Store.reviewQueue(includeNew); if (includeNew) rq = rq.sort(() => Math.random() - .5); rIdx = 0; reviewedCount = 0; }
    const t = rq[rIdx];
    const head = `<div class="row between"><div><div class="kicker">Active recall</div><h1>Review</h1></div><span class="tiny mono">${reviewedCount} done</span></div>
      <div class="seg"><button class="${!includeNew ? "on" : ""}" data-n="0">My topics</button><button class="${includeNew ? "on" : ""}" data-n="1">Random from all</button></div>`;
    if (!t) {
      main.innerHTML = `<div class="stack">${head}<div class="card empty"><h2>${reviewedCount ? "Session complete 🔥" : "Nothing to review yet"}</h2>
        <p>${reviewedCount ? `You reviewed ${reviewedCount} topics.` : "Mark topics as Learning or Mastered in the checklist, or switch to 'Random from all'."}</p>
        <button class="btn pri" id="again">Start again</button></div></div>`;
      $("#again").onclick = () => { rq = null; review(); };
    } else {
      const lr = Store.lastReview(t.id), v = Store.st(t.id);
      main.innerHTML = `<div class="stack">${head}
        <div class="tiny mono">Card ${rIdx + 1} of ${rq.length} · ${ST[v]}${lr ? ` · last seen ${new Date(lr).toLocaleDateString()}` : ""}</div>
        <div class="card flash"><div class="kicker">${t.dom.icon} ${esc(t.dom.name)} · ${esc(t.sec.name)}</div><h2>${esc(t.title)}</h2>
          ${revealed ? `<div class="ans"><p class="small muted" style="margin:0 0 10px">${md(t.detail)}</p>${answer(t.id)}${Store.note(t.id) ? `<p class="small muted" style="margin:0;white-space:pre-wrap">📝 ${esc(Store.note(t.id))}</p>` : ""}</div>`
            : `<p class="muted small" style="margin:0">Explain it out loud: what problem, how it works, a real example, trade-offs. Then reveal.</p>`}</div>
        ${revealed ? `<div class="btns"><button class="btn" id="shaky">😬 Shaky</button><button class="btn ok" id="got">💪 Got it</button></div>
          <button class="btn block" id="open">Open topic & notes</button>` : `<button class="btn pri block" id="reveal">Reveal</button>`}
        <button class="btn block" id="skip" style="background:none">Skip</button></div>`;
      const nextCard = () => { rIdx++; revealed = false; review(); window.scrollTo(0, 0); };
      $("#reveal") && ($("#reveal").onclick = () => { revealed = true; review(); });
      $("#got") && ($("#got").onclick = () => { if (Store.reviewed(t.id, true)) toast("Promoted to Mastered"); reviewedCount++; nextCard(); });
      $("#shaky") && ($("#shaky").onclick = () => { Store.reviewed(t.id, false); reviewedCount++; nextCard(); });
      $("#open") && ($("#open").onclick = () => openTopic(t.id));
      $("#skip").onclick = nextCard;
    }
    $$("[data-n]").forEach(b => b.onclick = () => { includeNew = b.dataset.n === "1"; rq = null; revealed = false; review(); });
  }

  function guide(id) {
    const g = id && BF.guide.find(x => x.id === id);
    if (g) {
      main.innerHTML = `<div class="stack"><a class="row small" href="#/guide" style="text-decoration:none;color:var(--ink2)">${icon("back")} Guide</a>
        <div><div class="kicker">${g.icon} Playbook</div><h1 style="margin-top:4px">${esc(g.title)}</h1></div><div class="card prose">${g.html}</div></div>`;
      return;
    }
    main.innerHTML = `<div class="stack"><div><div class="kicker">The playbook</div><h1>How to become one</h1></div>
      ${BF.guide.map(x => `<a class="card tap row" href="#/guide/${x.id}" style="color:inherit;text-decoration:none"><span style="font-size:24px">${x.icon}</span><h3 class="grow">${esc(x.title)}</h3>${icon("chev")}</a>`).join("")}
      <div class="card" style="background:var(--card2)"><div class="kicker">Syllabus</div><p class="small muted" style="margin:6px 0 0">${BF.domains.length} domains · ${Object.keys(Store.sectionById).length} sections · ${Store.topics.length} topics · ${BF.roadmaps.length} roadmaps. Everything works offline; your progress stays on this device (back it up from ⚙️).</p></div></div>`;
  }

  // ---------- Settings ----------
  $("#settings").onclick = () => {
    openSheet(`<div class="stack"><h2>Settings</h2>
      <div class="seg"><button class="${Store.theme() === "dark" ? "on" : ""}" data-t="dark">Dark</button><button class="${Store.theme() === "light" ? "on" : ""}" data-t="light">Light</button></div>
      <div class="card" style="background:var(--card2)"><h3>Backup</h3><p class="small muted" style="margin:4px 0 12px">Progress lives on this device. Export to move it between phone and web or keep it safe.</p>
        <div class="btns"><button class="btn" id="exp">Export backup</button><label class="btn" style="cursor:pointer">Import<input id="imp" type="file" accept="application/json,.json" hidden></label></div></div>
      <button class="btn block" id="reset" style="color:#ef5a5a">Reset all progress</button>
      <p class="tiny" style="margin:0;text-align:center">Backend Forge · built for nk</p></div>`);
    $$("[data-t]", sheet).forEach(b => b.onclick = () => { Store.setTheme(b.dataset.t); applyTheme(); $$("[data-t]", sheet).forEach(x => x.classList.toggle("on", x === b)); });
    $("#exp", sheet).onclick = exportBackup;
    $("#imp", sheet).onchange = async e => { const f = e.target.files[0]; if (!f) return;
      try { Store.importAll(await f.text()); toast("Backup restored"); closeSheet(); route(); } catch (err) { toast(err.message || "Import failed"); } };
    $("#reset", sheet).onclick = () => { if (confirm("Delete all progress, notes and roadmap dates?")) { Store.resetAll(); closeSheet(); applyTheme(); route(); toast("Reset done"); } };
  };
  async function exportBackup() {
    const text = Store.exportAll(), name = `backend-forge-backup-${Store.dkey()}.json`;
    const cap = window.Capacitor;
    if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem && cap.Plugins?.Share) {
      try { const r = await cap.Plugins.Filesystem.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" }); await cap.Plugins.Share.share({ title: "Backend Forge backup", url: r.uri }); return; }
      catch (e) { if (/cancel/i.test(e?.message || "")) return; }
    }
    const file = new File([text], name, { type: "application/json" });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: "Backend Forge backup" }); return; } catch (e) { if (e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // ---------- Router ----------
  const NAV = [["#/", "home", "Home"], ["#/check", "check", "Checklist"], ["#/road", "road", "Roadmap"], ["#/review", "review", "Review"], ["#/guide", "guide", "Guide"]];
  $("#nav").innerHTML = NAV.map(([h, ic, l]) => `<a href="${h}" data-nav="${h}">${icon(ic)}<span>${l}</span></a>`).join("");
  const go = h => { location.hash = h; };
  function route() {
    closeSheet();
    const parts = (location.hash.slice(2) || "").split("/");
    const top = { "": "#/", check: "#/check", d: "#/check", road: "#/road", review: "#/review", guide: "#/guide" }[parts[0]] || "#/";
    $$("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === top));
    if (parts[0] !== "review") { rq = null; revealed = false; }
    switch (parts[0]) {
      case "check": checklist(); break;
      case "d": domain(parts[1]); break;
      case "road": parts[2] !== undefined ? entry(parts[1], +parts[2]) : roads(parts[1]); break;
      case "review": review(); break;
      case "guide": guide(parts[1]); break;
      default: home();
    }
    if (!(parts[0] === "road" && parts[2] === undefined)) window.scrollTo(0, 0);
  }
  addEventListener("hashchange", route);
  applyTheme(); route();

  window.Capacitor?.Plugins?.App?.addListener("backButton", () => {
    if (!sheet.hidden) return closeSheet();
    if (location.hash && location.hash !== "#/") history.back(); else window.Capacitor.Plugins.App.exitApp();
  });
  if ("serviceWorker" in navigator && !window.Capacitor?.isNativePlatform?.() && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
