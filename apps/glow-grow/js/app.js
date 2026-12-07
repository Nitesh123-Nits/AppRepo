// Glow & Grow — views and routing. Hash routes: #/ #/routine #/calendar #/progress #/library #/guide/<id> #/products #/evidence
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const main = $("#main");
  const AREAS = { hair: { n: "Hair", c: "green" }, beard: { n: "Beard", c: "blue" }, skin: { n: "Skin", c: "beige" }, life: { n: "Lifestyle", c: "life" } };
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const fmt = (d, o) => d.toLocaleDateString("en-IN", o);

  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"/>',
    cal: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    hair: '<path d="M6 20c0-7 1-12 6-14 5 2 6 7 6 14"/><path d="M9 20c0-5 .7-9 3-11 2.3 2 3 6 3 11"/>',
    beard: '<path d="M5 6v4a7 7 0 0 0 14 0V6"/><path d="M9 14c1 1 2 1.5 3 1.5s2-.5 3-1.5"/><path d="M12 17v4"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19 13 11"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    bowl: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7c0-2 1-3 2-3M12 7c0-2 1-3 2-3"/>',
    bag: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
    book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v16H5.5A1.5 1.5 0 0 0 4 20.5z"/><path d="M4 20.5A1.5 1.5 0 0 0 5.5 22H20"/>',
    file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 14l3 3 3-3M12 10v7"/>',
    fire: '<path d="M12 22c4 0 7-3 7-7 0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8 0 4 3 7 7 7z"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  };
  const icon = (n, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24">${P[n] || ""}</svg>`;

  // ---------- helpers ----------
  const ring = (pct, size = 120, sw = 11, color = "var(--green)", label = "") => {
    const r = (size - sw) / 2, c = 2 * Math.PI * r;
    return `<div class="ring ${size < 80 ? "sm" : ""}" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><circle class="trk" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}" fill="none"/><circle class="val" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}" fill="none" stroke="${color}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}"/></svg><div class="lbl"><div><b>${pct}%</b>${label ? `<div class="tiny">${label}</div>` : ""}</div></div></div>`;
  };
  const refIndex = Object.fromEntries(GG.refs.map((r, i) => [r.id, i + 1]));
  const cite = html => html.replace(/\[\[([\w-]+)\]\]/g, (_, id) => {
    const r = GG.refs.find(x => x.id === id); if (!r) return "";
    return `<sup><a href="${r.u}" target="_blank" rel="noopener" title="${esc(r.t)}">[${refIndex[id]}]</a></sup>`;
  });
  const toast = msg => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2200); };
  const sheet = (html, bind) => {
    const sc = $("#scrim"), sh = $("#sheet");
    sh.innerHTML = `<div class="grab"></div>${html}`; sc.hidden = false; sh.hidden = false;
    requestAnimationFrame(() => { sc.classList.add("show"); sh.classList.add("show"); });
    const close = () => { sc.classList.remove("show"); sh.classList.remove("show"); setTimeout(() => { sc.hidden = true; sh.hidden = true; sh.innerHTML = ""; }, 260); };
    sc.onclick = close; sheet.close = close;
    bind?.(sh, close);
  };
  const phase = (d = today()) => { const w = Store.weekNo(d); return { w, p: GG.phases.find(p => w >= p.from && w <= p.to) }; };
  const areaColor = a => `var(--${AREAS[a].c})`;

  // ---------- Theme ----------
  const applyTheme = () => {
    const t = Store.settings().theme;
    const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    $('meta[name="theme-color"]').content = dark ? "#111412" : "#f5f3ee";
    $("#theme").innerHTML = icon(dark ? "sun" : "moon");
  };
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);
  $("#theme").onclick = () => { const dark = document.documentElement.dataset.theme === "dark"; Store.setSetting("theme", dark ? "light" : "dark"); applyTheme(); };

  // ---------- Dashboard ----------
  function dashboard() {
    const d = today(), st = Store.stats(d), { w, p } = phase(d);
    const hr = new Date().getHours();
    const greet = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
    const nowSlot = hr < 11 ? "morning" : hr < 17 ? "day" : hr < 21 ? "evening" : "night";
    const order = ["morning", "day", "evening", "night"];
    const due = Store.tasksFor(d);
    let next = due.filter(t => !Store.isDone(t.id, d) && order.indexOf(t.slot) >= order.indexOf(nowSlot)).slice(0, 4);
    if (!next.length) next = due.filter(t => !Store.isDone(t.id, d)).slice(0, 4);
    const areas = ["hair", "beard", "skin"].map(a => ({ a, ...Store.stats(d, a) }));
    const sk = Store.streak(), bst = Math.max(Store.best(), sk);
    // upcoming weekly treatments (next 7 days)
    const up = [];
    for (let i = 1; i <= 7 && up.length < 5; i++) {
      const x = addDays(d, i);
      Store.tasksFor(x).filter(t => t.days).forEach(t => up.length < 5 && up.push({ x, t }));
    }
    main.innerHTML = `<section class="view">
      <div class="card"><div class="hero">${ring(st.pct, 116, 11, "var(--green)", "today")}<div style="flex:1;min-width:0">
        <div class="date">${fmt(d, { weekday: "long", day: "numeric", month: "long" })}</div>
        <h1 style="margin:4px 0 8px">${greet}</h1>
        <div class="row" style="flex-wrap:wrap;gap:6px"><span class="chip">${st.done}/${st.total} done</span><span class="chip ghost">Week ${w}</span></div></div></div>
        <div class="grid3" style="margin-top:16px">${areas.map(x => `<a class="area-ring" href="#/routine" style="text-decoration:none;color:inherit">${ring(x.pct, 62, 7, areaColor(x.a))}<div class="n">${AREAS[x.a].n}</div><div class="s">${x.done}/${x.total}</div></a>`).join("")}</div></div>
      ${p ? `<div class="banner">${icon("leaf")}<div><b>${esc(p.name)}</b><div class="small">${esc(p.text)}</div></div></div>` : ""}
      <div id="monthly"></div>
      <div class="card"><div class="card-h"><h2>Up next</h2><a class="link" href="#/routine">Full routine</a></div>
        ${next.length ? next.map(taskRow(d)).join("") : `<div class="empty">Everything's done for today. 🌿</div>`}</div>
      <div class="grid2"><div class="stat">${icon("fire")}<b>${sk} day${sk === 1 ? "" : "s"}</b><span>Current streak · best ${bst}</span></div>
        <div class="stat">${icon("clock")}<b>${weekAvg()}%</b><span>7-day average</span></div></div>
      <div class="card"><div class="card-h"><h2>This week</h2><span class="tiny">streak day = ≥ ${Store.STREAK_MIN}%</span></div>${bars()}</div>
      <div class="card"><div class="card-h"><h2>Upcoming treatments</h2><a class="link" href="#/calendar">Calendar</a></div>
        ${up.length ? up.map(({ x, t }) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="chip ghost" style="min-width:58px;justify-content:center">${DOW[x.getDay()]} ${x.getDate()}</span><span class="dot a-${t.area}"></span><span class="small" style="flex:1">${esc(t.title)}</span></div>`).join("") : `<div class="empty">Nothing special this week.</div>`}</div>
      <a class="card" href="playbook.pdf" target="_blank" rel="noopener" style="display:flex;gap:14px;align-items:center;text-decoration:none;color:inherit"><div class="tile ti t-beige" style="min-height:0;padding:0;width:46px;height:46px;box-shadow:none;border:0">${icon("file")}</div><div style="flex:1"><b>The Playbook (PDF)</b><div class="tiny">Your full long-term reference guide</div></div><svg class="ico" viewBox="0 0 24 24" style="transform:rotate(180deg)">${P.back}</svg></a>
    </section>`;
    bindTasks(d, dashboard);
    monthlyBanner();
  }
  const weekAvg = () => { let s = 0, n = 0; for (let i = 0; i < 7; i++) { const x = addDays(today(), -i); if (x < Store.parse(Store.settings().start)) break; s += Store.stats(x).pct; n++; } return n ? Math.round(s / n) : 0; };
  const bars = (end = today()) => {
    const start = Store.parse(Store.settings().start);
    return `<div class="bars">${[6, 5, 4, 3, 2, 1, 0].map(i => { const x = addDays(end, -i), pre = x < start, v = pre ? 0 : Store.stats(x).pct;
      return `<div class="bar ${pre || !v ? "none" : v < Store.STREAK_MIN ? "low" : ""} ${i === 0 ? "today" : ""}" title="${v}%"><i style="height:${Math.max(4, v)}%"></i><span>${DOW[x.getDay()][0]}</span></div>`; }).join("")}</div>`;
  };
  async function monthlyBanner() {
    const es = await Store.entries(), k = Store.dkey(today()).slice(0, 7);
    const el = $("#monthly"); if (!el) return;
    if (!es.some(e => e.date.startsWith(k))) el.innerHTML = `<a class="banner" href="#/progress/new" style="text-decoration:none;color:inherit;background:linear-gradient(135deg,var(--beige-s),var(--green-s))">${icon("camera")}<div><b>${es.length ? "Monthly check-in due" : "Take your baseline"}</b><div class="small">${es.length ? "Photos + six quick scores for " + fmt(today(), { month: "long" }) : "Photos and scores now make month-6 comparison possible"}</div></div></a>`;
  }

  // ---------- Tasks ----------
  const taskRow = d => t => `<div class="task ${Store.isDone(t.id, d) ? "done" : ""}" data-id="${t.id}">
    <button class="chk" aria-label="Mark done">${icon("check", "")}</button>
    <div class="body"><div class="t-title">${esc(t.title)}</div><div class="meta"><span class="dot a-${t.area}"></span>${AREAS[t.area].n}${t.mins ? ` · ${t.mins} min` : ""}${t.optional ? ` · optional` : ""}${t.flag ? ` · <span style="color:var(--red)">Rx-guided</span>` : ""}</div><div class="how">${esc(t.how)}</div></div>
    <button class="more" aria-label="Details">${icon("down", "")}</button></div>`;
  const bindTasks = (d, rerender) => {
    $$(".task", main).forEach(el => {
      $(".chk", el).onclick = () => { const on = Store.toggle(el.dataset.id, d); el.classList.toggle("done", on); if (navigator.vibrate) navigator.vibrate(on ? 12 : 0); setTimeout(rerender, 260); };
      $(".more", el).onclick = () => el.classList.toggle("open");
      $(".body", el).onclick = () => el.classList.toggle("open");
    });
  };

  // ---------- Routine ----------
  let rFilter = "all", rOffset = 0;
  function routine() {
    const d = addDays(today(), rOffset), st = Store.stats(d), due = Store.tasksFor(d);
    const list = due.filter(t => rFilter === "all" || (rFilter === "done") === Store.isDone(t.id, d));
    main.innerHTML = `<section class="view">
      <div class="row" style="margin:8px 0 4px"><button class="ib" id="prev" aria-label="Previous day">${icon("back")}</button>
        <div style="flex:1;text-align:center"><h2>${rOffset === 0 ? "Today" : rOffset === -1 ? "Yesterday" : fmt(d, { weekday: "long" })}</h2><div class="tiny">${fmt(d, { day: "numeric", month: "long" })} · week ${Store.weekNo(d)}</div></div>
        <button class="ib" id="nextd" aria-label="Next day" ${rOffset >= 0 ? "disabled style='opacity:.3'" : ""}>${icon("back")}</button></div>
      <div class="card" style="padding:14px 16px"><div class="row"><div style="flex:1"><b style="font-family:var(--serif);font-size:24px">${st.pct}%</b> <span class="muted small">${st.done} of ${st.total} required tasks</span></div><span class="chip ghost">~${due.reduce((a, t) => a + (t.mins || 0), 0)} min</span></div>
        <div style="height:8px;border-radius:5px;background:var(--bg2);margin-top:10px;overflow:hidden"><div style="height:100%;width:${st.pct}%;background:var(--green);border-radius:5px;transition:width .5s"></div></div></div>
      <div class="seg" id="rf">${["all", "pending", "done"].map(f => `<button data-f="${f}" class="${rFilter === f ? "on" : ""}">${f[0].toUpperCase() + f.slice(1)}</button>`).join("")}</div>
      ${GG.slots.map(sl => { const ts = list.filter(t => t.slot === sl.id); if (!ts.length) return "";
        const done = due.filter(t => t.slot === sl.id && !t.optional && Store.isDone(t.id, d)).length, tot = due.filter(t => t.slot === sl.id && !t.optional).length;
        return `<div class="slot-h"><h2>${sl.name}</h2><span class="tiny">${sl.when} · ${sl.time}</span><span class="chip ${done === tot && tot ? "" : "ghost"}">${done}/${tot}</span></div>${ts.map(taskRow(d)).join("")}`; }).join("") || `<div class="empty">${rFilter === "done" ? "Nothing ticked yet." : "All done. Nice work."}</div>`}
      <div class="card"><div class="card-h"><h2>Weekly completion</h2></div>${bars(rOffset ? d : today())}
        <div class="tiny" style="margin-top:8px">Checklists reset automatically at midnight; past days stay in your history. Tap ‹ to fix a day you forgot to tick.</div></div>
    </section>`;
    $("#nextd").style.transform = "rotate(180deg)";
    $("#prev").onclick = () => { if (rOffset > -30) { rOffset--; routine(); } };
    $("#nextd").onclick = () => { if (rOffset < 0) { rOffset++; routine(); } };
    $$("#rf button").forEach(b => b.onclick = () => { rFilter = b.dataset.f; routine(); });
    bindTasks(d, routine);
  }

  // ---------- Calendar ----------
  function calendar() {
    const t0 = today(), mon = addDays(t0, -((t0.getDay() + 6) % 7));
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(mon, i));
    const { w } = phase();
    main.innerHTML = `<section class="view"><h1 style="margin:10px 4px 4px">This week</h1><p class="muted small" style="margin:0 4px 12px">Week ${w} of your routine. Daily basics (cleanse, moisturise, sunscreen, beard care) happen every day and aren't repeated here.</p>
      <div class="week">${days.map(x => { const ts = Store.tasksFor(x).filter(t => t.days || t.fromWeek || t.untilWeek || t.flag);
        const firstSun = x.getDay() === 0 && x.getDate() <= 7;
        return `<div class="day ${+x === +t0 ? "today" : ""}"><div class="dn"><span>${DOW[x.getDay()]}</span><b>${x.getDate()}</b></div><ul>${ts.map(t => `<li><span class="dot a-${t.area}"></span>${esc(t.title)}${Store.isDone(t.id, x) ? " ✓" : ""}</li>`).join("")}${firstSun ? `<li><span class="dot a-life"></span>Monthly photos & scores</li>` : ""}${!ts.length && !firstSun ? `<li class="tiny">Daily basics only</li>` : ""}</ul></div>`; }).join("")}</div>
      <div class="card"><h2 style="margin-bottom:10px">Standard weekly plan</h2><div class="prose"><table><tr><th>Day</th><th>Treatments</th></tr>${GG.week.map(r => `<tr><td><b>${r.name}</b></td><td>${r.items.map(esc).join(" · ")}</td></tr>`).join("")}</table></div></div>
      <div class="card"><h2 style="margin-bottom:6px">Phases</h2>${GG.phases.map(p => `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="row"><b style="flex:1">${esc(p.name)}</b>${w >= p.from && w <= p.to ? `<span class="chip">Now</span>` : ""}</div><div class="small muted">${esc(p.text)}</div></div>`).join("")}</div>
      <div class="card"><h2 style="margin-bottom:6px">Monthly checks</h2><div class="prose small"><ul><li>First Sunday: photos (hairline, top, crown, both cheeks, face) in the same light</li><li>Six 1–10 scores in Progress</li><li>Review shedding trend from the weekly comb counts</li><li>Month 6 and 12: review with your dermatologist</li></ul></div></div></section>`;
  }

  // ---------- Progress ----------
  const COLORS = { hairDensity: "#4f8a68", hairShedding: "#8bbf9f", beardCheek: "#4a7aa6", beardThick: "#8fb3d6", skinGlow: "#b8915f", skinTexture: "#dcc29d" };
  async function progress(sub) {
    if (sub === "new" || (sub && sub.startsWith("edit:"))) return entryForm(sub.startsWith("edit:") ? sub.slice(5) : null);
    const es = await Store.entries();
    const photos = await Store.allPhotos();
    const urls = {}; photos.forEach(p => urls[p.id] = URL.createObjectURL(p.blob));
    main.innerHTML = `<section class="view">
      <div class="row" style="margin:10px 4px"><h1 style="flex:1">Progress</h1><a class="btn" href="#/progress/new">${icon("plus")} Entry</a></div>
      ${es.length >= 1 ? `<div class="card"><div class="card-h"><h2>Trends</h2><span class="tiny">1–10</span></div>${chart(es)}<div class="legend">${GG.progressMetrics.map(m => `<span><i class="dot" style="background:${COLORS[m.id]}"></i>${m.name}</span>`).join("")}</div></div>` : ""}
      ${es.length && photos.length ? `<div class="card"><div class="card-h"><h2>Before / after</h2></div><div class="chips" id="cmpSlots">${GG.photoSlots.map((s, i) => `<button data-s="${s.id}" class="${i === 0 ? "on" : ""}">${s.name}</button>`).join("")}</div><div id="cmp"></div></div>` : ""}
      ${es.length ? `<h2 style="margin:18px 4px 4px">Timeline</h2>` + [...es].reverse().map(e => `<div class="card entry"><div class="card-h"><div style="flex:1"><h3>${fmt(Store.parse(e.date), { day: "numeric", month: "long", year: "numeric" })}</h3><div class="tiny">Week ${Store.weekNo(Store.parse(e.date))}${e.shed != null && e.shed !== "" ? ` · ${e.shed} hairs on 60-s comb test` : ""}</div></div><a class="link" href="#/progress/edit:${e.id}">Edit</a></div>
        <div class="ratings">${GG.progressMetrics.map(m => `<div class="mini"><span style="width:92px">${m.name.replace("Beard ", "").replace("Skin ", "")}</span><div class="trk"><i style="width:${(e.r?.[m.id] || 0) * 10}%;background:${COLORS[m.id]}"></i></div><b>${e.r?.[m.id] ?? "–"}</b></div>`).join("")}</div>
        ${e.notes ? `<p class="small muted" style="margin:10px 0 0">${esc(e.notes)}</p>` : ""}
        <div class="thumbs">${GG.photoSlots.filter(s => urls[`${e.id}:${s.id}`]).map(s => `<img src="${urls[`${e.id}:${s.id}`]}" alt="${s.name}" title="${s.name}">`).join("")}</div></div>`).join("")
        : `<div class="card" style="text-align:center;padding:30px 20px">${icon("camera")}<h2 style="margin:10px 0 6px">Start with a baseline</h2><p class="muted small">Take photos of your hairline, top, crown, both cheeks and face, and give six honest 1–10 scores. Repeat on the first Sunday of each month. Photos never leave this phone.</p><a class="btn" href="#/progress/new">${icon("plus")} First entry</a></div>`}
      <div class="card flat"><div class="tiny">Tips: same room, same light (daylight from a window), dry unstyled hair, same distance. Beard photos after the same number of days since trimming. Judge change at 3, 6 and 12 months — not week to week.</div></div></section>`;
    const cmp = slot => {
      const withP = es.filter(e => urls[`${e.id}:${slot}`]);
      $("#cmp").innerHTML = withP.length ? `<div class="compare"><figure><img src="${urls[`${withP[0].id}:${slot}`]}"><figcaption>${fmt(Store.parse(withP[0].date), { day: "numeric", month: "short", year: "numeric" })}</figcaption></figure><figure><img src="${urls[`${withP.at(-1).id}:${slot}`]}"><figcaption>${withP.length > 1 ? fmt(Store.parse(withP.at(-1).date), { day: "numeric", month: "short", year: "numeric" }) : "Add another month to compare"}</figcaption></figure></div>` : `<div class="empty small">No photos for this view yet.</div>`;
    };
    if ($("#cmp")) { cmp(GG.photoSlots[0].id); $$("#cmpSlots button").forEach(b => b.onclick = () => { $$("#cmpSlots button").forEach(x => x.classList.remove("on")); b.classList.add("on"); cmp(b.dataset.s); }); }
  }
  function chart(es) {
    const W = 340, H = 180, px = 26, py = 14;
    const n = es.length, x = i => n === 1 ? W / 2 : px + i * (W - px - 10) / (n - 1), y = v => H - py - (v - 1) * (H - 2 * py) / 9;
    const grid = [1, 4, 7, 10].map(v => `<line x1="${px}" x2="${W - 6}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="4" y="${y(v) + 4}" font-size="10" fill="var(--ink3)">${v}</text>`).join("");
    const lines = GG.progressMetrics.map(m => { const pts = es.map((e, i) => e.r?.[m.id] ? [x(i), y(e.r[m.id])] : null).filter(Boolean);
      return `<polyline fill="none" stroke="${COLORS[m.id]}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${pts.map(p => p.join(",")).join(" ")}"/>${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.2" fill="${COLORS[m.id]}"/>`).join("")}`; }).join("");
    const labels = es.map((e, i) => (n <= 6 || i % Math.ceil(n / 6) === 0) ? `<text x="${x(i)}" y="${H}" font-size="10" fill="var(--ink3)" text-anchor="middle">${fmt(Store.parse(e.date), { month: "short" })}</text>` : "").join("");
    return `<svg class="chart" viewBox="0 0 ${W} ${H + 4}" preserveAspectRatio="none">${grid}${lines}${labels}</svg>`;
  }
  async function entryForm(id) {
    const es = await Store.entries();
    const e = es.find(x => x.id === id) || { id: "e" + Date.now(), date: Store.dkey(today()), r: {}, notes: "", shed: "" };
    const last = es.filter(x => x.id !== e.id).at(-1);
    const existing = id ? await Store.photosFor(id) : [];
    const pending = {}; // slot -> Blob | null (null = delete)
    const purl = {}; existing.forEach(p => purl[p.slot] = URL.createObjectURL(p.blob));
    main.innerHTML = `<section class="view"><div class="row" style="margin:8px 0"><a class="ib" href="#/progress">${icon("back")}</a><h1 style="flex:1">${id ? "Edit entry" : "New entry"}</h1></div>
      <div class="card"><div class="field"><label>Date</label><input class="inp" type="date" id="f-date" value="${e.date}" max="${Store.dkey(today())}"></div>
      ${GG.progressMetrics.map(m => { const v = e.r[m.id] ?? last?.r?.[m.id] ?? 5; return `<div class="field"><label for="f-${m.id}">${m.name}<output id="o-${m.id}">${v}</output></label><input type="range" min="1" max="10" step="1" id="f-${m.id}" value="${v}"><div class="tiny">${m.hint}</div></div>`; }).join("")}
      <div class="field"><label>Shedding count (optional)</label><input class="inp" type="number" min="0" inputmode="numeric" id="f-shed" placeholder="Hairs on comb after 60 s" value="${esc(e.shed)}"></div>
      <div class="field"><label>Notes</label><textarea class="inp" id="f-notes" placeholder="New products, stress, illness, diet, irritation…">${esc(e.notes)}</textarea></div></div>
      <div class="card"><div class="card-h"><h2>Photos</h2><span class="tiny">stored only on this device</span></div><div class="photos">${GG.photoSlots.map(s => `<div class="ph" data-s="${s.id}">${purl[s.id] ? `<img src="${purl[s.id]}"><button class="x" aria-label="Remove">×</button>` : `${icon("camera")}<span>${s.name}</span>`}<input type="file" accept="image/*" aria-label="${s.name}"></div>`).join("")}</div></div>
      <button class="btn block" id="f-save">Save entry</button>${id ? `<button class="btn danger block" id="f-del" style="margin-top:10px">${icon("trash")} Delete entry</button>` : ""}</section>`;
    GG.progressMetrics.forEach(m => $(`#f-${m.id}`).oninput = ev => $(`#o-${m.id}`).textContent = ev.target.value);
    const bindPh = el => {
      const s = el.dataset.s;
      $("input", el).onchange = async ev => { const f = ev.target.files[0]; if (!f) return; try { const b = await Store.shrink(f); pending[s] = b; el.innerHTML = `<img src="${URL.createObjectURL(b)}"><button class="x" aria-label="Remove">×</button><input type="file" accept="image/*">`; bindPh(el); } catch (err) { toast(err.message); } };
      const x = $(".x", el); if (x) x.onclick = ev => { ev.stopPropagation(); ev.preventDefault(); pending[s] = null; el.innerHTML = `${icon("camera")}<span>${GG.photoSlots.find(p => p.id === s).name}</span><input type="file" accept="image/*">`; bindPh(el); };
    };
    $$(".ph").forEach(bindPh);
    $("#f-save").onclick = async () => {
      e.date = $("#f-date").value || Store.dkey(today());
      GG.progressMetrics.forEach(m => e.r[m.id] = +$(`#f-${m.id}`).value);
      e.shed = $("#f-shed").value; e.notes = $("#f-notes").value.trim();
      try {
        await Store.saveEntry(e);
        for (const [s, b] of Object.entries(pending)) b ? await Store.savePhoto(e.id, s, b) : await Store.deletePhoto(e.id, s);
        toast("Saved"); location.hash = "#/progress";
      } catch (err) { toast("Could not save: " + err.message); }
    };
    if (id) $("#f-del").onclick = () => sheet(`<h2>Delete this entry?</h2><p class="muted">Its scores and photos will be removed from this device. This can't be undone.</p><div class="row"><button class="btn ghost" style="flex:1" id="no">Cancel</button><button class="btn danger" style="flex:1" id="yes">Delete</button></div>`, (sh, close) => {
      $("#no", sh).onclick = close; $("#yes", sh).onclick = async () => { await Store.deleteEntry(id); close(); toast("Deleted"); location.hash = "#/progress"; };
    });
  }

  // ---------- Library ----------
  function library() {
    const T = [
      ["#/guide/hair", "hair", "t-green", "Hair Care", "Causes, routine, minoxidil & treatments"],
      ["#/guide/beard", "beard", "t-blue", "Beard Growth", "Patchy cheeks: evidence & grooming"],
      ["#/guide/skin", "sun", "t-beige", "Skin Care", "Glow routine, actives, sunscreen"],
      ["#/guide/nutrition", "bowl", "t-life", "Nutrition", "Protein, iron, tests, lifestyle"],
      ["#/products", "bag", "t-amber", "Products", "India picks, prices, your status"],
      ["#/guide/safety", "shield", "t-red", "Medical & Safety", "Warning signs & realistic timeline"],
      ["#/evidence", "flask", "t-blue", "Evidence table", "What works vs marketing"],
      ["#/calendar", "cal", "t-green", "Weekly calendar", "Which treatment, which day"],
      ["playbook.pdf", "file", "t-beige", "PDF Playbook", "Download the full guide"],
    ];
    main.innerHTML = `<section class="view"><h1 style="margin:10px 4px 14px">Library</h1><div class="tiles">${T.map(([h, i, c, b, s]) => `<a class="tile" href="${h}" ${h.endsWith(".pdf") ? 'target="_blank" rel="noopener"' : ""} style="text-decoration:none;color:inherit"><div class="ti ${c}">${icon(i, "")}</div><b>${b}</b><span>${s}</span></a>`).join("")}</div>
      <div class="card flat"><h3>Sources</h3><ol class="small muted" style="padding-left:20px;margin:8px 0 0">${GG.refs.map(r => `<li><a href="${r.u}" target="_blank" rel="noopener">${esc(r.t)}</a></li>`).join("")}</ol></div>
      <p class="tiny" style="margin:6px 4px">${esc(GG.meta.disclaimer)}</p></section>`;
  }
  function guidePage(id) {
    const g = GG.guide[id]; if (!g) return library();
    const prods = GG.products.filter(p => p.area === id);
    main.innerHTML = `<section class="view"><div class="row" style="margin:8px 0"><a class="ib" href="#/library">${icon("back")}</a><h1 style="flex:1">${esc(g.title)}</h1></div>
      <div class="card"><p class="prose" style="margin:0">${esc(g.intro)}</p></div>
      <div class="card" style="padding:4px 18px">${g.sections.map((s, i) => `<div class="acc ${i === 0 ? "open" : ""}"><button>${`<span>${esc(s.title)}</span>`}${icon("down", "")}</button><div class="acc-b prose">${cite(s.html)}</div></div>`).join("")}</div>
      ${prods.length ? `<div class="card"><div class="card-h"><h2>${g.short} products</h2><a class="link" href="#/products">All</a></div>${prods.map(p => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><div style="flex:1"><div class="small"><b>${esc(p.name)}</b></div><div class="tiny">${esc(p.cat)} · ${esc(p.price)}</div></div><span class="badge ${p.type}">${p.type === "treatment" ? "Medical" : "Cosmetic"}</span></div>`).join("")}</div>` : ""}
      <p class="tiny" style="margin:6px 4px">${esc(GG.meta.disclaimer)}</p></section>`;
    $$(".acc > button").forEach(b => b.onclick = () => b.parentElement.classList.toggle("open"));
  }
  function evidencePage() {
    main.innerHTML = `<section class="view"><div class="row" style="margin:8px 0"><a class="ib" href="#/library">${icon("back")}</a><h1 style="flex:1">What works?</h1></div>
      <div class="card"><div class="row" style="flex-wrap:wrap;gap:6px">${["strong", "moderate", "limited", "cosmetic", "none"].map(l => GG.ev(l)).join("")}</div></div>
      ${GG.evidence.map(e => `<div class="card" style="padding:14px 16px"><div class="row" style="align-items:flex-start"><div style="flex:1"><h3>${esc(e.t)}</h3><div class="tiny">${esc(e.for)}</div></div>${GG.ev(e.lvl)}</div><p class="small muted prose" style="margin:8px 0 0">${cite(e.note)}</p></div>`).join("")}</section>`;
  }

  // ---------- Products ----------
  let pFilter = "all";
  function products() {
    const list = GG.products.filter(p => pFilter === "all" || (pFilter === "using" ? Store.productStatus(p.id) === "using" : pFilter === "medical" ? p.type === "treatment" : p.area === pFilter));
    const ST = [["using", "Using"], ["planned", "Planned"], ["disc", "Stopped"]];
    main.innerHTML = `<section class="view"><h1 style="margin:10px 4px 4px">Products</h1><p class="muted small" style="margin:0 4px 10px">Approximate Indian prices (Dec 2026) — they change often. <b>Cosmetic</b> products improve look and feel; <b>Medical</b> ones treat a cause and need a dermatologist.</p>
      <div class="chips" id="pf">${[["all", "All"], ["using", "Using"], ["skin", "Skin"], ["hair", "Hair"], ["beard", "Beard"], ["medical", "Medical"]].map(([k, n]) => `<button data-f="${k}" class="${pFilter === k ? "on" : ""}">${n}</button>`).join("")}</div>
      ${list.map(p => { const s = Store.productStatus(p.id); return `<div class="card prod" data-id="${p.id}"><div class="p-top"><div class="body"><div class="cat">${esc(p.cat)}</div><h3>${esc(p.name)}</h3><div class="price">${esc(p.price)}</div></div><span class="badge ${p.type}">${p.type === "treatment" ? "Medical" : "Cosmetic"}</span></div>
        <dl class="kv"><dt>Ingredients</dt><dd>${esc(p.ingredients)}</dd><dt>What it does</dt><dd class="prose" style="font-size:13.5px">${cite(esc(p.does))}</dd><dt>How</dt><dd>${esc(p.how)}</dd><dt>Frequency</dt><dd>${esc(p.freq)}</dd><dt>Who</dt><dd>${esc(p.who)}</dd><dt>Budget</dt><dd>${esc(p.budget)}</dd>${p.premium && p.premium !== "—" ? `<dt>Premium</dt><dd>${esc(p.premium)}</dd>` : ""}</dl>
        ${p.link ? `<a class="small" href="${p.link}" target="_blank" rel="noopener" style="display:inline-block;margin-top:10px">Search on Amazon.in ↗</a>` : ""}
        <div class="status"><div class="seg">${ST.map(([k, n]) => `<button data-s="${k}" class="${s === k ? "on " + k : ""}">${n}</button>`).join("")}</div></div></div>`; }).join("") || `<div class="empty">No products here yet. Mark products as “Using” to see them.</div>`}</section>`;
    $$("#pf button").forEach(b => b.onclick = () => { pFilter = b.dataset.f; products(); });
    $$(".prod").forEach(c => $$(".status button", c).forEach(b => b.onclick = () => { const cur = Store.productStatus(c.dataset.id); Store.setProductStatus(c.dataset.id, cur === b.dataset.s ? "" : b.dataset.s); products(); }));
  }

  // ---------- Settings ----------
  function settings() {
    const st = Store.settings();
    const sw = (k, t, d) => `<div class="setrow"><div class="body"><b>${t}</b><div class="tiny">${d}</div></div><label class="sw"><input type="checkbox" data-flag="${k}" ${st.flags[k] ? "checked" : ""}><i></i></label></div>`;
    sheet(`<h2 style="margin-bottom:6px">Settings</h2>
      <div class="setrow"><div class="body"><b>Theme</b></div><div class="seg" style="width:210px" id="th">${["system", "light", "dark"].map(t => `<button data-t="${t}" class="${st.theme === t ? "on" : ""}">${t[0].toUpperCase() + t.slice(1)}</button>`).join("")}</div></div>
      <div class="setrow"><div class="body"><b>Routine start date</b><div class="tiny">Week 1 begins here. Actives are introduced on a schedule from this date.</div></div><input class="inp" type="date" id="start" value="${st.start}" style="width:150px"></div>
      <h3 style="margin:18px 0 0">Dermatologist-guided treatments</h3><div class="tiny" style="margin:4px 0 0">Turn these on only after a dermatologist has examined you and recommended them. They add the steps to your checklist; they are not a prescription.</div>
      ${sw("minox", "Scalp minoxidil", "Adds AM and PM application steps.")}
      ${sw("beardMinox", "Facial minoxidil (off-label)", "Adds beard application steps.")}
      ${sw("keto", "Ketoconazole shampoo", "For confirmed dandruff / seborrhoeic dermatitis: Mon & Fri.")}
      <h3 style="margin:18px 0 4px">Your data</h3><div class="tiny">Stored only on this device. Back up monthly.</div>
      <div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn ghost" id="exp">Export backup</button><button class="btn ghost" id="exp2">Export (no photos)</button><label class="btn ghost" style="position:relative">Import<input type="file" accept="application/json,.json" id="imp" style="position:absolute;inset:0;opacity:0"></label></div>
      <button class="btn danger block" id="reset" style="margin-top:16px">Erase all data</button>
      <p class="tiny" style="margin-top:16px">${esc(GG.meta.full)} · v${GG.meta.version} · content ${GG.meta.updated}. ${esc(GG.meta.disclaimer)}</p>`, (sh, close) => {
      $$("#th button", sh).forEach(b => b.onclick = () => { Store.setSetting("theme", b.dataset.t); applyTheme(); $$("#th button", sh).forEach(x => x.classList.toggle("on", x === b)); });
      $("#start", sh).onchange = ev => { if (ev.target.value) { Store.setSetting("start", ev.target.value); toast("Start date updated"); render(); } };
      $$("[data-flag]", sh).forEach(i => i.onchange = () => { Store.setFlag(i.dataset.flag, i.checked); if (i.checked) toast("Added to your checklist — follow your dermatologist's instructions"); render(); });
      $("#exp", sh).onclick = () => exportBackup(true); $("#exp2", sh).onclick = () => exportBackup(false);
      $("#imp", sh).onchange = async ev => { const f = ev.target.files[0]; if (!f) return; try { await Store.importAll(await f.text()); toast("Backup restored"); close(); applyTheme(); render(); } catch (err) { toast("Import failed: " + err.message); } };
      $("#reset", sh).onclick = () => { close(); setTimeout(() => sheet(`<h2>Erase everything?</h2><p class="muted">Checklist history, products, progress entries and photos will be deleted from this device. Export a backup first if you might want them.</p><div class="row"><button class="btn ghost" style="flex:1" id="no">Cancel</button><button class="btn danger" style="flex:1" id="yes">Erase</button></div>`, (s2, c2) => { $("#no", s2).onclick = c2; $("#yes", s2).onclick = async () => { await Store.resetAll(); c2(); applyTheme(); render(); toast("All data erased"); }; }), 280); };
    });
  }
  async function exportBackup(withPhotos) {
    toast("Preparing backup…");
    const text = await Store.exportAll(withPhotos), name = `glow-grow-backup-${Store.dkey(new Date())}.json`;
    const cap = window.Capacitor;
    if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem && cap.Plugins?.Share) {
      try { const r = await cap.Plugins.Filesystem.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" }); await cap.Plugins.Share.share({ title: "Glow & Grow backup", url: r.uri }); return; } catch (e) { if (/cancel/i.test(e?.message || "")) return; }
    }
    const file = new File([text], name, { type: "application/json" });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: "Glow & Grow backup" }); return; } catch (e) { if (e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  $("#settings").onclick = settings;

  // ---------- Router ----------
  function render() {
    const h = location.hash.replace(/^#\/?/, ""), [r, sub] = h.split("/");
    $$(".nav a").forEach(a => a.classList.toggle("on", a.dataset.r === (["guide", "products", "evidence"].includes(r) ? "library" : r || "home")));
    if (sheet.close && !$("#sheet").hidden) sheet.close();
    ({ "": dashboard, routine, calendar, progress: () => progress(sub), library, guide: () => guidePage(sub), products, evidence: evidencePage }[r] || dashboard)();
    window.scrollTo(0, 0);
  }
  addEventListener("hashchange", render);
  // Re-render at midnight so the checklist resets without a reload
  let lastDay = Store.dkey(new Date());
  setInterval(() => { const k = Store.dkey(new Date()); if (k !== lastDay) { lastDay = k; render(); } }, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Store.dkey(new Date()) !== lastDay) { lastDay = Store.dkey(new Date()); render(); } });
  // Android back button (native app)
  window.Capacitor?.Plugins?.App?.addListener("backButton", () => {
    if (!$("#sheet").hidden) return sheet.close();
    if (location.hash && location.hash !== "#/") history.back(); else window.Capacitor.Plugins.App.exitApp();
  });
  $("#nav").innerHTML = [["home", "", "Today"], ["routine", "routine", "Routine"], ["calendar", "calendar", "Calendar"], ["progress", "progress", "Progress"], ["library", "library", "Library"]]
    .map(([r, h, n]) => `<a href="#/${h}" data-r="${r}">${icon({ home: "home", routine: "list", calendar: "cal", progress: "chart", library: "grid" }[r], "")}${n}</a>`).join("");
  $("#settings").innerHTML = icon("gear");
  applyTheme(); render();
  if ("serviceWorker" in navigator && !window.Capacitor?.isNativePlatform?.() && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
