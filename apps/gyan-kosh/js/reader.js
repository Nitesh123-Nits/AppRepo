// Ebook reader: chapter rendering, progress, bookmarks, highlights with notes, reading settings, TOC.
import { C } from "./content.js";
import { store } from "./store.js";
import { esc, icon, $, $$, toast, sheet, closeSheet, shareText } from "./ui.js";

// Keep each danda on the line it ends, and start a new line after it.
export const devaLines = d => (d || "").replace(/ ॥ /g, "\u00a0॥\n").replace(/ । /g, "\u00a0।\n");

export function verseHTML(v, book, opts = {}) {
  const key = `${book.id}|${v.ref}`;
  return `<div class="verse" data-pid="${opts.pid ?? ""}" id="v-${esc(v.ref)}">
  <div class="vref">${esc(book.title.toUpperCase())} ${esc(v.ref)}</div>
  <div class="deva" lang="${v.orig ? esc(v.lang || "") : "sa"}">${esc(v.orig || devaLines(v.deva))}</div>
  <div class="iast" lang="${v.orig ? "" : "sa-Latn"}">${esc(v.iast.replace(/ \|\| /g, "\u00a0||\n").replace(/ \| /g, "\u00a0|\n"))}</div>
  <div class="tr">${esc(v.translation)}</div>
  <div class="ex">${esc(v.explanation)}</div>
  ${v.significance && opts.sig ? `<div class="ex"><b>Significance: </b>${esc(v.significance)}</div>` : ""}
  <p class="ls"><b>Practice · </b>${esc(v.lesson)}</p>
  ${opts.noActs ? "" : `<div class="acts"><button class="ib ${store.isSavedDaily(key) ? "on" : ""}" data-save-verse="${esc(key)}" aria-label="Save verse">${icon("heart")}</button>
  <button class="ib" data-share-verse="${esc(key)}" aria-label="Share verse">${icon("share")}</button></div>`}
</div>`;
}

export async function renderReader(main, bookId, chId, query) {
  const book = await C.book(bookId);
  const ch = C.chapter(book, chId) || book.chapters[0];
  const i = C.chapterIndex(book, ch.id);
  const prev = book.chapters[i - 1], next = book.chapters[i + 1];
  const unit = book.division === "Chapter" ? "Chapter" : book.division;
  let pid = 0; const P = () => pid++;
  const list = arr => `<ul>${arr.map(x => `<li data-pid="${P()}">${esc(x)}</li>`).join("")}</ul>`;
  const showInvocation = i === 0 && book.invocation;

  main.innerHTML = `<article class="reader ${store.s.settings.showDeva ? "" : "hide-deva"} ${store.s.settings.showIast ? "" : "hide-iast"}">
  <header class="chhead"><div class="num">${esc(unit)} ${esc(ch.num.replace(/^[A-Za-z]+\s+(?=\d)/, ""))}${ch.size && !/^(book|part) \d+$/i.test(ch.size) ? ` · ${esc(ch.size)}` : ""}</div><h2>${esc(ch.english)}</h2><div class="orig">${esc(ch.original)}</div></header>
  <p class="lead" data-pid="${P()}">${esc(ch.intro)}</p>
  ${showInvocation ? `<h3>Invocation</h3>${verseHTML(book.invocation, book, { pid: P() })}` : ""}
  <h3>What happens</h3>${list(ch.events)}
  <h3>Key concepts</h3>${list(ch.concepts)}
  <div class="message" data-pid="${P()}">${esc(ch.message)}</div>
  ${ch.verses.length ? `<h3>Important verses</h3>${ch.verses.map(v => verseHTML(v, book, { pid: P() })).join("")}` :
    `<div class="notice small">No Sanskrit verse is quoted for this ${unit.toLowerCase()} yet. We only include verses we have checked against the standard text.</div>`}
  <h3>Explanation</h3><p data-pid="${P()}">${esc(ch.explanation)}</p>
  <h3>For modern life</h3>${list(ch.lessons)}
  <h3>Key takeaways</h3><div class="takeaways">${list(ch.takeaways)}</div>
  <div id="ch-notes"></div>
  <div class="row" style="justify-content:center;margin-top:18px"><button class="btn ghost small" id="add-note">${icon("note")} Add a note</button></div>
  <nav class="chnav">${prev ? `<a href="#/read/${book.id}/${prev.id}"><span>← Previous</span>${esc(prev.num)} · ${esc(prev.english)}</a>` : `<a href="#/book/${book.id}"><span>← Book</span>Contents</a>`}
  ${next ? `<a href="#/read/${book.id}/${next.id}"><span>Next →</span>${esc(next.num)} · ${esc(next.english)}</a>` : `<a href="#/book/${book.id}/summary"><span>Finish →</span>Final summary</a>`}</nav>
  <p class="small muted" style="text-align:center">${esc(book.source)}</p>
  </article>`;

  applyHighlights(main, book.id, ch.id);
  renderNotes(main, book.id, ch.id);
  store.visit(book.id, ch.id);

  // restore position: a verse link, or continue-reading progress
  const vref = query.get("v");
  const p = store.s.progress[book.id];
  requestAnimationFrame(() => {
    if (vref) document.getElementById(`v-${vref}`)?.scrollIntoView({ block: "center" });
    else if (query.get("resume") && p?.ch === ch.id && p.pct > 0.02) window.scrollTo(0, p.pct * (document.documentElement.scrollHeight - innerHeight));
    else window.scrollTo(0, 0);
  });

  // progress bar + persisted progress
  const bar = document.createElement("div"); bar.className = "progress"; document.body.append(bar);
  let t;
  const onScroll = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    const pct = h > 0 ? Math.min(1, scrollY / h) : 1;
    bar.style.width = (pct * 100) + "%";
    clearTimeout(t); t = setTimeout(() => store.setProgress(book.id, ch.id, pct), 400);
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // selection → highlight toolbar
  const art = $(".reader", main);
  const onSel = () => setTimeout(() => selectionTool(art, book, ch), 10);
  document.addEventListener("selectionchange", onSel);
  art.addEventListener("click", e => {
    const m = e.target.closest("mark.hl"); if (m) highlightSheet(main, book, ch, m.dataset.id);
  });
  $("#add-note", main).onclick = () => noteSheet(main, book.id, ch.id);

  return {
    title: book.title, book, ch,
    cleanup() { removeEventListener("scroll", onScroll); document.removeEventListener("selectionchange", onSel); bar.remove(); $(".seltool")?.remove(); }
  };
}

// ---------- highlights ----------
function blockOffsets(block, range) {
  const pre = document.createRange(); pre.selectNodeContents(block); pre.setEnd(range.startContainer, range.startOffset);
  const start = pre.toString().length;
  return { start, end: start + range.toString().length };
}

function selectionTool(art, book, ch) {
  $(".seltool")?.remove();
  const sel = getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return;
  const r = sel.getRangeAt(0);
  const b1 = (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement).closest("[data-pid]");
  const b2 = (r.endContainer.nodeType === 1 ? r.endContainer : r.endContainer.parentElement).closest("[data-pid]");
  if (!b1 || b1 !== b2 || !art.contains(b1) || b1.dataset.pid === "") return;
  const text = r.toString().trim(); if (text.length < 2) return;
  const rect = r.getBoundingClientRect();
  const tool = document.createElement("div"); tool.className = "seltool";
  tool.innerHTML = `<button data-a="hl">Highlight</button><button data-a="note">Note</button><button data-a="copy">Copy</button>`;
  document.body.append(tool);
  const top = rect.top - 52 < 10 ? rect.bottom + 10 : rect.top - 52;
  tool.style.top = Math.max(8, Math.min(innerHeight - 60, top)) + "px"; tool.style.left = Math.max(8, Math.min(innerWidth - tool.offsetWidth - 8, rect.left + rect.width / 2 - tool.offsetWidth / 2)) + "px";
  tool.onmousedown = e => e.preventDefault();
  tool.onclick = async e => {
    const a = e.target.dataset.a; if (!a) return;
    if (a === "copy") { try { await navigator.clipboard.writeText(`"${text}" — ${book.title} ${ch.num}`); toast("Copied"); } catch { toast("Could not copy"); } }
    else {
      const { start, end } = blockOffsets(b1, r);
      const overlaps = store.highlightsFor(book.id, ch.id).some(h => h.pid == b1.dataset.pid && start < h.end && end > h.start);
      if (overlaps) { toast("Already highlighted"); }
      else {
        const h = store.addHighlight({ book: book.id, ch: ch.id, pid: +b1.dataset.pid, start, end, text: r.toString() });
        wrap(b1, h);
        if (a === "note") highlightSheet(art.parentElement, book, ch, h.id);
        else toast("Highlighted");
      }
    }
    sel.removeAllRanges(); tool.remove();
  };
}

function wrap(block, h) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let pos = 0, n; const parts = [];
  while ((n = walker.nextNode())) {
    const len = n.data.length, s = Math.max(h.start, pos), e = Math.min(h.end, pos + len);
    if (s < e) parts.push([n, s - pos, e - pos]);
    pos += len; if (pos >= h.end) break;
  }
  for (const [node, s, e] of parts) {
    const range = document.createRange(); range.setStart(node, s); range.setEnd(node, e);
    const m = document.createElement("mark"); m.className = "hl" + (h.note ? " noted" : ""); m.dataset.id = h.id;
    try { range.surroundContents(m); } catch { /* range crosses element boundaries; skip this piece */ }
  }
}

function applyHighlights(main, book, ch) {
  for (const h of store.highlightsFor(book, ch)) {
    const block = main.querySelector(`[data-pid="${h.pid}"]`);
    if (block && block.textContent.slice(h.start, h.end) === h.text) wrap(block, h);
  }
}

function highlightSheet(main, book, ch, id) {
  const h = store.s.highlights.find(x => x.id === id); if (!h) return;
  sheet(`<h3>Highlight</h3><blockquote class="prose" style="margin:0 0 12px;border-left:3px solid var(--gold);padding-left:12px">${esc(h.text)}</blockquote>
  <div class="field"><label for="hn">Your note</label><textarea id="hn" class="input" rows="4" placeholder="What does this mean to you?">${esc(h.note)}</textarea></div>
  <div class="row"><button class="btn" id="hs">Save</button><button class="btn ghost" id="hshare">${icon("share")} Share</button><span style="flex:1"></span><button class="btn ghost" id="hd">${icon("trash")} Remove</button></div>`, sh => {
    $("#hs", sh).onclick = () => { store.updateHighlight(id, { note: $("#hn", sh).value.trim() }); $$(`mark[data-id="${id}"]`).forEach(m => m.classList.toggle("noted", !!$("#hn", sh).value.trim())); closeSheet(); toast("Saved"); };
    $("#hd", sh).onclick = () => { store.removeHighlight(id); $$(`mark[data-id="${id}"]`).forEach(m => m.replaceWith(...m.childNodes)); closeSheet(); toast("Highlight removed"); };
    $("#hshare", sh).onclick = () => shareText(book.title, `"${h.text}" — ${book.title}, ${ch.num} ${ch.english}`);
  });
}

// ---------- chapter notes ----------
function renderNotes(main, book, ch) {
  const notes = store.notesFor(book, ch);
  $("#ch-notes", main).innerHTML = notes.length ? `<h3>Your notes</h3>${notes.map(n => `<div class="card" style="margin-bottom:8px;white-space:pre-wrap" data-note="${n.id}">${esc(n.text)}
  <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn ghost small" data-edit="${n.id}">Edit</button></div></div>`).join("")}` : "";
  $$("[data-edit]", main).forEach(b => b.onclick = () => noteSheet(main, book, ch, b.dataset.edit));
}
function noteSheet(main, book, ch, id) {
  const n = id && store.s.notes.find(x => x.id === id);
  sheet(`<h3>${n ? "Edit note" : "New note"}</h3><textarea id="nt" class="input" rows="6" placeholder="Reflections, questions, how you will apply this…">${esc(n?.text || "")}</textarea>
  <div class="row" style="margin-top:12px"><button class="btn" id="ns">Save</button>${n ? `<span style="flex:1"></span><button class="btn ghost" id="nd">${icon("trash")} Delete</button>` : ""}</div>`, sh => {
    $("#nt", sh).focus();
    $("#ns", sh).onclick = () => { const t = $("#nt", sh).value.trim(); if (!t) return closeSheet(); n ? store.updateNote(id, t) : store.addNote(book, ch, t); closeSheet(); renderNotes(main, book, ch); toast("Note saved"); };
    if (n) $("#nd", sh).onclick = () => { store.removeNote(id); closeSheet(); renderNotes(main, book, ch); };
  });
}

// ---------- reading settings & TOC ----------
export function applyTheme() {
  const s = store.s.settings;
  const dark = s.theme === "dark" || (s.theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = s.theme === "sepia" ? "sepia" : dark ? "dark" : "light";
  document.documentElement.dataset.readfont = s.readFont;
  document.documentElement.style.setProperty("--read-size", s.size + "px");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--paper").trim());
}

export function readingSettings() {
  const s = store.s.settings;
  const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${s[k] === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
  sheet(`<h3>Reading settings</h3>
  <div class="field"><span class="lbl">Theme</span>${seg("theme", [["auto", "Auto"], ["light", "Light"], ["sepia", "Sepia"], ["dark", "Dark"]])}</div>
  <div class="field"><span class="lbl">Text size · <b id="sz">${s.size}px</b></span><div class="seg"><button id="sm">A−</button><button id="lg">A+</button></div></div>
  <div class="field"><span class="lbl">Reading font</span>${seg("readFont", [["sans", "Sans-serif"], ["serif", "Serif"]])}</div>
  <label class="switch"><span>Show Devanagari</span><input type="checkbox" id="sd" ${s.showDeva ? "checked" : ""}></label>
  <label class="switch"><span>Show transliteration</span><input type="checkbox" id="si" ${s.showIast ? "checked" : ""}></label>`, sh => {
    $$(".seg[data-k] button", sh).forEach(b => b.onclick = () => {
      const k = b.parentElement.dataset.k; store.setSetting(k, b.dataset.v);
      $$("button", b.parentElement).forEach(x => x.classList.toggle("on", x === b)); applyTheme();
    });
    const size = d => { const v = Math.max(14, Math.min(28, store.s.settings.size + d)); store.setSetting("size", v); $("#sz", sh).textContent = v + "px"; applyTheme(); };
    $("#sm", sh).onclick = () => size(-1); $("#lg", sh).onclick = () => size(1);
    $("#sd", sh).onchange = e => { store.setSetting("showDeva", e.target.checked); $(".reader")?.classList.toggle("hide-deva", !e.target.checked); };
    $("#si", sh).onchange = e => { store.setSetting("showIast", e.target.checked); $(".reader")?.classList.toggle("hide-iast", !e.target.checked); };
  });
}

export function tocSheet(book, current) {
  const done = store.s.progress[book.id]?.done || [];
  const item = c => `<a href="#/read/${book.id}/${c.id}" style="${c.id === current ? "background:var(--goldsoft);border-radius:10px" : ""}"><span class="n">${esc(c.num.replace(/^[A-Za-z]+\s+(?=\d)/, ""))}</span><span class="grow"><span class="t">${esc(c.english)}</span><br><span class="s">${esc(c.original)}</span></span>${done.includes(c.id) ? '<span class="badge done">Read</span>' : ""}${store.isBookmarked(book.id, c.id) ? `<span class="badge">Bookmarked</span>` : ""}</a>`;
  const body = book.parts ? book.parts.map(p => `<div class="part">${esc(p.title)}</div>${p.chapters.map(id => item(C.chapter(book, id))).join("")}`).join("") : book.chapters.map(item).join("");
  sheet(`<h3>${esc(book.title)}</h3><div class="list">${body}</div>`, sh => $$("a", sh).forEach(a => a.addEventListener("click", closeSheet)));
}
