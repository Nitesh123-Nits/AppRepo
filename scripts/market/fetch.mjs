#!/usr/bin/env node
// Market Pulse data job: gathers free public market data, runs the shared model, writes JSON for the app.
//   node scripts/market/fetch.mjs <out-dir>        → <out-dir>/latest.json, <out-dir>/history.json
// Runs on a schedule in .github/workflows/market-data.yml and publishes to the `market-data` branch.
// Every source is optional: failures are recorded in `sources` and the app labels missing data.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { computeOutlook, ipoVerdict } from '../../apps/market-pulse/model.js';

const OUT = process.argv[2] || 'market-out';
mkdirSync(OUT, { recursive: true });
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const sources = [];
const note = (name, ok, detail = '') => { sources.push({ name, ok, detail }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dbg = (label, x) => { if (process.env.MARKET_DEBUG) console.log(`  [debug] ${label}: ${String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 700)}`); };

async function get(url, { headers = {}, timeout = 20000, type = 'text' } = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-IN,en;q=0.9', Accept: type === 'json' ? 'application/json,text/plain,*/*' : '*/*', ...headers }, signal: ctl.signal, redirect: 'follow' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return type === 'json' ? await r.json() : await r.text();
  } finally { clearTimeout(t); }
}
const toNum = s => { if (s == null) return null; const n = parseFloat(String(s).replace(/[₹,\s%]/g, '').replace(/[−–]/g, '-')); return isFinite(n) ? n : null; };
const istNow = () => new Date(Date.now() + 5.5 * 3600e3);                  // wall-clock IST as a UTC Date
const istDate = (d = istNow()) => d.toISOString().slice(0, 10);

/* ------------------------------------------------------------------ symbols */
export const SYMBOLS = {
  india: [['^NSEI', 'Nifty 50'], ['^BSESN', 'Sensex'], ['^NSEBANK', 'Bank Nifty'], ['^CNXIT', 'Nifty IT'], ['NIFTY_FIN_SERVICE.NS', 'Fin Nifty'], ['^NSMIDCP', 'Nifty Next 50'], ['^INDIAVIX', 'India VIX']],
  us: [['^GSPC', 'S&P 500'], ['^IXIC', 'Nasdaq'], ['^DJI', 'Dow Jones'], ['^VIX', 'CBOE VIX']],
  futures: [['ES=F', 'S&P 500 Fut'], ['NQ=F', 'Nasdaq Fut'], ['YM=F', 'Dow Fut']],
  europe: [['^FTSE', 'FTSE 100'], ['^GDAXI', 'DAX'], ['^FCHI', 'CAC 40'], ['^STOXX50E', 'Euro Stoxx 50']],
  asia: [['^N225', 'Nikkei 225'], ['^HSI', 'Hang Seng'], ['000001.SS', 'Shanghai'], ['^KS11', 'KOSPI'], ['^TWII', 'Taiwan'], ['^STI', 'Singapore STI'], ['^AXJO', 'ASX 200']],
  macro: [['BZ=F', 'Brent Crude'], ['CL=F', 'WTI Crude'], ['GC=F', 'Gold'], ['SI=F', 'Silver'], ['INR=X', 'USD/INR'], ['DX-Y.NYB', 'Dollar Index'], ['^TNX', 'US 10Y Yield'], ['BTC-USD', 'Bitcoin']],
};

/* ------------------------------------------------------------------ Yahoo quotes */
async function yahoo(sym) {
  const e = encodeURIComponent(sym);
  const hosts = ['query1', 'query2'];
  for (const h of hosts) {
    try {
      const [d1, dm] = await Promise.all([
        get(`https://${h}.finance.yahoo.com/v8/finance/chart/${e}?range=1d&interval=5m&includePrePost=false`, { type: 'json' }),
        get(`https://${h}.finance.yahoo.com/v8/finance/chart/${e}?range=1mo&interval=1d`, { type: 'json' }),
      ]);
      const m = d1.chart.result[0].meta, r1 = d1.chart.result[0], rm = dm.chart.result[0];
      const price = m.regularMarketPrice, prev = m.chartPreviousClose ?? m.previousClose;
      const now = Date.now() / 1000, reg = m.currentTradingPeriod?.regular;
      const marketOpen = !!(reg && now >= reg.start && now <= reg.end);
      const ts = rm.timestamp || [], q = rm.indicators.quote[0];
      const bars = ts.map((t, i) => ({ t, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i] })).filter(b => b.c != null);
      // last *completed* daily bar: today's bar is still forming while the market is open
      const lastTradeDay = new Date((m.regularMarketTime || now) * 1000).toISOString().slice(0, 10);
      const done = marketOpen ? bars.filter(b => new Date(b.t * 1000).toISOString().slice(0, 10) !== lastTradeDay) : bars;
      const pb = done[done.length - 1] || {};
      const intra = (r1.indicators.quote[0].close || []).filter(x => x != null);
      return {
        sym, price, prevClose: prev, chg: price - prev, chgPct: prev ? (price / prev - 1) * 100 : null,
        high: m.regularMarketDayHigh, low: m.regularMarketDayLow, open: bars.length ? bars[bars.length - 1].o : null,
        prevHigh: pb.h, prevLow: pb.l, prevDayClose: pb.c,
        closes: bars.map(b => +b.c.toFixed(2)), spark: intra.filter((_, i) => i % 3 === 0).map(x => +x.toFixed(2)),
        currency: m.currency, time: m.regularMarketTime, marketOpen, exchange: m.exchangeName,
      };
    } catch (err) { if (h === hosts[hosts.length - 1]) throw err; await sleep(400); }
  }
}

async function allQuotes() {
  const list = Object.values(SYMBOLS).flat();
  const out = {}; let ok = 0;
  for (let i = 0; i < list.length; i += 4) {
    await Promise.all(list.slice(i, i + 4).map(async ([sym, name]) => {
      try { out[sym] = { ...(await yahoo(sym)), name }; ok++; } catch (e) { console.log(`  quote ${sym}: ${e.message}`); }
    }));
    await sleep(250);
  }
  note('Yahoo Finance quotes', ok > 0, `${ok}/${list.length} symbols`);
  return out;
}

/* ------------------------------------------------------------------ GIFT Nifty (tries several free sources) */
async function giftNifty() {
  const tries = [
    ['Moneycontrol global indices', async () => {
      const j = await get('https://priceapi.moneycontrol.com/technicalCompanyData/globalMarket/getGlobalIndicesListingData?view=overview&deviceType=W', { type: 'json', headers: { Referer: 'https://www.moneycontrol.com/' } });
      const rowsAll = [];
      (function walk(x) { if (Array.isArray(x)) { if (x.length > 5 && typeof x[1] === 'string') rowsAll.push(x); else x.forEach(walk); } else if (x && typeof x === 'object') Object.values(x).forEach(walk); })(j);
      const r = rowsAll.find(x => /gift\s*nifty/i.test(x[1])); dbg('moneycontrol GIFT row', r || JSON.stringify(j).slice(0, 300));
      if (!r) throw new Error('GIFT not listed');
      const ts = toNum(r[21]);
      return { price: toNum(r[2]), chg: toNum(r[3]), chgPct: toNum(r[4]), high: toNum(r[5]), low: toNum(r[6]), prevClose: toNum(r[8]),
        asOf: ts ? new Date(ts + 5.5 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') + ' IST' : null, status: r[23] || null };
    }],
    ['Angel One', async () => {
      const h = await get('https://www.angelone.in/indices/gift-nifty');
      const t = h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); dbg('angelone', t.slice(Math.max(0, t.search(/Gift Nifty\s+[\d,]{5}/i) - 50), t.search(/Gift Nifty\s+[\d,]{5}/i) + 300) || t.slice(0, 400));
      const m = t.match(/Gift Nifty\s+([\d,]{5,}(?:\.\d+)?)\s*([+\-−]?)\s*([\d,]+(?:\.\d+)?)\s*\(\s*([\d.]+)\s*%\s*\)/i);
      if (!m) throw new Error('price not found');
      const chg = toNum((m[2] === '' ? '' : m[2]) + m[3]), price = toNum(m[1]);
      const at = t.match(/Price as of\s+([\d]{1,2} \w{3,9} \d{4} [\d:]{4,5})/i);
      return { price, chg, chgPct: (chg < 0 ? -1 : 1) * toNum(m[4]), asOf: at ? at[1] + ' IST' : null };
    }],
    ['NiftyTrader', async () => {
      const h = await get('https://www.niftytrader.in/gift-nifty-live');
      const t = h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      const m = t.match(/GIFT Nifty[^\d]{0,60}?([\d,]{5,}\.\d+)\s*([+\-−][\d.]+)\s*\(?\s*([+\-−]?[\d.]+)%/i);
      if (!m) throw new Error('price not found');
      return { price: toNum(m[1]), chg: toNum(m[2]), chgPct: toNum(m[3]) ?? null, asOf: null };
    }],
  ];
  for (const [name, fn] of tries) {
    try {
      const g = await fn();
      if (g.price < 10000 || g.price > 60000) throw new Error('implausible price ' + g.price);
      let stale = false;
      if (g.asOf) { const t = Date.parse(/^\d{4}-/.test(g.asOf) ? g.asOf.replace(' IST', ':00+05:30').replace(' ', 'T') : g.asOf.replace(' IST', ' GMT+0530')); if (isFinite(t) && Date.now() - t > 20 * 3600e3) stale = true; }
      note('GIFT Nifty', true, name + (stale ? ' (stale)' : ''));
      return { ...g, stale, source: name };
    } catch (e) { console.log(`  GIFT via ${name}: ${e.message}`); }
  }
  note('GIFT Nifty', false, 'no free source answered — opening estimate uses global cues');
  return null;
}

/* ------------------------------------------------------------------ FII / DII (NSE) */
/* FII/DII cash-market activity: gross buy, gross sell and net for both, plus the last few sessions.
   NSE blocks cloud IPs, so we read the same exchange-published numbers from broker pages that render
   them server-side, try several and keep whichever has the most recent date. */
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
function parseFlowDate(str) {
  let m = String(str).match(/(\d{1,2})[-\s/]([A-Za-z]{3})[A-Za-z]*[-\s/,]+(\d{4})/);
  if (m && MON[m[2].toLowerCase()] != null) return Date.UTC(+m[3], MON[m[2].toLowerCase()], +m[1]);
  m = String(str).match(/([A-Za-z]{3})[A-Za-z]*\s+(\d{1,2}),?\s+(\d{4})/);
  if (m && MON[m[1].toLowerCase()] != null) return Date.UTC(+m[3], MON[m[1].toLowerCase()], +m[2]);
  m = String(str).match(/(\d{4})-(\d{2})-(\d{2})/); if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return null;
}
const fmtFlowDate = t => new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(/ /g, '-');
const NUMRE = '(-?\\(?[\\d,]+(?:\\.\\d+)?\\)?)';
const flowNum = x => { const neg = /^\(|^-/.test(x); const n = toNum(String(x).replace(/[()]/g, '')); return n == null ? null : neg && n > 0 ? -n : n; };
/** Text rows: date then 6 numbers (FII buy, sell, net, DII buy, sell, net). Rejects rows whose nets don't add up. */
function parseFlowRows(text) {
  const rows = [], re = new RegExp(`(\\d{1,2}[-\\s/][A-Za-z]{3,9}[-\\s/,]+\\d{4}|[A-Za-z]{3,9}\\s+\\d{1,2},?\\s+\\d{4})\\s*(?:\\|\\s*)?` + Array(6).fill(NUMRE).join('\\s*(?:\\|\\s*)?'), 'g');
  for (const m of text.matchAll(re)) {
    const t = parseFlowDate(m[1]); if (!t) continue;
    const [fb, fs, fn, db, ds, dn] = m.slice(2, 8).map(flowNum);
    if ([fb, fs, fn, db, ds, dn].some(x => x == null)) continue;
    if (Math.abs(fb - fs - fn) > Math.max(5, Math.abs(fn) * 0.02) || Math.abs(db - ds - dn) > Math.max(5, Math.abs(dn) * 0.02)) continue;
    if (!rows.some(r => r.t === t)) rows.push({ t, fiiBuy: fb, fiiSell: fs, fii: fn, diiBuy: db, diiSell: ds, dii: dn });
  }
  return rows.sort((a, b) => b.t - a.t);
}
/** JSON (e.g. Next.js __NEXT_DATA__): walk for objects that carry a date plus FII/DII buy & sell fields. */
function parseFlowJson(obj) {
  const rows = [], pick = (o, re) => { const k = Object.keys(o).find(k => re.test(k)); return k != null ? flowNum(o[k]) : null; };
  const walk = o => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(walk);
    const keys = Object.keys(o).join(' ');
    if (/date/i.test(keys) && /fii|fpi/i.test(keys) && /dii/i.test(keys)) {
      const t = parseFlowDate(o[Object.keys(o).find(k => /date/i.test(k))]);
      const r = { t, fiiBuy: pick(o, /^(fii|fpi).*(buy|purchase)/i), fiiSell: pick(o, /^(fii|fpi).*(sell|sale)/i), fii: pick(o, /^(fii|fpi).*net/i),
        diiBuy: pick(o, /^dii.*(buy|purchase)/i), diiSell: pick(o, /^dii.*(sell|sale)/i), dii: pick(o, /^dii.*net/i) };
      if (r.fii == null && r.fiiBuy != null && r.fiiSell != null) r.fii = +(r.fiiBuy - r.fiiSell).toFixed(2);
      if (r.dii == null && r.diiBuy != null && r.diiSell != null) r.dii = +(r.diiBuy - r.diiSell).toFixed(2);
      if (t && r.fii != null && r.dii != null) rows.push(r);
    }
    Object.values(o).forEach(walk);
  };
  walk(obj);
  return rows.filter((r, i, a) => a.findIndex(x => x.t === r.t) === i).sort((a, b) => b.t - a.t);
}
const htmlText = h => h.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<\/t[dh]>/gi, ' | ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/₹/g, '').replace(/\s+/g, ' ');
const FLOW_PAGES = [
  ['Kotak Neo', 'https://www.kotakneo.com/share-market-today/fii-dii-data/'],
  ['Groww', 'https://groww.in/fii-dii-data'],
  ['Upstox', 'https://upstox.com/fii-dii-data/'],
  ['Angel One', 'https://www.angelone.in/fii-dii-data'],
  ['Research360', 'https://www.research360.in/fii-dii-data'],
  ['Moneycontrol', 'https://www.moneycontrol.com/stocks/marketstats/fii_dii_activity/index.php'],
];
async function fiiDii() {
  const results = await Promise.all(FLOW_PAGES.map(async ([name, url]) => {
    try {
      const h = await get(url, { timeout: 15000, headers: { Accept: 'text/html' } });
      let rows = parseFlowRows(htmlText(h));
      const nd = h.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
      if (!rows.length && nd) { try { rows = parseFlowJson(JSON.parse(nd[1])); } catch (e) { } }
      if (!rows.length) for (const blob of h.match(/<script[^>]*>\s*(?:self\.__next_f\.push|window\.__\w+__\s*=)[\s\S]*?<\/script>/gi) || []) {
        const t = htmlText(blob.replace(/\\"/g, '"').replace(/<\/?script[^>]*>/g, ''));
        rows = parseFlowRows(t); if (rows.length) break;
      }
      if (!rows.length) { const t = htmlText(h), k = t.search(/gross\s*purchase|net\s*purchase|FII/i); dbg(`flows ${name} (${h.length}b, next=${!!nd})`, k >= 0 ? t.slice(k, k + 600) : t.slice(0, 300)); }
      console.log(`  FII/DII ${name}: ${rows.length ? rows.length + ' rows, latest ' + fmtFlowDate(rows[0].t) : 'no rows'}`);
      return rows.length ? { name, rows } : null;
    } catch (e) { console.log(`  FII/DII ${name}: ${e.message}`); return null; }
  }));
  const ok = results.filter(Boolean).sort((a, b) => b.rows[0].t - a.rows[0].t || b.rows.length - a.rows.length);
  if (!ok.length) { note('FII/DII flows', false, 'no source returned rows'); return null; }
  const best = ok[0], r = best.rows[0];
  const agree = ok.filter(x => x.rows[0].t === r.t && Math.abs(x.rows[0].fii - r.fii) < 1).length;
  const out = {
    date: fmtFlowDate(r.t), source: best.name, confirmedBy: agree,
    fii: r.fii, fiiBuy: r.fiiBuy, fiiSell: r.fiiSell, dii: r.dii, diiBuy: r.diiBuy, diiSell: r.diiSell,
    history: best.rows.slice(0, 10).map(x => ({ date: fmtFlowDate(x.t), fii: x.fii, dii: x.dii, fiiBuy: x.fiiBuy, fiiSell: x.fiiSell, diiBuy: x.diiBuy, diiSell: x.diiSell })),
  };
  note('FII/DII flows', true, `${best.name} · ${out.date} · FII ${out.fii} / DII ${out.dii}${agree > 1 ? ` · matches ${agree} sources` : ''}`);
  return out;
}

/* ------------------------------------------------------------------ IPOs + GMP */
function parseIpoTables(html, source) {
  const out = [];
  for (const tbl of html.match(/<table[\s\S]*?<\/table>/gi) || []) {
    const rows = (tbl.match(/<tr[\s\S]*?<\/tr>/gi) || []).map(r => (r.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/gi) || []).map(c => c.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ').trim()));
    if (rows.length < 2) continue;
    const head = rows[0].map(h => h.toLowerCase());
    const col = re => head.findIndex(h => re.test(h));
    const iName = col(/ipo|name|company/), iGmp = col(/gmp|premium/), iPrice = col(/price|band/);
    if (iName < 0 || iGmp < 0) continue;
    const iGain = col(/gain|listing %|est/), iType = col(/type|segment|board/), iDate = col(/date|open|close/), iSub = col(/sub/);
    for (const r of rows.slice(1)) {
      const name = (r[iName] || '').replace(/\b(IPO|GMP)\b/gi, '').replace(/\s+/g, ' ').trim();
      if (!name || name.length < 3) continue;
      const price = toNum((r[iPrice] || '').split(/[-–to]+/).pop());
      const gmp = toNum(r[iGmp]);
      let gmpPct = toNum((r[iGain] || '').match(/[-\d.]+\s*%/)?.[0]);
      if (gmpPct == null && gmp != null && price) gmpPct = gmp / price * 100;
      out.push({ name, price, gmp, gmpPct, type: /sme/i.test(r.join(' ')) ? 'SME' : (r[iType] || 'Mainboard'), dates: iDate >= 0 ? r[iDate] : '', subscription: iSub >= 0 ? toNum(r[iSub]) : null, source });
    }
    if (out.length) break;
  }
  return out;
}

async function ipos() {
  const y = istNow(), mon = y.getUTCMonth() + 1, yr = y.getUTCFullYear(), fy = mon >= 4 ? `${yr}-${String(yr + 1).slice(2)}` : `${yr - 1}-${String(yr).slice(2)}`;
  const tries = [
    // InvestorGain live GMP report (static HTML table): Name | GMP | Rating | Sub | Price | IPO Size | Lot | Open | Close | BoA Dt | Listing | Updated-On
    ['InvestorGain', async () => {
      const h = await get('https://www.investorgain.com/report/ipo-gmp-live/331/', { headers: { Referer: 'https://www.investorgain.com/' } });
      const tbl = (h.match(/<table[\s\S]*?<\/table>/gi) || []).find(t => /GMP/i.test(t) && /Price/i.test(t));
      if (!tbl) throw new Error('table not found');
      const cellText = c => c.replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
      const rows = (tbl.match(/<tr[\s\S]*?<\/tr>/gi) || []).map(r => (r.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/gi) || []).map(cellText));
      const head = rows[0].map(x => x.toLowerCase());
      const ix = re => head.findIndex(x => re.test(x));
      const c = { name: ix(/^name|ipo/), gmp: ix(/^gmp/), sub: ix(/^sub/), price: ix(/^price/), size: ix(/size/), lot: ix(/^lot/), open: ix(/^open/), close: ix(/^close/), listing: ix(/^listing/), updated: ix(/updated/), rating: ix(/rating/) };
      dbg('investorgain head', head);
      const now = istNow(), yr = now.getUTCFullYear(), mo = now.getUTCMonth();
      const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
      const iso = s => { const m = String(s || '').match(/(\d{1,2})[-\s]([A-Za-z]{3})/); if (!m) return ''; const mm = MON[m[2].toLowerCase()]; if (mm == null) return '';
        let y = yr; if (mm - mo > 6) y--; else if (mo - mm > 6) y++; return `${y}-${String(mm + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; };
      const out = [];
      for (const r of rows.slice(1)) {
        if (!r[c.name] || r.length < 5) continue;
        const raw = r[c.name];
        const sme = /\bSME/i.test(raw);
        const name = raw.replace(/\b(NSE|BSE)\s*SME\b/gi, ' ').replace(/\b(IPO|SME)[A-Z]?\b/g, ' ').replace(/\s+/g, ' ').trim().replace(/\s+[UOC]$/, '');
        const g = (r[c.gmp] || '').replace(/₹/g, '').trim(), gmp = /^\s*-?\d/.test(g) ? toNum(g.split('(')[0]) : null;
        const pct = toNum((g.match(/\((-?[\d.]+)%\)/) || [])[1]);
        const price = toNum(r[c.price]), sub = c.sub >= 0 ? toNum((r[c.sub] || '').replace(/x$/i, '')) : null;
        const o = iso(r[c.open]), cl = iso(r[c.close]);
        out.push({ name, type: sme ? 'SME' : 'Mainboard', price, gmp, gmpPct: gmp == null ? null : (pct ?? (price ? gmp / price * 100 : null)),
          subscription: sub, size: c.size >= 0 ? r[c.size] : '', lot: c.lot >= 0 ? r[c.lot] : '', rating: c.rating >= 0 ? r[c.rating] : '',
          dates: [o, cl].filter(Boolean).join(' → '), listing: iso(r[c.listing]), gmpUpdated: c.updated >= 0 ? r[c.updated] : '', source: 'InvestorGain' });
      }
      return out;
    }],
    ['IPO Watch', async () => { const h = await get('https://ipowatch.in/IPO-grey-market-premium-latest-IPO-gmp/'); dbg('ipowatch tables', (h.match(/<table/gi) || []).length); return parseIpoTables(h, 'IPO Watch'); }],
    ['Chittorgarh', async () => { const h = await get('https://www.chittorgarh.com/report/ipo-grey-market-premium-latest-mainboard-sme-ipo-gmp/56/'); dbg('chittorgarh tables', (h.match(/<table/gi) || []).length + ' | ' + (h.match(/<tr[\s\S]*?<\/tr>/i) || [''])[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')); dbg('chittorgarh api hints', [...new Set(h.match(/https?:\/\/[\w.\/-]*(?:api|webnode)[\w.\/?=&-]*/gi) || [])].slice(0, 10)); return parseIpoTables(h, 'Chittorgarh'); }],
    ['Groww (no GMP)', async () => {
      const j = await get('https://groww.in/v1/api/stocks_primary_market_data/v2/ipo/all', { type: 'json', headers: { Referer: 'https://groww.in/ipo' } });
      dbg('groww keys', Object.keys(j)); dbg('groww body', j);
      const m = j.ipoCompanyListingOrderMap || j.ipoList || {}; dbg('groww groups', Object.fromEntries(Object.entries(m).map(([k, v]) => [k, (v || []).length])));
      const arr = [...(m.ACTIVE || m.OPEN || []), ...(m.PRE_APPLY || []), ...(m.CLOSED || m.LISTING_SOON || []).slice(0, 6), ...(m.UPCOMING || []).slice(0, 14)];
      return arr.map(x => ({ name: x.growwShortName || x.companyName || x.searchId, status: x.status || (x.additionalTxt || ''), price: toNum(x.maxPrice ?? x.issuePrice ?? x.minPrice), gmp: null, gmpPct: null, type: x.isSme ? 'SME' : 'Mainboard',
        dates: [x.biddingStartDate, x.biddingEndDate].filter(Boolean).join(' → '), listing: x.listingDate || '', subscription: toNum(x.subscriptionRate ?? x.totalSubscription), source: 'Groww' }));
    }],
  ];
  const gmpSites = [
    ['IPO Premium', 'https://ipopremium.in/'],
    ['IPO Central', 'https://ipocentral.in/ipo-discussion/ipo-gmp/'],
    ['IPOji', 'https://www.ipoji.com/ipo-gmp/'],
    ['IPO Watch home', 'https://ipowatch.in/'],
  ];
  const results = {};
  for (const [name, fn] of tries) { try { const r = await fn(); dbg(name + ' rows', r.length); if (r.length) results[name] = r; } catch (e) { console.log(`  IPO via ${name}: ${e.message}`); } }
  for (const [name, url] of gmpSites) {
    try { const h = await get(url); dbg(name + ' tables', (h.match(/<table/gi) || []).length + ' · ' + ((h.match(/<table[\s\S]*?<\/tr>/i) || [''])[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 160)));
      if (name === 'IPOji') dbg('IPOji rows with GMP', (h.match(/data-hasgmp="true"/g) || []).length + ' of ' + (h.match(/data-hasgmp=/g) || []).length);
      const r = parseIpoTables(h, name); if (r.length) results[name] = r; } catch (e) { console.log(`  GMP via ${name}: ${e.message}`); }
  }
  const key = n => String(n || '').toLowerCase().replace(/\b(ltd|limited|ipo|sme|nse|bse|india|industries|the)\b/g, '').replace(/[^a-z0-9]/g, '').slice(0, 10);
  const gmpSites_ = Object.entries(results).filter(([k]) => k !== 'Groww (no GMP)');
  const gmpSrc = gmpSites_.find(([, v]) => v.some(x => x.gmp != null)) || gmpSites_[0];
  const base = results['InvestorGain'] || results['Groww (no GMP)'] || (gmpSrc ? gmpSrc[1] : []);
  if (!base.length) { note('IPO GMP', false, 'no free source answered'); return []; }
  const gmpMap = new Map((gmpSrc ? gmpSrc[1] : []).map(x => [key(x.name), x]));
  const list = base.slice(0, 40).map(x => {
    const g = x.source === 'InvestorGain' ? null : gmpMap.get(key(x.name));
    const gmp = g?.gmp ?? x.gmp ?? null, price = x.price ?? g?.price ?? null;
    return { ...x, gmp, price, gmpPct: g?.gmpPct ?? x.gmpPct ?? (gmp != null && price ? gmp / price * 100 : null), subscription: x.subscription ?? g?.subscription ?? null, gmpSource: g ? gmpSrc[0] : (x.source === 'InvestorGain' && x.gmp != null ? 'InvestorGain' : null) };
  });
  // GMP-only IPOs the calendar doesn't list yet
  if (gmpSrc && base !== results['InvestorGain']) for (const g of gmpSrc[1]) if (!list.some(x => key(x.name) === key(g.name)) && list.length < 40) list.push({ ...g, gmpSource: gmpSrc[0] });
  list.forEach(i => Object.assign(i, ipoVerdict(i)));
  const withGmp = list.filter(i => i.gmp != null).length; const gmpFrom = base === results['InvestorGain'] ? 'InvestorGain' : gmpSrc?.[0];
  note('IPOs', true, `${base === results['InvestorGain'] ? 'InvestorGain' : base === results['Groww (no GMP)'] ? 'Groww calendar' : gmpSrc[0]}: ${list.length} IPOs`);
  note('IPO GMP', withGmp > 0, withGmp ? `${gmpFrom}: GMP for ${withGmp} IPOs` : gmpSrc ? `${gmpSrc[0]} answered, but no grey-market price is quoted yet` : 'no GMP source answered — verdicts show "Watch"');
  return list;
}

/* ------------------------------------------------------------------ news (RSS) */
async function news() {
  const feeds = [
    ['Economic Times', 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms'],
    ['Moneycontrol', 'https://www.moneycontrol.com/rss/marketreports.xml'],
    ['LiveMint', 'https://www.livemint.com/rss/markets'],
    ['Business Standard', 'https://www.business-standard.com/rss/markets-106.rss'],
  ];
  const items = []; let ok = 0;
  await Promise.all(feeds.map(async ([src, url]) => {
    try {
      const x = await get(url);
      for (const it of (x.match(/<item[\s\S]*?<\/item>/gi) || []).slice(0, 12)) {
        const tag = t => { const m = it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)<\\/${t}>`, 'i')); return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim() : ''; };
        const title = tag('title'), link = tag('link'), t = Date.parse(tag('pubDate'));
        if (title && link) items.push({ title, link, source: src, time: isFinite(t) ? t : null });
      }
      ok++;
    } catch (e) { console.log(`  news ${src}: ${e.message}`); }
  }));
  note('News headlines (RSS)', ok > 0, `${ok}/${feeds.length} feeds`);
  const seen = new Set();
  return items.sort((a, b) => (b.time || 0) - (a.time || 0)).filter(i => { const k = i.title.toLowerCase().slice(0, 60); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 40);
}

/* ------------------------------------------------------------------ global fear & greed (CNN) */
async function fearGreed() {
  try {
    const j = await get('https://production.dataviz.cnn.io/index/fearandgreed/graphdata', { type: 'json', headers: { Referer: 'https://edition.cnn.com/', Origin: 'https://edition.cnn.com' } });
    const f = j.fear_and_greed; note('US Fear & Greed (CNN)', true);
    return { score: Math.round(f.score), rating: f.rating, prev: Math.round(f.previous_close) };
  } catch (e) { note('US Fear & Greed (CNN)', false, e.message); return null; }
}

/* ------------------------------------------------------------------ session + track record */
function session() {
  const n = istNow(), dow = n.getUTCDay(), mins = n.getUTCHours() * 60 + n.getUTCMinutes();
  if (dow === 0 || dow === 6) return { phase: 'weekend', label: 'Weekend · market closed' };
  if (mins < 9 * 60) return { phase: 'pre', label: 'Pre-market' };
  if (mins < 9 * 60 + 15) return { phase: 'preopen', label: 'Pre-open session' };
  if (mins < 15 * 60 + 30) return { phase: 'open', label: 'Market open' };
  return { phase: 'closed', label: 'Market closed for the day' };
}

function updateHistory(prev, d, outlook, ses) {
  const h = prev && prev.days ? prev : { days: {} };
  const today = istDate(), n = d.quotes['^NSEI'];
  if (n && ses.phase !== 'weekend') {
    const day = h.days[today] ||= {};
    if (ses.phase === 'pre' || ses.phase === 'preopen' || !day.pred) {   // freeze the last pre-open call
      if (ses.phase === 'pre' || ses.phase === 'preopen' || !day.pred) day.pred = { score: outlook.score, bias: outlook.bias, openPct: outlook.open?.pct ?? null, at: Date.now(), late: !(ses.phase === 'pre' || ses.phase === 'preopen') };
    }
    const tradedToday = n.time && istDate(new Date(n.time * 1000 + 5.5 * 3600e3)) === today;
    if (tradedToday && n.prevClose) {
      day.actual = { openPct: n.open ? +((n.open / n.prevClose - 1) * 100).toFixed(2) : null, closePct: +n.chgPct.toFixed(2), final: ses.phase === 'closed' };
    }
  }
  const keys = Object.keys(h.days).sort().slice(-60); h.days = Object.fromEntries(keys.map(k => [k, h.days[k]]));
  const graded = keys.map(k => h.days[k]).filter(x => x.pred && !x.pred.late && x.actual?.final && Math.abs(x.pred.score) >= 12);
  const hits = graded.filter(x => Math.sign(x.pred.score) === Math.sign(x.actual.closePct)).length;
  h.accuracy = { graded: graded.length, hits, rate: graded.length ? Math.round(hits / graded.length * 100) : null };
  return h;
}

/* ------------------------------------------------------------------ main */
const started = Date.now();
const [quotes, gift, flows, ipoList, headlines, fg] = await Promise.all([allQuotes(), giftNifty(), fiiDii(), ipos(), news(), fearGreed()]);
const data = { quotes, gift, fiiDii: flows };
const outlook = computeOutlook(data);
const ses = session();
let history = null;
try { history = JSON.parse(readFileSync(`${OUT}/history.json`, 'utf8')); } catch (e) { }
history = updateHistory(history, data, outlook, ses);

const latest = {
  generatedAt: new Date().toISOString(), session: ses, symbols: SYMBOLS,
  quotes, gift, fiiDii: flows, ipos: ipoList, news: headlines, fearGreed: fg, outlook,
  accuracy: history.accuracy, sources, tookMs: Date.now() - started,
};
writeFileSync(`${OUT}/latest.json`, JSON.stringify(latest));
writeFileSync(`${OUT}/history.json`, JSON.stringify(history));
console.log(`\nOutlook: ${outlook.bias} (${outlook.score}) · confidence ${outlook.confidence}% · ${outlook.gapWord} ${outlook.open ? outlook.open.pts + ' pts via ' + outlook.open.basis : ''}`);
console.log(`Wrote ${OUT}/latest.json (${(JSON.stringify(latest).length / 1024).toFixed(0)} KB) in ${latest.tookMs} ms`);
if (!Object.keys(quotes).length) { console.error('No quotes at all — failing so the previous data stays published.'); process.exit(1); }
