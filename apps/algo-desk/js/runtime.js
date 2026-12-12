// AlgoDesk live runtime: runs deployed bots against live candles on the paper account, fills resting orders,
// enforces risk limits (daily loss kill switch, max open positions, per-position size) and keeps an audit log.
// Bots decide ONLY on closed candles and act at the current price, mirroring the backtester's "signal at close,
// fill at next open". It runs while the app is open (a phone OS stops background web code).
(function (root) {
  'use strict';
  const E = root.Engine, D = root.Data, U = root.Universe;
  const today = () => E.dayKey(Date.now());
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function blankState(capital = 1000000) {
    return {
      v: 1,
      settings: { theme: 'dark', capital, maxDailyLoss: Math.round(capital * 0.02), maxOpenPositions: 5, maxPosPct: 25, slippageBps: 5, wakeLock: false, pollSec: 20,
        watchlist: ['^NSEI', '^NSEBANK', 'RELIANCE', 'HDFCBANK', 'ICICIBANK', 'INFY', 'TCS', 'SBIN', 'BHARTIARTL', 'ITC', 'LT', 'TATASTEEL', 'BAJFINANCE', 'M&M'] },
      account: E.newAccount(capital), bots: [], presets: [], log: [], equityHist: [], day: null, killed: null, ltps: {},
    };
  }
  function log(S, level, msg, extra) { S.log.unshift({ t: Date.now(), level, msg, ...extra }); if (S.log.length > 400) S.log.length = 400; }

  function newBot(o) {
    return { id: 'B' + uid(), name: o.name || `${E.STRATEGIES[o.strategy].name} · ${U.display(o.sym)}`, sym: o.sym, tf: o.tf, strategy: o.strategy, params: o.params || {}, rules: o.rules || null,
      cfg: Object.assign({ capital: 100000, product: 'CNC', direction: 'long', sizing: { mode: 'pct', value: 100 }, sl: 0, tp: 0, trail: 0, atrStop: 0, squareOff: '15:15', noEntryAfter: '15:00', leverage: 5 }, o.cfg || {}),
      status: 'running', createdAt: Date.now(), lastBarT: null, lastCheck: null, lastAction: null, pos: null, stats: { trades: 0, wins: 0, pnl: 0, charges: 0 }, err: null };
  }

  /* ---------------- accounting helpers ---------------- */
  function equityNow(S) { return E.accountValue(S.account, S.ltps).equity; }
  function rollDay(S) {
    const k = today();
    if (!S.day || S.day.k !== k) { S.day = { k, start: equityNow(S) }; if (S.killed && S.killed.k !== k) { S.killed = null; log(S, 'info', 'New trading day: kill switch reset'); } }
    const v = equityNow(S), h = S.equityHist, last = h[h.length - 1];
    if (last && last.d === k) last.v = v; else h.push({ d: k, v }); if (h.length > 1500) h.splice(0, h.length - 1500);
  }
  const dayPnl = S => equityNow(S) - (S.day?.start ?? equityNow(S));
  const openPositions = S => Object.values(S.account.positions).filter(p => p.qty).length;

  /* ---------------- orders for bots ---------------- */
  function enter(S, bot, side, ltp, atrVal, why) {
    const st = S.settings, cfg = bot.cfg;
    if (S.killed) return log(S, 'warn', `${bot.name}: entry skipped, kill switch is on`, { botId: bot.id });
    if (openPositions(S) >= st.maxOpenPositions) return log(S, 'warn', `${bot.name}: entry skipped, max ${st.maxOpenPositions} open positions`, { botId: bot.id });
    if (side === -1 && cfg.product !== 'MIS') return;
    const mis = cfg.product === 'MIS';
    if (mis && E.minuteOfDay(Date.now()) >= E.hm(cfg.noEntryAfter)) return log(S, 'info', `${bot.name}: signal after ${cfg.noEntryAfter}, no new intraday entry`, { botId: bot.id });
    const funds = E.availableFunds(S.account) / (mis ? 0.2 : 1);   // buying power
    const alloc = Math.min(cfg.capital, equityNow(S) * st.maxPosPct / 100 * (mis ? (cfg.leverage || 5) : 1));
    // size on the worst-case fill price (slippage) plus ~0.15% headroom for charges, so a 100% allocation still fits the funds
    const px = ltp * (1 + st.slippageBps / 1e4) * 1.0015;
    const qty = Math.min(E.sizeQty(cfg, Math.min(cfg.capital, equityNow(S)), Math.min(cfg.capital, funds), px, atrVal), Math.floor(Math.min(alloc, funds) / px));
    if (qty < 1) return log(S, 'warn', `${bot.name}: not enough funds for 1 share at ₹${ltp.toFixed(2)}`, { botId: bot.id });
    const o = E.placeOrder(S.account, { sym: bot.sym, side: side === 1 ? 'BUY' : 'SELL', qty, ltp, product: cfg.product, botId: bot.id, tag: 'Bot entry · ' + why, slippageBps: st.slippageBps });
    if (o.status !== 'COMPLETE') return log(S, 'error', `${bot.name}: order rejected (${o.note})`, { botId: bot.id });
    const fp = o.fillPx, dist = cfg.atrStop > 0 && atrVal ? atrVal * cfg.atrStop : cfg.sl > 0 ? fp * cfg.sl / 100 : 0;
    bot.pos = { side, qty, entry: fp, t: Date.now(), stop: dist ? fp - side * dist : null, target: cfg.tp > 0 ? fp * (1 + side * cfg.tp / 100) : null, peak: fp, chIn: o.charges, orderId: o.id };
    bot.lastAction = { t: Date.now(), text: `${side === 1 ? 'BUY' : 'SHORT'} ${qty} @ ₹${fp.toFixed(2)}` };
    log(S, 'trade', `${bot.name}: ${side === 1 ? 'BOUGHT' : 'SHORTED'} ${qty} ${U.display(bot.sym)} @ ₹${fp.toFixed(2)} (${why})`, { botId: bot.id });
    return o;
  }
  function exit(S, bot, ltp, why) {
    const p = bot.pos; if (!p) return;
    const o = E.placeOrder(S.account, { sym: bot.sym, side: p.side === 1 ? 'SELL' : 'BUY', qty: p.qty, ltp, product: bot.cfg.product, botId: bot.id, tag: 'Bot exit · ' + why, slippageBps: S.settings.slippageBps });
    if (o.status !== 'COMPLETE') { log(S, 'error', `${bot.name}: exit rejected (${o.note})`, { botId: bot.id }); return; }
    const net = (o.fillPx - p.entry) * p.qty * p.side - p.chIn - o.charges;
    bot.stats.trades++; if (net > 0) bot.stats.wins++; bot.stats.pnl += net; bot.stats.charges += p.chIn + o.charges;
    bot.lastAction = { t: Date.now(), text: `EXIT ${p.qty} @ ₹${o.fillPx.toFixed(2)} · ${net >= 0 ? '+' : ''}₹${net.toFixed(0)}` };
    log(S, 'trade', `${bot.name}: EXITED ${p.qty} ${U.display(bot.sym)} @ ₹${o.fillPx.toFixed(2)} (${why}) · net ${net >= 0 ? '+' : '−'}₹${Math.abs(net).toFixed(0)}`, { botId: bot.id, pnl: net });
    bot.pos = null;
    return net;
  }

  /* ---------------- the tick ---------------- */
  // One pass over every running bot plus price updates for open orders / positions. Returns { changed, events }.
  let busy = false;
  async function tick(S, { force = false } = {}) {
    if (busy) return { changed: false }; busy = true;
    const mkt = D.marketState(), events = [];
    try {
      const bots = S.bots.filter(b => b.status === 'running');
      const symsTf = new Map();
      for (const b of bots) symsTf.set(b.sym + '|' + b.tf, { sym: b.sym, tf: b.tf });
      const extra = new Set([...S.account.orders.filter(o => o.status === 'OPEN').map(o => o.sym), ...Object.values(S.account.positions).filter(p => p.qty).map(p => p.sym)]);
      for (const { sym } of symsTf.values()) extra.delete(sym);
      if (!mkt.open && !force) { rollDay(S); return { changed: false, idle: true }; }
      const data = {};
      await Promise.all([...symsTf.values()].map(async ({ sym, tf }) => { try { data[sym + '|' + tf] = await D.candles(sym, tf, { maxAgeMs: 15e3 }); } catch (e) { data[sym + '|' + tf] = { err: e.message }; } }));
      await Promise.all([...extra].map(async sym => { try { const r = await D.candles(sym, '5m', { maxAgeMs: 15e3 }); S.ltps[sym] = r.cs.at(-1).c; } catch (e) { /* keep old */ } }));
      for (const r of Object.entries(data)) { const [sym] = r[0].split('|'); if (r[1].cs?.length) S.ltps[sym] = r[1].cs.at(-1).c; }
      // resting LIMIT / SL orders
      for (const sym of new Set(S.account.orders.filter(o => o.status === 'OPEN').map(o => o.sym))) {
        if (S.ltps[sym] == null) continue;
        for (const o of E.onPrice(S.account, sym, S.ltps[sym], Date.now(), S.settings.slippageBps)) { log(S, 'trade', `Order ${o.id} filled: ${o.side} ${o.qty} ${U.display(sym)} @ ₹${o.fillPx.toFixed(2)}`); events.push({ type: 'fill', o }); }
      }
      rollDay(S);
      for (const bot of bots) {
        const r = data[bot.sym + '|' + bot.tf]; bot.lastCheck = Date.now();
        if (!r || r.err || !r.cs?.length) { bot.err = r?.err || 'No data'; continue; }
        if (r.stale) { bot.err = 'Using saved data, no live feed'; continue; }
        bot.err = null;
        const ltp = r.cs.at(-1).c, cfg = bot.cfg, p = bot.pos;
        // stops / targets / trailing on the live price
        if (p) {
          p.peak = p.side === 1 ? Math.max(p.peak, ltp) : Math.min(p.peak, ltp);
          if (cfg.trail > 0) { const ts = p.peak * (1 - p.side * cfg.trail / 100); if (p.stop == null || (p.side === 1 ? ts > p.stop : ts < p.stop)) { p.stop = ts; p.trailed = true; } }
          if (p.stop != null && (p.side === 1 ? ltp <= p.stop : ltp >= p.stop)) { exit(S, bot, ltp, p.trailed ? 'Trailing stop' : 'Stop loss'); events.push({ type: 'exit', bot }); }
          else if (p.target != null && (p.side === 1 ? ltp >= p.target : ltp <= p.target)) { exit(S, bot, ltp, 'Target'); events.push({ type: 'exit', bot }); }
        }
        if (bot.pos && cfg.product === 'MIS' && E.minuteOfDay(Date.now()) >= E.hm(cfg.squareOff)) { exit(S, bot, ltp, 'Square-off ' + cfg.squareOff); events.push({ type: 'exit', bot }); }
        // strategy decision on the newest CLOSED candle, once per candle
        const closed = r.closed, last = closed.at(-1); if (!last || last.t === bot.lastBarT) continue;
        const ms = U.TF[bot.tf].ms, fresh = bot.tf === '1d' ? Date.now() - last.t < 4 * 86400e3 : Date.now() - (last.t + ms) < 2 * ms;
        const first = bot.lastBarT == null; bot.lastBarT = last.t;
        if (!fresh) { log(S, 'info', `${bot.name}: latest candle is old (market closed?), waiting for new candles`, { botId: bot.id }); continue; }
        const d = E.decide(closed, bot.strategy, bot.params, cfg, bot.pos ? bot.pos.side : 0, bot.rules);
        if (first && d.action !== 'HOLD') log(S, 'info', `${bot.name}: armed on a candle that already has a ${d.action} signal: acting on it`, { botId: bot.id });
        const atrVal = cfg.atrStop > 0 || cfg.sizing?.mode === 'risk' ? E.atr(closed.slice(-60), 14).at(-1) : null;
        if (d.action === 'EXIT') { exit(S, bot, ltp, 'Signal'); events.push({ type: 'exit', bot }); if (d.reverse) enter(S, bot, d.reverse, ltp, atrVal, 'Reversal signal'); }
        else if (d.action === 'BUY') { if (enter(S, bot, 1, ltp, atrVal, 'Signal')) events.push({ type: 'entry', bot }); }
        else if (d.action === 'SHORT') { if (enter(S, bot, -1, ltp, atrVal, 'Signal')) events.push({ type: 'entry', bot }); }
      }
      // kill switch: daily loss limit
      const lossLim = S.settings.maxDailyLoss;
      if (!S.killed && lossLim > 0 && dayPnl(S) <= -lossLim) { killAll(S, `Daily loss limit −₹${lossLim.toLocaleString('en-IN')} hit`); events.push({ type: 'kill' }); }
      rollDay(S);
      return { changed: true, events };
    } finally { busy = false; }
  }
  function killAll(S, why) {
    S.killed = { k: today(), t: Date.now(), why };
    for (const b of S.bots) { if (b.pos) exit(S, b, S.ltps[b.sym] ?? b.pos.entry, 'Kill switch'); if (b.status === 'running') b.status = 'paused'; }
    log(S, 'error', 'KILL SWITCH: ' + why + '. All bots paused and their positions closed.');
  }
  function resetAccount(S, capital) { S.account = E.newAccount(capital); S.settings.capital = capital; S.equityHist = []; S.day = null; S.killed = null; for (const b of S.bots) { b.pos = null; b.stats = { trades: 0, wins: 0, pnl: 0, charges: 0 }; } log(S, 'info', `Paper account reset to ₹${capital.toLocaleString('en-IN')}`); }

  root.Runtime = { blankState, newBot, tick, enter, exit, killAll, resetAccount, log, equityNow, dayPnl, rollDay, openPositions };
})(typeof window !== 'undefined' ? window : globalThis);
