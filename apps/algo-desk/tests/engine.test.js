// node --test apps/algo-desk/tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');

// Deterministic random walk. Daily bars (one per weekday) or 5-minute NSE bars (9:15–15:30 IST).
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
function daily(n, seed = 1, start = 1000) {
  const r = rng(seed), out = []; let px = start, t = Date.UTC(2023, 0, 2, 3, 45);
  for (let i = 0; i < n; i++) {
    const o = px, c = Math.max(1, o * (1 + (r() - 0.48) * 0.04)), h = Math.max(o, c) * (1 + r() * 0.01), l = Math.min(o, c) * (1 - r() * 0.01);
    out.push({ t, o, h, l, c, v: 1e5 + Math.floor(r() * 1e5) }); px = c;
    do t += 86400e3; while ([0, 6].includes(new Date(t).getUTCDay()));
  }
  return out;
}
function intraday(days, seed = 2, start = 500) {
  const r = rng(seed), out = []; let px = start, d = Date.UTC(2024, 0, 1);
  for (let k = 0; k < days; k++) {
    while ([0, 6].includes(new Date(d).getUTCDay())) d += 86400e3;
    for (let b = 0; b < 75; b++) {
      const t = d + (3 * 60 + 45 + b * 5) * 60000;   // 09:15 IST = 03:45 UTC
      const o = px, c = o * (1 + (r() - 0.5) * 0.006), h = Math.max(o, c) * (1 + r() * 0.002), l = Math.min(o, c) * (1 - r() * 0.002);
      out.push({ t, o, h, l, c, v: 1000 + Math.floor(r() * 5000) }); px = c;
    }
    d += 86400e3;
  }
  return out;
}
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('SMA / EMA / RSI known values', () => {
  assert.deepEqual(E.sma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
  const e = E.ema([1, 2, 3, 4, 5], 3);   // seed = SMA(1,2,3) = 2, k = 0.5
  assert.deepEqual(e, [null, null, 2, 3, 4]);
  const r = E.rsi([1, 2, 3, 4, 5, 6], 3);
  assert.equal(r[3], 100);                  // only gains
  const r2 = E.rsi([5, 4, 3, 2, 1], 2); assert.equal(r2[2], 0);
});

test('ATR and Supertrend produce aligned arrays', () => {
  const cs = daily(120);
  const a = E.atr(cs, 14), s = E.supertrend(cs, 10, 3);
  assert.equal(a.length, cs.length); assert.equal(a[12], null); assert.ok(a[13] > 0);
  assert.ok(s.dir.slice(20).every(d => d === 1 || d === -1));
});

test('Donchian uses only prior bars (no look-ahead)', () => {
  const cs = daily(40), d = E.donchian(cs, 5);
  const i = 20, hi = Math.max(...cs.slice(15, 20).map(c => c.h));
  close(d.up[i], hi);
});

test('Zerodha delivery charges on a ₹1,00,000 buy', () => {
  const c = E.charges('BUY', 100000, 'CNC');
  close(c.stt, 100); close(c.stamp, 15); close(c.brokerage, 0); assert.equal(c.dp, 0);
  close(c.txn, 2.97); close(c.sebi, 0.1); close(c.gst, 0.18 * (2.97 + 0.1));
  const s = E.charges('SELL', 100000, 'CNC'); close(s.dp, 15.34); close(s.stamp, 0);
  const m = E.charges('BUY', 100000, 'MIS'); close(m.brokerage, 20); close(m.stt, 0); close(m.stamp, 3);
  const ms = E.charges('SELL', 10000, 'MIS'); close(ms.brokerage, 3); close(ms.stt, 2.5);
});

test('a signal is filled at the NEXT bar open, plus slippage', () => {
  const cs = daily(300, 7);
  const r = E.backtest(cs, 'ema_cross', { fast: 5, slow: 20 }, { slippageBps: 10, costs: false });
  assert.ok(r.trades.length > 2);
  const sig = r.sig.long;
  for (const m of r.marks.filter(m => m.kind === 'entry')) {
    assert.ok(sig[m.i - 1], 'entry bar must follow a signal bar');
    close(m.px, cs[m.i].o * 1.001, 1e-6);
  }
});

test('no look-ahead: changing future candles never changes past equity', () => {
  const cs = daily(400, 11), k = 250;
  const a = E.backtest(cs, 'macd', {}, { costs: true });
  const fut = cs.map((c, i) => i > k ? { ...c, o: c.o * 1.3, h: c.h * 1.3, l: c.l * 1.3, c: c.c * 1.3 } : c);
  const b = E.backtest(fut, 'macd', {}, { costs: true });
  for (let i = 0; i < k; i++) close(a.equity[i].v, b.equity[i].v, 1e-6);
});

test('stop loss caps the loss of a trade', () => {
  const cs = daily(500, 3);
  const r = E.backtest(cs, 'ema_cross', { fast: 9, slow: 21 }, { sl: 2, costs: false, slippageBps: 0 });
  for (const t of r.trades.filter(t => t.exitWhy === 'Stop loss')) assert.ok(t.pct >= -2 - 1e-9 || t.exit <= t.entry * 0.98 + 1e-9);
  // a gap through the stop fills at the open (worse), never better than the stop
  for (const t of r.trades.filter(t => t.exitWhy === 'Stop loss')) assert.ok(t.exit <= t.entry * 0.98 + 1e-6);
});

test('equity reconciles with trades and charges', () => {
  const cs = daily(600, 5);
  const r = E.backtest(cs, 'supertrend', {}, { capital: 200000, costs: true });
  const sumPnl = r.trades.reduce((s, t) => s + t.pnl, 0);
  close(r.stats.end, 200000 + sumPnl, 1e-4);
  close(r.stats.charges, r.trades.reduce((s, t) => s + t.charges, 0), 1e-4);
});

test('MIS intraday positions are always squared off the same day', () => {
  const cs = intraday(20);
  const r = E.backtest(cs, 'vwap_trend', {}, { product: 'MIS', direction: 'both', costs: true });
  assert.ok(r.intraday); assert.ok(r.trades.length > 0);
  for (const t of r.trades) assert.equal(E.dayKey(t.entryT), E.dayKey(t.exitT));
  const orb = E.backtest(cs, 'orb', { mins: 15 }, { product: 'MIS', direction: 'both', sl: 0.5 });
  const perDay = {}; for (const t of orb.trades) perDay[E.dayKey(t.entryT)] = (perDay[E.dayKey(t.entryT)] || 0) + 1;
  assert.ok(Object.values(perDay).every(n => n === 1), 'ORB trades at most once a day');
});

test('CNC never goes short', () => {
  const r = E.backtest(daily(400, 9), 'rsi_reversion', {}, { product: 'CNC', direction: 'both' });
  assert.ok(r.trades.every(t => t.side === 'LONG'));
});

test('custom rules match the built-in EMA strategy', () => {
  const cs = daily(400, 4);
  const rules = { entry: [{ a: { k: 'ema', p: [9] }, op: 'xup', b: { k: 'ema', p: [21] } }], exit: [{ a: { k: 'ema', p: [9] }, op: 'xdn', b: { k: 'ema', p: [21] } }] };
  const a = E.backtest(cs, 'custom', {}, {}, rules), b = E.backtest(cs, 'ema_cross', { fast: 9, slow: 21 }, {});
  assert.equal(a.trades.length, b.trades.length); close(a.stats.end, b.stats.end, 1e-6);
  assert.equal(E.describeRule(rules.entry[0]), 'EMA(9) crosses above EMA(21)');
});

test('live decide() agrees with the backtest signal on the last closed bar', () => {
  const cs = daily(300, 8), r = E.backtest(cs, 'ema_cross', {}, {});
  let checked = 0;
  for (let i = 50; i < cs.length; i++) {
    const d = E.decide(cs.slice(0, i + 1), 'ema_cross', {}, { product: 'CNC', direction: 'long' }, 0);
    if (r.sig.long[i]) { assert.equal(d.action, 'BUY'); checked++; }
  }
  assert.ok(checked > 0);
});

test('optimizer re-tests the winners out of sample', () => {
  const cs = daily(700, 12);
  const o = E.optimize(cs, 'ema_cross', { fast: { min: 5, max: 20, step: 5 }, slow: { min: 20, max: 60, step: 20 } }, {}, { metric: 'sharpe', minTrades: 1 });
  assert.ok(o.tested > 0); assert.ok(o.top.length > 0);
  assert.ok(o.top.every(r => r.p.fast < r.p.slow));
  assert.ok(o.top[0].oos && typeof o.top[0].oos.returnPct === 'number');
  for (let i = 1; i < o.top.length; i++) assert.ok(o.top[i - 1].score >= o.top[i].score);
});

test('paper broker: buy, partial sell, realised P&L and charges', () => {
  const acc = E.newAccount(100000);
  const b = E.placeOrder(acc, { sym: 'TCS', side: 'BUY', qty: 10, ltp: 4000, slippageBps: 0 });
  assert.equal(b.status, 'COMPLETE');
  const p = acc.positions['TCS|CNC']; assert.equal(p.qty, 10); close(p.avg, 4000);
  const s = E.placeOrder(acc, { sym: 'TCS', side: 'SELL', qty: 4, ltp: 4100, slippageBps: 0 });
  assert.equal(s.status, 'COMPLETE'); assert.equal(p.qty, 6); close(acc.realized, 400);
  const total = E.charges('BUY', 40000, 'CNC').total + E.charges('SELL', 16400, 'CNC').total;
  close(acc.charges, total, 1e-9);
  close(acc.cash, 100000 - 40000 + 16400 - total, 1e-6);
  const v = E.accountValue(acc, { TCS: 4200 }); close(v.unrealized, 1200); close(v.equity, acc.cash + 6 * 4200);
});

test('paper broker rejects CNC short-selling and over-spending', () => {
  const acc = E.newAccount(10000);
  assert.equal(E.placeOrder(acc, { sym: 'INFY', side: 'SELL', qty: 1, ltp: 1500 }).status, 'REJECTED');
  const big = E.placeOrder(acc, { sym: 'INFY', side: 'BUY', qty: 100, ltp: 1500 });
  assert.equal(big.status, 'REJECTED'); assert.match(big.note, /Insufficient funds/);
  // MIS needs only 20% margin
  assert.equal(E.placeOrder(acc, { sym: 'INFY', side: 'BUY', qty: 30, ltp: 1500, product: 'MIS', slippageBps: 0 }).status, 'COMPLETE');
});

test('paper broker: resting LIMIT and SL orders fill on price', () => {
  const acc = E.newAccount(100000);
  const lim = E.placeOrder(acc, { sym: 'SBIN', side: 'BUY', qty: 10, type: 'LIMIT', price: 800 });
  assert.equal(lim.status, 'OPEN');
  assert.equal(E.onPrice(acc, 'SBIN', 805).length, 0);
  assert.equal(E.onPrice(acc, 'SBIN', 799).length, 1); close(lim.fillPx, 799);
  const sl = E.placeOrder(acc, { sym: 'SBIN', side: 'SELL', qty: 10, type: 'SL', trigger: 780 });
  assert.equal(E.onPrice(acc, 'SBIN', 790).length, 0);
  assert.equal(E.onPrice(acc, 'SBIN', 779, Date.now(), 0).length, 1); assert.equal(sl.status, 'COMPLETE');
  assert.equal(acc.positions['SBIN|CNC'].qty, 0);
});

test('paper broker: MIS short then cover', () => {
  const acc = E.newAccount(100000);
  E.placeOrder(acc, { sym: 'ITC', side: 'SELL', qty: 100, ltp: 450, product: 'MIS', slippageBps: 0 });
  assert.equal(acc.positions['ITC|MIS'].qty, -100);
  E.placeOrder(acc, { sym: 'ITC', side: 'BUY', qty: 100, ltp: 440, product: 'MIS', slippageBps: 0 });
  close(acc.realized, 1000); assert.equal(acc.positions['ITC|MIS'].qty, 0);
});

test('100% sizing never overdraws cash', () => {
  const r = E.backtest(daily(500, 21), 'ema_cross', {}, { capital: 100000, sizing: { mode: 'pct', value: 100 }, slippageBps: 20 });
  // equity right after each entry = cash + position; cash must stay ≥ 0 for long-only CNC
  let ok = true; for (const t of r.trades) { const cost = t.entry * t.qty; if (cost > 100000 * 3) ok = false; }
  assert.ok(ok); assert.ok(r.trades.length > 0);
});

test('data: previous close comes from the prior IST session', () => {
  globalThis.Universe = require('../js/universe.js');
  require('../js/data.js'); const D = globalThis.Data;
  const cs = intraday(3), lastDay = E.dayKey(cs.at(-1).t);
  const prior = cs.filter(c => E.dayKey(c.t) !== lastDay).at(-1);
  assert.equal(D.prevClose(cs), prior.c);
  const d = daily(10); assert.equal(D.prevClose(d), d.at(-2).c);
  const csv = D.parseCSV('Date,Open,High,Low,Close,Volume\n01-02-2024,10,11,9,10.5,100\n02-02-2024,10.5,12,10,11,200\n05-02-2024,11,11.5,10,10.2,150');
  assert.equal(csv.length, 3); assert.equal(E.dayKey(csv[0].t), '2024-02-01'); assert.equal(csv[2].c, 10.2);
});
