// Paisa UI: hash-routed screens (Home, Activity, Reports, Budgets, More) plus bottom sheets for entry and settings.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const main = $("#main"), top = $("#top"), sheet = $("#sheet"), scrim = $("#scrim");
  const C = Core;

  // ---------- Icons ----------
  const P = {
    home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
    list: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
    chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
    target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
    more: "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM19 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
    plus: "M12 5v14M5 12h14", left: "m15 18-6-6 6-6", right: "m9 18 6-6-6-6", search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
    up: "M12 19V5M5 12l7-7 7 7", down: "M12 5v14M19 12l-7 7-7-7", x: "M18 6 6 18M6 6l12 12", cal: "M3 9h18M8 3v4M16 3v4M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
    sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
    moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z", trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6",
    dl: "M12 3v12M7 10l5 5 5-5M5 21h14", ul: "M12 21V9M7 14l5-5 5 5M5 3h14", repeat: "M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3",
    lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4", tag: "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01",
    file: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6", user: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
  };
  const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${P[n]}"/></svg>`;

  // ---------- Formatting ----------
  const cur = () => Store.settings.currency;
  const fmt = (p, o) => C.money(p, cur(), o);
  const fmtC = p => C.money(p, cur(), { compact: true });
  const today = () => C.dkey();
  const ws = () => Store.settings.weekStart;
  const pct = r => (r == null ? "—" : `${Math.round(r * 100)}%`);
  const tint = c => `background:color-mix(in srgb, ${c} 18%, transparent)`;
  const symbol = () => { try { return new Intl.NumberFormat("en-IN", { style: "currency", currency: cur() }).formatToParts(0).find(p => p.type === "currency").value; } catch { return "₹"; } };
  const dayTitle = k => { const t = today(); if (k === t) return "Today"; if (k === C.addDays(t, -1)) return "Yesterday";
    const d = C.parse(k); return `${C.DOW[d.getDay()]}, ${C.shortDate(k, d.getFullYear() !== C.parse(t).getFullYear())}`; };
  const greet = () => { const h = new Date().getHours(); return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

  function changeBadge(r, invert = false) {
    if (r == null || !isFinite(r)) return `<span class="badge n">new</span>`;
    if (Math.abs(r) < 0.005) return `<span class="badge n">same</span>`;
    const up = r > 0, good = invert ? up : !up; // for spending, going down is good
    return `<span class="badge ${good ? "down" : "up"}">${up ? "▲" : "▼"} ${Math.abs(Math.round(r * 100))}%</span>`;
  }

  // ---------- Toast ----------
  let toastT;
  function toast(msg, action) {
    const el = $("#toast"); el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ""}`;
    if (action) $("button", el).onclick = () => { el.classList.remove("on"); action.run(); };
    el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), action ? 5000 : 2400);
  }

  // ---------- Sheet ----------
  function openSheet(html, onClose) {
    sheet.innerHTML = `<div class="grab"></div>${html}`; sheet.hidden = false; scrim.hidden = false; sheet._onClose = onClose;
    requestAnimationFrame(() => { sheet.classList.add("on"); scrim.classList.add("on"); });
    sheet.scrollTop = 0;
  }
  function closeSheet() {
    if (sheet.hidden) return;
    sheet.classList.remove("on"); scrim.classList.remove("on");
    const cb = sheet._onClose; sheet._onClose = null;
    setTimeout(() => { sheet.hidden = true; scrim.hidden = true; sheet.innerHTML = ""; }, 220);
    cb?.();
  }
  scrim.onclick = closeSheet;

  // ---------- Shared pieces ----------
  function txRow(t, { showDate = false } = {}) {
    const c = Store.cat(t.category), m = Store.method(t.method), inc = t.type === "income";
    const sub = [t.note, m.name, showDate ? C.shortDate(t.date, true) : "", t.rule ? "↻ recurring" : ""].filter(Boolean).map(esc).join(" · ");
    return `<button class="row" data-tx="${t.id}"><span class="bub" style="${tint(c.color)}">${c.emoji}</span>
      <span class="mid"><div class="t">${esc(c.name)}</div><div class="s">${sub}</div></span>
      <span class="amt ${inc ? "in" : ""}">${inc ? "+" : "−"}${fmt(t.amount)}</span></button>`;
  }
  const bindRows = root => $$("[data-tx]", root).forEach(b => b.onclick = () => openTx(Store.txns.find(t => t.id === b.dataset.tx)));
  const sorted = list => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
  function setTop(title, sub = "", actions = "") {
    top.innerHTML = `<h1>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ""}</h1>${actions}`;
  }
  const themeBtn = () => `<button class="ib" id="themeBtn" aria-label="Toggle theme">${icon(document.documentElement.dataset.theme === "light" ? "moon" : "sun")}</button>`;
  function bindTheme() { const b = $("#themeBtn"); if (b) b.onclick = () => { setTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light"); route(); }; }

  // ---------- Home ----------
  function home() {
    const t = today(), tx = Store.txns, name = Store.settings.name;
    setTop(name ? `${greet()}, ${name}` : greet(), new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }), themeBtn());
    bindTheme();
    const month = C.period("month", t), mt = C.totals(tx, month);
    const tiles = [["day", "Today"], ["week", "This week"], ["month", "This month"], ["year", "This year"]].map(([k, l]) => {
      const tt = C.totals(tx, C.period(k, t, ws()));
      return `<button class="tile" data-go="${k}"><div class="k"><span>${l}</span><span class="faint">${icon("right").replace("<svg", '<svg width="14" height="14"')}</span></div>
        <div class="v">${fmt(tt.expense)}</div><div class="e ${tt.income ? "" : "zero"}">${tt.income ? "+" + fmt(tt.income) + " earned" : "no earnings"}</div></button>`;
    }).join("");

    if (!tx.length) {
      main.innerHTML = heroCard(month, mt) + `<div class="card empty"><div class="em">👋</div><h3>Welcome to Paisa</h3>
        <p>Log what you spend and earn. Paisa shows you today, this week, this month, this year, or any dates you pick.</p>
        <div class="grid2" style="margin-top:16px"><button class="btn" data-q="income">${icon("up")} Add earning</button><button class="btn pri" data-q="expense">${icon("down")} Add expense</button></div>
        <p class="tiny" style="margin-top:14px">Everything stays on this phone. No account, no internet needed.</p></div>`;
      $$("[data-q]").forEach(b => b.onclick = () => openTx(null, { type: b.dataset.q }));
      return;
    }

    // Last 7 days
    const last7 = C.custom(C.addDays(t, -6), t), s7 = C.series(tx, last7);
    s7.buckets.forEach(b => { b.label = C.DOW[C.parse(b.key).getDay()].slice(0, 2); });
    const w7 = C.totals(tx, last7);

    // Month-to-date vs the same days last month (fair comparison mid-month)
    const dom = C.parse(t).getDate(), prevStart = C.shift(month, -1).from;
    const prevEnd = C.addDays(prevStart, Math.min(dom, C.daysBetween(prevStart, C.shift(month, -1).to) + 1) - 1);
    const prevMTD = C.totals(tx, C.custom(prevStart, prevEnd));
    const ins = C.insights(tx, month, C.shift(month, -1), t);
    const topCat = C.breakdown(tx, month)[0];
    const lines = [];
    if (prevMTD.expense) {
      const r = (mt.expense - prevMTD.expense) / prevMTD.expense;
      lines.push(["📊", `You've spent <b>${Math.abs(Math.round(r * 100))}% ${r > 0 ? "more" : "less"}</b> than the same ${dom} days last month (${fmt(prevMTD.expense)}).`]);
    }
    if (ins.projected) lines.push(["🔮", `At this pace the month ends near <b>${fmt(ins.projected)}</b> spent.`]);
    if (topCat) lines.push([Store.cat(topCat.key).emoji, `Biggest category: <b>${esc(Store.cat(topCat.key).name)}</b>, ${pct(topCat.share)} of this month's spending.`]);
    if (ins.noSpendDays) lines.push(["🌱", `<b>${ins.noSpendDays}</b> no-spend day${ins.noSpendDays > 1 ? "s" : ""} this month.`]);

    main.innerHTML = heroCard(month, mt) + `<div class="sec-t">Spent</div><div class="tiles">${tiles}</div>
      ${budgetCard(month, mt)}
      <div class="card"><div class="hd"><h3>Last 7 days</h3><span class="tiny">avg ${fmt(Math.round(w7.expense / 700) * 100)}/day</span></div>
        ${Charts.bars(s7.buckets, { height: 150, showIncome: false, fmt: fmtC, highlight: t })}</div>
      ${lines.length ? `<div class="card"><div class="hd"><h3>Insights</h3><span class="tiny">${esc(C.label(month))}</span></div>${lines.map(([e, h]) => `<div class="insight"><span class="ic">${e}</span><p>${h}</p></div>`).join("")}</div>` : ""}
      <div class="card" style="padding:0;overflow:hidden"><div class="hd" style="padding:16px 16px 4px"><h3>Recent</h3><a class="link" href="#/tx">See all</a></div>
        ${sorted(tx).slice(0, 6).map(x => txRow(x, { showDate: true })).join("")}</div>`;
    $$("[data-go]").forEach(b => b.onclick = () => { rp = { p: C.period(b.dataset.go, t, ws()), type: rp.type }; location.hash = "#/reports"; });
    $("[data-budget]")?.addEventListener("click", () => location.hash = "#/budgets");
    bindRows(main);
  }
  function heroCard(month, mt) {
    return `<div class="card hero"><div class="lbl">${esc(C.label(month))} · balance</div><div class="big">${fmt(mt.net)}</div>
      <div class="row"><div class="pill"><span>${icon("up")} Earned</span><b>${fmt(mt.income)}</b></div>
      <div class="pill"><span>${icon("down")} Spent</span><b>${fmt(mt.expense)}</b></div>
      <div class="pill"><span>Saved</span><b>${pct(mt.savingsRate)}</b></div></div></div>`;
  }
  function budgetCard(month, mt) {
    const b = Store.budgets.total; if (!b) return "";
    const t = today(), left = b - mt.expense, daysLeft = C.daysBetween(t, month.to) + 1;
    return `<button class="card" data-budget style="display:flex;gap:14px;align-items:center;width:100%;text-align:left">${Charts.ring(mt.expense / b)}
      <div style="flex:1"><h3>Monthly budget</h3><div class="tiny">${fmt(mt.expense)} of ${fmt(b)}</div>
      <div style="margin-top:4px;font-weight:650;font-size:13.5px" class="${left < 0 ? "ex" : ""}">${left >= 0 ? `${fmt(left)} left · ${fmt(Math.floor(left / daysLeft / 100) * 100)}/day for ${daysLeft} day${daysLeft > 1 ? "s" : ""}` : `Over by ${fmt(-left)}`}</div></div>${icon("right").replace("<svg", '<svg class="chev"')}</button>`;
  }

  // ---------- Reports ----------
  let rp = { p: null, type: "expense" };
  function reports() {
    const t = today(); rp.p ||= C.period("month", t, ws());
    const p = rp.p, prev = C.shift(p, -1, ws()), tx = Store.txns;
    setTop("Reports", "Earned vs spent, any time frame", `<button class="ib" id="csv" aria-label="Export CSV">${icon("dl")}</button>`);
    $("#csv").onclick = () => exportCSV(C.within(tx, p), `paisa-${p.from}-to-${p.to}.csv`);
    const tot = C.totals(tx, p), ins = C.insights(tx, p, prev, t), s = C.series(tx, p, ws());
    const br = C.breakdown(tx, p, rp.type), methods = C.breakdown(tx, p, "expense", "method");
    const nextDisabled = C.shift(p, 1, ws()).from > t;
    const kinds = [["day", "Day"], ["week", "Week"], ["month", "Month"], ["year", "Year"], ["custom", "Custom"]];
    const prevName = { day: "yesterday", week: "last week", month: "last month", year: "last year", custom: "previous period" }[p.kind];
    const top5 = C.within(tx, p).filter(x => x.type === "expense").sort((a, b) => b.amount - a.amount).slice(0, 5);

    main.innerHTML = `<div class="seg" id="kinds">${kinds.map(([k, l]) => `<button data-k="${k}" class="${p.kind === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="pnav"><button class="ib" id="prev" aria-label="Previous">${icon("left")}</button>
        <button class="lab" id="lab">${esc(C.label(p))}<small>${p.kind === "day" ? C.shortDate(p.from, true) : `${C.shortDate(p.from, true)} → ${C.shortDate(p.to, true)}`} · tap to pick dates</small></button>
        <button class="ib" id="next" aria-label="Next" ${nextDisabled ? 'disabled style="opacity:.35"' : ""}>${icon("right")}</button></div>
      <div class="stats">
        <div class="stat"><div class="k"><span class="dot" style="background:var(--in)"></span>Earned</div><div class="v in">${fmt(tot.income)}</div><div class="d">${changeBadge(ins.incomeChange, true)} vs ${ins.partial ? "same days " : ""}${prevName}</div></div>
        <div class="stat"><div class="k"><span class="dot" style="background:var(--ex)"></span>Spent</div><div class="v ex">${fmt(tot.expense)}</div><div class="d">${changeBadge(ins.change)} vs ${ins.partial ? "same days " : ""}${prevName}</div></div>
        <div class="stat"><div class="k">Net ${tot.net >= 0 ? "saved" : "overspent"}</div><div class="v">${fmt(tot.net, { sign: true })}</div><div class="d">savings rate ${pct(tot.savingsRate)}</div></div>
        <div class="stat"><div class="k">Avg spent / day</div><div class="v">${fmt(ins.avgPerDay)}</div><div class="d">${tot.count} entr${tot.count === 1 ? "y" : "ies"} · ${ins.elapsed} day${ins.elapsed === 1 ? "" : "s"}</div></div>
      </div>
      ${p.kind !== "day" ? `<div class="card"><div class="hd"><h3>Trend</h3><span class="tiny">by ${s.unit}</span></div>${Charts.bars(s.buckets, { fmt: fmtC, highlight: s.unit === "day" && C.inRange(t, p) ? t : null })}
        <div class="legend"><span><i style="background:var(--in)"></i>Earned</span><span><i style="background:var(--ex)"></i>Spent</span></div></div>` : ""}
      <div class="card"><div class="hd"><h3>By category</h3><div class="seg type" style="width:170px"><button data-bt="expense" class="${rp.type === "expense" ? "on ex" : ""}">Spent</button><button data-bt="income" class="${rp.type === "income" ? "on in" : ""}">Earned</button></div></div>
        ${br.length ? `<div class="split" style="margin-bottom:6px">${Charts.donut(br.map(x => ({ amount: x.amount, color: Store.cat(x.key).color })), { big: fmtC(rp.type === "expense" ? tot.expense : tot.income), small: rp.type === "expense" ? "spent" : "earned", size: 150, thick: 20 })}
          <div style="flex:1;min-width:0">${br.slice(0, 4).map(x => { const c = Store.cat(x.key); return `<div class="tiny" style="display:flex;gap:6px;align-items:center;margin:5px 0"><span class="dot" style="background:${c.color}"></span><span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.name)}</span><b style="color:var(--text)">${pct(x.share)}</b></div>`; }).join("")}</div></div>
          ${br.map(x => { const c = Store.cat(x.key); return `<button class="row" style="padding:10px 0" data-cat="${esc(x.key)}"><span class="bub" style="${tint(c.color)}">${c.emoji}</span><span class="mid"><div style="display:flex;justify-content:space-between;gap:8px"><span class="t">${esc(c.name)}</span><span class="num" style="font-weight:700">${fmt(x.amount)}</span></div>
            <div class="bar"><i style="width:${(x.share * 100).toFixed(1)}%;background:${c.color}"></i></div></span></button>`; }).join("")}`
          : `<div class="empty" style="padding:18px"><p>No ${rp.type === "expense" ? "spending" : "earnings"} in this period.</p></div>`}</div>
      ${ins.elapsed && (tot.expense || tot.income) ? `<div class="card"><h3 style="margin-bottom:6px">Highlights</h3>
        ${ins.projected ? `<div class="insight"><span class="ic">🔮</span><p>Projected spend for the full ${p.kind === "custom" ? "range" : p.kind}: <b>${fmt(ins.projected)}</b></p></div>` : ""}
        ${ins.biggest ? `<div class="insight"><span class="ic">${Store.cat(ins.biggest.category).emoji}</span><p>Biggest expense: <b>${fmt(ins.biggest.amount)}</b> on ${esc(Store.cat(ins.biggest.category).name)}${ins.biggest.note ? ` (${esc(ins.biggest.note)})` : ""}, ${C.shortDate(ins.biggest.date)}</p></div>` : ""}
        ${p.kind !== "day" ? `<div class="insight"><span class="ic">🌱</span><p><b>${ins.noSpendDays}</b> of ${ins.elapsed} day${ins.elapsed > 1 ? "s" : ""} with no spending</p></div>` : ""}
        <div class="insight"><span class="ic">↔️</span><p>${prevName[0].toUpperCase() + prevName.slice(1)}: earned <b>${fmt(ins.prev.income)}</b>, spent <b>${fmt(ins.prev.expense)}</b></p></div></div>` : ""}
      ${methods.length ? `<div class="card"><h3 style="margin-bottom:8px">Paid with</h3>${methods.map(x => { const m = Store.method(x.key); return `<div class="kv"><span>${m.emoji} ${esc(m.name)}</span><span><span class="tiny">${pct(x.share)}</span> &nbsp;<span class="num">${fmt(x.amount)}</span></span></div>`; }).join("")}</div>` : ""}
      ${top5.length ? `<div class="card" style="padding:0;overflow:hidden"><div class="hd" style="padding:16px 16px 4px"><h3>Top expenses</h3><button class="link" id="allp">All entries</button></div>${top5.map(x => txRow(x, { showDate: true })).join("")}</div>` : ""}`;

    $$("[data-k]").forEach(b => b.onclick = () => {
      const k = b.dataset.k;
      if (k === "custom") return pickRange();
      const anchor = C.inRange(t, p) ? t : p.to < t ? p.to : t;
      rp.p = C.period(k, anchor, ws()); reports();
    });
    $("#prev").onclick = () => { rp.p = C.shift(p, -1, ws()); reports(); };
    $("#next").onclick = () => { if (!nextDisabled) { rp.p = C.shift(p, 1, ws()); reports(); } };
    $("#lab").onclick = pickRange;
    $$("[data-bt]").forEach(b => b.onclick = () => { rp.type = b.dataset.bt; reports(); });
    $$("[data-cat]").forEach(b => b.onclick = () => { tf = { q: "", type: "all", cat: b.dataset.cat, p }; location.hash = "#/tx"; });
    $("#allp") && ($("#allp").onclick = () => { tf = { q: "", type: "all", cat: null, p }; location.hash = "#/tx"; });
    bindRows(main);
  }

  function pickRange(onPick) {
    const t = today(), y = C.parse(t).getFullYear(), m = C.parse(t).getMonth();
    const fyStart = m >= 3 ? y : y - 1; // Indian financial year: 1 Apr → 31 Mar
    const firstTx = Store.txns.reduce((a, x) => (x.date < a ? x.date : a), t);
    const presets = [
      ["Last 7 days", C.custom(C.addDays(t, -6), t)], ["Last 30 days", C.custom(C.addDays(t, -29), t)],
      ["Last 3 months", C.custom(C.addMonths(t, -3), t)], ["Last 6 months", C.custom(C.addMonths(t, -6), t)],
      [`FY ${fyStart}–${String(fyStart + 1).slice(2)}`, C.custom(`${fyStart}-04-01`, `${fyStart + 1}-03-31`)],
      [`FY ${fyStart - 1}–${String(fyStart).slice(2)}`, C.custom(`${fyStart - 1}-04-01`, `${fyStart}-03-31`)],
      ["Last 12 months", C.custom(C.addDays(C.addMonths(t, -12), 1), t)], ["All time", C.custom(firstTx, t)],
    ];
    const cp = (rp.p?.kind === "custom" ? rp.p : null) || C.custom(C.addDays(t, -29), t);
    openSheet(`<h2>Pick dates</h2>
      <div class="grid2"><label class="field"><span>From</span><input class="inp" type="date" id="rf" value="${cp.from}" max="${t}"></label>
      <label class="field"><span>To</span><input class="inp" type="date" id="rt" value="${cp.to}"></label></div>
      <button class="btn pri block" id="rgo">Show this range</button>
      <div class="sec-t">Quick ranges</div><div class="chips" style="flex-wrap:wrap">${presets.map(([l], i) => `<button class="chip" data-pr="${i}">${esc(l)}</button>`).join("")}</div>`);
    const apply = p => { closeSheet(); (onPick || (pp => { rp.p = pp; if (location.hash === "#/reports") reports(); else location.hash = "#/reports"; }))(p); };
    $("#rgo", sheet).onclick = () => { const f = $("#rf", sheet).value, to = $("#rt", sheet).value; if (!f || !to) return toast("Pick both dates"); apply(C.custom(f, to)); };
    $$("[data-pr]", sheet).forEach(b => b.onclick = () => apply(presets[+b.dataset.pr][1]));
  }

  // ---------- Activity (all transactions) ----------
  let tf = { q: "", type: "all", cat: null, p: null }, shown = 150;
  function activity() {
    setTop("Activity", `${Store.txns.length} entr${Store.txns.length === 1 ? "y" : "ies"}`, `<button class="ib" id="csv" aria-label="Export CSV">${icon("dl")}</button>`);
    const q = tf.q.trim().toLowerCase();
    const list = sorted(Store.txns.filter(t =>
      (tf.type === "all" || t.type === tf.type) && (!tf.cat || t.category === tf.cat) && (!tf.p || C.inRange(t.date, tf.p)) &&
      (!q || (t.note || "").toLowerCase().includes(q) || Store.cat(t.category).name.toLowerCase().includes(q) || Store.method(t.method).name.toLowerCase().includes(q) || C.plain(t.amount).includes(q))));
    $("#csv").onclick = () => exportCSV(list, `paisa-${tf.p ? tf.p.from + "-to-" + tf.p.to : "all"}.csv`);
    const tot = C.totals(list);
    const groups = new Map();
    for (const t of list.slice(0, shown)) { if (!groups.has(t.date)) groups.set(t.date, []); groups.get(t.date).push(t); }
    const dayNet = d => { const tt = C.totals(list.filter(x => x.date === d)); return [tt.income ? `<span class="in">+${fmt(tt.income)}</span>` : "", tt.expense ? `−${fmt(tt.expense)}` : ""].filter(Boolean).join(" · "); };

    main.innerHTML = `<div class="search">${icon("search")}<input class="inp" id="q" placeholder="Search notes, categories, amounts" value="${esc(tf.q)}" autocomplete="off"></div>
      <div class="chips" style="margin-bottom:12px">
        ${[["all", "All"], ["expense", "Spent"], ["income", "Earned"]].map(([k, l]) => `<button class="chip ${tf.type === k ? "on" : ""}" data-ty="${k}">${l}</button>`).join("")}
        <button class="chip ${tf.p ? "on" : ""}" id="fp">${icon("cal").replace("<svg", '<svg width="13" height="13" style="vertical-align:-2px"')} ${tf.p ? esc(C.label(tf.p)) + " ✕" : "Any date"}</button>
        ${tf.cat ? `<button class="chip on" id="fc">${Store.cat(tf.cat).emoji} ${esc(Store.cat(tf.cat).name)} ✕</button>` : `<button class="chip" id="fc">${icon("tag").replace("<svg", '<svg width="13" height="13" style="vertical-align:-2px"')} Category</button>`}
      </div>
      <div class="stats s3" style="grid-template-columns:1fr 1fr 1fr">
        <div class="stat"><div class="k">Earned</div><div class="v in">${fmt(tot.income)}</div></div>
        <div class="stat"><div class="k">Spent</div><div class="v ex">${fmt(tot.expense)}</div></div>
        <div class="stat"><div class="k">Net</div><div class="v">${fmt(tot.net, { sign: true })}</div></div></div>
      ${list.length ? [...groups].map(([d, items]) => `<div class="day-h"><span>${esc(dayTitle(d))}</span><span class="num">${dayNet(d)}</span></div><div class="list">${items.map(x => txRow(x)).join("")}</div>`).join("")
        + (list.length > shown ? `<button class="btn block" id="more" style="margin-top:14px">Show more (${list.length - shown} left)</button>` : "")
        : `<div class="card empty"><div class="em">🔎</div><h3>Nothing here</h3><p>${Store.txns.length ? "No entries match these filters." : "Tap + to add your first entry."}</p></div>`}`;
    const qi = $("#q"); let deb;
    qi.oninput = () => { clearTimeout(deb); deb = setTimeout(() => { tf.q = qi.value; shown = 150; activity(); const n = $("#q"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 200); };
    $$("[data-ty]").forEach(b => b.onclick = () => { tf.type = b.dataset.ty; shown = 150; activity(); });
    $("#fp").onclick = () => { if (tf.p) { tf.p = null; activity(); } else pickRange(p => { tf.p = p; activity(); }); };
    $("#fc").onclick = () => { if (tf.cat) { tf.cat = null; activity(); } else pickCategory(id => { tf.cat = id; activity(); }); };
    $("#more") && ($("#more").onclick = () => { shown += 150; activity(); });
    bindRows(main);
  }
  function pickCategory(cb, type) {
    const sec = ty => `<div class="sec-t">${ty === "expense" ? "Spending" : "Earning"}</div><div class="catg">${Store.cats(ty).map(c => `<button data-c="${c.id}"><span class="e" style="${tint(c.color)}">${c.emoji}</span>${esc(c.name)}</button>`).join("")}</div>`;
    openSheet(`<h2>Category</h2>${type ? sec(type) : sec("expense") + sec("income")}`);
    $$("[data-c]", sheet).forEach(b => b.onclick = () => { closeSheet(); cb(b.dataset.c); });
  }

  // ---------- Add / edit entry ----------
  function openTx(existing, preset = {}) {
    const isNew = !existing;
    const d = existing ? { ...existing } : { type: preset.type || "expense", amount: 0, category: null, method: Store.settings.lastMethod || "upi", date: preset.date || today(), note: "" };
    let repeat = "";
    const render = () => {
      const cats = Store.cats(d.type);
      if (isNew && !cats.some(c => c.id === d.category)) d.category = null;
      const t = today();
      openSheet(`<h2>${isNew ? "New entry" : "Edit entry"}${!isNew ? `<button class="ib" id="del" aria-label="Delete" style="color:var(--ex)">${icon("trash")}</button>` : ""}</h2>
        <div class="seg type"><button data-ty="expense" class="${d.type === "expense" ? "on ex" : ""}">${icon("down").replace("<svg", '<svg width="15" height="15" style="vertical-align:-2px"')} Spent</button><button data-ty="income" class="${d.type === "income" ? "on in" : ""}">${icon("up").replace("<svg", '<svg width="15" height="15" style="vertical-align:-2px"')} Earned</button></div>
        <div class="amt-in ${d.type === "income" ? "in" : "ex"}"><span class="cur">${esc(symbol())}</span><input id="amt" inputmode="decimal" placeholder="0" autocomplete="off" value="${d.amount ? C.plain(d.amount) : ""}"></div>
        <p class="tiny" style="margin:0 0 14px">${d.type === "income" ? "Salary, freelance, interest, refunds…" : "What did you spend on?"}</p>
        <div class="catg">${cats.map(c => `<button data-c="${c.id}" class="${d.category === c.id ? "on" : ""}"><span class="e" style="${tint(c.color)}">${c.emoji}</span>${esc(c.name)}</button>`).join("")}</div>
        <label class="field"><span>Date</span><div style="display:flex;gap:8px"><button class="chip ${d.date === t ? "on" : ""}" data-dt="${t}">Today</button><button class="chip ${d.date === C.addDays(t, -1) ? "on" : ""}" data-dt="${C.addDays(t, -1)}">Yesterday</button>
          <input class="inp" type="date" id="dt" value="${d.date}" style="flex:1;padding:8px 10px;min-height:38px"></div></label>
        <label class="field"><span>${d.type === "income" ? "Received in" : "Paid with"}</span><div class="chips">${Store.methods.map(m => `<button class="chip ${d.method === m.id ? "on" : ""}" data-m="${m.id}">${m.emoji} ${esc(m.name)}</button>`).join("")}</div></label>
        <label class="field"><span>Note</span><input class="inp" id="note" maxlength="200" placeholder="${d.type === "income" ? "e.g. December salary" : "e.g. Lunch with team"}" value="${esc(d.note)}"></label>
        ${isNew ? `<label class="field"><span>Repeat</span><div class="chips">${[["", "Never"], ["day", "Daily"], ["week", "Weekly"], ["month", "Monthly"], ["year", "Yearly"]].map(([k, l]) => `<button class="chip ${repeat === k ? "on" : ""}" data-rp="${k}">${l}</button>`).join("")}</div>
          ${repeat ? `<p class="tiny" style="margin:6px 2px 0">Added automatically every ${{ day: "day", week: "week", month: "month on day " + C.parse(d.date).getDate(), year: "year on " + C.shortDate(d.date) }[repeat]}. Manage in More → Recurring.</p>` : ""}</label>` : (d.rule ? `<p class="tiny">↻ Created by a recurring rule. Editing changes only this entry.</p>` : "")}
        <div class="sticky-save"><button class="btn pri block" id="save">${isNew ? "Save" : "Save changes"}</button></div>`);
      const amt = $("#amt", sheet);
      const keep = () => { d.amount = C.toPaise(amt.value) || 0; d.note = $("#note", sheet).value; d.date = $("#dt", sheet).value || d.date; };
      if (isNew && !d.amount) setTimeout(() => amt.focus(), 260);
      $$("[data-ty]", sheet).forEach(b => b.onclick = () => { keep(); if (d.type !== b.dataset.ty) { d.type = b.dataset.ty; d.category = null; } render(); });
      $$("[data-c]", sheet).forEach(b => b.onclick = () => { d.category = b.dataset.c; $$("[data-c]", sheet).forEach(x => x.classList.toggle("on", x === b)); });
      $$("[data-m]", sheet).forEach(b => b.onclick = () => { d.method = b.dataset.m; $$("[data-m]", sheet).forEach(x => x.classList.toggle("on", x === b)); });
      $$("[data-dt]", sheet).forEach(b => b.onclick = () => { $("#dt", sheet).value = b.dataset.dt; $$("[data-dt]", sheet).forEach(x => x.classList.toggle("on", x === b)); });
      $("#dt", sheet).onchange = e => $$("[data-dt]", sheet).forEach(x => x.classList.toggle("on", x.dataset.dt === e.target.value));
      $$("[data-rp]", sheet).forEach(b => b.onclick = () => { keep(); repeat = b.dataset.rp; const y = sheet.scrollTop; render(); sheet.scrollTop = y; });
      amt.onkeydown = e => { if (e.key === "Enter") $("#save", sheet).click(); };
      $("#save", sheet).onclick = async () => {
        keep();
        const v = C.toPaise(amt.value);
        if (!(v > 0)) { amt.focus(); return toast("Enter an amount"); }
        if (!d.category) return toast("Pick a category");
        if (repeat && d.date > C.addDays(today(), 366)) return toast("Start date is too far ahead");
        try {
          const data = { ...d, amount: v };
          if (!isNew) { await Store.update(existing.id, data); toast("Updated"); }
          else if (repeat) { const n = await Store.addRule(data, repeat, d.date); toast(n ? `Saved · repeats ${repeat === "day" ? "daily" : repeat + "ly"}` : `Scheduled from ${C.shortDate(d.date)}`); }
          else { await Store.add(data); toast(`${d.type === "income" ? "Earning" : "Expense"} of ${fmt(v)} saved`); }
          closeSheet(); route();
        } catch (e) { toast(e.message || "Couldn't save"); }
      };
      $("#del", sheet) && ($("#del", sheet).onclick = async () => {
        const gone = await Store.remove(existing.id); closeSheet(); route();
        toast("Entry deleted", { label: "Undo", run: async () => { await Store.restore(gone); route(); } });
      });
    };
    render();
  }

  // ---------- Budgets ----------
  function budgets() {
    const t = today(), month = C.period("month", t), mt = C.totals(Store.txns, month), b = Store.budgets;
    setTop("Budgets", C.label(month));
    const daysLeft = C.daysBetween(t, month.to) + 1, spentBy = new Map(C.breakdown(Store.txns, month).map(x => [x.key, x.amount]));
    const catRows = Object.entries(b.cats).map(([id, lim]) => ({ id, lim, spent: spentBy.get(id) || 0 })).sort((a, c) => c.spent / c.lim - a.spent / a.lim);
    const unbudgeted = [...spentBy].filter(([id]) => !b.cats[id]).sort((a, c) => c[1] - a[1]);
    const left = b.total - mt.expense;
    main.innerHTML = `<div class="card" style="text-align:center">
        ${b.total ? `<div style="display:flex;justify-content:center;margin:4px 0 10px">${Charts.ring(mt.expense / b.total, { size: 120, thick: 11 })}</div>
          <h3 style="justify-content:center">${fmt(mt.expense)} <span class="muted" style="font-weight:500">of ${fmt(b.total)}</span></h3>
          <p class="${left < 0 ? "ex" : "muted"}" style="margin:6px 0 14px">${left >= 0 ? `${fmt(left)} left · you can spend <b>${fmt(Math.floor(left / daysLeft / 100) * 100)}/day</b> for the next ${daysLeft} day${daysLeft > 1 ? "s" : ""}` : `Over budget by ${fmt(-left)}`}</p>`
          : `<div class="em" style="font-size:38px">🎯</div><h3 style="justify-content:center;margin:6px 0">Set a monthly budget</h3><p class="muted" style="margin:0 0 14px">Paisa tracks it every day and tells you how much you can still spend.</p>`}
        <button class="btn ${b.total ? "" : "pri"}" id="setTotal">${b.total ? "Change monthly budget" : "Set monthly budget"}</button></div>
      <div class="sec-t">Category limits</div>
      ${catRows.length ? `<div class="list">${catRows.map(r => { const c = Store.cat(r.id), ratio = r.spent / r.lim;
        return `<button class="row" data-bc="${esc(r.id)}"><span class="bub" style="${tint(c.color)}">${c.emoji}</span><span class="mid"><div style="display:flex;justify-content:space-between"><span class="t">${esc(c.name)}</span><span class="num tiny" style="color:var(--text)">${fmt(r.spent)} / ${fmt(r.lim)}</span></div>
          <div class="bar"><i style="width:${Math.min(100, ratio * 100).toFixed(1)}%;background:${ratio > 1 ? "var(--ex)" : ratio > 0.85 ? "var(--warn)" : "var(--in)"}"></i></div>
          <div class="s" style="margin-top:4px">${ratio > 1 ? `<span class="ex">Over by ${fmt(r.spent - r.lim)}</span>` : `${fmt(r.lim - r.spent)} left`}</div></span></button>`; }).join("")}</div>` : `<p class="tiny" style="margin:0 4px">Cap individual categories like Food or Shopping.</p>`}
      <button class="btn block" id="addCat" style="margin-top:12px">${icon("plus")} Add category limit</button>
      ${unbudgeted.length ? `<div class="sec-t">Spending without a limit</div><div class="card">${unbudgeted.slice(0, 8).map(([id, v]) => `<div class="kv"><span>${Store.cat(id).emoji} ${esc(Store.cat(id).name)}</span><span class="num">${fmt(v)}</span></div>`).join("")}</div>` : ""}`;
    $("#setTotal").onclick = () => editBudget("total");
    $("#addCat").onclick = () => pickCategory(id => editBudget(id), "expense");
    $$("[data-bc]").forEach(b2 => b2.onclick = () => editBudget(b2.dataset.bc));
  }
  function editBudget(key) {
    const cur0 = key === "total" ? Store.budgets.total : Store.budgets.cats[key] || 0;
    const c = key === "total" ? null : Store.cat(key);
    const avg = (() => { const t = today(), p = C.custom(C.addMonths(C.period("month", t).from, -3), C.addDays(C.period("month", t).from, -1));
      const list = Store.txns.filter(x => x.type === "expense" && C.inRange(x.date, p) && (key === "total" || x.category === key));
      return Math.round(list.reduce((a, x) => a + x.amount, 0) / 300) * 100; })();
    openSheet(`<h2>${c ? `${c.emoji} ${esc(c.name)} limit` : "Monthly budget"}</h2>
      <div class="amt-in"><span class="cur">${esc(symbol())}</span><input id="bv" inputmode="decimal" placeholder="0" value="${cur0 ? C.plain(cur0) : ""}"></div>
      <p class="tiny">${avg ? `Your average over the last 3 months: <b>${fmt(avg)}</b>/month` : "Per calendar month. Resets on the 1st."}</p>
      <div class="sticky-save">${cur0 ? `<button class="btn danger" id="bclr">Remove</button>` : ""}<button class="btn pri block" id="bsave">Save</button></div>`);
    setTimeout(() => $("#bv", sheet)?.focus(), 260);
    $("#bsave", sheet).onclick = async () => { const v = C.toPaise($("#bv", sheet).value); if (!(v > 0)) return toast("Enter an amount"); await Store.setBudget(key, v); closeSheet(); route(); toast("Budget saved"); };
    $("#bclr", sheet) && ($("#bclr", sheet).onclick = async () => { await Store.setBudget(key, 0); closeSheet(); route(); });
  }

  // ---------- More ----------
  function more(sub) {
    if (sub === "categories") return categories();
    if (sub === "recurring") return recurring();
    const s = Store.settings;
    setTop("More", "Settings, data & backup");
    const item = (id, ic, title, desc, right = icon("right").replace("<svg", '<svg class="chev"')) => `<button class="row" id="${id}"><span class="bub" style="background:var(--s2)">${ic}</span><span class="mid"><div class="t">${title}</div>${desc ? `<div class="s">${desc}</div>` : ""}</span>${right}</button>`;
    main.innerHTML = `<div class="sec-t">You</div><div class="list">
        ${item("mName", "🙂", "Your name", esc(s.name || "Shown on the home greeting"))}
        ${item("mCur", "💱", "Currency", esc(s.currency))}
        ${item("mWeek", "📅", "Week starts on", s.weekStart === 1 ? "Monday" : "Sunday")}</div>
      <div class="sec-t">Appearance</div><div class="card" style="padding:12px"><div class="seg">${[["dark", "Dark"], ["light", "Light"], ["system", "System"]].map(([k, l]) => `<button data-th="${k}" class="${s.theme === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="sec-t">Organise</div><div class="list">
        ${item("mCats", "🏷️", "Categories", `${Store.cats("expense").length} spending · ${Store.cats("income").length} earning`)}
        ${item("mRec", "🔁", "Recurring entries", Store.rules.length ? `${Store.rules.length} active` : "Salary, rent, SIPs, subscriptions")}
        ${item("mBud", "🎯", "Budgets", Store.budgets.total ? fmt(Store.budgets.total) + " / month" : "Not set")}</div>
      <div class="sec-t">Privacy</div><div class="list">${item("mPin", "🔒", "App lock", s.pin ? "PIN is on · locks when you leave the app" : "Off · ask for a 4-digit PIN on open")}</div>
      <div class="sec-t">Your data</div><div class="list">
        ${item("mExp", "💾", "Export backup", "Save to Drive, WhatsApp or Files")}
        ${item("mImp", "📂", "Restore backup", "Replaces what's on this phone")}
        ${item("mCsv", "📄", "Export all as CSV", "Open in Excel or Google Sheets")}</div>
      <input type="file" id="impFile" accept="application/json,.json" hidden>
      <button class="btn block danger" id="mReset" style="margin-top:18px">Erase all data</button>
      <p class="tiny" style="text-align:center;margin-top:16px">Paisa · private finance tracker · data stays on this device<br>${Store.txns.length} entries stored</p>`;
    $$("[data-th]").forEach(b => b.onclick = () => { setTheme(b.dataset.th); more(); });
    $("#mName").onclick = () => textPrompt("Your name", s.name, async v => { await Store.setSetting("name", v.slice(0, 24)); more(); });
    $("#mCur").onclick = () => {
      const list = [["INR", "Indian rupee"], ["USD", "US dollar"], ["EUR", "Euro"], ["GBP", "British pound"], ["AED", "UAE dirham"], ["SGD", "Singapore dollar"], ["AUD", "Australian dollar"], ["CAD", "Canadian dollar"], ["JPY", "Japanese yen"]];
      openSheet(`<h2>Currency</h2><p class="tiny" style="margin-top:-6px">Changes the symbol only; amounts aren't converted.</p><div class="list">${list.map(([k, l]) => `<button class="row" data-cu="${k}"><span class="mid"><div class="t">${k}</div><div class="s">${l}</div></span>${s.currency === k ? "✓" : ""}</button>`).join("")}</div>`);
      $$("[data-cu]", sheet).forEach(b => b.onclick = async () => { await Store.setSetting("currency", b.dataset.cu); closeSheet(); more(); });
    };
    $("#mWeek").onclick = async () => { await Store.setSetting("weekStart", s.weekStart === 1 ? 0 : 1); rp.p = null; more(); };
    $("#mCats").onclick = () => location.hash = "#/more/categories";
    $("#mRec").onclick = () => location.hash = "#/more/recurring";
    $("#mBud").onclick = () => location.hash = "#/budgets";
    $("#mPin").onclick = () => {
      if (!s.pin) return setPin();
      openSheet(`<h2>App lock</h2><div class="grid2"><button class="btn" id="pChange">Change PIN</button><button class="btn danger" id="pOff">Turn off</button></div>`);
      $("#pChange", sheet).onclick = () => { closeSheet(); setTimeout(setPin, 240); };
      $("#pOff", sheet).onclick = async () => { await Store.setSetting("pin", null); closeSheet(); more(); toast("App lock off"); };
    };
    $("#mExp").onclick = exportBackup;
    $("#mImp").onclick = () => $("#impFile").click();
    $("#impFile").onchange = async e => { const f = e.target.files[0]; if (!f) return;
      if (Store.txns.length && !confirm(`Replace the ${Store.txns.length} entries on this phone with the backup?`)) return;
      try { const n = await Store.importAll(await f.text()); applyTheme(); toast(`Restored ${n} entries`); route(); } catch (err) { toast(err.message || "Restore failed"); } };
    $("#mCsv").onclick = () => exportCSV(Store.txns, "paisa-all.csv");
    $("#mReset").onclick = async () => { if (confirm("Erase every entry, budget and setting? Export a backup first if you might need it.") && confirm("This can't be undone. Erase everything?")) { await Store.wipe(); applyTheme(); rp.p = null; location.hash = "#/"; route(); toast("All data erased"); } };
  }
  function textPrompt(title, value, cb) {
    openSheet(`<h2>${esc(title)}</h2><input class="inp" id="tp" value="${esc(value || "")}" maxlength="24"><div class="sticky-save"><button class="btn pri block" id="tpok">Save</button></div>`);
    setTimeout(() => $("#tp", sheet)?.focus(), 260);
    $("#tpok", sheet).onclick = () => { const v = $("#tp", sheet).value.trim(); closeSheet(); cb(v); };
  }

  let catType = "expense";
  function categories() {
    setTop("Categories", "Tap to edit", `<button class="ib" onclick="history.back()" aria-label="Back">${icon("left")}</button>`);
    const all = Store.meta.categories.filter(c => c.type === catType);
    main.innerHTML = `<div class="seg type" style="margin-bottom:14px"><button data-ct="expense" class="${catType === "expense" ? "on ex" : ""}">Spending</button><button data-ct="income" class="${catType === "income" ? "on in" : ""}">Earning</button></div>
      <div class="list">${all.map(c => `<button class="row" data-ce="${c.id}" style="${c.hidden ? "opacity:.45" : ""}"><span class="bub" style="${tint(c.color)}">${c.emoji}</span><span class="mid"><div class="t">${esc(c.name)}</div>${c.hidden ? `<div class="s">Hidden</div>` : ""}</span><span class="dot" style="background:${c.color}"></span></button>`).join("")}</div>
      <button class="btn block pri" id="newCat" style="margin-top:14px">${icon("plus")} New category</button>`;
    $$("[data-ct]").forEach(b => b.onclick = () => { catType = b.dataset.ct; categories(); });
    $$("[data-ce]").forEach(b => b.onclick = () => editCategory(Store.cat(b.dataset.ce)));
    $("#newCat").onclick = () => editCategory({ type: catType, name: "", emoji: "📦", color: "#8b7bff" });
  }
  function editCategory(c) {
    const colors = ["#f97362", "#f5a524", "#facc15", "#4ade80", "#34d399", "#2dd4bf", "#22d3ee", "#38bdf8", "#60a5fa", "#818cf8", "#8b7bff", "#c084fc", "#e879f9", "#f472b6", "#fb7185", "#94a3b8"];
    let color = c.color;
    openSheet(`<h2>${c.id ? "Edit category" : "New category"}</h2>
      <div style="display:flex;gap:10px"><label class="field" style="width:80px"><span>Emoji</span><input class="inp" id="ce" value="${esc(c.emoji)}" maxlength="4" style="text-align:center;font-size:20px;padding:9px"></label>
      <label class="field" style="flex:1"><span>Name</span><input class="inp" id="cn" value="${esc(c.name)}" maxlength="30" placeholder="e.g. Gym"></label></div>
      <div class="field"><span>Colour</span><div style="display:flex;flex-wrap:wrap;gap:10px">${colors.map(x => `<button data-col="${x}" style="width:32px;height:32px;border-radius:10px;background:${x};outline:${x === color ? "3px solid var(--text)" : "none"};outline-offset:2px"></button>`).join("")}</div></div>
      <div class="sticky-save">${c.id ? `<button class="btn" id="chide">${c.hidden ? "Show" : "Hide"}</button>` : ""}<button class="btn pri block" id="csave">Save</button></div>
      ${c.id ? `<p class="tiny">Hiding removes it from the picker; past entries keep it.</p>` : ""}`);
    $$("[data-col]", sheet).forEach(b => b.onclick = () => { color = b.dataset.col; $$("[data-col]", sheet).forEach(x => x.style.outline = x === b ? "3px solid var(--text)" : "none"); });
    $("#csave", sheet).onclick = async () => { try { await Store.saveCategory({ ...c, name: $("#cn", sheet).value, emoji: $("#ce", sheet).value.trim() || "📦", color }); closeSheet(); categories(); } catch (e) { toast(e.message); } };
    $("#chide", sheet) && ($("#chide", sheet).onclick = async () => { await Store.hideCategory(c.id, !c.hidden); closeSheet(); categories(); });
  }
  function recurring() {
    setTop("Recurring", "Added automatically when due", `<button class="ib" onclick="history.back()" aria-label="Back">${icon("left")}</button>`);
    const every = { day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" };
    main.innerHTML = Store.rules.length ? `<div class="list">${Store.rules.map(r => { const c = Store.cat(r.template.category), inc = r.template.type === "income";
      return `<div class="row"><span class="bub" style="${tint(c.color)}">${c.emoji}</span><span class="mid"><div class="t">${esc(r.template.note || c.name)}</div><div class="s">${every[r.every]} · next ${C.shortDate(r.next, true)}</div></div>
        <span class="amt ${inc ? "in" : ""}">${inc ? "+" : "−"}${fmt(r.template.amount)}</span><button class="ib" data-rr="${r.id}" aria-label="Stop" style="margin-left:6px;color:var(--ex)">${icon("trash")}</button></div>`; }).join("")}</div>
      <p class="tiny" style="margin:10px 4px">Stopping a rule keeps the entries it already added.</p>`
      : `<div class="card empty"><div class="em">🔁</div><h3>No recurring entries</h3><p>When adding an entry, choose Repeat → Monthly for salary, rent, EMIs, SIPs or subscriptions.</p><button class="btn pri" id="nr" style="margin-top:10px">${icon("plus")} Add one</button></div>`;
    $$("[data-rr]").forEach(b => b.onclick = async () => { if (confirm("Stop this recurring entry? Past entries stay.")) { await Store.removeRule(b.dataset.rr); recurring(); toast("Stopped"); } });
    $("#nr") && ($("#nr").onclick = () => openTx(null));
  }

  // ---------- Export ----------
  async function shareFile(text, name, mime, title) {
    const cap = window.Capacitor;
    if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem && cap.Plugins?.Share) {
      try { const r = await cap.Plugins.Filesystem.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" }); await cap.Plugins.Share.share({ title, url: r.uri }); return; }
      catch (e) { if (/cancel/i.test(e?.message || "")) return; }
    }
    const file = new File([text], name, { type: mime });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title }); return; } catch (e) { if (e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const exportBackup = () => shareFile(Store.exportAll(), `paisa-backup-${today()}.json`, "application/json", "Paisa backup");
  function exportCSV(list, name) {
    if (!list.length) return toast("Nothing to export");
    shareFile("﻿" + C.toCSV(list, id => Store.cat(id).name, id => Store.method(id).name), name, "text/csv", "Paisa export");
  }

  // ---------- Theme ----------
  function applyTheme() {
    const t = Store.settings.theme;
    const eff = t === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : t;
    document.documentElement.dataset.theme = eff;
    $('meta[name="theme-color"]').content = eff === "light" ? "#f4f5f9" : "#0a0c11";
    try { localStorage.setItem("paisa.theme", t); } catch {}
  }
  async function setTheme(t) { await Store.setSetting("theme", t); applyTheme(); }
  matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", () => Store.settings.theme === "system" && applyTheme());

  // ---------- App lock (4-digit PIN, SHA-256 with a per-device salt) ----------
  // This is a privacy screen for a shared phone, not encryption: the data itself stays in app storage.
  const hash = async (pin, salt) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pin)))].map(b => b.toString(16).padStart(2, "0")).join("");
  function keypad(el, title, onDone, extra = "") {
    let v = "";
    el.innerHTML = `<img class="logo" src="icons/icon.svg" alt=""><h2>${esc(title)}</h2><div class="dots">${"<i></i>".repeat(4)}</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join("")}<button class="ghost" data-x="extra">${extra}</button><button data-n="0">0</button><button class="ghost" data-x="del">⌫</button></div>`;
    const dots = $(".dots", el), paint = () => $$("i", dots).forEach((d, i) => d.classList.toggle("f", i < v.length));
    const fail = () => { dots.classList.remove("err"); void dots.offsetWidth; dots.classList.add("err"); navigator.vibrate?.(80); v = ""; paint(); };
    $$("[data-n]", el).forEach(b => b.onclick = async () => { if (v.length >= 4) return; v += b.dataset.n; paint(); if (v.length === 4) { const ok = await onDone(v); if (ok === false) setTimeout(fail, 120); } });
    $('[data-x="del"]', el).onclick = () => { v = v.slice(0, -1); paint(); };
    return $('[data-x="extra"]', el);
  }
  let lockMode = null; // "unlock" while the PIN gate is up, "set" while choosing a PIN
  const hideLock = () => { const el = $("#lock"); el.hidden = true; el.innerHTML = ""; lockMode = null; };
  function lockNow() {
    const pin = Store.settings.pin; if (!pin) return;
    const el = $("#lock"); el.hidden = false; lockMode = "unlock"; closeSheet();
    const forgot = keypad(el, "Enter PIN", async v => { if (await hash(v, pin.salt) === pin.hash) { hideLock(); return true; } return false; }, "Forgot?");
    forgot.onclick = async () => {
      if (confirm("The PIN can't be recovered. You can erase all data on this phone and start fresh (restore from a backup afterwards). Erase everything?")) {
        await Store.wipe(); applyTheme(); hideLock(); location.hash = "#/"; route(); toast("Data erased · PIN removed");
      }
    };
  }
  function setPin() {
    const el = $("#lock"); el.hidden = false; lockMode = "set";
    let first = null;
    const step = () => {
      const cancel = keypad(el, first ? "Confirm PIN" : "Choose a 4-digit PIN", async v => {
        if (!first) { first = v; step(); return true; }
        if (v !== first) { first = null; toast("PINs didn't match. Try again."); step(); return true; }
        const salt = crypto.getRandomValues(new Uint32Array(2)).join("-");
        await Store.setSetting("pin", { salt, hash: await hash(v, salt) });
        hideLock(); route(); toast("App lock on"); return true;
      }, "Cancel");
      cancel.onclick = hideLock;
    };
    step();
  }
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenAt = Date.now();
    else {
      if (hiddenAt && Date.now() - hiddenAt > 30000 && Store.settings.pin && !lockMode) lockNow();
      if (hiddenAt && C.dkey(new Date(hiddenAt)) !== today()) Store.runRecurring().then(route); // new day: add due recurring entries, refresh "Today"
    }
  });

  // ---------- Router ----------
  const NAV = [["#/", "home", "Home"], ["#/tx", "list", "Activity"], ["#/reports", "chart", "Reports"], ["#/budgets", "target", "Budgets"], ["#/more", "more", "More"]];
  $("#nav").innerHTML = NAV.map(([h, ic, l]) => `<a href="${h}" data-nav="${h}">${icon(ic)}<span>${l}</span></a>`).join("");
  $("#fab").innerHTML = icon("plus");
  $("#fab").onclick = () => openTx(null, location.hash === "#/tx" && tf.type === "income" ? { type: "income" } : {});
  function route() {
    closeSheet();
    const parts = (location.hash.slice(2) || "").split("/");
    const topNav = "#/" + (parts[0] || "");
    $$("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === (NAV.some(n => n[0] === topNav) ? topNav : "#/")));
    $("#fab").classList.toggle("hide", parts[0] === "more" || parts[0] === "budgets");
    switch (parts[0]) {
      case "tx": activity(); break;
      case "reports": reports(); break;
      case "budgets": budgets(); break;
      case "more": more(parts[1]); break;
      default: home();
    }
    window.scrollTo(0, 0);
  }
  addEventListener("hashchange", route);

  window.Capacitor?.Plugins?.App?.addListener("backButton", () => {
    if (lockMode === "unlock") return window.Capacitor.Plugins.App.exitApp();
    if (lockMode === "set") return hideLock();
    if (!sheet.hidden) return closeSheet();
    if (location.hash && location.hash !== "#/") history.back(); else window.Capacitor.Plugins.App.exitApp();
  });

  Store.init().then(n => {
    applyTheme(); route();
    if (Store.settings.pin) lockNow();
    if (n) toast(`${n} recurring entr${n === 1 ? "y" : "ies"} added`);
  }).catch(e => { main.innerHTML = `<div class="card empty"><h3>Couldn't open storage</h3><p>${esc(e.message)}</p></div>`; });
})();
