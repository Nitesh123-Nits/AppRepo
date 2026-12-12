// Bot runtime against a fake live feed: entries on closed candles, stops, MIS square-off and the kill switch.
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.Universe = require('../js/universe.js');
globalThis.Engine = require('../js/engine.js');
const E = globalThis.Engine;

// Fake clock + feed. Candles are 5-minute bars; the last one is "forming".
let NOW = 0, FEED = [];
const realNow = Date.now; Date.now = () => NOW;
globalThis.Data = {
  marketState: () => ({ open: true, label: 'Market open' }),
  async candles() { const cs = FEED.filter(c => c.t <= NOW); const closed = cs.filter(c => c.t + 300e3 <= NOW); return { cs, closed, source: 'test' }; },
};
require('../js/runtime.js');
const R = globalThis.Runtime;
const istMs = (h, m) => Date.UTC(2026, 11, 14, h, m) - 330 * 60000;   // Monday 14 Dec 2026, IST wall clock

// Up-trend after a dip, so an EMA(3/6) cross fires mid-morning.
function feed(prices, startH = 9, startM = 15) {
  const t0 = istMs(startH, startM);
  return prices.map((p, i) => ({ t: t0 + i * 300e3, o: p, h: p * 1.001, l: p * 0.999, c: p, v: 1000 }));
}

test('bot buys on a closed-candle crossover, exits on stop loss', async () => {
  const S = R.blankState(1000000);
  const prices = [100, 99, 98, 97, 96, 95, 94, 93, 94, 96, 98, 100, 102, 104, 90, 89];   // gap down through the 5% stop
  FEED = feed(prices);
  S.bots.push(R.newBot({ sym: 'TEST', tf: '5m', strategy: 'ema_cross', params: { fast: 3, slow: 6 }, cfg: { capital: 100000, product: 'MIS', sl: 5 } }));
  const bot = S.bots[0];
  let entered = null;
  for (let i = 1; i < FEED.length; i++) {
    NOW = FEED[i].t + 1000;                         // just after bar i opens → bar i-1 is closed
    await R.tick(S);
    if (bot.pos && !entered) entered = { i, pos: { ...bot.pos } };
  }
  assert.ok(entered, 'bot should have entered');
  const crossBar = entered.i - 1, sig = E.STRATEGIES.ema_cross.run(FEED.slice(0, entered.i), { fast: 3, slow: 6 });
  assert.ok(sig.long[crossBar], 'entry follows a long signal on the last closed bar');
  assert.equal(bot.stats.trades, 1, 'stop loss closed the trade');
  assert.ok(S.log.some(l => /Stop loss/.test(l.msg)));
  assert.equal(S.account.positions['TEST|MIS'].qty, 0);
});

test('acts once per candle (no duplicate orders on repeated ticks)', async () => {
  const S = R.blankState(1000000);
  FEED = feed([100, 99, 98, 97, 96, 95, 94, 93, 94, 96, 98, 100, 102, 104]);
  S.bots.push(R.newBot({ sym: 'TEST', tf: '5m', strategy: 'ema_cross', params: { fast: 3, slow: 6 }, cfg: { product: 'MIS' } }));
  for (let i = 1; i < FEED.length; i++) for (let k = 0; k < 4; k++) { NOW = FEED[i].t + 1000 + k * 60e3; await R.tick(S); }
  assert.equal(S.account.orders.filter(o => o.status === 'COMPLETE').length, 1);
});

test('MIS position is squared off at the cut-off time', async () => {
  const S = R.blankState(1000000);
  FEED = feed([100, 99, 98, 97, 96, 95, 94, 93, 94, 96, 98, 100, 101, 102, 103], 14, 0);
  S.bots.push(R.newBot({ sym: 'TEST', tf: '5m', strategy: 'ema_cross', params: { fast: 3, slow: 6 }, cfg: { product: 'MIS', squareOff: '15:00', noEntryAfter: '14:59' } }));
  for (let i = 1; i < FEED.length; i++) { NOW = FEED[i].t + 1000; await R.tick(S); }
  const bot = S.bots[0];
  assert.equal(bot.pos, null); assert.ok(S.log.some(l => /Square-off/.test(l.msg)));
});

test('daily loss limit trips the kill switch and pauses bots', async () => {
  const S = R.blankState(100000); S.settings.maxDailyLoss = 500; S.settings.maxPosPct = 100;
  FEED = feed([100, 99, 98, 97, 96, 95, 94, 93, 94, 96, 98, 100, 102, 104, 90, 85, 80, 80]);
  S.bots.push(R.newBot({ sym: 'TEST', tf: '5m', strategy: 'ema_cross', params: { fast: 3, slow: 6 }, cfg: { capital: 100000, product: 'CNC' } }));
  for (let i = 1; i < FEED.length; i++) { NOW = FEED[i].t + 1000; await R.tick(S); }
  assert.ok(S.killed, 'kill switch on'); assert.equal(S.bots[0].status, 'paused'); assert.equal(S.bots[0].pos, null);
});

test('risk: max open positions blocks new entries', async () => {
  const S = R.blankState(1000000); S.settings.maxOpenPositions = 1;
  E.placeOrder(S.account, { sym: 'OTHER', side: 'BUY', qty: 1, ltp: 100 });
  FEED = feed([100, 99, 98, 97, 96, 95, 94, 93, 94, 96, 98, 100, 102, 104]);
  S.bots.push(R.newBot({ sym: 'TEST', tf: '5m', strategy: 'ema_cross', params: { fast: 3, slow: 6 }, cfg: { product: 'MIS' } }));
  for (let i = 1; i < FEED.length; i++) { NOW = FEED[i].t + 1000; await R.tick(S); }
  assert.equal(S.bots[0].pos, null); assert.ok(S.log.some(l => /max 1 open positions/.test(l.msg)));
});

test.after(() => { Date.now = realNow; });
