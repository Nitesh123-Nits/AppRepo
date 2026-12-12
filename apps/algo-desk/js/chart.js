// AlgoDesk charts on <canvas>: candlesticks with overlays, trade markers and an optional oscillator pane (drag to pan,
// pinch / wheel to zoom, tap for a crosshair), an equity + drawdown chart, and sparklines. No dependencies.
(function (root) {
  'use strict';
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const theme = () => ({ up: css('--up') || '#22c55e', down: css('--down') || '#ef4444', grid: css('--grid') || 'rgba(255,255,255,.06)', text: css('--muted') || '#8b93a7', fg: css('--fg') || '#e8ebf2', bg: css('--card') || '#11141b', accent: css('--accent') || '#7c5cff' });
  const nf = (x, d = 2) => x == null || !isFinite(x) ? '—' : Number(x).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
  function setup(canvas) {
    const dpr = Math.min(root.devicePixelRatio || 1, 3), r = canvas.getBoundingClientRect();
    const w = Math.max(50, r.width), h = Math.max(50, r.height);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    return { g, w, h };
  }
  const niceStep = (span, n) => { const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; };
  function fmtT(t, intraday) {
    const d = new Date(t + 330 * 60000);
    return intraday ? `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}` : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' });
  }

  /* ---------------- candlestick chart ---------------- */
  // opts: { cs, plots: [[label, series, color]], osc: [[label, series, color, levels]], marks: [{i, side, kind}], stopLines: [{px,color,label}] }
  function Candles(canvas, opts) {
    const st = { opts, view: null, cross: null };
    const n = () => st.opts.cs.length;
    function resetView() { const N = n(), w = canvas.getBoundingClientRect().width || 360; const vis = Math.min(N, Math.max(30, Math.round(w / 6))); st.view = { end: N, count: vis }; }
    function draw() {
      const { cs, plots = [], osc = [], marks = [], stopLines = [] } = st.opts;
      const { g, w, h } = setup(canvas), T = theme();
      if (!cs || !cs.length) { g.fillStyle = T.text; g.font = '13px system-ui'; g.fillText('No candles', 12, 24); return; }
      if (!st.view) resetView();
      const v = st.view; v.count = Math.max(10, Math.min(cs.length, v.count)); v.end = Math.max(v.count, Math.min(cs.length, v.end));
      const i0 = v.end - v.count, i1 = v.end, axisW = 58, axisH = 18, plotW = w - axisW;
      const oscH = osc.length ? Math.round(h * 0.26) : 0, mainH = h - axisH - oscH - (oscH ? 6 : 0);
      let lo = Infinity, hi = -Infinity;
      for (let i = i0; i < i1; i++) { lo = Math.min(lo, cs[i].l); hi = Math.max(hi, cs[i].h); for (const p of plots) { const x = p[1][i]; if (x != null) { lo = Math.min(lo, x); hi = Math.max(hi, x); } } }
      for (const s of stopLines) { if (s.px) { lo = Math.min(lo, s.px); hi = Math.max(hi, s.px); } }
      const pad = (hi - lo) * 0.06 || hi * 0.01 || 1; lo -= pad; hi += pad;
      const bw = plotW / v.count, X = i => (i - i0 + 0.5) * bw, Y = p => 4 + (hi - p) / (hi - lo) * (mainH - 8);
      // grid + price axis
      g.font = '10px system-ui'; g.textBaseline = 'middle'; g.lineWidth = 1;
      const step = niceStep(hi - lo, 5);
      for (let p = Math.ceil(lo / step) * step; p <= hi; p += step) { const y = Math.round(Y(p)) + 0.5; g.strokeStyle = T.grid; g.beginPath(); g.moveTo(0, y); g.lineTo(plotW, y); g.stroke(); g.fillStyle = T.text; g.fillText(nf(p, p < 100 ? 2 : 0), plotW + 6, y); }
      // time axis
      const intra = cs.length > 1 && cs[1].t - cs[0].t < 20 * 3600e3, every = Math.max(1, Math.round(80 / bw));
      g.textBaseline = 'top'; g.fillStyle = T.text;
      for (let i = i0; i < i1; i += every) g.fillText(fmtT(cs[i].t, intra), Math.max(0, X(i) - 16), h - axisH + 4);
      // candles
      const cw = Math.max(1, Math.min(14, bw * 0.7));
      for (let i = i0; i < i1; i++) {
        const c = cs[i], up = c.c >= c.o, x = X(i); g.strokeStyle = g.fillStyle = up ? T.up : T.down;
        g.beginPath(); g.moveTo(Math.round(x) + 0.5, Y(c.h)); g.lineTo(Math.round(x) + 0.5, Y(c.l)); g.stroke();
        const y1 = Y(Math.max(c.o, c.c)), y2 = Y(Math.min(c.o, c.c)); g.fillRect(x - cw / 2, y1, cw, Math.max(1, y2 - y1));
      }
      // overlays
      g.lineWidth = 1.4;
      for (const [, s, col] of plots) { g.strokeStyle = col; g.beginPath(); let on = false; for (let i = i0; i < i1; i++) { const p = s[i]; if (p == null) { on = false; continue; } on ? g.lineTo(X(i), Y(p)) : g.moveTo(X(i), Y(p)); on = true; } g.stroke(); }
      for (const s of stopLines) { if (!s.px) continue; g.setLineDash([4, 4]); g.strokeStyle = s.color; g.beginPath(); g.moveTo(0, Y(s.px)); g.lineTo(plotW, Y(s.px)); g.stroke(); g.setLineDash([]); g.fillStyle = s.color; g.textBaseline = 'bottom'; g.fillText(s.label + ' ' + nf(s.px), 4, Y(s.px) - 2); }
      // trade markers
      for (const m of marks) {
        if (m.i < i0 || m.i >= i1) continue; const x = X(m.i), buy = m.side === 'BUY', c = cs[m.i], y = buy ? Y(c.l) + 10 : Y(c.h) - 10;
        g.fillStyle = buy ? T.up : T.down; g.beginPath();
        if (buy) { g.moveTo(x, y - 6); g.lineTo(x - 5, y + 3); g.lineTo(x + 5, y + 3); } else { g.moveTo(x, y + 6); g.lineTo(x - 5, y - 3); g.lineTo(x + 5, y - 3); }
        g.closePath(); g.fill(); if (m.kind === 'exit') { g.strokeStyle = T.fg; g.lineWidth = 1; g.stroke(); }
      }
      // last price tag
      const last = cs[i1 - 1]; if (last) { const y = Y(last.c); g.fillStyle = last.c >= last.o ? T.up : T.down; g.fillRect(plotW, y - 8, axisW, 16); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(nf(last.c), plotW + 4, y); }
      // oscillator pane
      if (oscH) {
        const top = mainH + 6; let olo = Infinity, ohi = -Infinity;
        for (const [, s, , lv] of osc) { for (let i = i0; i < i1; i++) if (s[i] != null) { olo = Math.min(olo, s[i]); ohi = Math.max(ohi, s[i]); } (lv || []).forEach(l => { olo = Math.min(olo, l); ohi = Math.max(ohi, l); }); }
        if (!isFinite(olo)) { olo = 0; ohi = 1; } if (ohi === olo) ohi = olo + 1;
        const OY = p => top + 2 + (ohi - p) / (ohi - olo) * (oscH - 4);
        g.strokeStyle = T.grid; g.strokeRect(0.5, top + 0.5, plotW - 1, oscH - 1);
        for (const [label, s, col, lv] of osc) {
          (lv || []).forEach(l => { g.setLineDash([3, 3]); g.strokeStyle = T.text; g.beginPath(); g.moveTo(0, OY(l)); g.lineTo(plotW, OY(l)); g.stroke(); g.setLineDash([]); g.fillStyle = T.text; g.fillText(String(l), plotW + 6, OY(l)); });
          g.strokeStyle = col; g.lineWidth = 1.3; g.beginPath(); let on = false; for (let i = i0; i < i1; i++) { const p = s[i]; if (p == null) { on = false; continue; } on ? g.lineTo(X(i), OY(p)) : g.moveTo(X(i), OY(p)); on = true; } g.stroke();
          void label;
        }
        g.fillStyle = T.text; g.textBaseline = 'top'; g.fillText(osc.map(o => o[0]).join(' · '), 6, top + 4);
      }
      // legend + crosshair
      g.textBaseline = 'top'; let lx = 6; for (const [label, , col] of plots) { g.fillStyle = col; g.fillText(label, lx, 4); lx += g.measureText(label).width + 10; }
      if (st.cross != null) {
        const i = Math.max(i0, Math.min(i1 - 1, i0 + Math.floor(st.cross / bw))), c = cs[i], x = X(i);
        g.strokeStyle = T.text; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h - axisH); g.stroke(); g.setLineDash([]);
        const txt = `${fmtT(c.t, intra)}${intra ? ' ' + fmtT(c.t, false) : ''}  O ${nf(c.o)}  H ${nf(c.h)}  L ${nf(c.l)}  C ${nf(c.c)}`;
        g.font = '11px system-ui'; const tw = g.measureText(txt).width + 12; g.fillStyle = T.bg; g.globalAlpha = 0.92; g.fillRect(4, 18, tw, 20); g.globalAlpha = 1; g.fillStyle = T.fg; g.fillText(txt, 10, 22);
      }
    }
    // interaction
    let drag = null, pinch = null;
    const ptX = e => e.clientX - canvas.getBoundingClientRect().left;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); drag = { x: ptX(e), end: st.view?.end, moved: false }; });
    canvas.addEventListener('pointermove', e => {
      if (!drag || pinch || !st.view) return; const dx = ptX(e) - drag.x; if (Math.abs(dx) > 4) drag.moved = true;
      if (drag.moved) { const bw = (canvas.getBoundingClientRect().width - 58) / st.view.count; st.view.end = Math.round(drag.end - dx / bw); st.cross = null; draw(); }
    });
    canvas.addEventListener('pointerup', e => { if (drag && !drag.moved) { st.cross = st.cross == null ? ptX(e) : null; draw(); } drag = null; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15); }, { passive: false });
    canvas.addEventListener('touchstart', e => { if (e.touches.length === 2) { pinch = { d: Math.abs(e.touches[0].clientX - e.touches[1].clientX), count: st.view?.count }; drag = null; } }, { passive: true });
    canvas.addEventListener('touchmove', e => { if (pinch && e.touches.length === 2 && st.view) { const d = Math.abs(e.touches[0].clientX - e.touches[1].clientX) || 1; st.view.count = Math.round(pinch.count * pinch.d / d); draw(); } }, { passive: true });
    canvas.addEventListener('touchend', () => { pinch = null; }, { passive: true });
    function zoom(f) { if (!st.view) return; st.view.count = Math.round(st.view.count * f); draw(); }
    const ro = new ResizeObserver(() => draw()); ro.observe(canvas);
    draw();
    return { update(o, keepView) { st.opts = Object.assign({}, st.opts, o); if (!keepView) st.view = null; else if (st.view && st.view.end >= n() - 1) st.view.end = n(); draw(); }, zoom, reset() { st.view = null; draw(); }, destroy() { ro.disconnect(); } };
  }

  /* ---------------- equity curve with drawdown ---------------- */
  function Equity(canvas, { equity, drawdown, bench }) {
    const draw = () => {
      const { g, w, h } = setup(canvas), T = theme(); if (!equity?.length) return;
      const axisW = 62, ddH = Math.round(h * 0.28), mainH = h - ddH - 20, pw = w - axisW;
      let lo = Infinity, hi = -Infinity; for (const e of equity) { lo = Math.min(lo, e.v); hi = Math.max(hi, e.v); }
      if (bench) for (const b of bench) { lo = Math.min(lo, b); hi = Math.max(hi, b); }
      const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
      const X = i => i / Math.max(1, equity.length - 1) * pw, Y = v => 4 + (hi - v) / (hi - lo) * (mainH - 8);
      g.font = '10px system-ui'; g.textBaseline = 'middle';
      const step = niceStep(hi - lo, 4); for (let p = Math.ceil(lo / step) * step; p <= hi; p += step) { g.strokeStyle = T.grid; g.beginPath(); g.moveTo(0, Y(p)); g.lineTo(pw, Y(p)); g.stroke(); g.fillStyle = T.text; g.fillText('₹' + (Math.abs(p) >= 1e5 ? (p / 1e5).toFixed(1) + 'L' : nf(p, 0)), pw + 6, Y(p)); }
      if (bench) { g.strokeStyle = T.text; g.setLineDash([3, 3]); g.lineWidth = 1; g.beginPath(); bench.forEach((b, i) => i ? g.lineTo(X(i), Y(b)) : g.moveTo(X(i), Y(b))); g.stroke(); g.setLineDash([]); }
      const start = equity[0].v, endUp = equity.at(-1).v >= start, col = endUp ? T.up : T.down;
      const grad = g.createLinearGradient(0, 0, 0, mainH); grad.addColorStop(0, col + '55'); grad.addColorStop(1, col + '00');
      g.beginPath(); equity.forEach((e, i) => i ? g.lineTo(X(i), Y(e.v)) : g.moveTo(0, Y(e.v))); g.lineTo(pw, mainH); g.lineTo(0, mainH); g.closePath(); g.fillStyle = grad; g.fill();
      g.beginPath(); equity.forEach((e, i) => i ? g.lineTo(X(i), Y(e.v)) : g.moveTo(0, Y(e.v))); g.strokeStyle = col; g.lineWidth = 1.8; g.stroke();
      // drawdown pane
      const top = mainH + 16; let minDD = Math.min(-1, ...drawdown.map(d => d.v));
      const DY = v => top + (v / minDD) * (ddH - 4);
      g.beginPath(); g.moveTo(0, top); drawdown.forEach((d, i) => g.lineTo(X(i), DY(d.v))); g.lineTo(pw, top); g.closePath(); g.fillStyle = T.down + '55'; g.fill();
      g.fillStyle = T.text; g.textBaseline = 'top'; g.fillText('Drawdown', 4, top + 2); g.textBaseline = 'middle'; g.fillText(minDD.toFixed(1) + '%', pw + 6, top + ddH - 6);
      if (bench) { g.textBaseline = 'top'; g.fillText('- - buy & hold', 4, 4); }
    };
    const ro = new ResizeObserver(draw); ro.observe(canvas); draw();
    return { destroy() { ro.disconnect(); } };
  }

  /* ---------------- sparkline (SVG string) ---------------- */
  function spark(vals, w = 72, h = 26) {
    if (!vals || vals.length < 2) return '';
    const lo = Math.min(...vals), hi = Math.max(...vals), r = hi - lo || 1, up = vals.at(-1) >= vals[0];
    const pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(h - 2 - (v - lo) / r * (h - 4)).toFixed(1)}`).join(' ');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline fill="none" stroke="var(${up ? '--up' : '--down'})" stroke-width="1.6" points="${pts}"/></svg>`;
  }

  root.Charts = { Candles, Equity, spark, fmtT };
})(window);
