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
  $('#shelf').innerHTML = BOOKS.map(b => {
    const p = S.progress[b.id];
    return `<div class="book" data-open="${b.id}"><div class="cover" id="cv-${b.id}"><div class="ld">Loading…</div><div class="spine"></div></div>
      <div class="meta"><div class="t">${esc(b.title)}</div><div class="muted small">${esc(b.sub)}</div>
      ${p ? `<div class="prog"><i style="width:${Math.round(p.page / p.total * 100)}%"></i></div><div class="muted tiny" style="margin-top:4px">Page ${p.page} of ${p.total}</div>` : '<div class="muted tiny" style="margin-top:8px">Not started</div>'}</div></div>`;
  }).join('');
  const last = Object.entries(S.progress).sort((a, b) => (b[1].at || 0) - (a[1].at || 0))[0];
  const lb = last && BOOKS.find(b => b.id === last[0]);
  $('#continueBox').innerHTML = lb ? `<div class="card hero continue" data-open="${lb.id}"><div class="mini"><div class="cover" id="cvm-${lb.id}"><div class="spine"></div></div></div>
    <div style="flex:1;min-width:0"><div class="muted tiny bold" style="text-transform:uppercase;letter-spacing:.08em">Continue reading</div><div class="bold" style="margin:2px 0">${esc(lb.title)}</div>
    <div class="muted small">${esc(last[1].chapter || '')} · page ${last[1].page} of ${last[1].total}</div><div class="prog"><i style="width:${Math.round(last[1].page / last[1].total * 100)}%"></i></div></div>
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
  const o = e.target.closest('[data-open]'); if (o && !R) { openBook(o.dataset.open); return; }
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

renderLibrary().then(() => { const m = location.hash.match(/read=(\w+)/); if (m && BOOKS.some(b => b.id === m[1])) openBook(m[1]); });
registerSW();
