"use strict";
(() => {
  const C = NazarCore, $ = (s, r = document) => r.querySelector(s), main = $("#main");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const enc = encodeURIComponent;
  const KIND = { all: "Everything", place: "Places", plant: "Plants", artwork: "Artworks", product: "Products" };
  const ONE = { place: "Place", plant: "Plant", artwork: "Artwork", product: "Product" };
  const icon = { cam: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.5"/>', pic: '<path d="M4 5h16v14H4z"/><path d="m4 16 5-5 4 4 2.5-2.5L20 17"/><circle cx="15.5" cy="9" r="1.2"/>', save: '<path d="M7 4h10v16l-5-4-5 4z"/>' };
  const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${icon[n]}</svg>`;

  // ---- storage (light, per device) ----
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem("nazar." + k)) ?? d; } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem("nazar." + k, JSON.stringify(v)); return true; } catch { return false; } };
  let saved = get("saved", []), past = get("past", []);
  const toast = t => { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 2600); };

  // ---- worker ----
  let worker, seq = 0; const waiting = new Map(), load = { vision: null, text: null };
  function call(op, data = {}) {
    if (!worker) {
      worker = new Worker("js/worker.js", { type: "module" });
      worker.onmessage = ({ data: m }) => {
        if (m.progress) { load[m.progress] = m; return showProgress(); }
        const w = waiting.get(m.id); waiting.delete(m.id); if (!w) return; m.error ? w.no(new Error(m.error)) : w.yes(m.ok);
      };
      worker.onerror = () => { for (const w of waiting.values()) w.no(new Error("worker")); waiting.clear(); worker = null; };
    }
    return new Promise((yes, no) => { const id = ++seq; waiting.set(id, { yes, no }); worker.postMessage({ id, op, ...data }); });
  }
  function showProgress() {
    const el = $("[data-load]"); if (!el) return; const p = load[el.dataset.load]; if (!p) return;
    const mb = n => Math.round(n / 1e6), done = p.loaded >= p.total;
    el.innerHTML = done ? "<p>Starting up…</p>" : `<p>Downloading the vision model, ${mb(p.loaded)} of ${mb(p.total)} MB. This happens once.</p><progress max="${p.total}" value="${p.loaded}"></progress>`;
  }

  // ---- catalogue ----
  let items = [];
  const byWiki = new Map(), keyOf = x => `${x.k}:${x.w}`;
  const link = i => `#item/${enc(keyOf(items[i]))}`;
  const pic = (x, cls = "") => `<img class="${cls}" src="${esc(x.i)}" alt="" loading="lazy" decoding="async">`;
  const tile = i => { const x = items[i]; return `<a class="tile" href="${link(i)}"><span class="ph">${pic(x)}</span><b>${esc(x.n)}</b><small>${esc(x.k === "place" || x.k === "plant" || x.k === "artwork" ? x.s || ONE[x.k] : ONE[x.k])}</small></a>`; };
  const chips = (on, counts) => `<div class="chips" role="group" aria-label="Show">${Object.entries(KIND).filter(([k]) => !counts || k === "all" || counts[k]).map(([k, n]) => `<button data-kind="${k}" aria-pressed="${k === on}">${n}</button>`).join("")}</div>`;

  // ---- the current look ----
  // { img, url, box, res, kind, busy, error, id }
  let look = null, browseKind = "all", browseSeed = Date.now(), browseCount = 24;

  async function openPicture(blob) {
    if (!blob || !/^image\//.test(blob.type || "image/")) return toast("That file isn't a picture");
    let bmp; try { bmp = await createImageBitmap(blob); } catch { return toast("This picture format can't be opened here"); }
    const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
    const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close();
    look = { cv, url: cv.toDataURL("image/jpeg", 0.88), box: { x: 0, y: 0, w: 1, h: 1 }, kind: "all", busy: true };
    if (location.hash === "#look") render(); else location.hash = "#look";
    run();
  }
  const cropBlob = () => { const { cv, box: b } = look, o = document.createElement("canvas"); o.width = Math.max(1, Math.round(cv.width * b.w)); o.height = Math.max(1, Math.round(cv.height * b.h)); o.getContext("2d").drawImage(cv, cv.width * b.x, cv.height * b.y, cv.width * b.w, cv.height * b.h, 0, 0, o.width, o.height); return new Promise(r => o.toBlob(r, "image/jpeg", 0.95)); };
  async function run() {
    const me = look, turn = me.turn = (me.turn || 0) + 1; me.busy = true; me.error = null; paintLook(); worker?.postMessage({ op: "drop" });
    try {
      const res = await call("look", { blob: await cropBlob() }); if (look !== me || me.turn !== turn) return;
      me.res = res; me.busy = false; put("ready", 1); if (!res.person) remember(me);
    } catch (e) { if (look !== me || me.turn !== turn) return; me.busy = false; me.error = e.message; }
    paintLook();
  }
  function remember(l) {
    const t = document.createElement("canvas"), s = Math.min(l.cv.width, l.cv.height) || 1; t.width = t.height = 120;
    t.getContext("2d").drawImage(l.cv, (l.cv.width - s) / 2, (l.cv.height - s) / 2, s, s, 0, 0, 120, 120);
    const top = items[l.res.hits.all[0].i], entry = { id: l.id || (l.id = Date.now()), t: t.toDataURL("image/jpeg", 0.7), k: keyOf(top), n: top.n, v: C.verdict(l.res.hits.all) };
    past = [entry, ...past.filter(p => p.id !== entry.id)].slice(0, 12); put("past", past);
  }

  // ---- screens ----
  function shuffled(kind) { // stable within a visit, different next time
    let s = browseSeed >>> 0; const list = items.map((_, i) => i).filter(i => kind === "all" || items[i].k === kind);
    for (let i = list.length - 1; i > 0; i--) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const j = s % (i + 1); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }
  let order = null;
  function home() {
    order = shuffled(browseKind);
    main.innerHTML = `<section class="hero">
      <div class="eye"><i></i><i></i><i></i><button class="pupil" data-open="cam" aria-label="Take a photo">${svg("cam")}</button></div>
      <div class="pitch"><h1>What are you looking at?</h1><p>Show Nazar a place, plant, artwork or everyday product and it finds the closest matches. Pictures stay on your device.</p>
      <div class="row"><button class="go" data-open="cam">${svg("cam")}Take a photo</button><button data-open="file">${svg("pic")}Choose a picture</button></div>
      ${get("ready") ? "" : '<p class="fine">The first search downloads a model of about 90 MB. Later ones work without a connection.</p>'}</div></section>
      ${past.length ? `<section><h2>Your last looks</h2><div class="past">${past.map(p => `<a href="#item/${enc(p.k)}"><img src="${p.t}" alt=""><span>${p.v === "strong" ? esc(p.n) : `Maybe ${esc(p.n)}`}</span></a>`).join("")}</div></section>` : ""}
      <section><h2>Browse ${items.length.toLocaleString("en-IN")} things it knows</h2>${chips(browseKind)}<div class="grid" id="browse">${order.slice(0, browseCount).map(tile).join("")}</div><button class="more" id="more">Show more</button></section>`;
  }
  function lookScreen() {
    if (!look) return void (location.replace("#home"));
    main.innerHTML = `<section class="look"><div class="stagewrap"><div class="stage" id="stage"><img src="${look.url}" alt="Your picture"><div class="box" id="box" tabindex="0" role="group" aria-label="Search area. Arrow keys move it, Shift and arrow keys resize it."><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div>
      <p class="fine">Drag the corners to search one part of the picture.</p><div class="row"><button data-open="file">${svg("pic")}Another picture</button><button data-open="cam">${svg("cam")}Camera</button></div></div><div class="found" id="found" aria-live="polite"></div></section>`;
    placeBox(); paintLook();
  }
  const placeBox = () => { const b = look.box, e = $("#box"); if (e) Object.assign(e.style, { left: b.x * 100 + "%", top: b.y * 100 + "%", width: b.w * 100 + "%", height: b.h * 100 + "%" }); };
  function paintLook() {
    const el = $("#found"); if (!el || !look) return; $("#stage").classList.toggle("busy", !!look.busy);
    if (look.error) { el.innerHTML = `<h1>That didn't work</h1><p>${navigator.onLine ? "The vision model or index could not be loaded." : "You're offline, and the first search needs to download the vision model."}</p><button class="go" id="retry">Try again</button><details><summary>Technical detail</summary><p>${esc(look.error)}</p></details>`; return; }
    if (look.busy && !look.res) { el.innerHTML = '<h1>Looking…</h1><div data-load="vision"></div>'; return showProgress(); }
    el.classList.toggle("stale", !!look.busy); if (look.busy) return;
    const r = look.res;
    if (r.person) { el.innerHTML = `<h1>This looks like a person</h1><p>Nazar doesn't identify people or search for them. To look up something else in the picture, such as a bag or a building behind them, drag the box around it.</p>`; return; }
    const hits = r.hits[look.kind], top = hits[0], x = items[top.i], v = C.verdict(hits);
    if (v === "weak") { el.innerHTML = `<h1>Closest matches</h1><p>None stands out, so treat these as leads. Dragging the box tightly around one object often helps.</p>${chips(look.kind)}<div class="grid">${hits.slice(0, 24).map(h => tile(h.i)).join("")}</div>`; return; }
    const head = `<p class="lead">${v === "strong" ? "This looks like" : "This could be"}</p>`;
    el.innerHTML = `<a class="best" href="${link(top.i)}"><span class="ph">${pic(x)}</span><span class="who">${head}<h1>${esc(x.n)}</h1><p>${esc(x.d || x.s)}</p></span></a>
      <h2>Other close matches</h2>${chips(look.kind)}<div class="grid">${hits.slice(1, 25).map(h => tile(h.i)).join("")}</div>`;
  }

  const actions = x => {
    const q = enc(x.n), out = [["Wikipedia", `https://en.wikipedia.org/wiki/${enc(x.w.replace(/ /g, "_"))}`]];
    if (x.k === "place") out.unshift(["Open in Maps", `https://www.google.com/maps/search/?api=1&query=${enc(x.s ? `${x.n}, ${x.s}` : x.n)}`]);
    if (x.k === "plant") out.push(["iNaturalist", `https://www.inaturalist.org/taxa/${x.t}`]);
    if (x.k === "product") out.unshift(["Google Shopping", `https://www.google.com/search?tbm=shop&q=${q}`], ["Amazon.in", `https://www.amazon.in/s?k=${q}`], ["Flipkart", `https://www.flipkart.com/search?q=${q}`]);
    return out.map(([n, u]) => `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join("");
  };
  async function item(key) {
    const i = byWiki.get(key), x = items[i]; if (!x) { main.innerHTML = '<section><h1>Not found</h1><p>This entry is no longer in the index.</p><p><a class="btn" href="#home">Back to the start</a></p></section>'; return; }
    const on = saved.includes(key);
    main.innerHTML = `<article class="item"><div class="big"><img src="${esc(x.i)}" alt="${esc(x.n)}"><p class="credit"><a href="${esc(x.u)}" target="_blank" rel="noopener">Photo${x.b ? `: ${esc(x.b)}` : ""}${x.l ? `, ${esc(x.l)}` : ""}</a></p></div>
      <div class="text"><p class="lead">${ONE[x.k]}${x.s ? `, <span${x.k === "plant" ? ' class="sci"' : ""}>${esc(x.s)}</span>` : ""}</p><h1>${esc(x.n)}</h1><p id="about">${esc(x.d)}</p>
      <div class="row"><button class="go" id="save" data-key="${esc(key)}" aria-pressed="${on}">${svg("save")}<span>${on ? "Saved" : "Save"}</span></button>${actions(x)}</div>${x.k === "plant" ? '<p class="fine">Similar-looking plants can be poisonous. Never eat or use a plant based on a photo match.</p>' : ""}</div></article>
      <section><h2>Looks similar</h2><div class="grid" id="sim"></div></section>
      <section><h2>${look?.res?.vec ? "More pictures, closest to yours first" : "More pictures"}</h2><div class="wall" id="wall"><p class="fine">Searching Wikimedia Commons…</p></div></section>`;
    const here = () => location.hash === `#item/${enc(key)}` && $("#wall");
    call("similar", { i }).then(r => { if (here()) $("#sim").innerHTML = r.hits.map(h => tile(h.i)).join(""); }).catch(() => { if (here()) $("#sim").innerHTML = '<p class="fine">The index could not be loaded.</p>'; });
    fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${enc(x.w.replace(/ /g, "_"))}`).then(r => r.ok ? r.json() : null).then(s => { if (s?.extract && s.type === "standard" && here()) $("#about").textContent = s.extract; }).catch(() => {});
    try {
      const p = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", generator: "search", gsrnamespace: "6", gsrlimit: "24", gsrsearch: `filetype:bitmap "${x.k === "plant" ? x.s || x.n : x.n}"`, prop: "imageinfo", iiprop: "url|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName", iiurlwidth: "330" });
      const d = await (await fetch(`https://commons.wikimedia.org/w/api.php?${p}`)).json(); if (!here()) return; if (d.error) throw new Error(d.error.code);
      const list = (d.query?.pages || []).sort((a, b) => a.index - b.index).map(f => ({ f: f.title.replace(/^File:|\.\w+$/g, ""), ...f.imageinfo?.[0] })).filter(f => f.thumburl);
      const wall = $("#wall"); if (!list.length) { wall.innerHTML = '<p class="fine">Nothing more on Wikimedia Commons.</p>'; return; }
      const plain = h => { const t = document.createElement("template"); t.innerHTML = h || ""; return t.content.textContent.trim().slice(0, 60); };
      wall.innerHTML = list.map(f => `<a href="${esc(f.descriptionurl)}" target="_blank" rel="noopener" title="${esc(`${f.f}. ${plain(f.extmetadata?.Artist?.value)} ${f.extmetadata?.LicenseShortName?.value || ""}`)}"><img src="${esc(f.thumburl)}" alt="${esc(f.f)}" loading="lazy" width="${f.thumbwidth}" height="${f.thumbheight}"></a>`).join("");
      const vec = look?.res?.vec; if (!vec) return;
      const cells = [...wall.children]; // second stage: re-rank the live pictures against the person's own
      await Promise.all(list.slice(0, 14).map((f, n) => call("rank", { url: f.thumburl, vec }).then(r => { cells[n].dataset.s = r.s; }).catch(() => {})));
      if (here()) cells.sort((a, b) => (b.dataset.s || 0) - (a.dataset.s || 0)).forEach(c => wall.append(c));
    } catch { if (here()) $("#wall").innerHTML = '<p class="fine">Wikimedia Commons isn\'t answering right now. Check your connection or try again later.</p>'; }
  }

  let textTurn = 0;
  function find(q) {
    const names = C.lexical(q, items), turn = ++textTurn;
    const paint = (hits, note) => { main.innerHTML = `<section><h1>“${esc(q)}”</h1>${note}<div class="grid">${hits.slice(0, 48).map(h => tile(h.i)).join("")}</div></section>`; };
    const semantic = async () => {
      paint(names, '<div data-load="text"><p>Searching by meaning…</p></div>');
      try { const r = await call("describe", { q }); put("text", 1); if (turn === textTurn && /^#find/.test(location.hash)) paint(C.rrf([names, r.hits]), '<p class="fine">Matched by name and by what the pictures show.</p>'); }
      catch { if (turn === textTurn) paint(names, "<p>The language model could not be loaded. These are matches by name.</p>"); }
    };
    if (get("text")) return void semantic();
    paint(names, `<div class="ask"><p>${names.length ? "These match by name." : "No names match."} Nazar can also search by what a picture shows, such as “red brick fort” or “blue flower with five petals”. That needs another download of about 65 MB, once.</p><button class="go" id="semantic">Search by description</button></div>`);
    $("#semantic").onclick = semantic;
  }
  function savedScreen() {
    const list = saved.map(k => byWiki.get(k)).filter(i => i !== undefined);
    main.innerHTML = `<section><h1>Saved</h1>${list.length ? `<div class="grid">${list.map(tile).join("")}</div>` : "<p>Nothing saved yet. Open any match and press Save.</p>"}</section>
      <section class="about"><h2>About Nazar</h2><p>Your picture is turned into a list of numbers on this device and compared with ${items.length.toLocaleString("en-IN")} entries. It is never uploaded. Opening an entry loads its text and more pictures from Wikipedia and Wikimedia Commons.</p><p>It is often wrong: in tests on unseen photos the right answer came first about a third of the time and in the first five about half the time. It recognises kinds of products, not exact brands or models. It doesn't identify people.</p><p>Pictures and facts: Wikimedia Commons, Wikidata, Wikipedia and iNaturalist, under the licences shown on each entry. Model: CLIP ViT-B/16 by OpenAI.</p>
      ${past.length ? '<button id="forget">Clear your last looks</button>' : ""}</section>`;
  }

  function render() {
    const h = location.hash.slice(1) || "home", cut = h.indexOf("/"), page = cut < 0 ? h : h.slice(0, cut); let arg = ""; try { arg = cut < 0 ? "" : decodeURIComponent(h.slice(cut + 1)); } catch { /* malformed link */ }
    document.querySelectorAll("#nav a").forEach(a => a.toggleAttribute("aria-current", a.hash === "#" + page)); worker?.postMessage({ op: "drop" });
    $("#q").value = page === "find" ? arg : "";
    ({ home, look: lookScreen, item: () => item(arg), find: () => find(arg), saved: savedScreen }[page] || home)();
  }
  const scrolls = new Map(); let at = location.hash;
  addEventListener("hashchange", () => { render(); scrollTo(0, scrolls.get(location.hash) || 0); at = location.hash; });
  addEventListener("scroll", () => { if (at === location.hash) scrolls.set(at, scrollY); }, { passive: true });

  // ---- events ----
  document.addEventListener("error", e => { if (e.target.tagName === "IMG") e.target.classList.add("gone"); }, true);
  document.addEventListener("click", e => {
    const t = e.target.closest("button,a"); if (!t) return;
    if (t.dataset.open) $(t.dataset.open === "cam" ? "#cam" : "#file").click();
    else if (t.dataset.kind) { const k = t.dataset.kind; if (location.hash === "#look") { look.kind = k; paintLook(); } else { browseKind = k; browseCount = 24; order = shuffled(k); $("#browse").innerHTML = order.slice(0, 24).map(tile).join(""); document.querySelectorAll("[data-kind]").forEach(b => b.setAttribute("aria-pressed", b.dataset.kind === k)); $("#more").hidden = order.length <= 24; } }
    else if (t.id === "more") { $("#browse").insertAdjacentHTML("beforeend", order.slice(browseCount, browseCount + 24).map(tile).join("")); browseCount += 24; t.hidden = browseCount >= order.length; }
    else if (t.id === "retry") run();
    else if (t.id === "save") { const k = t.dataset.key, on = !saved.includes(k); saved = on ? [k, ...saved] : saved.filter(s => s !== k); put("saved", saved); t.setAttribute("aria-pressed", on); $("span", t).textContent = on ? "Saved" : "Save"; }
    else if (t.id === "forget") { past = []; put("past", past); savedScreen(); toast("Cleared"); }
  });
  for (const id of ["#cam", "#file"]) $(id).onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) openPicture(f); };
  $("#find").onsubmit = e => { e.preventDefault(); const q = $("#q").value.trim(); if (q) { $("#q").blur(); location.hash = `#find/${enc(q)}`; } };
  addEventListener("paste", e => { const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith("image/")); if (f) { e.preventDefault(); openPicture(f); } });
  addEventListener("dragover", e => { e.preventDefault(); document.body.classList.add("drop"); });
  addEventListener("dragleave", e => { if (!e.relatedTarget) document.body.classList.remove("drop"); });
  addEventListener("drop", e => { e.preventDefault(); document.body.classList.remove("drop"); const f = e.dataTransfer.files[0]; if (f) openPicture(f); });
  // crop box
  let drag = null;
  document.addEventListener("pointerdown", e => { const box = e.target.closest("#box"); if (!box) return; const r = $("#stage").getBoundingClientRect(); drag = { h: e.target.dataset.h || "move", x: e.clientX, y: e.clientY, w: r.width, t: r.height, from: look.box }; box.setPointerCapture(e.pointerId); e.preventDefault(); });
  document.addEventListener("pointermove", e => { if (!drag) return; look.box = C.dragBox(drag.from, drag.h, (e.clientX - drag.x) / drag.w, (e.clientY - drag.y) / drag.t); placeBox(); });
  for (const n of ["pointerup", "pointercancel"]) document.addEventListener(n, () => { if (!drag) return; const moved = JSON.stringify(drag.from) !== JSON.stringify(look.box); drag = null; if (moved) run(); });
  let keyTimer;
  document.addEventListener("keydown", e => {
    if (e.target.id !== "box" || !/^Arrow/.test(e.key)) return; e.preventDefault(); const s = 0.04, dx = e.key === "ArrowLeft" ? -s : e.key === "ArrowRight" ? s : 0, dy = e.key === "ArrowUp" ? -s : e.key === "ArrowDown" ? s : 0;
    look.box = C.dragBox(look.box, e.shiftKey ? "se" : "move", dx, dy); placeBox(); clearTimeout(keyTimer); keyTimer = setTimeout(run, 500);
  });

  // ---- start ----
  main.innerHTML = '<section><p class="fine">Opening the index…</p></section>';
  fetch("index/catalog.json").then(r => { if (!r.ok) throw 0; return r.json(); }).then(c => { items = c.items; items.forEach((x, i) => byWiki.set(keyOf(x), i)); render(); })
    .catch(() => { main.innerHTML = '<section><h1>The index could not be loaded</h1><p>Check your connection and reload the page.</p></section>'; });
  if ("serviceWorker" in navigator && !/nkApp/.test(navigator.userAgent)) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
