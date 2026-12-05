// Market Pulse — Screener: preset screens (multibagger, long term, swing, intraday…) with editable queries,
// evaluated on the phone against the daily Nifty 500 dataset published by scripts/market/screener-data.mjs.
import { FIELDS, FIELD, PRESETS, compile, runScreen, QueryError } from './query.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
const DATA_URLS = ['https://raw.githubusercontent.com/Nitesh123-Nits/AppRepo/market-data/screener.json', 'https://cdn.jsdelivr.net/gh/Nitesh123-Nits/AppRepo@market-data/screener.json'];

const SC = { data: null, rows: null, loading: false, err: null, active: null, q: '', sort: null, dir: 'desc', result: null, error: null, showFields: false, limit: 40 };

function fmtVal(k, x) {
  if (x == null || !isFinite(x)) return '—';
  const f = FIELD[k], d = f?.d ?? 1;
  if (k === 'mcap') return x >= 1e5 ? '₹' + (x / 1e5).toFixed(2) + 'L Cr' : '₹' + Math.round(x).toLocaleString('en-IN') + ' Cr';
  if (k === 'vol' || k === 'avgVol') return x >= 1e7 ? (x / 1e7).toFixed(1) + 'Cr' : x >= 1e5 ? (x / 1e5).toFixed(1) + 'L' : Math.round(x).toLocaleString('en-IN');
  const v = Number(x).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
  return f?.unit === '₹' ? '₹' + v : f?.unit === '%' ? v + '%' : f?.unit === 'x' ? v + (k === 'volRatio' ? '×' : '') : v;
}
const tone = (k, x) => x == null ? '' : ['chg1d', 'r1w', 'r1m', 'r3m', 'r6m', 'r1y', 'promChg'].includes(k) ? (x > 0 ? 'up' : x < 0 ? 'down' : '') : '';

async function loadData(force = false) {
  if (SC.loading) return;
  if (!SC.data) { SC.data = store.get('mp.scr', null); toRows(); }
  if (SC.data && !force && Date.now() - Date.parse(SC.data.generatedAt) < 30 * 60e3) return;
  SC.loading = true; SC.err = null; paint();
  for (const u of DATA_URLS) {
    try { const r = await fetch(u + '?t=' + Math.floor(Date.now() / 600000)); if (!r.ok) throw new Error('HTTP ' + r.status); SC.data = await r.json(); store.set('mp.scr', SC.data); toRows(); SC.err = null; break; }
    catch (e) { SC.err = e.message; }
  }
  SC.loading = false;
  if (SC.active) run(false); else paint();
}
function toRows() { const d = SC.data; SC.rows = d ? d.rows.map(r => Object.fromEntries(d.cols.map((c, i) => [c, r[i]]))) : null; }

/* ---------------- views ---------------- */
export function viewScreener() {
  loadData();
  return `<div id="scrRoot">${body()}</div>`;
}
function paint() { const r = $('#scrRoot'); if (r) r.innerHTML = body(); }

function body() {
  return SC.active ? editorHTML() : homeHTML();
}

function homeHTML() {
  const d = SC.data, saved = store.get('mp.scr.saved', []);
  const card = p => `<button class="scr-card" data-preset="${p.id}" style="--c:${p.color}"><span class="scr-ic">${p.icon}</span><b>${esc(p.name)}</b><small>${esc(p.horizon)}</small></button>`;
  return `<div class="card scr-hero small">Pick a screen to filter the <b>Nifty 500</b> on live fundamentals and technicals. Every screen is a query you can edit — like Screener.in — and tapping a stock opens its full analysis.
      <div class="tiny muted" style="margin-top:6px">${d ? `Data: ${d.withFundamentals} with fundamentals · ${d.withTechnicals} with technicals · updated ${ago(Date.parse(d.generatedAt))}` : SC.loading ? 'Loading dataset…' : SC.err ? 'Dataset unavailable — check your connection.' : ''}</div></div>
    ${[['Long term', p => /long/i.test(p.horizon)], ['Medium term', p => /medium/i.test(p.horizon)], ['Swing & short term', p => /swing|short/i.test(p.horizon)], ['Intraday', p => /intraday/i.test(p.horizon)]]
      .map(([t, f]) => { const ps = PRESETS.filter(f); return ps.length ? `<div class="sec"><h2>${t}</h2></div><div class="scr-grid">${ps.map(card).join('')}</div>` : ''; }).join('')}
    <div class="sec"><h2>Your screens</h2></div>
    <div class="scr-grid">${saved.map(s => `<button class="scr-card mine" data-saved="${esc(s.id)}" style="--c:var(--acc)"><span class="scr-ic">⭐</span><b>${esc(s.name)}</b><small class="ell">${esc(s.q)}</small></button>`).join('')}
      <button class="scr-card new" data-preset="custom" style="--c:var(--muted)"><span class="scr-ic">＋</span><b>New custom screen</b><small>Write your own query</small></button></div>
    <p class="tiny dim" style="margin:14px 2px 0;line-height:1.5">Screens are filters, not recommendations. Technical screens use the last completed session (intraday = watchlist for the next open). Educational use only — not investment advice.</p>`;
}

function editorHTML() {
  const p = SC.active, sortable = [...new Set([...(SC.colsFor() || []), 'ltp', 'chg1d', 'mcap', 'roce', 'pe', 'r1m', 'r6m', 'rsi', 'volRatio'])];
  const res = SC.result, cols = SC.colsFor();
  return `<div class="scr-top"><button class="ib" id="scrBack" aria-label="All screens"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
      <div style="min-width:0;flex:1"><b class="ell" style="font-size:16px">${p.icon || '⭐'} ${esc(p.name)}</b><small class="muted">${esc(p.horizon || 'Custom screen')}</small></div></div>
    ${p.desc ? `<p class="small muted" style="margin:6px 2px 10px;line-height:1.5">${esc(p.desc)}</p>` : ''}
    <div class="card scr-q">
      <div class="scr-qh"><span class="tiny muted" style="font-weight:800;letter-spacing:.06em">QUERY</span><button class="tiny" id="scrFields" style="color:var(--acc);font-weight:700">${SC.showFields ? 'Hide fields' : 'Fields ▾'}</button></div>
      <textarea id="scrQ" rows="4" spellcheck="false" autocapitalize="none" autocomplete="off">${esc(SC.q)}</textarea>
      ${SC.error ? `<div class="scr-err small">⚠ ${esc(SC.error)}</div>` : ''}
      ${SC.showFields ? fieldsHTML() : ''}
      <div class="scr-actions">
        <select id="scrSort" aria-label="Sort by">${sortable.map(k => `<option value="${k}" ${k === SC.sort ? 'selected' : ''}>↕ ${esc(short(k))}</option>`).join('')}</select>
        <button class="scr-dir" id="scrDir" aria-label="Sort direction">${SC.dir === 'asc' ? '↑' : '↓'}</button>
        ${p.id && p.id !== 'custom' && !p.saved ? `<button class="btn-ghost" id="scrReset">Reset</button>` : ''}
        ${p.saved ? `<button class="btn-ghost" id="scrDel" aria-label="Delete screen">🗑</button>` : ''}
        <button class="btn-ghost" id="scrSave">${p.saved ? 'Update' : 'Save'}</button>
        <button class="btn-pri" id="scrRun">Run ▸</button></div>
    </div>
    ${resultsHTML(res, cols)}`;
}

function fieldsHTML() {
  const groups = [...new Set(FIELDS.map(f => f.group))];
  return `<div class="scr-fields">${groups.map(g => `<div class="tiny muted" style="margin:8px 0 5px;font-weight:800">${g.toUpperCase()}</div><div class="chips">${FIELDS.filter(f => f.group === g).map(f => `<button class="chip-btn sm" data-ins="${esc(f.label)}" title="${esc(f.desc)}">${esc(f.label)}</button>`).join('')}</div>`).join('')}
    <div class="chips" style="margin-top:8px">${['AND', 'OR', '>', '<', '>=', '<=', '(', ')', '*'].map(o => `<button class="chip-btn sm op" data-ins="${o}">${o}</button>`).join('')}</div>
    <div class="tiny dim" style="margin-top:8px;line-height:1.5">Examples: <code>ROCE &gt; 20 AND PEG &lt; 1</code> · <code>Current price &gt; DMA 200</code> · <code>Current price &gt; 1.02 * DMA 20</code> · <code>(RSI &lt; 30 OR Return 1M &lt; -10) AND ROE &gt; 15</code></div></div>`;
}

function resultsHTML(res, cols) {
  if (!SC.rows) return `<div class="card small muted" style="margin-top:12px">${SC.loading ? 'Loading Nifty 500 dataset…' : 'Dataset unavailable — connect to the internet and try again.'}</div>`;
  if (!res) return '';
  const list = res.slice(0, SC.limit);
  return `<div class="sec"><h2>${res.length} stock${res.length === 1 ? '' : 's'} match</h2><span class="tiny muted">of ${SC.rows.length} · Nifty 500</span></div>
    ${res.length ? `<div class="card scr-res">
      ${list.map((r, i) => `<button class="scr-item" data-open-stock="${esc(r.u || `/company/${r.s}/`)}" data-name="${esc(r.n)}">
        <div class="si-h"><span class="si-rank num">${i + 1}</span><span class="si-nm"><b>${esc(r.n)}</b><small>${esc(r.s)}${r.ind ? ' · ' + esc(r.ind) : ''}</small></span>
          <span class="si-px"><b class="num">${fmtVal('ltp', r.ltp ?? r.price)}</b><small class="num ${tone('chg1d', r.chg1d)}">${r.chg1d != null ? (r.chg1d >= 0 ? '+' : '') + r.chg1d.toFixed(2) + '%' : ''}</small></span></div>
        <div class="si-m">${cols.map(k => `<div><small>${esc(short(k))}</small><b class="num ${tone(k, r[k])}">${fmtVal(k, r[k])}</b></div>`).join('')}</div></button>`).join('')}
      ${res.length > SC.limit ? `<button class="scr-more" id="scrMore">Show ${Math.min(40, res.length - SC.limit)} more</button>` : ''}</div>`
      : `<div class="card small muted">No stock in the Nifty 500 passes every condition. Loosen a number or remove a condition and run again.</div>`}`;
}
const short = k => ({ ltp: 'Price', chg1d: '1D', r1w: '1W', r1m: '1M', r3m: '3M', r6m: '6M', r1y: '1Y', offHigh: 'From high', volRatio: 'Vol×', atrPct: 'ATR', mcap: 'M.cap', de: 'D/E', dy: 'Yield', sg3: 'Sales 3Y', sg5: 'Sales 5Y', pg3: 'Profit 3Y', pg5: 'Profit 5Y', prom: 'Promoter', promChg: 'Prom Δ', dma20: 'DMA20', dma50: 'DMA50', dma200: 'DMA200', avgVol: 'Avg vol' }[k] || FIELD[k]?.label || k);
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };

SC.colsFor = () => {
  const p = SC.active; if (!p) return [];
  if (p.cols && SC.q === p.q) return p.cols;
  try { const f = [...compile(SC.q).fields].filter(k => k !== 'ltp'); return (f.length ? f : ['mcap', 'pe', 'roce', 'r1m']).slice(0, 4); } catch (e) { return p.cols || ['mcap', 'pe', 'roce', 'r1m']; }
};

/* ---------------- actions ---------------- */
function open(p) {
  SC.active = p; SC.q = p.q || ''; SC.sort = p.sort || 'mcap'; SC.dir = p.dir || 'desc'; SC.result = null; SC.error = null; SC.limit = 40;
  if (SC.q) run(false); else { paint(); setTimeout(() => $('#scrQ')?.focus(), 50); }
  scrollTo({ top: 0 });
}
function run(fromInput = true) {
  if (fromInput) SC.q = $('#scrQ')?.value ?? SC.q;
  SC.error = null; SC.result = null; SC.limit = 40;
  try {
    const c = compile(SC.q);
    if (SC.rows) SC.result = runScreen(SC.rows, c, SC.sort, SC.dir);
  } catch (e) { SC.error = e instanceof QueryError ? e.message : 'Could not read the query'; }
  paint();
}

document.addEventListener('click', e => {
  if (!$('#scrRoot')) return;
  const pc = e.target.closest('[data-preset]');
  if (pc) { const id = pc.dataset.preset; open(id === 'custom' ? { id: 'custom', name: 'Custom screen', q: '', sort: 'mcap' } : PRESETS.find(p => p.id === id)); return; }
  const sv = e.target.closest('[data-saved]');
  if (sv) { const s = store.get('mp.scr.saved', []).find(x => x.id === sv.dataset.saved); if (s) open({ ...s, saved: true, horizon: 'Your screen' }); return; }
  const ins = e.target.closest('[data-ins]');
  if (ins) {
    const ta = $('#scrQ'), v = ins.dataset.ins, a = ta.selectionStart ?? ta.value.length, b = ta.selectionEnd ?? a;
    const pre = ta.value.slice(0, a), add = (pre && !/\s$/.test(pre) ? ' ' : '') + v + ' ';
    ta.value = pre + add + ta.value.slice(b); SC.q = ta.value; ta.focus(); ta.setSelectionRange(a + add.length, a + add.length); return;
  }
  const id = e.target.closest('button')?.id;
  if (id === 'scrBack') { SC.active = null; SC.result = null; paint(); }
  else if (id === 'scrRun') run();
  else if (id === 'scrFields') { SC.q = $('#scrQ').value; SC.showFields = !SC.showFields; paint(); }
  else if (id === 'scrDir') { SC.q = $('#scrQ').value; SC.dir = SC.dir === 'asc' ? 'desc' : 'asc'; run(false); }
  else if (id === 'scrReset') { SC.q = SC.active.q; SC.sort = SC.active.sort; SC.dir = SC.active.dir || 'desc'; run(false); }
  else if (id === 'scrDel') { if (!confirm('Delete this screen?')) return; store.set('mp.scr.saved', store.get('mp.scr.saved', []).filter(x => x.id !== SC.active.id)); SC.active = null; paint(); }
  else if (id === 'scrMore') { SC.limit += 40; paint(); }
  else if (id === 'scrSave') {
    SC.q = $('#scrQ').value;
    try { compile(SC.q); } catch (err) { SC.error = err.message; paint(); return; }
    const saved = store.get('mp.scr.saved', []);
    if (SC.active.saved) { const s = saved.find(x => x.id === SC.active.id); if (s) Object.assign(s, { q: SC.q, sort: SC.sort, dir: SC.dir }); }
    else {
      const name = (prompt('Name this screen', SC.active.id === 'custom' ? 'My screen' : SC.active.name + ' (my version)') || '').trim(); if (!name) return;
      const s = { id: 'u' + Date.now(), name, q: SC.q, sort: SC.sort, dir: SC.dir, icon: '⭐' }; saved.unshift(s); SC.active = { ...s, saved: true, horizon: 'Your screen' };
    }
    store.set('mp.scr.saved', saved.slice(0, 30)); run(false);
    window.dispatchEvent(new CustomEvent('mp-toast', { detail: 'Screen saved' }));
  }
});
document.addEventListener('change', e => { if (e.target.id === 'scrSort') { SC.q = $('#scrQ').value; SC.sort = e.target.value; const f = FIELD[SC.sort]; SC.dir = ['pe', 'pb', 'peg', 'rsi', 'de', 'offHigh'].includes(SC.sort) ? 'asc' : 'desc'; void f; run(false); } });
document.addEventListener('keydown', e => { if (e.target.id === 'scrQ' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); } });
