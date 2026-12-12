// AlgoDesk engine: indicators, strategies, Zerodha cost model, bar-by-bar backtester, optimizer and the
// paper broker used by live bots. Pure functions with no DOM or network, so the same file runs in the app
// (window.Engine) and in Node tests (require). Candles are { t (ms epoch), o, h, l, c, v }.
(function (root) {
  'use strict';

  /* ------------------------------------------------------------------ time (IST) */
  const IST = 330 * 60000;
  const istDate = t => new Date(t + IST);
  const dayKey = t => istDate(t).toISOString().slice(0, 10);              // YYYY-MM-DD in IST
  const minuteOfDay = t => { const d = istDate(t); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
  const hm = s => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
  const isIntraday = cs => cs.length > 2 && (cs[1].t - cs[0].t) < 20 * 3600e3 && dayKey(cs[0].t) === dayKey(cs[1].t);

  /* ------------------------------------------------------------------ indicators */
  // Every indicator returns an array aligned to the input, with null during warm-up.
  const N = n => Math.max(1, Math.floor(Number(n) || 1));
  function sma(src, n) {
    n = N(n); const out = new Array(src.length).fill(null); let sum = 0, cnt = 0;
    for (let i = 0; i < src.length; i++) {
      const x = src[i]; if (x == null) { sum = 0; cnt = 0; continue; }
      sum += x; cnt++;
      if (cnt > n) { sum -= src[i - n]; cnt = n; }
      if (cnt === n) out[i] = sum / n;
    }
    return out;
  }
  function ema(src, n) {
    n = N(n); const out = new Array(src.length).fill(null), k = 2 / (n + 1); let prev = null, seed = 0, cnt = 0;
    for (let i = 0; i < src.length; i++) {
      const x = src[i]; if (x == null) continue;
      if (prev == null) { seed += x; cnt++; if (cnt === n) { prev = seed / n; out[i] = prev; } continue; }
      prev = x * k + prev * (1 - k); out[i] = prev;
    }
    return out;
  }
  // Wilder's RSI
  function rsi(src, n = 14) {
    n = N(n); const out = new Array(src.length).fill(null); let ag = 0, al = 0;
    for (let i = 1; i < src.length; i++) {
      const d = src[i] - src[i - 1], g = Math.max(d, 0), l = Math.max(-d, 0);
      if (i <= n) { ag += g; al += l; if (i === n) { ag /= n; al /= n; out[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al); } continue; }
      ag = (ag * (n - 1) + g) / n; al = (al * (n - 1) + l) / n;
      out[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
    }
    return out;
  }
  function macd(src, f = 12, s = 26, sig = 9) {
    const ef = ema(src, f), es = ema(src, s);
    const line = src.map((_, i) => ef[i] != null && es[i] != null ? ef[i] - es[i] : null);
    const signal = ema(line, sig);
    return { line, signal, hist: line.map((x, i) => x != null && signal[i] != null ? x - signal[i] : null) };
  }
  function stdev(src, n) {
    n = N(n); const m = sma(src, n);
    return src.map((_, i) => { if (m[i] == null) return null; let s = 0; for (let j = i - n + 1; j <= i; j++) s += (src[j] - m[i]) ** 2; return Math.sqrt(s / n); });
  }
  function bollinger(src, n = 20, k = 2) {
    const mid = sma(src, n), sd = stdev(src, n);
    return { mid, up: mid.map((m, i) => m == null ? null : m + k * sd[i]), lo: mid.map((m, i) => m == null ? null : m - k * sd[i]) };
  }
  function trueRange(cs) { return cs.map((c, i) => i === 0 ? c.h - c.l : Math.max(c.h - c.l, Math.abs(c.h - cs[i - 1].c), Math.abs(c.l - cs[i - 1].c))); }
  function atr(cs, n = 14) {
    n = N(n); const tr = trueRange(cs), out = new Array(cs.length).fill(null); let prev = null, s = 0;
    for (let i = 0; i < cs.length; i++) {
      if (i < n) { s += tr[i]; if (i === n - 1) { prev = s / n; out[i] = prev; } continue; }
      prev = (prev * (n - 1) + tr[i]) / n; out[i] = prev;
    }
    return out;
  }
  // Supertrend: dir = 1 (up-trend, line below price) or -1
  function supertrend(cs, n = 10, mult = 3) {
    const a = atr(cs, n), line = new Array(cs.length).fill(null), dir = new Array(cs.length).fill(null);
    let fu = null, fl = null, d = 1;
    for (let i = 0; i < cs.length; i++) {
      if (a[i] == null) continue;
      const mid = (cs[i].h + cs[i].l) / 2, bu = mid + mult * a[i], bl = mid - mult * a[i], pc = i ? cs[i - 1].c : cs[i].c;
      fu = fu == null || bu < fu || pc > fu ? bu : fu;
      fl = fl == null || bl > fl || pc < fl ? bl : fl;
      if (d === 1 && cs[i].c < fl) d = -1; else if (d === -1 && cs[i].c > fu) d = 1;
      dir[i] = d; line[i] = d === 1 ? fl : fu;
    }
    return { line, dir };
  }
  // Donchian channel of the n bars BEFORE i (so "close breaks the channel" has no look-ahead)
  function donchian(cs, n = 20) {
    n = N(n); const up = new Array(cs.length).fill(null), lo = new Array(cs.length).fill(null);
    for (let i = n; i < cs.length; i++) { let h = -Infinity, l = Infinity; for (let j = i - n; j < i; j++) { h = Math.max(h, cs[j].h); l = Math.min(l, cs[j].l); } up[i] = h; lo[i] = l; }
    return { up, lo };
  }
  // Session VWAP, reset every IST day
  function vwap(cs) {
    const out = new Array(cs.length).fill(null); let day = null, pv = 0, vv = 0;
    for (let i = 0; i < cs.length; i++) {
      const k = dayKey(cs[i].t); if (k !== day) { day = k; pv = 0; vv = 0; }
      const tp = (cs[i].h + cs[i].l + cs[i].c) / 3, v = cs[i].v || 0; pv += tp * v; vv += v;
      out[i] = vv > 0 ? pv / vv : tp;
    }
    return out;
  }
  function roc(src, n = 10) { n = N(n); return src.map((x, i) => i >= n && src[i - n] ? (x / src[i - n] - 1) * 100 : null); }

  const crossUp = (a, b, i) => i > 0 && a[i] != null && b[i] != null && a[i - 1] != null && b[i - 1] != null && a[i - 1] <= b[i - 1] && a[i] > b[i];
  const crossDown = (a, b, i) => i > 0 && a[i] != null && b[i] != null && a[i - 1] != null && b[i - 1] != null && a[i - 1] >= b[i - 1] && a[i] < b[i];

  /* ------------------------------------------------------------------ custom-rule operands */
  // Operand spec: { k: 'close' | 'open' | 'high' | 'low' | 'volume' | 'value' | indicator key, p: [params], v: number }
  const OPERANDS = {
    close: { label: 'Close', p: [] }, open: { label: 'Open', p: [] }, high: { label: 'High', p: [] }, low: { label: 'Low', p: [] },
    volume: { label: 'Volume', p: [] }, value: { label: 'Number', p: [] },
    sma: { label: 'SMA', p: [['Period', 20]] }, ema: { label: 'EMA', p: [['Period', 20]] }, rsi: { label: 'RSI', p: [['Period', 14]] },
    macd: { label: 'MACD line', p: [['Fast', 12], ['Slow', 26], ['Signal', 9]] }, macdsig: { label: 'MACD signal', p: [['Fast', 12], ['Slow', 26], ['Signal', 9]] },
    macdhist: { label: 'MACD histogram', p: [['Fast', 12], ['Slow', 26], ['Signal', 9]] },
    bbup: { label: 'Bollinger upper', p: [['Period', 20], ['Std dev', 2]] }, bbmid: { label: 'Bollinger mid', p: [['Period', 20], ['Std dev', 2]] },
    bblo: { label: 'Bollinger lower', p: [['Period', 20], ['Std dev', 2]] }, atr: { label: 'ATR', p: [['Period', 14]] },
    st: { label: 'Supertrend line', p: [['Period', 10], ['Multiplier', 3]] }, dchup: { label: 'Donchian high', p: [['Period', 20]] },
    dchlo: { label: 'Donchian low', p: [['Period', 20]] }, vwap: { label: 'VWAP (intraday)', p: [] }, volsma: { label: 'Volume SMA', p: [['Period', 20]] },
    roc: { label: 'Rate of change %', p: [['Period', 10]] },
  };
  function series(cs, op, cache = {}) {
    const key = op.k + ':' + (op.p || []).join(',') + (op.k === 'value' ? ':' + op.v : '');
    if (cache[key]) return cache[key];
    const c = cs.map(x => x.c), p = op.p || [];
    let s;
    switch (op.k) {
      case 'close': s = c; break; case 'open': s = cs.map(x => x.o); break; case 'high': s = cs.map(x => x.h); break;
      case 'low': s = cs.map(x => x.l); break; case 'volume': s = cs.map(x => x.v || 0); break;
      case 'value': s = cs.map(() => Number(op.v)); break;
      case 'sma': s = sma(c, p[0]); break; case 'ema': s = ema(c, p[0]); break; case 'rsi': s = rsi(c, p[0]); break;
      case 'macd': s = macd(c, p[0], p[1], p[2]).line; break; case 'macdsig': s = macd(c, p[0], p[1], p[2]).signal; break;
      case 'macdhist': s = macd(c, p[0], p[1], p[2]).hist; break;
      case 'bbup': s = bollinger(c, p[0], p[1]).up; break; case 'bbmid': s = bollinger(c, p[0], p[1]).mid; break; case 'bblo': s = bollinger(c, p[0], p[1]).lo; break;
      case 'atr': s = atr(cs, p[0]); break; case 'st': s = supertrend(cs, p[0], p[1]).line; break;
      case 'dchup': s = donchian(cs, p[0]).up; break; case 'dchlo': s = donchian(cs, p[0]).lo; break;
      case 'vwap': s = vwap(cs); break; case 'volsma': s = sma(cs.map(x => x.v || 0), p[0]); break; case 'roc': s = roc(c, p[0]); break;
      default: throw new Error('Unknown operand ' + op.k);
    }
    return (cache[key] = s);
  }
  const OPS = { gt: '>', lt: '<', xup: 'crosses above', xdn: 'crosses below' };
  function testRule(cs, r, i, cache) {
    const a = series(cs, r.a, cache), b = series(cs, r.b, cache);
    if (a[i] == null || b[i] == null) return false;
    switch (r.op) { case 'gt': return a[i] > b[i]; case 'lt': return a[i] < b[i]; case 'xup': return crossUp(a, b, i); case 'xdn': return crossDown(a, b, i); }
    return false;
  }
  const allRules = (cs, rules, i, cache) => rules && rules.length > 0 && rules.every(r => testRule(cs, r, i, cache));
  function describeOperand(o) { if (o.k === 'value') return String(o.v); const d = OPERANDS[o.k]; return d.label + (o.p && o.p.length ? '(' + o.p.join(',') + ')' : ''); }
  const describeRule = r => `${describeOperand(r.a)} ${OPS[r.op]} ${describeOperand(r.b)}`;

  /* ------------------------------------------------------------------ strategies */
  // Each strategy returns four boolean arrays judged at bar CLOSE: long entry, long exit, short entry, short exit.
  // The backtester acts on them at the NEXT bar's open, so a signal never trades on the bar that produced it.
  const fill = n => new Array(n).fill(false);
  const STRATEGIES = {
    ema_cross: {
      name: 'EMA crossover', tag: 'Trend', tf: 'any',
      about: 'Buy when the fast EMA crosses above the slow EMA; sell when it crosses back below. The classic trend-follower.',
      params: { fast: { label: 'Fast EMA', def: 9, min: 2, max: 100, step: 1 }, slow: { label: 'Slow EMA', def: 21, min: 5, max: 300, step: 1 } },
      run(cs, p) { const c = cs.map(x => x.c), f = ema(c, p.fast), s = ema(c, p.slow); const L = fill(cs.length), X = fill(cs.length);
        for (let i = 0; i < cs.length; i++) { L[i] = crossUp(f, s, i); X[i] = crossDown(f, s, i); } return { long: L, longExit: X, short: X, shortExit: L, plots: [['EMA ' + p.fast, f, '#38bdf8'], ['EMA ' + p.slow, s, '#f5a524']] }; },
    },
    sma_cross: {
      name: 'Golden / death cross', tag: 'Trend', tf: 'daily',
      about: 'SMA 50 / 200 crossover on daily candles. Slow, few trades, rides big trends.',
      params: { fast: { label: 'Fast SMA', def: 50, min: 5, max: 150, step: 5 }, slow: { label: 'Slow SMA', def: 200, min: 20, max: 400, step: 10 } },
      run(cs, p) { const c = cs.map(x => x.c), f = sma(c, p.fast), s = sma(c, p.slow); const L = fill(cs.length), X = fill(cs.length);
        for (let i = 0; i < cs.length; i++) { L[i] = crossUp(f, s, i); X[i] = crossDown(f, s, i); } return { long: L, longExit: X, short: X, shortExit: L, plots: [['SMA ' + p.fast, f, '#38bdf8'], ['SMA ' + p.slow, s, '#f5a524']] }; },
    },
    rsi_reversion: {
      name: 'RSI mean reversion', tag: 'Reversion', tf: 'any',
      about: 'Buy when RSI climbs back above the oversold line; exit when it reaches the exit level. Shorts mirror it from overbought.',
      params: { n: { label: 'RSI period', def: 14, min: 2, max: 50, step: 1 }, lower: { label: 'Oversold', def: 30, min: 5, max: 45, step: 1 }, upper: { label: 'Overbought', def: 70, min: 55, max: 95, step: 1 }, exit: { label: 'Exit at RSI', def: 55, min: 40, max: 80, step: 1 } },
      run(cs, p) { const r = rsi(cs.map(x => x.c), p.n), lo = cs.map(() => p.lower), up = cs.map(() => p.upper), L = fill(cs.length), X = fill(cs.length), S = fill(cs.length), SX = fill(cs.length);
        for (let i = 0; i < cs.length; i++) { L[i] = crossUp(r, lo, i); X[i] = r[i] != null && r[i] >= p.exit; S[i] = crossDown(r, up, i); SX[i] = r[i] != null && r[i] <= 100 - p.exit; }
        return { long: L, longExit: X, short: S, shortExit: SX, osc: [['RSI ' + p.n, r, '#a78bfa', [p.lower, p.upper]]] }; },
    },
    macd: {
      name: 'MACD momentum', tag: 'Momentum', tf: 'any',
      about: 'Buy when the MACD line crosses above its signal line; exit on the cross back down.',
      params: { fast: { label: 'Fast', def: 12, min: 3, max: 30, step: 1 }, slow: { label: 'Slow', def: 26, min: 10, max: 60, step: 1 }, sig: { label: 'Signal', def: 9, min: 3, max: 20, step: 1 } },
      run(cs, p) { const m = macd(cs.map(x => x.c), p.fast, p.slow, p.sig), L = fill(cs.length), X = fill(cs.length);
        for (let i = 0; i < cs.length; i++) { L[i] = crossUp(m.line, m.signal, i); X[i] = crossDown(m.line, m.signal, i); }
        return { long: L, longExit: X, short: X, shortExit: L, osc: [['MACD', m.line, '#38bdf8'], ['Signal', m.signal, '#f5a524']] }; },
    },
    bb_reversion: {
      name: 'Bollinger bounce', tag: 'Reversion', tf: 'any',
      about: 'Buy when price closes back inside the lower band after a stretch below it; exit at the middle band.',
      params: { n: { label: 'Period', def: 20, min: 5, max: 60, step: 1 }, k: { label: 'Std dev', def: 2, min: 1, max: 3.5, step: 0.25 } },
      run(cs, p) { const c = cs.map(x => x.c), b = bollinger(c, p.n, p.k), L = fill(cs.length), X = fill(cs.length), S = fill(cs.length), SX = fill(cs.length);
        for (let i = 0; i < cs.length; i++) { L[i] = crossUp(c, b.lo, i); X[i] = b.mid[i] != null && c[i] >= b.mid[i]; S[i] = crossDown(c, b.up, i); SX[i] = b.mid[i] != null && c[i] <= b.mid[i]; }
        return { long: L, longExit: X, short: S, shortExit: SX, plots: [['BB upper', b.up, '#64748b'], ['BB mid', b.mid, '#94a3b8'], ['BB lower', b.lo, '#64748b']] }; },
    },
    supertrend: {
      name: 'Supertrend', tag: 'Trend', tf: 'any',
      about: 'Long while Supertrend points up, flat (or short intraday) when it flips down. Popular on 5–15 min charts.',
      params: { n: { label: 'ATR period', def: 10, min: 5, max: 30, step: 1 }, mult: { label: 'Multiplier', def: 3, min: 1, max: 5, step: 0.5 } },
      run(cs, p) { const s = supertrend(cs, p.n, p.mult), L = fill(cs.length), X = fill(cs.length);
        for (let i = 1; i < cs.length; i++) { L[i] = s.dir[i] === 1 && s.dir[i - 1] === -1; X[i] = s.dir[i] === -1 && s.dir[i - 1] === 1; }
        return { long: L, longExit: X, short: X, shortExit: L, plots: [['Supertrend', s.line, '#22c55e']] }; },
    },
    donchian: {
      name: 'Donchian breakout', tag: 'Breakout', tf: 'any',
      about: 'Turtle-style: buy a close above the highest high of the last N bars, exit below the lowest low of the last M bars.',
      params: { n: { label: 'Entry lookback', def: 20, min: 5, max: 100, step: 1 }, m: { label: 'Exit lookback', def: 10, min: 3, max: 60, step: 1 } },
      run(cs, p) { const c = cs.map(x => x.c), e = donchian(cs, p.n), x = donchian(cs, p.m), L = fill(cs.length), X = fill(cs.length), S = fill(cs.length), SX = fill(cs.length);
        for (let i = 0; i < cs.length; i++) { L[i] = e.up[i] != null && c[i] > e.up[i]; X[i] = x.lo[i] != null && c[i] < x.lo[i]; S[i] = e.lo[i] != null && c[i] < e.lo[i]; SX[i] = x.up[i] != null && c[i] > x.up[i]; }
        return { long: L, longExit: X, short: S, shortExit: SX, plots: [['High ' + p.n, e.up, '#22c55e'], ['Low ' + p.m, x.lo, '#ef4444']] }; },
    },
    orb: {
      name: 'Opening range breakout', tag: 'Intraday', tf: 'intraday',
      about: 'Marks the high/low of the first N minutes after 9:15, then buys a break above (or shorts a break below). One trade a day, squared off before close.',
      params: { mins: { label: 'Range minutes', def: 15, min: 5, max: 60, step: 5 }, last: { label: 'No entry after (min from open)', def: 180, min: 30, max: 330, step: 15 } },
      run(cs, p) {
        const n = cs.length, L = fill(n), S = fill(n), X = fill(n), hi = new Array(n).fill(null), lo = new Array(n).fill(null);
        let day = null, h = -Infinity, l = Infinity, done = false, traded = false; const open = hm('09:15');
        for (let i = 0; i < n; i++) {
          const k = dayKey(cs[i].t), m = minuteOfDay(cs[i].t);
          if (k !== day) { day = k; h = -Infinity; l = Infinity; done = false; traded = false; }
          const barEnd = m + Math.round(((i + 1 < n && dayKey(cs[i + 1].t) === k ? cs[i + 1].t : cs[i].t + 300000) - cs[i].t) / 60000);
          if (!done) { h = Math.max(h, cs[i].h); l = Math.min(l, cs[i].l); if (barEnd >= open + p.mins) done = true; continue; }
          hi[i] = h; lo[i] = l;
          if (!traded && m < open + p.last) { if (cs[i].c > h) { L[i] = true; traded = true; } else if (cs[i].c < l) { S[i] = true; traded = true; } }
        }
        return { long: L, longExit: X, short: S, shortExit: X, plots: [['OR high', hi, '#22c55e'], ['OR low', lo, '#ef4444']] };
      },
    },
    vwap_trend: {
      name: 'VWAP trend', tag: 'Intraday', tf: 'intraday',
      about: 'Long when price closes above session VWAP with a rising fast EMA; exit when it closes back below VWAP.',
      params: { n: { label: 'Confirm EMA', def: 9, min: 3, max: 50, step: 1 } },
      run(cs, p) { const c = cs.map(x => x.c), w = vwap(cs), e = ema(c, p.n), L = fill(cs.length), X = fill(cs.length), S = fill(cs.length), SX = fill(cs.length);
        for (let i = 1; i < cs.length; i++) { const rising = e[i] != null && e[i - 1] != null && e[i] > e[i - 1];
          L[i] = crossUp(c, w, i) && rising; X[i] = crossDown(c, w, i); S[i] = crossDown(c, w, i) && e[i] != null && e[i - 1] != null && e[i] < e[i - 1]; SX[i] = crossUp(c, w, i); }
        return { long: L, longExit: X, short: S, shortExit: SX, plots: [['VWAP', w, '#f5a524'], ['EMA ' + p.n, e, '#38bdf8']] }; },
    },
    custom: {
      name: 'Custom rules', tag: 'Builder', tf: 'any',
      about: 'Your own strategy: entry when ALL entry rules are true, exit when ALL exit rules are true (stops and targets still apply).',
      params: {},
      run(cs, p, rules) {
        const n = cs.length, cache = {}, L = fill(n), X = fill(n), S = fill(n), SX = fill(n), R = rules || {};
        for (let i = 0; i < n; i++) { L[i] = allRules(cs, R.entry, i, cache); X[i] = allRules(cs, R.exit, i, cache); S[i] = allRules(cs, R.shortEntry, i, cache); SX[i] = allRules(cs, R.shortExit, i, cache); }
        return { long: L, longExit: X, short: S, shortExit: SX, plots: [] };
      },
    },
  };
  const defaults = id => Object.fromEntries(Object.entries(STRATEGIES[id].params).map(([k, d]) => [k, d.def]));

  /* ------------------------------------------------------------------ costs (Zerodha equity, NSE) */
  // Delivery: ₹0 brokerage, STT 0.1% both sides, stamp 0.015% buy. Intraday: 0.03% or ₹20 (lower), STT 0.025% sell,
  // stamp 0.003% buy. Both: NSE txn 0.00307% (zerodha.com/charges, Dec 2026), SEBI ₹10/crore, GST 18% on brokerage+txn+SEBI. DP ₹15.34 per delivery sell.
  function charges(side, value, product, on = true) {
    if (!on || value <= 0) return { total: 0 };
    const mis = product === 'MIS';
    const brokerage = mis ? Math.min(20, value * 0.0003) : 0;
    const stt = mis ? (side === 'SELL' ? value * 0.00025 : 0) : value * 0.001;
    const txn = value * 0.0000307, sebi = value * 1e-6;
    const stamp = side === 'BUY' ? value * (mis ? 0.00003 : 0.00015) : 0;
    const gst = 0.18 * (brokerage + txn + sebi);
    const dp = !mis && side === 'SELL' ? 15.34 : 0;
    const total = brokerage + stt + txn + sebi + stamp + gst + dp;
    return { brokerage, stt, txn, sebi, stamp, gst, dp, total };
  }

  /* ------------------------------------------------------------------ position sizing */
  function sizeQty(cfg, equity, cash, price, atrVal) {
    const lev = cfg.product === 'MIS' ? (cfg.leverage || 5) : 1, buying = Math.max(0, cash) * lev;
    let q;
    const s = cfg.sizing || { mode: 'pct', value: 100 };
    if (s.mode === 'qty') q = Math.floor(s.value);
    else if (s.mode === 'risk') {
      const per = cfg.atrStop > 0 && atrVal ? atrVal * cfg.atrStop : cfg.sl > 0 ? price * cfg.sl / 100 : price * 0.02;
      q = Math.floor(equity * (s.value / 100) / per);
    } else q = Math.floor(equity * (Math.min(s.value, 100) / 100) * lev / price);
    return Math.max(0, Math.min(q, Math.floor(buying / price)));
  }

  /* ------------------------------------------------------------------ backtester */
  const DEFAULT_CFG = { capital: 100000, product: 'CNC', direction: 'long', sizing: { mode: 'pct', value: 100 }, sl: 0, tp: 0, trail: 0, atrStop: 0,
    slippageBps: 5, costs: true, squareOff: '15:15', noEntryAfter: '15:00', leverage: 5, maxTradesPerDay: 0 };

  function backtest(cs, strategyId, params, cfgIn, rules) {
    const cfg = Object.assign({}, DEFAULT_CFG, cfgIn || {});
    if (!cs || cs.length < 3) throw new Error('Not enough candles to backtest');
    const strat = STRATEGIES[strategyId]; if (!strat) throw new Error('Unknown strategy ' + strategyId);
    const P = Object.assign(defaults(strategyId), params || {});
    const sig = strat.run(cs, P, rules);
    const intra = isIntraday(cs), mis = cfg.product === 'MIS';
    const allowShort = mis && cfg.direction !== 'long', allowLong = cfg.direction !== 'short';
    const sqOff = hm(cfg.squareOff), noEntry = hm(cfg.noEntryAfter);
    const a = cfg.atrStop > 0 ? atr(cs, 14) : null;
    const slip = cfg.slippageBps / 1e4;
    let cash = cfg.capital, pos = null, pending = null, tradesToday = 0, today = null, totalCharges = 0;
    const trades = [], equity = [], marks = [];

    const fillPrice = (px, side) => side === 'BUY' ? px * (1 + slip) : px * (1 - slip);
    function open(i, side, px, why) {
      const qty = sizeQty(cfg, cash, cash / (1 + slip) / 1.0015, px, a && a[i - 1]);   // headroom for slippage + charges
      if (qty < 1) return;
      const fp = fillPrice(px, side === 1 ? 'BUY' : 'SELL'), value = fp * qty, ch = charges(side === 1 ? 'BUY' : 'SELL', value, cfg.product, cfg.costs).total;
      totalCharges += ch;
      if (side === 1) cash -= value + ch; else cash += value - ch;   // short: receive proceeds, owe shares
      const stopDist = cfg.atrStop > 0 && a && a[i - 1] ? a[i - 1] * cfg.atrStop : cfg.sl > 0 ? fp * cfg.sl / 100 : 0;
      pos = { side, qty, entry: fp, entryT: cs[i].t, entryI: i, why, chIn: ch,
        stop: stopDist ? fp - side * stopDist : null, target: cfg.tp > 0 ? fp * (1 + side * cfg.tp / 100) : null, peak: fp };
      marks.push({ i, t: cs[i].t, side: side === 1 ? 'BUY' : 'SELL', px: fp, kind: 'entry' });
      tradesToday++;
    }
    function close(i, px, why) {
      const side = pos.side, fp = fillPrice(px, side === 1 ? 'SELL' : 'BUY'), value = fp * pos.qty;
      const ch = charges(side === 1 ? 'SELL' : 'BUY', value, cfg.product, cfg.costs).total; totalCharges += ch;
      if (side === 1) cash += value - ch; else cash -= value + ch;
      const gross = (fp - pos.entry) * pos.qty * side, net = gross - pos.chIn - ch;
      trades.push({ side: side === 1 ? 'LONG' : 'SHORT', qty: pos.qty, entry: pos.entry, exit: fp, entryT: pos.entryT, exitT: cs[i].t,
        bars: i - pos.entryI, gross, charges: pos.chIn + ch, pnl: net, pct: (fp / pos.entry - 1) * 100 * side, entryWhy: pos.why, exitWhy: why });
      marks.push({ i, t: cs[i].t, side: side === 1 ? 'SELL' : 'BUY', px: fp, kind: 'exit', why });
      pos = null;
    }
    const mtm = i => pos ? (pos.side === 1 ? cash + pos.qty * cs[i].c : cash - pos.qty * cs[i].c) : cash;

    for (let i = 0; i < cs.length; i++) {
      const bar = cs[i], k = dayKey(bar.t), m = minuteOfDay(bar.t);
      if (k !== today) { today = k; tradesToday = 0; }
      // 1) act at this bar's open on the signal from the previous close
      if (i > 0 && pending) {
        if (pos && pending.exit) close(i, bar.o, pending.exit);
        if (!pos && pending.enter) {
          const okTime = !(mis && intra) || m < noEntry;
          const okCount = !cfg.maxTradesPerDay || tradesToday < cfg.maxTradesPerDay;
          if (okTime && okCount) open(i, pending.enter, bar.o, pending.why);
        }
      }
      pending = null;
      // 2) stops / targets inside the bar (stop first when both could have hit: the conservative assumption)
      if (pos) {
        const s = pos.side;
        if (pos.stop != null && (s === 1 ? bar.l <= pos.stop : bar.h >= pos.stop)) close(i, s === 1 ? Math.min(bar.o, pos.stop) : Math.max(bar.o, pos.stop), cfg.trail > 0 && pos.trailed ? 'Trailing stop' : 'Stop loss');
        else if (pos.target != null && (s === 1 ? bar.h >= pos.target : bar.l <= pos.target)) close(i, s === 1 ? Math.max(bar.o, pos.target) : Math.min(bar.o, pos.target), 'Target');
      }
      if (pos && cfg.trail > 0) {
        pos.peak = pos.side === 1 ? Math.max(pos.peak, bar.h) : Math.min(pos.peak, bar.l);
        const ts = pos.peak * (1 - pos.side * cfg.trail / 100);
        if (pos.stop == null || (pos.side === 1 ? ts > pos.stop : ts < pos.stop)) { pos.stop = ts; pos.trailed = true; }
      }
      // 3) intraday square-off at/after the cut-off, or on the day's last bar
      const lastOfDay = i === cs.length - 1 ? false : dayKey(cs[i + 1].t) !== k;
      if (pos && mis && intra && (m >= sqOff || lastOfDay)) close(i, bar.c, 'Square-off');
      // 4) signals at this close → pending for next open
      if (i < cs.length - 1) {
        if (pos) {
          if (pos.side === 1 && (sig.longExit[i] || (allowShort && sig.short[i]))) pending = { exit: 'Signal exit', enter: allowShort && sig.short[i] ? -1 : 0, why: 'Signal' };
          else if (pos.side === -1 && (sig.shortExit[i] || (allowLong && sig.long[i]))) pending = { exit: 'Signal exit', enter: allowLong && sig.long[i] ? 1 : 0, why: 'Signal' };
        } else if (allowLong && sig.long[i]) pending = { enter: 1, why: 'Signal' };
        else if (allowShort && sig.short[i]) pending = { enter: -1, why: 'Signal' };
        if (pending && mis && intra && (m >= noEntry || lastOfDay)) pending.enter = 0;
        if (pending && !pending.exit && !pending.enter) pending = null;
      }
      equity.push({ t: bar.t, v: mtm(i) });
    }
    if (pos) close(cs.length - 1, cs[cs.length - 1].c, 'End of test');
    if (equity.length) equity[equity.length - 1].v = cash;
    const stats = metrics(equity, trades, cfg.capital, cs, totalCharges);
    return { cfg, params: P, trades, equity, marks, stats, sig, intraday: intra };
  }

  function metrics(equity, trades, capital, cs, totalCharges = 0) {
    const end = equity.length ? equity[equity.length - 1].v : capital;
    let peak = -Infinity, maxDD = 0, ddStart = 0, longestDD = 0, ddFrom = null;
    const dd = equity.map((e, i) => { if (e.v > peak) { peak = e.v; if (ddFrom != null) longestDD = Math.max(longestDD, i - ddFrom); ddFrom = null; } else if (ddFrom == null) ddFrom = i; const d = peak > 0 ? (e.v / peak - 1) * 100 : 0; if (d < maxDD) { maxDD = d; ddStart = i; } return { t: e.t, v: d }; });
    void ddStart;
    // daily returns from end-of-day equity
    const daily = []; let lastK = null, lastV = capital;
    for (const e of equity) { const k = dayKey(e.t); if (k !== lastK && lastK != null) { daily.push(lastV); } lastK = k; lastV = e.v; }
    daily.push(lastV);
    const rets = []; let prev = capital; for (const v of daily) { rets.push(prev > 0 ? v / prev - 1 : 0); prev = v; }
    const mean = rets.reduce((s, x) => s + x, 0) / (rets.length || 1);
    const sd = Math.sqrt(rets.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, rets.length - 1));
    const dsd = Math.sqrt(rets.filter(x => x < 0).reduce((s, x) => s + x * x, 0) / Math.max(1, rets.length - 1));
    const years = equity.length > 1 ? Math.max((equity[equity.length - 1].t - equity[0].t) / (365.25 * 86400e3), 1 / 365) : 0;
    const wins = trades.filter(t => t.pnl > 0), losses = trades.filter(t => t.pnl <= 0);
    const gw = wins.reduce((s, t) => s + t.pnl, 0), gl = -losses.reduce((s, t) => s + t.pnl, 0);
    let streak = 0, maxLossStreak = 0; for (const t of trades) { if (t.pnl <= 0) { streak++; maxLossStreak = Math.max(maxLossStreak, streak); } else streak = 0; }
    const inMarket = trades.reduce((s, t) => s + t.bars, 0);
    const bh = cs && cs.length ? (cs[cs.length - 1].c / cs[0].o - 1) * 100 : null;
    return {
      start: capital, end, netPnl: end - capital, returnPct: (end / capital - 1) * 100,
      cagr: years >= 0.25 && end > 0 ? (Math.pow(end / capital, 1 / years) - 1) * 100 : null,
      maxDD, longestDDBars: longestDD, sharpe: sd > 0 ? mean / sd * Math.sqrt(252) : 0, sortino: dsd > 0 ? mean / dsd * Math.sqrt(252) : 0,
      trades: trades.length, winRate: trades.length ? wins.length / trades.length * 100 : 0,
      profitFactor: gl > 0 ? gw / gl : (gw > 0 ? Infinity : 0), avgWin: wins.length ? gw / wins.length : 0, avgLoss: losses.length ? -gl / losses.length : 0,
      expectancy: trades.length ? (gw - gl) / trades.length : 0, maxLossStreak, exposure: cs && cs.length ? inMarket / cs.length * 100 : 0,
      charges: totalCharges, buyHold: bh, years, drawdown: dd,
    };
  }

  /* ------------------------------------------------------------------ optimizer */
  // Grid search on the in-sample part; every top combo is re-tested on the unseen out-of-sample part so curve-fitting shows up.
  function optimize(cs, strategyId, ranges, cfg, opts = {}) {
    const keys = Object.keys(ranges), split = opts.split ?? 0.7, metric = opts.metric || 'sharpe', minTrades = opts.minTrades ?? 3, cap = opts.maxCombos || 600;
    const cut = Math.floor(cs.length * split), ins = cs.slice(0, cut), oos = cs.slice(cut);
    const vals = keys.map(k => { const r = ranges[k], out = []; for (let x = r.min; x <= r.max + 1e-9 && out.length < 50; x += r.step) out.push(Math.round(x * 1000) / 1000); return out; });
    let combos = [[]]; for (const v of vals) combos = combos.flatMap(c => v.map(x => [...c, x]));
    if (combos.length > cap) { const step = combos.length / cap; combos = Array.from({ length: cap }, (_, i) => combos[Math.floor(i * step)]); }
    const score = s => metric === 'return' ? s.returnPct : metric === 'pf' ? (isFinite(s.profitFactor) ? s.profitFactor : 99) : metric === 'calmar' ? (s.maxDD < 0 ? s.returnPct / -s.maxDD : s.returnPct) : s.sharpe;
    const rows = [];
    for (const c of combos) {
      const p = Object.fromEntries(keys.map((k, i) => [k, c[i]]));
      if (p.fast != null && p.slow != null && p.fast >= p.slow) continue;
      try { const r = backtest(ins, strategyId, p, cfg); if (r.stats.trades >= minTrades) rows.push({ p, ins: r.stats, score: score(r.stats) }); } catch (e) { /* skip */ }
    }
    rows.sort((x, y) => y.score - x.score);
    const top = rows.slice(0, opts.top || 8);
    for (const r of top) { try { r.oos = oos.length > 30 ? backtest(oos, strategyId, r.p, cfg).stats : null; } catch (e) { r.oos = null; } }
    return { tested: rows.length, combos: combos.length, top, split, inBars: ins.length, oosBars: oos.length };
  }

  /* ------------------------------------------------------------------ live decision (bots) */
  // Looks only at CLOSED candles: returns what to do now given the current position side (1, -1 or 0).
  function decide(cs, strategyId, params, cfg, posSide, rules) {
    const strat = STRATEGIES[strategyId]; const P = Object.assign(defaults(strategyId), params || {});
    if (!cs || cs.length < 3) return { action: 'HOLD', reason: 'Waiting for data' };
    const s = strat.run(cs, P, rules), i = cs.length - 1, mis = cfg.product === 'MIS';
    const allowShort = mis && cfg.direction !== 'long', allowLong = cfg.direction !== 'short';
    if (posSide === 1 && (s.longExit[i] || (allowShort && s.short[i]))) return { action: 'EXIT', reverse: allowShort && s.short[i] ? -1 : 0, reason: 'Exit signal', barT: cs[i].t };
    if (posSide === -1 && (s.shortExit[i] || (allowLong && s.long[i]))) return { action: 'EXIT', reverse: allowLong && s.long[i] ? 1 : 0, reason: 'Exit signal', barT: cs[i].t };
    if (!posSide && allowLong && s.long[i]) return { action: 'BUY', reason: 'Entry signal', barT: cs[i].t };
    if (!posSide && allowShort && s.short[i]) return { action: 'SHORT', reason: 'Entry signal', barT: cs[i].t };
    return { action: 'HOLD', reason: 'No signal', barT: cs[i].t };
  }
  // Latest signal state for the scanner: most recent entry/exit within `lookback` bars.
  function lastSignal(cs, strategyId, params, lookback = 3, rules) {
    const s = STRATEGIES[strategyId].run(cs, Object.assign(defaults(strategyId), params || {}), rules), n = cs.length;
    for (let i = n - 1; i >= Math.max(0, n - lookback); i--) {
      if (s.long[i]) return { type: 'BUY', i, t: cs[i].t, px: cs[i].c, ago: n - 1 - i };
      if (s.longExit[i] || s.short[i]) return { type: 'SELL', i, t: cs[i].t, px: cs[i].c, ago: n - 1 - i };
    }
    return null;
  }

  /* ------------------------------------------------------------------ paper broker */
  // A tiny order-management system: market/limit/stop-loss orders, net positions per symbol+product, realised P&L,
  // Zerodha-style charges and an audit trail. State is a plain object so it can be saved as JSON.
  function newAccount(capital = 1000000) { return { v: 1, capital, cash: capital, positions: {}, orders: [], fills: [], realized: 0, charges: 0, seq: 1, createdAt: Date.now() }; }
  const posKey = (sym, product) => sym + '|' + product;
  function placeOrder(acc, o, now = Date.now()) {
    const ord = { id: 'O' + (acc.seq++), sym: o.sym, side: o.side, qty: Math.floor(o.qty), type: o.type || 'MARKET', price: o.price != null ? +o.price : null,
      trigger: o.trigger != null ? +o.trigger : null, product: o.product || 'CNC', botId: o.botId || null, tag: o.tag || '', status: 'OPEN', t: now, note: '' };
    const reject = msg => { ord.status = 'REJECTED'; ord.note = msg; acc.orders.unshift(ord); trim(acc); return ord; };
    if (!(ord.qty > 0)) return reject('Quantity must be at least 1');
    if (!['BUY', 'SELL'].includes(ord.side)) return reject('Bad side');
    const p = acc.positions[posKey(ord.sym, ord.product)];
    const held = p ? p.qty : 0;
    if (ord.product === 'CNC' && ord.side === 'SELL' && ord.qty > Math.max(0, held)) return reject('Delivery (CNC) cannot short-sell: you hold ' + Math.max(0, held));
    if (ord.type === 'LIMIT' && !(ord.price > 0)) return reject('Limit price required');
    if (ord.type === 'SL' && !(ord.trigger > 0)) return reject('Trigger price required');
    acc.orders.unshift(ord); trim(acc);
    if (ord.type === 'MARKET' && o.ltp > 0) fillOrder(acc, ord, o.ltp, now, o.slippageBps ?? 5);
    return ord;
  }
  function trim(acc) { if (acc.orders.length > 500) acc.orders.length = 500; if (acc.fills.length > 2000) acc.fills.length = 2000; }
  function cancelOrder(acc, id) { const o = acc.orders.find(x => x.id === id && x.status === 'OPEN'); if (o) { o.status = 'CANCELLED'; return true; } return false; }
  // Funds model: CNC buys are paid in full; MIS blocks 20% (5x). Available = cash + Σ qty×avg − Σ margin blocked.
  const marginOf = p => !p.qty ? 0 : p.product === 'MIS' ? Math.abs(p.qty) * p.avg * 0.2 : Math.max(0, p.qty) * p.avg;
  function availableFunds(acc) { let a = acc.cash; for (const p of Object.values(acc.positions)) a += p.qty * p.avg - marginOf(p); return a; }
  function fillOrder(acc, ord, ltp, now, slippageBps = 5) {
    const slip = slippageBps / 1e4, px = ord.type === 'LIMIT' ? ord.price : ord.side === 'BUY' ? ltp * (1 + slip) : ltp * (1 - slip);
    const k = posKey(ord.sym, ord.product), p = acc.positions[k] || { sym: ord.sym, product: ord.product, qty: 0, avg: 0, realized: 0, botId: ord.botId, openedAt: now };
    const value = px * ord.qty, dirSign = ord.side === 'BUY' ? 1 : -1;
    const openingQty = p.qty === 0 || Math.sign(p.qty) === dirSign ? ord.qty : Math.max(0, ord.qty - Math.abs(p.qty));
    const need = openingQty * px * (ord.product === 'MIS' ? 0.2 : 1);
    if (need > 0 && need > availableFunds(acc) + 1e-6) {
      ord.status = 'REJECTED'; ord.note = 'Insufficient funds (needs ₹' + Math.round(need).toLocaleString('en-IN') + ')'; return false;
    }
    const ch = charges(ord.side, value, ord.product).total;
    const dir = ord.side === 'BUY' ? 1 : -1;
    let realized = 0;
    if (p.qty === 0 || Math.sign(p.qty) === dir) { p.avg = (p.avg * Math.abs(p.qty) + px * ord.qty) / (Math.abs(p.qty) + ord.qty); p.qty += dir * ord.qty; if (!p.openedAt || p.qty === dir * ord.qty) p.openedAt = now; }
    else {
      const closing = Math.min(ord.qty, Math.abs(p.qty));
      realized = (px - p.avg) * closing * Math.sign(p.qty);
      p.qty += dir * ord.qty;
      if (Math.abs(p.qty) > 0 && Math.sign(p.qty) === dir) { p.avg = px; p.openedAt = now; }   // flipped through zero
      if (p.qty === 0) p.avg = 0;
    }
    p.realized = (p.realized || 0) + realized - ch;
    acc.realized += realized; acc.charges += ch;
    acc.cash += -dir * value - ch;   // cash ledger: buys debit, sells credit (shorts carry a negative position)
    acc.positions[k] = p;
    if (p.qty === 0 && !p.keep) { p.closedAt = now; }
    ord.status = 'COMPLETE'; ord.fillPx = px; ord.fillT = now; ord.charges = ch; ord.pnl = realized - ch;
    acc.fills.unshift({ id: ord.id, sym: ord.sym, side: ord.side, qty: ord.qty, px, t: now, product: ord.product, botId: ord.botId, tag: ord.tag, realized, charges: ch });
    trim(acc);
    return true;
  }
  // Feed a price: fills resting LIMIT / SL orders. Returns the orders that filled.
  function onPrice(acc, sym, ltp, now = Date.now(), slippageBps = 5) {
    const filled = [];
    for (const o of acc.orders) {
      if (o.status !== 'OPEN' || o.sym !== sym) continue;
      const hit = o.type === 'MARKET' ? true : o.type === 'LIMIT' ? (o.side === 'BUY' ? ltp <= o.price : ltp >= o.price) : (o.side === 'BUY' ? ltp >= o.trigger : ltp <= o.trigger);
      if (hit) { if (o.type === 'LIMIT') o.price = o.side === 'BUY' ? Math.min(o.price, ltp) : Math.max(o.price, ltp); if (fillOrder(acc, o, ltp, now, slippageBps)) filled.push(o); }
    }
    return filled;
  }
  // Mark-to-market: equity = cash + Σ qty × ltp (short positions have negative qty, so they subtract their buy-back cost).
  function accountValue(acc, ltps) {
    let mv = 0, unreal = 0;
    for (const p of Object.values(acc.positions)) { if (!p.qty) continue; const l = ltps[p.sym] ?? p.avg; mv += p.qty * l; unreal += (l - p.avg) * p.qty; }
    return { equity: acc.cash + mv, unrealized: unreal, cash: acc.cash, available: availableFunds(acc) };
  }

  const Engine = { IST, dayKey, minuteOfDay, hm, isIntraday, sma, ema, rsi, macd, bollinger, atr, supertrend, donchian, vwap, roc, stdev, crossUp, crossDown,
    OPERANDS, OPS, series, testRule, describeRule, STRATEGIES, defaults, charges, sizeQty, DEFAULT_CFG, backtest, metrics, optimize, decide, lastSignal,
    newAccount, placeOrder, cancelOrder, onPrice, fillOrder, accountValue, posKey, availableFunds };
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine; else root.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
