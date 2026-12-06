// Gyan Kosh — router and screens.
import { C, index, rank, resolveRef, versePool, tokens, PRACTICAL_LABELS } from "./content.js";
import { store } from "./store.js";
import { esc, icon, $, $$, cover, toast, sheet, closeSheet, timeAgo, shareText, LOGO } from "./ui.js";
import { renderReader, verseHTML, devaLines, applyTheme, readingSettings, tocSheet } from "./reader.js";
import { retrieve, libraryAnswer, aiAnswer } from "./ask.js";

const main = $("#main"), top = $("#top");
let cleanup = null;
const BOOK_CACHE = "gk-books-v1";

// ---------- top bar ----------
function setTop({ title = "", back = false, brand = false, actions = [] } = {}) {
  top.innerHTML = `${back ? `<button class="ib" id="tb-back" aria-label="Back">${icon("back")}</button>` : ""}
  <h1>${brand ? `<span class="brand">${LOGO}<span>Gyan Kosh</span></span>` : esc(title)}</h1>
  ${actions.map(a => `<button class="ib ${a.on ? "on" : ""}" id="tb-${a.id}" aria-label="${esc(a.label)}">${icon(a.icon)}</button>`).join("")}`;
  if (back) $("#tb-back").onclick = () => history.length > 1 ? history.back() : (location.hash = "#/");
  actions.forEach(a => $(`#tb-${a.id}`).onclick = a.run);
}
const stdActions = [{ id: "search", icon: "search", label: "Search", run: () => location.hash = "#/search" }, { id: "profile", icon: "user", label: "Profile and settings", run: () => location.hash = "#/profile" }];

function setTab(name) { $$(".tabs a").forEach(a => a.classList.toggle("on", a.dataset.tab === name)); }

// ---------- router ----------
const routes = [
  [/^\/?$/, home, "home"], [/^\/library$/, library, "library"], [/^\/categories$/, categories, "library"],
  [/^\/book\/([\w-]+)(?:\/(\w+))?$/, bookPage, "library"], [/^\/read\/([\w-]+)\/([\w.-]+)$/, read, null],
  [/^\/daily$/, daily, "daily"], [/^\/explore$/, explore, "explore"], [/^\/explore\/([\w-]+)$/, question, "explore"],
  [/^\/concept\/([\w-]+)$/, concept, "explore"], [/^\/ask$/, ask, "ask"], [/^\/saved(?:\/(\w+))?$/, saved, null],
  [/^\/history$/, historyPage, null], [/^\/search$/, search, null], [/^\/profile$/, profile, null],
  [/^\/path\/([\w-]+)$/, pathPage, "home"], [/^\/about$/, about, null]
];

async function route() {
  cleanup?.(); cleanup = null; closeSheet(); $(".seltool")?.remove();
  const [path, qs] = location.hash.slice(1).split("?");
  const query = new URLSearchParams(qs || "");
  document.body.classList.remove("reading");
  for (const [re, fn, tab] of routes) {
    const m = (path || "/").match(re);
    if (m) {
      setTab(tab);
      try { await fn(...m.slice(1), query); }
      catch (e) { console.error(e); main.innerHTML = `<div class="empty">${icon("lotus")}<p>Could not open this page.<br><span class="small">${esc(e.message)}</span></p><a class="btn" href="#/">Go home</a></div>`; }
      if (!query.get("v") && !query.get("resume")) window.scrollTo(0, 0);
      return;
    }
  }
  location.hash = "#/";
}

// ---------- small renderers ----------
const tile = m => `<a class="book-tile" href="#/book/${m.id}">${cover(m, C.cat(m.category))}<div class="meta"><b>${esc(m.title)}</b><span class="muted">${m.status === "complete" ? "Complete edition" : "Overview"}</span></div></a>`;
const refLink = ([book, ch, label]) => `<a class="ref" href="#/read/${book}/${ch}">${esc(label)}</a>`;
function dayIndex(n, offset = 0) { const d = new Date(); d.setDate(d.getDate() + offset); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5 + d.getFullYear() * 7) % n; }

// ---------- Home ----------
async function home() {
  setTop({ brand: true, actions: stdActions });
  const last = store.s.last;
  const pool = await versePool();
  const dv = pool[dayIndex(pool.length)];
  let cont = "";
  if (last) {
    const b = await C.book(last.book); const ch = C.chapter(b, last.ch);
    if (ch) cont = `<div class="sec"><h2>Continue reading</h2></div><a class="card continue" href="#/read/${b.id}/${ch.id}?resume=1">
      <div class="cv">${cover(C.meta(b.id), C.cat(b.category))}</div><div style="flex:1"><div class="eyebrow">${esc(b.title)}</div><div style="font-weight:600;font-size:17px">${esc(ch.num)} · ${esc(ch.english)}</div>
      <div class="bar"><i style="width:${Math.round(last.pct * 100)}%"></i></div><div class="small muted" style="margin-top:4px">${Math.round(last.pct * 100)}% · ${timeAgo(last.at)}</div></div></a>`;
  }
  const phil = ["advaita", "vishishtadvaita", "dvaita", "karma-yoga", "bhakti", "jnana", "dhyana"].map(id => C.concept(id));
  main.innerHTML = `<section class="hero"><svg class="motif" viewBox="-40 -40 80 80">${'<circle r="34"/><circle r="24"/><circle r="12"/>'}</svg>
    <div class="eyebrow">Gyan Kosh · ज्ञान कोश</div><h2>Explore the Wisdom of Ancient India</h2>
    <p>Chapter-by-chapter guides to the Gita, Upanishads and more — with authentic verses, clear explanations and practical lessons.</p></section>
  ${cont}
  <div class="sec"><h2>Daily wisdom</h2><a href="#/daily">More →</a></div>
  <a class="card daily-card" href="#/daily" style="display:block;text-decoration:none"><div class="eyebrow">${esc(dv.book.title)} ${esc(dv.v.ref)}</div>
    <div class="deva" lang="sa">${esc(dv.v.orig || devaLines(dv.v.deva))}</div><div>${esc(dv.v.translation)}</div></a>
  <div class="sec"><h2>Popular scriptures</h2><a href="#/library">Library →</a></div>
  <div class="shelf">${["bhagavad-gita", "katha-upanishad", "ashtavakra-gita", "isha-upanishad", "mandukya-upanishad", "bhagavata-purana", "valmiki-ramayana", "yoga-sutras"].map(id => tile(C.meta(id))).join("")}</div>
  <div class="sec"><h2>Explore by philosophy</h2><a href="#/explore">All →</a></div>
  <div class="chips">${phil.map(c => `<a class="chip" href="#/concept/${c.id}">${esc(c.term)}</a>`).join("")}</div>
  <div class="sec"><h2>Reading paths</h2></div>
  <div class="paths">${C.lib.paths.map(p => `<a class="card path" href="#/path/${p.id}"><div class="eyebrow">${p.steps.length} readings</div><h3>${esc(p.title)}</h3><div class="muted small">${esc(p.blurb)}</div></a>`).join("")}</div>
  <div class="sec"><h2>Recently added</h2></div>
  <div class="list">${C.complete().slice().reverse().map(m => `<a href="#/book/${m.id}"><div style="width:42px;flex:none">${cover(m, C.cat(m.category))}</div><div class="grow"><div class="t">${esc(m.title)}</div><div class="s">${esc(m.structure)}</div></div>${icon("arrow", "")}</a>`).join("")}</div>
  <div class="divider"></div>
  <p class="small muted" style="text-align:center">Summaries are an introduction and do not replace reading the original scriptures.</p>`;
  $$(".list a svg", main).forEach(s => { s.style.cssText = "width:18px;height:18px;stroke:var(--mute);fill:none;stroke-width:1.7"; });
}

// ---------- Library & categories ----------
async function library(q) {
  setTop({ title: "Library", actions: stdActions });
  const cat = q.get("cat") || "all", only = q.get("complete") === "1";
  const books = C.lib.books.filter(b => (cat === "all" || b.category === cat || b.also?.includes(cat)) && (!only || b.status === "complete"));
  main.innerHTML = `<div class="chips" style="margin-top:6px"><a class="chip ${cat === "all" ? "on" : ""}" href="#/library${only ? "?complete=1" : ""}">All</a>
  ${C.lib.categories.map(c => `<a class="chip ${cat === c.id ? "on" : ""}" href="#/library?cat=${c.id}${only ? "&complete=1" : ""}">${esc(c.name)}</a>`).join("")}</div>
  <div class="row" style="justify-content:space-between;margin:6px 0 14px"><span class="small muted">${books.length} scriptures</span>
  <div class="row"><a class="chip" href="#/categories">Categories</a><a class="chip ${only ? "on" : ""}" href="#/library?${cat !== "all" ? `cat=${cat}&` : ""}${only ? "" : "complete=1"}">Complete editions</a></div></div>
  ${cat !== "all" ? `<p class="muted" style="margin-top:0">${esc(C.cat(cat).blurb)}</p>` : ""}
  <div class="grid">${books.map(tile).join("")}</div>`;
}

async function categories() {
  setTop({ title: "Categories", back: true, actions: stdActions });
  main.innerHTML = `<div class="list" style="margin-top:6px">${C.lib.categories.map(c => {
    const n = C.lib.books.filter(b => b.category === c.id || b.also?.includes(c.id));
    const done = n.filter(b => b.status === "complete").length;
    const m = n[0];
    return `<a href="#/library?cat=${c.id}"><div style="width:50px;flex:none">${cover(m, c)}</div><div class="grow"><div class="t" style="font-family:var(--serif);font-size:20px">${esc(c.name)}</div><div class="s">${esc(c.blurb)}</div><div class="s">${n.length} scriptures${done ? ` · ${done} complete` : ""}</div></div></a>`;
  }).join("")}</div>`;
}

// ---------- Book details ----------
async function bookPage(id, tab = "contents") {
  const m = C.meta(id); if (!m) throw new Error("Unknown scripture");
  const cat = C.cat(m.category);
  setTop({ title: m.title, back: true, actions: stdActions });
  const head = `<div class="bhead"><div>${cover(m, cat)}</div><div><div class="eyebrow">${esc(cat.name)}</div><h2>${esc(m.title)}</h2><div class="skt">${esc(m.sanskrit)}</div>
    <div class="facts"><span>${esc(m.structure)}</span><span>${esc(m.attributed)}</span><span>Language: ${esc(m.language)}</span></div></div></div>`;
  if (m.status !== "complete") {
    const related = C.complete().filter(b => b.category === m.category || b.id === "bhagavad-gita").slice(0, 3);
    main.innerHTML = `${head}<p class="prose" style="margin-top:18px">${esc(m.blurb)}</p>
    <div class="notice"><b>Chapter-wise edition in preparation.</b> This scripture's full guide — introduction, every chapter, concepts, teachings, verses and summary — is being prepared and checked. We do not publish summaries or verses until they are verified.</div>
    <div class="chips">${m.tags.map(t => `<a class="chip" href="#/search?q=${encodeURIComponent(t)}">${esc(t)}</a>`).join("")}</div>
    ${related.length ? `<div class="sec"><h2>Read now</h2></div><div class="shelf">${related.map(tile).join("")}</div>` : ""}`;
    return;
  }
  const b = await C.book(id);
  const p = store.s.progress[id];
  const startCh = p?.ch && C.chapter(b, p.ch) ? p.ch : b.chapters[0].id;
  const tabs = [["contents", "Contents"], ["intro", "Introduction"], ["concepts", "Concepts"], ["teachings", "Teachings"], ["practical", "Practical wisdom"], ["verses", "Key verses"], ["summary", "Summary"]];
  main.innerHTML = `${head}
  <p class="prose" style="margin-top:16px">${esc(m.blurb)}</p>
  <div class="row"><a class="btn" href="#/read/${id}/${startCh}${p ? "?resume=1" : ""}">${p ? "Continue reading" : "Start reading"}</a>
  <button class="btn ghost" id="offline">${icon("down")} <span>Save offline</span></button></div>
  ${p ? `<div class="bar" style="margin-top:14px"><i style="width:${Math.round(100 * (p.done.length / b.chapters.length))}%"></i></div><div class="small muted" style="margin-top:4px">${p.done.length} of ${b.chapters.length} ${b.division.toLowerCase()}s read</div>` : ""}
  <div class="tabbar" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-tab="${k}" class="${k === tab ? "on" : ""}">${l}</button>`).join("")}</div>
  <div id="tabbody"></div>`;
  const show = k => {
    $$(".tabbar button", main).forEach(x => x.classList.toggle("on", x.dataset.tab === k));
    history.replaceState(null, "", `#/book/${id}/${k}`);
    $("#tabbody").innerHTML = BOOK_TABS[k](b);
    $$("[data-save-verse]", main).forEach(bindSave); $$("[data-share-verse]", main).forEach(bindShare);
  };
  $$(".tabbar button", main).forEach(x => x.onclick = () => show(x.dataset.tab));
  show(BOOK_TABS[tab] ? tab : "contents");
  offlineButton($("#offline"), id);
}

const BOOK_TABS = {
  contents(b) {
    const done = store.s.progress[b.id]?.done || [];
    const item = c => `<a href="#/read/${b.id}/${c.id}"><span class="n">${esc(c.num.replace(/^[A-Za-z]+\s+(?=\d)/, ""))}</span><span class="grow"><span class="t">${esc(c.english)}</span><br><span class="s">${esc(c.original)} · ${esc(c.size || "")}</span></span>${done.includes(c.id) ? '<span class="badge done">Read</span>' : ""}</a>`;
    const body = b.parts ? b.parts.map(p => `<div class="part">${esc(p.title)}</div>${p.chapters.map(id => item(C.chapter(b, id))).join("")}`).join("") : b.chapters.map(item).join("");
    return `<p class="small muted" style="margin:14px 0 0">${esc(b.structure)}</p><div class="list">${body}</div>${b.numbering ? `<div class="notice">${esc(b.numbering)}</div>` : ""}`;
  },
  intro(b) {
    const I = b.intro;
    return `<div class="prose"><h3>What is this scripture?</h3><p>${esc(I.what)}</p><h3>Composition and tradition</h3><p>${esc(I.composition)}</p>
    <h3>Historical and philosophical background</h3><p>${esc(I.background)}</p><h3>Importance in Hindu philosophy</h3><p>${esc(I.importance)}</p>
    <h3>Main spiritual message</h3><p>${esc(I.message)}</p><h3>How to approach it</h3><p>${esc(I.approach)}</p></div>
    ${b.invocation ? `<h3 class="prose" style="color:var(--maroon);font-family:var(--serif);font-size:22px;margin-top:22px">Invocation</h3>${verseHTML(b.invocation, b, { sig: true })}` : ""}
    <div class="notice small">${esc(b.source)}</div>`;
  },
  concepts(b) {
    return `<div style="margin-top:8px">${b.concepts.map(id => C.concept(id)).filter(Boolean).map(c => `<div class="teach"><h4><a href="#/concept/${c.id}" style="text-decoration:none">${esc(c.term)}</a> <span class="muted small" style="font-weight:400">· <i>${esc(c.iast)}</i> · ${esc(c.short)}</span></h4>
    <p style="margin:0 0 6px">${esc(c.simple)}</p><p class="small muted" style="margin:0"><b>Example:</b> ${esc(c.example)}</p></div>`).join("")}</div>`;
  },
  teachings(b) {
    return `<div style="margin-top:6px">${b.teachings.map((t, i) => {
      const ch = resolveRef(b, t.ref);
      const num = ch && C.chapter(b, ch).num, label = ch === t.ref ? (/^\d/.test(num) ? `${b.division} ${num}` : num) : t.ref;
      return `<div class="teach"><h4>${i + 1}. ${esc(t.principle)} ${ch ? `<a class="ref small" href="#/read/${b.id}/${ch}">${esc(label)}</a>` : `<span class="muted small">${esc(t.ref)}</span>`}</h4>
      <dl><dt>Simply</dt><dd>${esc(t.simple)}</dd><dt>Example</dt><dd>${esc(t.example)}</dd><dt>Apply</dt><dd>${esc(t.apply)}</dd></dl></div>`;
    }).join("")}</div>`;
  },
  practical(b) {
    return `<div class="prose">${Object.entries(b.practical).map(([k, v]) => `<h3>${esc(PRACTICAL_LABELS[k][0].toUpperCase() + PRACTICAL_LABELS[k].slice(1))}</h3><p>${esc(v)}</p>`).join("")}</div>
    <div class="notice small">These are spiritual perspectives, not medical or psychological treatment. If you are struggling, please also reach out to a qualified professional or someone you trust.</div>`;
  },
  verses(b) {
    const keys = [];
    if (b.invocation?.key) keys.push(b.invocation);
    b.chapters.forEach(c => c.verses.filter(v => v.key).forEach(v => keys.push(v)));
    return `<p class="small muted" style="margin-top:14px">Selected verses of special significance. Sanskrit from the traditional text; translations are our own.</p>${keys.map(v => verseHTML(v, b, { sig: true })).join("")}`;
  },
  summary(b) {
    const S = b.summary;
    return `<div class="prose"><h3>The scripture in ${S.points.length} points</h3><ol>${S.points.map(x => `<li>${esc(x)}</li>`).join("")}</ol>
    <h3>Central message</h3><p class="message" style="font-family:var(--serif);font-size:22px;color:var(--maroon)">${esc(S.message)}</p>
    <h3>Five most important lessons</h3><ol>${S.lessons.map(x => `<li>${esc(x)}</li>`).join("")}</ol>
    <h3>A practical guide</h3><ul>${S.guide.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    <div class="sec"><h2>Read next</h2></div><div class="shelf">${S.next.map(id => tile(C.meta(id))).join("")}</div>
    <div class="notice small">This summary is an introduction to the scripture and does not replace reading the original text.</div>`;
  }
};

async function offlineButton(btn, id) {
  if (!("caches" in window)) { btn.remove(); return; }
  const url = new URL(`data/books/${id}.json`, location.href).href;
  const set = on => { btn.querySelector("span").textContent = on ? "Saved offline" : "Save offline"; btn.classList.toggle("on", on); };
  const cache = await caches.open(BOOK_CACHE);
  set(!!(await cache.match(url)));
  btn.onclick = async () => {
    if (await cache.match(url)) { await cache.delete(url); set(false); toast("Removed from offline"); return; }
    try { await cache.add(url); set(true); toast("Available offline"); } catch { toast("Could not save — check your connection"); }
  };
}

// ---------- Reader ----------
async function read(bookId, chId, q) {
  document.body.classList.add("reading");
  const r = await renderReader(main, bookId, chId, q);
  const bm = () => store.isBookmarked(r.book.id, r.ch.id);
  setTop({ title: r.book.title, back: true, actions: [
    { id: "toc", icon: "toc", label: "Contents", run: () => tocSheet(r.book, r.ch.id) },
    { id: "aa", icon: "aa", label: "Reading settings", run: readingSettings },
    { id: "bm", icon: "bookmark", label: "Bookmark chapter", on: bm(), run: () => { const on = store.toggleBookmark(r.book.id, r.ch.id); $("#tb-bm").classList.toggle("on", on); toast(on ? "Bookmarked" : "Bookmark removed"); } }
  ] });
  $("#tb-back").onclick = () => location.hash = `#/book/${r.book.id}`;
  $$("[data-save-verse]", main).forEach(bindSave); $$("[data-share-verse]", main).forEach(bindShare);
  cleanup = r.cleanup;
}

function bindSave(b) { b.onclick = () => { const on = store.toggleDaily(b.dataset.saveVerse); b.classList.toggle("on", on); toast(on ? "Saved to your collection" : "Removed from collection"); }; }
async function bindShare(b) {
  b.onclick = async () => {
    const [bk, ref] = b.dataset.shareVerse.split("|");
    const v = (await versePool()).find(x => x.book.id === bk && x.v.ref === ref);
    if (v) shareText(`${v.book.title} ${ref}`, `${v.v.orig || v.v.deva}\n\n${v.v.iast}\n\n"${v.v.translation}"\n— ${v.book.title} ${ref}`);
  };
}

// ---------- Daily wisdom ----------
async function daily(q) {
  setTop({ title: "Daily Wisdom", actions: stdActions });
  const pool = await versePool();
  const off = +(q.get("d") || 0);
  const item = pool[dayIndex(pool.length, off)];
  const date = new Date(); date.setDate(date.getDate() + off);
  const savedKeys = store.s.savedDaily;
  const saved = savedKeys.map(k => pool.find(x => `${x.book.id}|${x.v.ref}` === k)).filter(Boolean);
  main.innerHTML = `<div class="row" style="justify-content:space-between;margin:8px 0 2px">
    <a class="chip" href="#/daily?d=${off - 1}">← Earlier</a><div class="eyebrow">${date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</div>
    ${off < 0 ? `<a class="chip" href="#/daily?d=${off + 1}">Later →</a>` : `<span style="width:80px"></span>`}</div>
  <div class="reader">${verseHTML(item.v, item.book, { sig: true })}</div>
  <div class="row" style="justify-content:space-between"><span class="small muted">Source: <a class="ref" href="#/read/${item.book.id}/${item.ch.id}?v=${encodeURIComponent(item.v.ref)}">${esc(item.book.title)} ${esc(item.v.ref)}</a> · ${esc(item.ch.english)}</span></div>
  <div class="sec"><h2>Saved teachings</h2><span class="small muted">${saved.length}</span></div>
  ${saved.length ? `<div class="list">${saved.map(x => `<a href="#/read/${x.book.id}/${x.ch.id}?v=${encodeURIComponent(x.v.ref)}"><span class="grow"><span class="t">${esc(x.book.title)} ${esc(x.v.ref)}</span><br><span class="s">${esc(x.v.translation)}</span></span></a>`).join("")}</div>`
    : `<div class="empty small">Tap ${icon("heart")} on any verse to save it here.</div>`}`;
  $$("[data-save-verse]", main).forEach(b => { bindSave(b); b.addEventListener("click", () => setTimeout(() => daily(q), 300)); });
  $$("[data-share-verse]", main).forEach(bindShare);
}

// ---------- Explore wisdom ----------
async function explore() {
  setTop({ title: "Explore Wisdom", actions: stdActions });
  main.innerHTML = `<p class="muted" style="margin-top:6px">Life's great questions, answered from several scriptures — keeping what the texts say separate from how traditions interpret them.</p>
  ${C.explore.questions.map(q => `<a class="card qcard" href="#/explore/${q.id}"><h3>${esc(q.q)}</h3><div class="small muted" style="margin-top:4px">${q.scripture.map(s => esc(s.ref[2])).join(" · ")}</div></a>`).join("")}
  <div class="sec"><h2>Concepts</h2></div>
  <div class="chips" style="flex-wrap:wrap">${C.concepts.concepts.map(c => `<a class="chip" href="#/concept/${c.id}">${esc(c.term)}</a>`).join("")}</div>`;
}

async function question(id) {
  const q = C.explore.questions.find(x => x.id === id); if (!q) throw new Error("Unknown question");
  setTop({ title: "Explore Wisdom", back: true, actions: stdActions });
  const P = (color, title, body) => `<section class="persp"><h3><span class="dot" style="background:${color}"></span>${title}</h3>${body}</section>`;
  main.innerHTML = `<h2 style="font-size:30px;margin:12px 0 4px">${esc(q.q)}</h2>
  ${P("var(--maroon)", "What the scriptures say", `<ul>${q.scripture.map(s => `<li>${esc(s.text)} — ${refLink(s.ref)}</li>`).join("")}</ul><p class="small muted" style="margin:6px 0 0">Paraphrased from the verses; open a reference to read the verse in full.</p>`)}
  ${P("var(--saffron)", "Traditional interpretation", `<p style="margin:0">${esc(q.traditional)}</p>`)}
  ${P("var(--gold)", "Where the schools differ", `<p style="margin:0">${esc(q.schools)}</p>`)}
  ${P("var(--mute)", "A modern explanation", `<p style="margin:0">${esc(q.modern)}</p>`)}
  <div class="sec"><h2>Related concepts</h2></div><div class="chips">${q.concepts.map(id => `<a class="chip" href="#/concept/${id}">${esc(C.concept(id).term)}</a>`).join("")}</div>
  <div class="row" style="margin-top:18px"><a class="btn ghost" href="#/ask?q=${encodeURIComponent(q.q)}">${icon("ask")} Ask a follow-up</a></div>`;
}

async function concept(id) {
  const c = C.concept(id); if (!c) throw new Error("Unknown concept");
  setTop({ title: c.term, back: true, actions: stdActions });
  const idx = await index();
  const related = rank(idx, `${c.term} ${c.keywords.join(" ")}`).filter(h => h.d.type === "Verse").slice(0, 4);
  main.innerHTML = `<div class="eyebrow" style="margin-top:12px">Concept</div><h2 style="font-size:34px">${esc(c.term)}</h2><div class="skt muted" style="font-family:var(--serif);font-style:italic;font-size:18px">${esc(c.iast)} · ${esc(c.short)}</div>
  <div class="prose" style="margin-top:12px"><p>${esc(c.simple)}</p><h3>An example</h3><p>${esc(c.example)}</p><h3>How traditions understand it</h3><p>${esc(c.schools)}</p>
  <h3>Where to read about it</h3><p>${c.refs.map(refLink).join(" · ")}</p></div>
  ${related.length ? `<div class="sec"><h2>Related verses</h2></div>${related.map(h => verseHTML(h.d.verse, C.books[h.d.book], { noActs: true })).join("")}` : ""}`;
}

// ---------- Ask the Scriptures ----------
const chatLog = [];
async function ask(q) {
  setTop({ title: "Ask the Scriptures", actions: stdActions });
  const s = store.s.settings;
  const aiOn = s.aiMode === "ai" && s.apiKey;
  main.innerHTML = `<div class="notice small" style="margin-top:8px">${aiOn ? `<b>AI mode</b> · Claude answers using only passages retrieved from this library, with citations.` : `<b>Library mode</b> · answers are built only from this app's verified content, with sources. Add your own Claude API key in <a class="ref" href="#/profile">Settings</a> for conversational answers.`}</div>
  <div class="chat" id="chat">${chatLog.length ? "" : `<div class="muted small">Try asking:</div><div class="chips" style="flex-wrap:wrap">${["What does Krishna teach about controlling the mind?", "Explain the concept of Maya.", "What does Ashtavakra say about the true self?", "How does the Bhagavad Gita explain death?", "Compare Advaita and Dvaita philosophy."].map(x => `<button class="chip" data-q="${esc(x)}">${esc(x)}</button>`).join("")}</div>`}</div>
  <form class="askbar" id="askf"><textarea class="input" id="askq" rows="1" placeholder="Ask a question…" aria-label="Your question"></textarea><button class="btn" aria-label="Ask">${icon("send")}</button></form>`;
  const chat = $("#chat");
  const render = () => {
    if (!chatLog.length) return;
    chat.innerHTML = chatLog.map(m => m.role === "user" ? `<div class="msg u">${esc(m.text)}</div>` :
      `<div class="msg a"><div class="mode">${m.mode}</div>${m.html}${m.sources?.length ? `<div class="srcs">${m.sources.map((h, i) => `<a href="${h.d.href}">[${i + 1}] ${esc(h.d.cite)} · ${esc(h.d.type)}</a>`).join("")}</div>` : ""}</div>`).join("");
  };
  render();
  const send = async text => {
    text = text.trim(); if (!text) return;
    chatLog.push({ role: "user", text }); render();
    chat.insertAdjacentHTML("beforeend", `<div class="msg a" id="typing"><span class="dots"><span></span><span></span><span></span></span></div>`);
    window.scrollTo(0, document.body.scrollHeight);
    const ret = await retrieve(text);
    let ans, mode = "From the library";
    if (aiOn) {
      try {
        const hist = chatLog.slice(0, -1).filter(m => m.raw || m.role === "user").map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.raw || m.text }));
        ans = await aiAnswer(text, hist, ret); mode = "AI · grounded in library sources";
      } catch (e) { ans = libraryAnswer(text, ret); ans.html = `<p class="small" style="color:var(--maroon)">${esc(e.message)} Showing library answer instead.</p>` + ans.html; }
    } else ans = libraryAnswer(text, ret);
    chatLog.push({ role: "assistant", mode, ...ans });
    render(); $("#typing")?.remove();
    chat.lastElementChild?.scrollIntoView({ block: "start" });
  };
  $("#askf").onsubmit = e => { e.preventDefault(); const t = $("#askq").value; $("#askq").value = ""; send(t); };
  $("#askq").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#askf").requestSubmit(); } };
  $$("[data-q]", main).forEach(b => b.onclick = () => send(b.dataset.q));
  if (q.get("q")) { history.replaceState(null, "", "#/ask"); send(q.get("q")); }
}

// ---------- Search ----------
async function search(q) {
  setTop({ title: "Search", back: true });
  main.innerHTML = `<div class="searchbox">${icon("search")}<input id="sq" type="search" placeholder="Books, chapters, Sanskrit terms, questions…" value="${esc(q.get("q") || "")}" autocomplete="off" aria-label="Search"></div>
  <div class="chips">${["attachment", "anger", "death", "ātman", "maya", "meditation", "devotion", "karma yoga", "Nachiketa"].map(t => `<button class="chip" data-t="${esc(t)}">${esc(t)}</button>`).join("")}</div><div id="sr"></div>`;
  const idx = await index();
  const input = $("#sq"), out = $("#sr");
  const run = () => {
    const text = input.value.trim();
    history.replaceState(null, "", text ? `#/search?q=${encodeURIComponent(text)}` : "#/search");
    if (!text) { out.innerHTML = ""; return; }
    const hits = rank(idx, text, { limit: 60 }).filter(h => !h.d.quiet || h.coverage > 0.5);
    const words = tokens(text);
    const mark = s => { let h = esc(s); for (const w of words) h = h.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\w*)`, "gi"), "<em>$1</em>"); return h; };
    if (!hits.length) { out.innerHTML = `<div class="empty">${icon("search")}<p>No results for “${esc(text)}”.</p><a class="btn ghost" href="#/ask?q=${encodeURIComponent(text)}">Ask the Scriptures instead</a></div>`; return; }
    const order = ["Scripture", "Concept", "Question", "Chapter", "Verse", "Teaching", "Lesson", "Practical wisdom"];
    const groups = {}; hits.forEach(h => (groups[h.d.type] ||= []).push(h));
    const best = k => Math.max(...groups[k].map(h => h.s)) * (k === "Scripture" || k === "Concept" ? 1.15 : 1);
    out.innerHTML = order.filter(k => groups[k]).sort((a, b) => best(b) - best(a)).map(k => `<div class="sec" style="margin-top:18px"><h2 style="font-size:20px">${k === "Scripture" ? "Scriptures" : k + (k.endsWith("s") || k.endsWith("m") ? "" : "s")}</h2><span class="small muted">${groups[k].length}</span></div>
      ${groups[k].slice(0, k === "Verse" ? 10 : 6).map(h => `<a class="res" href="${h.d.href}"><div class="k">${esc(h.d.type)}</div><div class="t">${mark(h.d.title)}</div><div class="s">${mark(h.d.text.slice(0, 240))}</div></a>`).join("")}`).join("");
  };
  let t; input.oninput = () => { clearTimeout(t); t = setTimeout(run, 160); };
  $$("[data-t]", main).forEach(b => b.onclick = () => { input.value = b.dataset.t; run(); });
  run(); if (!input.value) input.focus();
}

// ---------- Saved: bookmarks, highlights, notes ----------
async function saved(tab = "bookmarks") {
  setTop({ title: "Bookmarks & Highlights", back: true, actions: stdActions });
  await C.allBooks();
  const chTitle = (b, c) => { const bk = C.books[b]; const ch = bk && C.chapter(bk, c); return bk ? `${bk.title} · ${ch ? `${ch.num} ${ch.english}` : c}` : b; };
  const S = store.s;
  const views = {
    bookmarks: () => { const e = Object.entries(S.bookmarks).sort((a, b) => b[1].at - a[1].at); return e.length ? `<div class="list">${e.map(([k, v]) => { const [b, c] = k.split("/"); return `<a href="#/read/${b}/${c}">${icon("bookmark")}<span class="grow"><span class="t">${esc(chTitle(b, c))}</span><br><span class="s">${timeAgo(v.at)}</span></span></a>`; }).join("")}</div>` : empty("No bookmarks yet. Tap the bookmark icon while reading."); },
    highlights: () => S.highlights.length ? S.highlights.slice().reverse().map(h => `<a class="card" style="display:block;text-decoration:none;margin-bottom:10px" href="#/read/${h.book}/${h.ch}"><div class="eyebrow">${esc(chTitle(h.book, h.ch))}</div>
      <div style="margin:6px 0;background:var(--hl);display:inline;padding:1px 2px;border-radius:3px;line-height:1.8">${esc(h.text)}</div>${h.note ? `<div class="small" style="margin-top:8px">${icon("note")} ${esc(h.note)}</div>` : ""}<div class="small muted" style="margin-top:6px">${timeAgo(h.at)}</div></a>`).join("") : empty("Select any passage while reading and tap Highlight."),
    notes: () => S.notes.length ? S.notes.map(n => `<a class="card" style="display:block;text-decoration:none;margin-bottom:10px" href="#/read/${n.book}/${n.ch}"><div class="eyebrow">${esc(chTitle(n.book, n.ch))}</div><div style="white-space:pre-wrap;margin-top:6px">${esc(n.text)}</div><div class="small muted" style="margin-top:6px">${timeAgo(n.at)}</div></a>`).join("") : empty("Notes you write at the end of a chapter appear here.")
  };
  main.innerHTML = `<div class="tabbar" style="margin-top:0">${[["bookmarks", "Bookmarks"], ["highlights", "Highlights"], ["notes", "Notes"]].map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? "on" : ""}">${l}</button>`).join("")}</div><div id="sv" style="margin-top:12px"></div>`;
  const show = k => { $$(".tabbar button", main).forEach(x => x.classList.toggle("on", x.dataset.tab === k)); $("#sv").innerHTML = views[k](); history.replaceState(null, "", `#/saved/${k}`); $$("#sv .list svg, #sv .small svg", main).forEach(s => s.style.cssText = "width:18px;height:18px;stroke:var(--gold);fill:none;stroke-width:1.7;vertical-align:-3px;flex:none"); };
  $$(".tabbar button", main).forEach(x => x.onclick = () => show(x.dataset.tab));
  show(views[tab] ? tab : "bookmarks");
}
const empty = msg => `<div class="empty">${icon("lotus")}<p>${esc(msg)}</p></div>`;

async function historyPage() {
  setTop({ title: "Reading History", back: true, actions: stdActions });
  await C.allBooks();
  const H = store.s.history;
  main.innerHTML = H.length ? `<div class="list" style="margin-top:6px">${H.map(h => { const b = C.books[h.book]; const ch = b && C.chapter(b, h.ch); if (!ch) return ""; const p = store.s.progress[h.book];
    return `<a href="#/read/${h.book}/${h.ch}${p?.ch === h.ch ? "?resume=1" : ""}"><div style="width:40px;flex:none">${cover(C.meta(b.id), C.cat(b.category))}</div><span class="grow"><span class="t">${esc(ch.num)} · ${esc(ch.english)}</span><br><span class="s">${esc(b.title)} · ${timeAgo(h.at)}</span></span>${p?.done.includes(h.ch) ? '<span class="badge done">Read</span>' : ""}</a>`; }).join("")}</div>
    <div class="row" style="justify-content:center;margin-top:16px"><button class="btn ghost small" id="clr">Clear history</button></div>` : empty("Chapters you read will appear here.");
  $("#clr")?.addEventListener("click", () => { if (confirm("Clear reading history?")) { store.clearHistory(); historyPage(); } });
}

// ---------- Reading path ----------
async function pathPage(id) {
  const p = C.lib.paths.find(x => x.id === id); if (!p) throw new Error("Unknown path");
  setTop({ title: "Reading path", back: true, actions: stdActions });
  await C.allBooks();
  main.innerHTML = `<div class="eyebrow" style="margin-top:12px">${p.steps.length} readings</div><h2 style="font-size:32px">${esc(p.title)}</h2><p class="muted">${esc(p.blurb)}</p>
  <div class="list">${p.steps.map(([b, c], i) => { const bk = C.books[b], ch = C.chapter(bk, c); const done = store.s.progress[b]?.done.includes(c);
    return `<a href="#/read/${b}/${c}"><span class="n">${i + 1}</span><span class="grow"><span class="t">${esc(ch.english)}</span><br><span class="s">${esc(bk.title)} · ${esc(ch.num)}</span></span>${done ? '<span class="badge done">Read</span>' : ""}</a>`; }).join("")}</div>`;
}

// ---------- Profile & settings ----------
async function profile() {
  setTop({ title: "Profile & Settings", back: true });
  const S = store.s, s = S.settings;
  const read = Object.values(S.progress).reduce((n, p) => n + p.done.length, 0);
  main.innerHTML = `<div class="card" style="margin-top:10px;display:grid;grid-template-columns:repeat(3,1fr);text-align:center;gap:6px">
    <div><div style="font-family:var(--serif);font-size:30px;color:var(--maroon)">${read}</div><div class="small muted">chapters read</div></div>
    <div><div style="font-family:var(--serif);font-size:30px;color:var(--maroon)">${S.highlights.length}</div><div class="small muted">highlights</div></div>
    <div><div style="font-family:var(--serif);font-size:30px;color:var(--maroon)">${S.savedDaily.length}</div><div class="small muted">saved verses</div></div></div>
  <div class="list" style="margin-top:10px">
    <a href="#/saved">${icon("bookmark")}<span class="grow t">Bookmarks, highlights & notes</span></a>
    <a href="#/history">${icon("clock")}<span class="grow t">Reading history</span></a>
    <a href="#/daily">${icon("heart")}<span class="grow t">Saved daily teachings</span></a>
    <a href="#/about">${icon("lotus")}<span class="grow t">About, sources & copyright</span></a></div>
  <div class="sec"><h2>Reading</h2></div>
  <button class="btn ghost" id="rs">${icon("aa")} Theme, text size & font</button>
  <div class="sec"><h2>Ask the Scriptures</h2></div>
  <div class="field"><span class="lbl">Answer mode</span><div class="seg" id="aim"><button data-v="library" class="${s.aiMode !== "ai" ? "on" : ""}">Library (offline)</button><button data-v="ai" class="${s.aiMode === "ai" ? "on" : ""}">AI with my key</button></div></div>
  <div id="aibox" class="${s.aiMode === "ai" ? "" : "hide"}">
    <div class="field"><label for="key">Anthropic API key</label><input id="key" class="input" type="password" autocomplete="off" placeholder="sk-ant-…" value="${esc(s.apiKey)}"></div>
    <div class="field"><label for="model">Model</label><input id="model" class="input" value="${esc(s.model)}"></div>
    <p class="small muted">Your key is stored only on this device and sent only to api.anthropic.com. It is never included in backups. The AI only sees passages retrieved from this library and must cite them.</p></div>
  <div class="sec"><h2>Offline & data</h2></div>
  <div class="row"><button class="btn ghost" id="dlall">${icon("down")} Save all books offline</button></div>
  <div class="row" style="margin-top:10px"><button class="btn ghost" id="exp">Export backup</button><label class="btn ghost" style="cursor:pointer">Import backup<input id="imp" type="file" accept="application/json,.json" class="hide"></label></div>
  <p class="small muted">Your bookmarks, highlights, notes and progress are stored on this device. Export a backup regularly to keep them safe or move them to another device.</p>
  <div class="row" style="margin-top:6px"><button class="btn ghost small" id="reset" style="color:#a33">Reset all reading data</button></div>`;
  $$(".list svg", main).forEach(x => x.style.cssText = "width:20px;height:20px;stroke:var(--gold);fill:none;stroke-width:1.6;flex:none");
  $("#rs").onclick = readingSettings;
  $$("#aim button").forEach(b => b.onclick = () => { store.setSetting("aiMode", b.dataset.v); $$("#aim button").forEach(x => x.classList.toggle("on", x === b)); $("#aibox").classList.toggle("hide", b.dataset.v !== "ai"); });
  $("#key").onchange = e => { store.setSetting("apiKey", e.target.value.trim()); toast("Key saved on this device"); };
  $("#model").onchange = e => store.setSetting("model", e.target.value.trim() || "claude-sonnet-5-5");
  $("#dlall").onclick = async () => {
    if (!("caches" in window)) return toast("Offline storage is not available here");
    try { const c = await caches.open(BOOK_CACHE); await c.addAll(C.complete().map(b => `data/books/${b.id}.json`)); toast(`${C.complete().length} books saved offline`); } catch { toast("Could not save — check your connection"); }
  };
  $("#exp").onclick = () => exportBackup();
  $("#imp").onchange = async e => { const f = e.target.files[0]; if (!f) return; try { store.importJSON(await f.text()); applyTheme(); toast("Backup restored"); profile(); } catch (err) { toast(err.message); } };
  $("#reset").onclick = () => { if (confirm("Delete all bookmarks, highlights, notes and progress on this device?")) { store.reset(); toast("Reading data cleared"); profile(); } };
}

async function exportBackup() {
  const text = store.exportJSON();
  const name = `gyan-kosh-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem && cap.Plugins?.Share) {
    try {
      const r = await cap.Plugins.Filesystem.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" });
      await cap.Plugins.Share.share({ title: "Gyan Kosh backup", url: r.uri }); return;
    } catch (e) { if (/cancel/i.test(e?.message || "")) return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast("Backup downloaded");
}

async function about() {
  setTop({ title: "About", back: true });
  main.innerHTML = `<div style="text-align:center;margin:18px 0"><div style="width:72px;margin:0 auto">${LOGO}</div><h2 style="font-size:32px;margin-top:8px">Gyan Kosh</h2><p class="muted" style="margin:4px 0">ज्ञान कोश · A treasury of wisdom</p></div>
  <div class="prose"><p>Gyan Kosh makes Hindu scriptures approachable through chapter-by-chapter guides, authentic verses, clear explanations and practical lessons — while respecting the depth of the original texts and the diversity of Hindu traditions.</p>
  <h3>Sources & copyright</h3>${C.lib.sources.map(s => `<p><b>${esc(s.label)}.</b> ${esc(s.note)}</p>`).join("")}
  <h3>How we handle interpretation</h3><p>Traditional accounts (such as authorship by Vyasa) are labelled as traditional. Where Advaita, Vishishtadvaita, Dvaita and other schools differ, we say so rather than presenting them as one view.</p>
  <h3>Library status</h3><p>${C.complete().length} of ${C.lib.books.length} scriptures have complete chapter-wise editions. Very large works (the Puranas, epics and Vedas) are summarised by their traditional books — skandhas, parvas, kandas, mandalas — rather than every one of their hundreds of chapters.</p>
  <h3>A note on use</h3><p>Summaries are an introduction and do not replace reading the original scriptures with a qualified teacher. Spiritual teachings here are not medical or psychological advice.</p></div>`;
}

// ---------- boot ----------
async function boot() {
  applyTheme();
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);
  addEventListener("scroll", () => top.classList.toggle("scrolled", scrollY > 4), { passive: true });
  const t0 = Date.now();
  await C.init();
  addEventListener("hashchange", route);
  await route();
  setTimeout(() => { $(".splash")?.classList.add("out"); setTimeout(() => $(".splash")?.remove(), 600); }, Math.max(0, 650 - (Date.now() - t0)));
  index(); // warm the search index in the background
  // Android: hardware back closes a sheet, then goes back a screen, then exits from Home.
  window.Capacitor?.Plugins?.App?.addListener("backButton", ({ canGoBack }) => {
    if ($(".sheet")) return closeSheet();
    if (canGoBack && !/^#?\/?$/.test(location.hash)) history.back();
    else window.Capacitor.Plugins.App.exitApp();
  });
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
}
boot().catch(e => { console.error(e); main.innerHTML = `<div class="empty"><p>Could not load the library. Please check your connection and reopen the app.</p></div>`; $(".splash")?.remove(); });
