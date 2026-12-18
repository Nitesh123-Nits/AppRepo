// Stoa screens, part 2: Now (situations), Practice and its tools, Library, Settings, Search, Journal.
(() => {
  const App = StoaApp, { C, A, S, D, esc, ic, $ } = App, A2 = App.actions, today = App.today;
  const row = (h, c = "") => `<div class="row ${c}">${h}</div>`;
  const dlabel = ts => C.shortDate(C.dkey(new Date(ts)));
  const head = (icon, title, why) => `<section class="toolhead"><div class="ticon">${ic(icon, 30, 1.5)}</div><div><h1>${esc(title)}</h1><p class="muted">${esc(why)}</p></div></section>`;

  // ---------- NOW (situations) ----------
  const SIT_TOOL = { furious: "cooldown", anxious: "premed", decision: "decide", failed: "setback", criticized: "reframe", insulted: "reframe", comparing: "reframe", stuck: "stop", overwhelmed: "control", outage: "stop", afraid: "discomfort", waiting: "control", revenge: "cooldown", sleep: "retreat", money: "control", unfair: "reframe", burnout: "retreat", success: "loss", difficult: "reframe", rejected: "setback" };
  App.routes.sos = id => {
    if (id) return sosDetail(id);
    App.after = () => { const q = $("#sit-q"); q?.addEventListener("input", () => { const v = q.value.trim().toLowerCase(); document.querySelectorAll(".sit").forEach(el => el.hidden = v && !el.dataset.s.includes(v)); }); };
    return `<section class="pagehead"><h1>What is happening right now?</h1><p class="muted">Pick the moment. Get the Stoic move, what to say to yourself, and three steps.</p></section>
    <input id="sit-q" class="in search" placeholder="Filter: anger, money, boss, fear..." aria-label="Filter situations">
    <div class="sits">${D.situations.map(x => `<a class="sit" href="#/sos/${x.id}" data-s="${esc((x.t + " " + x.feel + " " + x.move).toLowerCase())}"><span class="sicon">${ic(x.icon, 22)}</span><b>${esc(x.t)}</b>${ic("chevron", 16)}</a>`).join("")}</div>`;
  };
  function sosDetail(id) {
    const x = D.situations.find(s => s.id === id); if (!x) return App.routes.sos();
    const tid = SIT_TOOL[id], tool = tid && D.tools.find(t => t.id === tid), les = App.lessonById(x.lesson);
    return `<section class="sos-head"><span class="sicon big">${ic(x.icon, 30)}</span><h1>${esc(x.t)}</h1><p class="muted">${esc(x.feel)}</p></section>
    <div class="card move"><div class="eyebrow">The Stoic move</div><p class="serif big">${esc(x.move)}</p></div>
    <div class="card say"><div class="eyebrow">Say to yourself</div><p class="serif">&ldquo;${esc(x.say)}&rdquo;</p><button class="btn ghost" data-act="copysay" data-arg="${esc(x.id)}">Copy</button></div>
    <div class="card"><div class="eyebrow">Three steps</div><ol class="steps">${x.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol></div>
    <div class="card avoid"><div class="eyebrow">Avoid</div><p>${esc(x.avoid)}</p></div>
    ${tool ? `<a class="card cont" href="#/tool/${tool.id}"><span class="ticon sm">${ic(tool.icon, 22)}</span><div><b class="serif">${esc(tool.t)}</b><small class="muted">${esc(tool.why)}</small></div>${ic("chevron", 18)}</a>` : ""}
    ${les ? `<a class="card cont" href="#/lesson/${x.lesson}"><span class="ticon sm">${ic("book", 22)}</span><div><b class="serif">Read the lesson</b><small class="muted">${x.lesson.replace("-", ".")} ${esc(les.l.t)}</small></div>${ic("chevron", 18)}</a>` : ""}
    <p class="foot muted">If you feel unsafe, or this is more than a hard moment, please contact someone you trust or local emergency services. In India: 112 for emergencies, Tele-MANAS 14416 for mental health support.</p>`;
  }
  A2.copysay = id => { const x = D.situations.find(s => s.id === id); if (x) App.copy(x.say); };

  // ---------- PRACTICE ----------
  const count = t => t.coll ? (S.get().entries[t.coll] || []).length : 0;
  App.routes.practice = () => {
    const groups = [["Quick resets", ["stop", "cooldown", "retreat", "above"]], ["Think it through", ["control", "reframe", "premed", "decide", "setback", "ten", "loss"]], ["Train and reflect", ["discomfort", "weeks", "charter"]]];
    return `<section class="pagehead"><h1>Practice</h1><p class="muted">Stoicism is trained, not read. Pick a tool, spend a few minutes.</p></section>` +
      groups.map(([g, ids]) => `<h2 class="sec">${g}</h2><div class="tools">${ids.map(id => { const t = D.tools.find(x => x.id === id), n = count(t); return `<a class="tool" href="#/tool/${id}"><span class="ticon">${ic(t.icon, 24)}</span><div><b>${esc(t.t)}</b><small>${esc(t.why)}</small></div><span class="tmeta">${t.mins} min${n ? ` · ${n} saved` : ""}</span></a>`; }).join("")}</div>`).join("") +
      `<p class="foot"><a href="#/journal">Open my journal</a></p>`;
  };

  App.routes.tool = id => {
    const t = D.tools.find(x => x.id === id); if (!t) return App.routes.practice();
    return ({ guided, form: formTool, custom: customTool })[t.kind](t);
  };

  // --- guided
  function guided(t) {
    App.after = () => {
      let i = 0, iv = null, el = 0; const box = $("#g"), n = t.steps.length, fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      const tick = st => { el++; const ring = $("#gr"); if (!ring) return; const left = Math.max(0, st.secs - el); ring.innerHTML = A.ring(Math.min(1, el / st.secs), 84, 6) + `<i>${left ? fmt(left) : "Done"}</i>`; if (!left) { clearInterval(iv); ring.classList.add("pulse"); } };
      function draw() {
        clearInterval(iv); el = 0; const st = t.steps[i], last = i === n - 1;
        box.innerHTML = `<div class="gstep"><div class="gdots">${t.steps.map((_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</div><div class="eyebrow">Step ${i + 1} of ${n}</div><h2 class="serif">${esc(st.title)}</h2><p class="gtext">${esc(st.text)}</p>${st.secs ? `<div class="gtimer"><div class="ringbox big" id="gr">${A.ring(0, 84, 6)}<i>${fmt(st.secs)}</i></div></div>` : ""}<div class="row"><button class="btn ghost" id="g-prev" ${i ? "" : "disabled"}>Back</button><button class="btn gold grow" id="g-next">${last ? "Finish" : "Next"}</button></div></div>`;
        $("#g-prev").onclick = () => { i = Math.max(0, i - 1); draw(); };
        $("#g-next").onclick = () => { if (last) { finish(); } else { i++; draw(); } };
        if (st.secs) iv = setInterval(() => tick(st), 1000);
      }
      function finish() {
        if (t.id === "stop") { const d = S.day(today()); d.stops = (d.stops || 0) + 1; S.save(); }
        box.innerHTML = `<div class="gstep center"><div class="ticon big">${ic("check", 34, 2)}</div><h2 class="serif">Well done.</h2><p class="gtext">A pause is a rep. Carry the calm into what is next.</p><div class="row"><a class="btn gold grow" href="#/practice">Back to Practice</a><button class="btn ghost" id="g-again">Again</button></div></div>`;
        $("#g-again").onclick = () => { i = 0; draw(); };
      }
      App.cleanup = () => clearInterval(iv); draw();
    };
    return `${head(t.icon, t.t, t.why)}<div class="card gbox" id="g"></div>`;
  }

  // --- form tools
  const fieldHtml = f => {
    const id = "ff-" + f.k, lab = `<label class="lbl" for="${id}">${esc(f.l)}</label>${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ""}`;
    if (f.type === "area") return lab + `<textarea class="in" id="${id}" name="${f.k}" rows="3" maxlength="3000"></textarea>`;
    if (f.type === "choice") return `<div class="lbl">${esc(f.l)}</div><div class="chips wrap">${f.options.map(o => `<label class="chip"><input type="radio" name="${f.k}" value="${esc(o)}"><span>${esc(o)}</span></label>`).join("")}</div>`;
    if (f.type === "date") return lab + `<input class="in" type="date" id="${id}" name="${f.k}" value="${C.addDays(today(), 14)}">`;
    return lab + `<input class="in" id="${id}" name="${f.k}" maxlength="300">`;
  };
  function formTool(t) {
    const list = S.get().entries[t.coll] || [];
    App.after = () => {
      $("#tf").addEventListener("submit", ev => {
        ev.preventDefault(); const fd = new FormData(ev.target), v = {};
        for (const f of t.fields) { const x = String(fd.get(f.k) || "").trim(); if (x) v[f.k] = x.slice(0, 3000); }
        if (!v[t.fields[0].k]) { App.toast("Please fill in the first field"); return; }
        const arr = S.get().entries[t.coll]; arr.unshift({ id: S.uid(), ts: Date.now(), v }); if (arr.length > 300) arr.length = 300; S.save();
        App.toast("Saved to your journal"); App.render(); $("#hist")?.scrollIntoView({ behavior: "smooth" });
      });
    };
    const hist = list.slice(0, 12).map(e => `<details class="card hist"><summary><b>${esc(e.v[t.fields[0].k] || "Entry")}</b><span class="muted sm">${dlabel(e.ts)}${e.v.review ? ` · review ${C.shortDate(e.v.review)}` : ""}</span></summary>
      ${t.fields.filter(f => e.v[f.k]).map(f => `<div class="kv"><div class="k">${esc(f.l)}</div><div class="v">${esc(e.v[f.k]).replace(/\n/g, "<br>")}</div></div>`).join("")}
      ${t.after ? `<label class="lbl" for="af-${e.id}">After the fact: how did it turn out? What did I learn?</label><textarea class="in" id="af-${e.id}" rows="2" maxlength="3000" data-after="${t.coll}:${e.id}">${esc(e.after || "")}</textarea>` : ""}
      <button class="btn ghost danger" data-act="delentry" data-arg="${t.coll}:${e.id}">${ic("trash", 16)} Delete</button></details>`).join("");
    return `${head(t.icon, t.t, t.why)}
    <form id="tf" class="card form">${t.fields.map(fieldHtml).join("")}<button class="btn gold wide" type="submit">Save</button></form>
    ${list.length ? `<h2 class="sec" id="hist">Your entries (${list.length})</h2>${hist}` : `<p class="muted center" id="hist">Entries you save appear here, privately on this device.</p>`}`;
  }
  A2.delentry = arg => { const [c, id] = arg.split(":"), arr = S.get().entries[c]; const i = arr.findIndex(e => e.id === id); if (i >= 0 && confirm("Delete this entry?")) { arr.splice(i, 1); S.save(); App.render(true); } };
  document.addEventListener("input", e => { const a = e.target.dataset?.after; if (!a) return; const [c, id] = a.split(":"), en = S.get().entries[c]?.find(x => x.id === id); if (en) { en.after = e.target.value; S.save(); } });

  // --- custom tools
  function customTool(t) { return ({ control: controlTool, discomfort: discomfortTool, weeks: weeksTool, charter: charterTool })[t.id](t); }

  const BK = { mine: ["Mine", "Up to me: my choices, effort, judgments"], partly: ["Partly mine", "I influence it, but do not control it"], not: ["Not mine", "Outside my control: let go of the outcome"] };
  function controlTool(t) {
    const s = S.get(), items = s.controls, by = b => items.filter(i => i.bucket === b);
    App.after = () => { $("#ci")?.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); A2.cadd("mine"); } }); };
    const insight = !items.length ? "" : by("not").length > by("mine").length ? `Most of what is weighing on you is outside your control. Put your energy into the ${by("mine").length || "few"} thing${by("mine").length === 1 ? "" : "s"} on your own list.` : by("partly").length ? "For 'partly mine' items, split them again: the effort is mine, the result is not." : "A good list. Now choose one 'mine' item and write the first action.";
    return `${head(t.icon, t.t, t.why)}
    <div class="card"><label class="lbl" for="ci">Something on my mind</label><input id="ci" class="in" maxlength="200" placeholder="e.g. whether I get the job offer">
      <div class="row3"><button class="btn gold" data-act="cadd" data-arg="mine">Mine</button><button class="btn" data-act="cadd" data-arg="partly">Partly</button><button class="btn ghost" data-act="cadd" data-arg="not">Not mine</button></div></div>
    ${["mine", "partly", "not"].map(b => `<div class="bucket ${b}"><div class="bh"><b>${BK[b][0]}</b><small>${BK[b][1]}</small><span>${by(b).length}</span></div>${by(b).map(i => `<div class="bi"><span>${esc(i.text)}</span><button class="icbtn" data-act="cmove" data-arg="${i.id}" aria-label="Move to next list">${ic("wave", 16)}</button><button class="icbtn" data-act="cdel" data-arg="${i.id}" aria-label="Delete">${ic("trash", 16)}</button></div>`).join("") || `<div class="muted sm bi">Nothing yet</div>`}</div>`).join("")}
    ${insight ? `<div class="card say"><p class="serif">${insight}</p></div>` : ""}
    ${items.length ? `<button class="btn ghost" data-act="cclear">Clear all</button>` : ""}`;
  }
  A2.cadd = b => { const el = $("#ci"), v = el.value.trim(); if (!v) { App.toast("Type something first"); el.focus(); return; } S.get().controls.unshift({ id: S.uid(), text: v.slice(0, 200), bucket: b }); S.save(); App.render(true); $("#ci")?.focus(); };
  A2.cmove = id => { const it = S.get().controls.find(i => i.id === id), o = ["mine", "partly", "not"]; if (it) { it.bucket = o[(o.indexOf(it.bucket) + 1) % 3]; S.save(); App.render(true); } };
  A2.cdel = id => { const a = S.get().controls, i = a.findIndex(x => x.id === id); if (i >= 0) { a.splice(i, 1); S.save(); App.render(true); } };
  A2.cclear = () => { if (confirm("Clear the whole list?")) { S.get().controls = []; S.save(); App.render(true); } };

  function discomfortTool(t) {
    const s = S.get(), tk = today(), week = Array.from({ length: 7 }, (_, i) => C.addDays(tk, -i));
    const wk = Object.values(s.discomfort).reduce((a, l) => a + l.filter(d => week.includes(d)).length, 0);
    return `${head(t.icon, t.t, t.why)}
    <div class="card say"><p class="serif">${wk} challenge${wk === 1 ? "" : "s"} in the last 7 days.</p><p class="muted sm">Choose safe, reasonable discomforts. This is training, not punishment. Skip anything that could affect your health, such as fasting, if you have a medical condition.</p></div>
    <div class="list">${D.discomfortList.map(x => { const l = s.discomfort[x.id] || [], on = l.includes(tk); return `<div class="les ${on ? "done" : ""}"><button class="tickbtn ${on ? "on" : ""}" data-act="disc" data-arg="${x.id}" aria-label="${on ? "Undo today" : "Done today"}">${on ? ic("check", 18, 2.4) : ""}</button><div><b>${esc(x.t)}</b><span class="muted sm">${l.length ? `${l.length} time${l.length > 1 ? "s" : ""} · last ${C.shortDate(l[l.length - 1])}` : "Not yet"}</span></div></div>`; }).join("")}</div>`;
  }
  A2.disc = id => { const s = S.get(), l = s.discomfort[id] = s.discomfort[id] || [], k = today(), i = l.indexOf(k); if (i >= 0) l.splice(i, 1); else { l.push(k); l.sort(); App.toast("Hardship rehearsed. Well done."); } S.save(); App.render(true); };

  function weeksTool(t) {
    const s = S.get(), w = C.lifeWeeks(s.dob, today());
    App.after = () => { const cv = $("#wk"); if (!cv || !w) return; const W = cv.parentElement.clientWidth, gap = 1.2, cell = (W - gap * 51) / 52, H = Math.ceil(90 * (cell + gap)), r = devicePixelRatio || 1, cs = getComputedStyle(document.documentElement);
      cv.width = W * r; cv.height = H * r; cv.style.height = H + "px"; const g = cv.getContext("2d"); g.scale(r, r);
      const gold = cs.getPropertyValue("--gold").trim() || "#d8b46a", line = cs.getPropertyValue("--line2").trim() || "#2a3350", hi = cs.getPropertyValue("--text").trim() || "#fff";
      for (let i = 0; i < w.total; i++) { const x = (i % 52) * (cell + gap), y = Math.floor(i / 52) * (cell + gap); g.fillStyle = i < w.lived ? gold : line; g.globalAlpha = i < w.lived ? .85 : 1; g.fillRect(x, y, cell, cell); }
      g.globalAlpha = 1; const x = (w.lived % 52) * (cell + gap), y = Math.floor(w.lived / 52) * (cell + gap); g.fillStyle = hi; g.fillRect(x - 1, y - 1, cell + 2, cell + 2); };
    return `${head(t.icon, t.t, t.why)}
    <div class="card"><label class="lbl" for="dob">Date of birth (stays on this device)</label><input id="dob" class="in" type="date" data-act="setdob" value="${esc(s.dob)}" max="${today()}"></div>
    ${w ? `<div class="stats"><div class="stat"><b>${w.age}</b><span>years old</span></div><div class="stat"><b>${w.lived.toLocaleString()}</b><span>weeks lived</span></div><div class="stat"><b>${w.left.toLocaleString()}</b><span>weeks to 90</span></div></div>
    <div class="card"><canvas id="wk" aria-label="Life in weeks grid: each row is a year of 52 weeks"></canvas><p class="muted sm">Each row is one year, each square one week, up to age 90. The bright square is this week. It is a thinking tool, not a prediction.</p></div>
    <div class="card say"><p class="serif">There are many weeks ahead and each can be used on purpose. What is one thing you would put in the next four?</p></div>` : `<p class="muted center">Add your date of birth to see your weeks.</p>`}`;
  }
  A2.setdob = (_, el) => { const v = el.value; if (C.valid(v) && v <= today()) { S.get().dob = v; S.save(); App.render(true); } };

  function charterTool(t) {
    const ch = S.get().charter, filled = D.charterFields.filter(f => (ch[f.k] || "").trim());
    return `${head(t.icon, t.t, t.why)}
    <div class="card form">${D.charterFields.map(f => `<label class="lbl" for="c-${f.k}">${esc(f.l)}</label><div class="hint">${esc(f.hint)}</div><textarea class="in" id="c-${f.k}" rows="2" maxlength="1000" data-ch="${f.k}">${esc(ch[f.k] || "")}</textarea>`).join("")}<p class="muted sm">Saved as you type. Read it aloud once a week.</p></div>
    ${filled.length ? `<h2 class="sec">Your charter</h2><section class="charter">${A.laurel(140)}<h2 class="serif">My Stoic Charter</h2>${filled.map(f => `<div class="ckv"><div class="k">${esc(f.l.replace(/\.\.\.$/, ""))}</div><p>${esc(ch[f.k]).replace(/\n/g, "<br>")}</p></div>`).join("")}${A.laurel(140)}</section><button class="btn gold wide" data-act="copych">Copy my charter</button>` : ""}`;
  }
  document.addEventListener("input", e => { const k = e.target.dataset?.ch; if (k) { S.get().charter[k] = e.target.value; S.save(); } });
  A2.copych = () => { const ch = S.get().charter; App.copy("My Stoic Charter\n\n" + D.charterFields.filter(f => ch[f.k]?.trim()).map(f => `${f.l}\n${ch[f.k].trim()}`).join("\n\n")); };

  // ---------- LIBRARY ----------
  const SEG = [["people", "Thinkers"], ["terms", "Glossary"], ["read", "Reading"], ["quotes", "Quotes"], ["saved", "Saved"]];
  App.routes.lib = (tab = "people") => {
    const seg = `<nav class="seg" aria-label="Library sections">${SEG.map(([id, t]) => `<a href="#/lib/${id}" class="${id === tab ? "on" : ""}">${t}</a>`).join("")}</nav>`;
    return `<section class="pagehead"><h1>Library</h1><p class="muted">The people, the vocabulary and the books behind the practice.</p></section>${seg}${({ people: libPeople, terms: libTerms, read: libRead, quotes: libQuotes, saved: libSaved }[tab] || libPeople)()}`;
  };
  const libPeople = () => `<div class="pgrid">${D.people.map(p => `<a class="pcard" href="#/person/${p.id}">${A.bust(p.bust)}<b>${esc(p.name)}</b><small>${esc(p.dates)}</small><span class="muted sm">${esc(p.role)}</span></a>`).join("")}</div>`;
  const libTerms = () => {
    App.after = () => { const q = $("#tq"); q?.addEventListener("input", () => { const v = q.value.trim().toLowerCase(); document.querySelectorAll(".term").forEach(el => el.hidden = v && !el.dataset.s.includes(v)); }); };
    return `<input id="tq" class="in search" placeholder="Search terms..." aria-label="Search glossary"><div class="terms">${D.glossary.map(g => `<div class="term" data-s="${esc((g.w + " " + g.g + " " + g.d).toLowerCase())}"><div class="th"><b>${esc(g.w)}</b>${g.g ? `<span class="gk">${esc(g.g)}</span>` : ""}</div><p>${esc(g.d)}</p></div>`).join("")}</div>`;
  };
  const libRead = () => `<h2 class="sec">The ancient texts</h2><div class="books">${D.reading.primary.map(b => `<div class="book">${ic("book", 20)}<div><b>${esc(b.t)}</b><small>${esc(b.by)}</small><p>${esc(b.note)}</p></div></div>`).join("")}</div>
    <h2 class="sec">Modern guides</h2><div class="books">${D.reading.modern.map(b => `<div class="book">${ic("book", 20)}<div><b>${esc(b.t)}</b><small>${esc(b.by)}</small><p>${esc(b.note)}</p></div></div>`).join("")}</div><p class="muted sm">${esc(D.reading.note)}</p>`;
  const libQuotes = () => D.quotes.map((q, i) => App.quoteCard(q, "Q:" + i, { cls: "compact" })).join("");
  const libSaved = () => {
    const bm = S.get().bm, ls = bm.filter(x => x.startsWith("L:")).map(x => App.lessonById(x.slice(2))).filter(Boolean), qs = bm.filter(x => x.startsWith("Q:")).map(x => [x, App.quoteById(x)]).filter(x => x[1]);
    if (!ls.length && !qs.length) return `<p class="muted center pad">Nothing saved yet. Tap the bookmark on a lesson or a quote.</p>`;
    return (ls.length ? `<h2 class="sec">Lessons</h2><div class="list">${ls.map(({ m, l }) => `<a class="les" href="#/lesson/${l.id}"><span class="num">${l.id.replace("-", ".")}</span><div><b>${esc(l.t)}</b><small>${esc(m.title)}</small></div><span class="tick">${ic("chevron", 16)}</span></a>`).join("")}</div>` : "") + (qs.length ? `<h2 class="sec">Quotes</h2>${qs.map(([id, q]) => App.quoteCard(q, id, { cls: "compact" })).join("")}` : "");
  };

  App.routes.person = id => {
    const p = D.people.find(x => x.id === id); if (!p) return App.routes.lib();
    return `<section class="person"><div class="pbust">${A.bust(p.bust)}</div><div class="eyebrow">${esc(p.role)}</div><h1>${esc(p.name)}</h1><div class="muted">${esc(p.dates)}</div><p class="idea">${esc(p.line)}</p></section>
    <article class="lesson"><p>${esc(p.story)}</p>
    <div class="card"><div class="eyebrow">Core ideas</div><ul class="bul">${p.ideas.map(i => `<li>${esc(i)}</li>`).join("")}</ul></div>
    <div class="card do"><div class="eyebrow">What to take from them</div><p>${esc(p.learn)}</p></div>
    <div class="card"><div class="eyebrow">Read</div><p>${esc(p.read)}</p></div>
    <p class="muted sm">Portraits in this app are stylised illustrations, not likenesses.</p></article>`;
  };

  // ---------- SETTINGS ----------
  App.routes.settings = () => {
    const s = S.get();
    return `<section class="pagehead"><h1>Settings</h1></section>
    <div class="card"><div class="lbl">Theme</div><div class="chips">${[["dark", "Night"], ["light", "Parchment"], ["system", "Match device"]].map(([v, n]) => `<button class="chip ${s.theme === v ? "on" : ""}" data-act="theme" data-arg="${v}">${n}</button>`).join("")}</div>
      <div class="lbl">Text size</div><div class="chips">${[[1, "Normal"], [1.1, "Large"], [1.2, "Larger"]].map(([v, n]) => `<button class="chip ${s.scale === v ? "on" : ""}" data-act="scale" data-arg="${v}">${n}</button>`).join("")}</div>
      <label class="lbl" for="s-name">Your name</label><input id="s-name" class="in" maxlength="40" data-act="setname" value="${esc(s.name)}"></div>
    <div class="card"><div class="eyebrow">Your data</div><p class="muted sm">Everything stays on this device. Nothing is sent anywhere, and there is no account. Make a backup before clearing the browser or changing phones.</p>
      <div class="row"><button class="btn gold grow" data-act="export">${ic("download", 16)} Back up</button><button class="btn grow" data-act="import">${ic("upload", 16)} Restore</button></div><input type="file" id="s-file" accept="application/json,.json" hidden>
      ${S.canPersist() ? "" : `<p class="danger sm">Storage is blocked in this browser, so progress will not be kept after you close it.</p>`}
      <button class="btn ghost danger" data-act="wipe">Erase all my data</button></div>
    <div class="card"><div class="eyebrow">About</div><p class="muted sm"><b>Stoa</b> teaches Stoic philosophy as a daily practice. Passages from Marcus Aurelius, Epictetus, Seneca and others are paraphrased in plain English with references, so that you can read the originals. The illustrations are original and stylised. Stoicism is a philosophy, not therapy, and nothing here is medical, legal or financial advice. If you are struggling, please talk to a professional or someone you trust.</p></div>
    <div class="card"><div class="eyebrow">Replay</div><button class="btn" data-act="welcome">Show the welcome screen</button></div>`;
  };
  A2.theme = v => { S.get().theme = v; S.save(); App.applyTheme(); App.render(true); };
  A2.scale = v => { S.get().scale = +v; S.save(); App.applyTheme(); App.render(true); };
  A2.setname = (_, el) => { S.get().name = el.value.slice(0, 40); S.save(); };
  document.addEventListener("input", e => { if (e.target.dataset?.act === "setname") A2.setname(null, e.target); });
  // On Android (Capacitor) a blob download does not work, so write to cache and open the share sheet instead.
  async function shareFile(text, name, mime, title) {
    const cap = window.Capacitor;
    if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem && cap.Plugins?.Share) {
      try { const r = await cap.Plugins.Filesystem.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" }); await cap.Plugins.Share.share({ title, url: r.uri }); return true; }
      catch (e) { if (/cancel/i.test(e?.message || "")) return false; }
    }
    const file = new File([text], name, { type: mime });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title }); return true; } catch (e) { if (e.name === "AbortError") return false; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true;
  }
  A2.export = async () => { if (await shareFile(S.exportJSON(), `stoa-backup-${today()}.json`, "application/json", "Stoa backup")) App.toast("Backup ready"); };
  A2.import = () => { const f = $("#s-file"); f.onchange = async () => { const file = f.files[0]; if (!file) return; try { S.importJSON(await file.text()); App.applyTheme(); App.toast("Backup restored"); App.render(); } catch { App.toast("That file is not a Stoa backup"); } }; f.click(); };
  A2.wipe = () => { if (confirm("Erase all progress, notes and entries on this device? This cannot be undone.") && confirm("Really erase everything?")) { S.reset(); App.applyTheme(); App.toast("All data erased"); location.hash = "#/"; App.render(); } };
  A2.welcome = () => { S.get().seen = false; S.save(); location.hash = "#/"; location.reload(); };

  // ---------- SEARCH ----------
  let index = null;
  const buildIndex = () => index = [
    ...D.path.flatMap(m => m.lessons.map(l => ({ kind: "Lesson", id: l.id, title: `${l.id.replace("-", ".")} ${l.t}`, text: l.idea + " " + l.body.join(" ") + " " + l.do + " " + l.ask, href: "#/lesson/" + l.id }))),
    ...D.situations.map(x => ({ kind: "Now", id: x.id, title: x.t, text: [x.feel, x.move, x.say, x.steps.join(" ")].join(" "), href: "#/sos/" + x.id })),
    ...D.tools.map(t => ({ kind: "Tool", id: t.id, title: t.t, text: t.why, href: "#/tool/" + t.id })),
    ...D.glossary.map(g => ({ kind: "Term", id: g.w, title: g.w, text: g.g + " " + g.d, href: "#/lib/terms" })),
    ...D.people.map(p => ({ kind: "Thinker", id: p.id, title: p.name, text: [p.line, p.story, p.ideas.join(" ")].join(" "), href: "#/person/" + p.id })),
    ...D.quotes.map((q, i) => ({ kind: "Quote", id: "q" + i, title: q.by, text: q.t + " " + q.ref, href: "#/lib/quotes" }))
  ];
  App.routes.search = () => {
    App.after = () => { const q = $("#sq"), out = $("#sres"); q.focus(); q.addEventListener("input", () => { index = index || buildIndex(); const r = C.search(index, q.value);
      out.innerHTML = q.value.trim().length < 2 ? "" : r.length ? r.map(x => `<a class="res" href="${x.href}"><span class="k">${x.kind}</span><b>${esc(x.title)}</b><small>${esc(x.text.slice(0, 110))}...</small></a>`).join("") : `<p class="muted center pad">No matches. Try a word like fear, anger, money, courage.</p>`; }); };
    return `<section class="pagehead"><h1>Search</h1></section><input id="sq" class="in search" placeholder="Search lessons, situations, terms, thinkers..." aria-label="Search" autocomplete="off"><div id="sres" class="results"></div>`;
  };

  // ---------- JOURNAL ----------
  App.routes.journal = () => {
    const s = S.get(), days = Object.keys(s.days).filter(k => C.dayActive(s.days[k])).sort().reverse().slice(0, 60);
    const cols = [["reframes", "Reframe", "reframe"], ["premeds", "Premeditation", "premed"], ["decisions", "Decisions", "decide"], ["setbacks", "Setbacks", "setback"], ["tens", "Ten-ten-ten", "ten"], ["losses", "What I could lose", "loss"]].filter(c => s.entries[c[0]].length);
    return `<section class="pagehead"><h1>Journal</h1><p class="muted">Your private record of practice. Best streak: ${C.bestStreak(s.days)} days.</p></section>
    ${cols.length ? `<div class="chips wrap">${cols.map(([k, n, t]) => `<a class="chip" href="#/tool/${t}">${n} (${s.entries[k].length})</a>`).join("")}</div>` : ""}
    ${days.length ? days.map(k => { const d = s.days[k], r = d.review || {}, rt = r.rate || {}; return `<div class="card jd"><div class="eyebrow">${esc(C.longDate(k))}</div>${d.virtue ? `<span class="chip on sm" style="--c:${App.VCOL[d.virtue]}">${esc(D.virtues.find(v => v.id === d.virtue).t)}</span>` : ""}${d.intent ? `<p><b>Intention:</b> ${esc(d.intent)}</p>` : ""}${r.well ? `<p><b>Went well:</b> ${esc(r.well)}</p>` : ""}${r.better ? `<p><b>Could improve:</b> ${esc(r.better)}</p>` : ""}${Object.keys(rt).length ? `<div class="vrow">${D.virtues.filter(v => rt[v.id]).map(v => `<span style="--c:${v.c}">${v.t} ${rt[v.id]}/5</span>`).join("")}</div>` : ""}${d.stops ? `<p class="muted sm">${d.stops} STOP pause${d.stops > 1 ? "s" : ""}</p>` : ""}</div>`; }).join("") : `<p class="muted center pad">Your daily intentions and reviews will appear here.</p>`}`;
  };
})();
