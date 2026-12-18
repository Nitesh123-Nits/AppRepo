// Stoa app: a reading-first philosophy library. Hash router, shelves, chapter reader, quote cards, thinkers, glossary.
globalThis.StoaApp = (() => {
  const D = globalThis.STOA, L = D.lib, C = globalThis.StoaCore, A = globalThis.StoaArt, S = globalThis.StoaStore;
  const esc = C.esc, ic = A.ic, $ = s => document.querySelector(s);
  const App = { routes: {}, acts: {} };
  const go = h => { location.hash = h; };
  const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
  const mins = c => C.readMins([...c.body, ...(c.pts || []), c.real || ""]);
  const people = () => D.people;
  const stoicIds = new Set(["zeno", "cleanthes", "chrysippus", "cato", "seneca", "musonius", "epictetus", "marcus", "hierocles", "posidonius", "panaetius", "socrates", "diogenes"]);

  // ---------- shared pieces ----------
  const btn = (label, href, cls = "") => `<a class="btn ${cls}" href="${href}">${label}</a>`;
  function qcard(q, tag = "figure") {
    const arts = L.catArt[q.c] || L.catArt.stoic, art = arts[hash(q.t) % arts.length];
    return `<${tag} class="qcard" data-copy="${esc(`"${q.t}" ${q.by}, ${q.ref}`)}" title="Tap to copy">${A.scene(art, "qbg")}<figcaption><span class="qm">${ic("quote", 22, 1.6)}</span><blockquote>${esc(q.t)}</blockquote><cite>${esc(q.by)}<small>${esc(q.ref)}</small></cite></figcaption></${tag}>`;
  }
  function rows(ids, opts = {}) {
    return `<div class="rows">${ids.map((id, i) => { const c = L.byId[id]; return `<a class="crow" href="#/read/${esc(id)}"><span class="thumb">${A.scene(c.art)}</span><span class="cr-t"><b>${opts.num ? `<i>${i + 1}</i>` : ""}${esc(c.t)}</b><small>${esc(c.sub)}</small></span><span class="cr-m">${mins(c)} min</span></a>`; }).join("")}</div>`;
  }
  function renderBody(parts) {
    let h = "", list = [];
    const flush = () => { if (list.length) { h += `<ul class="steps">${list.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`; list = []; } };
    for (const p of parts) { if (p.startsWith("## ")) { flush(); h += `<h3>${esc(p.slice(3))}</h3>`; } else if (p.startsWith("- ")) list.push(p.slice(2)); else { flush(); h += `<p>${esc(p)}</p>`; } }
    flush(); return h;
  }
  const banner = (art, eyebrow, title, p) => `<section class="banner"><div class="art">${A.sceneSvg(art)}</div><div class="banner-in"><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1>${p ? `<p>${esc(p)}</p>` : ""}</div></section>`;
  const nextIn = id => { const c = L.byId[id], ids = L.shelfById[c.shelf].ids, i = ids.indexOf(id); return { prev: ids[i - 1] && L.byId[ids[i - 1]], next: ids[i + 1] && L.byId[ids[i + 1]] }; };

  // ---------- Home ----------
  App.routes.home = () => {
    const key = C.dkey(), tot = L.totals;
    const read = S.get().last && L.byId[S.get().last];
    const daily = C.pick(L.chapters.filter(c => c.shelf !== "moment"), key, 5);
    const thinker = C.pick(people(), key, 3);
    return {
      title: "", html: `<div class="screen">
      <section class="hero"><div class="art">${A.sceneSvg("hero")}</div><div class="hero-in"><div class="eyebrow">${ic("laurel" in A.icons ? "laurel" : "scroll", 14)} A library for a stronger mind</div><h1>Stoa</h1><p>Stoic philosophy, the great schools of thought, people skills, power and success. ${tot.chapters} chapters, ${tot.thinkers} thinkers, ${tot.quotes} quotes.</p></div></section>
      <a class="searchbar" href="#/search">${ic("search", 18)}<span>Search chapters, quotes, thinkers</span></a>
      ${read ? `<a class="card cont" href="#/read/${esc(read.id)}"><span class="thumb sq">${A.scene(read.art)}</span><div><small class="muted">Continue reading</small><b class="serif big">${esc(read.t)}</b></div>${ic("chevron", 18)}</a>` : ""}
      <h2 class="sec">Shelves</h2>
      <div class="shelves">${L.shelves.map(s => `<a class="shelf" href="#/shelf/${s.id}"><div class="art">${A.sceneSvg(s.art)}</div><div class="sh-in"><b>${esc(s.t)}</b><small>${esc(s.tag)}</small></div></a>`).join("")}</div>
      <h2 class="sec">Quote of the day</h2>${qcard(C.pick(L.quotes, key))}
      <h2 class="sec">Today's reading</h2>${rows([daily.id])}
      <h2 class="sec">Start here</h2>${rows(["1-1", "p1", "s1", "w1", "m1"])}
      <h2 class="sec">Thinker of the day</h2>
      <a class="card person" href="#/person/${thinker.id}"><span class="bustbox">${A.bust(thinker.bust)}</span><div><b class="serif big">${esc(thinker.name)}</b><small class="muted">${esc(thinker.dates)}</small><p class="sm">${esc(thinker.line)}</p></div></a>
      <p class="muted sm center pad">Quotes are paraphrased in plain English, with references to the original. Illustrations are original artwork.</p></div>`
    };
  };

  // ---------- Library and shelves ----------
  App.routes.library = () => ({ title: "Library", html: `<div class="screen"><p class="muted lede-s">Choose a shelf. Every shelf is a complete reading path, in order.</p>
    <div class="bigshelves">${L.shelves.map(s => `<a class="bshelf" href="#/shelf/${s.id}"><span class="bs-art"><span class="art">${A.sceneSvg(s.art)}</span></span><span class="bs-t"><b>${esc(s.t)}</b><small>${esc(s.tag)}</small><em>${esc(s.blurb)}</em></span></a>`).join("")}</div></div>` });

  App.routes.shelf = id => {
    const s = L.shelfById[id]; if (!s) return App.routes.library();
    const body = s.groups ? s.groups.map(g => `<section class="group"><div class="g-head"><span class="g-art"><span class="art">${A.sceneSvg(g.art)}</span></span><div><b class="serif big">${esc(g.t)}</b><small class="muted">${esc(g.tag)}</small></div></div>${rows(g.ids)}</section>`).join("") : rows(s.ids, { num: true });
    return { title: s.t, back: "#/library", html: `<div class="screen">${banner(s.art, s.tag, s.t, "")}<p class="lede-s">${esc(s.blurb)}</p>${body}</div>` };
  };

  // ---------- Reader ----------
  App.routes.read = id => {
    const c = L.byId[id]; if (!c) return App.routes.library();
    const sh = L.shelfById[c.shelf], n = nextIn(id), bm = S.isBm(id);
    S.setLast(id);
    const pts = c.pts && c.pts.length ? `<aside class="keys"><b>${ic("check", 16, 2)} Key ideas</b><ul>${c.pts.map(p => `<li>${esc(p)}</li>`).join("")}</ul></aside>` : "";
    const real = c.real ? `<aside class="real"><b>${ic("compass", 16, 2)} In real life</b><p>${esc(c.real)}</p></aside>` : "";
    const link = c.link && L.byId[c.link] ? `<a class="card cont" href="#/read/${esc(c.link)}"><div><small class="muted">Go deeper in the course</small><b class="serif big">${esc(L.byId[c.link].t)}</b></div>${ic("chevron", 18)}</a>` : "";
    return {
      title: sh.t, back: `#/shelf/${c.shelf}`, right: `<button class="icbtn ${bm ? "on" : ""}" data-act="bm" data-arg="${esc(id)}" aria-label="${bm ? "Remove bookmark" : "Bookmark"}">${ic("bookmark", 22)}</button>`,
      html: `<article class="screen read"><div class="r-art"><div class="art">${A.sceneSvg(c.art)}</div></div>
        <div class="eyebrow">${esc(sh.t)} · ${mins(c)} min read</div><h1>${esc(c.t)}</h1><p class="lede">${esc(c.sub)}</p>
        <div class="prose">${renderBody(c.body)}</div>${pts}${real}${c.q ? qcard({ ...c.q, c: c.shelf === "stoic" || c.shelf === "stoicdepth" || c.shelf === "moment" ? "stoic" : { philosophies: "philosophy" }[c.shelf] || c.shelf }) : ""}${link}
        <nav class="pn">${n.prev ? `<a href="#/read/${esc(n.prev.id)}"><small>${ic("back", 14)} Previous</small><b>${esc(n.prev.t)}</b></a>` : "<span></span>"}${n.next ? `<a class="r" href="#/read/${esc(n.next.id)}"><small>Next ${ic("chevron", 14)}</small><b>${esc(n.next.t)}</b></a>` : `<a class="r" href="#/shelf/${c.shelf}"><small>Finished</small><b>Back to the shelf</b></a>`}</nav></article>`
    };
  };

  // ---------- Quotes ----------
  let qCat = "all", qLimit = 12, qFilter = "";
  App.routes.quotes = () => {
    const list = L.quotes.filter(q => (qCat === "all" || q.c === qCat) && (!qFilter || (q.t + " " + q.by).toLowerCase().includes(qFilter)));
    return { title: "Quotes", html: `<div class="screen"><div class="chips">${L.cats.map(c => `<button class="chip ${c.id === qCat ? "on" : ""}" data-act="qcat" data-arg="${c.id}">${esc(c.t)}</button>`).join("")}</div>
      <input class="field" data-input="qfilter" placeholder="Filter by word or author" value="${esc(qFilter)}" aria-label="Filter quotes">
      <p class="muted sm">${list.length} quotes. Tap a card to copy it.</p><div class="qlist">${list.slice(0, qLimit).map(q => qcard(q)).join("")}</div>
      ${list.length > qLimit ? `<button class="btn wide" data-act="qmore">Show more</button>` : ""}</div>` };
  };

  // ---------- Thinkers ----------
  App.routes.thinkers = () => {
    const card = p => `<a class="tcard" href="#/person/${p.id}"><span class="bustbox">${A.bust(p.bust)}</span><b>${esc(p.name)}</b><small>${esc(p.role)}</small></a>`;
    const a = people().filter(p => stoicIds.has(p.id)), b = people().filter(p => !stoicIds.has(p.id));
    return { title: "Thinkers", html: `<div class="screen"><h2 class="sec first">The Stoics and their forerunners</h2><div class="tgrid">${a.map(card).join("")}</div><h2 class="sec">Beyond the Stoa</h2><div class="tgrid">${b.map(card).join("")}</div></div>` };
  };
  App.routes.person = id => {
    const p = people().find(x => x.id === id); if (!p) return App.routes.thinkers();
    const key = p.name.split(" ").filter(w => w.length > 3).pop() || p.name, qs = L.quotes.filter(q => q.by.includes(key) || q.by.includes(p.name.split(" ")[0])).slice(0, 4);
    return { title: p.name, back: "#/thinkers", html: `<div class="screen"><div class="pbox"><span class="bustbox big">${A.bust(p.bust)}</span><div><h1>${esc(p.name)}</h1><small class="muted">${esc(p.dates)} · ${esc(p.role)}</small><p class="serif big gold">${esc(p.line)}</p></div></div>
      <div class="prose"><p>${esc(p.story)}</p></div><aside class="keys"><b>${ic("check", 16, 2)} Key ideas</b><ul>${p.ideas.map(i => `<li>${esc(i)}</li>`).join("")}</ul></aside>
      <aside class="real"><b>${ic("compass", 16, 2)} Take away</b><p>${esc(p.learn)}</p></aside><div class="card"><small class="muted">Where to start reading</small><p class="serif big" style="margin:4px 0 0">${esc(p.read)}</p></div>
      ${qs.length ? `<h2 class="sec">Words attributed</h2><div class="qlist">${qs.map(q => qcard(q)).join("")}</div>` : ""}</div>` };
  };

  // ---------- More: glossary, reading, saved, settings, search ----------
  App.routes.more = () => ({ title: "More", html: `<div class="screen"><div class="menu">${[
    ["#/saved", "bookmark", "Saved", `${S.get().bm.length} chapters`], ["#/glossary", "scroll", "Glossary", `${L.totals.glossary} terms in plain words`],
    ["#/reading", "book", "Reading list", "Original works and modern books"], ["#/search", "search", "Search", "Everything in the library"], ["#/settings", "gear", "Appearance", "Theme and text size"]
  ].map(([h, i, t, s]) => `<a class="mrow" href="${h}">${ic(i, 22)}<span><b>${t}</b><small>${s}</small></span>${ic("chevron", 16)}</a>`).join("")}</div>
    <p class="muted sm center pad">Stoa works offline and has no account. Philosophy is not therapy: if you are struggling, please talk to someone you trust or a professional.</p></div>` });

  App.routes.saved = () => { const ids = S.get().bm.filter(id => L.byId[id]); return { title: "Saved", back: "#/more", html: `<div class="screen">${ids.length ? rows(ids) : `<p class="muted center pad">Nothing saved yet. Tap the bookmark at the top of any chapter.</p>`}</div>` }; };

  let gFilter = "";
  App.routes.glossary = () => {
    const f = gFilter, list = [...D.glossary].sort((a, b) => a.w.localeCompare(b.w)).filter(g => !f || (g.w + " " + g.d).toLowerCase().includes(f));
    return { title: "Glossary", back: "#/more", html: `<div class="screen"><input class="field" data-input="gfilter" placeholder="Filter terms" value="${esc(gFilter)}" aria-label="Filter glossary"><div id="glist">${glist(list)}</div></div>` };
  };
  const glist = list => list.map(g => `<div class="term"><b class="serif">${esc(g.w)}</b>${g.g ? ` <span class="gk">${esc(g.g)}</span>` : ""}<p>${esc(g.d)}</p></div>`).join("") || `<p class="muted center pad">No matches.</p>`;

  App.routes.reading = () => {
    const R = D.reading, sec = (t, a) => `<h2 class="sec">${t}</h2>${a.map(b => `<div class="card"><b class="serif big">${esc(b.t)}</b><small class="muted"> ${esc(b.by)}</small><p class="sm" style="margin:6px 0 0">${esc(b.note)}</p></div>`).join("")}`;
    return { title: "Reading list", back: "#/more", html: `<div class="screen">${sec("The originals", R.primary)}${sec("Modern guides", R.modern)}${sec("Across the library", R.more)}</div>` };
  };

  let index = null;
  const buildIndex = () => index || (index = {
    ch: L.chapters.map(c => ({ c, title: c.t, text: c.sub + " " + c.body.join(" ") })),
    q: L.quotes.map(q => ({ q, title: q.by, text: q.t })),
    p: people().map(p => ({ p, title: p.name, text: p.line + " " + p.story })),
    g: D.glossary.map(g => ({ g, title: g.w, text: g.d }))
  });
  let sq = "";
  App.routes.search = () => ({ title: "Search", back: "#/", html: `<div class="screen"><input class="field" data-input="search" placeholder="Try: anger, negotiation, Machiavelli" value="${esc(sq)}" aria-label="Search" autofocus><div id="sres">${searchHtml(sq)}</div></div>` });
  function searchHtml(q) {
    if (!q || q.trim().length < 2) return `<p class="muted center pad">Type at least two letters.</p>`;
    const I = buildIndex(), ch = C.search(I.ch, q, 12), qs = C.search(I.q, q, 6), ps = C.search(I.p, q, 6), gs = C.search(I.g, q, 6);
    if (!ch.length && !qs.length && !ps.length && !gs.length) return `<p class="muted center pad">No results.</p>`;
    return (ch.length ? `<h2 class="sec first">Chapters</h2>${rows(ch.map(x => x.c.id))}` : "") + (ps.length ? `<h2 class="sec">Thinkers</h2><div class="tgrid">${ps.map(x => `<a class="tcard" href="#/person/${x.p.id}"><span class="bustbox">${A.bust(x.p.bust)}</span><b>${esc(x.p.name)}</b><small>${esc(x.p.role)}</small></a>`).join("")}</div>` : "")
      + (qs.length ? `<h2 class="sec">Quotes</h2><div class="qlist">${qs.map(x => qcard(x.q)).join("")}</div>` : "") + (gs.length ? `<h2 class="sec">Glossary</h2>${glist(gs.map(x => x.g))}` : "");
  }

  App.routes.settings = () => { const st = S.get(); return { title: "Appearance", back: "#/more", html: `<div class="screen"><h2 class="sec first">Theme</h2><div class="chips">${[["dark", "Midnight"], ["light", "Parchment"], ["system", "Match device"]].map(([v, t]) => `<button class="chip ${st.theme === v ? "on" : ""}" data-act="theme" data-arg="${v}">${t}</button>`).join("")}</div>
    <h2 class="sec">Text size</h2><div class="chips">${[[0.9, "Small"], [1, "Medium"], [1.12, "Large"], [1.25, "Extra large"]].map(([v, t]) => `<button class="chip ${st.scale === v ? "on" : ""}" data-act="scale" data-arg="${v}">${t}</button>`).join("")}</div>
    <h2 class="sec">About</h2><div class="card"><p class="sm">Stoa is a free, offline library of philosophy for living well: ${L.totals.chapters} chapters, ${L.totals.thinkers} thinkers, ${L.totals.quotes} quotes and ${L.totals.glossary} glossary terms. Nothing leaves your device.</p><p class="sm">Quotes are paraphrases in plain English, each with a reference so that you can read the original in a good translation. Where a popular saying is misattributed or uncertain, it is flagged or left out. Illustrations are original artwork, and the busts are stylised, not likenesses.</p><p class="sm" style="margin:0">Philosophy is a way of thinking, not medical, legal or financial advice.</p></div></div>` }; };

  // ---------- actions ----------
  const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 1600); };
  const applyTheme = () => { const st = S.get(), t = st.theme === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : st.theme; document.documentElement.dataset.theme = t; document.documentElement.style.setProperty("--scale", st.scale); const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === "light" ? "#f5efe2" : "#0b0e14"; };
  App.acts.bm = id => { toast(S.toggleBm(id) ? "Saved" : "Removed"); render(true); };
  App.acts.qcat = v => { qCat = v; qLimit = 12; render(true); };
  App.acts.qmore = () => { qLimit += 12; render(true); };
  App.acts.theme = v => { S.get().theme = v; S.save(); applyTheme(); render(true); };
  App.acts.scale = v => { S.get().scale = parseFloat(v); S.save(); applyTheme(); render(true); };
  const inputs = {
    qfilter: el => { qFilter = el.value.trim().toLowerCase(); qLimit = 12; const pos = el.selectionStart; render(true); const n = $('[data-input="qfilter"]'); n.focus(); n.setSelectionRange(pos, pos); },
    gfilter: el => { gFilter = el.value.trim().toLowerCase(); const list = [...D.glossary].sort((a, b) => a.w.localeCompare(b.w)).filter(g => !gFilter || (g.w + " " + g.d).toLowerCase().includes(gFilter)); $("#glist").innerHTML = glist(list); },
    search: el => { sq = el.value; $("#sres").innerHTML = searchHtml(sq); }
  };
  async function copy(text) { try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Copy not available"); } }

  // ---------- shell ----------
  const TABS = [["home", "sun", "Home"], ["library", "library", "Library"], ["quotes", "quote", "Quotes"], ["thinkers", "people", "Thinkers"], ["more", "grid", "More"]];
  const tabOf = n => ({ shelf: "library", read: "library", person: "thinkers", saved: "more", glossary: "more", reading: "more", search: "more", settings: "more" }[n] || n);
  const parse = () => { const p = (location.hash || "#/").replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent); return { name: p[0] || "home", args: p.slice(1) }; };
  function render(keep) {
    const { name, args } = parse(), fn = App.routes[name] || App.routes.home, y = keep ? scrollY : 0;
    const r = fn(...args);
    $("#top").innerHTML = r.back ? `<a class="icbtn" href="${r.back}" aria-label="Back">${ic("back", 22)}</a><div class="ttl">${esc(r.title)}</div><div class="topr">${r.right || `<a class="icbtn" href="#/search" aria-label="Search">${ic("search", 21)}</a>`}</div>`
      : `<div class="brand">${ic("citadel", 22)}<b>Stoa</b></div><div class="ttl">${r.title && name !== "home" ? esc(r.title) : ""}</div><div class="topr"><a class="icbtn" href="#/search" aria-label="Search">${ic("search", 21)}</a><a class="icbtn" href="#/settings" aria-label="Appearance">${ic("gear", 21)}</a></div>`;
    $("#main").innerHTML = r.html;
    const t = tabOf(name);
    $("#nav").innerHTML = TABS.map(([id, i, l]) => `<a href="#/${id === "home" ? "" : id}" class="${t === id ? "on" : ""}" ${t === id ? 'aria-current="page"' : ""}>${ic(i, 22)}<span>${l}</span></a>`).join("");
    scrollTo(0, y);
    document.title = (r.title ? r.title + " · " : "") + "Stoa";
  }
  function start() {
    applyTheme();
    document.addEventListener("click", e => {
      const a = e.target.closest("[data-act]"); if (a) { e.preventDefault(); App.acts[a.dataset.act]?.(a.dataset.arg); return; }
      const q = e.target.closest("[data-copy]"); if (q && !e.target.closest("a")) copy(q.dataset.copy);
    });
    document.addEventListener("input", e => { const f = e.target.dataset?.input; if (f) inputs[f]?.(e.target); });
    addEventListener("hashchange", () => render(false));
    matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", applyTheme);
    render(false);
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  return { start, render, routes: App.routes };
})();
