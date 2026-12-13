(function () {
  "use strict";
  const { SECTIONS, topics, byId, search, hike, isQuestion } = window.CO;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const ICON = {
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.2c2.6.2 4.5 2.3 4.5 5.3"/>',
    briefcase: '<rect x="3" y="7.5" width="18" height="12" rx="2.5"/><path d="M9 7.5V6a2 2 0 012-2h2a2 2 0 012 2v1.5M3 12.5h18"/>',
    chat: '<path d="M4 5h12a2 2 0 012 2v6a2 2 0 01-2 2H9l-5 4V7a2 2 0 012-2z"/><path d="M8 9h6M8 12h4"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    chess: '<path d="M9 9l-1 8h8l-1-8M6.5 20.5h11M8 17h8"/><circle cx="12" cy="6" r="3"/>',
    rupee: '<path d="M7 5h10M7 9h10M7 5c6 0 6 8 0 8l7 6.5"/>',
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M4 7.5l8 6 8-6"/>',
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
    pause: '<path d="M8 5.5v13M16 5.5v13" stroke-width="3.2"/>',
    prev: '<path d="M7 5.5v13M18 6l-9 6 9 6z"/>',
    next: '<path d="M17 5.5v13M6 6l9 6-9 6z"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    home: '<path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6h-6v6H5a1 1 0 01-1-1z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3"/>',
    save: '<path d="M7 4h10a1 1 0 011 1v15l-6-4-6 4V5a1 1 0 011-1z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>'
  };
  const icon = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

  // ---------- saved state ----------
  const KEY = "corner-office-v1";
  let state = { saved: [], done: [], theme: "" };
  try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* storage blocked */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked */ } };
  const has = (k, id) => state[k].includes(id);
  const flip = (k, id) => { state[k] = has(k, id) ? state[k].filter(x => x !== id) : [...state[k], id]; persist(); };

  function toast(msg) {
    $(".toast")?.remove();
    const d = document.createElement("div");
    d.className = "toast"; d.role = "status"; d.textContent = msg;
    document.body.append(d);
    setTimeout(() => d.remove(), 3200);
  }

  // ---------- views ----------
  const view = $("#view");
  const inSection = id => topics.filter(t => t.section === id);
  const examples = list => list.reduce((n, t) => n + t.blocks.filter(b => b.type === "say").length, 0);

  const row = t => `<li class="row ${has("done", t.id) ? "done" : ""}" data-topic="${t.id}">
    <a href="#/t/${t.id}"><span class="t">${esc(t.title)}</span><span class="s">${examplesLabel(t)}${has("done", t.id) ? " · practised" : ""}</span></a>
    <button class="round" data-play="${t.id}" aria-label="Listen: ${esc(t.title)}">${icon("play")}</button></li>`;
  const examplesLabel = t => {
    const n = t.blocks.filter(b => b.type === "say").length;
    return n ? `${n} ${isQuestion(t) ? "sample answer" : "example"}${n > 1 ? "s" : ""}` : "Guide";
  };

  function home() {
    const done = state.done.length;
    view.innerHTML = `
    <header class="hero">
      <div class="brand">${icon("briefcase")} Corner Office</div>
      <h1>Say it well.<br>Get what you earned.</h1>
      <p>Interviews, salary talks, office politics and everyday conversations, with answers you can read or listen to.</p>
      <div class="stats"><span><b>${topics.length}</b> topics</span><span><b>${examples(topics)}</b> examples</span><span><b>${done}</b> practised</span></div>
    </header>
    <a class="searchbar" href="#/search">${icon("search")}<span>Search: notice period, credit, raise…</span></a>
    <div class="actions">
      <a class="action gold" href="#/practice">${icon("mic")}<b>Mock interview</b><span>A random question and a timer</span></a>
      <button class="action" data-playsec="hr">${icon("play")}<b>Listen on the go</b><span>Plays the whole HR round</span></button>
    </div>
    <h2>Explore</h2>
    <div class="grid">${SECTIONS.map(s => {
      const list = inSection(s.id);
      const d = list.filter(t => has("done", t.id)).length;
      return `<a class="card sec-${s.id}" href="#/s/${s.id}"><span class="badge">${icon(s.icon)}</span><b>${s.name}</b><span class="s">${s.blurb}</span>
        <span class="meter"><i style="width:${(100 * d) / list.length}%"></i></span><span class="count">${list.length} topics</span></a>`;
    }).join("")}</div>
    <p class="fine">Sample answers are starting points. Replace the details with your own true facts and numbers. Laws and company policies differ, so check yours before acting on a legal or contract point.</p>`;
  }

  function section(id) {
    const s = SECTIONS.find(x => x.id === id);
    if (!s) return home();
    const list = inSection(id);
    const groups = [...new Set(list.map(t => t.group))];
    view.innerHTML = `${top(s.name, "#/")}
    <div class="sechead sec-${id}"><span class="badge big">${icon(s.icon)}</span><div><h1>${s.name}</h1><p>${s.blurb}</p></div></div>
    <button class="btn wide" data-playsec="${id}">${icon("play")} Play all ${list.length} topics</button>
    ${id === "salary" ? calculator() : ""}
    ${groups.map(g => `<h2>${esc(g)}</h2><ul class="list">${list.filter(t => t.group === g).map(row).join("")}</ul>`).join("")}`;
    if (id === "salary") bindCalculator();
  }

  const calculator = () => `<div class="calc"><h3>Hike calculator</h3><p>Compare fixed pay per year, before tax.</p>
    <label>Current fixed (₹ per year)<input id="cur" type="number" inputmode="numeric" placeholder="1200000"></label>
    <label>Offered fixed (₹ per year)<input id="off" type="number" inputmode="numeric" placeholder="1700000"></label>
    <output id="hike">Enter both amounts.</output></div>`;
  function bindCalculator() {
    const run = () => {
      const r = hike(+$("#cur").value, +$("#off").value);
      $("#hike").textContent = r ? `${r.percent >= 0 ? "Hike" : "Cut"} of ${Math.abs(r.percent)}% · ${r.monthly >= 0 ? "+" : "−"}₹${Math.abs(r.monthly).toLocaleString("en-IN")} a month before tax` : "Enter both amounts.";
    };
    $("#cur").oninput = $("#off").oninput = run;
  }

  const top = (title, back, extra = "") => `<nav class="top"><a href="${back}" aria-label="Back">${icon("back")}</a><span>${esc(title)}</span>${extra || "<i></i>"}</nav>`;

  const HEAD = { why: "Why they ask", avoid: "Avoid", tip: "Tip" };
  function blockHtml(t, b, i) {
    const tap = `data-block="${i}" tabindex="0" role="button"`;
    if (b.type === "say" || b.type === "bad") return `<article class="answer ${b.type}" ${tap}><header><h5>${b.type === "bad" ? "Don't say this" : esc(b.label)}</h5><button class="round sm" data-from="${i}" aria-label="Listen from here">${icon("play")}</button></header><p>“${esc(b.text)}”</p></article>`;
    if (b.type === "follow") return `<article class="answer follow" ${tap}><header><h5>Follow-up question</h5><button class="round sm" data-from="${i}" aria-label="Listen from here">${icon("play")}</button></header><h4>${esc(b.label)}</h4><p>“${esc(b.text)}”</p></article>`;
    if (b.type === "h") return `<h3 ${tap}>${esc(b.text)}</h3>`;
    if (b.type === "li") return `<p class="li" ${tap}>${esc(b.text)}</p>`;
    if (b.type === "p") return `<p class="lead" ${tap}>${esc(b.text)}</p>`;
    return `<p class="note ${b.type}" ${tap}><b>${HEAD[b.type]}:</b> ${esc(b.text)}</p>`;
  }

  function topic(id) {
    const t = byId.get(id);
    if (!t) return home();
    const list = inSection(t.section);
    const i = list.indexOf(t);
    const s = SECTIONS.find(x => x.id === t.section);
    view.innerHTML = `${top(s.name, "#/s/" + t.section, `<button class="ib ${has("saved", id) ? "on" : ""}" data-save="${id}" aria-label="Bookmark" aria-pressed="${has("saved", id)}">${icon("save")}</button>`)}
    <div class="qhead sec-${t.section}"><span>${esc(t.group)}</span><h1 data-block="-1" tabindex="0" role="button">${esc(t.title)}</h1>
      <button class="btn" data-play="${id}">${icon("play")} Listen to all</button><small>Tap any text to hear it from there.</small></div>
    <div class="body">${t.blocks.map((b, k) => blockHtml(t, b, k)).join("")}</div>
    <button class="btn wide ${has("done", id) ? "on" : "ghost"}" data-done="${id}">${icon("check")} ${has("done", id) ? "Practised" : "Mark as practised"}</button>
    <div class="pager">${i > 0 ? `<a href="#/t/${list[i - 1].id}"><small>Previous</small>${esc(list[i - 1].title)}</a>` : "<span></span>"}
      ${i < list.length - 1 ? `<a class="nx" href="#/t/${list[i + 1].id}"><small>Next</small>${esc(list[i + 1].title)}</a>` : "<span></span>"}</div>`;
  }

  let timer = 0;
  const practiceState = { pool: "all", id: "" };
  function practice(newOne) {
    clearInterval(timer);
    const pool = topics.filter(t => isQuestion(t) && (practiceState.pool === "all" || t.section === practiceState.pool) && t.blocks.some(b => b.type === "say"));
    if (newOne || !pool.some(t => t.id === practiceState.id)) {
      const rest = pool.filter(t => t.id !== practiceState.id && !has("done", t.id));
      const from = rest.length ? rest : pool.filter(t => t.id !== practiceState.id);
      practiceState.id = from[Math.floor(Math.random() * from.length)].id;
    }
    const t = byId.get(practiceState.id);
    view.innerHTML = `${top("Mock interview", "#/")}
    <div class="seg">${[["all", "Both"], ["hr", "HR"], ["manager", "Manager"]].map(([v, l]) => `<button data-pool="${v}" class="${practiceState.pool === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <div class="stage"><span>Interviewer asks</span><h1>${esc(t.title)}</h1>
      <button class="btn ghost" data-ask="${t.id}">${icon("play")} Hear the question</button></div>
    <div class="clock" id="clock">90</div>
    <button class="btn wide" id="go">${icon("mic")} Start answering aloud</button>
    <button class="btn wide ghost" id="reveal">Show sample answers</button>
    <div class="body" id="answers" hidden>${t.blocks.map((b, k) => blockHtml(t, b, k)).join("")}</div>
    <button class="btn wide ghost" id="nextq">${icon("next")} Next question</button>`;
    $("#go").onclick = () => {
      window.Listen.pause(); clearInterval(timer);
      const until = Date.now() + 90000;
      timer = setInterval(() => {
        const c = $("#clock");
        if (!c) return clearInterval(timer);
        const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
        c.textContent = left; c.classList.toggle("low", left <= 15);
        if (!left) { clearInterval(timer); toast("Time. Compare with the sample answers."); }
      }, 250);
    };
    $("#reveal").onclick = () => { clearInterval(timer); $("#answers").hidden = false; $("#reveal").hidden = true; flipOn("done", t.id); };
    $("#nextq").onclick = () => { window.Listen.stop(); practice(true); scrollTo(0, 0); };
  }
  const flipOn = (k, id) => { if (!has(k, id)) flip(k, id); };

  let query = "";
  function searchView() {
    view.innerHTML = `${top("Search", "#/")}<input id="q" class="input" type="search" placeholder="notice period, credit, raise…" value="${esc(query)}" autocomplete="off"><div id="results"></div>`;
    const run = () => {
      query = $("#q").value;
      const found = search(query);
      $("#results").innerHTML = found.length ? `<ul class="list">${found.map(row).join("")}</ul>` : `<p class="empty">${query.trim() ? "Nothing matched. Try one simple word." : "Type a situation or a question."}</p>`;
    };
    $("#q").oninput = run; run(); $("#q").focus();
  }

  function saved() {
    const list = state.saved.map(id => byId.get(id)).filter(Boolean);
    view.innerHTML = `${top("Bookmarks", "#/")}${list.length ? `<button class="btn wide" data-playsec="saved">${icon("play")} Play bookmarks</button><ul class="list">${list.map(row).join("")}</ul>` : `<p class="empty">Bookmark a topic with the ribbon at the top of its page and it appears here.</p>`}`;
  }

  function settings() {
    view.innerHTML = `${top("Settings", "#/")}
    <h2>Theme</h2><div class="seg">${[["", "Auto"], ["light", "Light"], ["dark", "Dark"]].map(([v, l]) => `<button data-theme-set="${v}" class="${state.theme === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <h2>Audio</h2><button class="btn wide" data-audio="voice">${icon("play")} Voice, style and speed</button>
    <p class="fine">Choose a female or male voice, a style and a tone, and tap Hear to try each one. Playlists, sleep timer and background reading are in the same place.</p>
    <h2>Progress</h2><p class="fine">${state.done.length} practised · ${state.saved.length} bookmarked. Stored only on this device.</p>
    <button class="btn wide ghost" id="reset">Reset progress</button>`;
    $("#reset").onclick = () => { if (confirm("Clear practised marks and bookmarks?")) { state.done = []; state.saved = []; persist(); settings(); } };
  }

  // ---------- events ----------
  const L = () => window.Listen;
  const playList = (ids, name) => L().play(ids, 0, name);
  const onPractice = () => location.hash.startsWith("#/practice");
  // The page the player reads: a topic, or the sample answers once revealed in a mock interview.
  const currentId = () => {
    if (onPractice()) return $("#answers") && !$("#answers").hidden ? practiceState.id : null;
    const id = location.hash.startsWith("#/t/") ? location.hash.slice(4) : "";
    return byId.has(id) ? id : null;
  };

  view.addEventListener("click", e => {
    const el = q => e.target.closest(q);
    let b;
    if ((b = el("[data-from]"))) return L().playAt($(`[data-block="${b.dataset.from}"]`, view));
    if ((b = el("[data-play]"))) {
      const t = byId.get(b.dataset.play), ids = inSection(t.section).map(x => x.id);
      return L().play(ids, ids.indexOf(t.id), SECTIONS.find(s => s.id === t.section).name);
    }
    if ((b = el("[data-ask]"))) { L().pause(); return L().speak(byId.get(b.dataset.ask).title); }
    if ((b = el("[data-playsec]"))) {
      const k = b.dataset.playsec;
      const list = k === "saved" ? state.saved.map(id => byId.get(id)).filter(Boolean) : inSection(k);
      return playList(list.map(t => t.id), k === "saved" ? "Bookmarks" : SECTIONS.find(s => s.id === k).name);
    }
    if ((b = el("[data-audio]"))) return L().open(b.dataset.audio);
    // Once the player is open it handles taps on text itself.
    if ((b = el("[data-block]")) && !L().isOpen && !String(getSelection())) return L().playAt(b);
    if ((b = el("[data-save]"))) { flip("saved", b.dataset.save); b.classList.toggle("on"); b.setAttribute("aria-pressed", has("saved", b.dataset.save)); return toast(has("saved", b.dataset.save) ? "Bookmarked" : "Bookmark removed"); }
    if ((b = el("[data-done]"))) { flip("done", b.dataset.done); const on = has("done", b.dataset.done); b.classList.toggle("on", on); b.classList.toggle("ghost", !on); b.innerHTML = `${icon("check")} ${on ? "Practised" : "Mark as practised"}`; return; }
    if ((b = el("[data-pool]"))) { practiceState.pool = b.dataset.pool; L().stop(); return practice(true); }
    if ((b = el("[data-theme-set]"))) { state.theme = b.dataset.themeSet; persist(); theme(); return settings(); }
  });
  view.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-block]")) { e.preventDefault(); L().playAt(e.target); }
  });

  function theme() {
    const dark = state.theme ? state.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    $('meta[name="theme-color"]').content = dark ? "#0e1422" : "#f6f3ec";
  }
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", theme);

  function route() {
    clearInterval(timer);
    const [, page = "", arg] = location.hash.split("/");
    ({ "": home, s: () => section(arg), t: () => topic(arg), practice: () => practice(false), search: searchView, saved, settings }[page] || home)();
    $$("#tabs a").forEach(a => a.classList.toggle("on", a.dataset.tab === page));
  }

  $("#tabs").innerHTML = [["", "home", "Home"], ["practice", "mic", "Practice"], ["search", "search", "Search"], ["saved", "save", "Saved"], ["settings", "gear", "Settings"]]
    .map(([p, i, l]) => `<a href="#/${p}" data-tab="${p}">${icon(i)}<span>${l}</span></a>`).join("");

  addEventListener("hashchange", () => { route(); scrollTo(0, 0); });
  window.Capacitor?.Plugins?.App?.addListener("backButton", () => {
    if (window.Listen.back()) return;
    if (location.hash && location.hash !== "#/") history.back(); else window.Capacitor.Plugins.App.exitApp();
  });
  theme(); route();
  window.Listen.init({
    app: "corner-office",
    items: () => SECTIONS.flatMap(s => inSection(s.id).map(t => ({ id: t.id, title: t.title, group: s.name }))),
    currentId,
    queueFor: id => (onPractice() ? [id] : inSection(byId.get(id).section).map(t => t.id)),
    open: id => { location.hash = "#/t/" + id; },
    root: () => (onPractice() ? $("#answers") : view)
  });
  if ("serviceWorker" in navigator && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
