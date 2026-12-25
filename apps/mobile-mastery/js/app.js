// Mobile Mastery: single-page app. Hash router, no framework. All progress is stored on the device (see store.js).
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const C = MMCore, S = Store, esc = C.esc, LS = MM.lessons;
  const T = Object.fromEntries(MM.tracks.map(t => [t.id, t]));
  const MODS = {}; for (const t of MM.tracks) for (const l of t.levels) for (const m of l.modules) MODS[m.id] = { ...m, track: t, level: l };
  const ITEMS = { exercise: {}, interview: {} };
  for (const l of Object.values(LS)) { for (const e of l.exercises) ITEMS.exercise[e.id] = { ...e, lesson: l }; for (const q of l.interview) ITEMS.interview[q.id] = { ...q, lesson: l }; }
  const VALID = new Set([...Object.keys(LS), ...Object.keys(ITEMS.exercise), ...Object.keys(ITEMS.interview)]);
  // Backup validation accepts lesson ids, and exercise / interview ids resolve through their lesson prefix.
  const validIds = new Set(Object.keys(LS));
  const main = $("#main");
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const tstyle = t => `style="--tc:${t.color}"`;
  const ago = ts => { const d = Math.floor((Date.now() - ts) / 864e5); return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`; };
  const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2200); };
  let index = null; const getIndex = () => index || (index = C.buildIndex(C.buildDocs(MM)));

  async function exportText(name, text, mime = "application/json") {
    const cp = window.Capacitor;
    if (cp?.isNativePlatform?.() && cp.Plugins?.Filesystem && cp.Plugins?.Share) {
      try { const r = await cp.Plugins.Filesystem.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" }); await cp.Plugins.Share.share({ title: name, url: r.uri }); return; } catch (e) { if (/cancel/i.test(String(e))) return; }
    }
    const file = new File([text], name, { type: mime });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ---------- shared pieces ----------
  const bar = (p, color) => `<div class="bar" role="progressbar" aria-valuenow="${p ?? 0}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p ?? 0}%;${color ? `background:${color}` : ""}"></i></div>`;
  const sec = (title, right = "") => `<div class="sec"><h2>${title}</h2>${right}</div>`;
  const lessonRow = (id, extra = "") => { const l = LS[id], t = T[l.track], done = S.isDone(id); return `<a class="li" href="#/l/${id}" ${tstyle(t)}><span class="dot ${done ? "on" : ""}" aria-hidden="true"></span><span class="grow"><b>${esc(l.title)}</b><span class="s">${esc(t.name.split(" ")[0])} · Module ${esc(MODS[l.module].num)} · ${l.mins} min${extra}</span></span>${done ? '<span class="tag ok">Done</span>' : ""}${ic("right")}</a>`; };
  const trackStat = t => { const p = C.trackProgress(t, MM, S.get().done); return p; };
  const trackRow = t => { const p = trackStat(t); return `<a class="trow" href="#/t/${t.id}" ${tstyle(t)}><span class="swatch" aria-hidden="true"></span><span class="grow"><b>${esc(t.name)}</b>${p.written ? `<span class="s">${p.done} of ${p.lessons} lessons · ${p.topics} topics</span>${bar(p.pct, t.color)}` : `<span class="s">Curriculum outline · ${p.topics} topics · lessons not written yet</span>`}</span><span class="pct">${p.written ? p.pct + "%" : "Outline"}</span></a>`; };

  // ---------- home ----------
  function viewHome() {
    const st = S.get(), done = st.done, resume = st.recent.find(id => LS[id] && !done[id]) || null;
    const nextId = resume || C.nextLesson(MM, done, st.settings.focus), nl = nextId && LS[nextId], nt = nl && T[nl.track];
    const today = C.doneOn(done, C.dkey()), week = C.doneSince(done, 7), streak = C.streak(st.act), best = C.bestStreak(st.act);
    const open = MM.order.filter(id => !done[id] && id !== nextId).slice(0, 4);
    const challenges = [];
    for (const id of MM.order) { if (challenges.length >= 4) break; if (!st.quiz[id]) challenges.push(`<a class="li" href="#/l/${id}?s=quiz" ${tstyle(T[LS[id].track])}><span class="grow"><b>Quiz: ${esc(LS[id].title)}</b><span class="s">${LS[id].quiz.length} questions</span></span>${ic("right")}</a>`); }
    for (const id of Object.keys(ITEMS.exercise)) { if (challenges.length >= 6) break; if (!st.ex[id]) { const e = ITEMS.exercise[id]; challenges.push(`<a class="li" href="#/practice/exercises?id=${id}" ${tstyle(T[e.lesson.track])}><span class="grow"><b>${esc(e.title)}</b><span class="s">Exercise · ${esc(e.diff)} · ${esc(e.lesson.title)}</span></span>${ic("right")}</a>`); } }
    return `<div class="page">
      <h1 class="ph">Learn mobile development</h1>
      ${nl ? `<a class="resume" href="#/l/${nextId}" ${tstyle(nt)}><span class="s">${resume ? "Resume where you left off" : done[MM.order[0]] || Object.keys(done).length ? "Next lesson" : "Start here"} · ${esc(nt.name)}</span><b>${esc(nl.title)}</b><span class="d">${esc(nl.blurb)}</span><span class="s">Module ${esc(MODS[nl.module].num)} · ${esc(MM.levels[nl.level])} · ${nl.mins} min</span></a>` : `<div class="resume done"><b>Every written lesson is complete</b><span class="d">More lessons are on the way. Revisit quizzes and interview questions in Practice.</span></div>`}
      <div class="meter" role="group" aria-label="Goals">
        <div><b>${today}<small>/${st.settings.daily}</small></b><span>lessons today</span></div>
        <div><b>${week}<small>/${st.settings.weekly}</small></b><span>this week</span></div>
        <div><b class="flame">${ic("flame")}${streak}</b><span>day streak${best > streak ? ` · best ${best}` : ""}</span></div>
      </div>
      ${sec("Tracks", `<a class="more" href="#/learn">All tracks</a>`)}
      <div class="tracks">${MM.tracks.map(trackRow).join("")}</div>
      <div class="two">
        <div>${sec("Up next")}${open.length ? open.map(id => lessonRow(id)).join("") : `<p class="muted">Nothing else is queued.</p>`}</div>
        <div>${sec("Challenges")}${challenges.length ? challenges.join("") : `<p class="muted">You have attempted every quiz and exercise.</p>`}</div>
        <div>${sec("Recently opened")}${st.recent.length ? st.recent.slice(0, 5).map(id => lessonRow(id)).join("") : `<p class="muted">Lessons you open will appear here.</p>`}</div>
        <div>${sec("Bookmarked", `<a class="more" href="#/saved">All</a>`)}${st.saved.length ? st.saved.slice(0, 5).map(id => lessonRow(id)).join("") : `<p class="muted">Bookmark a lesson with the ribbon icon.</p>`}</div>
      </div>
      <p class="muted foot-note"><a href="#/progress">See full progress and history</a></p></div>`;
  }

  // ---------- learn / track ----------
  function viewLearn() {
    return `<div class="page"><h1 class="ph">Learn</h1><p class="lead">Three tracks, each from first steps to production engineering. Flutter has full lessons; React Native and Swift show their complete curriculum while lessons are written.</p>
      <div class="tracks">${MM.tracks.map(trackRow).join("")}</div>
      ${sec("Compare")}<a class="li" href="#/compare"><span class="grow"><b>Flutter vs React Native vs native iOS</b><span class="s">Twelve areas side by side, and when to choose each</span></span>${ic("right")}</a></div>`;
  }
  function viewTrack(id) {
    const t = T[id]; if (!t) return notFound();
    const done = S.get().done, p = trackStat(t);
    return `<div class="page" ${tstyle(t)}>
      <nav class="crumb"><a href="#/learn">Learn</a><span>${esc(t.name)}</span></nav>
      <h1 class="ph">${esc(t.name)}</h1><p class="lead">${esc(t.blurb)}. Language: ${esc(t.lang)}.</p>
      ${p.written ? `<div class="tp">${bar(p.pct, t.color)}<span>${p.done} of ${p.lessons} lessons complete · ${p.topics} topics</span></div>` : `<div class="callout note"><b class="t">Outline only</b><p>This track lists every topic the curriculum will cover. Lessons for it have not been written yet, so nothing here can be marked complete.</p></div>`}
      ${t.levels.map(l => { const lp = C.levelProgress(t, l, MM, done); return `<section class="level"><h2>Level ${l.n}: ${esc(l.name)}${lp.lessons ? `<small>${lp.done}/${lp.lessons}</small>` : ""}</h2><ol class="spine">${l.modules.map(m => {
        const isDone = m.lesson && done[m.id], L = m.lesson ? LS[m.id] : null;
        return `<li class="${isDone ? "done" : ""} ${m.lesson ? "" : "outline"}"><span class="node" aria-hidden="true"></span><div class="mod"><div class="mh">${m.lesson ? `<a href="#/l/${m.id}"><b>${m.num ? `Module ${esc(m.num)}: ` : ""}${esc(m.title)}</b></a>` : `<b>${m.num ? `Module ${esc(m.num)}: ` : ""}${esc(m.title)}</b>`}<span class="s">${m.lesson ? `${L.mins} min lesson · ${m.topics.length} topics${isDone ? " · complete" : ""}` : `${m.topics.length} topics · lesson not written yet`}</span></div>
          <details><summary>Topics</summary><ul class="topics">${m.topics.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details></div></li>`; }).join("")}</ol></section>`; }).join("")}</div>`;
  }

  // ---------- lesson ----------
  const quizHTML = l => `<section class="block" id="sec-quiz"><h2>Knowledge check</h2>${S.get().quiz[l.id] ? `<p class="muted">Best score ${S.get().quiz[l.id].best}% · last ${S.get().quiz[l.id].last}% · ${S.get().quiz[l.id].runs} attempt${S.get().quiz[l.id].runs > 1 ? "s" : ""}</p>` : ""}
    <form class="quiz" data-id="${l.id}">${l.quiz.map((q, i) => `<fieldset data-i="${i}"><legend>${i + 1}. ${MD.inline(q.q)}</legend>${q.opts.map((o, j) => `<label class="opt"><input type="radio" name="q${i}" value="${j}"><span>${MD.inline(o)}</span></label>`).join("")}<p class="why" hidden></p></fieldset>`).join("")}
    <div class="row"><button type="button" class="btn pri" data-a="quizcheck" data-id="${l.id}">Check answers</button><button type="button" class="btn" data-a="quizreset" data-id="${l.id}" hidden>Try again</button><span class="qscore" role="status"></span></div></form></section>`;
  const exerciseHTML = (e, open = false) => `<details class="ex" id="ex-${e.id}" ${open ? "open" : ""}><summary><span class="grow"><b>${esc(e.title)}</b></span><span class="tag d-${e.diff}">${esc(e.diff)}</span>${S.get().ex[e.id] ? '<span class="tag ok">Done</span>' : ""}</summary>
    <div class="body">${MD.render(e.statement)}${e.input ? `<p><b>Input:</b> ${MD.inline(e.input)}</p>` : ""}${e.expected ? `<p><b>Expected:</b> ${MD.inline(e.expected)}</p>` : ""}
    ${e.hints.map((h, i) => `<p class="hint" hidden><b>Hint ${i + 1}:</b> ${MD.inline(h)}</p>`).join("")}
    <div class="row"><button class="btn" data-a="hint">Show a hint</button><button class="btn" data-a="markex" data-id="${e.id}">${S.get().ex[e.id] ? "Mark as not done" : "Mark as done"}</button></div>
    <details class="sol"><summary>Reference solution</summary><p class="muted">Reference code for study. This app does not run ${esc({dart:"Dart",ts:"TypeScript",tsx:"TypeScript",swift:"Swift",kotlin:"Kotlin"}[e.lang] || e.lang || "code")}: try it in your own project to confirm the result.</p>${MD.codeBlock(e.solution, e.lang)}${MD.render(e.explain)}${e.complexity ? `<p><b>Complexity:</b> ${MD.inline(e.complexity)}</p>` : ""}</details></div></details>`;
  const interviewHTML = (q, open = false) => `<details class="iq" id="iq-${q.id}" ${open ? "open" : ""}><summary><span class="grow"><b>${esc(q.q)}</b></span><span class="tag d-${q.diff}">${esc(q.diff)}</span>${S.get().iq[q.id] ? '<span class="tag ok">Reviewed</span>' : ""}</summary>
    <div class="body"><p class="short"><b>Short answer.</b> ${MD.inline(q.short)}</p>${MD.render(q.detail)}<p><b>Common mistake.</b> ${MD.inline(q.mistake)}</p><p><b>Likely follow-ups:</b></p><ul>${q.follow.map(f => `<li>${MD.inline(f)}</li>`).join("")}</ul>
    <div class="row"><button class="btn" data-a="markiq" data-id="${q.id}">${S.get().iq[q.id] ? "Mark as not reviewed" : "Mark as reviewed"}</button></div></div></details>`;

  function viewLesson(id, params) {
    const l = LS[id]; if (!l) return viewOutlineModule(id);
    const t = T[l.track], m = MODS[l.module], done = S.isDone(id), i = MM.order.indexOf(id);
    const same = MM.order.filter(x => LS[x].track === l.track), si = same.indexOf(id), prev = same[si - 1], next = same[si + 1];
    S.addRecent(id);
    const toc = [...l.sections.map((s, k) => [`sec-${k}`, s.h]), ["sec-quiz", "Knowledge check"], ["sec-ex", "Exercises"], ["sec-iq", "Interview questions"], ["sec-notes", "Your notes"]];
    return `<div class="lesson-wrap" ${tstyle(t)}><article class="lesson">
      <nav class="crumb"><a href="#/learn">Learn</a><a href="#/t/${t.id}">${esc(t.name.split(" ")[0])}</a><span>Level ${l.level}</span></nav>
      <div class="lh"><div><p class="s">Module ${esc(m.num)} · ${esc(MM.levels[l.level])} · ${l.mins} min</p><h1>${esc(l.title)}</h1></div>
      <button class="ib ${S.isSaved(id) ? "on" : ""}" data-a="save" data-id="${id}" aria-pressed="${S.isSaved(id)}" aria-label="${S.isSaved(id) ? "Remove bookmark" : "Bookmark this lesson"}">${ic("saved")}</button></div>
      <p class="lead">${esc(l.blurb)}</p>
      <div class="obj"><h2>You will be able to</h2><ul>${l.objectives.map(o => `<li>${esc(o)}</li>`).join("")}</ul>${l.prereqs.length ? `<p class="s">Before this: ${l.prereqs.map(p => `<a href="#/l/${p}">${esc(LS[p].title)}</a>`).join(", ")}</p>` : `<p class="s">No prerequisites.</p>`}</div>
      ${l.sections.map((s, k) => `<section class="block" id="sec-${k}"><h2>${esc(s.h)}</h2>${MD.render(s.md)}</section>`).join("")}
      <section class="block summary"><h2>Summary</h2>${MD.render(l.summary)}</section>
      ${quizHTML(l)}
      <section class="block" id="sec-ex"><h2>Exercises</h2>${l.exercises.map(e => exerciseHTML(e)).join("")}</section>
      <section class="block" id="sec-iq"><h2>Interview questions</h2>${l.interview.map(q => interviewHTML(q)).join("")}</section>
      <section class="block" id="sec-notes"><h2>Your notes</h2><textarea id="note" rows="5" placeholder="Write what you want to remember. It stays on this device." data-id="${id}">${esc(S.note(id))}</textarea><p class="s" id="notes-s">Saved on this device</p></section>
      <section class="block"><h2>Further reading</h2><ul>${l.links.map(k => `<li><a href="${esc(k.url)}" target="_blank" rel="noopener noreferrer">${esc(k.title)}</a></li>`).join("")}</ul><p class="s">Official documentation. Always check the docs for the version you use.</p></section>
      <div class="finish"><button class="btn ${done ? "" : "pri"}" data-a="done" data-id="${id}">${ic("check")}${done ? "Completed. Mark as not done" : "Mark lesson complete"}</button></div>
      <div class="pn">${prev ? `<a href="#/l/${prev}"><span class="s">Previous</span><b>${esc(LS[prev].title)}</b></a>` : "<span></span>"}${next ? `<a class="r" href="#/l/${next}"><span class="s">Next</span><b>${esc(LS[next].title)}</b></a>` : "<span></span>"}</div>
    </article><aside class="toc" aria-label="On this page"><b>On this page</b>${toc.map(([a, h]) => `<button data-a="goto" data-id="${a}">${esc(h)}</button>`).join("")}</aside></div>`;
  }
  function viewOutlineModule(id) { const m = MODS[id]; if (!m) return notFound(); return `<div class="page"><h1 class="ph">${esc(m.title)}</h1><p class="lead">This module has no lesson yet.</p><a class="btn pri" href="#/t/${m.track.id}">Back to the curriculum</a></div>`; }

  // ---------- compare ----------
  function viewCompare() {
    const c = MM.compare;
    return `<div class="lesson-wrap"><article class="lesson"><nav class="crumb"><a href="#/learn">Learn</a><span>Compare</span></nav><h1>Flutter vs React Native vs native iOS</h1>${c.intro ? `<div class="lead">${MD.render(c.intro)}</div>` : ""}
      ${c.sections.map((s, k) => `<section class="block" id="sec-${k}"><h2>${esc(s.h)}</h2>${MD.render(s.md)}</section>`).join("")}</article>
      <aside class="toc" aria-label="On this page"><b>On this page</b>${c.sections.map((s, k) => `<button data-a="goto" data-id="sec-${k}">${esc(s.h)}</button>`).join("")}</aside></div>`;
  }

  // ---------- practice ----------
  function viewPractice(tab, params) {
    tab = ["quizzes", "exercises", "interview"].includes(tab) ? tab : "quizzes";
    const tabs = [["quizzes", "Quizzes"], ["exercises", "Exercises"], ["interview", "Interview"]];
    const diff = params.d || "", open = params.id || "";
    let body = "";
    if (tab === "quizzes") body = MM.order.map(id => { const l = LS[id], q = S.get().quiz[id]; return `<a class="li" href="#/l/${id}?s=quiz" ${tstyle(T[l.track])}><span class="grow"><b>${esc(l.title)}</b><span class="s">${l.quiz.length} questions${q ? ` · best ${q.best}% · ${q.runs} attempt${q.runs > 1 ? "s" : ""}` : " · not attempted"}</span></span>${q ? `<span class="tag ${q.best >= 80 ? "ok" : ""}">${q.best}%</span>` : ""}${ic("right")}</a>`; }).join("");
    else if (tab === "exercises") body = `<p class="muted">Reference solutions are for study. This app does not run code.</p>` + Object.values(ITEMS.exercise).filter(e => !diff || e.diff === diff).map(e => `<p class="grp s">${esc(e.lesson.title)}</p>${exerciseHTML(e, e.id === open)}`).join("");
    else body = Object.values(ITEMS.interview).filter(q => !diff || q.diff === diff).map(q => `<p class="grp s">${esc(q.lesson.title)}</p>${interviewHTML(q, q.id === open)}`).join("");
    const filters = tab === "quizzes" ? "" : `<div class="chips" role="group" aria-label="Difficulty">${[["", "All"], ...(tab === "exercises" ? ["easy", "medium", "hard"] : ["beginner", "intermediate", "advanced"]).map(x => [x, cap(x)])].map(([v, n]) => `<a class="chip ${diff === v ? "on" : ""}" href="#/practice/${tab}${v ? `?d=${v}` : ""}">${n}</a>`).join("")}</div>`;
    return `<div class="page"><h1 class="ph">Practice</h1><div class="tabs" role="tablist">${tabs.map(([k, n]) => `<a role="tab" aria-selected="${k === tab}" class="${k === tab ? "on" : ""}" href="#/practice/${k}">${n}</a>`).join("")}</div>${filters}<div class="plist">${body}</div></div>`;
  }

  // ---------- saved ----------
  function viewSaved() {
    const st = S.get(), notes = Object.entries(st.notes).sort((a, b) => b[1].at - a[1].at);
    return `<div class="page"><h1 class="ph">Saved</h1>${sec("Bookmarked lessons")}${st.saved.length ? st.saved.map(id => lessonRow(id)).join("") : `<p class="muted">No bookmarks yet. Use the ribbon icon on any lesson.</p>`}
      ${sec("Notes")}${notes.length ? notes.map(([id, n]) => `<a class="li note-li" href="#/l/${id}?s=notes"><span class="grow"><b>${esc(LS[id].title)}</b><span class="s">${ago(n.at)}</span><span class="np">${esc(n.t.slice(0, 160))}${n.t.length > 160 ? "…" : ""}</span></span>${ic("right")}</a>`).join("") : `<p class="muted">Notes you write on a lesson appear here.</p>`}</div>`;
  }

  // ---------- progress ----------
  function viewProgress() {
    const st = S.get(), days = C.lastDays(14), max = Math.max(1, ...days.map(d => st.act[d] || 0));
    const attempted = Object.values(st.quiz), avg = attempted.length ? Math.round(attempted.reduce((n, q) => n + q.best, 0) / attempted.length) : null;
    const totalL = MM.order.length, doneL = MM.order.filter(id => st.done[id]).length, ex = Object.keys(ITEMS.exercise), iq = Object.keys(ITEMS.interview);
    const label = h => { const l = LS[h.id]; if (!l) return null; return `${{ done: "Completed lesson", quiz: "Took the quiz for", exercise: "Finished an exercise in" }[h.k] || "Studied"} <a href="#/l/${h.id}">${esc(l.title)}</a>`; };
    const hist = st.hist.map(h => [h, label(h)]).filter(x => x[1]).slice(0, 15);
    return `<div class="page"><h1 class="ph">Progress</h1>
      <div class="meter"><div><b>${doneL}<small>/${totalL}</small></b><span>lessons complete</span></div><div><b>${avg == null ? "–" : avg + "%"}</b><span>average best quiz score</span></div><div><b>${Object.keys(st.ex).filter(k => ITEMS.exercise[k]).length}<small>/${ex.length}</small></b><span>exercises done</span></div><div><b>${Object.keys(st.iq).filter(k => ITEMS.interview[k]).length}<small>/${iq.length}</small></b><span>questions reviewed</span></div></div>
      ${sec("By track")}<div class="tracks">${MM.tracks.map(trackRow).join("")}</div>
      ${sec("Last 14 days")}<div class="chart" role="img" aria-label="Learning activity over the last 14 days">${days.map(d => `<div title="${d}: ${st.act[d] || 0}"><i style="height:${Math.round(((st.act[d] || 0) / max) * 100)}%"></i><span>${+d.slice(8)}</span></div>`).join("")}</div><p class="s">Activity counts completed lessons, quizzes and exercises. Current streak ${C.streak(st.act)} day${C.streak(st.act) === 1 ? "" : "s"}, best ${C.bestStreak(st.act)}.</p>
      ${sec("Level milestones")}<p class="s">A milestone is earned when every module of a level is a finished lesson. Levels that are still outline-only cannot be earned.</p>${C.milestones(MM, st.done).map(m => `<div class="li ms ${m.complete ? "ok" : ""}" ${tstyle(T[m.track])}><span class="dot ${m.complete ? "on" : ""}"></span><span class="grow"><b>${esc(m.trackName.split(" ")[0])} · Level ${m.level}: ${esc(m.name)}</b><span class="s">${m.done} of ${m.lessons} lessons${m.lessons < (T[m.track].levels.find(l => l.n === m.level).modules.length) ? " · more modules to be written" : ""}</span></span>${m.complete ? '<span class="tag ok">Earned</span>' : ""}</div>`).join("")}
      ${sec("Learning history")}${hist.length ? `<ul class="hist">${hist.map(([h, t]) => `<li>${t}<span class="s">${ago(h.at)}</span></li>`).join("")}</ul>` : `<p class="muted">Your activity will be listed here.</p>`}</div>`;
  }

  // ---------- search ----------
  function viewSearch(params) {
    const tracks = [["", "All tracks"], ...MM.tracks.map(t => [t.id, t.name.split(" ")[0]])];
    const sel = (id, label, opts, v) => `<label class="sel"><span class="sr">${label}</span><select id="${id}" aria-label="${label}">${opts.map(([k, n]) => `<option value="${k}" ${String(v || "") === String(k) ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
    return `<div class="page"><h1 class="ph">Search</h1><div class="sbox">${ic("search")}<input id="sq" type="search" placeholder="Search lessons, topics, interview questions, exercises" value="${esc(params.q || "")}" autocomplete="off" aria-label="Search"></div>
      <div class="filters">${sel("ft", "Track", tracks, params.tech)}${sel("fl", "Level", [["", "Any level"], ...[1, 2, 3, 4].map(n => [n, `Level ${n}`])], params.level)}${sel("fy", "Type", [["", "Everything"], ["lesson", "Lessons"], ["topic", "Curriculum topics"], ["interview", "Interview"], ["exercise", "Exercises"]], params.type)}${sel("fs", "Status", [["", "Any status"], ["pending", "Not completed"], ["done", "Completed"]], params.status)}<label class="chk"><input type="checkbox" id="fv" ${params.saved ? "checked" : ""}> Bookmarked only</label></div>
      <div id="results" aria-live="polite"></div></div>`;
  }
  function runSearch() {
    const q = $("#sq").value.trim(), f = { track: $("#ft").value, level: $("#fl").value, type: $("#fy").value, status: $("#fs").value, done: S.get().done, saved: $("#fv").checked ? new Set(S.get().saved) : null };
    const qs = new URLSearchParams(); if (q) qs.set("q", q); if (f.track) qs.set("tech", f.track); if (f.level) qs.set("level", f.level); if (f.type) qs.set("type", f.type); if (f.status) qs.set("status", f.status); if ($("#fv").checked) qs.set("saved", "1");
    history.replaceState(null, "", "#/search" + (qs.toString() ? "?" + qs : ""));
    const box = $("#results");
    if (!q) { box.innerHTML = `<p class="muted">Type a topic such as <a href="#/search?q=isolates">isolates</a>, <a href="#/search?q=state management">state management</a> or <a href="#/search?q=hot reload">hot reload</a>.</p>`; return; }
    const res = C.search(getIndex(), q, f);
    const kind = { lesson: "Lesson", section: "Lesson section", topic: "Curriculum topic", interview: "Interview", exercise: "Exercise" };
    box.innerHTML = res.length ? `<p class="s">${res.length}${res.length === 60 ? "+" : ""} result${res.length > 1 ? "s" : ""}</p>` + res.map(d => `<a class="li res" href="${d.url}" ${tstyle(T[d.track])}><span class="grow"><b>${C.highlight(d.title, q)}</b><span class="s">${esc(kind[d.type])} · ${esc(d.sub)}</span>${d.text ? `<span class="sn">${C.highlight(C.snippet(d.text, q), q)}</span>` : ""}</span>${ic("right")}</a>`).join("") : `<p class="muted">No results for “${esc(q)}”. Try fewer words, or clear a filter.</p>`;
  }

  const notFound = () => `<div class="page"><h1 class="ph">Not found</h1><p class="lead">That page does not exist.</p><a class="btn pri" href="#/">Go home</a></div>`;

  // ---------- settings ----------
  function settings() {
    const st = S.get().settings;
    const w = document.createElement("div"); w.className = "sheet-wrap";
    w.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Settings"><div class="sh"><h2>Settings</h2><button class="ib" data-a="close" aria-label="Close">${ic("x")}</button></div>
      <p class="lab">Theme</p><div class="seg" id="themeseg">${["system", "light", "dark"].map(t => `<button data-t="${t}" class="${st.theme === t ? "on" : ""}">${cap(t)}</button>`).join("")}</div>
      <p class="lab">Goals</p><div class="grid2"><label>Lessons per day<input type="number" id="gd" min="1" max="10" value="${st.daily}"></label><label>Lessons per week<input type="number" id="gw" min="1" max="50" value="${st.weekly}"></label></div>
      <label class="lab2">Focus track (used for “next lesson”)<select id="gf">${MM.tracks.map(t => `<option value="${t.id}" ${st.focus === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>
      <p class="lab">Backup</p><p class="s">Everything is stored on this device. Export a backup regularly; it imports on phone or web.</p>
      <div class="row wrap"><button class="btn" data-a="export">${ic("download")}Export backup</button><label class="btn" style="cursor:pointer">${ic("upload")}Import<input type="file" id="imp" accept="application/json,.json" class="sr"></label></div>
      <p class="lab">Danger zone</p><button class="btn bad" data-a="reset">${ic("trash")}Reset all progress and notes</button>
      <p class="s" style="margin-top:20px">Mobile Mastery · ${Object.keys(LS).length} lessons written · works offline</p></div>`;
    w.addEventListener("click", e => { if (e.target === w) w.remove(); });
    document.body.appendChild(w);
    $("#themeseg", w).onclick = e => { const t = e.target.closest("button")?.dataset.t; if (!t) return; S.setSetting("theme", t); $$("#themeseg button", w).forEach(b => b.classList.toggle("on", b.dataset.t === t)); };
    $("#gd", w).onchange = e => { S.setSetting("daily", Math.min(10, Math.max(1, +e.target.value || 1))); route(); };
    $("#gw", w).onchange = e => { S.setSetting("weekly", Math.min(50, Math.max(1, +e.target.value || 1))); route(); };
    $("#gf", w).onchange = e => { S.setSetting("focus", e.target.value); route(); };
    $("#imp", w).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { S.importJSON(await f.text(), validIds); toast("Backup imported"); w.remove(); route(); } catch (x) { toast(x.message); } };
    $(".sheet button", w).focus();
  }

  // ---------- router ----------
  const NAV = [["#/", "home", "Home", ["", ]], ["#/learn", "learn", "Learn", ["learn", "t", "l", "compare"]], ["#/search", "search", "Search", ["search"]], ["#/practice", "practice", "Practice", ["practice"]], ["#/saved", "saved", "Saved", ["saved"]]];
  const RAIL = [NAV[0], ["#/learn", "learn", "Learn", ["learn", "t", "l"]], ["#/compare", "compare", "Compare", ["compare"]], ...NAV.slice(2), ["#/progress", "bars", "Progress", ["progress"]]];
  function parse() { const h = location.hash.slice(1) || "/"; const [p, q = ""] = h.split("?"); return { parts: p.split("/").filter(Boolean), params: Object.fromEntries(new URLSearchParams(q)) }; }
  function route() {
    const { parts, params } = parse(), r = parts[0] || "";
    let html, title = "Mobile Mastery";
    if (r === "") html = viewHome();
    else if (r === "learn") { html = viewLearn(); title = "Learn"; }
    else if (r === "t") { html = viewTrack(parts[1]); title = T[parts[1]]?.name || title; }
    else if (r === "l") { html = viewLesson(parts[1], params); title = LS[parts[1]]?.title || title; }
    else if (r === "compare") { html = viewCompare(); title = "Compare"; }
    else if (r === "practice") { html = viewPractice(parts[1], params); title = "Practice"; }
    else if (r === "saved") { html = viewSaved(); title = "Saved"; }
    else if (r === "progress") { html = viewProgress(); title = "Progress"; }
    else if (r === "search") { html = viewSearch(params); title = "Search"; }
    else html = notFound();
    main.innerHTML = html; document.title = title === "Mobile Mastery" ? title : `${title} · Mobile Mastery`;
    const active = (list, sel) => $$(sel).forEach(a => a.classList.toggle("on", a.dataset.r.split(",").includes(r)));
    $("#rail").innerHTML = RAIL.map(([h, i, n, rs]) => `<a href="${h}" data-r="${rs.join(",")}">${ic(i)}<span>${n}</span></a>`).join("");
    $("#tabbar").innerHTML = NAV.map(([h, i, n, rs]) => `<a href="${h}" data-r="${rs.join(",")}">${ic(i)}<span>${n}</span></a>`).join("");
    active(RAIL, "#rail a"); active(NAV, "#tabbar a");
    if (r === "search") { runSearch(); if (!params.q) $("#sq").focus({ preventScroll: true }); }
    const target = params.s ? ($(`#sec-${params.s}`) || null) : params.id ? ($(`#ex-${params.id}`) || $(`#iq-${params.id}`)) : null;
    if (target) { target.scrollIntoView({ block: "start" }); if (target.tagName === "DETAILS") { target.open = true; } } else window.scrollTo(0, 0);
  }

  // ---------- actions ----------
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-a]"); if (!t) return;
    const a = t.dataset.a, id = t.dataset.id;
    if (a === "theme") S.setSetting("theme", S.effective() === "dark" ? "light" : "dark");
    else if (a === "settings") settings();
    else if (a === "close") $(".sheet-wrap")?.remove();
    else if (a === "copy") { const code = t.closest("pre").querySelector("code").innerText; (navigator.clipboard?.writeText(code) || Promise.reject()).then(() => { t.textContent = "Copied"; setTimeout(() => t.textContent = "Copy", 1400); }).catch(() => toast("Copy is not available here")); }
    else if (a === "goto") { const el = document.getElementById(id); el?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); el?.setAttribute("tabindex", "-1"); el?.focus({ preventScroll: true }); }
    else if (a === "save") { const on = S.toggleSaved(id); t.classList.toggle("on", on); t.setAttribute("aria-pressed", on); t.setAttribute("aria-label", on ? "Remove bookmark" : "Bookmark this lesson"); toast(on ? "Bookmarked" : "Bookmark removed"); }
    else if (a === "done") { S.setDone(id, !S.isDone(id)); toast(S.isDone(id) ? "Lesson complete" : "Marked as not done"); const y = scrollY; route(); scrollTo(0, y); }
    else if (a === "hint") { const h = $$(".hint[hidden]", t.closest(".body"))[0]; if (h) { h.hidden = false; if (!$$(".hint[hidden]", t.closest(".body")).length) { t.disabled = true; t.textContent = "No more hints"; } } }
    else if (a === "markex") { const on = S.toggleEx(id); t.textContent = on ? "Mark as not done" : "Mark as done"; t.closest("details.ex").querySelector("summary .tag.ok")?.remove(); if (on) t.closest("details.ex").querySelector("summary").insertAdjacentHTML("beforeend", '<span class="tag ok">Done</span>'); }
    else if (a === "markiq") { const on = S.toggleIq(id); t.textContent = on ? "Mark as not reviewed" : "Mark as reviewed"; t.closest("details.iq").querySelector("summary .tag.ok")?.remove(); if (on) t.closest("details.iq").querySelector("summary").insertAdjacentHTML("beforeend", '<span class="tag ok">Reviewed</span>'); }
    else if (a === "quizcheck") quizCheck(t.closest("form"), id);
    else if (a === "quizreset") { const f = t.closest("form"); f.reset(); $$(".opt", f).forEach(o => o.classList.remove("ok", "bad")); $$(".why", f).forEach(w => w.hidden = true); $(".qscore", f).textContent = ""; $('[data-a="quizreset"]', f).hidden = true; $$("input", f).forEach(i => i.disabled = false); }
    else if (a === "export") exportText(`mobile-mastery-backup-${C.dkey()}.json`, S.exportJSON());
    else if (a === "reset") { if (confirm("Reset all progress, bookmarks and notes on this device?")) { S.reset(); $(".sheet-wrap")?.remove(); toast("Reset"); route(); } }
  });
  function quizCheck(form, id) {
    const l = LS[id], answers = l.quiz.map((_, i) => { const v = form.querySelector(`input[name="q${i}"]:checked`); return v ? +v.value : -1; });
    if (answers.includes(-1)) { toast("Answer every question first"); return; }
    const r = C.score(l.quiz, answers);
    l.quiz.forEach((q, i) => { const fs = form.querySelector(`fieldset[data-i="${i}"]`), opts = $$(".opt", fs); opts.forEach((o, j) => { o.classList.toggle("ok", j === q.ans); o.classList.toggle("bad", j === answers[i] && j !== q.ans); }); const w = $(".why", fs); w.hidden = false; w.innerHTML = `<b>${answers[i] === q.ans ? "Correct." : "Not quite."}</b> ${MD.inline(q.why)}`; });
    $$("input", form).forEach(i => i.disabled = true);
    $(".qscore", form).textContent = `${r.correct} of ${r.total} correct (${r.pct}%)`; $('[data-a="quizreset"]', form).hidden = false;
    S.setQuiz(id, r.pct);
  }
  document.addEventListener("input", e => {
    if (e.target.id === "note") { S.setNote(e.target.dataset.id, e.target.value); const s = $("#notes-s"); if (s) s.textContent = "Saved on this device"; }
    else if (e.target.closest(".filters, .sbox")) runSearch();
  });
  document.addEventListener("change", e => { if (e.target.closest(".filters")) runSearch(); });
  document.addEventListener("keydown", e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if ((e.key === "/" && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); location.hash = "#/search"; setTimeout(() => $("#sq")?.focus(), 30); }
    if (e.key === "Escape") $(".sheet-wrap")?.remove();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => S.applyTheme());
  window.addEventListener("hashchange", route);
  window.addEventListener("pagehide", () => S.save());
  S.applyTheme(); route();
  window.Capacitor?.Plugins?.App?.addListener("backButton", () => { const { parts } = parse(); if ($(".sheet-wrap")) $(".sheet-wrap").remove(); else if (parts.length) history.back(); else window.Capacitor.Plugins.App.exitApp(); });
  if ("serviceWorker" in navigator && !window.Capacitor?.isNativePlatform?.() && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => { });
})();
