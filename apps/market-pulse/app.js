// Market Pulse — app. Data: market-data branch (refreshed by GitHub Actions) + live Yahoo quotes on Android.
import { computeOutlook, DISCLAIMER } from './model.js';
import { viewStocks, wireStocks } from './stock.js';

const DATA_URLS = [
  'https://raw.githubusercontent.com/Nitesh123-Nits/AppRepo/market-data/latest.json',
  'https://cdn.jsdelivr.net/gh/Nitesh123-Nits/AppRepo@market-data/latest.json',
];
const HIST_URL = 'https://raw.githubusercontent.com/Nitesh123-Nits/AppRepo/market-data/history.json';
const LIVE_SYMBOLS = ['^NSEI', '^BSESN', '^NSEBANK', '^CNXIT', '^INDIAVIX', 'ES=F', 'NQ=F', 'YM=F', '^N225', '^HSI', '^KS11', '^TWII', 'BZ=F', 'INR=X', 'DX-Y.NYB'];

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, d = 2) => x == null || !isFinite(x) ? '—' : Number(x).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtP = x => x == null || !isFinite(x) ? '—' : (x >= 0 ? '+' : '') + x.toFixed(2) + '%';
const cls = x => x == null ? 'dim' : Math.abs(x) < 0.05 ? 'flat' : x > 0 ? 'up' : 'down';
const ago = t => { const s = (Date.now() - t) / 1000; return s < 90 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; };
const isNative = () => !!window.Capacitor?.isNativePlatform?.();

let D = null, H = null, tab = 'today', ipoFilter = 'all', live = false, liveTimer = null;

/* ---------------- data ---------------- */
async function loadData(manual = false) {
  $('#btnRefresh').classList.add('spin');
  let ok = false;
  for (const u of DATA_URLS) {
    try {
      const r = await fetch(u + '?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      D = await r.json(); ok = true;
      localStorage.setItem('mp.latest', JSON.stringify(D));
      break;
    } catch (e) { /* try next mirror */ }
  }
  if (!ok) { try { D = JSON.parse(localStorage.getItem('mp.latest')); } catch (e) { } if (manual) toast(D ? 'Offline — showing last saved data' : 'Could not load data'); }
  fetch(HIST_URL + '?t=' + Math.floor(Date.now() / 60000)).then(r => r.ok ? r.json() : null).then(h => { if (h) { H = h; localStorage.setItem('mp.hist', JSON.stringify(h)); if (tab === 'today') render(); } }).catch(() => { try { H = JSON.parse(localStorage.getItem('mp.hist')); } catch (e) { } });
  $('#btnRefresh').classList.remove('spin');
  if (D) { await liveRefresh(); render(); if (manual && ok) toast('Updated'); }
  else $('#view').innerHTML = `<div class="empty"><b>No data yet</b><br><span class="small">The first data run hasn't finished, or you're offline. Pull refresh in a minute.</span></div>`;
  scheduleLive();
}

// Android build: Capacitor's native HTTP lets us read Yahoo directly → live quotes between data-job runs.
async function liveRefresh() {
  if (!isNative() || !D) return;
  const ses = D.session?.phase; let n = 0;
  await Promise.all(LIVE_SYMBOLS.map(async sym => {
    try {
      const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=5m`);
      const j = await r.json(), m = j.chart.result[0].meta, c = (j.chart.result[0].indicators.quote[0].close || []).filter(x => x != null);
      const q = D.quotes[sym] ||= { sym, name: sym };
      const prev = m.chartPreviousClose ?? q.prevClose;
      Object.assign(q, { price: m.regularMarketPrice, prevClose: prev, chg: m.regularMarketPrice - prev, chgPct: prev ? (m.regularMarketPrice / prev - 1) * 100 : q.chgPct, high: m.regularMarketDayHigh, low: m.regularMarketDayLow, time: m.regularMarketTime, spark: c.filter((_, i) => i % 3 === 0) });
      n++;
    } catch (e) { }
  }));
  if (n) { live = true; D.outlook = computeOutlook(D); D.liveAt = Date.now(); }
  void ses;
}
function scheduleLive() {
  clearInterval(liveTimer);
  if (!isNative()) return;
  liveTimer = setInterval(async () => { if (document.visibilityState !== 'visible') return; await liveRefresh(); render(true); }, 60000);
}

/* ---------------- tiny charts ---------------- */
function spark(vals, cl) {
  const v = (vals || []).filter(x => x != null);
  if (v.length < 2) return '<svg class="spark" viewBox="0 0 100 30"></svg>';
  const mn = Math.min(...v), mx = Math.max(...v), rg = mx - mn || 1;
  const pts = v.map((x, i) => `${(i / (v.length - 1) * 100).toFixed(1)},${(28 - (x - mn) / rg * 26).toFixed(1)}`).join(' ');
  const col = cl === 'up' ? 'var(--up)' : cl === 'down' ? 'var(--down)' : 'var(--flat)';
  return `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none"><polyline points="${pts}" stroke="${col}" vector-effect="non-scaling-stroke"/></svg>`;
}
function gauge(score) {
  const a = Math.PI * (1 - (score + 100) / 200), r = 52, cx = 66, cy = 66;
  const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a);
  const col = score >= 12 ? 'var(--up)' : score <= -12 ? 'var(--down)' : 'var(--flat)';
  return `<svg viewBox="0 0 132 74"><defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stop-color="#ef4444"/><stop offset=".5" stop-color="#eab308"/><stop offset="1" stop-color="#22c55e"/></linearGradient></defs>
    <path d="M14 66 A52 52 0 0 1 118 66" stroke="url(#gg)" stroke-width="10" opacity=".9"/>
    <line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${col}" stroke-width="4"/><circle cx="${cx}" cy="${cy}" r="6" fill="${col}" stroke="none"/></svg>`;
}

/* ---------------- FII / DII ---------------- */
function flowsCard(f) {
  if (!f) return '';
  const sgn = x => (x >= 0 ? '+' : '−') + '₹' + fmt(Math.abs(x), 0);
  const side = (label, buy, sell, net) => {
    const tot = (buy || 0) + (sell || 0), bp = tot ? buy / tot * 100 : 50;
    return `<div class="flow"><div class="flow-h"><b>${label}</b><span class="num ${cls(net)}">${net == null ? '—' : sgn(net) + ' cr'}</span></div>
      ${buy != null && sell != null ? `<div class="flow-bar"><i class="b" style="width:${bp.toFixed(1)}%"></i><i class="s" style="width:${(100 - bp).toFixed(1)}%"></i></div>
      <div class="flow-k"><span><i class="b"></i>Bought <b class="num">₹${fmt(buy, 0)} cr</b></span><span><i class="s"></i>Sold <b class="num">₹${fmt(sell, 0)} cr</b></span></div>` : ''}
      <div class="tiny muted" style="margin-top:4px">${net == null ? '' : net >= 0 ? 'Net buyers' : 'Net sellers'}</div></div>`;
  };
  const hist = (f.history || []).slice(0, 7).reverse(), mx = Math.max(1, ...hist.flatMap(h => [Math.abs(h.fii), Math.abs(h.dii)]));
  const hb = x => `<i class="${x >= 0 ? 'up' : 'down'}" style="height:${Math.max(2, Math.abs(x) / mx * 26)}px;${x >= 0 ? 'margin-bottom:28px' : 'margin-top:28px'}"></i>`;
  return `<div class="sec"><h2>FII &amp; DII activity</h2><span class="tiny muted">${esc(f.date || '')} · cash market</span></div>
  <div class="card">${side('FII / FPI', f.fiiBuy, f.fiiSell, f.fii)}<div style="height:14px"></div>${side('DII', f.diiBuy, f.diiSell, f.dii)}
    ${f.fii != null && f.dii != null ? `<div class="flow-sum small">Combined institutional flow <b class="num ${cls(f.fii + f.dii)}">${sgn(f.fii + f.dii)} cr</b></div>` : ''}
    ${hist.length > 1 ? `<div class="flow-hist">${hist.map(h => `<div class="fh"><div class="fh-bars">${hb(h.fii)}${hb(h.dii)}</div><small>${esc(String(h.date).slice(0, 6).replace('-', ' '))}</small></div>`).join('')}</div>
    <div class="flow-leg tiny muted"><span><i style="background:var(--acc)"></i>FII</span><span><i style="background:#a78bfa"></i>DII</span> net, last ${hist.length} sessions</div>` : ''}
    <div class="tiny dim" style="margin-top:8px">Provisional exchange data${f.source ? ' via ' + esc(f.source) : ''}. Published after ~6 PM IST each trading day.</div></div>`;
}

/* ---------------- views ---------------- */
function tile(sym, label) {
  const q = D.quotes[sym]; if (!q) return '';
  const c = cls(q.chgPct);
  return `<div class="tile"><div class="n"><span>${esc(label || q.name)}</span><span class="dot ${q.marketOpen ? 'on' : ''}"></span></div>
    <div class="p num">${fmt(q.price, q.price > 1000 ? 1 : 2)}</div><div class="c num ${c}">${q.chg >= 0 ? '+' : ''}${fmt(q.chg, q.price > 1000 ? 1 : 2)} (${fmtP(q.chgPct)})</div>${spark(q.spark?.length > 3 ? q.spark : q.closes, c)}</div>`;
}

function viewToday() {
  const o = D.outlook, tone = o.score >= 12 ? 'bull' : o.score <= -12 ? 'bear' : 'side', g = D.gift, lv = o.levels, n = D.quotes['^NSEI'];
  const fi = x => x == null ? '—' : Math.round(x).toLocaleString('en-IN');
  let ladder = '';
  if (lv && n) {
    const lo = lv.s2, hi = lv.r2, pos = v => Math.max(2, Math.min(98, (v - lo) / (hi - lo) * 100));
    ladder = `<div class="ladder">${[['S2', lv.s2], ['S1', lv.s1], ['P', lv.p], ['R1', lv.r1], ['R2', lv.r2]].map(([k, v], i) => `<div class="tick ${i % 2 ? 'bottom' : ''}" style="left:${pos(v)}%">${i % 2 ? '' : `<b class="num">${fi(v)}</b>${k}`}${i % 2 ? `${k}<b class="num">${fi(v)}</b>` : ''}</div>`).join('')}
      <div class="track"></div><div class="now" style="left:${pos(n.price)}%" title="Nifty now"></div></div>`;
  }
  const drivers = o.drivers.map(x => {
    if (!x.available) return `<div class="drv na"><div class="l"><b>${esc(x.label)}</b><small>not available right now</small></div><div class="bar"></div><div class="imp dim">—</div></div>`;
    const w = Math.min(50, Math.abs(x.score) * 50), col = x.score >= 0 ? 'var(--up)' : 'var(--down)';
    return `<div class="drv"><div class="l"><b>${esc(x.label)} <span class="num ${cls(x.score)}" style="font-weight:700">${esc(x.value)}</span></b><small>${esc(x.note || '')} · weight ${x.weight}</small></div>
      <div class="bar"><i style="background:${col};${x.score >= 0 ? `left:50%;width:${w}%` : `right:50%;width:${w}%`}"></i></div><div class="imp num ${cls(x.impact)}">${x.impact > 0 ? '+' : ''}${x.impact}</div></div>`;
  }).join('');
  const days = H?.days ? Object.entries(H.days).slice(-20) : [];
  const track = days.map(([k, v]) => {
    if (!v.pred || !v.actual?.final || v.pred.late) return `<i title="${k}: not graded"></i>`;
    if (Math.abs(v.pred.score) < 12) return `<i class="neu" title="${k}: sideways call, closed ${fmtP(v.actual.closePct)}"></i>`;
    const hit = Math.sign(v.pred.score) === Math.sign(v.actual.closePct);
    return `<i class="${hit ? 'hit' : 'miss'}" title="${k}: ${esc(v.pred.bias)} → Nifty ${fmtP(v.actual.closePct)}"></i>`;
  }).join('');
  const acc = H?.accuracy || D.accuracy;
  return `
  <section class="hero ${tone}">
    <div class="eyebrow"><span>Today's call · Nifty 50</span><span>${esc(D.session?.label || '')}</span></div>
    <div class="hero-row">
      <div class="gauge">${gauge(o.score)}<div class="val num ${cls(o.score)}">${o.score > 0 ? '+' : ''}${o.score}</div></div>
      <div style="min-width:0">
        <div class="bias ${cls(o.score)}">${esc(o.bias)}</div>
        <div class="small muted" style="margin-top:4px">Confidence ${o.confidence}% · data ${o.coverage}%</div>
        <div class="meter"><i style="width:${o.confidence}%"></i></div>
        <div class="call">🎯 ${esc(o.stance.call)}</div>
      </div>
    </div>
    <div class="open-box">
      <div class="stat"><small>Expected open</small><b class="num ${cls(o.open?.pct)}">${o.open ? (o.open.pts >= 0 ? '+' : '') + o.open.pts + ' pts' : '—'}</b><span>${esc(o.gapWord || '')}</span></div>
      <div class="stat"><small>Open near</small><b class="num">${o.open ? fi(o.open.level) : '—'}</b><span>${esc(o.open?.basis || '')}</span></div>
      <div class="stat"><small>Risk (VIX)</small><b class="${o.risk === 'High' ? 'down' : o.risk === 'Low' ? 'up' : 'flat'}">${esc(o.risk)}</b><span class="num">VIX ${fmt(D.quotes['^INDIAVIX']?.price)}</span></div>
    </div>
    <ul class="points">${o.stance.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
    <div class="disc">${esc(DISCLAIMER)}</div>
  </section>

  ${lv ? `<div class="sec"><h2>Key levels · Nifty</h2><span class="tiny muted">pivot points from last session</span></div><div class="card">${ladder}
    <div class="tiny muted" style="text-align:center;margin-top:6px;padding-top:8px;border-top:1px solid var(--line)">● Nifty now <b class="num" style="color:var(--text)">${fmt(n.price, 1)}</b></div></div>` : ''}

  <div class="sec"><h2>GIFT Nifty</h2><span class="tiny muted">${g ? esc(g.source) + (g.asOf ? ' · ' + esc(g.asOf) : '') : ''}</span></div>
  <div class="card gift">${g ? `<div><div class="big num">${fmt(g.price, 1)}</div><div class="num ${cls(g.chgPct)}" style="font-weight:750">${g.chg != null ? (g.chg >= 0 ? '+' : '') + fmt(g.chg, 1) : ''} (${fmtP(g.chgPct)})${g.stale ? ' · <span class="flat">stale</span>' : ''}</div></div>
    <div class="small muted" style="flex:1">Trades ~21 h a day at NSE IX — the earliest read on how Nifty opens.</div>`
    : `<div class="small muted">No free GIFT Nifty source answered on the last run. The expected open is estimated from global cues instead.</div>`}</div>

  <div class="sec"><h2>India</h2>${live ? '<span class="tiny live">LIVE</span>' : `<span class="tiny muted">updated ${ago(Date.parse(D.generatedAt))}</span>`}</div>
  <div class="grid2">${D.symbols.india.map(([s, nm]) => tile(s, nm)).join('')}</div>

  ${flowsCard(D.fiiDii)}

  <div class="sec"><h2>Why this call</h2><span class="tiny muted">contribution to score</span></div>
  <div class="card" style="padding:4px 14px">${drivers}</div>

  <div class="sec"><h2>Track record</h2><span class="tiny muted">pre-open call vs Nifty close</span></div>
  <div class="card">${acc?.graded ? `<b class="num" style="font-size:20px">${acc.rate}%</b> <span class="muted small">direction right on ${acc.hits} of ${acc.graded} trading days (sideways calls not counted)</span>`
    : '<span class="small muted">Builds up automatically: each weekday the pre-open call is saved and graded against the close.</span>'}
    <div class="track">${track}</div></div>`;
}

function viewWorld() {
  const groups = [['us', 'United States (last close)'], ['futures', 'US futures (live)'], ['asia', 'Asia-Pacific'], ['europe', 'Europe'], ['macro', 'Commodities · currency · yields · crypto']];
  const fg = D.fearGreed;
  return `${fg ? `<div class="sec"><h2>Global mood</h2><span class="tiny muted">CNN Fear &amp; Greed (US)</span></div>
    <div class="card gift"><div class="big num ${fg.score >= 55 ? 'up' : fg.score <= 45 ? 'down' : 'flat'}">${fg.score}</div><div><b style="text-transform:capitalize">${esc(fg.rating)}</b><div class="small muted">previous close ${fg.prev}</div></div></div>` : ''}
  ${groups.map(([k, t]) => `<div class="sec"><h2>${t}</h2></div><div class="card rows" style="padding:2px 14px">${(D.symbols[k] || []).map(([s, nm]) => {
    const q = D.quotes[s]; if (!q) return `<div class="row"><div class="nm"><b>${esc(nm)}</b><small>unavailable</small></div><div></div><div></div></div>`;
    const c = cls(q.chgPct);
    return `<div class="row"><div class="nm"><b>${esc(nm)}</b><small><span class="dot ${q.marketOpen ? 'on' : ''}"></span> ${q.marketOpen ? 'open' : 'closed'}${q.time ? ' · ' + new Date(q.time * 1000).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}</small></div>
      ${spark(q.closes, c)}<div class="px num"><b>${fmt(q.price, q.price > 1000 ? 1 : q.price < 10 ? 3 : 2)}</b><span class="pill ${c}">${fmtP(q.chgPct)}</span></div></div>`;
  }).join('')}</div>`).join('')}
  <p class="tiny dim" style="margin-top:16px">Quotes: Yahoo Finance (may be delayed up to 15 min). 1-month sparklines.</p>`;
}

// "2026-12-02 → 2026-12-04" → status + friendly dates; open issues first
function ipoStatus(i) {
  const ds = String(i.dates || '').match(/\d{4}-\d{2}-\d{2}/g) || [];
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const nice = d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const [o, c] = ds, lst = (String(i.listing || '').match(/\d{4}-\d{2}-\d{2}/) || [])[0];
  if (!o) return { rank: 3, label: i.dates || '', state: '' };
  const range = c ? `${nice(o)} → ${nice(c)}` : nice(o);
  if (today < o) return { rank: 1, label: range, state: `Opens ${nice(o)}`, cls: 'flat' };
  if (!c || today <= c) return { rank: 0, label: range, state: 'Open now', cls: 'up' };
  return { rank: 2, label: range, state: lst ? (today < lst ? `Lists ${nice(lst)}` : `Listed ${nice(lst)}`) : 'Closed', cls: 'dim' };
}

function viewIpo() {
  const all = (D.ipos || []).map(i => ({ ...i, st: ipoStatus(i) })).sort((a, b) => a.st.rank - b.st.rank);
  const list = all.filter(i => ipoFilter === 'all' || (ipoFilter === 'sme' ? /sme/i.test(i.type) : !/sme/i.test(i.type)));
  return `<div class="seg" id="ipoSeg">${[['all', 'All'], ['main', 'Mainboard'], ['sme', 'SME']].map(([k, l]) => `<button data-f="${k}" class="${ipoFilter === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div class="sec"><h2>${list.length} IPOs</h2><span class="tiny muted">${esc(all[0]?.source || '')}${all.some(i => i.gmpSource) ? ' · GMP ' + esc(all.find(i => i.gmpSource).gmpSource) : ''}</span></div>
  ${all.length && !all.some(i => i.gmp != null) ? '<div class="card small muted" style="margin-bottom:10px">No grey-market premium is being quoted for these issues yet. GMP usually appears a few days before an IPO opens, and verdicts update automatically when it does.</div>' : ''}
  ${list.length ? list.map(i => `<div class="card ipo"><div class="h"><b>${esc(i.name)}</b><span class="verdict ${i.tone}">${esc(i.verdict)}</span></div>
    <div style="margin-top:6px"><span class="tag">${esc(/sme/i.test(i.type) ? 'SME' : 'MAINBOARD')}</span>${i.st.state ? `<span class="tag" style="background:transparent;border:1px solid var(--line2);color:var(--${i.st.cls === "up" ? "up2" : i.st.cls === "flat" ? "flat" : "muted"})">${esc(i.st.state)}</span>` : ''}<span class="tiny muted">${esc(i.st.label)}</span></div>
    <div class="kv"><div><small>Price</small><b class="num">${i.price ? '₹' + fmt(i.price, 0) : '—'}</b></div><div><small>GMP</small><b class="num ${cls(i.gmp)}">${i.gmp != null ? '₹' + fmt(i.gmp, 0) : '—'}</b></div>
      <div><small>Est. gain</small><b class="num ${cls(i.gmpPct)}">${i.gmpPct != null ? fmtP(i.gmpPct) : '—'}</b></div></div>
    ${i.subscription != null || i.size || i.lot ? `<div class="tiny muted" style="margin-top:10px;display:flex;flex-wrap:wrap;gap:4px 14px">${i.subscription != null ? `<span>Subscribed <b style="color:var(--text)">${fmt(i.subscription, 2)}x</b></span>` : ''}${i.size ? `<span>Size <b style="color:var(--text)">${esc(i.size)}</b></span>` : ''}${i.lot ? `<span>Lot <b style="color:var(--text)">${esc(i.lot)}</b></span>` : ''}</div>` : ''}
    <p>${esc(i.reason)}${i.gmpUpdated ? ` <span class="muted">GMP updated ${esc(i.gmpUpdated)}.</span>` : ''}</p></div>`).join('')
    : `<div class="empty">No IPO data on the last run.<br><span class="small">The free GMP sources may be blocking automated requests; it retries every 20 minutes.</span></div>`}
  <div class="card small muted" style="margin-top:14px;line-height:1.6"><b style="color:var(--text)">How verdicts work</b><br>Mainboard: GMP ≥ 25% Strong Apply · 10–25% Apply · 3–10% Neutral · &lt; 3% Avoid. SME (riskier, big lots): ≥ 40% Apply (high risk) · 15–40% Neutral · &lt; 15% Avoid. Weak subscription (&lt; 1x) downgrades a call. GMP is unofficial and changes daily — check the company's financials before applying.</div>`;
}

function viewNews() {
  const n = D.news || [];
  return `<div class="sec"><h2>Market headlines</h2><span class="tiny muted">${n.length} stories</span></div>
  <div class="card news" style="padding:2px 14px">${n.length ? n.map(x => `<a href="${esc(x.link)}" target="_blank" rel="noopener"><b>${esc(x.title)}</b><small>${esc(x.source)}${x.time ? ' · ' + ago(x.time) : ''}</small></a>`).join('') : '<div class="empty">No headlines on the last run.</div>'}</div>`;
}

function render(keepScroll = false) {
  if (tab === 'stocks' && !$('#stocksRoot')) { $('#view').innerHTML = viewStocks(); wireStocks($('#view')); }
  if (!D) return;
  const y = scrollY;
  if (tab !== 'stocks') $('#view').innerHTML = { today: viewToday, world: viewWorld, ipo: viewIpo, news: viewNews }[tab]();
  $('#status').innerHTML = live ? `<span class="live">LIVE</span> · data ${ago(Date.parse(D.generatedAt))}` : `Updated ${ago(Date.parse(D.generatedAt))} · ${esc(D.session?.label || '')}`;
  if (keepScroll) scrollTo(0, y);
}

/* ---------------- UI wiring ---------------- */
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2200); }
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  tab = b.dataset.tab; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b));
  render(); scrollTo(0, 0);
});
$('#view').addEventListener('click', e => {
  const f = e.target.closest('#ipoSeg [data-f]'); if (f) { ipoFilter = f.dataset.f; render(true); }
});
$('#btnRefresh').onclick = () => loadData(true);
addEventListener('mp-toast', e => toast(e.detail));
function setTheme(t, save) {
  document.documentElement.dataset.theme = t;
  $('meta[name=theme-color]').content = t === 'light' ? '#f3f5f9' : '#07090d';
  if (save) localStorage.setItem('mp.theme', t);
}
$('#btnTheme').onclick = () => { const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; setTheme(t, true); toast(t === 'light' ? 'Light mode' : 'Dark mode'); };
matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => { if (!localStorage.getItem('mp.theme')) setTheme(e.matches ? 'light' : 'dark'); });
$('#btnInfo').onclick = () => {
  if (!D) return;
  $('#sheetBody').innerHTML = `<h3 style="margin:0 0 4px">Data sources</h3><div class="small muted" style="margin-bottom:8px">Last run ${new Date(D.generatedAt).toLocaleString('en-IN')} · refreshed by GitHub Actions every 20 min on weekdays (6:30 AM–4:30 PM IST), every ~3 h otherwise.${isNative() ? ' On Android, prices also refresh live every minute while the app is open.' : ''}</div>
    ${D.sources.map(s => `<div class="src"><span>${s.ok ? '✅' : '⚠️'}</span><div><b>${esc(s.name)}</b><div class="tiny muted">${esc(s.detail || '')}</div></div></div>`).join('')}
    <p class="tiny dim" style="margin-top:12px;line-height:1.6">${esc(DISCLAIMER)}</p>`;
  $('#sheet').hidden = false;
};
$('#sheet').onclick = e => { if (e.target.id === 'sheet') $('#sheet').hidden = true; };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && D && Date.now() - Date.parse(D.generatedAt) > 10 * 60e3) loadData(); });

// boot: show cached data instantly, then refresh
try { D = JSON.parse(localStorage.getItem('mp.latest')); H = JSON.parse(localStorage.getItem('mp.hist')); } catch (e) { }
if (D) render(); else $('#view').innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div>';
loadData();
