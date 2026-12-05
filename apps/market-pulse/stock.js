// Market Pulse — Stocks tab: search any Indian stock, see chart, fundamentals, technicals and a verdict.
// Data (fetched on the phone via Capacitor native HTTP, no API keys):
//   Screener.in search + company page (ratios, results, growth, shareholding, pros/cons)
//   Yahoo Finance chart API (prices); Screener chart API as fallback.
import { viewScreener } from './screener.js';
import { parseScreener, parseScreenerChart, fundamentals, technicals, stockVerdict, sma } from './stockmodel.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, d = 2) => x == null || !isFinite(x) ? '—' : Number(x).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtP = x => x == null || !isFinite(x) ? '—' : (x >= 0 ? '+' : '') + x.toFixed(2) + '%';
const cls = x => x == null ? 'dim' : Math.abs(x) < 0.05 ? 'flat' : x > 0 ? 'up' : 'down';
const crore = x => x == null ? '—' : x >= 1e5 ? '₹' + fmt(x / 1e5, 2) + ' L Cr' : '₹' + fmt(x, 0) + ' Cr';
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
const POPULAR = ['Reliance', 'TCS', 'HDFC Bank', 'Infosys', 'ICICI Bank', 'SBI', 'ITC', 'Larsen', 'Bharti Airtel', 'Tata Motors', 'Bajaj Finance', 'HAL'];
const RANGES = [['1D', '1d', '5m'], ['1W', '5d', '30m'], ['1M', null, 21], ['6M', null, 126], ['1Y', null, 252], ['5Y', '5y', '1wk']];

let S = null;
const MB_URL = 'https://raw.githubusercontent.com/Nitesh123-Nits/AppRepo/market-data/multibagger.json';
const MB = { data: store.get('mp.mb', null), open: false, loading: false };
async function loadMB() {
  if (MB.loading) return; MB.loading = true;
  try { const r = await fetch(MB_URL + '?t=' + Math.floor(Date.now() / 600000)); if (r.ok) { MB.data = await r.json(); store.set('mp.mb', MB.data); } } catch (e) { }
  MB.loading = false; const b = $('#mbBox'); if (b) b.innerHTML = mbHTML();
}
function mbHTML() {
  const d = MB.data;
  if (!d || !d.picks?.length) return `<div class="card small muted">${MB.loading || !d ? 'Loading today\'s screen…' : 'No stock passed the screen today.'}</div>`;
  const list = MB.open ? d.picks : d.picks.slice(0, 5);
  const pct = x => x == null ? '—' : Math.round(x) + '%';
  return `<div class="card mb-intro small" style="line-height:1.55;margin-bottom:10px">Screened <b>${d.screened}</b> small &amp; mid caps on live fundamentals; <b>${d.qualified}</b> pass every gate. Ranked by multibagger potential: fast growth at high returns on capital, low debt, committed promoters and a fair price. <span class="muted">Updated ${new Date(d.generatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}.</span></div>
  <div class="card" style="padding:6px 14px">${list.map((p, i) => `<button class="mb" data-open-stock="${esc(p.url)}" data-name="${esc(p.name)}">
    <div class="mb-h"><div class="mb-rank num">${i + 1}</div><div class="nm"><b>${esc(p.name)}</b><small>${esc(p.symbol)} · ₹${fmt(p.price, 0)} · ${crore(p.marketCap)}</small></div>
      <div class="mb-score"><b class="num pot-${p.potential}">${p.score}</b><small class="pot-${p.potential}">${p.potential.toUpperCase()}</small></div></div>
    <div class="mb-stats"><div><small>Sales 5y</small><b class="num">${pct(p.salesGrowth5y ?? p.salesGrowth3y)}</b></div><div><small>Profit 5y</small><b class="num">${pct(p.profitGrowth5y ?? p.profitGrowth3y)}</b></div><div><small>ROCE</small><b class="num">${pct(p.roce)}</b></div><div><small>PEG</small><b class="num">${p.peg ?? '—'}</b></div></div>
    <div class="mb-why">${p.why.slice(0, 3).map(w => `<span>${esc(w)}</span>`).join('')}${p.risks.slice(0, 1).map(w => `<span class="r">${esc(w.length > 48 ? w.slice(0, 46) + '…' : w)}</span>`).join('')}</div></button>`).join('')}</div>
  <p class="tiny dim" style="margin:8px 2px 0;line-height:1.5">${esc(d.method || '')} High past growth doesn't guarantee future returns; small caps can fall 50%+. Educational screen, not investment advice — research each company before buying.</p>`;
}            // current stock state
let searchTimer = null, searchToken = 0;

async function getJSON(u) { const r = await fetch(u, { headers: { Accept: 'application/json' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
async function getText(u) { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }

/* ---------------- search tab ---------------- */
let SEG = store.get('mp.stockseg', 'search');
export function viewStocks() {
  return `<div id="stocksRoot"><div class="seg" id="stSeg" style="margin-bottom:12px"><button data-seg="search" class="${SEG === 'search' ? 'on' : ''}">🔎 Search</button><button data-seg="screener" class="${SEG === 'screener' ? 'on' : ''}">🧮 Screener</button></div>
    <div id="stSegBody">${SEG === 'screener' ? viewScreener() : viewSearch()}</div></div>`;
}
function viewSearch() {
  const watch = store.get('mp.watch', []), recent = store.get('mp.recent', []);
  const chip = x => `<button class="chip-btn" data-open-stock="${esc(x.url)}" data-name="${esc(x.name)}">${esc(x.name)}</button>`;
  return `<div class="search-box"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input id="stockQ" type="search" placeholder="Search any stock — e.g. Tata Motors, IRCTC" autocomplete="off" enterkeyhint="search"></div>
    <div id="stockResults"></div>
    ${watch.length ? `<div class="sec"><h2>★ Watchlist</h2></div><div class="chips">${watch.map(chip).join('')}</div>` : ''}
    ${recent.length ? `<div class="sec"><h2>Recently viewed</h2></div><div class="chips">${recent.map(chip).join('')}</div>` : ''}
    <div class="sec"><h2>💎 Multibagger ideas</h2><button class="tiny muted" id="mbMore" style="font-weight:700">${MB.open ? 'Show less' : 'Show all'}</button></div>
    <div id="mbBox">${mbHTML()}</div>
    <div class="sec"><h2>Popular</h2></div><div class="chips">${POPULAR.map(p => `<button class="chip-btn" data-q="${esc(p)}">${esc(p)}</button>`).join('')}</div>
    <div class="card small muted" style="margin-top:16px;line-height:1.6">Search any NSE/BSE company for its chart, key ratios, quarterly results, growth, shareholding, technicals and a <b style="color:var(--text)">Buy / Accumulate / Neutral / Avoid</b> verdict that shows every reason. Data: Screener.in and Yahoo Finance (fetched live on your phone).</div>`;
}

export function wireStocks(root) {
  const q = $('#stockQ', root); if (!q) return;
  q.dataset.wired = '1';
  q.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => runSearch(q.value.trim()), 280); });
  loadMB();
  const more = $('#mbMore', root); if (more) more.onclick = () => { MB.open = !MB.open; more.textContent = MB.open ? 'Show less' : 'Show all'; $('#mbBox').innerHTML = mbHTML(); };
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { const first = $('#stockResults [data-open-stock]', root); if (first) first.click(); } });
}

async function runSearch(term) {
  const box = $('#stockResults'); if (!box) return;
  if (term.length < 2) { box.innerHTML = ''; return; }
  const my = ++searchToken;
  box.innerHTML = '<div class="small muted" style="padding:10px 4px">Searching…</div>';
  try {
    const hits = (await getJSON(`https://www.screener.in/api/company/search/?q=${encodeURIComponent(term)}&v=3&fts=1`)).filter(h => h.url && h.url.startsWith('/company/'));
    if (my !== searchToken) return;
    box.innerHTML = hits.length ? `<div class="card rows" style="padding:2px 14px;margin-top:10px">${hits.slice(0, 10).map(h => `<button class="row res" data-open-stock="${esc(h.url)}" data-name="${esc(h.name)}"><div class="nm"><b>${esc(h.name)}</b><small>${esc(h.url.split('/')[2])}</small></div><span></span><span class="muted">›</span></button>`).join('')}</div>`
      : '<div class="small muted" style="padding:10px 4px">No company found.</div>';
  } catch (e) {
    box.innerHTML = `<div class="small muted" style="padding:10px 4px">Search needs the Android app (the browser blocks these requests) and an internet connection.</div>`;
  }
}

/* ---------------- detail screen ---------------- */
export async function openStock(url, name) {
  const scr = $('#stockScreen');
  S = { url, name, range: store.get('mp.range', '1Y'), chart: {} };
  scr.hidden = false; document.body.classList.add('in-stock');
  history.pushState({ stock: url }, '', '#stock');
  $('#stName').textContent = name || 'Loading…'; $('#stSub').textContent = url.split('/')[2] || '';
  syncStar();
  $('#stBody').innerHTML = '<div class="skel" style="height:220px"></div><div class="skel"></div><div class="skel"></div>';
  const rec = store.get('mp.recent', []).filter(x => x.url !== url); rec.unshift({ url, name }); store.set('mp.recent', rec.slice(0, 10));
  try {
    const html = await getText('https://www.screener.in' + url);
    if (S?.url !== url) return;
    S.sc = parseScreener(html); S.f = fundamentals(S.sc); S.name = S.sc.name || name;
    S.sym = S.sc.nseSymbol ? S.sc.nseSymbol + '.NS' : S.sc.bseCode ? S.sc.bseCode + '.BO' : null;
    $('#stName').textContent = S.name; $('#stSub').textContent = [S.sc.nseSymbol && 'NSE: ' + S.sc.nseSymbol, S.sc.bseCode && 'BSE: ' + S.sc.bseCode].filter(Boolean).join(' · ');
    S.daily = await loadDaily();
    S.t = S.daily ? technicals(S.daily.c) : null;
    S.v = stockVerdict(S.f, S.t);
    renderStock();
    if (S.range === '1D' || S.range === '1W' || S.range === '5Y') loadRange(S.range);
  } catch (e) {
    $('#stBody').innerHTML = `<div class="empty"><b>Couldn't load this stock.</b><br><span class="small">${esc(e.message)} — check your connection and try again. (Stock data works in the Android app.)</span></div>`;
  }
}

async function loadDaily() {
  if (S.sym) {
    for (const h of ['query1', 'query2']) {
      try {
        const j = await getJSON(`https://${h}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(S.sym)}?range=2y&interval=1d`);
        const r = j.chart.result[0], q = r.indicators.quote[0];
        const idx = r.timestamp.map((_, i) => i).filter(i => q.close[i] != null);
        S.meta = r.meta;
        return { t: idx.map(i => r.timestamp[i] * 1000), c: idx.map(i => q.close[i]), v: idx.map(i => q.volume[i]), source: 'Yahoo' };
      } catch (e) { /* try next */ }
    }
  }
  if (S.sc.companyId) {
    try { return parseScreenerChart(await getJSON(`https://www.screener.in/api/company/${S.sc.companyId}/chart/?q=Price-DMA50-DMA200-Volume&days=365&consolidated=true`)); } catch (e) { }
  }
  return null;
}

async function loadRange(rk) {
  const R = RANGES.find(r => r[0] === rk); if (!R || !R[1] || !S.sym || S.chart[rk]) { drawChart(); return; }
  try {
    const j = await getJSON(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(S.sym)}?range=${R[1]}&interval=${R[2]}`);
    const r = j.chart.result[0], q = r.indicators.quote[0];
    const idx = r.timestamp.map((_, i) => i).filter(i => q.close[i] != null);
    S.chart[rk] = { t: idx.map(i => r.timestamp[i] * 1000), c: idx.map(i => q.close[i]), v: idx.map(i => q.volume[i]), prev: r.meta.chartPreviousClose };
  } catch (e) { S.chart[rk] = null; }
  drawChart();
}

function seriesFor(rk) {
  const R = RANGES.find(r => r[0] === rk);
  if (R[1]) return S.chart[rk] || null;
  if (!S.daily) return null;
  const n = R[2], d = S.daily, k = Math.max(0, d.c.length - n);
  const s50 = sma(d.c, 50), s200 = sma(d.c, 200);
  return { t: d.t.slice(k), c: d.c.slice(k), v: d.v.slice(k), s50: s50.slice(k), s200: s200.slice(k) };
}

function drawChart() {
  const host = $('#stChart'); if (!host || !S) return;
  document.querySelectorAll('#stRanges button').forEach(b => b.classList.toggle('on', b.dataset.r === S.range));
  const d = seriesFor(S.range);
  if (!d || d.c.length < 2) { host.innerHTML = `<div class="small muted" style="padding:60px 0;text-align:center">${S.chart[S.range] === undefined && RANGES.find(r => r[0] === S.range)[1] ? 'Loading chart…' : 'Chart unavailable'}</div>`; return; }
  const W = 360, H = 190, VH = 34, pad = 4;
  const all = [...d.c, ...(d.s50 || []).filter(Boolean), ...(d.s200 || []).filter(Boolean)];
  const mn = Math.min(...all), mx = Math.max(...all), rg = mx - mn || 1;
  const X = i => pad + i / (d.c.length - 1) * (W - pad * 2), Y = v => pad + (1 - (v - mn) / rg) * (H - pad * 2);
  const base = d.prev ?? d.c[0], up = d.c[d.c.length - 1] >= base, col = up ? 'var(--up)' : 'var(--down)';
  const line = arr => arr.map((v, i) => v == null ? null : `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).filter(Boolean).join(' ');
  const vmax = Math.max(...d.v.filter(Boolean), 1);
  const bars = d.v.map((v, i) => v ? `<rect x="${(X(i) - 0.6).toFixed(1)}" y="${(H + VH - v / vmax * VH).toFixed(1)}" width="1.2" height="${(v / vmax * VH).toFixed(1)}" fill="rgba(139,149,165,.35)" stroke="none"/>` : '').join('');
  const chg = (d.c[d.c.length - 1] / base - 1) * 100;
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H + VH}" preserveAspectRatio="none" style="width:100%;height:${H + VH}px" id="stSvg">
    <defs><linearGradient id="stg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${up ? '#22c55e' : '#ef4444'}" stop-opacity=".28"/><stop offset="1" stop-color="${up ? '#22c55e' : '#ef4444'}" stop-opacity="0"/></linearGradient></defs>
    ${bars}
    <polygon points="${X(0)},${H} ${line(d.c)} ${X(d.c.length - 1)},${H}" fill="url(#stg)" stroke="none"/>
    ${d.prev ? `<line x1="0" x2="${W}" y1="${Y(d.prev)}" y2="${Y(d.prev)}" stroke="var(--dim)" stroke-dasharray="3 3" stroke-width="1" vector-effect="non-scaling-stroke"/>` : ''}
    ${d.s200 ? `<polyline points="${line(d.s200)}" stroke="#a78bfa" stroke-width="1.3" vector-effect="non-scaling-stroke"/>` : ''}
    ${d.s50 ? `<polyline points="${line(d.s50)}" stroke="#f59e0b" stroke-width="1.3" vector-effect="non-scaling-stroke"/>` : ''}
    <polyline points="${line(d.c)}" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/>
    <line id="stX" x1="0" x2="0" y1="0" y2="${H}" stroke="var(--muted)" stroke-width="1" vector-effect="non-scaling-stroke" visibility="hidden"/></svg>
    <div class="chart-meta"><span class="num ${cls(chg)}" style="font-weight:800">${fmtP(chg)} <span class="muted" style="font-weight:600">${S.range}</span></span>
      ${d.s50 ? '<span><i style="background:#f59e0b"></i>50-day avg</span>' : ''}${d.s200 && d.s200.some(Boolean) ? '<span><i style="background:#a78bfa"></i>200-day avg</span>' : ''}<span id="stHover" class="muted"></span></div>`;
  const svg = $('#stSvg');
  const hover = ev => {
    const r = svg.getBoundingClientRect(), x = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) / r.width;
    const i = Math.max(0, Math.min(d.c.length - 1, Math.round(x * (d.c.length - 1))));
    const ln = $('#stX'); ln.setAttribute('x1', X(i)); ln.setAttribute('x2', X(i)); ln.setAttribute('visibility', 'visible');
    const dt = new Date(d.t[i]), intraday = ['1D', '1W'].includes(S.range);
    $('#stHover').textContent = `₹${fmt(d.c[i])} · ${dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(intraday ? {} : { year: '2-digit' }) })}${intraday ? ' ' + dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}`;
  };
  svg.addEventListener('touchmove', hover, { passive: true }); svg.addEventListener('touchstart', hover, { passive: true }); svg.addEventListener('mousemove', hover);
}

const compact = x => { const a = Math.abs(x); return a >= 1e5 ? (x / 1e5).toFixed(a >= 1e6 ? 0 : 1) + 'L' : a >= 1e4 ? (x / 1e3).toFixed(0) + 'k' : a >= 1e3 ? (x / 1e3).toFixed(1) + 'k' : fmt(x, 0); };
function bars(labels, vals, colr) {
  const v = vals.map(x => x ?? 0), mx = Math.max(...v.map(Math.abs), 1);
  return `<div class="bars">${v.map((x, i) => `<div class="bar-col"><div class="bar-v num">${compact(x)}</div><div class="bar-b" style="height:${Math.max(2, Math.abs(x) / mx * 70)}px;background:${x < 0 ? 'var(--down)' : colr}"></div><div class="bar-l">${esc(labels[i] || '')}</div></div>`).join('')}</div>`;
}

function renderStock() {
  const f = S.f, t = S.t, v = S.v, sc = S.sc;
  const price = S.meta?.regularMarketPrice ?? (S.daily ? S.daily.c.at(-1) : f.price);
  const prev = S.daily && S.daily.c.length > 1 ? S.daily.c.at(-2) : null;
  const dchg = prev ? (price / prev - 1) * 100 : null;
  const tone = v.verdict === 'Buy' || v.verdict === 'Accumulate' ? 'good' : v.verdict === 'Avoid' ? 'bad' : 'neutral';
  const sc3 = (k, l) => `<div class="mini-score"><small>${l}</small><b class="num ${v.scores[k] == null ? 'dim' : v.scores[k] >= 60 ? 'up' : v.scores[k] < 45 ? 'down' : 'flat'}">${v.scores[k] ?? '—'}</b></div>`;
  const ratio = (l, val, hint = '') => `<div class="ratio"><small>${l}</small><b class="num">${val}</b>${hint ? `<span>${hint}</span>` : ''}</div>`;
  const q = sc.quarters, qk = q ? Object.keys(q.rows) : [];
  const qSales = q && q.rows[qk.find(k => /^(sales|revenue)/i.test(k))], qProfit = q && q.rows[qk.find(k => /^net profit/i.test(k))];
  const qLabels = q ? q.cols.map(c => c.replace(/^(\w{3})\w* (\d{2})(\d{2})$/, "$1 '$3")) : [];
  const n8 = a => (a || []).slice(-8);
  const shKeys = sc.shareholding ? Object.keys(sc.shareholding.rows).filter(k => !/shareholders/i.test(k)) : [];
  const shCols = ['#22d3ee', '#a78bfa', '#f59e0b', '#22c55e', '#64748b', '#ef4444'];
  const shVals = shKeys.map(k => sc.shareholding.rows[k].at(-1) ?? 0);
  const g = sc.growth || {};
  const growthRows = Object.entries(g).map(([title, vals]) => `<tr><td>${esc(title.replace('Compounded ', ''))}</td>${['10 Years', '5 Years', '3 Years'].map(p => `<td class="num">${vals[p] != null ? vals[p] + '%' : '—'}</td>`).join('')}<td class="num">${vals['TTM'] ?? vals['1 Year'] ?? vals['Last Year'] ?? '—'}${(vals['TTM'] ?? vals['1 Year'] ?? vals['Last Year']) != null ? '%' : ''}</td></tr>`).join('');
  $('#stBody').innerHTML = `
    <div class="st-price"><div><div class="big num">₹${fmt(price)}</div><div class="num ${cls(dchg)}" style="font-weight:750">${prev ? (price - prev >= 0 ? '+' : '') + fmt(price - prev) : ''} (${fmtP(dchg)}) <span class="muted tiny">today</span></div></div>
      <div style="text-align:right"><span class="verdict ${tone}" style="font-size:14px;padding:7px 13px">${esc(v.verdict)}</span><div class="tiny muted" style="margin-top:6px">${esc(v.trend)}</div></div></div>

    <div class="seg" id="stRanges" style="margin-top:12px">${RANGES.map(r => `<button data-r="${r[0]}">${r[0]}</button>`).join('')}</div>
    <div class="card" style="padding:10px 8px 8px;margin-top:10px"><div id="stChart"></div></div>

    <div class="sec"><h2>Verdict</h2><span class="tiny muted">score ${v.score}/100</span></div>
    <div class="card hero-lite ${tone}"><div style="display:flex;align-items:center;gap:12px"><div class="vring num">${v.score}</div><div><b style="font-size:19px">${esc(v.verdict)}</b> <span class="muted small">· ${esc(v.trend)}</span><div class="small" style="color:var(--text2);margin-top:2px">${esc(v.note)}</div></div></div>
      <div class="mini-scores">${sc3('fundamentals', 'Business')}${sc3('valuation', 'Valuation')}${sc3('technicals', 'Chart')}</div>
      <div class="factors">${v.factors.map(x => `<div class="fac"><span class="${x.ok > 0 ? 'up' : x.ok < 0 ? 'down' : 'flat'}">${x.ok > 0 ? '✓' : x.ok < 0 ? '✗' : '•'}</span><span>${esc(x.label)}</span><span class="num muted">${esc(x.detail)}</span></div>`).join('')}</div>
      <div class="disc">Rule-based signal from public data, for education — not investment advice.</div></div>

    <div class="sec"><h2>Key ratios</h2></div>
    <div class="ratios">${ratio('Market cap', crore(f.marketCap))}${ratio('P/E', fmt(f.pe, 1), f.industryPE ? 'industry ' + fmt(f.industryPE, 1) : '')}${ratio('P/B', fmt(f.pb, 1))}
      ${ratio('ROCE', f.roce != null ? fmt(f.roce, 1) + '%' : '—')}${ratio('ROE', f.roe != null ? fmt(f.roe, 1) + '%' : '—')}${ratio('Debt / equity', fmt(f.debtToEquity, 2))}
      ${ratio('Dividend yield', f.divYield != null ? fmt(f.divYield, 2) + '%' : '—')}${ratio('Book value', f.bookValue != null ? '₹' + fmt(f.bookValue, 0) : '—')}${ratio('52-week high', f.high52 != null ? '₹' + fmt(f.high52, 0) : '—', f.low52 != null ? 'low ₹' + fmt(f.low52, 0) : '')}</div>

    ${t ? `<div class="sec"><h2>Technicals</h2><span class="tiny muted">daily · ${esc(S.daily.source)}</span></div>
    <div class="ratios">${ratio('RSI (14)', fmt(t.rsi, 0), t.rsi > 70 ? 'overbought' : t.rsi < 30 ? 'oversold' : 'neutral zone')}${ratio('50-day avg', '₹' + fmt(t.sma50, 0), t.sma50 ? (t.price > t.sma50 ? 'price above' : 'price below') : '')}${ratio('200-day avg', t.sma200 ? '₹' + fmt(t.sma200, 0) : '—', t.sma200 ? (t.price > t.sma200 ? 'price above' : 'price below') : 'needs more data')}
      ${ratio('1 month', `<span class="${cls(t.ret1m)}">${fmtP(t.ret1m)}</span>`)}${ratio('6 months', `<span class="${cls(t.ret6m)}">${fmtP(t.ret6m)}</span>`)}${ratio('1 year', `<span class="${cls(t.ret1y)}">${fmtP(t.ret1y)}</span>`)}</div>` : ''}

    ${qSales ? `<div class="sec"><h2>Quarterly sales</h2><span class="tiny muted">₹ crore</span></div><div class="card">${bars(n8(qLabels), n8(qSales), 'var(--acc)')}</div>` : ''}
    ${qProfit ? `<div class="sec"><h2>Quarterly net profit</h2><span class="tiny muted">₹ crore</span></div><div class="card">${bars(n8(qLabels), n8(qProfit), 'var(--up)')}</div>` : ''}

    ${growthRows ? `<div class="sec"><h2>Growth (CAGR)</h2></div><div class="card" style="padding:4px 10px;overflow-x:auto"><table class="gtable"><tr><th></th><th>10Y</th><th>5Y</th><th>3Y</th><th>TTM/1Y</th></tr>${growthRows}</table></div>` : ''}

    ${shKeys.length ? `<div class="sec"><h2>Shareholding</h2><span class="tiny muted">${esc(sc.shareholding.cols.at(-1) || '')}</span></div>
    <div class="card"><div class="stack">${shVals.map((x, i) => `<i style="width:${x}%;background:${shCols[i % 6]}"></i>`).join('')}</div>
      <div class="legend">${shKeys.map((k, i) => { const a = sc.shareholding.rows[k], ch = a.length > 4 ? a.at(-1) - a.at(-5) : null; return `<div><i style="background:${shCols[i % 6]}"></i>${esc(k)} <b class="num">${fmt(a.at(-1), 2)}%</b>${ch != null && Math.abs(ch) >= 0.05 ? ` <span class="tiny ${cls(ch)}">${ch > 0 ? '▲' : '▼'}${fmt(Math.abs(ch), 2)}</span>` : ''}</div>`; }).join('')}</div></div>` : ''}

    ${FIN.some(([k]) => sc[k]) ? `<div class="sec"><h2>Financial statements</h2><span class="tiny muted">₹ crore · scroll →</span></div>
    <div class="seg fin-seg" id="stFin">${FIN.filter(([k]) => sc[k]).map(([k, l], i) => `<button data-fin="${k}" class="${i ? '' : 'on'}">${l}</button>`).join('')}</div>
    <div class="card fin-wrap" id="stFinTable" style="margin-top:10px">${finTable(sc[FIN.find(([k]) => sc[k])[0]])}</div>` : ''}

    ${sc.pros.length || sc.cons.length ? `<div class="sec"><h2>Pros &amp; cons</h2><span class="tiny muted">Screener</span></div><div class="card">
      ${sc.pros.map(p => `<div class="pc"><span class="up">＋</span>${esc(p)}</div>`).join('')}${sc.cons.map(p => `<div class="pc"><span class="down">－</span>${esc(p)}</div>`).join('')}</div>` : ''}

    ${sc.about ? `<div class="sec"><h2>About</h2></div><div class="card small" style="color:var(--text3);line-height:1.6">${esc(sc.about)}</div>` : ''}
    <a class="ext" href="https://www.screener.in${esc(S.url)}" target="_blank" rel="noopener">Open full report on Screener.in ↗</a>
    <p class="tiny dim" style="margin:10px 2px 0">Fundamentals: Screener.in · Prices: ${esc(S.daily?.source || '—')} (may be delayed). Educational analysis, not investment advice.</p>`;
  drawChart();
  const fw = $('#stFinTable'); if (fw) fw.scrollLeft = fw.scrollWidth;
}

const FIN = [['quarters', 'Quarterly'], ['profitLoss', 'P&L'], ['balance', 'Balance'], ['cashflow', 'Cash flow'], ['ratios', 'Ratios']];
function finTable(tb) {
  if (!tb) return '';
  const cols = tb.cols.map(c => c.replace(/^(\w{3})\w* (\d{2})(\d{2})$/, "$1 '$3"));
  const cell = x => x == null ? '—' : Math.abs(x) >= 1000 ? fmt(x, 0) : fmt(x, Number.isInteger(x) ? 0 : 1);
  return `<table class="ftable"><tr><th></th>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${Object.entries(tb.rows).map(([k, v]) => `<tr><td>${esc(k)}</td>${v.map(x => `<td class="num${x < 0 ? ' down' : ''}">${cell(x)}</td>`).join('')}</tr>`).join('')}</table>`;
}

function syncStar() {
  const on = store.get('mp.watch', []).some(x => x.url === S?.url);
  const b = $('#stStar'); b.classList.toggle('on', on); b.setAttribute('aria-label', on ? 'Remove from watchlist' : 'Add to watchlist');
}

export function closeStock(fromPop = false) {
  const scr = $('#stockScreen'); if (scr.hidden) return false;
  scr.hidden = true; document.body.classList.remove('in-stock'); S = null;
  const q = $('#stockQ');
  if (q && SEG === 'search') { const v = q.value, body = $('#stSegBody'); body.innerHTML = viewSearch(); wireStocks(body); if (v) { $('#stockQ').value = v; runSearch(v); } }
  if (!fromPop && history.state?.stock) history.back();
  return true;
}

/* ---------------- wiring (once) ---------------- */
document.addEventListener('click', e => {
  const sg = e.target.closest('#stSeg [data-seg]');
  if (sg) { SEG = sg.dataset.seg; store.set('mp.stockseg', SEG); document.querySelectorAll('#stSeg button').forEach(b => b.classList.toggle('on', b === sg)); $('#stSegBody').innerHTML = SEG === 'screener' ? viewScreener() : viewSearch(); if (SEG === 'search') wireStocks($('#stSegBody')); return; }
  const o = e.target.closest('[data-open-stock]'); if (o) { openStock(o.dataset.openStock, o.dataset.name); return; }
  const qb = e.target.closest('[data-q]'); if (qb) { const q = $('#stockQ'); q.value = qb.dataset.q; runSearch(qb.dataset.q); q.focus(); return; }
  const fb = e.target.closest('#stFin [data-fin]');
  if (fb && S?.sc) { document.querySelectorAll('#stFin button').forEach(b => b.classList.toggle('on', b === fb)); const w = $('#stFinTable'); w.innerHTML = finTable(S.sc[fb.dataset.fin]); w.scrollLeft = w.scrollWidth; return; }
  const r = e.target.closest('#stRanges [data-r]'); if (r && S) { S.range = r.dataset.r; store.set('mp.range', S.range); drawChart(); loadRange(S.range); return; }
});
$('#stBack').onclick = () => closeStock();
$('#stStar').onclick = () => {
  if (!S) return;
  let w = store.get('mp.watch', []);
  w = w.some(x => x.url === S.url) ? w.filter(x => x.url !== S.url) : [{ url: S.url, name: S.name }, ...w].slice(0, 30);
  store.set('mp.watch', w); syncStar();
};
addEventListener('popstate', () => { if (!history.state?.stock) closeStock(true); });
