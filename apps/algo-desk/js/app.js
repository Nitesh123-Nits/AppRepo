// AlgoDesk UI. State (paper account, bots, settings, presets, log) lives in IndexedDB on the device.
(function () {
  'use strict';
  const E = Engine, D = Data, U = Universe, R = Runtime, C = Charts;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (x, d = 2) => x == null || !isFinite(x) ? '—' : Number(x).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
  const inr = (x, d = 0) => x == null || !isFinite(x) ? '—' : (x < 0 ? '−₹' : '₹') + nf(Math.abs(x), d);
  const sInr = (x, d = 0) => x == null || !isFinite(x) ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + '₹' + nf(Math.abs(x), d);
  const pct = (x, d = 2) => x == null || !isFinite(x) ? '—' : (x > 0 ? '+' : '') + x.toFixed(d) + '%';
  const cls = x => x == null || !isFinite(x) || Math.abs(x) < 1e-9 ? '' : x > 0 ? 'up' : 'down';
  const ago = t => { if (!t) return '—'; const s = (Date.now() - t) / 1000; return s < 60 ? Math.max(1, Math.round(s)) + 's ago' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago'; };
  const hhmm = t => new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
  const dt = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  const name = s => s.startsWith('CSV:') ? 'Imported: ' + s.slice(4) : s === 'DEMO' ? 'Demo data (synthetic)' : U.NAMES[s] || U.NAMES[s.replace(/\.NS$/i, '')] || s;
  const disp = s => s.startsWith('CSV:') ? s.slice(4) : U.display(s);
  const I = {
    markets: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/></svg>',
    lab: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7 15h10"/></svg>',
    scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    bots: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M8 2h8M9 14h.01M15 14h.01M9 17h6"/></svg>',
    port: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M8 6V4h8v2M3 12h18"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>',
    book: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6.5A2.5 2.5 0 0 0 4 21.5v-2z"/><path d="M8 7h8M8 11h6"/></svg>',
  };

  /* ---------------- state ---------------- */
  let S = null, tab = 'markets', saveT = null, loopT = null, wake = null, lastTick = null;
  const ui = { sym: null, symTf: '15m', symStrat: 'supertrend', quotes: {}, editWl: false, lab: null, scan: null, portTab: 'orders', charts: [] };
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => D.KV.set('state', S), 300); };
  function toast(msg, ms = 2400) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), ms); }
  const buzz = p => { try { navigator.vibrate?.(p); } catch (e) { /* no vibration */ } };
  function destroyCharts() { ui.charts.forEach(c => c.destroy?.()); ui.charts = []; }

  /* ---------------- sheet ---------------- */
  function sheet(html, mount) {
    $('#sheet').innerHTML = '<div class="grab"></div>' + html; $('#sheet').hidden = false; $('#scrim').hidden = false;
    history.pushState({ sheet: 1 }, ''); mount?.($('#sheet'));
  }
  function closeSheet(fromPop) { if ($('#sheet').hidden) return false; $('#sheet').hidden = true; $('#scrim').hidden = true; $('#sheet').innerHTML = ''; if (!fromPop && history.state?.sheet) history.back(); return true; }
  $('#scrim').onclick = () => closeSheet();
  addEventListener('popstate', () => { if (!closeSheet(true) && tab === 'markets' && ui.sym) { ui.sym = null; render(); } });
  window.Capacitor?.Plugins?.App?.addListener?.('backButton', () => { if (!$('#sheet').hidden) return closeSheet(); if (ui.sym) { ui.sym = null; return render(); } if (tab !== 'markets') return go('markets'); window.Capacitor.Plugins.App.exitApp(); });

  /* ---------------- shell ---------------- */
  function top() {
    const m = D.marketState(), running = S.bots.filter(b => b.status === 'running').length;
    $('#top').innerHTML = `<div class="brand"><div class="logo">A</div>AlgoDesk</div>
      <span class="pill ${m.open ? 'live' : ''}"><span class="dot"></span>${esc(m.label)}</span>
      ${S.killed ? '<span class="pill kill">KILLED</span>' : '<span class="pill paper">PAPER</span>'}
      <span class="grow"></span>
      <button class="icon-btn" id="btnRefresh" aria-label="Refresh">${I.refresh}</button>
      <button class="icon-btn" id="btnSettings" aria-label="Settings">${I.gear}</button>`;
    $('#btnRefresh').onclick = async () => { const b = $('#btnRefresh'); b.classList.add('spin'); try { await runTick(true); ui.quotes = {}; await render(); } finally { b?.classList.remove('spin'); } };
    $('#btnSettings').onclick = openSettings;
    const nav = [['markets', 'Markets', I.markets], ['lab', 'Lab', I.lab], ['scan', 'Scanner', I.scan], ['bots', 'Bots', I.bots], ['port', 'Portfolio', I.port]];
    $('#nav').innerHTML = nav.map(([id, l, ic]) => `<button data-tab="${id}" class="${tab === id ? 'on' : ''}">${ic}${l}${id === 'bots' && running ? `<span class="badge">${running}</span>` : ''}</button>`).join('');
    $$('#nav button').forEach(b => b.onclick = () => go(b.dataset.tab));
  }
  function go(t) { if (t === tab && t === 'markets' && ui.sym) ui.sym = null; tab = t; scrollTo(0, 0); render(); }
  async function render() {
    destroyCharts(); top();
    const v = { markets: ui.sym ? viewSymbol : viewMarkets, lab: viewLab, scan: viewScan, bots: viewBots, port: viewPortfolio }[tab];
    await v($('#main'));
  }
  const mainIs = t => tab === t && $('#sheet').hidden;

  /* ================================================================ MARKETS */
  async function viewMarkets(el) {
    const wl = S.settings.watchlist, idx = wl.filter(s => s.startsWith('^')), stocks = wl.filter(s => !s.startsWith('^'));
    el.innerHTML = `
      ${!D.isNative() ? `<div class="notice info small" style="margin-bottom:12px">Web version: prices are a <b>delayed snapshot</b> refreshed about every 15 min in market hours. The Android app streams live candles for any NSE symbol.</div>` : ''}
      <div class="idx-strip">${idx.map(s => `<div class="card idx" data-sym="${esc(s)}"><div class="n">${esc(name(s))}</div><div class="p num" data-p="${esc(s)}">—</div><div class="small num" data-c="${esc(s)}">&nbsp;</div></div>`).join('')}</div>
      <div class="section-title"><h2>Watchlist</h2><div class="row"><button class="btn sm ghost" id="wlEdit">${ui.editWl ? 'Done' : 'Edit'}</button><button class="btn sm" id="wlAdd">${I.plus}Add</button></div></div>
      <div class="card flush"><ul class="wl">${stocks.map(s => `<li data-sym="${esc(s)}"><div class="grow"><div class="sym">${esc(disp(s))}</div><div class="nm ellipsis">${esc(name(s))}</div></div><span data-sp="${esc(s)}"></span>
        <div class="px"><b class="num" data-p="${esc(s)}">—</b><span class="chg num" data-c="${esc(s)}">…</span></div>${ui.editWl ? `<button class="btn sm danger" data-rm="${esc(s)}">✕</button>` : ''}</li>`).join('') || '<div class="empty"><b>Empty watchlist</b>Add symbols to track them.</div>'}</ul></div>
      <div class="section-title"><h2>Try it</h2></div>
      <button class="card idx" id="goGuide" style="text-align:left;width:100%;margin-bottom:10px;display:flex;gap:12px;align-items:center"><div class="logo" style="width:40px;height:40px;border-radius:11px;flex:none">${I.book}</div><div class="grow"><div class="b">The Complete Guide (PDF)</div><div class="small muted">Every indicator, strategy and screen explained, with buy and sell rules</div></div></button>
      <div class="grid2"><button class="card idx" id="goDemo" style="text-align:left"><div class="b">Demo data</div><div class="small muted">Synthetic candles that work offline</div></button>
      <button class="card idx" id="goCsv" style="text-align:left"><div class="b">Import CSV</div><div class="small muted">Backtest your own OHLC data</div></button></div>`;
    $$('[data-sym]', el).forEach(n => n.onclick = e => { if (e.target.closest('[data-rm]')) return; openSymbol(n.dataset.sym); });
    $$('[data-rm]', el).forEach(b => b.onclick = () => { S.settings.watchlist = S.settings.watchlist.filter(x => x !== b.dataset.rm); save(); render(); });
    $('#wlEdit').onclick = () => { ui.editWl = !ui.editWl; render(); };
    $('#wlAdd').onclick = () => symbolPicker(s => { if (!S.settings.watchlist.includes(s)) { S.settings.watchlist.push(s); save(); } render(); });
    $('#goDemo').onclick = () => openSymbol('DEMO'); $('#goCsv').onclick = importCSV; $('#goGuide').onclick = openGuide;
    paintQuotes(el);
    try { const q = await D.quotes(wl); Object.assign(ui.quotes, q); if (mainIs('markets') && !ui.sym) paintQuotes(el); }
    catch (e) { /* offline */ }
  }
  function paintQuotes(el) {
    for (const [s, q] of Object.entries(ui.quotes)) {
      const ch = q.prev ? (q.ltp / q.prev - 1) * 100 : null;
      $$(`[data-p="${CSS.escape(s)}"]`, el).forEach(n => n.textContent = nf(q.ltp));
      $$(`[data-c="${CSS.escape(s)}"]`, el).forEach(n => { n.textContent = q.prev ? `${sInr(q.ltp - q.prev, 2).replace('₹', '')} (${pct(ch)})` : ''; n.className = n.className.replace(/\b(up|down)\b/g, '') + ' ' + cls(ch); if (n.classList.contains('chg')) n.textContent = pct(ch); });
      $$(`[data-sp="${CSS.escape(s)}"]`, el).forEach(n => n.innerHTML = C.spark(q.spark));
    }
  }
  function symbolPicker(onPick, { includeSpecial = false } = {}) {
    const all = [...U.INDICES, ...U.STOCKS];
    sheet(`<h2>Add a symbol</h2><p class="small muted">${D.isNative() ? 'Any NSE symbol works live (e.g. ZOMATO, IRFC). Add .BO for BSE.' : 'The web version covers these symbols. The Android app loads any NSE symbol.'}</p>
      <input class="inp" id="q" placeholder="Search or type a symbol" autocomplete="off" autocapitalize="characters">
      <div class="search-results card flush" style="margin-top:10px"><ul class="wl" id="res"></ul></div>`, sh => {
      const q = $('#q', sh), res = $('#res', sh);
      const paint = () => {
        const t = q.value.trim().toUpperCase();
        let list = all.filter(([s, n]) => !t || s.includes(t) || n.toUpperCase().includes(t) || U.display(s).includes(t)).slice(0, 40);
        if (includeSpecial) list = [['DEMO', 'Demo data (synthetic)'], ...list];
        const custom = t && /^[A-Z0-9&^.-]{2,20}$/.test(t) && !list.some(([s]) => s === t) && D.isNative();
        res.innerHTML = (custom ? `<li data-s="${esc(t)}"><div class="grow"><div class="sym">${esc(t)}</div><div class="nm">Use this NSE symbol</div></div></li>` : '') +
          list.map(([s, n]) => `<li data-s="${esc(s)}"><div class="grow"><div class="sym">${esc(U.display(s))}</div><div class="nm">${esc(n)}</div></div>${S.settings.watchlist.includes(s) ? '<span class="tag">Added</span>' : ''}</li>`).join('');
        $$('[data-s]', res).forEach(li => li.onclick = () => { closeSheet(); onPick(li.dataset.s); });
      };
      q.oninput = paint; paint(); setTimeout(() => q.focus(), 200);
    });
  }

  /* ---------------- symbol detail ---------------- */
  function openSymbol(sym) { tab = 'markets'; ui.sym = sym; if (sym === 'DEMO' || sym.startsWith('CSV:')) ui.symTf = sym === 'DEMO' ? '15m' : ui.symTf; history.pushState({ sym }, ''); scrollTo(0, 0); render(); }
  async function viewSymbol(el) {
    const sym = ui.sym, tfs = Object.keys(U.TF).filter(tf => D.isNative() || tf !== '1m');
    const special = sym.startsWith('CSV:');
    el.innerHTML = `<div class="row" style="margin-bottom:8px"><button class="icon-btn" id="back">${I.back}</button><div class="grow"><h1 class="ellipsis">${esc(disp(sym))}</h1><div class="small muted ellipsis">${esc(name(sym))}</div></div>
        <div class="right"><div class="b num" id="ltp" style="font-size:20px">—</div><div class="small num" id="chg"></div></div></div>
      ${special ? '' : `<div class="seg" id="tfs">${tfs.map(t => `<button data-tf="${t}" class="${ui.symTf === t ? 'on' : ''}">${U.TF[t].label}</button>`).join('')}</div>`}
      <div class="card flush" style="margin-top:10px"><div class="chart-wrap tall"><canvas id="cv"></canvas><div class="chart-tools"><button id="zin">＋</button><button id="zout">－</button></div></div></div>
      <div class="row" style="margin-top:10px"><label class="f grow"><span>Strategy overlay</span><select class="inp" id="ov">${Object.entries(E.STRATEGIES).filter(([k]) => k !== 'custom').map(([k, s]) => `<option value="${k}" ${ui.symStrat === k ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label></div>
      <div class="card" style="margin-top:10px" id="sigCard"><div class="small muted">Loading candles…</div></div>
      <div class="grid2" style="margin-top:10px"><button class="btn buy" id="bBuy">Buy</button><button class="btn sell" id="bSell">Sell</button></div>
      <div class="grid2" style="margin-top:10px"><button class="btn" id="bBt">${I.lab}Backtest</button><button class="btn primary" id="bBot">${I.bots}Deploy bot</button></div>
      <p class="tiny dim center" id="src" style="margin-top:10px"></p>`;
    $('#back').onclick = () => history.back();
    $$('#tfs button', el).forEach(b => b.onclick = () => { ui.symTf = b.dataset.tf; render(); });
    $('#ov').onchange = e => { ui.symStrat = e.target.value; render(); };
    $('#bBuy').onclick = () => orderTicket({ sym, side: 'BUY' }); $('#bSell').onclick = () => orderTicket({ sym, side: 'SELL' });
    $('#bBt').onclick = () => { labFor(sym, ui.symTf, ui.symStrat); go('lab'); };
    $('#bBot').onclick = () => { labFor(sym, ui.symTf, ui.symStrat); deploySheet(); };
    if (special || sym === 'DEMO') { $('#bBuy').disabled = $('#bSell').disabled = $('#bBot').disabled = true; }
    let r;
    try { r = await D.candles(sym, ui.symTf); } catch (e) { $('#sigCard').innerHTML = `<div class="empty"><b>No data</b>${esc(e.message)}</div>`; return; }
    if (ui.sym !== sym || tab !== 'markets') return;
    const cs = r.cs, q = r.quote || {}, ch = q.prev ? (q.ltp / q.prev - 1) * 100 : null;
    $('#ltp').textContent = nf(q.ltp ?? cs.at(-1).c); $('#chg').innerHTML = q.prev ? `<span class="${cls(ch)}">${sInr(q.ltp - q.prev, 2)} (${pct(ch)})</span>` : '';
    $('#src').textContent = `${r.source} · ${cs.length} candles · times in IST`;
    const sig = E.STRATEGIES[ui.symStrat].run(r.closed, E.defaults(ui.symStrat));
    // mark an exit only after an entry: exit rules such as "close above the middle band" stay true for many bars
    const marks = []; let inPos = false; for (let i = 0; i < r.closed.length; i++) { if (!inPos && sig.long[i]) { inPos = true; marks.push({ i, side: 'BUY', kind: 'entry' }); } else if (inPos && sig.longExit[i]) { inPos = false; marks.push({ i, side: 'SELL', kind: 'exit' }); } }
    const ch1 = C.Candles($('#cv'), { cs, plots: sig.plots || [], osc: sig.osc || [], marks });
    ui.charts.push(ch1); $('#zin').onclick = () => ch1.zoom(1 / 1.3); $('#zout').onclick = () => ch1.zoom(1.3);
    const last = E.lastSignal(r.closed, ui.symStrat, {}, 5), st = E.STRATEGIES[ui.symStrat];
    let bt = null; try { bt = E.backtest(r.closed, ui.symStrat, {}, { capital: 100000, product: ui.symTf === '1d' ? 'CNC' : 'MIS', direction: 'long', slippageBps: S.settings.slippageBps }); } catch (e) { /* too short */ }
    $('#sigCard').innerHTML = `<div class="row between"><div><div class="b">${esc(st.name)}</div><div class="small muted">${esc(st.about)}</div></div></div>
      <div class="row wrap" style="margin-top:10px;gap:8px">${last ? `<span class="tag ${last.type === 'BUY' ? 'buy' : 'sell'}">${last.type} signal ${last.ago ? last.ago + ' bar' + (last.ago > 1 ? 's' : '') + ' ago' : 'on last candle'} @ ${nf(last.px)}</span>` : '<span class="tag">No signal in last 5 candles</span>'}
      ${bt ? `<span class="tag">This chart: ${bt.stats.trades} trades · <span class="${cls(bt.stats.returnPct)}">${pct(bt.stats.returnPct, 1)}</span> · win ${bt.stats.winRate.toFixed(0)}%</span>` : ''}</div>`;
  }

  /* ================================================================ LAB (backtest) */
  function labFor(sym, tf, strategy) {
    const intraday = tf !== '1d';
    ui.lab = Object.assign(ui.lab || {}, { sym, tf, strategy: strategy || 'ema_cross', params: E.defaults(strategy || 'ema_cross'), result: null, opt: null,
      cfg: Object.assign({}, E.DEFAULT_CFG, { capital: 100000, product: intraday ? 'MIS' : 'CNC', direction: 'long', slippageBps: S.settings.slippageBps }) });
    ui.lab.rules = ui.lab.rules || { entry: [{ a: { k: 'rsi', p: [14] }, op: 'xup', b: { k: 'value', v: 30 } }], exit: [{ a: { k: 'rsi', p: [14] }, op: 'gt', b: { k: 'value', v: 60 } }], shortEntry: [], shortExit: [] };
  }
  const tfOptions = sel => Object.keys(U.TF).filter(tf => D.isNative() || tf !== '1m').map(t => `<option value="${t}" ${sel === t ? 'selected' : ''}>${U.TF[t].label}</option>`).join('');
  function paramInputs(id, params) {
    const ps = E.STRATEGIES[id].params; if (!Object.keys(ps).length) return '';
    return `<div class="grid2">${Object.entries(ps).map(([k, p]) => `<label class="f"><span>${esc(p.label)}</span><input class="inp num" type="number" data-param="${k}" value="${params[k] ?? p.def}" min="${p.min}" max="${p.max}" step="${p.step}"></label>`).join('')}</div>`;
  }
  function operandEditor(o, path) {
    const keys = Object.entries(E.OPERANDS);
    return `<div class="opd"><select class="inp" data-op-k="${path}">${keys.map(([k, d]) => `<option value="${k}" ${o.k === k ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}</select>
      <div class="ps">${o.k === 'value' ? `<input class="inp num" type="number" step="any" data-op-v="${path}" value="${o.v ?? 0}">` : E.OPERANDS[o.k].p.map((pp, j) => `<input class="inp num" type="number" step="any" title="${esc(pp[0])}" placeholder="${esc(pp[0])}" data-op-p="${path}" data-j="${j}" value="${(o.p || [])[j] ?? pp[1]}">`).join('')}</div></div>`;
  }
  function rulesEditor(rules) {
    const block = (key, title) => `<div style="margin-top:12px"><div class="row between"><b class="small">${title}</b><button class="btn sm" data-add-rule="${key}">${I.plus}Rule</button></div>
      ${(rules[key] || []).map((r, i) => `<div class="rule">${operandEditor(r.a, key + '.' + i + '.a')}<select class="inp" data-rule-op="${key}.${i}">${Object.entries(E.OPS).map(([k, l]) => `<option value="${k}" ${r.op === k ? 'selected' : ''}>${l}</option>`).join('')}</select>${operandEditor(r.b, key + '.' + i + '.b')}<button class="x" data-del-rule="${key}.${i}" aria-label="Remove">×</button></div>`).join('') || '<div class="tiny dim" style="margin-top:6px">No rules (never fires)</div>'}</div>`;
    return `<div class="notice info tiny">All rules in a group must be true on a closed candle. Entries fill at the next candle's open.</div>${block('entry', 'Long entry when ALL')}${block('exit', 'Long exit when ALL')}${block('shortEntry', 'Short entry (MIS only)')}${block('shortExit', 'Short exit')}`;
  }
  function bindRules(el, L, rerender) {
    const getR = path => { const [g, i] = path.split('.'); return L.rules[g][+i]; };
    $$('[data-add-rule]', el).forEach(b => b.onclick = () => { L.rules[b.dataset.addRule].push({ a: { k: 'close', p: [] }, op: 'gt', b: { k: 'sma', p: [20] } }); rerender(); });
    $$('[data-del-rule]', el).forEach(b => b.onclick = () => { const [g, i] = b.dataset.delRule.split('.'); L.rules[g].splice(+i, 1); rerender(); });
    $$('[data-rule-op]', el).forEach(s => s.onchange = () => { getR(s.dataset.ruleOp).op = s.value; });
    $$('[data-op-k]', el).forEach(s => s.onchange = () => { const [g, i, side] = s.dataset.opK.split('.'); const k = s.value; L.rules[g][+i][side] = { k, p: E.OPERANDS[k].p.map(p => p[1]), v: k === 'value' ? 50 : undefined }; rerender(); });
    $$('[data-op-v]', el).forEach(n => n.onchange = () => { const [g, i, side] = n.dataset.opV.split('.'); L.rules[g][+i][side].v = +n.value; });
    $$('[data-op-p]', el).forEach(n => n.onchange = () => { const [g, i, side] = n.dataset.opP.split('.'); const o = L.rules[g][+i][side]; o.p = o.p || []; o.p[+n.dataset.j] = +n.value; });
  }
  function cfgEditor(c, mis) {
    const sz = c.sizing || { mode: 'pct', value: 100 };
    return `<div class="grid2">
      <label class="f"><span>Capital (₹)</span><input class="inp num" type="number" data-cfg="capital" value="${c.capital}" min="1000" step="1000"></label>
      <label class="f"><span>Product</span><select class="inp" data-cfg="product"><option value="CNC" ${c.product === 'CNC' ? 'selected' : ''}>CNC · delivery</option><option value="MIS" ${c.product === 'MIS' ? 'selected' : ''}>MIS · intraday</option></select></label>
      <label class="f"><span>Direction</span><select class="inp" data-cfg="direction"><option value="long" ${c.direction === 'long' ? 'selected' : ''}>Long only</option>${mis ? `<option value="both" ${c.direction === 'both' ? 'selected' : ''}>Long + short</option><option value="short" ${c.direction === 'short' ? 'selected' : ''}>Short only</option>` : ''}</select></label>
      <label class="f"><span>Position size</span><div class="row" style="gap:6px"><select class="inp" data-sz="mode" style="width:52%"><option value="pct" ${sz.mode === 'pct' ? 'selected' : ''}>% capital</option><option value="risk" ${sz.mode === 'risk' ? 'selected' : ''}>% risk</option><option value="qty" ${sz.mode === 'qty' ? 'selected' : ''}>Fixed qty</option></select><input class="inp num" type="number" data-sz="value" value="${sz.value}" step="any"></div></label>
      <label class="f"><span>Stop loss %</span><input class="inp num" type="number" data-cfg="sl" value="${c.sl}" step="0.1" min="0"></label>
      <label class="f"><span>Target %</span><input class="inp num" type="number" data-cfg="tp" value="${c.tp}" step="0.1" min="0"></label>
      <label class="f"><span>Trailing stop %</span><input class="inp num" type="number" data-cfg="trail" value="${c.trail}" step="0.1" min="0"></label>
      <label class="f"><span>ATR stop (× ATR14)</span><input class="inp num" type="number" data-cfg="atrStop" value="${c.atrStop}" step="0.25" min="0"></label>
      ${mis ? `<label class="f"><span>No entry after</span><input class="inp" type="time" data-cfg="noEntryAfter" value="${c.noEntryAfter}"></label>
      <label class="f"><span>Square-off at</span><input class="inp" type="time" data-cfg="squareOff" value="${c.squareOff}"></label>
      <label class="f"><span>Max trades / day</span><input class="inp num" type="number" data-cfg="maxTradesPerDay" value="${c.maxTradesPerDay || 0}" min="0"></label>
      <label class="f"><span>MIS leverage (×)</span><input class="inp num" type="number" data-cfg="leverage" value="${c.leverage || 5}" min="1" max="5"></label>` : ''}
      <label class="f"><span>Slippage (bps)</span><input class="inp num" type="number" data-cfg="slippageBps" value="${c.slippageBps}" min="0" step="1"></label>
      <label class="f"><span>Zerodha charges</span><select class="inp" data-cfg="costs"><option value="1" ${c.costs ? 'selected' : ''}>Included</option><option value="0" ${!c.costs ? 'selected' : ''}>Ignore</option></select></label>
    </div>`;
  }
  function readForm(el, L) {
    $$('[data-param]', el).forEach(n => { L.params[n.dataset.param] = +n.value; });
    $$('[data-cfg]', el).forEach(n => { const k = n.dataset.cfg; L.cfg[k] = k === 'product' || k === 'direction' || k === 'noEntryAfter' || k === 'squareOff' ? n.value : k === 'costs' ? n.value === '1' : +n.value; });
    const m = $('[data-sz="mode"]', el), v = $('[data-sz="value"]', el); if (m) L.cfg.sizing = { mode: m.value, value: +v.value };
    if (L.cfg.product === 'CNC') L.cfg.direction = 'long';
  }
  async function viewLab(el) {
    if (!ui.lab) labFor(S.settings.watchlist.find(s => !s.startsWith('^')) || 'RELIANCE', '1d', 'ema_cross');
    const L = ui.lab, st = E.STRATEGIES[L.strategy], mis = L.cfg.product === 'MIS';
    el.innerHTML = `<h1>Strategy Lab</h1><p class="small muted" style="margin:0 0 12px">Backtest on real NSE candles with Zerodha charges, slippage, stops and intraday square-off. Signals act on the next candle's open, so there's no look-ahead. <a href="#" id="labGuide">New to this? Read the guide</a></p>
      <div class="card stack">
        <div class="grid2"><label class="f"><span>Symbol</span><button class="inp" id="lSym" style="text-align:left">${esc(disp(L.sym))}</button></label>
        <label class="f"><span>Timeframe</span><select class="inp" id="lTf" ${L.sym.startsWith('CSV:') ? 'disabled' : ''}>${tfOptions(L.tf)}</select></label></div>
        <div><h3 style="margin-top:4px">Strategy</h3><div class="strat-grid">${Object.entries(E.STRATEGIES).map(([k, s]) => `<button class="strat ${L.strategy === k ? 'on' : ''}" data-st="${k}"><b>${esc(s.name)}</b><small>${esc(s.tag)}${s.tf !== 'any' ? ' · ' + s.tf : ''}</small></button>`).join('')}</div>
        <p class="small muted" style="margin:10px 0 0">${esc(st.about)}</p></div>
        ${L.strategy === 'custom' ? `<div id="rules">${rulesEditor(L.rules)}</div>` : paramInputs(L.strategy, L.params)}
        <details class="more" ${L.openCfg ? 'open' : ''} id="cfgD"><summary>Risk, sizing & costs</summary><div class="body">${cfgEditor(L.cfg, mis)}</div></details>
        ${S.presets.length ? `<div class="row wrap" style="gap:6px"><span class="tiny muted">Presets:</span>${S.presets.map((p, i) => `<button class="chip" data-preset="${i}">${esc(p.name)}</button>`).join('')}</div>` : ''}
        <div class="grid3"><button class="btn primary" id="run">${I.play}Run</button><button class="btn" id="opt" ${L.strategy === 'custom' ? 'disabled' : ''}>Optimize</button><button class="btn" id="savep">Save</button></div>
      </div>
      <div id="res"></div>`;
    $('#labGuide').onclick = e => { e.preventDefault(); openGuide(); };
    $('#lSym').onclick = () => symbolPicker(s => { L.sym = s; L.result = null; if (s === 'DEMO' && L.tf === '1m') L.tf = '15m'; render(); }, { includeSpecial: true });
    $('#lTf').onchange = e => { readForm(el, L); L.tf = e.target.value; const intra = L.tf !== '1d'; L.cfg.product = intra ? 'MIS' : 'CNC'; L.result = null; render(); };
    $$('[data-st]', el).forEach(b => b.onclick = () => { readForm(el, L); L.strategy = b.dataset.st; L.params = E.defaults(L.strategy); L.result = null; L.opt = null; render(); });
    $('[data-cfg="product"]', el).onchange = () => { readForm(el, L); L.openCfg = true; render(); };
    $('#cfgD').ontoggle = e => { L.openCfg = e.target.open; };
    if (L.strategy === 'custom') bindRules(el, L, () => { readForm(el, L); render(); });
    $$('[data-preset]', el).forEach(b => b.onclick = () => { const p = S.presets[+b.dataset.preset]; Object.assign(L, JSON.parse(JSON.stringify({ strategy: p.strategy, params: p.params, cfg: p.cfg, rules: p.rules || L.rules, tf: p.tf || L.tf }))); L.result = null; render(); toast('Loaded ' + p.name); });
    $('#run').onclick = () => { readForm(el, L); runBacktest(); };
    $('#opt').onclick = () => { readForm(el, L); optimizerSheet(); };
    $('#savep').onclick = () => { readForm(el, L); const nm = prompt('Preset name', `${st.name} ${U.TF[L.tf].label}`); if (!nm) return; S.presets.unshift({ name: nm.slice(0, 40), strategy: L.strategy, params: { ...L.params }, cfg: JSON.parse(JSON.stringify(L.cfg)), rules: L.strategy === 'custom' ? JSON.parse(JSON.stringify(L.rules)) : null, tf: L.tf }); S.presets = S.presets.slice(0, 20); save(); render(); toast('Preset saved'); };
    if (L.result) paintResult($('#res'), L);
  }
  async function runBacktest() {
    const L = ui.lab, res = $('#res'); res.innerHTML = '<div class="card" style="margin-top:12px"><div class="small muted">Loading candles and running…</div></div>';
    try {
      const r = await D.candles(L.sym, L.tf);
      L.cs = r.closed; L.source = r.source;
      L.result = E.backtest(L.cs, L.strategy, L.params, L.cfg, L.strategy === 'custom' ? L.rules : null);
      if (tab === 'lab') paintResult($('#res'), L);
    } catch (e) { res.innerHTML = `<div class="card" style="margin-top:12px"><div class="empty"><b>Couldn't run</b>${esc(e.message)}</div></div>`; }
  }
  function monthly(equity) {
    const m = new Map(); for (const e of equity) { const k = E.dayKey(e.t).slice(0, 7); if (!m.has(k)) m.set(k, { first: e.v }); m.get(k).last = e.v; }
    const out = []; let prev = null; for (const [k, v] of m) { const base = prev ?? v.first; out.push({ k, r: (v.last / base - 1) * 100 }); prev = v.last; } return out;
  }
  function paintResult(el, L) {
    const r = L.result, s = r.stats, cs = L.cs;
    const bench = cs.map(c => r.cfg.capital * c.c / cs[0].o);
    const mons = monthly(r.equity), years = [...new Set(mons.map(m => m.k.slice(0, 4)))];
    const mk = (l, v, c = '', sub = '') => `<div class="kpi"><span>${l}</span><b class="${c}">${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
    el.innerHTML = `<div class="section-title"><h2>Results</h2><span class="tiny dim">${esc(L.source)} · ${cs.length} candles · ${E.dayKey(cs[0].t)} → ${E.dayKey(cs.at(-1).t)}</span></div>
      <div class="card hero"><div class="row between"><div><div class="small muted">Net P&L after charges</div><div class="big ${cls(s.netPnl)}">${sInr(s.netPnl)}</div><div class="small"><span class="${cls(s.returnPct)}">${pct(s.returnPct)}</span> <span class="muted">vs buy & hold ${pct(s.buyHold)}</span></div></div>
        <div class="right"><div class="small muted">Final</div><div class="b num">${inr(s.end)}</div></div></div>
        ${s.trades === 0 ? '<div class="notice small" style="margin-top:10px">No trades. Try other parameters, a longer timeframe or a different strategy.</div>' : ''}
        ${s.trades > 0 && s.trades < 10 ? '<div class="notice small" style="margin-top:10px">Fewer than 10 trades: too few to trust these numbers.</div>' : ''}</div>
      <div class="kpis" style="margin-top:10px">${mk('CAGR', s.cagr == null ? '—' : pct(s.cagr, 1), cls(s.cagr))}${mk('Max drawdown', pct(s.maxDD, 1), 'down')}${mk('Sharpe', nf(s.sharpe), s.sharpe >= 1 ? 'up' : '')}${mk('Sortino', nf(s.sortino))}
        ${mk('Trades', s.trades)}${mk('Win rate', s.winRate.toFixed(1) + '%')}${mk('Profit factor', isFinite(s.profitFactor) ? nf(s.profitFactor) : '∞', s.profitFactor >= 1.5 ? 'up' : s.profitFactor < 1 ? 'down' : '')}${mk('Expectancy', sInr(s.expectancy), cls(s.expectancy), 'per trade')}
        ${mk('Avg win', inr(s.avgWin), 'up')}${mk('Avg loss', inr(s.avgLoss), 'down')}${mk('Charges paid', inr(s.charges), '', s.netPnl ? Math.abs(s.charges / (Math.abs(s.netPnl) + s.charges) * 100).toFixed(0) + '% of gross' : '')}${mk('Time in market', s.exposure.toFixed(0) + '%', '', 'loss streak ' + s.maxLossStreak)}</div>
      <div class="card flush" style="margin-top:10px"><div class="chart-wrap short"><canvas id="eq"></canvas></div></div>
      <div class="card flush" style="margin-top:10px"><div class="chart-wrap"><canvas id="pc"></canvas><div class="chart-tools"><button id="zin">＋</button><button id="zout">－</button></div></div></div>
      <div class="grid2" style="margin-top:10px"><button class="btn primary" id="dep" ${L.sym === 'DEMO' || L.sym.startsWith('CSV:') ? 'disabled' : ''}>${I.bots}Deploy as bot</button><button class="btn" id="wf">Walk-forward check</button></div>
      ${L.opt ? '<div id="optRes"></div>' : ''}
      ${years.length ? `<div class="section-title"><h2>Monthly returns</h2></div><div class="card flush tbl-wrap"><table class="tbl heat"><tr><th>Year</th>${'JFMAMJJASOND'.split('').map(m => `<th>${m}</th>`).join('')}</tr>
        ${years.map(y => `<tr><td class="b">${y}</td>${Array.from({ length: 12 }, (_, i) => { const m = mons.find(x => x.k === `${y}-${String(i + 1).padStart(2, '0')}`); if (!m) return '<td class="dim">·</td>'; const a = Math.min(1, Math.abs(m.r) / 8); return `<td style="background:color-mix(in srgb, var(${m.r >= 0 ? '--up' : '--down'}) ${Math.round(a * 45)}%, transparent)">${m.r.toFixed(1)}</td>`; }).join('')}</tr>`).join('')}</table></div>` : ''}
      <div class="section-title"><h2>Trades</h2><button class="btn sm" id="csv">Export CSV</button></div>
      <div class="card flush tbl-wrap" style="max-height:420px"><table class="tbl"><tr><th>Entry</th><th>Side</th><th class="right">Qty</th><th class="right">Entry ₹</th><th class="right">Exit ₹</th><th class="right">Net P&L</th><th class="right">%</th><th>Exit</th></tr>
        ${r.trades.slice().reverse().slice(0, 300).map(t => `<tr><td>${dt(t.entryT)}</td><td><span class="tag ${t.side === 'LONG' ? 'buy' : 'sell'}">${t.side}</span></td><td class="right">${t.qty}</td><td class="right">${nf(t.entry)}</td><td class="right">${nf(t.exit)}</td><td class="right ${cls(t.pnl)}">${sInr(t.pnl)}</td><td class="right ${cls(t.pct)}">${pct(t.pct, 1)}</td><td class="muted">${esc(t.exitWhy)}</td></tr>`).join('') || '<tr><td colspan="8" class="center muted">No trades</td></tr>'}</table></div>
      <p class="tiny dim" style="margin-top:10px">Past performance on historical data does not guarantee future results. Backtests assume fills at the next open ± slippage, and cannot model liquidity, gaps between ticks or exchange halts.</p>`;
    ui.charts.push(C.Equity($('#eq'), { equity: r.equity, drawdown: s.drawdown, bench }));
    const pc = C.Candles($('#pc'), { cs, plots: r.sig.plots || [], osc: r.sig.osc || [], marks: r.marks }); ui.charts.push(pc);
    $('#zin').onclick = () => pc.zoom(1 / 1.3); $('#zout').onclick = () => pc.zoom(1.3);
    $('#dep').onclick = deploySheet; $('#wf').onclick = walkForward;
    $('#csv').onclick = () => exportText(`algodesk-trades-${disp(L.sym)}-${L.tf}.csv`, 'Trades CSV', 'entry_time,exit_time,side,qty,entry,exit,gross,charges,net_pnl,pct,exit_reason\n' + r.trades.map(t => [new Date(t.entryT).toISOString(), new Date(t.exitT).toISOString(), t.side, t.qty, t.entry.toFixed(2), t.exit.toFixed(2), t.gross.toFixed(2), t.charges.toFixed(2), t.pnl.toFixed(2), t.pct.toFixed(3), t.exitWhy].join(',')).join('\n'));
    if (L.opt) paintOpt($('#optRes'), L);
  }
  function walkForward() {
    const L = ui.lab, cs = L.cs; if (!cs || cs.length < 200) return toast('Need at least 200 candles');
    const k = 4, seg = Math.floor(cs.length / k), rows = [];
    for (let i = 0; i < k; i++) { try { const r = E.backtest(cs.slice(i * seg, (i + 1) * seg), L.strategy, L.params, L.cfg, L.rules); rows.push({ from: cs[i * seg].t, to: cs[Math.min(cs.length - 1, (i + 1) * seg - 1)].t, s: r.stats }); } catch (e) { /* skip */ } }
    const pos = rows.filter(r => r.s.returnPct > 0).length;
    sheet(`<h2>Walk-forward check</h2><p class="small muted">The same settings on ${k} separate slices of history. A robust strategy makes money in most slices, not just one lucky stretch.</p>
      <div class="card flush tbl-wrap"><table class="tbl"><tr><th>Period</th><th class="right">Return</th><th class="right">Max DD</th><th class="right">Trades</th><th class="right">Win %</th></tr>
      ${rows.map(r => `<tr><td>${E.dayKey(r.from)} → ${E.dayKey(r.to)}</td><td class="right ${cls(r.s.returnPct)}">${pct(r.s.returnPct, 1)}</td><td class="right down">${pct(r.s.maxDD, 1)}</td><td class="right">${r.s.trades}</td><td class="right">${r.s.winRate.toFixed(0)}</td></tr>`).join('')}</table></div>
      <div class="notice ${pos >= 3 ? 'info' : ''} small" style="margin-top:12px">${pos}/${rows.length} slices profitable. ${pos >= 3 ? 'Reasonably consistent.' : 'Inconsistent: results may depend on one market phase.'}</div>`);
  }
  function optimizerSheet() {
    const L = ui.lab, ps = E.STRATEGIES[L.strategy].params;
    L.ranges = L.ranges && L.ranges._s === L.strategy ? L.ranges : Object.assign({ _s: L.strategy }, Object.fromEntries(Object.entries(ps).map(([k, p]) => { const span = (p.max - p.min); const lo = Math.max(p.min, +(p.def - span * 0.2).toFixed(2)), hi = Math.min(p.max, +(p.def + span * 0.2).toFixed(2)); return [k, { min: lo, max: hi, step: Math.max(p.step, +((hi - lo) / 6).toFixed(p.step < 1 ? 2 : 0)) || p.step }]; })));
    sheet(`<h2>Optimizer</h2><p class="small muted">Grid search on the first 70% of candles, then each winner is re-tested on the unseen last 30%. Trust parameters that hold up out of sample, not the top in-sample score.</p>
      <div class="card flush tbl-wrap"><table class="tbl"><tr><th>Parameter</th><th>From</th><th>To</th><th>Step</th></tr>${Object.entries(ps).map(([k, p]) => `<tr><td>${esc(p.label)}</td>${['min', 'max', 'step'].map(f => `<td><input class="inp num" style="height:34px;width:80px" type="number" step="any" data-rg="${k}.${f}" value="${L.ranges[k][f]}"></td>`).join('')}</tr>`).join('')}</table></div>
      <div class="row wrap" style="margin-top:12px"><span class="small muted">Rank by</span><div class="seg" id="met">${[['sharpe', 'Sharpe'], ['return', 'Return'], ['pf', 'Profit factor'], ['calmar', 'Return / DD']].map(([k, l]) => `<button data-m="${k}" class="${(L.metric || 'sharpe') === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="progress" style="margin-top:14px"><i id="pr" style="width:0"></i></div>
      <button class="btn primary block" style="margin-top:12px" id="go">Run optimizer</button>`, sh => {
      $$('#met button', sh).forEach(b => b.onclick = () => { L.metric = b.dataset.m; $$('#met button', sh).forEach(x => x.classList.toggle('on', x === b)); });
      $('#go', sh).onclick = async () => {
        $$('[data-rg]', sh).forEach(n => { const [k, f] = n.dataset.rg.split('.'); L.ranges[k][f] = +n.value; });
        const ranges = Object.fromEntries(Object.entries(L.ranges).filter(([k]) => k !== '_s'));
        const combos = Object.values(ranges).reduce((a, r) => a * Math.max(1, Math.floor((r.max - r.min) / (r.step || 1)) + 1), 1);
        $('#go', sh).disabled = true; $('#go', sh).textContent = `Testing ${Math.min(combos, 600)} combinations…`; $('#pr', sh).style.width = '35%';
        try {
          if (!L.cs) { const r = await D.candles(L.sym, L.tf); L.cs = r.closed; L.source = r.source; }
          await new Promise(r => setTimeout(r, 60));
          L.opt = E.optimize(L.cs, L.strategy, ranges, L.cfg, { metric: L.metric || 'sharpe', minTrades: 3 });
          $('#pr', sh).style.width = '100%';
          if (!L.result) L.result = E.backtest(L.cs, L.strategy, L.params, L.cfg);
          closeSheet(); render(); setTimeout(() => $('#optRes')?.scrollIntoView({ behavior: 'smooth' }), 150);
        } catch (e) { toast(e.message); $('#go', sh).disabled = false; $('#go', sh).textContent = 'Run optimizer'; }
      };
    });
  }
  function paintOpt(el, L) {
    const o = L.opt, ps = E.STRATEGIES[L.strategy].params;
    el.innerHTML = `<div class="section-title"><h2>Optimizer · top ${o.top.length}</h2><span class="tiny dim">${o.tested} tested · ${o.inBars} in / ${o.oosBars} out-of-sample candles</span></div>
      <div class="card flush tbl-wrap"><table class="tbl"><tr>${Object.values(ps).map(p => `<th>${esc(p.label)}</th>`).join('')}<th class="right">In-sample</th><th class="right">Sharpe</th><th class="right">Out-of-sample</th><th class="right">OOS DD</th><th></th></tr>
      ${o.top.map((r, i) => `<tr>${Object.keys(ps).map(k => `<td class="b">${r.p[k]}</td>`).join('')}<td class="right ${cls(r.ins.returnPct)}">${pct(r.ins.returnPct, 1)}</td><td class="right">${nf(r.ins.sharpe)}</td><td class="right ${cls(r.oos?.returnPct)}">${r.oos ? pct(r.oos.returnPct, 1) : '—'}</td><td class="right down">${r.oos ? pct(r.oos.maxDD, 1) : '—'}</td><td><button class="btn sm" data-apply="${i}">Use</button></td></tr>`).join('') || `<tr><td colspan="9" class="center muted">No combination made ≥3 trades</td></tr>`}</table></div>`;
    $$('[data-apply]', el).forEach(b => b.onclick = () => { L.params = { ...L.params, ...o.top[+b.dataset.apply].p }; L.opt = null; runBacktest().then(() => { render(); toast('Parameters applied'); }); });
  }

  /* ---------------- deploy bot ---------------- */
  function deploySheet() {
    const L = ui.lab; if (!L) return;
    if (L.sym === 'DEMO' || L.sym.startsWith('CSV:')) return toast('Bots need a live symbol');
    const st = E.STRATEGIES[L.strategy];
    sheet(`<h2>Deploy paper bot</h2><p class="small muted">The bot watches ${esc(disp(L.sym))} on ${U.TF[L.tf].label} candles and trades the paper account whenever a candle closes with a signal. It runs while AlgoDesk is open${D.isNative() ? '' : ' (and on web uses the delayed snapshot, so live bots work best in the Android app)'}.</p>
      <div class="card tight"><div class="row between"><span class="muted small">Strategy</span><b>${esc(st.name)}</b></div>
      <div class="row between"><span class="muted small">Parameters</span><span class="small">${esc(L.strategy === 'custom' ? (L.rules.entry || []).map(E.describeRule).join(' & ') || '—' : Object.entries(L.params).map(([k, v]) => `${st.params[k]?.label || k} ${v}`).join(', '))}</span></div>
      <div class="row between"><span class="muted small">Product</span><span class="small">${L.cfg.product}${L.cfg.product === 'MIS' ? ' · square-off ' + L.cfg.squareOff : ''} · ${L.cfg.direction}</span></div>
      <div class="row between"><span class="muted small">Risk</span><span class="small">SL ${L.cfg.sl || '—'}% · TP ${L.cfg.tp || '—'}% · trail ${L.cfg.trail || '—'}%${L.cfg.atrStop ? ' · ATR×' + L.cfg.atrStop : ''}</span></div></div>
      <div class="grid2" style="margin-top:12px"><label class="f"><span>Bot name</span><input class="inp" id="bn" value="${esc(st.name + ' · ' + disp(L.sym))}"></label>
      <label class="f"><span>Capital for this bot (₹)</span><input class="inp num" id="bc" type="number" value="${L.cfg.capital}" min="1000" step="1000"></label></div>
      ${!L.cfg.sl && !L.cfg.atrStop && !L.cfg.trail ? '<div class="notice small" style="margin-top:12px">No stop loss set. Consider adding one in Risk, sizing & costs before deploying.</div>' : ''}
      <button class="btn primary block" style="margin-top:14px" id="dGo">Start bot</button>`, sh => {
      $('#dGo', sh).onclick = () => {
        const bot = R.newBot({ name: $('#bn', sh).value.trim() || undefined, sym: L.sym, tf: L.tf, strategy: L.strategy, params: { ...L.params }, rules: L.strategy === 'custom' ? JSON.parse(JSON.stringify(L.rules)) : null, cfg: Object.assign(JSON.parse(JSON.stringify(L.cfg)), { capital: +$('#bc', sh).value || L.cfg.capital }) });
        S.bots.unshift(bot); R.log(S, 'info', `Bot started: ${bot.name} (${U.TF[bot.tf].label})`, { botId: bot.id }); save();
        closeSheet(); tab = 'bots'; render(); toast('Bot is live on paper'); buzz(30); runTick(true);
      };
    });
  }

  /* ================================================================ SCANNER */
  async function viewScan(el) {
    const Sc = ui.scan || (ui.scan = { strategy: 'supertrend', tf: '1d', params: E.defaults('supertrend'), rows: null });
    el.innerHTML = `<h1>Scanner</h1><p class="small muted" style="margin:0 0 12px">Runs a strategy across your watchlist: who has a fresh signal, and how the strategy has done on each stock.</p>
      <div class="card stack"><div class="grid2"><label class="f"><span>Strategy</span><select class="inp" id="sSt">${Object.entries(E.STRATEGIES).filter(([k]) => k !== 'custom').map(([k, s]) => `<option value="${k}" ${Sc.strategy === k ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        <label class="f"><span>Timeframe</span><select class="inp" id="sTf">${tfOptions(Sc.tf)}</select></label></div>
        ${paramInputs(Sc.strategy, Sc.params)}
        <button class="btn primary" id="sGo">${I.scan}Scan ${S.settings.watchlist.length} symbols</button><div class="progress"><i id="sPr" style="width:0"></i></div></div>
      <div id="sRes"></div>`;
    $('#sSt').onchange = e => { Sc.strategy = e.target.value; Sc.params = E.defaults(Sc.strategy); Sc.rows = null; render(); };
    $('#sTf').onchange = e => { Sc.tf = e.target.value; Sc.rows = null; };
    $('#sGo').onclick = async () => {
      $$('[data-param]', el).forEach(n => { Sc.params[n.dataset.param] = +n.value; });
      const syms = S.settings.watchlist, rows = []; $('#sGo').disabled = true; let done = 0;
      const prod = Sc.tf === '1d' ? 'CNC' : 'MIS';
      await Promise.all(syms.map(async sym => {
        try {
          const r = await D.candles(sym, Sc.tf), cs = r.closed;
          const sig = E.lastSignal(cs, Sc.strategy, Sc.params, 3), bt = E.backtest(cs, Sc.strategy, Sc.params, { capital: 100000, product: prod, slippageBps: S.settings.slippageBps });
          rows.push({ sym, sig, s: bt.stats, ltp: r.cs.at(-1).c });
        } catch (e) { rows.push({ sym, err: e.message }); }
        done++; const p = $('#sPr'); if (p) p.style.width = (done / syms.length * 100) + '%';
      }));
      rows.sort((a, b) => (b.sig ? (b.sig.type === 'BUY' ? 3 : 2) - b.sig.ago * 0.1 : 0) - (a.sig ? (a.sig.type === 'BUY' ? 3 : 2) - a.sig.ago * 0.1 : 0) || (b.s?.returnPct ?? -1e9) - (a.s?.returnPct ?? -1e9));
      Sc.rows = rows; Sc.at = Date.now(); if (tab === 'scan') render();
    };
    if (Sc.rows) {
      const n = Sc.rows.filter(r => r.sig).length;
      $('#sRes').innerHTML = `<div class="section-title"><h2>${n} signal${n === 1 ? '' : 's'}</h2><span class="tiny dim">${ago(Sc.at)} · last 3 candles</span></div>
      <div class="card flush tbl-wrap"><table class="tbl"><tr><th>Symbol</th><th>Signal</th><th class="right">LTP</th><th class="right">Backtest</th><th class="right">Win %</th><th class="right">Max DD</th></tr>
      ${Sc.rows.map(r => r.err ? `<tr><td class="b">${esc(disp(r.sym))}</td><td colspan="5" class="muted small">${esc(r.err.slice(0, 60))}</td></tr>` : `<tr class="click" data-sym="${esc(r.sym)}"><td class="b">${esc(disp(r.sym))}</td><td>${r.sig ? `<span class="tag ${r.sig.type === 'BUY' ? 'buy' : 'sell'}">${r.sig.type}${r.sig.ago ? ' · ' + r.sig.ago + ' ago' : ' · now'}</span>` : '<span class="dim">—</span>'}</td><td class="right">${nf(r.ltp)}</td><td class="right ${cls(r.s.returnPct)}">${pct(r.s.returnPct, 1)}</td><td class="right">${r.s.trades ? r.s.winRate.toFixed(0) : '—'}</td><td class="right down">${pct(r.s.maxDD, 1)}</td></tr>`).join('')}</table></div>`;
      $$('[data-sym]', $('#sRes')).forEach(tr => tr.onclick = () => { ui.symStrat = Sc.strategy; ui.symTf = Sc.tf; openSymbol(tr.dataset.sym); });
    }
  }

  /* ================================================================ BOTS */
  function viewBots(el) {
    const m = D.marketState(), run = S.bots.filter(b => b.status === 'running');
    const botPnl = b => b.stats.pnl + (b.pos ? (((S.ltps[b.sym] ?? b.pos.entry) - b.pos.entry) * b.pos.qty * b.pos.side) : 0);
    el.innerHTML = `<h1>Bots</h1>
      <div class="card ${S.killed ? '' : 'hero'}"><div class="row between"><div><div class="small muted">Engine</div><div class="b" style="font-size:17px">${S.killed ? '<span class="down">Kill switch on</span>' : run.length ? `<span class="up">${run.length} bot${run.length > 1 ? 's' : ''} running</span>` : 'Idle'}</div>
        <div class="small muted">${S.killed ? esc(S.killed.why) + ' · resets tomorrow' : m.open ? `Checks every ${S.settings.pollSec}s · last ${ago(lastTick)}` : `${m.label}: bots wait for the market to open (9:15 IST)`}</div></div>
        <div class="right"><div class="small muted">Today</div><div class="b num ${cls(R.dayPnl(S))}">${sInr(R.dayPnl(S))}</div><div class="tiny dim" style="white-space:nowrap">limit −₹${nf(S.settings.maxDailyLoss, 0)}</div></div></div>
        <div class="row wrap" style="margin-top:12px;gap:8px">${S.killed ? '<button class="btn sm" id="unkill">Reset kill switch</button>' : `<button class="btn sm kill-btn" id="kill" ${S.bots.some(b => b.status === 'running' || b.pos) ? '' : 'disabled'}>Kill switch</button>`}
          <button class="btn sm" id="chk">Check now</button>
          <label class="row small" style="gap:8px;margin-left:auto">Keep screen on<span class="switch"><input type="checkbox" id="wl" ${S.settings.wakeLock ? 'checked' : ''}><span></span></span></label></div>
        <div class="tiny dim" style="margin-top:8px">Bots run while the app is open. Keep it open (screen on) during market hours for them to act on every candle.</div></div>
      <div class="section-title"><h2>Your bots</h2><button class="btn sm" id="nb">${I.plus}New</button></div>
      <div class="card flush">${S.bots.map(b => `<div class="bot" data-bot="${b.id}"><div class="row between"><div class="grow"><div class="b ellipsis">${esc(b.name)}</div>
          <div class="meta">${esc(disp(b.sym))} · ${U.TF[b.tf].label} · ${b.cfg.product} · <span class="tag ${b.status === 'running' ? 'run' : b.status === 'paused' ? 'pause' : 'stop'}">${b.status}</span></div></div>
          <div class="right"><div class="b num ${cls(botPnl(b))}">${sInr(botPnl(b))}</div><div class="tiny dim">${b.stats.trades} trades · ${b.stats.trades ? Math.round(b.stats.wins / b.stats.trades * 100) + '% win' : '—'}</div></div></div>
        ${b.pos ? `<div class="pos row between"><span><span class="tag ${b.pos.side === 1 ? 'buy' : 'sell'}">${b.pos.side === 1 ? 'LONG' : 'SHORT'}</span> ${b.pos.qty} @ ${nf(b.pos.entry)}</span><span class="small">LTP ${nf(S.ltps[b.sym])}${b.pos.stop ? ` · SL ${nf(b.pos.stop)}` : ''}${b.pos.target ? ` · TP ${nf(b.pos.target)}` : ''}</span></div>` : ''}
        <div class="row between" style="margin-top:8px"><span class="tiny dim">${b.err ? `<span class="warn">${esc(b.err)}</span>` : b.lastAction ? esc(b.lastAction.text) + ' · ' + ago(b.lastAction.t) : 'Waiting for a signal'}${b.lastCheck ? ' · checked ' + ago(b.lastCheck) : ''}</span>
          <div class="row" style="gap:6px">${b.status === 'running' ? `<button class="btn sm" data-act="pause">Pause</button>` : b.status === 'paused' ? `<button class="btn sm" data-act="resume" ${S.killed ? 'disabled' : ''}>Resume</button>` : ''}
          ${b.pos ? '<button class="btn sm danger" data-act="flat">Exit</button>' : ''}<button class="btn sm ghost" data-act="more">⋯</button></div></div></div>`).join('') || `<div class="empty"><b>No bots yet</b>Backtest a strategy in the Lab, then tap <b>Deploy as bot</b>.</div>`}</div>
      <div class="section-title"><h2>Activity</h2><button class="btn sm ghost" id="clr">Clear</button></div>
      <div class="card flush"><ul class="log">${S.log.slice(0, 150).map(l => `<li><time>${hhmm(l.t)}<br>${new Date(l.t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</time><span class="${l.level}">${esc(l.msg)}</span></li>`).join('') || '<div class="empty small">Nothing yet</div>'}</ul></div>`;
    $('#kill')?.addEventListener('click', () => { if (!confirm('Pause every bot and close their positions at market?')) return; R.killAll(S, 'Manual kill switch'); save(); render(); buzz([60, 40, 60]); });
    $('#unkill')?.addEventListener('click', () => { S.killed = null; R.log(S, 'info', 'Kill switch reset. Resume bots one by one.'); save(); render(); });
    $('#chk').onclick = async () => { $('#chk').disabled = true; await runTick(true); render(); };
    $('#wl').onchange = e => { S.settings.wakeLock = e.target.checked; save(); syncWake(); };
    $('#nb').onclick = () => { toast('Set up and backtest the strategy first'); go('lab'); };
    $('#clr').onclick = () => { S.log = []; save(); render(); };
    $$('[data-bot]', el).forEach(n => {
      const b = S.bots.find(x => x.id === n.dataset.bot);
      $$('[data-act]', n).forEach(btn => btn.onclick = () => {
        const a = btn.dataset.act;
        if (a === 'pause') { b.status = 'paused'; R.log(S, 'info', `${b.name}: paused`, { botId: b.id }); }
        if (a === 'resume') { b.status = 'running'; b.lastBarT = null; R.log(S, 'info', `${b.name}: resumed`, { botId: b.id }); runTick(true); }
        if (a === 'flat') { const ltp = S.ltps[b.sym]; if (!ltp) return toast('No live price yet'); R.exit(S, b, ltp, 'Manual exit'); }
        if (a === 'more') return botMenu(b);
        save(); render();
      });
    });
  }
  function botMenu(b) {
    const st = E.STRATEGIES[b.strategy];
    sheet(`<h2>${esc(b.name)}</h2><div class="card tight small"><div>${esc(st.name)} · ${esc(disp(b.sym))} · ${U.TF[b.tf].label}</div>
      <div class="muted">${esc(b.strategy === 'custom' ? (b.rules?.entry || []).map(E.describeRule).join(' & ') : Object.entries(b.params).map(([k, v]) => `${st.params[k]?.label || k} ${v}`).join(', '))}</div>
      <div class="muted">Capital ₹${nf(b.cfg.capital, 0)} · ${b.cfg.product} · SL ${b.cfg.sl || '—'}% · TP ${b.cfg.tp || '—'}% · trail ${b.cfg.trail || '—'}% · started ${dt(b.createdAt)}</div>
      <div class="muted">Realised ${sInr(b.stats.pnl)} · charges ${inr(b.stats.charges)}</div></div>
      <div class="grid2" style="margin-top:12px"><button class="btn" id="mBt">Open in Lab</button><button class="btn" id="mCh">Chart</button></div>
      <div class="grid2" style="margin-top:10px"><button class="btn" id="mStop" ${b.status === 'stopped' ? 'disabled' : ''}>Stop</button><button class="btn danger" id="mDel">Delete</button></div>
      <div class="section-title"><h2>This bot's log</h2></div><div class="card flush"><ul class="log">${S.log.filter(l => l.botId === b.id).slice(0, 60).map(l => `<li><time>${hhmm(l.t)}</time><span class="${l.level}">${esc(l.msg)}</span></li>`).join('') || '<div class="empty small">Nothing yet</div>'}</ul></div>`, sh => {
      $('#mBt', sh).onclick = () => { closeSheet(); labFor(b.sym, b.tf, b.strategy); Object.assign(ui.lab, { params: { ...b.params }, cfg: JSON.parse(JSON.stringify(b.cfg)), rules: b.rules ? JSON.parse(JSON.stringify(b.rules)) : ui.lab.rules }); go('lab'); };
      $('#mCh', sh).onclick = () => { closeSheet(); ui.symTf = b.tf; ui.symStrat = b.strategy === 'custom' ? ui.symStrat : b.strategy; openSymbol(b.sym); };
      $('#mStop', sh).onclick = () => { if (b.pos && S.ltps[b.sym]) R.exit(S, b, S.ltps[b.sym], 'Bot stopped'); b.status = 'stopped'; R.log(S, 'info', `${b.name}: stopped`, { botId: b.id }); save(); closeSheet(); render(); };
      $('#mDel', sh).onclick = () => { if (b.pos) return toast('Exit its position first'); if (!confirm('Delete this bot?')) return; S.bots = S.bots.filter(x => x !== b); save(); closeSheet(); render(); };
    });
  }

  /* ================================================================ PORTFOLIO */
  function viewPortfolio(el) {
    const acc = S.account, v = E.accountValue(acc, S.ltps), total = v.equity - acc.capital, day = R.dayPnl(S);
    const pos = Object.values(acc.positions).filter(p => p.qty), open = acc.orders.filter(o => o.status === 'OPEN');
    el.innerHTML = `<h1>Portfolio</h1>
      <div class="card hero"><div class="small muted">Paper account value</div><div class="big num">${inr(v.equity)}</div>
        <div class="row wrap small" style="gap:14px;margin-top:4px"><span>Total <b class="${cls(total)}">${sInr(total)} (${pct(total / acc.capital * 100)})</b></span><span>Today <b class="${cls(day)}">${sInr(day)}</b></span></div></div>
      <div class="kpis" style="margin-top:10px"><div class="kpi"><span>Available</span><b>${inr(v.available)}</b></div><div class="kpi"><span>Unrealised</span><b class="${cls(v.unrealized)}">${sInr(v.unrealized)}</b></div>
        <div class="kpi"><span>Realised</span><b class="${cls(acc.realized)}">${sInr(acc.realized)}</b></div><div class="kpi"><span>Charges paid</span><b>${inr(acc.charges)}</b></div></div>
      ${S.equityHist.length > 1 ? '<div class="card flush" style="margin-top:10px"><div class="chart-wrap short"><canvas id="eqh"></canvas></div></div>' : ''}
      <div class="grid2" style="margin-top:10px"><button class="btn primary" id="newO">${I.plus}New order</button><button class="btn" id="exAll" ${pos.length ? '' : 'disabled'}>Exit all</button></div>
      <div class="section-title"><h2>Positions (${pos.length})</h2></div>
      <div class="card flush">${pos.map(p => { const l = S.ltps[p.sym], u = l != null ? (l - p.avg) * p.qty : null; const bot = p.botId && S.bots.find(b => b.id === p.botId); return `<div class="bot"><div class="row between"><div><div class="b">${esc(disp(p.sym))} <span class="tag">${p.product}</span> ${bot ? '<span class="tag run">bot</span>' : ''}</div><div class="meta">${p.qty > 0 ? 'Long' : 'Short'} ${Math.abs(p.qty)} @ ${nf(p.avg)} · LTP ${nf(l)}</div></div>
        <div class="right"><div class="b num ${cls(u)}">${sInr(u)}</div><div class="tiny ${cls(u)}">${l != null ? pct((l / p.avg - 1) * 100 * Math.sign(p.qty)) : ''}</div></div></div>
        <div class="row" style="justify-content:flex-end;margin-top:8px;gap:6px"><button class="btn sm" data-add="${esc(p.sym)}|${p.product}">Add</button><button class="btn sm danger" data-exit="${esc(p.sym)}|${p.product}">Exit</button></div></div>`; }).join('') || '<div class="empty small">No open positions</div>'}</div>
      ${open.length ? `<div class="section-title"><h2>Open orders (${open.length})</h2></div><div class="card flush tbl-wrap"><table class="tbl"><tr><th>Order</th><th>Side</th><th class="right">Qty</th><th>Type</th><th class="right">Price</th><th></th></tr>${open.map(o => `<tr><td>${esc(disp(o.sym))} <span class="tag">${o.product}</span></td><td><span class="tag ${o.side === 'BUY' ? 'buy' : 'sell'}">${o.side}</span></td><td class="right">${o.qty}</td><td>${o.type}</td><td class="right">${nf(o.type === 'SL' ? o.trigger : o.price)}</td><td><button class="btn sm" data-cancel="${o.id}">Cancel</button></td></tr>`).join('')}</table></div>` : ''}
      <div class="section-title"><div class="seg" id="ptab"><button data-p="orders" class="${ui.portTab === 'orders' ? 'on' : ''}">Order book</button><button data-p="fills" class="${ui.portTab === 'fills' ? 'on' : ''}">Trade book</button></div><button class="btn sm ghost" id="reset">Reset account</button></div>
      <div class="card flush tbl-wrap" style="max-height:440px">${ui.portTab === 'orders' ? `<table class="tbl"><tr><th>Time</th><th>Symbol</th><th>Side</th><th class="right">Qty</th><th>Type</th><th class="right">Fill ₹</th><th>Status</th></tr>${acc.orders.slice(0, 200).map(o => `<tr><td>${dt(o.t)}</td><td>${esc(disp(o.sym))}</td><td><span class="tag ${o.side === 'BUY' ? 'buy' : 'sell'}">${o.side}</span></td><td class="right">${o.qty}</td><td>${o.type}</td><td class="right">${nf(o.fillPx)}</td><td class="${o.status === 'REJECTED' ? 'down' : o.status === 'COMPLETE' ? '' : 'muted'}" title="${esc(o.note || o.tag)}">${o.status}${o.note ? ' · ' + esc(o.note.slice(0, 40)) : ''}</td></tr>`).join('') || '<tr><td colspan="7" class="center muted">No orders</td></tr>'}</table>`
        : `<table class="tbl"><tr><th>Time</th><th>Symbol</th><th>Side</th><th class="right">Qty</th><th class="right">Price</th><th class="right">Realised</th><th class="right">Charges</th><th>By</th></tr>${acc.fills.slice(0, 300).map(f => `<tr><td>${dt(f.t)}</td><td>${esc(disp(f.sym))}</td><td><span class="tag ${f.side === 'BUY' ? 'buy' : 'sell'}">${f.side}</span></td><td class="right">${f.qty}</td><td class="right">${nf(f.px)}</td><td class="right ${cls(f.realized)}">${f.realized ? sInr(f.realized) : ''}</td><td class="right">${nf(f.charges)}</td><td class="muted small">${f.botId ? 'bot' : 'you'}</td></tr>`).join('') || '<tr><td colspan="8" class="center muted">No trades</td></tr>'}</table>`}</div>`;
    if (S.equityHist.length > 1) {
      const eq = S.equityHist.map(h => ({ t: Date.parse(h.d), v: h.v })); let pk = -Infinity;
      ui.charts.push(C.Equity($('#eqh'), { equity: eq, drawdown: eq.map(e => { pk = Math.max(pk, e.v); return { t: e.t, v: (e.v / pk - 1) * 100 }; }) }));
    }
    $('#newO').onclick = () => orderTicket({});
    $('#exAll').onclick = () => { if (!confirm('Exit all positions at market?')) return; exitAll(); };
    $$('[data-exit]', el).forEach(b => b.onclick = () => { const p = acc.positions[b.dataset.exit]; orderTicket({ sym: p.sym, side: p.qty > 0 ? 'SELL' : 'BUY', qty: Math.abs(p.qty), product: p.product }); });
    $$('[data-add]', el).forEach(b => b.onclick = () => { const p = acc.positions[b.dataset.add]; orderTicket({ sym: p.sym, side: p.qty > 0 ? 'BUY' : 'SELL', product: p.product }); });
    $$('[data-cancel]', el).forEach(b => b.onclick = () => { E.cancelOrder(acc, b.dataset.cancel); R.log(S, 'info', `Order ${b.dataset.cancel} cancelled`); save(); render(); });
    $$('#ptab button', el).forEach(b => b.onclick = () => { ui.portTab = b.dataset.p; render(); });
    $('#reset').onclick = () => {
      const c = prompt('Reset the paper account. Starting capital (₹):', String(S.settings.capital)); if (c == null) return;
      const cap = Math.round(+c); if (!(cap >= 10000)) return toast('Minimum ₹10,000');
      if (S.bots.some(b => b.pos)) return toast('Exit bot positions first');
      R.resetAccount(S, cap); S.settings.maxDailyLoss = Math.round(cap * 0.02); save(); render(); toast('Account reset');
    };
  }
  async function exitAll() {
    for (const b of S.bots) if (b.pos && S.ltps[b.sym]) R.exit(S, b, S.ltps[b.sym], 'Exit all');
    for (const p of Object.values(S.account.positions).filter(p => p.qty)) {
      let l = S.ltps[p.sym]; if (l == null) { try { l = (await D.candles(p.sym, '5m')).cs.at(-1).c; } catch (e) { continue; } }
      E.placeOrder(S.account, { sym: p.sym, side: p.qty > 0 ? 'SELL' : 'BUY', qty: Math.abs(p.qty), ltp: l, product: p.product, tag: 'Exit all', slippageBps: S.settings.slippageBps });
    }
    R.log(S, 'trade', 'Exited all positions'); save(); render();
  }

  /* ---------------- order ticket ---------------- */
  function orderTicket(o) {
    const st = { sym: o.sym || S.settings.watchlist.find(s => !s.startsWith('^')) || 'RELIANCE', side: o.side || 'BUY', product: o.product || 'CNC', type: 'MARKET', qty: o.qty || 1, price: null, trigger: null, ltp: S.ltps[o.sym] };
    sheet(`<h2>Paper order</h2><div class="row" style="margin-top:8px"><button class="inp grow" id="oSym" style="text-align:left"></button><div class="right"><div class="b num" id="oLtp">—</div><div class="tiny dim">LTP</div></div></div>
      <div class="grid2" style="margin-top:12px"><div class="seg" id="oSide"><button data-v="BUY">Buy</button><button data-v="SELL">Sell</button></div><div class="seg" id="oProd"><button data-v="CNC">CNC</button><button data-v="MIS">MIS</button></div></div>
      <div class="seg" id="oType" style="margin-top:10px"><button data-v="MARKET">Market</button><button data-v="LIMIT">Limit</button><button data-v="SL">Stop (SL-M)</button></div>
      <div class="grid2" style="margin-top:12px"><label class="f"><span>Quantity</span><input class="inp num" id="oQty" type="number" min="1" step="1" value="${st.qty}"></label>
        <label class="f" id="oPxL"><span id="oPxLbl">Price</span><input class="inp num" id="oPx" type="number" step="0.05"></label></div>
      <div class="card tight small" style="margin-top:12px" id="oSum"></div>
      <button class="btn block" style="margin-top:12px" id="oGo">Place</button>`, sh => {
      const paint = () => {
        $('#oSym', sh).textContent = disp(st.sym) + ' · ' + name(st.sym);
        $$('#oSide button', sh).forEach(b => b.classList.toggle('on', b.dataset.v === st.side)); $$('#oProd button', sh).forEach(b => b.classList.toggle('on', b.dataset.v === st.product)); $$('#oType button', sh).forEach(b => b.classList.toggle('on', b.dataset.v === st.type));
        $('#oPxL', sh).style.visibility = st.type === 'MARKET' ? 'hidden' : 'visible'; $('#oPxLbl', sh).textContent = st.type === 'SL' ? 'Trigger price' : 'Limit price';
        $('#oLtp', sh).textContent = nf(st.ltp);
        const qty = Math.floor(+$('#oQty', sh).value || 0), px = st.type === 'MARKET' ? st.ltp : +$('#oPx', sh).value || st.ltp, val = (px || 0) * qty;
        const ch = E.charges(st.side, val, st.product).total, margin = st.product === 'MIS' ? val * 0.2 : val, avail = E.availableFunds(S.account);
        $('#oSum', sh).innerHTML = `<div class="row between"><span class="muted">Order value</span><b>${inr(val, 2)}</b></div><div class="row between"><span class="muted">${st.product === 'MIS' ? 'Margin (5×)' : 'Required'}</span><span>${inr(margin, 2)}</span></div>
          <div class="row between"><span class="muted">Est. charges</span><span>${inr(ch, 2)}</span></div><div class="row between"><span class="muted">Available</span><span class="${margin > avail && st.side === 'BUY' ? 'down' : ''}">${inr(avail, 2)}</span></div>
          ${st.product === 'CNC' && st.side === 'SELL' ? '<div class="tiny dim" style="margin-top:4px">CNC sells only what you hold. Use MIS to short intraday.</div>' : ''}`;
        const go = $('#oGo', sh); go.className = 'btn block ' + (st.side === 'BUY' ? 'buy' : 'sell'); go.textContent = `${st.side === 'BUY' ? 'Buy' : 'Sell'} ${qty || ''} ${disp(st.sym)}`;
      };
      const loadLtp = async () => { try { const r = await D.candles(st.sym, '5m', { maxAgeMs: 15e3 }); st.ltp = r.cs.at(-1).c; S.ltps[st.sym] = st.ltp; if (!$('#oPx', sh).value) $('#oPx', sh).value = st.ltp.toFixed(2); } catch (e) { toast(e.message); } paint(); };
      $('#oSym', sh).onclick = () => { closeSheet(); symbolPicker(s => orderTicket({ ...o, sym: s, side: st.side, product: st.product })); };
      $$('#oSide button', sh).forEach(b => b.onclick = () => { st.side = b.dataset.v; paint(); }); $$('#oProd button', sh).forEach(b => b.onclick = () => { st.product = b.dataset.v; paint(); });
      $$('#oType button', sh).forEach(b => b.onclick = () => { st.type = b.dataset.v; paint(); });
      $('#oQty', sh).oninput = paint; $('#oPx', sh).oninput = paint;
      $('#oGo', sh).onclick = () => {
        if (!st.ltp && st.type === 'MARKET') return toast('Waiting for a price…');
        if (st.type === 'MARKET' && !D.marketState().open && !confirm('Market is closed. Fill this paper order at the last price anyway?')) return;
        const px = +$('#oPx', sh).value;
        const ord = E.placeOrder(S.account, { sym: st.sym, side: st.side, qty: +$('#oQty', sh).value, type: st.type, price: st.type === 'LIMIT' ? px : null, trigger: st.type === 'SL' ? px : null, product: st.product, ltp: st.type === 'MARKET' ? st.ltp : null, tag: 'Manual', slippageBps: S.settings.slippageBps });
        if (ord.status === 'REJECTED') return toast('Rejected: ' + ord.note, 3500);
        if (ord.status === 'OPEN' && st.ltp) E.onPrice(S.account, st.sym, st.ltp, Date.now(), S.settings.slippageBps);
        R.log(S, 'trade', ord.status === 'COMPLETE' ? `You ${st.side === 'BUY' ? 'bought' : 'sold'} ${ord.qty} ${disp(st.sym)} @ ₹${nf(ord.fillPx)} (${st.product})` : `Order ${ord.id} placed: ${st.side} ${ord.qty} ${disp(st.sym)} ${st.type} @ ₹${nf(px)}`);
        save(); closeSheet(); buzz(25); toast(ord.status === 'COMPLETE' ? `Filled @ ₹${nf(ord.fillPx)}` : 'Order placed'); if (tab === 'port') render();
      };
      paint(); loadLtp();
    });
  }

  /* ================================================================ SETTINGS */
  async function openSettings() {
    const st = S.settings, idx = await D.snapshotIndex().catch(() => null);
    sheet(`<h2>Settings</h2>
      <div class="stack" style="margin-top:12px">
      <div class="card tight row between"><span>Theme</span><div class="seg" id="th"><button data-v="dark">Dark</button><button data-v="light">Light</button></div></div>
      <div class="card"><h3>Risk limits (all bots)</h3><div class="grid2">
        <label class="f"><span>Max daily loss (₹)</span><input class="inp num" type="number" data-st="maxDailyLoss" value="${st.maxDailyLoss}" min="0" step="500"></label>
        <label class="f"><span>Max open positions</span><input class="inp num" type="number" data-st="maxOpenPositions" value="${st.maxOpenPositions}" min="1" max="50"></label>
        <label class="f"><span>Max per position (% equity)</span><input class="inp num" type="number" data-st="maxPosPct" value="${st.maxPosPct}" min="1" max="100"></label>
        <label class="f"><span>Slippage (bps)</span><input class="inp num" type="number" data-st="slippageBps" value="${st.slippageBps}" min="0" max="100"></label>
        <label class="f"><span>Bot check interval (s)</span><input class="inp num" type="number" data-st="pollSec" value="${st.pollSec}" min="10" max="300"></label></div>
        <p class="tiny dim" style="margin:8px 0 0">The daily loss limit trips the kill switch: every bot pauses and its positions close.</p></div>
      <div class="card"><h3>Data</h3><div class="small">${D.isNative() ? '<b class="up">Live</b>: candles straight from Yahoo Finance for any NSE/BSE symbol.' : `<b>Snapshot</b>: ${idx ? `${Object.keys(idx.symbols).length} symbols, updated ${ago(Date.parse(idx.generatedAt))}` : 'not reachable right now'}. Install the Android app for live candles.`}</div>
        <p class="tiny dim">Prices can be delayed and may differ slightly from the exchange. Exchange holidays aren't modelled.</p>
        <div class="grid2" style="margin-top:8px"><button class="btn sm" id="csvI">Import CSV candles</button><button class="btn sm" id="clrC">Clear candle cache</button></div></div>
      <div class="card row between"><div><h3 style="margin:0 0 4px">Guide</h3><div class="small muted">The Complete Guide: indicators, strategies, risk, every screen (PDF, 46 pages)</div></div><button class="btn sm" id="guideB">${I.book}Open</button></div>
      <div class="card"><h3>Backup</h3><div class="grid2"><button class="btn sm" id="bkE">Export backup</button><button class="btn sm" id="bkI">Import backup</button></div><input type="file" id="bkF" accept="application/json,.json" hidden></div>
      <div class="card prose"><h3>Going live with real money</h3>
        <p>AlgoDesk trades a <b>paper account</b> only. Live API trading in India needs things a phone app can't provide on its own: since SEBI's retail algo framework, broker APIs require a <b>registered static IP</b>, a broker-issued API subscription (e.g. Zerodha Kite Connect) and a server that signs requests with your secret. Algos above the exchange's orders-per-second threshold must also be registered by the broker.</p>
        <p>The engine here (strategies, sizing, risk checks) is broker-agnostic, so the path to live is a small always-on server with a static IP that runs the same strategies and talks to your broker's API. Paper-trade a strategy for weeks first and compare its results with the backtest.</p>
        <p class="tiny dim">Not investment advice. Trading involves risk of loss; most intraday traders lose money (SEBI study, FY22–FY24).</p></div>
      <button class="btn danger block" id="wipe">Erase everything</button>
      <p class="tiny dim center">AlgoDesk · by Nitesh Kumar Sah · data on this device only</p></div>`, sh => {
      $$('#th button', sh).forEach(b => { b.classList.toggle('on', b.dataset.v === st.theme); b.onclick = () => { st.theme = b.dataset.v; applyTheme(); $$('#th button', sh).forEach(x => x.classList.toggle('on', x === b)); save(); }; });
      $$('[data-st]', sh).forEach(n => n.onchange = () => { st[n.dataset.st] = Math.max(+n.min || 0, +n.value || 0); save(); if (n.dataset.st === 'pollSec') startLoop(); });
      $('#guideB', sh).onclick = () => { closeSheet(); openGuide(); };
      $('#csvI', sh).onclick = () => { closeSheet(); importCSV(); };
      $('#clrC', sh).onclick = async () => { const d = await D.KV.get('state'); void d; try { const db = await new Promise((res, rej) => { const r = indexedDB.open('algodesk', 1); r.onsuccess = () => res(r.result); r.onerror = rej; }); const t = db.transaction('kv', 'readwrite'), os = t.objectStore('kv'); const keys = await new Promise(r => { const q = os.getAllKeys(); q.onsuccess = () => r(q.result); }); keys.filter(k => String(k).startsWith('c:')).forEach(k => os.delete(k)); } catch (e) { /* ignore */ } toast('Candle cache cleared'); };
      $('#bkE', sh).onclick = () => exportText(`algodesk-backup-${E.dayKey(Date.now())}.json`, 'AlgoDesk backup', JSON.stringify({ app: 'algodesk', v: 1, at: Date.now(), state: S }));
      $('#bkI', sh).onclick = () => $('#bkF', sh).click();
      $('#bkF', sh).onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (j.app !== 'algodesk' || !j.state?.account) throw new Error('Not an AlgoDesk backup'); if (!confirm('Replace everything on this device with this backup?')) return; S = migrate(j.state); save(); closeSheet(); applyTheme(); render(); toast('Backup restored'); } catch (err) { toast(err.message); } };
      $('#wipe', sh).onclick = () => { if (!confirm('Erase the paper account, bots, presets and log?')) return; S = R.blankState(1000000); save(); closeSheet(); render(); toast('Fresh start'); };
    });
  }
  function importCSV() {
    sheet(`<h2>Import CSV candles</h2><p class="small muted">Columns: <b>date</b> (or datetime), <b>open, high, low, close</b>, optional <b>volume</b>. Times are read as IST unless they include a timezone. Exports from TradingView, Zerodha Kite or NSE work.</p>
      <input type="file" id="cf" accept=".csv,text/csv" class="inp" style="padding-top:8px"><div class="small muted" style="margin:10px 0 6px">or paste</div><textarea class="inp" id="ct" placeholder="date,open,high,low,close,volume&#10;2024-01-01 09:15,100,101,99.5,100.6,12000"></textarea>
      <button class="btn primary block" style="margin-top:12px" id="cGo">Import and backtest</button>`, sh => {
      $('#cGo', sh).onclick = async () => {
        try {
          const f = $('#cf', sh).files[0], text = f ? await f.text() : $('#ct', sh).value; if (!text.trim()) return toast('Choose a file or paste data');
          const r = await D.saveCSV(f ? f.name : 'pasted', text); closeSheet(); labFor(r.id, '1d', 'ema_cross'); go('lab'); toast(`${r.n} candles imported`);
        } catch (e) { toast(e.message, 3500); }
      };
    });
  }
  // The guide PDF ships inside the app (guide.pdf). Web: the browser's PDF viewer. Android: the WebView can't show PDFs,
  // so it is written to the app cache and handed to the share sheet (open in a PDF viewer, or save to Drive / Files).
  async function openGuide() {
    const cap = window.Capacitor;
    if (!cap?.isNativePlatform?.()) { window.open('guide.pdf', '_blank', 'noopener'); return; }
    if (!cap.Plugins?.Filesystem || !cap.Plugins?.Share) return toast('PDF viewer not available on this device');
    toast('Opening the guide…');
    try {
      const get = window.CapacitorWebFetch || fetch;   // local asset: skip the native-HTTP patch
      const blob = await (await get('guide.pdf')).blob();
      const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
      const w = await cap.Plugins.Filesystem.writeFile({ path: 'AlgoDesk-Complete-Guide.pdf', data: b64, directory: 'CACHE' });
      await cap.Plugins.Share.share({ title: 'AlgoDesk – The Complete Guide', dialogTitle: 'Open the guide with…', url: w.uri });
    } catch (e) { if (!/cancel/i.test(e.message || '')) toast("Couldn't open the guide: " + (e.message || e)); }
  }
  async function exportText(file, title, text) {
    const cap = window.Capacitor;
    if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem && cap.Plugins?.Share) {
      try { const r = await cap.Plugins.Filesystem.writeFile({ path: file, data: text, directory: 'CACHE', encoding: 'utf8' }); await cap.Plugins.Share.share({ title, url: r.uri }); return; } catch (e) { if (/cancel/i.test(e.message)) return; }
    }
    const blob = new Blob([text], { type: file.endsWith('.json') ? 'application/json' : 'text/csv' }), fobj = new File([blob], file, { type: blob.type });
    if (navigator.canShare?.({ files: [fobj] }) && /Android|iPhone/i.test(navigator.userAgent)) { try { await navigator.share({ files: [fobj], title }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('Saved ' + file);
  }

  /* ================================================================ loop + boot */
  function applyTheme() { document.documentElement.dataset.theme = S.settings.theme; try { localStorage.setItem('ad.theme', S.settings.theme); } catch (e) { /* private mode */ } $('meta[name=theme-color]').content = S.settings.theme === 'light' ? '#f4f6fa' : '#06080c'; }
  async function runTick(force) {
    const res = await R.tick(S, { force }); lastTick = Date.now();
    if (res.changed) {
      save();
      for (const ev of res.events || []) { if (ev.type === 'entry') { toast(`🤖 ${ev.bot.lastAction.text} ${disp(ev.bot.sym)}`); buzz(40); } else if (ev.type === 'exit' && ev.bot?.lastAction) { toast(`🤖 ${ev.bot.lastAction.text}`); buzz(40); } else if (ev.type === 'kill') { toast('Kill switch: daily loss limit hit', 5000); buzz([100, 60, 100]); } else if (ev.type === 'fill') toast(`Order filled: ${ev.o.side} ${ev.o.qty} ${disp(ev.o.sym)}`); }
      if ((tab === 'bots' || tab === 'port') && $('#sheet').hidden) render(); else top();
    }
    return res;
  }
  function startLoop() {
    clearInterval(loopT);
    loopT = setInterval(() => { if (document.visibilityState === 'visible') runTick(false).catch(() => { /* next round */ }); else top(); }, Math.max(10, S.settings.pollSec) * 1000);
  }
  async function syncWake() {
    const want = S.settings.wakeLock && S.bots.some(b => b.status === 'running') && document.visibilityState === 'visible';
    try { if (want && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } else if (!want && wake) { await wake.release(); wake = null; } } catch (e) { /* not supported */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { runTick(false).catch(() => {}); syncWake(); } });
  function migrate(st) {
    const base = R.blankState(st.settings?.capital || 1000000);
    const out = Object.assign(base, st); out.settings = Object.assign(base.settings, st.settings || {}); out.ltps = out.ltps || {}; return out;
  }
  async function boot() {
    try { const saved = await D.KV.get('state'); S = saved ? migrate(saved) : R.blankState(1000000); } catch (e) { S = R.blankState(1000000); }
    if (!S.log.length) R.log(S, 'info', 'Welcome to AlgoDesk. Your paper account has ₹' + nf(S.account.capital, 0) + '. Backtest a strategy in the Lab, then deploy it as a bot.');
    applyTheme(); await render(); startLoop(); syncWake();
    setInterval(syncWake, 60000);
    runTick(false).catch(() => {});
    if ('serviceWorker' in navigator && !D.isNative() && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  boot();
})();
