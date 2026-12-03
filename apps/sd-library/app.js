/* System Design Library — offline PDF bookshelf + reader (pdf.js) */
import * as pdfjsLib from './lib/pdf.min.js';
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.js', import.meta.url).href;

const BOOKS = [
  { id: 'masterbook', title: 'System Design Interview Masterbook', sub: 'Top 20 problems · decisions, algorithms & trade-offs', file: 'books/masterbook.pdf' },
  { id: 'playbook', title: 'System Design Playbook', sub: 'How real systems work · 7 parts, 26 chapters', file: 'books/playbook.pdf' },
  { id: 'a-vs-b', title: 'System Design: A vs B', sub: 'High-yield comparison handbook · Parts I–II', file: 'books/a-vs-b.pdf' },
  { id: 'architecture', title: 'The Complete Software Architecture Handbook', sub: 'Styles, patterns, distributed systems & HLD case studies', file: 'books/architecture.pdf' },
  { id: 'papers', title: 'The Papers That Built Modern Backends', sub: '14 landmark distributed-systems papers, decoded', file: 'books/papers.pdf' },
  { id: 'database-notes', title: 'Database Interview Notes', sub: 'SQL, indexing, transactions, storage & beyond', file: 'books/database-notes.pdf' },
  { id: 'java-interview-notes', title: 'Java Backend Interview Notes', sub: 'Core Java, concurrency, Spring Boot, data & systems', file: 'books/java-interview-notes.pdf' },
  { id: 'java-cheatsheet', title: 'The Ultimate Java Backend Developer Cheatsheet', sub: 'JVM · Spring Boot · microservices · Kafka · Redis · K8s', file: 'books/java-cheatsheet.pdf' },
  { id: 'dsa-patterns', title: 'The Ultimate DSA Patterns Handbook', sub: '107 patterns in Java · 30/60-day plans', file: 'books/dsa-patterns.pdf' },
  { id: 'ai-glossary', title: 'Artificial Intelligence: An Illustrated Glossary', sub: 'ML, neural networks & LLM terms', file: 'books/ai-glossary.pdf' },
  { id: 'behavioral', title: 'Behavioral Interview Playbook', sub: 'STAR method, Amazon LPs & smart questions to ask', file: 'books/behavioral.pdf' },
];
const store = makeStore('sdLibrary.v1', { progress: {}, zoom: {} });
let S = store.load();
const save = () => store.save(S);
const docs = {};                       // id -> { pdf, outline:[{title,page,level}], text:[] }
const loadDoc = id => docs[id] ??= (async () => {
  const b = BOOKS.find(x => x.id === id);
  const pdf = await pdfjsLib.getDocument({ url: b.file }).promise;
  return { pdf, outline: await flatOutline(pdf), text: [] };
})();

async function flatOutline(pdf) {
  const out = [];
  const walk = async (items, level) => {
    for (const it of items || []) {
      let page = null;
      try {
        const dest = typeof it.dest === 'string' ? await pdf.getDestination(it.dest) : it.dest;
        if (dest && dest[0] != null) page = typeof dest[0] === 'number' ? dest[0] + 1 : (await pdf.getPageIndex(dest[0])) + 1;
      } catch (e) { /* unresolvable entry */ }
      out.push({ title: (it.title || '').replace(/\s+/g, ' ').trim(), page, level });
      await walk(it.items, level + 1);
    }
  };
  await walk(await pdf.getOutline(), 0);
  return out.filter(o => o.page);
}

/* ---------------- library ---------------- */
async function renderLibrary() {
  // Chapter progress needs each book's chapter count; book.json files are tiny and cached
  const metas = {};
  await Promise.all(BOOKS.map(async b => { try { metas[b.id] = await loadMeta(b.id); } catch (e) { } }));
  const prog = b => {
    const rd = S.read?.[b.id], m = metas[b.id];
    if (rd?.at && m) { const n = m.chapters.length, done = Object.keys(rd.done || {}).length; return { pct: Math.round(done / n * 100), label: `${done} of ${n} chapters read`, at: rd.at, chap: m.chapters[rd.ch]?.t, ch: rd.ch, n }; }
    return null;
  };
  $('#shelf').innerHTML = BOOKS.map(b => {
    const p = prog(b), m = metas[b.id];
    return `<div class="book" data-open="${b.id}"><div class="cover" id="cv-${b.id}"><div class="ld">Loading…</div><div class="spine"></div></div>
      <div class="meta"><div class="t">${esc(b.title)}</div><div class="muted small">${esc(b.sub)}</div>
      ${p ? `<div class="prog"><i style="width:${Math.max(3, p.pct)}%"></i></div><div class="muted tiny" style="margin-top:4px">${p.label}</div>` : `<div class="muted tiny" style="margin-top:8px">${m ? m.chapters.length + ' chapters · not started' : 'Not started'}</div>`}</div></div>`;
  }).join('');
  const last = BOOKS.map(b => [b, prog(b)]).filter(x => x[1]).sort((a, b) => b[1].at - a[1].at)[0];
  const lb = last?.[0], lp = last?.[1];
  $('#continueBox').innerHTML = lb ? `<div class="card hero continue" data-resume="${lb.id}"><div class="mini"><div class="cover" id="cvm-${lb.id}"><div class="spine"></div></div></div>
    <div style="flex:1;min-width:0"><div class="muted tiny bold" style="text-transform:uppercase;letter-spacing:.08em">Continue reading</div><div class="bold" style="margin:2px 0">${esc(lb.title)}</div>
    <div class="muted small">Chapter ${lp.ch + 1} of ${lp.n} · ${esc(lp.chap || '')}</div><div class="prog"><i style="width:${Math.max(3, lp.pct)}%"></i></div></div>
    <button class="btn primary sm">Resume</button></div>` : '';
  // Covers are pre-rendered JPEGs (books/covers/<id>.jpg) so the shelf never downloads whole PDFs.
  for (const b of BOOKS) {
    for (const sel of ['#cv-' + b.id, '#cvm-' + b.id]) {
      const host = $(sel); if (!host) continue;
      const img = new Image();
      img.alt = ''; img.decoding = 'async'; img.loading = 'lazy';
      img.onload = () => { host.style.setProperty('--ar', img.naturalWidth / img.naturalHeight); host.querySelector('.ld')?.remove(); };
      img.onerror = () => { const h = host.querySelector('.ld'); if (h) h.textContent = b.title; };
      img.src = 'books/covers/' + b.id + '.jpg';
      host.prepend(img);
    }
  }
}

/* ---------------- reader ---------------- */
let R = null; // { id, d, total, base:{w,h}, zoom, pages:[{el,canvas,rendered,task}], io }
const DPR = () => Math.min(window.devicePixelRatio || 1, 2.5);
async function openBook(id, page) {
  const b = BOOKS.find(x => x.id === id), d = await loadDoc(id), p1 = await d.pdf.getPage(1), vp = p1.getViewport({ scale: 1 });
  R?.io?.disconnect();
  R = { id, b, d, total: d.pdf.numPages, base: { w: vp.width, h: vp.height }, zoom: S.zoom[id] || 'fit', pages: [] };
  document.body.classList.add('reading');
  $('#rTitle').textContent = b.title; $('#pgOf').textContent = '/ ' + R.total;
  const box = $('#pages'); box.innerHTML = '';
  for (let i = 1; i <= R.total; i++) {
    const el = document.createElement('div'); el.className = 'pg'; el.dataset.n = i; el.innerHTML = `<span class="no">${i}</span>`;
    box.append(el); R.pages.push({ el, n: i, rendered: 0 });
  }
  layout();
  R.io = new IntersectionObserver(onVisible, { root: box, rootMargin: '150% 0px' });
  R.pages.forEach(p => R.io.observe(p.el));
  history.pushState({ reader: id }, '', '#read=' + id);
  goTo(page || S.progress[id]?.page || 1, false);
}
function pageWidth() {
  const avail = $('#pages').clientWidth - (innerWidth < 600 ? 12 : 48);
  const fit = Math.min(avail, 980);
  return R.zoom === 'fit' ? fit : Math.max(240, Math.round(fit * R.zoom));
}
function layout() {
  const w = pageWidth(), h = Math.round(w * R.base.h / R.base.w);
  R.cssW = w;
  R.pages.forEach(p => { p.el.style.width = w + 'px'; p.el.style.height = h + 'px'; if (p.rendered && p.rendered !== w) unrender(p); });
  R.pages.filter(p => p.visible).forEach(render);
}
function onVisible(entries) {
  for (const e of entries) {
    const p = R.pages[+e.target.dataset.n - 1]; p.visible = e.isIntersecting;
    if (p.visible) render(p); else unrender(p);
  }
}
async function render(p) {
  if (p.rendered === R.cssW || p.busy) return;
  p.busy = true;
  try {
    const page = await R.d.pdf.getPage(p.n), scale = R.cssW / R.base.w * DPR(), v = page.getViewport({ scale });
    const c = document.createElement('canvas'); c.width = Math.floor(v.width); c.height = Math.floor(v.height);
    p.task = page.render({ canvas: c, viewport: v });
    await p.task.promise;
    p.el.querySelector('canvas')?.remove(); p.el.prepend(c); p.rendered = R.cssW;
  } catch (e) { if (e?.name !== 'RenderingCancelledException') console.error(e); }
  finally { p.busy = false; p.task = null; }
}
function unrender(p) { p.task?.cancel(); const c = p.el.querySelector('canvas'); if (c) { c.width = c.height = 0; c.remove(); } p.rendered = 0; }
function currentPage() {
  const box = $('#pages'), mid = box.scrollTop + box.clientHeight * 0.35;
  let lo = 0, hi = R.pages.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R.pages[m].el.offsetTop <= mid) lo = m; else hi = m - 1; }
  return lo + 1;
}
function chapterOf(n) {
  let ch = '', sec = '';
  for (const o of R.d.outline) { if (o.page > n) break; if (o.level === 0) { ch = o.title; sec = ''; } else if (o.level === 1) sec = o.title; }
  return sec ? `${ch} · ${sec}` : ch;
}
function goTo(n, smooth = true) {
  n = Math.min(R.total, Math.max(1, n | 0));
  $('#pages').scrollTo({ top: R.pages[n - 1].el.offsetTop - 10, behavior: smooth ? 'smooth' : 'auto' });
  updatePos(n);
}
let posTimer;
function updatePos(n = currentPage()) {
  if (document.activeElement !== $('#pgIn')) $('#pgIn').value = n;
  const ch = chapterOf(n); $('#rChapter').textContent = ch || `Page ${n}`;
  clearTimeout(posTimer);
  posTimer = setTimeout(() => { S.progress[R.id] = { page: n, total: R.total, chapter: ch, at: Date.now() }; save(); }, 400);
}
function setZoom(z) {
  const n = currentPage(); R.zoom = z; S.zoom[R.id] = z; save(); layout();
  requestAnimationFrame(() => goTo(n, false));
}
function closeReader(fromPop) {
  if (!R) return;
  R.io?.disconnect(); R.pages.forEach(unrender); R = null;
  document.body.classList.remove('reading'); $('#pages').innerHTML = '';
  if (!fromPop && history.state?.reader) history.back();
  renderLibrary();
}

/* ---------------- contents & search ---------------- */
function tocSheet() {
  const n = currentPage(), list = R.d.outline.filter(o => o.level <= 1), cur = list.filter(o => o.page <= n).at(-1);
  const sh = sheet('Contents', `<div class="toc">${list.map((o, i) => `<a href="#" data-go="${o.page}" class="l${Math.min(o.level, 2)} ${o === cur ? 'cur' : ''}"><span>${esc(o.title)}</span><span>${o.page}</span></a>`).join('') || '<p class="muted">This book has no chapter list.</p>'}</div>`);
  sh.querySelector('.cur')?.scrollIntoView({ block: 'center' });
}
async function pageText(n) {
  if (R.d.text[n] == null) {
    const tc = await (await R.d.pdf.getPage(n)).getTextContent();
    R.d.text[n] = tc.items.map(i => i.str).join(' ').replace(/\s+/g, ' ');
  }
  return R.d.text[n];
}
function searchSheet() {
  const sh = sheet('Search this book', `<input class="search" id="sq" placeholder="e.g. idempotency, Bloom filter, saga…" autocomplete="off"><div id="sres" class="muted small">Type at least 2 letters.</div>`);
  const q = $('#sq', sh), out = $('#sres', sh); let token = 0;
  setTimeout(() => q.focus(), 250);
  q.oninput = async () => {
    const term = q.value.trim(), my = ++token;
    if (term.length < 2) { out.textContent = 'Type at least 2 letters.'; return; }
    out.innerHTML = '<span class="muted">Searching…</span>';
    const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), hits = [];
    for (let n = 1; n <= R.total; n++) {
      const t = await pageText(n); if (my !== token) return;
      let m, c = 0; re.lastIndex = 0;
      while ((m = re.exec(t)) && c < 3) { hits.push({ n, s: t.slice(Math.max(0, m.index - 60), m.index), h: m[0], e: t.slice(m.index + m[0].length, m.index + m[0].length + 80) }); c++; }
    }
    out.innerHTML = hits.length ? `<div class="muted tiny" style="margin-bottom:6px">${hits.length}${hits.length >= 3 * R.total ? '+' : ''} matches</div>` + hits.slice(0, 150).map(h => `<div class="hit" data-go="${h.n}"><span class="p">p. ${h.n}</span> · ${chapterOf(h.n) ? esc(chapterOf(h.n)) : ''}<div>…${esc(h.s)}<b>${esc(h.h)}</b>${esc(h.e)}…</div></div>`).join('') : '<span class="muted">No matches.</span>';
  };
}
function moreSheet() {
  const sh = sheet('Book options', `<div class="grid" style="gap:8px">
    <button type="button" class="btn" data-z="fit">⤢ Fit to width</button>
    <button type="button" class="btn" data-z="1.5">🔎 Zoom 150%</button>
    <button type="button" class="btn" data-z="2">🔎 Zoom 200%</button>
    <button type="button" class="btn" id="goFirst">⏮ Go to first page</button>
    <a class="btn" href="${R.b.file}" download>⬇️ Download the PDF</a></div>`);
  $$('[data-z]', sh).forEach(b => b.onclick = () => { closeSheet(); setZoom(b.dataset.z === 'fit' ? 'fit' : +b.dataset.z); });
  $('#goFirst', sh).onclick = () => { closeSheet(); goTo(1); };
}

/* ---------------- events ---------------- */
document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (o && !R) { if (e.target.closest('#bookHome,#chapter')) return; openBookHome(o.dataset.open); return; }
  const g = e.target.closest('[data-go]'); if (g && R) { e.preventDefault(); closeSheet(); goTo(+g.dataset.go); }
});
$('#rBack').onclick = () => closeReader();
$('#rToc').onclick = tocSheet; $('#rSearch').onclick = searchSheet; $('#rMore').onclick = moreSheet;
$('#zIn').onclick = () => setZoom(Math.min(3, (R.zoom === 'fit' ? 1 : R.zoom) + 0.25));
$('#zOut').onclick = () => setZoom(Math.max(0.5, (R.zoom === 'fit' ? 1 : R.zoom) - 0.25));
$('#zFit').onclick = () => setZoom('fit');
$('#pgIn').onchange = e => goTo(+e.target.value);
$('#pgIn').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
let scrollRaf; $('#pages').addEventListener('scroll', () => { cancelAnimationFrame(scrollRaf); scrollRaf = requestAnimationFrame(() => R && updatePos()); }, { passive: true });
let rsz; addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(() => { if (R && R.zoom === 'fit') { const n = currentPage(); layout(); goTo(n, false); } }, 150); });
addEventListener('popstate', () => { if (R && !history.state?.reader) closeReader(true); });
addEventListener('keydown', e => {
  if (!R || $('.sheet.on') || e.target.matches('input,textarea')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); searchSheet(); }
  else if (['ArrowRight', 'PageDown'].includes(e.key) && !e.shiftKey) { e.preventDefault(); goTo(currentPage() + 1); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); goTo(currentPage() - 1); }
  else if (e.key === 'Home') goTo(1); else if (e.key === 'End') goTo(R.total);
  else if (e.key === 'Escape') closeReader();
});
// Android back button is handled in core.js (sheet → history.back → exit); the reader uses history.pushState.
$('#btnBackup').onclick = () => backupSheet('sd-library', store, () => S, d => { S = d; save(); renderLibrary(); });



/* ======================================================================
   App-style reading: book home (chapters) + chapter reader.
   Content comes from content/<id>/ (generated by scripts/sd-library-convert.py).
   The original-page PDF view above stays available from the book screen.
   ====================================================================== */
S.read ??= {}; S.prefs ??= { size: 1, font: 'serif', theme: 'dark' }; S.offline ??= {};
const FS = [15.5, 17, 18.5, 20.5];
const metaCache = {}, mdCache = {};
const loadMeta = id => metaCache[id] ??= fetch(`content/${id}/book.json`).then(r => { if (!r.ok) throw new Error('No chapters'); return r.json(); });
const loadMd = (id, f) => mdCache[id + '/' + f] ??= fetch(`content/${id}/${f}`).then(r => { if (!r.ok) throw new Error('Missing chapter'); return r.text(); });
const readOf = id => (S.read[id] ??= { ch: 0, pos: {}, done: {}, at: 0 });
const minutes = w => Math.max(1, Math.round(w / 220));
let BH = null, CH = null;

function showScreen(sel) {
  $$('.screen').forEach(s => s.classList.toggle('on', s.matches(sel)));
  document.body.classList.toggle('in-screen', !!sel);
}

/* ---------- book home ---------- */
async function openBookHome(id, push = true) {
  const b = BOOKS.find(x => x.id === id);
  let meta;
  try { meta = await loadMeta(id); } catch (e) { return openBook(id); }   // no converted content -> original pages
  BH = { id, b, meta };
  if (push) history.pushState({ book: id }, '', '#book=' + id);
  renderBookHome();
  showScreen('#bookHome');
  $('#bookHome .scroll').scrollTop = 0;
}
function renderBookHome() {
  const { id, b, meta } = BH, rd = readOf(id), chs = meta.chapters;
  const words = chs.reduce((a, c) => a + c.w, 0), done = chs.filter((c, i) => rd.done[i]).length;
  const started = rd.at > 0, cur = chs[rd.ch] || chs[0];
  let lastPart = null;
  const list = chs.map((c, i) => {
    const part = c.part && c.part !== lastPart ? `<div class="bh-part">${esc(c.part)}</div>` : '';
    lastPart = c.part || lastPart;
    const pos = rd.pos[i] || 0, isDone = rd.done[i];
    return `${part}<button class="chap ${isDone ? 'done' : ''} ${started && i === rd.ch ? 'cur' : ''}" data-ch="${i}">
      <span class="n">${isDone ? '✓' : i + 1}</span><span class="tt"><b>${esc(c.t)}</b><small>${minutes(c.w)} min read${c.img.length ? ` · ${c.img.length} diagram${c.img.length > 1 ? 's' : ''}` : ''}</small></span>
      ${!isDone && pos > .02 ? `<span class="bar"><i style="width:${Math.round(pos * 100)}%"></i></span>` : ''}</button>`;
  }).join('');
  $('#bhTitle').textContent = b.title;
  $('#bookHome .scroll').innerHTML = `
    <div class="bh-hero"><div class="cover"><img src="books/covers/${id}.jpg" alt=""><div class="spine"></div></div>
      <div><h1>${esc(b.title)}</h1><div class="muted">${esc(b.sub)}</div>
      <div class="bh-stats"><span class="chip">📖 ${chs.length} chapters</span><span class="chip">⏱ ${Math.round(words / 220 / 60 * 10) / 10 || '<1'} h</span>${done ? `<span class="chip">✓ ${done} read</span>` : ''}</div></div></div>
    <div class="bh-actions">
      <button class="btn primary" data-ch="${started ? rd.ch : 0}">${started ? '▶ Continue reading' : '▶ Start reading'}${started ? `<span class="cont">${esc(cur.t)}</span>` : ''}</button>
      <div class="row"><button class="btn" id="bhPdf">📄 Original pages</button><button class="btn" id="bhOffline">${S.offline[id] ? '✓ Saved offline' : '⬇ Save offline'}</button></div>
    </div>
    <div class="bh-list">${list}</div>`;
  $('#bhPdf').onclick = () => openBook(id, cur.p);
  $('#bhOffline').onclick = () => saveOffline(id);
}
async function saveOffline(id) {
  const btn = $('#bhOffline'), meta = await loadMeta(id);
  const urls = [`content/${id}/book.json`, `books/covers/${id}.jpg`, ...meta.chapters.flatMap(c => [`content/${id}/${c.f}`, ...c.img.map(i => `content/${id}/${i}`)])];
  let n = 0; btn.disabled = true;
  const cache = await caches.open('sd-library-content');
  for (const u of urls) {
    try { if (!(await cache.match(u))) { const r = await fetch(u); if (r.ok) await cache.put(u, r); } } catch (e) { /* keep going */ }
    btn.textContent = `Saving… ${Math.round(++n / urls.length * 100)}%`;
  }
  S.offline[id] = true; save(); btn.disabled = false; btn.textContent = '✓ Saved offline'; toast('Book saved for offline reading');
}

/* ---------- markdown → app content ---------- */
const LANGS = ['java', 'sql', 'yaml', 'json', 'bash', 'properties', 'xml', 'python', 'go', 'javascript', 'typescript', 'kotlin', 'http', 'ini', 'dockerfile'];
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function renderChapterHTML(md, id, title) {
  const html = DOMPurify.sanitize(marked.parse(md, { gfm: true }));
  const box = document.createElement('div'); box.innerHTML = html;
  // heading levels: map the depths actually used to h2/h3/h4; drop a leading heading that repeats the title
  const hs = $$('h1,h2,h3,h4,h5,h6', box);
  const depths = [...new Set(hs.map(h => +h.tagName[1]))].sort();
  hs.forEach((h, i) => {
    const txt = h.textContent.trim();
    if (i < 3 && (norm(txt) === norm(title) || norm(title).includes(norm(txt)) && norm(txt).length > 6 || norm(txt).includes(norm(title)))) { h.remove(); return; }
    const lvl = Math.min(4, 2 + depths.indexOf(+h.tagName[1]));
    const n = document.createElement('h' + lvl); n.innerHTML = h.innerHTML;
    if (txt.length > 2 && txt === txt.toUpperCase() && /[A-Z]/.test(txt)) n.className = 'eyebrow-h';
    h.replaceWith(n);
  });
  // images → figures, relative to the book folder; "Figure …" paragraph right after becomes the caption
  $$('img', box).forEach(img => {
    img.src = `content/${id}/${img.getAttribute('src')}`; img.loading = 'lazy'; img.decoding = 'async'; img.alt ||= 'Diagram';
    const p = img.closest('p'), fig = document.createElement('figure');
    (p && p.textContent.trim() === '' ? p : img).replaceWith(fig); fig.append(img);
    const nxt = fig.nextElementSibling;
    if (nxt && nxt.tagName === 'P' && /^(figure|fig\.)\s*\d/i.test(nxt.textContent.trim())) { const fc = document.createElement('figcaption'); fc.innerHTML = nxt.innerHTML; nxt.remove(); fig.append(fc); }
  });
  // Books whose PDF fonts carry no style info lose heading markup: an ALL-CAPS line becomes a section label,
  // and an ALL-CAPS lead-in ("THE IDEA Never store…") is split into label + paragraph.
  const CAPS = /^[A-Z0-9][A-Z0-9 &·:/,'’()+\-–]{3,60}$/;
  $$('p', box).forEach(p => {
    if (p.closest('li,td,th,blockquote')) return;
    const t = p.textContent.trim();
    if (CAPS.test(t) && /[A-Z]{3}/.test(t) && !/[.!?]$/.test(t)) { const h = document.createElement('h3'); h.className = 'eyebrow-h'; h.textContent = t; p.replaceWith(h); return; }
    const m = p.firstChild?.nodeType === 3 && p.firstChild.nodeValue.match(/^\s*((?:[A-Z][A-Z0-9&'’\-]+\s+){1,5}[A-Z][A-Z0-9&'’\-]+)\s+(?=[A-Z][a-z])/);
    if (m && m[1].length >= 6) { const h = document.createElement('h3'); h.className = 'eyebrow-h'; h.textContent = m[1]; p.firstChild.nodeValue = p.firstChild.nodeValue.slice(m[0].length); p.before(h); }
  });
  // leftover letter-spaced labels ("D D L : STRUCTURE") and printed "Contents" pages (page numbers mean nothing here)
  $$('h2,h3,h4', box).forEach(h => { h.textContent = h.textContent.replace(/\b(?:[A-Z] ){2,}[A-Z]\b/g, s => s.replace(/ /g, '')).replace(/\s+:/g, ':'); });
  $$('h2,h3,h4', box).filter(h => /^(table of )?contents$/i.test(h.textContent.trim())).forEach(h => {
    let n = h.nextElementSibling; while (n && !/^H[2-4]$/.test(n.tagName)) { const x = n.nextElementSibling; n.remove(); n = x; } h.remove();
  });
  // Text inside a diagram is sometimes also extracted as a run-on "label soup" paragraph under it: drop it
  $$('figure', box).forEach(f => {
    const n = f.nextElementSibling;
    if (n && n.tagName === 'P' && !n.querySelector('code,a') && n.textContent.length > 30 && !/[.,;:!?]/.test(n.textContent)) n.remove();
  });
  // A "header" row that is really the first data row (e.g. FOLLOW-UP | Q…, repeated below) → move it into the body
  $$('table', box).forEach(t => {
    const th = $$('thead th', t), firstCol = $$('tbody tr', t).map(r => r.cells[0]?.textContent.trim());
    if (th.length && firstCol.length && firstCol.includes(th[0].textContent.trim())) {
      const tr = document.createElement('tr'); th.forEach(h => { const td = document.createElement('td'); td.innerHTML = h.innerHTML; tr.append(td); });
      t.tBodies[0].prepend(tr); t.tHead.remove();
    }
  });
  $$('table', box).forEach(t => { const w = document.createElement('div'); w.className = 'table-wrap'; t.replaceWith(w); w.append(t); });
  // Listings printed with line numbers ("  1  public class…") → strip them so code reads and copies cleanly
  $$('pre code', box).forEach(c => {
    const ls = c.textContent.replace(/\n$/, '').split('\n'), ms = ls.map(l => l.match(/^\s*(\d+)( *)(.*)$/));
    if (ls.length < 3 || !ms.every(Boolean) || !ms.every((m, i) => +m[1] === +ms[0][1] + i)) return;
    const gap = Math.min(...ms.filter(m => m[3]).map(m => m[2].length));      // separator after the number
    c.textContent = ms.map(m => m[3] ? ' '.repeat(Math.max(0, m[2].length - gap)) + m[3] : '').join('\n');
  });
  $$('pre code', box).forEach(c => { try { const r = hljs.highlightAuto(c.textContent, LANGS); if (r.relevance > 4) { c.innerHTML = r.value; c.classList.add('hljs'); } } catch (e) { } });
  $$('a[href^="http"]', box).forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
  $$('p', box).forEach(p => { const t = p.textContent.trim(); if ((!t && !p.querySelector('img')) || /^(no\.?\s*)?\d{1,3}$/i.test(t)) p.remove(); });
  return box.innerHTML;
}

/* ---------- chapter reader ---------- */
function applyPrefs() {
  const el = $('#chapter'), p = S.prefs;
  el.classList.remove('t-dark', 't-sepia', 't-light', 'f-serif', 'f-sans');
  el.classList.add('t-' + p.theme, 'f-' + p.font);
  el.style.setProperty('--fs', FS[p.size] + 'px');
  $('#chapter .reading')?.style.setProperty('--fs', FS[p.size] + 'px');
}
async function openChapter(id, idx, { push = true, at = null, find = null } = {}) {
  const meta = await loadMeta(id), b = BOOKS.find(x => x.id === id), chs = meta.chapters;
  idx = Math.max(0, Math.min(chs.length - 1, idx));
  const c = chs[idx], rd = readOf(id);
  CH = { id, b, meta, idx };
  if (push) history.pushState({ book: id, ch: idx }, '', `#book=${id}&ch=${idx + 1}`);
  else history.replaceState({ book: id, ch: idx }, '', `#book=${id}&ch=${idx + 1}`);
  $('#chBook').textContent = b.title; $('#chName').textContent = c.t;
  const sc = $('#chapter .scroll');
  sc.innerHTML = `<div class="chap-head"><div class="eyebrow">${c.part ? esc(c.part) + ' · ' : ''}Chapter ${idx + 1} of ${chs.length}</div><h1>${esc(c.t)}</h1><div class="meta">${minutes(c.w)} min read</div></div>
    <article class="reading"><p style="color:var(--rmuted)">Loading…</p></article>`;
  applyPrefs(); showScreen('#chapter');
  $('#chPrev').disabled = idx === 0; $('#chNext').disabled = idx === chs.length - 1;
  $('#chMid').innerHTML = `${idx + 1} / ${chs.length}<div class="pb"><i style="width:${Math.round((idx + 1) / chs.length * 100)}%"></i></div>`;
  try {
    const md = await loadMd(id, c.f);
    if (!CH || CH.idx !== idx || CH.id !== id) return;
    $('#chapter .reading').innerHTML = renderChapterHTML(md, id, c.t);
  } catch (e) { $('#chapter .reading').innerHTML = `<p>This chapter couldn't load. Check your connection, or open the original pages.</p>`; }
  const nx = chs[idx + 1];
  sc.insertAdjacentHTML('beforeend', nx ? `<button class="next-card" data-next><span><small>Next chapter</small><b>${esc(nx.t)}</b></span><span class="arr">→</span></button>`
    : `<div class="book-end">🎉 You've reached the end of <b>${esc(b.title)}</b>.</div>`);
  rd.ch = idx; rd.at = Date.now(); save();
  requestAnimationFrame(() => {
    if (find) highlightFind(find);
    else sc.scrollTop = at != null ? at * (sc.scrollHeight - sc.clientHeight) : (rd.pos[idx] && rd.pos[idx] < .97 ? rd.pos[idx] * (sc.scrollHeight - sc.clientHeight) : 0);
    onChapterScroll();
  });
}
let chSaveT;
function onChapterScroll() {
  if (!CH) return;
  const sc = $('#chapter .scroll'), max = sc.scrollHeight - sc.clientHeight, f = max > 0 ? sc.scrollTop / max : 1;
  $('#chProg').style.width = Math.round(f * 100) + '%';
  clearTimeout(chSaveT);
  chSaveT = setTimeout(() => {
    if (!CH) return;
    const rd = readOf(CH.id); rd.pos[CH.idx] = f; if (f > .9) rd.done[CH.idx] = 1; rd.at = Date.now(); save();
  }, 300);
}
function goChapter(delta) { if (CH) openChapter(CH.id, CH.idx + delta, { push: false }); }
function highlightFind(term) {
  const art = $('#chapter .reading'), re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const w = document.createTreeWalker(art, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const m = n.nodeValue.match(re); if (!m) continue;
    const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
    const mk = document.createElement('mark'); r.surroundContents(mk);
    mk.scrollIntoView({ block: 'center' }); return;
  }
}
function prefsSheet() {
  const p = S.prefs;
  const sh = sheet('Reading settings', `
    <div class="lbl">Text size</div><div class="seg2" data-k="size">${FS.map((s, i) => `<button type="button" data-v="${i}" class="${p.size === i ? 'on' : ''}" style="font-size:${11 + i * 2.5}px">Aa</button>`).join('')}</div>
    <div class="lbl">Font</div><div class="seg2" data-k="font"><button type="button" data-v="serif" class="${p.font === 'serif' ? 'on' : ''}" style="font-family:'Source Serif',serif">Serif</button><button type="button" data-v="sans" class="${p.font === 'sans' ? 'on' : ''}">Sans</button></div>
    <div class="lbl">Theme</div><div class="seg2" data-k="theme">${['dark', 'sepia', 'light'].map(t => `<button type="button" data-v="${t}" class="th-${t} ${p.theme === t ? 'on' : ''}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>`, { closeText: 'Done' });
  $$('.seg2 button', sh).forEach(btn => btn.onclick = () => {
    const k = btn.parentElement.dataset.k, v = btn.dataset.v; S.prefs[k] = k === 'size' ? +v : v; save();
    $$('button', btn.parentElement).forEach(x => x.classList.toggle('on', x === btn)); applyPrefs();
  });
}
function chapterMenu() {
  const { id, meta, idx } = CH, heads = $$('#chapter .reading h2, #chapter .reading h3');
  let lastPart = null;
  const sh = sheet('Contents', `
    ${heads.length > 1 ? `<div class="lbl" style="margin:2px 0 4px">In this chapter</div><div class="oline">${heads.map((h, i) => `<a href="#" data-h="${i}" class="${h.tagName.toLowerCase()}">${esc(h.textContent)}</a>`).join('')}</div><div class="lbl" style="margin:18px 0 4px">All chapters</div>` : ''}
    <div>${meta.chapters.map((c, i) => { const part = c.part && c.part !== lastPart ? `<div class="bh-part">${esc(c.part)}</div>` : ''; lastPart = c.part || lastPart;
      return `${part}<button type="button" class="chap ${readOf(id).done[i] ? 'done' : ''} ${i === idx ? 'cur' : ''}" data-goch="${i}"><span class="n">${readOf(id).done[i] ? '✓' : i + 1}</span><span class="tt"><b>${esc(c.t)}</b></span></button>`; }).join('')}</div>`);
  $$('[data-h]', sh).forEach(a => a.onclick = e => { e.preventDefault(); closeSheet(); heads[+a.dataset.h].scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $$('[data-goch]', sh).forEach(a => a.onclick = () => { closeSheet(); openChapter(id, +a.dataset.goch, { push: false }); });
  sh.querySelector('.chap.cur')?.scrollIntoView({ block: 'center' });
}
function bookSearchSheet() {
  const { id, meta } = CH || BH;
  const sh = sheet('Search this book', `<input class="search" id="bq" placeholder="e.g. idempotency, consistent hashing…" autocomplete="off"><div id="bres" class="muted small">Type at least 2 letters.</div>`);
  const q = $('#bq', sh), out = $('#bres', sh); let token = 0;
  setTimeout(() => q.focus(), 250);
  q.oninput = async () => {
    const term = q.value.trim(), my = ++token;
    if (term.length < 2) { out.textContent = 'Type at least 2 letters.'; return; }
    out.innerHTML = '<span class="muted">Searching…</span>';
    const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), hits = [];
    for (let i = 0; i < meta.chapters.length; i++) {
      let t; try { t = (await loadMd(id, meta.chapters[i].f)).replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/[#*`|>_]+/g, ' ').replace(/\s+/g, ' '); } catch (e) { continue; }
      if (my !== token) return;
      let m, c = 0; re.lastIndex = 0;
      while ((m = re.exec(t)) && c < 3) { hits.push({ i, s: t.slice(Math.max(0, m.index - 60), m.index), h: m[0], e: t.slice(m.index + m[0].length, m.index + m[0].length + 80) }); c++; }
    }
    out.innerHTML = hits.length ? `<div class="muted tiny" style="margin-bottom:6px">${hits.length} matches</div>` + hits.slice(0, 150).map(h => `<div class="hit" data-hit="${h.i}"><span class="p">Ch ${h.i + 1}</span> · ${esc(meta.chapters[h.i].t)}<div>…${esc(h.s)}<b>${esc(h.h)}</b>${esc(h.e)}…</div></div>`).join('') : '<span class="muted">No matches.</span>';
    $$('[data-hit]', out).forEach(el => el.onclick = () => { closeSheet(); openChapter(id, +el.dataset.hit, { push: !CH, find: term }); });
  };
}

/* ---------- wiring ---------- */
document.addEventListener('click', e => {
  const rs = e.target.closest('[data-resume]'); if (rs && !R) { e.stopPropagation(); const id = rs.dataset.resume; history.pushState({ book: id }, '', '#book=' + id); BH = null; openChapter(id, readOf(id).ch); return; }
  const ch = e.target.closest('#bookHome [data-ch]'); if (ch && BH) { openChapter(BH.id, +ch.dataset.ch); return; }
  if (e.target.closest('[data-next]')) { goChapter(1); return; }
  const fig = e.target.closest('#chapter figure img'); if (fig) { $('#imgView img').src = fig.src; $('#imgView').classList.add('on'); }
}, true);
$('#imgView').onclick = () => $('#imgView').classList.remove('on');
$('#bhBack').onclick = () => history.back();
$('#bhSearch').onclick = () => { CH = null; bookSearchSheet(); };
$('#chBack').onclick = () => history.back();
$('#chPrev').onclick = () => goChapter(-1); $('#chNext').onclick = () => goChapter(1);
$('#chAa').onclick = prefsSheet; $('#chToc').onclick = chapterMenu; $('#chSearch').onclick = bookSearchSheet;
$('#chapter .scroll').addEventListener('scroll', () => requestAnimationFrame(onChapterScroll), { passive: true });
// swipe left/right between chapters
(() => {
  let x0, y0, t0, el = $('#chapter .scroll');
  el.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
  el.addEventListener('touchend', e => {
    if (x0 == null || e.target.closest('pre,.table-wrap')) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
    if (Math.abs(dx) > 90 && Math.abs(dx) > Math.abs(dy) * 2 && Date.now() - t0 < 600) goChapter(dx < 0 ? 1 : -1);
  }, { passive: true });
})();
addEventListener('keydown', e => {
  if (!CH || !$('#chapter.on') || $('.sheet.on') || e.target.matches('input,textarea')) return;
  if (e.key === 'ArrowRight') goChapter(1); else if (e.key === 'ArrowLeft') goChapter(-1);
});
// back button / history: chapter → book home → library
addEventListener('popstate', () => {
  const st = history.state || {};
  if (R && !st.reader) return;                       // handled by the PDF reader
  if (st.book && st.ch != null) { openChapter(st.book, st.ch, { push: false }); return; }
  if (CH) { CH = null; }
  if (st.book) { openBookHome(st.book, false); return; }
  BH = null; showScreen(null); renderLibrary();
});

/* ---------- boot ---------- */
renderLibrary().then(() => {
  const m = location.hash.match(/read=([\w-]+)/), bk = location.hash.match(/book=([\w-]+)(?:&ch=(\d+))?/);
  if (bk && BOOKS.some(b => b.id === bk[1])) { history.replaceState({ book: bk[1] }, '', '#book=' + bk[1]); bk[2] ? openChapter(bk[1], +bk[2] - 1) : openBookHome(bk[1], false); }
  else if (m && BOOKS.some(b => b.id === m[1])) openBook(m[1]);
});
registerSW();
