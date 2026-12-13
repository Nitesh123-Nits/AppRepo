(function () {
  "use strict";
  const { SECTIONS, TONES, topics, byId, segments, search, hike, isQuestion, assignVoices } = window.CO;
  const A = window.COAudio;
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
  let state = { saved: [], done: [], theme: "", rate: 1, voice: "f1", tone: "natural" };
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
  const playable = list => list.map(t => ({ id: t.id, title: t.title, segs: segments(t) }));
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
    if (b.type === "say" || b.type === "bad") return `<article class="answer ${b.type}" ${tap}><header><span>${b.type === "bad" ? "Don't say this" : esc(b.label)}</span><button class="round sm" data-only="${i}" aria-label="Listen to this ${b.type === "bad" ? "warning" : "answer"}">${icon("play")}</button></header><p>“${esc(b.text)}”</p></article>`;
    if (b.type === "follow") return `<article class="answer follow" ${tap}><header><span>Follow-up</span><button class="round sm" data-only="${i}" aria-label="Listen to this follow-up">${icon("play")}</button></header><h4>${esc(b.label)}</h4><p>“${esc(b.text)}”</p></article>`;
    if (b.type === "h") return `<h3 ${tap}>${esc(b.text)}</h3>`;
    if (b.type === "li") return `<p class="li" ${tap}>${esc(b.text)}</p>`;
    if (b.type === "p") return `<p class="lead" ${tap}>${esc(b.text)}</p>`;
    return `<div class="note ${b.type}" ${tap}><b>${HEAD[b.type]}</b> ${esc(b.text)}</div>`;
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
      A.stop(); clearInterval(timer);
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
    $("#nextq").onclick = () => { A.stop(); practice(true); scrollTo(0, 0); };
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

  async function settings() {
    view.innerHTML = `${top("Settings", "#/")}
    <h2>Theme</h2><div class="seg">${[["", "Auto"], ["light", "Light"], ["dark", "Dark"]].map(([v, l]) => `<button data-theme-set="${v}" class="${state.theme === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <h2>Reading speed</h2><div class="seg">${A.RATES.map(r => `<button data-rate="${r}" class="${state.rate === r ? "on" : ""}">${r}×</button>`).join("")}</div>
    <h2 id="voices-head">Voice</h2><div id="voices"><p class="fine">Loading voices…</p></div>
    <h2>Tone</h2><div class="seg">${TONES.map(t => `<button data-tone="${t.id}" class="${state.tone === t.id ? "on" : ""}">${t.name}</button>`).join("")}</div>
    <p class="fine">Audio uses your phone's or browser's text-to-speech. For more natural voices on Android, open Settings → Text-to-speech and install English (India) voice data, then reopen this app.</p>
    <h2>Progress</h2><p class="fine">${state.done.length} practised · ${state.saved.length} bookmarked. Stored only on this device.</p>
    <button class="btn wide ghost" id="reset">Reset progress</button>`;
    $("#reset").onclick = () => { if (confirm("Clear practised marks and bookmarks?")) { state.done = []; state.saved = []; persist(); settings(); } };
    const slots = assignVoices(await A.voices());
    if (!$("#voices")) return;
    const choice = v => `<div class="vrow ${state.voice === v.id ? "on" : ""}">
      <button class="vpick" data-voice="${v.id}" aria-pressed="${state.voice === v.id}"><span class="radio"></span><span><b>${v.name}</b><small>${v.style}${v.real ? "" : " · made by changing pitch"}</small></span></button>
      <button class="round sm" data-preview="${v.id}" aria-label="Preview ${v.name}">${icon("play")}</button></div>`;
    $("#voices").innerHTML = [["f", "Female"], ["m", "Male"]].map(([g, l]) => `<h3>${l}</h3>${slots.filter(v => v.gender === g).map(choice).join("")}`).join("");
  }

  // ---------- player bar ----------
  const player = $("#player");
  let followed = "";
  function renderPlayer() {
    const s = A.state();
    document.body.classList.toggle("listening", s.active);
    player.hidden = !s.active;
    if (s.active) {
      player.innerHTML = `<div class="bar"><i style="width:${s.total ? (100 * s.idx) / s.total : 0}%"></i></div>
      <a class="now" href="${byId.has(s.id) ? "#/t/" + s.id : "#/settings"}"><b>${esc(s.title)}</b><span>${s.count > 1 ? `${s.at + 1} of ${s.count} · ` : ""}${s.playing ? "Playing" : "Paused"}</span></a>
      <a class="ib" href="#/settings" aria-label="Change voice">${icon("mic")}</a>
      <button class="ib" data-pl="rate" aria-label="Speed">${state.rate}×</button>
      <button class="ib" data-pl="prev" aria-label="Previous">${icon("prev")}</button>
      <button class="round" data-pl="toggle" aria-label="${s.playing ? "Pause" : "Play"}">${icon(s.playing ? "pause" : "play")}</button>
      <button class="ib" data-pl="next" aria-label="Next">${icon("next")}</button>
      <button class="ib" data-pl="close" aria-label="Stop">${icon("x")}</button>`;
    }
    mark();
  }
  // Highlight the text being read, and follow it on screen.
  function mark() {
    $$(".speaking").forEach(e => e.classList.remove("speaking"));
    const s = A.state();
    if (!s.active || !s.seg) { followed = ""; return; }
    // Play-all moves from topic to topic: keep the open page in step.
    if (s.playing && s.count > 1 && location.hash.startsWith("#/t/") && location.hash !== "#/t/" + s.id) { history.replaceState(null, "", "#/t/" + s.id); route(); return; }
    if (location.hash !== "#/t/" + s.id && !location.hash.startsWith("#/practice")) return;
    if (location.hash.startsWith("#/practice") && s.id !== practiceState.id) return;
    const el = $(`[data-block="${s.seg.block}"]`, view);
    if (!el) return;
    el.classList.add("speaking");
    const key = s.id + ":" + s.seg.block;
    if (s.playing && key !== followed) { followed = key; el.scrollIntoView({ block: "center", behavior: "smooth" }); }
  }
  player.onclick = e => {
    const a = e.target.closest("[data-pl]")?.dataset.pl;
    if (a === "toggle") A.toggle();
    if (a === "prev") A.step(-1);
    if (a === "next") A.step(1);
    if (a === "close") A.stop();
    if (a === "rate") { state.rate = A.RATES[(A.RATES.indexOf(state.rate) + 1) % A.RATES.length]; persist(); A.setOptions({ rate: state.rate }); renderPlayer(); }
  };

  // ---------- events ----------
  function preview(voice) {
    A.play([{ id: "test", title: "Voice preview", voice, segs: [
      { block: -2, voice: "q", text: "Can you tell me about yourself?" },
      { block: -2, voice: "a", text: "Sure. I enjoy solving hard problems, and I like to explain them clearly." }
    ] }]);
  }
  function playTopic(id, block, only) {
    const t = byId.get(id);
    if (!t) return;
    const segs = segments(t);
    let from = 0, to;
    if (block !== undefined) from = Math.max(0, segs.findIndex(s => s.block === block));
    if (only) to = segs.reduce((end, s, i) => (s.block === block ? i + 1 : end), from);
    followed = "";
    A.play([{ id, title: t.title, segs }], { from, to });
  }
  const currentTopic = () => (location.hash.startsWith("#/practice") ? practiceState.id : location.hash.replace("#/t/", ""));

  view.addEventListener("click", e => {
    const el = q => e.target.closest(q);
    let b;
    if ((b = el("[data-only]"))) return playTopic(currentTopic(), +b.dataset.only, true);
    if ((b = el("[data-play]"))) return playTopic(b.dataset.play);
    if ((b = el("[data-ask]"))) { const t = byId.get(b.dataset.ask); return A.play([{ id: t.id, title: t.title, segs: segments(t).filter(s => s.block === -1) }]); }
    if ((b = el("[data-playsec]"))) {
      const k = b.dataset.playsec;
      const list = k === "saved" ? state.saved.map(id => byId.get(id)).filter(Boolean) : inSection(k);
      if (!list.length) return;
      A.play(playable(list));
      location.hash = "#/t/" + list[0].id;
      return;
    }
    if ((b = el("[data-block]")) && !String(getSelection())) return playTopic(currentTopic(), +b.dataset.block);
    if ((b = el("[data-save]"))) { flip("saved", b.dataset.save); b.classList.toggle("on"); b.setAttribute("aria-pressed", has("saved", b.dataset.save)); return toast(has("saved", b.dataset.save) ? "Bookmarked" : "Bookmark removed"); }
    if ((b = el("[data-done]"))) { flip("done", b.dataset.done); const on = has("done", b.dataset.done); b.classList.toggle("on", on); b.classList.toggle("ghost", !on); b.innerHTML = `${icon("check")} ${on ? "Practised" : "Mark as practised"}`; return; }
    if ((b = el("[data-pool]"))) { practiceState.pool = b.dataset.pool; A.stop(); return practice(true); }
    if ((b = el("[data-theme-set]"))) { state.theme = b.dataset.themeSet; persist(); theme(); return settings(); }
    if ((b = el("[data-voice]"))) {
      state.voice = b.dataset.voice; persist(); A.setOptions({ voice: state.voice });
      $$(".vrow", view).forEach(r => { const on = !!$(`[data-voice="${state.voice}"]`, r); r.classList.toggle("on", on); $(".vpick", r).setAttribute("aria-pressed", on); });
      return preview(state.voice);
    }
    if ((b = el("[data-preview]"))) return preview(b.dataset.preview);
    if ((b = el("[data-tone]"))) { state.tone = b.dataset.tone; persist(); A.setOptions({ tone: state.tone }); $$("[data-tone]", view).forEach(x => x.classList.toggle("on", x === b)); return preview(state.voice); }
    if ((b = el("[data-rate]"))) { state.rate = +b.dataset.rate; persist(); A.setOptions({ rate: state.rate }); $$("[data-rate]", view).forEach(x => x.classList.toggle("on", x === b)); return; }
  });
  view.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-block]")) { e.preventDefault(); playTopic(currentTopic(), +e.target.dataset.block); }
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
    mark();
  }

  $("#tabs").innerHTML = [["", "home", "Home"], ["practice", "mic", "Practice"], ["search", "search", "Search"], ["saved", "save", "Saved"], ["settings", "gear", "Settings"]]
    .map(([p, i, l]) => `<a href="#/${p}" data-tab="${p}">${icon(i)}<span>${l}</span></a>`).join("");

  A.setOptions({
    rate: state.rate, voice: state.voice, tone: state.tone, onChange: renderPlayer,
    onError: () => toast("Could not read aloud. Check that a text-to-speech voice is installed, or pick another in Settings.")
  });
  addEventListener("hashchange", () => { followed = ""; route(); scrollTo(0, 0); });
  addEventListener("pagehide", () => A.stop());
  window.Capacitor?.Plugins?.App?.addListener("backButton", () => { if (location.hash && location.hash !== "#/") history.back(); else window.Capacitor.Plugins.App.exitApp(); });
  theme(); route();
  if ("serviceWorker" in navigator && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
