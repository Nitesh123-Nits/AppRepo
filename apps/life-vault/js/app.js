// Life Vault UI. Hash routes: #/ home · #/vault · #/timeline · #/insights · #/item/<id> · #/settings · #/archive
(() => {
  const C = Core, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const today = () => C.dkey();
  const VERSION = "1.0";
  // Launch edition: every feature is on. Limits are defined here so a paid tier can be switched on later in one place.
  const Plus = { launch: true, free: { items: 15, photos: 1 }, can(feature, n = 0) { return this.launch || n < (this.free[feature] ?? Infinity); } };
  const MAX_PHOTOS = 8;

  const P = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>', vault: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', chart: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', left: '<path d="M15 5l-7 7 7 7"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', check: '<path d="M5 12l5 5 9-10"/>',
    bell: '<path d="M6 17v-6a6 6 0 0112 0v6l2 2H4z"/><path d="M10 21h4"/>', down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="14" r="3.5"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/>', refresh: '<path d="M20 11a8 8 0 00-14-4L4 9M4 4v5h5M4 13a8 8 0 0014 4l2-2M20 20v-5h-5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', up: '<path d="M12 20V9M7 13l5-5 5 5M5 4h14"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
  };
  const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

  const main = $("#main"), topEl = $("#top"), nav = $("#nav"), fab = $("#fab"), sheet = $("#sheet"), scrim = $("#scrim"), toastEl = $("#toast"), lockEl = $("#lock");
  let urls = [];
  const vf = { q: "", cat: "all", state: "all" };

  // ---------- Shell ----------
  const NAV = [["", "Home", "home"], ["vault", "Vault", "vault"], ["timeline", "Timeline", "cal"], ["insights", "Insights", "chart"]];
  function setTop(title, sub, right = "", back = false) {
    topEl.innerHTML = `${back ? `<button class="ib" id="back" aria-label="Back">${icon("left")}</button>` : ""}<h1>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ""}</h1>${right}`;
    if (back) $("#back").onclick = () => (history.length > 1 ? history.back() : (location.hash = "#/"));
  }
  const gearBtn = `<a class="ib" href="#/settings" aria-label="Settings">${icon("gear")}</a>`;
  function setNav(on) {
    nav.hidden = on == null; fab.hidden = on == null;
    nav.innerHTML = NAV.map(([h, l, i]) => `<a href="#/${h}" class="${h === on ? "on" : ""}" aria-label="${l}">${icon(i)}<span>${l}</span></a>`).join("");
  }
  fab.innerHTML = icon("plus"); fab.onclick = () => openItem();
  let toastT;
  function toast(msg, act) {
    toastEl.innerHTML = `<span>${esc(msg)}</span>${act ? `<button>${esc(act.label)}</button>` : ""}`; toastEl.classList.add("show");
    if (act) $("button", toastEl).onclick = () => { toastEl.classList.remove("show"); act.fn(); };
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("show"), act ? 6000 : 2400);
  }
  function openSheet(html, mount) {
    sheet.innerHTML = `<div class="grab"></div>${html}`; sheet.hidden = false; scrim.hidden = false;
    requestAnimationFrame(() => { sheet.classList.add("open"); scrim.classList.add("open"); });
    sheet.scrollTop = 0; mount && mount(sheet);
  }
  function closeSheet() {
    sheet.classList.remove("open"); scrim.classList.remove("open");
    setTimeout(() => { if (!sheet.classList.contains("open")) { sheet.hidden = true; scrim.hidden = true; sheet.innerHTML = ""; } }, 220);
  }
  scrim.onclick = closeSheet;
  addEventListener("keydown", e => { if (e.key === "Escape" && !sheet.hidden) closeSheet(); });

  // ---------- Shared pieces ----------
  const itemHref = id => `#/item/${encodeURIComponent(id)}`;
  function row(it) {
    const t = today(), s = C.status(it, t), c = C.cat(it.cat);
    const sub = [it.provider, it.date ? C.shortDate(it.date, t) : "No date yet", it.months ? C.cycleLabel(it.months) : ""].filter(Boolean).join(" · ");
    return `<a class="row" href="${itemHref(it.id)}"><span class="bub" style="--c:${c.color}">${c.emoji}</span><span class="mid"><span class="t">${esc(it.name)}</span><span class="s">${esc(sub)}</span></span>
      <span class="end"><span class="pill ${s.key}">${s.key === "none" ? "Set date" : C.rel(s.days)}</span>${it.cost ? `<span class="amt">${C.compact(it.cost)}</span>` : ""}</span></a>`;
  }
  const empty = (em, h, p, btn = "") => `<div class="card empty"><div class="em">${em}</div><h3>${h}</h3><p>${p}</p>${btn}</div>`;
  const packsGrid = () => `<div class="packs">${C.PACKS.map(p => `<button class="pack" data-pack="${p.id}"><span class="pe">${p.emoji}</span><b>${esc(p.name)}</b><span>${esc(p.blurb)}</span></button>`).join("")}</div>`;
  const bindPacks = root => $$("[data-pack]", root).forEach(b => b.onclick = () => openPack(b.dataset.pack));
  const statusColor = k => ({ overdue: "var(--bad)", urgent: "var(--hot)", soon: "var(--warn)", upcoming: "var(--info)", ok: "var(--good)", none: "var(--faint)" }[k]);

  // ---------- Home ----------
  function home() {
    const t = today(), items = Store.items, n = C.counts(items, t), sc = C.score(items, t), h = new Date().getHours();
    const name = Store.settings.name.trim().split(/\s+/)[0];
    setTop(`${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}${name ? ", " + esc(name) : ""}`, new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }), gearBtn);
    setNav("");
    if (!n.total) {
      main.innerHTML = `<div class="card hero welcome"><div class="shield">${icon("vault")}</div><h2>Never miss a renewal again</h2>
        <p>Insurance, vehicle papers, warranties, subscriptions and bills: one private vault that warns you before anything lapses. No account. Nothing leaves your phone.</p></div>
        <h3 class="sec">Start with a pack</h3>${packsGrid()}<button class="btn ghost wide" id="own">${icon("plus")} Add your own item</button>`;
      fab.hidden = true; bindPacks(main); $("#own").onclick = () => openItem(); return;
    }
    const attn = C.live(items).filter(i => C.needsAttention(i, t)).sort(C.byDate), soon = C.upcoming(items, t, 90).filter(i => !attn.includes(i));
    const nextUp = C.live(items).filter(i => i.date && i.date >= t).sort(C.byDate)[0];
    const head = n.overdue ? `${n.overdue} overdue` : n.urgent ? `${n.urgent} due this week` : n.soon ? `${n.soon} due this month` : "You're covered";
    const subline = n.overdue ? "Renew these first to stay protected." : nextUp ? `Next up: ${esc(nextUp.name)} ${C.rel(C.daysBetween(t, nextUp.date))}.` : "Add due dates to start getting reminders.";
    const col = n.overdue ? "var(--bad)" : n.urgent ? "var(--hot)" : n.soon ? "var(--warn)" : "var(--good)";
    const due30 = C.live(items).filter(i => i.cost && i.date && C.daysBetween(t, i.date) <= 30).reduce((s, i) => s + i.cost, 0), tot = C.totals(items);
    const undated = C.live(items).filter(i => !i.date);
    main.innerHTML = `<div class="card hero"><div class="score"><div class="ringbox">${Charts.ring(sc, col)}<div class="rn"><b class="num">${sc}</b><span>health</span></div></div>
        <div class="hl"><h2>${head}</h2><p>${subline}</p></div></div>
      <div class="chips3">${[["overdue", "Overdue", n.overdue], ["urgent", "This week", n.urgent], ["soon", "This month", n.soon]].map(([k, l, v]) => `<a href="#/vault" data-st="${k}" class="mini ${v ? k : ""}"><b class="num">${v}</b><span>${l}</span></a>`).join("")}</div></div>
      ${undated.length ? `<button class="card nudge" id="setup"><span class="bub" style="--c:var(--brass1)">${icon("cal")}</span><span class="mid"><b>${undated.length} item${undated.length > 1 ? "s" : ""} need a date</b><small>Add them to start getting reminders</small></span>${icon("left").replace("<svg", '<svg style="transform:rotate(180deg)"')}</button>` : ""}
      <div class="two-stats"><div class="card stat"><small>Due in 30 days</small><b class="num">${C.money(due30)}</b></div><div class="card stat"><small>Yearly commitments</small><b class="num">${C.compact(tot.year)}</b></div></div>
      ${attn.length ? `<div class="sec-row"><h3 class="sec">Needs attention</h3><a href="#/vault" data-st="attention">See all</a></div><div class="list">${attn.slice(0, 5).map(row).join("")}</div>` : ""}
      ${soon.length ? `<div class="sec-row"><h3 class="sec">Coming up · 90 days</h3><a href="#/timeline">Timeline</a></div><div class="list">${soon.slice(0, 5).map(row).join("")}</div>` : ""}
      ${n.total < 4 ? `<h3 class="sec">Add more in one tap</h3>${packsGrid()}` : ""}`;
    $$("[data-st]", main).forEach(a => a.addEventListener("click", () => { vf.state = a.dataset.st === "attention" ? "attention" : a.dataset.st; vf.cat = "all"; vf.q = ""; }));
    $("#setup") && ($("#setup").onclick = setupFlow); bindPacks(main);
  }

  // ---------- Vault ----------
  function vault() {
    const t = today(); setTop("Vault", `${C.live(Store.items).length} tracked`, gearBtn); setNav("vault");
    main.innerHTML = `<div class="search">${icon("search")}<input id="q" type="search" placeholder="Search name, provider, policy no." value="${esc(vf.q)}" autocomplete="off"></div>
      <div class="chips scroll" id="cats"><button data-c="all" class="${vf.cat === "all" ? "on" : ""}">All</button>${C.CATS.map(c => `<button data-c="${c.id}" class="${vf.cat === c.id ? "on" : ""}">${c.emoji} ${c.name}</button>`).join("")}</div>
      <div class="chips scroll sm" id="sts">${[["all", "Any status"], ["attention", "Needs attention"], ["overdue", "Overdue"], ["urgent", "This week"], ["soon", "This month"], ["upcoming", "3 months"], ["none", "No date"]].map(([k, l]) => `<button data-s="${k}" class="${vf.state === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <div id="vl"></div>`;
    const draw = () => {
      const list = C.filter(Store.items, { ...vf, today: t });
      $("#vl").innerHTML = list.length ? `<div class="list">${list.map(row).join("")}</div>` : (Store.items.some(i => !i.archived)
        ? empty("🔍", "Nothing matches", "Try another search or filter.") : empty("🗂️", "Your vault is empty", "Start with a pack or add your first item.", `<button class="btn pri" id="ea">${icon("plus")} Add item</button>`));
      $("#ea") && ($("#ea").onclick = () => openItem());
    };
    $("#q").oninput = e => { vf.q = e.target.value; draw(); };
    $("#cats").onclick = e => { const b = e.target.closest("[data-c]"); if (!b) return; vf.cat = b.dataset.c; $$("#cats button").forEach(x => x.classList.toggle("on", x === b)); draw(); };
    $("#sts").onclick = e => { const b = e.target.closest("[data-s]"); if (!b) return; vf.state = b.dataset.s; $$("#sts button").forEach(x => x.classList.toggle("on", x === b)); draw(); };
    draw(); $("#sts .on")?.scrollIntoView({ inline: "center", block: "nearest" });
  }

  // ---------- Timeline ----------
  function timeline() {
    const t = today(), tl = C.timeline(Store.items, t, 12); setTop("Timeline", "Next 12 months", gearBtn); setNav("timeline");
    const trow = (e, over) => { const d = C.parse(e.date), it = e.item, c = C.cat(it.cat);
      return `<a class="trow ${e.projected ? "proj" : ""}" href="${itemHref(it.id)}"><span class="dbox ${over ? "over" : ""}"><b class="num">${d.getDate()}</b><small>${C.MON[d.getMonth()]}</small></span>
        <span class="mid"><span class="t">${c.emoji} ${esc(it.name)}</span><span class="s">${esc([it.provider, e.projected ? "Repeats" : C.rel(C.daysBetween(t, e.date))].filter(Boolean).join(" · "))}</span></span>${it.cost ? `<span class="amt">${C.compact(it.cost)}</span>` : ""}</a>`; };
    const parts = [];
    if (tl.overdue.length) parts.push(`<h3 class="sec bad">Overdue</h3><div class="list">${tl.overdue.map(e => trow(e, true)).join("")}</div>`);
    for (const m of tl.months) if (m.list.length) parts.push(`<div class="sec-row"><h3 class="sec">${C.MON[+m.key.slice(5) - 1]} ${m.year}</h3>${m.total ? `<span class="tot num">${C.money(m.total)}</span>` : ""}</div><div class="list">${m.list.map(e => trow(e)).join("")}</div>`);
    if (tl.later.length) parts.push(`<h3 class="sec">Later</h3><div class="list">${tl.later.map(e => trow(e)).join("")}</div>`);
    if (tl.none.length) parts.push(`<h3 class="sec">No date yet</h3><div class="list">${tl.none.map(row).join("")}</div>`);
    main.innerHTML = parts.length ? parts.join("") + `<p class="tiny">Faded rows are repeats projected from the last due date.</p>` : empty("📅", "Nothing scheduled", "Items with a due date appear here, month by month.", `<button class="btn pri" id="ea">${icon("plus")} Add item</button>`);
    $("#ea") && ($("#ea").onclick = () => openItem());
  }

  // ---------- Insights ----------
  let selMonth = null;
  function insights() {
    const t = today(), items = Store.items, tot = C.totals(items), fc = C.forecast(items, t, 12); setTop("Insights", "Where the money goes", gearBtn); setNav("insights");
    if (!C.live(items).some(i => i.cost > 0)) { main.innerHTML = empty("📊", "Add amounts to see insights", "Enter what each renewal costs and Life Vault will forecast the next 12 months and show your yearly commitments.", `<button class="btn pri" id="ea">${icon("plus")} Add item</button>`); $("#ea").onclick = () => openItem(); return; }
    const cats = C.byCategory(items), yearTotal = cats.reduce((s, c) => s + c.value, 0);
    if (!fc.some(m => m.key === selMonth)) selMonth = (fc.find(m => m.total) || fc[0]).key;
    const subs = C.live(items).filter(i => i.cat === "subscription" && C.annualCost(i)).sort((a, b) => C.annualCost(b) - C.annualCost(a));
    const top = C.live(items).filter(i => C.annualCost(i)).sort((a, b) => C.annualCost(b) - C.annualCost(a)).slice(0, 5);
    main.innerHTML = `<div class="two-stats"><div class="card stat"><small>Yearly commitments</small><b class="num">${C.money(tot.year)}</b></div><div class="card stat"><small>Per month, averaged</small><b class="num">${C.money(Math.round(tot.month / 100) * 100)}</b></div></div>
      <div class="card"><div class="sec-row tight"><h3 class="sec">Next 12 months</h3><span class="tot num">${C.compact(fc.reduce((s, m) => s + m.total, 0))}</span></div><div id="bars">${Charts.bars(fc, { selected: selMonth, fmt: C.compact })}</div><div id="mlist"></div></div>
      ${cats.length ? `<div class="card"><h3 class="sec">By category · per year</h3><div class="donut">${Charts.donut(cats.map(c => ({ value: c.value, color: C.cat(c.id).color })), C.compact(yearTotal), "per year")}
        <ul class="legend">${cats.map(c => `<li><i style="background:${C.cat(c.id).color}"></i><span>${C.cat(c.id).name}</span><b class="num">${Math.round(100 * c.value / yearTotal)}%</b></li>`).join("")}</ul></div></div>` : ""}
      ${subs.length ? `<div class="card"><h3 class="sec">Subscription audit</h3><p class="tiny" style="margin:-2px 0 10px">${C.money(tot.subsMonth)} a month · ${C.money(tot.subsYear)} a year. Cancel what you don't use before the next charge.</p>
        ${subs.map(i => `<a class="mrow" href="${itemHref(i.id)}"><span>${C.cat(i.cat).emoji} ${esc(i.name)}</span><b class="num">${C.money(C.annualCost(i))}<small>/yr</small></b></a>`).join("")}</div>` : ""}
      <div class="card"><h3 class="sec">Biggest commitments</h3>${top.map(i => `<a class="mrow" href="${itemHref(i.id)}"><span>${C.cat(i.cat).emoji} ${esc(i.name)}</span><b class="num">${C.money(C.annualCost(i))}<small>/yr</small></b></a>`).join("")}</div>`;
    const drawList = () => {
      const m = fc.find(x => x.key === selMonth), late = m === fc[0] ? m.list.filter(e => e.date < t).reduce((a, e) => a + e.cost, 0) : 0; $("#bars").innerHTML = Charts.bars(fc, { selected: selMonth, fmt: C.compact }); bindBars();
      $("#mlist").innerHTML = `<div class="mhead"><b>${C.MON[+m.key.slice(5) - 1]} ${m.year}</b><span class="num">${C.money(m.total)}</span></div>${late ? `<p class="tiny" style="margin:0 0 4px">Includes ${C.money(late)} already overdue.</p>` : ""}` +
        (m.list.length ? m.list.sort((a, b) => b.cost - a.cost).map(e => `<a class="mrow" href="${itemHref(e.id)}"><span>${C.cat(e.cat).emoji} ${esc(e.name)}<small>${C.shortDate(e.date, t)}</small></span><b class="num">${C.money(e.cost)}</b></a>`).join("") : `<p class="tiny">Nothing with an amount is due this month.</p>`);
    };
    const bindBars = () => $$("[data-bar]", main).forEach(g => { const pick = () => { selMonth = g.dataset.bar; drawList(); }; g.onclick = pick; g.onkeydown = e => (e.key === "Enter" || e.key === " ") && pick(); });
    drawList();
  }

  // ---------- Item detail ----------
  async function item(id) {
    const it = Store.get(id), t = today();
    if (!it) { setTop("Not found", "", "", true); setNav(null); main.innerHTML = empty("🤷", "Item not found", "It may have been deleted."); return; }
    const s = C.status(it, t), c = C.cat(it.cat), docsDone = it.docs.filter(d => d.done).length;
    setTop(it.name, c.name, `<button class="ib" id="ed" aria-label="Edit">${icon("edit")}</button>`, true); setNav(null);
    const facts = [["Provider", it.provider], ["Reference", it.ref && `<button class="lnk" id="cp">${esc(it.ref)} ${icon("copy")}</button>`], ["Repeats", C.cycleLabel(it.months)],
      ["Amount", it.cost && C.money(it.cost)], ["Yearly cost", C.annualCost(it) && C.money(C.annualCost(it))],
      ["Purchased", it.buy && C.longDate(it.buy)], ["Warranty", it.wm && `${it.wm} months`], ["Auto-renews", it.auto && "Yes — check the charge date"],
      ["Reminders", it.date && it.remind.map(n => (n ? `${n}d` : "on the day")).join(" · ")]].filter(f => f[1]);
    main.innerHTML = `<div class="card dhero st-${s.key}"><div class="dnum"><b class="num">${s.days == null ? "—" : Math.abs(s.days)}</b><span>${s.days == null ? "no date" : s.days < 0 ? "days overdue" : s.days === 0 ? "due today" : s.days === 1 ? "day left" : "days left"}</span></div>
        <div class="dside"><div class="pill ${s.key}">${C.STATUS_LABEL[s.key]}</div><h2>${it.date ? C.longDate(it.date) : "Add a date to get reminders"}</h2>${it.months && it.date ? `<p>Then every ${it.months === 1 ? "month" : it.months === 12 ? "year" : C.cycleLabel(it.months).toLowerCase()}</p>` : ""}</div></div>
      <div class="actions"><button class="btn pri" id="rn">${icon("refresh")} ${it.date ? "Mark renewed" : "Set date"}</button><button class="btn ghost" id="ics">${icon("bell")} Calendar</button></div>
      ${facts.length ? `<div class="card facts">${facts.map(([k, v]) => `<div><span>${k}</span><b>${typeof v === "string" && v.startsWith("<button") ? v : esc(v)}</b></div>`).join("")}</div>` : ""}
      <div class="card"><div class="sec-row tight"><h3 class="sec">Keep ready</h3>${it.docs.length ? `<span class="tot">${docsDone}/${it.docs.length}</span>` : ""}</div>
        ${it.docs.length ? `<div class="bar"><i style="width:${100 * docsDone / it.docs.length}%"></i></div>` : `<p class="tiny" style="margin:0 0 8px">List the papers you'll need at renewal time.</p>`}
        <ul class="docs">${it.docs.map((d, i) => `<li><label class="ck"><input type="checkbox" data-d="${i}" ${d.done ? "checked" : ""}><span>${esc(d.t)}</span></label><button class="x" data-dx="${i}" aria-label="Remove">${icon("x")}</button></li>`).join("")}</ul>
        <form class="adddoc" id="ad"><input id="adt" placeholder="Add a document…" maxlength="120" autocomplete="off"><button class="ib" aria-label="Add">${icon("plus")}</button></form></div>
      <div class="card"><div class="sec-row tight"><h3 class="sec">Photos</h3><span class="tot" id="pc"></span></div><div class="photos" id="ph"></div>${Store.canPics() ? "" : `<p class="tiny">Photos need a browser with IndexedDB.</p>`}</div>
      ${it.notes ? `<div class="card"><h3 class="sec">Notes</h3><p class="notes">${esc(it.notes)}</p></div>` : ""}
      ${it.history.length ? `<div class="card"><h3 class="sec">History</h3>${it.history.map(h => `<div class="mrow"><span>Renewed ${C.longDate(h.on)}<small>${h.from ? C.shortDate(h.from) + " → " : ""}${C.shortDate(h.to)}${h.note ? " · " + esc(h.note) : ""}</small></span><b class="num">${h.cost ? C.money(h.cost) : ""}</b></div>`).join("")}</div>` : ""}
      <div class="danger"><button class="btn ghost" id="ar">${icon("archive")} Archive</button><button class="btn ghost bad" id="dl">${icon("trash")} Delete</button></div>`;
    $("#ed").onclick = () => openItem(it.id);
    $("#rn").onclick = () => (it.date ? openRenew(it.id) : openItem(it.id));
    $("#ics").onclick = () => shareFile(C.toICS([it]), `${slug(it.name)}.ics`, "text/calendar", it.name);
    $("#cp") && ($("#cp").onclick = () => { navigator.clipboard?.writeText(it.ref).then(() => toast("Copied"), () => toast("Couldn't copy")); });
    $$("[data-d]", main).forEach(b => b.onchange = async () => { const docs = it.docs.map((d, i) => (i === +b.dataset.d ? { ...d, done: b.checked } : d)); await Store.save({ ...it, docs }); item(id); });
    $$("[data-dx]", main).forEach(b => b.onclick = async () => { await Store.save({ ...it, docs: it.docs.filter((_, i) => i !== +b.dataset.dx) }); item(id); });
    $("#ad").onsubmit = async e => { e.preventDefault(); const v = $("#adt").value.trim(); if (!v) return; await Store.save({ ...it, docs: [...it.docs, { t: v, done: false }] }); item(id); setTimeout(() => $("#adt")?.focus(), 30); };
    $("#ar").onclick = async () => { await Store.save({ ...it, archived: true }); toast("Archived", { label: "Undo", fn: async () => { await Store.save({ ...it, archived: false }); route(); } }); location.hash = "#/vault"; };
    $("#dl").onclick = async () => { if (confirm(`Delete “${it.name}” and its photos? This can't be undone.`)) { await Store.remove(id); toast("Deleted"); location.hash = "#/vault"; } };
    drawPhotos(it);
  }
  async function drawPhotos(it) {
    const box = $("#ph"); if (!box) return;
    urls.forEach(URL.revokeObjectURL); urls = [];
    const list = Store.canPics() ? await Store.pics(it.id) : [];
    if (!$("#ph")) return;
    $("#pc").textContent = list.length ? `${list.length}/${MAX_PHOTOS}` : "";
    box.innerHTML = list.map((p, i) => { const u = URL.createObjectURL(p.blob); urls.push(u); return `<button class="ph" data-p="${i}" style="background-image:url(${u})" aria-label="Open photo ${i + 1}"></button>`; }).join("") +
      (Store.canPics() && list.length < MAX_PHOTOS ? `<button class="ph add" id="addph" aria-label="Add photo">${icon("camera")}<span>Add</span></button>` : "");
    $$("[data-p]", box).forEach(b => b.onclick = () => { const p = list[+b.dataset.p];
      openSheet(`<div class="lb"><img src="${urls[+b.dataset.p]}" alt="Document photo"></div><div class="actions"><button class="btn ghost" id="lx">Close</button><button class="btn ghost bad" id="ld">${icon("trash")} Delete photo</button></div>`, sh => {
        $("#lx", sh).onclick = closeSheet; $("#ld", sh).onclick = async () => { if (confirm("Delete this photo?")) { await Store.removePic(p.id); closeSheet(); drawPhotos(it); } }; }); });
    $("#addph") && ($("#addph").onclick = () => {
      if (!Plus.can("photos", list.length)) return toast("Photo limit reached");
      const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; inp.multiple = true;
      inp.onchange = async () => { let n = list.length, added = 0; for (const f of inp.files) { if (n >= MAX_PHOTOS) { toast(`Up to ${MAX_PHOTOS} photos per item`); break; } try { await Store.addPic(it.id, await shrink(f)); n++; added++; } catch { toast("Couldn't read that photo"); } } if (added) toast(added > 1 ? `${added} photos added` : "Photo added"); drawPhotos(it); };
      inp.click(); });
  }
  async function shrink(file, max = 1600) {
    let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch {
      bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
    }
    const w0 = bmp.width || bmp.naturalWidth, h0 = bmp.height || bmp.naturalHeight, k = Math.min(1, max / Math.max(w0, h0));
    const cv = document.createElement("canvas"); cv.width = Math.round(w0 * k); cv.height = Math.round(h0 * k);
    const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close?.();
    return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.82));
  }
  const slug = s => (s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item");

  // ---------- Add / edit ----------
  const RL = { 90: "3 mo", 60: "2 mo", 30: "1 mo", 15: "15 d", 7: "1 wk", 3: "3 d", 1: "1 d", 0: "On the day" };
  function openItem(id, preset) {
    const old = id ? Store.get(id) : null;
    const it = old || { cat: "other", months: 12, remind: C.DEFAULT_REMIND, ...preset };
    let cat = it.cat, remind = new Set(it.remind || C.DEFAULT_REMIND);
    const custom = it.months && !C.CYCLES.some(c => c[0] === it.months);
    openSheet(`<h2 class="sh">${old ? "Edit item" : "New item"}</h2><form id="f" autocomplete="off">
      <label>Name<input id="fName" required maxlength="120" placeholder="e.g. Car insurance" value="${esc(it.name || "")}"></label>
      <div class="lbl">Category</div><div class="chips wrap" id="fCat">${C.CATS.map(c => `<button type="button" data-c="${c.id}" class="${c.id === cat ? "on" : ""}">${c.emoji} ${c.name}</button>`).join("")}</div>
      <div class="two"><label>Provider<input id="fProv" maxlength="120" placeholder="Optional" value="${esc(it.provider || "")}"></label><label>Policy / reference no.<input id="fRef" maxlength="120" placeholder="Optional" value="${esc(it.ref || "")}"></label></div>
      <div id="dDue"><label>Due / expiry date<input type="date" id="fDate" value="${esc(it.date || "")}"></label></div>
      <div id="dWar" hidden><div class="two"><label>Purchased on<input type="date" id="fBuy" value="${esc(it.buy || "")}"></label><label>Warranty (months)<input id="fWm" inputmode="numeric" placeholder="12" value="${it.wm || ""}"></label></div><div class="hint" id="fWe"></div></div>
      <div class="two"><label>Repeats<select id="fCycle">${C.CYCLES.map(([m, l]) => `<option value="${m}" ${!custom && m === (it.months ?? 12) ? "selected" : ""}>${l}</option>`).join("")}<option value="custom" ${custom ? "selected" : ""}>Custom…</option></select></label>
        <label>Amount (₹)<input id="fCost" inputmode="decimal" placeholder="Optional" value="${it.cost ? C.fromPaise(it.cost) : ""}"></label></div>
      <label id="dCust" ${custom ? "" : "hidden"}>Every how many months?<input id="fCm" inputmode="numeric" value="${custom ? it.months : ""}"></label>
      <div class="lbl">Remind me</div><div class="chips wrap" id="fRem">${C.REMIND.map(n => `<button type="button" data-r="${n}" class="${remind.has(n) ? "on" : ""}">${RL[n]}</button>`).join("")}</div>
      <label class="ck"><input type="checkbox" id="fAuto" ${it.auto ? "checked" : ""}><span>Auto-renews (watch for the charge)</span></label>
      <label>Notes<textarea id="fNotes" rows="2" maxlength="2000" placeholder="Optional">${esc(it.notes || "")}</textarea></label>
      <div class="err" id="fErr"></div><div class="actions"><button type="button" class="btn ghost" id="fX">Cancel</button><button class="btn pri">${old ? "Save" : "Add item"}</button></div></form>`, sh => {
      const warr = () => { const w = cat === "warranty"; $("#dWar", sh).hidden = !w; $("#dDue", sh).hidden = w; if (w) wend(); };
      const wend = () => { const e = C.warrantyEnd($("#fBuy", sh).value, parseInt($("#fWm", sh).value, 10) || 0); $("#fWe", sh).textContent = e ? `Warranty ends ${C.longDate(e)}` : "Enter the purchase date and warranty length"; return e; };
      warr();
      $("#fCat", sh).onclick = e => { const b = e.target.closest("[data-c]"); if (!b) return; cat = b.dataset.c; $$("#fCat button", sh).forEach(x => x.classList.toggle("on", x === b)); warr(); };
      $("#fRem", sh).onclick = e => { const b = e.target.closest("[data-r]"); if (!b) return; const n = +b.dataset.r; remind.has(n) ? remind.delete(n) : remind.add(n); b.classList.toggle("on"); };
      $("#fCycle", sh).onchange = e => { $("#dCust", sh).hidden = e.target.value !== "custom"; };
      $("#fBuy", sh).oninput = $("#fWm", sh).oninput = wend; $("#fX", sh).onclick = closeSheet;
      $("#f", sh).onsubmit = async e => {
        e.preventDefault(); const err = m => { $("#fErr", sh).textContent = m; };
        const name = $("#fName", sh).value.trim(); if (!name) return err("Give it a name");
        const cy = $("#fCycle", sh).value, months = cy === "custom" ? parseInt($("#fCm", sh).value, 10) || 0 : +cy;
        if (cy === "custom" && (months < 1 || months > 600)) return err("Enter 1 to 600 months");
        const rawCost = $("#fCost", sh).value.trim(), cost = C.toPaise(rawCost); if (rawCost && !cost) return err("Amount should be a number, like 12500 or 499.50");
        let date = $("#fDate", sh).value, buy = "", wm = 0;
        if (cat === "warranty") { buy = $("#fBuy", sh).value; wm = parseInt($("#fWm", sh).value, 10) || 0; date = C.warrantyEnd(buy, wm) || (old && old.cat === "warranty" ? old.date : ""); }
        if (date && !C.valid(date)) return err("That date doesn't look right");
        const rem = [...remind].sort((a, b) => b - a);
        const next = { ...(old || { docs: (preset && preset.docs) || [], history: [], archived: false }), name, cat, provider: $("#fProv", sh).value.trim(), ref: $("#fRef", sh).value.trim(), date: date || "", buy, wm,
          anchor: date ? C.parse(date).getDate() : 0, months, cost, remind: rem.length ? rem : C.DEFAULT_REMIND, auto: $("#fAuto", sh).checked, notes: $("#fNotes", sh).value.trim() };
        if (!old && !Plus.can("items", C.live(Store.items).length)) return err("Item limit reached");
        try { const saved = await Store.save(next); closeSheet(); toast(old ? "Saved" : "Added to your vault"); if (!old) location.hash = itemHref(saved.id); else route(); }
        catch (x) { err(x.message || "Couldn't save"); }
      };
      if (!old) setTimeout(() => $("#fName", sh).focus(), 280);
    });
  }

  function openRenew(id) {
    const it = Store.get(id), t = today(), suggested = C.nextDue(it, t);
    openSheet(`<h2 class="sh">Mark “${esc(it.name)}” renewed</h2><form id="f"><div class="hint">Currently due ${C.longDate(it.date)}</div>
      <label>New due date<input type="date" id="rDate" value="${esc(suggested)}" required></label>
      <label>Amount paid (₹)<input id="rCost" inputmode="decimal" placeholder="Optional" value="${it.cost ? C.fromPaise(it.cost) : ""}"></label>
      <label>Note<input id="rNote" maxlength="200" placeholder="e.g. Paid via UPI, new policy no. 1234"></label>
      <div class="err" id="rErr"></div><div class="actions"><button type="button" class="btn ghost" id="rX">Cancel</button><button class="btn pri">${icon("check")} Save</button></div></form>`, sh => {
      $("#rX", sh).onclick = closeSheet;
      $("#f", sh).onsubmit = async e => {
        e.preventDefault(); const date = $("#rDate", sh).value; if (!C.valid(date)) return ($("#rErr", sh).textContent = "Pick the new due date");
        if (date <= it.date) return ($("#rErr", sh).textContent = "The new date should be after the current one");
        const rc = $("#rCost", sh).value.trim(), cost = rc ? C.toPaise(rc) : it.cost; if (rc && !cost) return ($("#rErr", sh).textContent = "Amount should be a number");
        const prev = it, next = C.renew(it, t, { cost, date, note: $("#rNote", sh).value.trim() }); next.cost = cost || it.cost;
        await Store.save(next); closeSheet(); toast(`Renewed · next due ${C.shortDate(next.date, t)}`, { label: "Undo", fn: async () => { await Store.save(prev); route(); } }); route();
      };
    });
  }

  // ---------- Packs & guided setup ----------
  function openPack(pid) {
    const p = C.PACKS.find(x => x.id === pid), have = new Set(C.live(Store.items).map(i => i.name.toLowerCase()));
    openSheet(`<h2 class="sh">${p.emoji} ${esc(p.name)} pack</h2><p class="tiny" style="margin:-4px 0 10px">Pick what applies. You'll add dates next.</p><form id="f"><div class="pk">${p.items.map((t, i) => { const dup = have.has(t[0].toLowerCase());
      return `<label class="ck ${dup ? "dim" : ""}"><input type="checkbox" data-i="${i}" ${dup || p.id === "subs" ? "" : "checked"} ${dup ? "disabled" : ""}><span>${C.cat(t[1]).emoji} ${esc(t[0])}<small>${dup ? "Already in your vault" : t[2] ? C.cycleLabel(t[2]) : "One-off"}</small></span></label>`; }).join("")}</div>
      <div class="actions"><button type="button" class="btn ghost" id="pX">Cancel</button><button class="btn pri" id="pGo">Add selected</button></div></form>`, sh => {
      $("#pX", sh).onclick = closeSheet;
      $("#f", sh).onsubmit = async e => {
        e.preventDefault(); const picks = $$("[data-i]:checked", sh).map(b => p.items[+b.dataset.i]); if (!picks.length) return toast("Pick at least one");
        await Store.saveMany(picks.map(t => C.fromTemplate(t, Store.uid()))); closeSheet();
        setTimeout(setupFlow, 260);
      };
    });
  }
  function setupFlow() {
    const todo = C.live(Store.items).filter(i => !i.date); if (!todo.length) return route();
    let k = 0;
    const step = () => {
      if (k >= todo.length) { closeSheet(); toast("All set. Reminders are on"); return route(); }
      const it = todo[k], c = C.cat(it.cat), warr = it.cat === "warranty";
      sheet.innerHTML = `<div class="grab"></div><div class="prog">${k + 1} of ${todo.length}</div><h2 class="sh">${c.emoji} ${esc(it.name)}</h2><form id="f">
        ${warr ? `<div class="two"><label>Purchased on<input type="date" id="sBuy"></label><label>Warranty (months)<input id="sWm" inputmode="numeric" placeholder="12"></label></div>` : `<label>When is it due or expiring?<input type="date" id="sDate" autofocus></label>`}
        <label>Amount (₹), if you know it<input id="sCost" inputmode="decimal" placeholder="Optional"></label><div class="err" id="sErr"></div>
        <div class="actions"><button type="button" class="btn ghost" id="sSkip">Skip</button><button class="btn pri">${k + 1 === todo.length ? "Finish" : "Save & next"}</button></div><button type="button" class="lnk center" id="sStop">Do this later</button></form>`;
      $("#sSkip").onclick = () => { k++; step(); }; $("#sStop").onclick = () => { closeSheet(); route(); };
      $("#f").onsubmit = async e => {
        e.preventDefault(); let date = warr ? C.warrantyEnd($("#sBuy").value, parseInt($("#sWm").value, 10) || 0) : $("#sDate").value;
        if (!date) return ($("#sErr").textContent = warr ? "Enter purchase date and months" : "Pick a date, or tap Skip");
        const rc = $("#sCost").value.trim(), cost = C.toPaise(rc); if (rc && !cost) return ($("#sErr").textContent = "Amount should be a number");
        await Store.save({ ...it, date, anchor: C.parse(date).getDate(), cost: cost || it.cost, ...(warr ? { buy: $("#sBuy").value, wm: parseInt($("#sWm").value, 10) } : {}) }); k++; step();
      };
    };
    sheet.hidden = false; scrim.hidden = false; requestAnimationFrame(() => { sheet.classList.add("open"); scrim.classList.add("open"); }); step();
  }

  // ---------- Files ----------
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

  // ---------- Settings & archive ----------
  function settings() {
    const S = Store.settings, n = Store.items.filter(i => i.archived).length; setTop("Settings", "", "", true); setNav(null);
    main.innerHTML = `<div class="card"><label>Your name<input id="sn" maxlength="40" placeholder="For the greeting" value="${esc(S.name)}"></label>
        <div class="lbl">Theme</div><div class="seg" id="th">${[["dark", "Dark"], ["light", "Light"], ["system", "System"]].map(([k, l]) => `<button data-t="${k}" class="${S.theme === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="card"><h3 class="sec">Privacy</h3><button class="srow" id="pin"><span>${icon("lock")} App lock</span><b>${S.pin ? "On · change or remove" : "Off"}</b></button><p class="tiny">Everything is stored only on this device. No account, no ads, no tracking.</p></div>
      <div class="card"><h3 class="sec">Calendar & backup</h3>
        <button class="srow" id="cal"><span>${icon("bell")} Add all to calendar (.ics)</span><b></b></button>
        <button class="srow" id="csv"><span>${icon("down")} Export spreadsheet (CSV)</span><b></b></button>
        <button class="srow" id="bk"><span>${icon("down")} Back up everything</span><b>JSON</b></button>
        <button class="srow" id="rs"><span>${icon("up")} Restore a backup</span><b></b></button>
        <p class="tiny">Back up now and then, especially before changing phones. Backups include photos but never your PIN.</p></div>
      <div class="card"><button class="srow" id="arc"><span>${icon("archive")} Archive</span><b>${n}</b></button>
        <button class="srow bad" id="wipe"><span>${icon("trash")} Delete all data</span><b></b></button></div>
      <div class="card about"><b>Life Vault ${VERSION}</b><span>Launch edition · every feature is free while we grow.</span></div>`;
    $("#sn").onchange = e => Store.setSettings({ name: e.target.value.trim() });
    $("#th").onclick = async e => { const b = e.target.closest("[data-t]"); if (!b) return; await Store.setSettings({ theme: b.dataset.t }); applyTheme(); $$("#th button").forEach(x => x.classList.toggle("on", x === b)); };
    $("#pin").onclick = () => (S.pin ? pinMenu() : showLock("set"));
    $("#cal").onclick = () => { const ok = C.live(Store.items).filter(i => i.date).length; ok ? shareFile(C.toICS(Store.items), "life-vault.ics", "text/calendar", "Life Vault calendar") : toast("Add due dates first"); };
    $("#csv").onclick = () => (C.live(Store.items).length ? shareFile("\ufeff" + C.toCSV(Store.items, today()), `life-vault-${today()}.csv`, "text/csv", "Life Vault export") : toast("Nothing to export"));
    $("#bk").onclick = async () => shareFile(await Store.exportAll(), `life-vault-backup-${today()}.json`, "application/json", "Life Vault backup");
    $("#rs").onclick = () => { const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
      inp.onchange = async () => { try { const r = await Store.importAll(await inp.files[0].text()); toast(`Restored ${r.items} items${r.photos ? `, ${r.photos} photos` : ""}`); settings(); } catch (e) { toast(e.message || "Couldn't restore"); } }; inp.click(); };
    $("#arc").onclick = () => (location.hash = "#/archive");
    $("#wipe").onclick = async () => { if (confirm("Delete ALL items, photos and settings from this device? Back up first. This can't be undone.") && confirm("Really delete everything?")) { await Store.wipe(); applyTheme(); toast("All data deleted"); location.hash = "#/"; } };
  }
  function pinMenu() {
    openSheet(`<h2 class="sh">App lock</h2><div class="actions col"><button class="btn ghost" id="pc">Change PIN</button><button class="btn ghost bad" id="pr">Turn off lock</button><button class="btn ghost" id="px">Cancel</button></div>`, sh => {
      $("#px", sh).onclick = closeSheet; $("#pc", sh).onclick = () => { closeSheet(); showLock("set"); };
      $("#pr", sh).onclick = async () => { await Store.setPin(null); closeSheet(); toast("Lock turned off"); settings(); }; });
  }
  function archive() {
    setTop("Archive", "", "", true); setNav(null); const list = C.filter(Store.items, { today: today(), archived: true });
    main.innerHTML = list.length ? `<div class="list">${list.map(i => `<div class="row"><span class="bub" style="--c:${C.cat(i.cat).color}">${C.cat(i.cat).emoji}</span><span class="mid"><span class="t">${esc(i.name)}</span><span class="s">${i.date ? C.shortDate(i.date) : "No date"}</span></span>
      <button class="btn small ghost" data-un="${esc(i.id)}">Restore</button><button class="ib" data-rm="${esc(i.id)}" aria-label="Delete">${icon("trash")}</button></div>`).join("")}</div>` : empty("🗄️", "Archive is empty", "Archived items stop reminding you but keep their history.");
    $$("[data-un]", main).forEach(b => b.onclick = async () => { await Store.save({ ...Store.get(b.dataset.un), archived: false }); toast("Restored"); archive(); });
    $$("[data-rm]", main).forEach(b => b.onclick = async () => { if (confirm("Delete permanently?")) { await Store.remove(b.dataset.rm); archive(); } });
  }

  // ---------- Theme & lock ----------
  function applyTheme() {
    const t = Store.settings.theme, th = t === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : t;
    document.documentElement.dataset.theme = th; $('meta[name="theme-color"]').content = th === "light" ? "#f6f2ea" : "#0b0d10";
  }
  let lockMode = null, buf = "", first = "";
  function showLock(mode) {
    lockMode = mode; buf = ""; first = ""; lockEl.hidden = false; drawLock(mode === "set" ? "Choose a 4-digit PIN" : "Enter your PIN");
  }
  function drawLock(msg, bad) {
    lockEl.innerHTML = `<div class="lk"><div class="shield">${icon("lock")}</div><h2>${lockMode === "set" ? "Set app lock" : "Life Vault"}</h2><p class="${bad ? "err" : ""}">${esc(msg)}</p>
      <div class="dots">${[0, 1, 2, 3].map(i => `<i class="${i < buf.length ? "f" : ""}"></i>`).join("")}</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map(k => (k === "" ? "<span></span>" : `<button data-k="${k}" aria-label="${k === "⌫" ? "Delete" : k}">${k}</button>`)).join("")}</div>
      ${lockMode === "set" ? `<button class="lnk center" id="lc">Cancel</button>` : ""}</div>`;
    $$("[data-k]", lockEl).forEach(b => b.onclick = () => key(b.dataset.k)); $("#lc") && ($("#lc").onclick = hideLock);
  }
  async function key(k) {
    if (k === "⌫") buf = buf.slice(0, -1); else if (buf.length < 4) buf += k;
    if (buf.length < 4) return drawLock(lockMode === "set" ? (first ? "Enter it again" : "Choose a 4-digit PIN") : "Enter your PIN");
    if (lockMode === "unlock") { if (await Store.checkPin(buf)) return hideLock(); buf = ""; return drawLock("Wrong PIN, try again", true); }
    if (!first) { first = buf; buf = ""; return drawLock("Enter it again"); }
    if (first !== buf) { first = ""; buf = ""; return drawLock("PINs didn't match. Start again", true); }
    await Store.setPin(buf); hideLock(); toast("App lock is on"); route();
  }
  function hideLock() { lockMode = null; lockEl.hidden = true; lockEl.innerHTML = ""; }
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenAt = Date.now();
    else { if (Store.settings.pin && !lockMode && Date.now() - hiddenAt > 30000) showLock("unlock"); if (!lockMode) route(true); }
  });

  // ---------- Router ----------
  let routeId = 0;
  function route(soft) {
    urls.forEach(URL.revokeObjectURL); urls = [];
    if (!soft && !sheet.hidden) { sheet.classList.remove("open"); scrim.classList.remove("open"); sheet.hidden = true; scrim.hidden = true; sheet.innerHTML = ""; }
    if (soft && !sheet.hidden) return;
    const my = ++routeId, [page, arg] = location.hash.replace(/^#\/?/, "").split("/");
    main.classList.remove("in"); void main.offsetWidth; main.classList.add("in");
    switch (page) {
      case "vault": vault(); break; case "timeline": timeline(); break; case "insights": insights(); break;
      case "item": item(decodeURIComponent(arg || "")); break; case "settings": settings(); break; case "archive": archive(); break;
      default: home();
    }
    if (!soft) window.scrollTo(0, 0); void my;
  }
  addEventListener("hashchange", () => route());
  matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", () => Store.settings.theme === "system" && applyTheme());

  window.Capacitor?.Plugins?.App?.addListener("backButton", () => {
    if (lockMode === "unlock") return window.Capacitor.Plugins.App.exitApp();
    if (lockMode === "set") return hideLock();
    if (!sheet.hidden) return closeSheet();
    if (location.hash && location.hash !== "#/") history.back(); else window.Capacitor.Plugins.App.exitApp();
  });

  Store.init().then(() => {
    applyTheme(); route();
    if (Store.settings.pin) showLock("unlock");
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register("sw.js").catch(() => {});
  });
})();
