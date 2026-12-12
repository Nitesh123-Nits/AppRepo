// AlgoDesk data: candles from Yahoo (live, Android app) or the algo-data snapshot (web), cached in IndexedDB.
// Also: a tiny key-value store, demo candles for offline use, and CSV import.
(function (root) {
  'use strict';
  const U = root.Universe;
  const SNAP = ['https://raw.githubusercontent.com/Nitesh123-Nits/AppRepo/algo-data/', 'https://cdn.jsdelivr.net/gh/Nitesh123-Nits/AppRepo@algo-data/'];
  const isNative = () => !!root.Capacitor?.isNativePlatform?.();

  /* ---------------- key-value store (IndexedDB, falls back to localStorage) ---------------- */
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      if (!root.indexedDB) return rej(new Error('no idb'));
      const r = indexedDB.open('algodesk', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  const KV = {
    async get(k) {
      try { const d = await db(); return await new Promise((res, rej) => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
      catch (e) { try { return JSON.parse(localStorage.getItem('ad.' + k)); } catch (_) { return undefined; } }
    },
    async set(k, v) {
      try { const d = await db(); await new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
      catch (e) { try { localStorage.setItem('ad.' + k, JSON.stringify(v)); } catch (_) { /* full */ } }
    },
    async del(k) { try { const d = await db(); d.transaction('kv', 'readwrite').objectStore('kv').delete(k); } catch (e) { localStorage.removeItem('ad.' + k); } },
  };

  /* ---------------- helpers ---------------- */
  const fromCols = o => o.t.map((t, i) => ({ t: t * 1000, o: o.o[i], h: o.h[i], l: o.l[i], c: o.c[i], v: o.v[i] || 0 }));
  async function getJSON(u, ms = 20000) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(u, { signal: ctl.signal, cache: 'no-store', headers: { Accept: 'application/json' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(tm); }
  }
  // NSE session in IST minutes: 09:15–15:30, Mon–Fri (exchange holidays are not modelled: no new candles simply means no trades)
  function marketState(now = Date.now()) {
    const d = new Date(now + 330 * 60000), wd = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes();
    if (wd === 0 || wd === 6) return { open: false, label: 'Weekend' };
    if (m < 555) return { open: false, label: m >= 540 ? 'Pre-open' : 'Closed', opensIn: 555 - m };
    if (m >= 930) return { open: false, label: 'Closed' };
    return { open: true, label: 'Market open', closesIn: 930 - m };
  }
  // A candle is closed once its full interval has passed (daily: after 15:30 IST that day).
  function closedOnly(cs, tf, now = Date.now()) {
    if (!cs.length) return cs;
    const last = cs[cs.length - 1];
    if (tf === '1d') {
      const k = new Date(last.t + 330 * 60000).toISOString().slice(0, 10), today = new Date(now + 330 * 60000).toISOString().slice(0, 10);
      return k === today && marketState(now).open ? cs.slice(0, -1) : cs;
    }
    return last.t + U.TF[tf].ms <= now + 1000 ? cs : cs.slice(0, -1);
  }

  // Previous session's close from the candles themselves: the last candle of an earlier IST day (daily: the bar before the last).
  // (Yahoo's chartPreviousClose is the close before the start of the requested RANGE, so it's only "yesterday" for range=1d.)
  function prevClose(cs) {
    if (cs.length < 2) return null;
    const day = t => new Date(t + 330 * 60000).toISOString().slice(0, 10), last = day(cs[cs.length - 1].t);
    for (let i = cs.length - 2; i >= 0; i--) if (day(cs[i].t) !== last) return cs[i].c;
    return null;
  }

  /* ---------------- sources ---------------- */
  async function yahoo(sym, tf, range) {
    const T = U.TF[tf]; let err;
    for (const h of ['query1', 'query2']) {
      try {
        const j = await getJSON(`https://${h}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(U.yahoo(sym))}?range=${range || T.range}&interval=${T.iv}&includePrePost=false`);
        const r = j.chart?.result?.[0]; if (!r?.timestamp) throw new Error(j.chart?.error?.description || 'No data for ' + sym);
        const q = r.indicators.quote[0], cs = [];
        r.timestamp.forEach((t, i) => { if (q.close[i] != null && q.open[i] != null) cs.push({ t: t * 1000, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i], v: q.volume[i] || 0 }); });
        const m = r.meta;
        return { cs, quote: { ltp: m.regularMarketPrice ?? cs.at(-1)?.c, prev: prevClose(cs) ?? m.previousClose, high: m.regularMarketDayHigh, low: m.regularMarketDayLow, name: m.longName || m.shortName, at: (m.regularMarketTime || 0) * 1000 }, source: 'Yahoo live' };
      } catch (e) { err = e; }
    }
    throw err;
  }
  async function snapshot(sym, tf) {
    let err;
    for (const base of SNAP) {
      try { const j = await getJSON(`${base}c/${U.fileKey(sym)}_${tf}.json?t=${Math.floor(Date.now() / 300000)}`); return { cs: fromCols(j), source: 'Snapshot ' + new Date(j.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }; }
      catch (e) { err = e; }
    }
    throw err;
  }
  let indexCache = null;
  async function snapshotIndex(force) {
    if (indexCache && !force && Date.now() - indexCache._at < 120000) return indexCache;
    for (const base of SNAP) {
      try { const j = await getJSON(`${base}index.json?t=${Math.floor(Date.now() / 120000)}`); j._at = Date.now(); indexCache = j; await KV.set('snapindex', j); return j; } catch (e) { /* next */ }
    }
    return indexCache || (await KV.get('snapindex')) || null;
  }

  /* ---------------- demo + CSV ---------------- */
  function demo(sym, tf, n) {
    // Seeded random walk with regimes, so strategies have trends and chop to work on. Clearly labelled DEMO in the UI.
    let s = [...sym].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const T = U.TF[tf], out = []; let px = 1000 + r() * 2000, drift = 0;
    const intraday = tf !== '1d'; n = n || (intraday ? 1500 : 1500);
    let t = intraday ? Date.UTC(2026, 8, 1, 3, 45) : Date.UTC(2021, 0, 4, 3, 45);
    const vol = intraday ? 0.0025 * Math.sqrt(T.ms / 300e3) : 0.016;
    for (let i = 0; i < n; i++) {
      if (i % 60 === 0) drift = (r() - 0.47) * vol * 0.4;
      const o = px, c = Math.max(1, o * (1 + drift + (r() - 0.5) * vol * 2)), h = Math.max(o, c) * (1 + r() * vol * 0.6), l = Math.min(o, c) * (1 - r() * vol * 0.6);
      out.push({ t, o, h, l, c, v: Math.floor(5e4 + r() * 2e5) }); px = c;
      if (intraday) { t += T.ms; const m = new Date(t + 330 * 60000); const mm = m.getUTCHours() * 60 + m.getUTCMinutes(); if (mm >= 930) { t += (24 * 60 - 930 + 555) * 60000; } }
      else t += 86400e3;
      while ([0, 6].includes(new Date(t + 330 * 60000).getUTCDay())) t += 86400e3;
    }
    return out;
  }
  // CSV: header with date/time, open, high, low, close[, volume]. Dates: ISO, "YYYY-MM-DD HH:MM", DD-MM-YYYY or epoch.
  function parseCSV(text) {
    const lines = text.trim().split(/\r?\n/).filter(Boolean); if (lines.length < 3) throw new Error('CSV needs a header and at least 2 rows');
    const sep = lines[0].includes(';') && !lines[0].includes(',') ? ';' : lines[0].includes('\t') ? '\t' : ',';
    const head = lines[0].split(sep).map(h => h.trim().toLowerCase().replace(/"/g, ''));
    const col = (...names) => head.findIndex(h => names.some(n => h === n || h.startsWith(n)));
    const iD = col('date', 'datetime', 'time', 'timestamp'), iT = head.indexOf('time') !== iD ? head.indexOf('time') : -1;
    const iO = col('open'), iH = col('high'), iL = col('low'), iC = col('close', 'adj close', 'ltp'), iV = col('volume', 'vol');
    if ([iD, iO, iH, iL, iC].some(i => i < 0)) throw new Error('Need columns: date, open, high, low, close');
    const parseT = (d, tm) => {
      d = d.replace(/"/g, '').trim(); if (/^\d{10,13}$/.test(d)) return d.length === 10 ? +d * 1000 : +d;
      let m = d.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(.*)$/); if (m) d = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}${m[4]}`;
      const iso = (d + (tm ? ' ' + tm : '')).trim().replace(' ', 'T');
      const hasTz = /[zZ]|[+-]\d\d:?\d\d$/.test(iso);
      const ms = Date.parse(hasTz ? iso : iso.length <= 10 ? iso + 'T09:15:00+05:30' : iso + '+05:30');
      if (isNaN(ms)) throw new Error('Bad date: ' + d); return ms;
    };
    const cs = lines.slice(1).map(l => { const f = l.split(sep); return { t: parseT(f[iD], iT >= 0 ? f[iT] : ''), o: +f[iO], h: +f[iH], l: +f[iL], c: +f[iC], v: iV >= 0 ? +f[iV] || 0 : 0 }; })
      .filter(c => [c.o, c.h, c.l, c.c].every(isFinite)).sort((a, b) => a.t - b.t);
    if (cs.length < 3) throw new Error('No valid rows');
    return cs;
  }

  /* ---------------- public: candles with cache ---------------- */
  const mem = new Map();
  // Returns { cs (all candles incl. forming), closed, quote, source, at }. Source order: imported CSV → Yahoo (Android) →
  // snapshot (web) → Yahoo (web, in case CORS is allowed) → cache → demo.
  async function candles(sym, tf, { force = false, maxAgeMs } = {}) {
    const key = `c:${sym}:${tf}`;
    if (sym.startsWith('CSV:')) { const d = await KV.get('csv:' + sym.slice(4)); if (!d) throw new Error('Imported data missing'); return { cs: d.cs, closed: d.cs, source: 'Imported CSV', quote: { ltp: d.cs.at(-1).c, prev: d.cs.at(-2).c }, at: d.at }; }
    if (sym === 'DEMO') { const cs = demo('DEMO', tf); return { cs, closed: cs, source: 'Demo data', quote: { ltp: cs.at(-1).c, prev: cs.at(-2).c }, at: Date.now() }; }
    const age = maxAgeMs ?? (marketState().open ? Math.min(U.TF[tf].ms / 2, 60e3) : 30 * 60e3);
    const m = mem.get(key); if (!force && m && Date.now() - m.at < age) return m;
    let res = null, errs = [];
    const tries = isNative() ? [() => yahoo(sym, tf), () => snapshot(sym, tf)] : [() => snapshot(sym, tf), () => yahoo(sym, tf)];
    for (const f of tries) { try { res = await f(); if (res.cs.length) break; } catch (e) { errs.push(e.message); res = null; } }
    if (res) {
      res.at = Date.now(); res.closed = closedOnly(res.cs, tf);
      if (!res.quote) res.quote = { ltp: res.cs.at(-1).c, prev: prevClose(res.cs) };
      mem.set(key, res); KV.set(key, { cs: res.cs.slice(-3000), quote: res.quote, source: res.source, at: res.at });
      return res;
    }
    const cached = await KV.get(key);
    if (cached) { cached.closed = closedOnly(cached.cs, tf); cached.source = 'Saved ' + new Date(cached.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); cached.stale = true; return cached; }
    const e = new Error(isNative() ? `Couldn't load ${U.display(sym)} (${errs[0] || 'offline'})` : `${U.display(sym)} isn't in the web data set yet, or you're offline. The Android app loads any NSE symbol live.`);
    e.offline = true; throw e;
  }
  // Latest price for many symbols at once (watchlist). Android: per-symbol live 1d fetch; web: snapshot index.
  async function quotes(syms) {
    const out = {};
    if (!isNative()) {
      const idx = await snapshotIndex();
      for (const s of syms) { const q = idx?.symbols?.[s]; if (q?.ltp) out[s] = { ltp: q.ltp, prev: q.prev, high: q.high, low: q.low, at: q.at * 1000, source: 'snapshot' }; }
    }
    await Promise.all(syms.filter(s => !out[s] && !s.startsWith('CSV:') && s !== 'DEMO').map(async s => {
      try { const r = await candles(s, '5m', { maxAgeMs: marketState().open ? 30e3 : 15 * 60e3 }); out[s] = { ...r.quote, spark: r.cs.slice(-75).map(c => c.c), source: r.source }; } catch (e) { /* skip */ }
    }));
    return out;
  }
  async function saveCSV(name, text) { const cs = parseCSV(text); const id = name.replace(/\.[^.]+$/, '').replace(/[^\w-]/g, '_').slice(0, 24) || 'data'; await KV.set('csv:' + id, { cs, at: Date.now(), name }); return { id: 'CSV:' + id, n: cs.length }; }

  root.Data = { KV, prevClose, candles, quotes, snapshotIndex, marketState, closedOnly, demo, parseCSV, saveCSV, isNative };
})(typeof window !== 'undefined' ? window : globalThis);
