{
  const $ = (s, r = document) => r.querySelector(s), { esc, SOURCES } = Core, main = $("#main"), box = $("#q");
  const T = new Map(DATA.topics.map(t => [t.id, t])), ix = Core.index(DATA.topics), KEY = "muftpedia.v1", REPO = "https://github.com/Nitesh123-Nits/AppRepo/issues/new";
  const every = [...new Map(DATA.topics.flatMap(t => t.links.map(l => [l.url, { ...l, topic: t.id }]))).values()];
  const book = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16l-5-4-5 4z"/></svg>';
  let store = Core.EMPTY(); try { store = Core.clean(JSON.parse(localStorage.getItem(KEY))); } catch { }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); return true; } catch { toast("This browser isn't keeping saved links"); return false; } };
  let timer; function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(timer); timer = setTimeout(() => t.classList.remove("on"), 2400); }

  // ---- pieces ----
  const shown = new Map(); // url -> item, so a tap on Save knows what it is saving
  const FLAG = { mix: "Some parts paid", hi: "Hindi available", acct: "Needs an account" };
  function linkRow(l, where = "") {
    shown.set(l.url, l); const kept = !!store.saved[l.url], kind = DATA.kinds[l.kind] || l.kind;
    return `<li><div><a class="go${store.opened[l.url] ? " seen" : ""}" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)}</a>${l.note ? `<p>${esc(l.note)}</p>` : ""}<p class="meta"><b>${esc(kind || "Link")}</b><span>${esc(Core.host(l.url))}</span>${(l.flags || []).map(f => `<span>${FLAG[f]}</span>`).join("")}${where && T.has(where) ? `<a href="#t-${where}">${esc(T.get(where).name)}</a>` : ""}</p></div><button class="keep" data-save="${esc(l.url)}" aria-pressed="${kept}" aria-label="Save ${esc(l.title)}">${book}</button></li>`;
  }
  const topicLinks = ids => `<div class="see">${ids.map(id => `<a href="#t-${id}">${esc(T.get(id).name)}</a>`).join("")}</div>`;
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

  // ---- live results: endless, mixed from open libraries ----
  let run = 0, watcher;
  const memo = new Map();
  async function get(url) {
    if (memo.has(url)) return memo.get(url);
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
    try { const r = await fetch(url, { signal: stop.signal }); if (!r.ok) throw new Error(r.status); const j = await r.json(); if (j.error) throw new Error("refused"); if (memo.size > 200) memo.clear(); memo.set(url, j); return j; } finally { clearTimeout(t); }
  }
  const liveBox = title => `<section class="live"><h2>${title}</h2><p class="soft" style="margin-top:8px">Fetched as you scroll from open libraries. Unlike the links above, nobody has reviewed these.</p><div data-else></div><div class="chips" data-chips="live"></div><ul class="links" data-live></ul><div class="load" data-foot></div></section>`;
  function startLive(q, cat, ask) {
    const id = ++run, root = $(".live", main), list = $("[data-live]", root), foot = $("[data-foot]", root), names = Core.sourcesFor(cat, ask);
    let only = "", state, busy = false, seen;
    const chips = () => { $("[data-chips]", root).innerHTML = [["", "Everything"], ...names.map(n => [n, SOURCES[n].name])].map(([k, n]) => `<button type="button" data-src="${k}" aria-pressed="${k === only}">${n}</button>`).join(""); };
    const reset = () => { state = Object.fromEntries((only ? [only] : names).map(n => [n, { page: 0, more: true, failed: false }])); seen = new Set(); list.innerHTML = ""; chips(); more(); };
    $("[data-else]", root).innerHTML = `<p class="note">Search for “${esc(q)}” on ${Core.ELSEWHERE.map(([n, f]) => `<a href="${esc(f(q))}" target="_blank" rel="noopener">${n}</a>`).join(", ")}.</p>`;
    async function more() {
      if (busy || id !== run) return; const mine = state, live = Object.entries(mine).filter(([, s]) => s.more && !s.failed); if (!live.length) return finish(mine);
      busy = true; foot.textContent = "Loading more…";
      const got = await Promise.all(live.map(async ([n, s]) => {
        const src = SOURCES[n]; try { const r = src.read(await get(src.url(q, s.page, ask)), s.page); s.page++; s.more = r.more && r.items.length > 0; return r.items.map(x => ({ ...x, kind: src.kind })); } catch { s.failed = true; return []; }
      }));
      busy = false; if (id !== run) return; if (mine !== state) return more();
      const fresh = Core.interleave(got).filter(x => Core.safeUrl(x.url) && !seen.has(x.url) && seen.add(x.url));
      list.insertAdjacentHTML("beforeend", fresh.map(x => linkRow(x)).join("")); foot.textContent = "";
      if (!Object.values(mine).some(s => s.more && !s.failed)) return finish(mine);
      requestAnimationFrame(() => { if (id === run && foot.getBoundingClientRect().top < innerHeight + 700) more(); });
    }
    function finish(mine) {
      const bad = Object.entries(mine).filter(([, s]) => s.failed).map(([n]) => n), all = bad.length === Object.keys(mine).length;
      foot.innerHTML = (bad.length ? `<p>${all ? (navigator.onLine === false ? "You're offline, so live results can't load." : "Live results can't load here right now.") : "Some libraries didn't answer."} Open the search there: ${bad.map(n => `<a href="${esc(SOURCES[n].page(q, ask))}" target="_blank" rel="noopener">${SOURCES[n].name}</a>`).join(", ")}.</p><button class="btn line" type="button" data-retry style="margin-top:12px">Try again</button>` : `<p>${seen.size ? "That's everything these libraries have." : `Nothing in ${only ? SOURCES[only].name : "these libraries"} for “${esc(q)}”.`}</p>`);
    }
    root.onclick = e => { const b = e.target.closest("[data-src]"); if (b) { only = b.dataset.src; reset(); } else if (e.target.closest("[data-retry]")) reset(); };
    watcher?.disconnect(); watcher = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) state ? more() : reset(); }, { rootMargin: "700px" }); watcher.observe(foot);
  }

  // ---- views ----
  const views = {
    home() {
      const t = DATA.topics[Core.dayNumber(new Date()) * 37 % DATA.topics.length], h = DATA.hero;
      const counts = c => DATA.topics.filter(x => x.cat === c).length;
      return ["", `<section class="band blue wall"><h1>The encyclopedia of free ways to learn, earn and make things</h1><p>Learn to ${h.map(([w, id], i) => `${i === h.length - 1 ? "or " : ""}<a href="#${id === "az" ? "az" : "t-" + id}">${esc(w)}</a>`).join(", ")}.</p><button class="btn hi" type="button" data-random>Take me somewhere</button></section>
        <section class="band"><h2>${DATA.topics.length} topics, ${every.length} hand-picked links</h2><div class="cats">${Object.entries(DATA.cats).map(([k, c]) => `<a href="#c-${k}"><b>${esc(c.name)}</b><i>${counts(k)}</i><span>${esc(c.about)}</span></a>`).join("")}</div></section>
        <section class="band today"><div class="two"><div><h2>Today: ${esc(t.name)}</h2><p>${esc(t.intro)}</p><a class="btn" href="#t-${t.id}">See ${plural(t.links.length, "free resource")}</a></div>${steps(t)}</div></section>
        <section class="band facts"><div><h3>What counts as free</h3><p>You can get real use from every link without paying. Where a site also sells something or needs an account, its entry says so.</p></div><div><h3>How links are kept working</h3><p>A program opens every link each week and flags the dead ones for replacement. Some sites turn programs away, so tell us if you find one broken. Last full check: ${new Date(DATA.checked + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.</p></div><div><h3>Can't find a subject?</h3><p>Search for anything. If there's no page yet, you get live results from open libraries. You can also <a href="${suggest()}" target="_blank" rel="noopener">suggest a link</a>.</p></div></section>`];
    },
    c(id) {
      const c = DATA.cats[id]; if (!c) return views.missing(); const list = DATA.topics.filter(t => t.cat === id);
      return [c.name, `<section class="band blue"><a class="crumb" href="#home">Home</a><h1>${esc(c.name)}</h1><p class="lead">${esc(c.about)}.</p></section><section class="band" style="padding-top:12px"><ul class="links">${list.map(t => `<li style="grid-template-columns:1fr"><div><a class="go" href="#t-${t.id}">${esc(t.name)}</a><p>${esc(t.intro)}</p><p class="meta"><span>${plural(t.links.length, "resource")}</span></p></div></li>`).join("")}</ul></section>`];
    },
    t(id) {
      const t = T.get(id); if (!t) return views.missing(); const c = DATA.cats[t.cat], own = store.own.filter(x => x.topic === id);
      const kinds = [...new Set(t.links.map(l => l.kind))];
      return [t.name, `<section class="band blue"><a class="crumb" href="#c-${t.cat}">${esc(c.name)}</a><h1>${esc(t.name)}</h1><p class="lead">${esc(t.intro)}</p></section>
        <section class="band page"><aside class="start"><h2>Start here</h2>${steps(t)}</aside><div><h2>Free resources</h2>
        ${kinds.length > 2 ? `<div class="chips" data-chips="kind"><button type="button" data-kind="" aria-pressed="true">All ${t.links.length}</button>${kinds.map(k => `<button type="button" data-kind="${k}" aria-pressed="false">${DATA.kinds[k]}</button>`).join("")}</div>` : ""}
        <ul class="links" id="picks">${t.links.map(l => linkRow(l)).join("")}</ul>
        ${own.length ? `<h3 style="margin-top:30px">Added by you</h3><ul class="links">${own.map(l => linkRow({ ...l, kind: "Your link" }).replace('</p></div>', `</p><button class="btn line" style="margin-top:8px;min-height:44px" type="button" data-drop="${esc(l.url)}">Remove</button></div>`)).join("")}</ul>` : ""}
        <details><summary>Add a link to this page</summary><form class="own" id="own"><p class="soft">It's kept on this device.</p><label>Name<input id="own-title" required maxlength="200"></label><label>Link<input id="own-url" inputmode="url" required placeholder="https://" maxlength="2000"></label><label>Why it's useful<input id="own-note" maxlength="300"></label><div class="row"><button class="btn">Add link</button><a href="${suggest(t)}" target="_blank" rel="noopener">Suggest it for everyone</a></div></form></details>
        <h3 style="margin-top:26px">See also</h3>${topicLinks(t.related)}</div></section>
        <div class="band" style="border-top:2px solid var(--ink)">${liveBox("Keep going")}</div>`, () => {
        startLive(t.live, c, t.ask);
        $("#own").onsubmit = e => { e.preventDefault(); let raw = $("#own-url").value.trim(); if (!/^[a-z]+:/i.test(raw)) raw = "https://" + raw; const url = Core.safeUrl(raw), title = $("#own-title").value.trim(); if (!url || !title) return toast("Enter a name and a full web address"); if ([...t.links, ...store.own.filter(x => x.topic === id)].some(x => x.url === url)) return toast("That link is already on this page"); store.own.push({ topic: id, title, url, note: $("#own-note").value.trim() }); if (persist()) toast("Link added"); draw(true); };
      }];
    },
    find(id, q) {
      const r = Core.search(ix, q), lead = r.topics[0], cat = lead ? DATA.cats[lead.cat] : null, near = r.topics.slice(0, 6);
      return [`Search: ${q}`, `<section class="band blue"><h1>${esc(q)}</h1>${near.length ? `<div class="see" style="margin-top:14px">${near.map(t => `<a href="#t-${t.id}">${esc(t.name)}</a>`).join("")}</div>` : `<p class="lead">There's no page on this yet. Live results from open libraries are below.</p>`}</section>
        ${r.links.length ? `<section class="band" style="padding-bottom:10px"><h2>Hand-picked</h2><ul class="links">${r.links.slice(0, 12).map(l => linkRow(l, l.topic)).join("")}</ul></section>` : ""}<div class="band">${liveBox("From open libraries")}</div>`, () => startLive(q, lead?.cat === "health" ? null : cat, lead?.ask || "")];
    },
    az() {
      const groups = new Map(); [...DATA.topics].sort((a, b) => a.name.localeCompare(b.name)).forEach(t => { const k = t.name[0].toUpperCase(); groups.set(k, [...(groups.get(k) || []), t]); });
      return ["A to Z", `<section class="band"><h1>All ${DATA.topics.length} topics</h1><div class="az" style="margin-top:14px"><div>${[...groups].map(([k, l]) => `<section id="letter-${k}"><h2>${k}</h2><ul>${l.map(t => `<li><a href="#t-${t.id}">${esc(t.name)}</a></li>`).join("")}</ul></section>`).join("")}</div><nav class="thumb" aria-label="Jump to letter">${[...groups.keys()].map(k => `<a href="#az" data-letter="${k}">${k}</a>`).join("")}</nav></div></section>`];
    },
    explore() {
      return ["Explore", `<section class="band blue"><h1>Wander</h1><p class="lead">An endless mix from every subject. Scroll until something catches you.</p><button class="btn hi" style="margin-top:18px" type="button" data-shuffle>Shuffle</button></section><section class="band" style="padding-top:10px"><ul class="links" id="mix"></ul><div class="load" id="mixfoot">Loading more…</div></section>`, () => {
        const id = ++run; let seed = wander, pool = [], at = 0;
        const more = () => { if (id !== run) return; if (at >= pool.length) { pool = Core.shuffled(every, seed++); at = 0; } $("#mix").insertAdjacentHTML("beforeend", pool.slice(at, at += 20).map(l => linkRow(l, l.topic)).join("")); };
        more(); watcher?.disconnect(); watcher = new IntersectionObserver(es => es.some(e => e.isIntersecting) && more(), { rootMargin: "900px" }); watcher.observe($("#mixfoot"));
      }];
    },
    saved() {
      const s = Object.entries(store.saved).sort((a, b) => b[1].at - a[1].at), going = DATA.topics.filter(t => t.steps.some((_, i) => store.steps[`${t.id}:${i}`]));
      return ["Saved", `<section class="band blue"><h1>Saved</h1><p class="lead">${s.length ? `${plural(s.length, "link")} kept on this device.` : "Nothing saved yet. Tap the bookmark beside any link to keep it here."}</p></section><section class="band" style="padding-top:20px">
        ${going.length ? `<h2>Topics you've started</h2><ul class="links" style="margin-bottom:34px">${going.map(t => `<li style="grid-template-columns:1fr"><div><a class="go" href="#t-${t.id}">${esc(t.name)}</a><p>${t.steps.filter((_, i) => store.steps[`${t.id}:${i}`]).length} of ${plural(t.steps.length, "step")} done</p></div></li>`).join("")}</ul>` : ""}
        ${s.length ? `<h2>Links</h2><ul class="links">${s.map(([url, x]) => linkRow({ ...x, url })).join("")}</ul>` : `<a class="btn" href="#explore">Find something to save</a>`}
        <details style="margin-top:28px"><summary>Move your saved links to another device</summary><div class="own"><p>Copy the text below, then paste it into this box on the other device and choose Restore.</p><label>Backup text<textarea id="backup" rows="5" spellcheck="false">${esc(JSON.stringify(store))}</textarea></label><div class="row"><button class="btn" type="button" data-copy>Copy</button><button class="btn line" type="button" data-restore>Restore</button></div></div></details></section>`];
    },
    missing: () => ["Not found", `<section class="band blue"><h1>That page doesn't exist</h1><p class="lead">It may have been renamed. Search above, or <a href="#az">see every topic</a>.</p></section>`],
  };
  const steps = t => `<ol class="steps">${t.steps.map((s, i) => `<li><label><input type="checkbox" id="${t.id}-${i}" data-step="${t.id}:${i}"${store.steps[`${t.id}:${i}`] ? " checked" : ""}><span>${esc(s)}</span></label></li>`).join("")}</ol>`;
  const suggest = t => `${REPO}?title=${encodeURIComponent("Muftpedia: " + (t ? "link for " + t.name : "suggestion"))}&body=${encodeURIComponent("Link:\nWhy it's useful:\nWhat's free:")}`;
  let wander = Date.now() % 1e6, asked = "", lastHash = null; const scrolls = new Map();

  function draw(stay) {
    const hash = location.hash, r = Core.route(hash), q = asked || (r.view === "find" ? r.id.replace(/-/g, " ") : ""), y = scrollY;
    run++; watcher?.disconnect(); shown.clear();
    const [title, html, ready] = asked ? views.find("", q) : (views[r.view] || views.missing)(r.id, q);
    main.innerHTML = html; document.title = title ? `${title} · Muftpedia` : "Muftpedia"; ready?.();
    if (asked || r.view === "find") box.value = q; else if (!stay) box.value = "";
    const tab = asked ? "" : r.view; document.querySelectorAll("#nav a").forEach(a => a.hash === "#" + tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    if (stay) scrollTo(0, y); else { scrollTo(0, back ? scrolls.get(hash) || 0 : 0); if (lastHash !== null) main.focus({ preventScroll: true }); } back = false; lastHash = hash;
  }
  let back = false; history.scrollRestoration = "manual";
  addEventListener("scroll", () => lastHash !== null && scrolls.set(lastHash, scrollY), { passive: true });
  addEventListener("popstate", () => { back = scrolls.has(location.hash) && !clicked; });
  let clicked = false;
  addEventListener("hashchange", () => { if (location.hash === "#main") return; asked = ""; draw(); clicked = false; });

  $("#find").addEventListener("submit", e => { e.preventDefault(); const q = box.value.trim(); if (!Core.words(q).length) return box.focus(); box.blur(); const h = Core.findHash(q); clicked = true; if (h && "#" + h !== location.hash) location.hash = h; else { asked = h ? "" : q; draw(); clicked = false; } });
  document.addEventListener("click", e => {
    const el = s => e.target.closest(s); let b;
    if ((b = el('a[href^="#"]'))) { if (b.id === "skip") { e.preventDefault(); main.focus(); } else if (b.dataset.letter) { e.preventDefault(); $("#letter-" + b.dataset.letter).scrollIntoView(); } else { clicked = true; if (b.hash === location.hash) { asked = ""; draw(); clicked = false; } } }
    else if ((b = el("a.go"))) { store.opened[b.getAttribute("href")] = Date.now(); b.classList.add("seen"); persist(); }
    else if ((b = el("[data-save]"))) { const u = b.dataset.save, l = shown.get(u), on = !store.saved[u]; if (on) store.saved[u] = { title: l.title, note: l.note || "", kind: l.kind || "", at: Date.now() }; else delete store.saved[u]; b.setAttribute("aria-pressed", on); if (persist()) toast(on ? "Saved" : "Removed from saved"); }
    else if (el("[data-random]")) { clicked = true; location.hash = "t-" + DATA.topics[Math.floor(Math.random() * DATA.topics.length)].id; }
    else if (el("[data-shuffle]")) { wander = Math.floor(Math.random() * 1e6); draw(); }
    else if ((b = el("[data-kind]"))) { const t = T.get(Core.route(location.hash).id), k = b.dataset.kind; b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); $("#picks").innerHTML = t.links.filter(l => !k || l.kind === k).map(l => linkRow(l)).join(""); }
    else if ((b = el("[data-drop]"))) { const id = Core.route(location.hash).id; store.own = store.own.filter(x => !(x.topic === id && x.url === b.dataset.drop)); persist(); toast("Link removed"); draw(true); }
    else if (el("[data-copy]")) { const t = $("#backup"); navigator.clipboard?.writeText(t.value).then(() => toast("Copied"), () => { t.select(); toast("Select the text and copy it"); }); }
    else if (el("[data-restore]")) { try { const j = JSON.parse($("#backup").value); if (!j || j.v !== 1) throw 0; store = Core.merge(store, j); if (persist()) toast("Restored"); draw(true); } catch { toast("That isn't a Muftpedia backup"); } }
  });
  document.addEventListener("change", e => { const k = e.target.dataset?.step; if (!k) return; if (e.target.checked) store.steps[k] = 1; else delete store.steps[k]; persist(); });
  draw();
  if ("serviceWorker" in navigator && /(^|\.)github\.io$|^localhost$/.test(location.hostname) && !window.Capacitor) navigator.serviceWorker.register("sw.js").catch(() => { });
}
