// Draws figures as SVG strings for a given pixel width, so text stays the same size on a phone and a desktop.
BH.draw = (() => {
  const C = BH.core, { esc } = C, f1 = n => +n.toFixed(1), fmt = n => Math.abs(n) < 1e-9 ? "0" : Math.abs(n) >= 1000 ? Math.round(n).toLocaleString("en-IN") : Math.abs(n) >= 20 ? n.toFixed(0) : n.toFixed(1);
  function ticks(lo, hi, n = 4) {
    const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw), out = [];
    for (let v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) out.push(v);
    return out;
  }
  const line = (pts, cls, extra = "") => { // breaks at nulls
    let d = "", pen = false;
    for (const p of pts) { if (!p) { pen = false; continue; } d += `${pen ? "L" : "M"}${f1(p[0])} ${f1(p[1])}`; pen = true; }
    return `<path class="${cls}" d="${d}" ${extra}/>`;
  };
  const txt = (x, y, s, cls = "", a = "start") => `<text x="${f1(x)}" y="${f1(y)}" class="${cls}" text-anchor="${a}">${esc(s)}</text>`;
  const svg = (W, H, label, body) => `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${body}</svg>`;
  const width = s => s.length * 6.6;
  /** A label with a paper-coloured plate behind it, kept inside the plot. */
  function tag(x, y, s, W, cls = "", href) {
    const w = width(s) + 10, X = Math.max(2, Math.min(W - w - 2, x - w / 2));
    const g = `<rect x="${f1(X)}" y="${f1(y - 13)}" width="${f1(w)}" height="18" rx="3" class="plate ${cls}"/>${txt(X + w / 2, y, s, "lab " + cls, "middle")}`;
    return href ? `<a href="${href}">${g}</a>` : g;
  }

  function candles(s, W) {
    const all = s.data ? s.data.map(([o, h, l, c, v = 60]) => ({ o, h, l, c, v })) : C.series(s), from = s.from || 0, d = all.slice(from), n = d.length;
    for (const i in s.low || {}) all[i].l = s.low[i];
    const PH = s.h || (W < 520 ? 230 : 300), axis = s.bare ? 0 : 46, x0 = 4, PW = W - axis - x0, step = PW / n, X = i => x0 + step * (i - from + .5);
    const ov = s.over || {}, closes = all.map(x => x.c), lines = [], dots = []; let areas = "";
    const add = (a, cls) => lines.push([a, cls]);
    (ov.sma || []).forEach((k, i) => add(C.sma(closes, k), "s" + (i + 1)));
    (ov.ema || []).forEach((k, i) => add(C.ema(closes, k), "s" + (i + 1)));
    const band = ov.bb && C.bollinger(closes, ...ov.bb), ichi = ov.ichi && C.ichimoku(all), st = ov.st && C.supertrend(all, ...ov.st), ps = ov.psar && C.psar(all);
    if (band) { add(band.mid, "s2"); add(band.up, "s1"); add(band.lo, "s1"); }
    if (ichi) { add(ichi.conv, "s1"); add(ichi.base, "s2"); add(ichi.a, "up thin"); add(ichi.b, "dn thin"); }
    if (ov.vwap) add(C.vwap(all), "s2");
    if (st) { add(st.line.map((v, i) => st.dir[i] === 1 ? v : null), "up"); add(st.line.map((v, i) => st.dir[i] === -1 ? v : null), "dn"); }
    if (ps) ps.line.forEach((v, i) => i >= from && v != null && dots.push([i, v, ps.dir[i]]));
    const ex = (s.levels || []).map(l => l[0]).concat((s.zones || []).flatMap(z => [z[0], z[1]]), (s.lines || []).flatMap(l => [l[1], l[3]]));
    const vis = lines.flatMap(l => l[0].slice(from)).filter(v => v != null);
    let lo = Math.min(...d.map(x => x.l), ...vis, ...ex), hi = Math.max(...d.map(x => x.h), ...vis, ...ex);
    const pad = (hi - lo) * .05, room = (s.marks || []).length ? 24 : 6; lo -= pad; hi += pad;
    const Y = v => room + (PH - 2 * room) * (hi - v) / (hi - lo); let b = "", H = PH;
    if (!s.bare) b += ticks(lo, hi).map(v => `<path class="grid" d="M${x0} ${f1(Y(v))}H${x0 + PW}"/>${txt(x0 + PW + 6, Y(v) + 4, fmt(v), "ax")}`).join("");
    for (const [p, q, t, cls = "z1"] of s.zones || []) b += `<rect class="${cls}" x="${x0}" y="${f1(Y(Math.max(p, q)))}" width="${f1(PW)}" height="${f1(Math.abs(Y(p) - Y(q)))}"/>` + (t ? txt(x0 + 6, Y(Math.max(p, q)) - 5, t, "lab") : "");
    for (const [a, z, t] of s.spans || []) b += `<rect class="z2" x="${f1(X(a) - step / 2)}" y="2" width="${f1((z - a + 1) * step)}" height="${PH - 4}"/>` + txt(X((a + z) / 2), 15, t, "lab", "middle");
    const fillBetween = (u, l, cls) => { const I = d.map((_, i) => i + from).filter(i => u[i] != null && l[i] != null); if (I.length) areas += `<path class="${cls}" d="M${I.map(i => `${f1(X(i))} ${f1(Y(u[i]))}`).join("L")}L${I.reverse().map(i => `${f1(X(i))} ${f1(Y(l[i]))}`).join("L")}Z"/>`; };
    if (band) fillBetween(band.up, band.lo, "z1"); if (ichi) fillBetween(ichi.a, ichi.b, "z2");
    b += areas;
    const bw = Math.max(1.6, Math.min(26, step * (s.fat || .66)));
    if (s.style === "line") b += line(d.map((x, i) => [X(i + from), Y(x.c)]), "s1");
    else if (s.style === "bar") b += d.map((x, i) => { const u = x.c >= x.o ? "up" : "dn", xx = X(i + from), w = bw / 2; return `<path class="${u} thin2" d="M${f1(xx)} ${f1(Y(x.h))}V${f1(Y(x.l))}M${f1(xx - w)} ${f1(Y(x.o))}H${f1(xx)}M${f1(xx)} ${f1(Y(x.c))}H${f1(xx + w)}"/>`; }).join("");
    else b += d.map((x, i) => { const u = x.c >= x.o ? "cu" : "cd", xx = X(i + from), t = Y(Math.max(x.o, x.c)), h = Math.max(1.5, Math.abs(Y(x.o) - Y(x.c))); return `<path class="${u} wick" d="M${f1(xx)} ${f1(Y(x.h))}V${f1(Y(x.l))}"/><rect class="${u}" x="${f1(xx - bw / 2)}" y="${f1(t)}" width="${f1(bw)}" height="${f1(h)}" rx="${bw > 8 ? 1.5 : 0}"/>`; }).join("");
    b += lines.map(([a, cls]) => line(a.map((v, i) => i >= from && v != null ? [X(i), Y(v)] : null).slice(from), cls)).join("") + dots.map(([i, v, u]) => `<circle class="${u > 0 ? "cu" : "cd"}" cx="${f1(X(i))}" cy="${f1(Y(v))}" r="1.9"/>`).join("");
    for (const [a, p, z, q, t, cls = ""] of s.lines || []) b += `<path class="tl ${cls}" d="M${f1(X(a))} ${f1(Y(p))}L${f1(X(z))} ${f1(Y(q))}"/>` + (t ? tag((X(a) + X(z)) / 2, (Y(p) + Y(q)) / 2 - 8, t, x0 + PW) : "");
    for (const [v, t, cls = ""] of s.levels || []) b += `<path class="lv ${cls}" d="M${x0} ${f1(Y(v))}H${x0 + PW}"/>` + (t ? tag(x0 + 4 + width(t) / 2, Y(v) - 6, t, x0 + PW) : "");
    for (const [i, t, side = "up", href, dy = 0] of s.marks || []) {
      const x = all[i], up = side === "up", y = up ? Y(x.h) - 5 : Y(x.l) + 5, e = up ? y - 11 - dy : y + 11 + dy;
      b += `<path class="ptr" d="M${f1(X(i))} ${f1(y)}V${f1(e)}"/>` + tag(X(i), up ? e - 4 : e + 13, t, x0 + PW, href ? "hot" : "", href);
    }
    const sub = (h, name, body) => { const top = H + 6; b += `<path class="grid" d="M${x0} ${top}H${x0 + PW}"/>` + body(top, h) + txt(x0 + 2, top + 13, name, "lab halo"); H = top + h; };
    const scaled = (h, arrs, lo, hi, guides = []) => top => { const y = v => top + 4 + (h - 8) * (hi - v) / (hi - lo); return guides.map(g => `<path class="lv" d="M${x0} ${f1(y(g))}H${x0 + PW}"/>${txt(x0 + PW + 6, y(g) + 4, fmt(g), "ax")}`).join("") + arrs.map(([a, cls]) => line(a.slice(from).map((v, i) => v == null ? null : [X(i + from), y(v)]), cls)).join(""); };
    if (s.volume) { const m = Math.max(...d.map(x => x.v)); sub(48, "Volume", (t, h) => d.map((x, i) => `<rect class="${x.c >= x.o ? "cu" : "cd"} soft" x="${f1(X(i + from) - bw / 2)}" y="${f1(t + h - (h - 14) * x.v / m)}" width="${f1(bw)}" height="${f1((h - 14) * x.v / m)}"/>`).join("")); }
    const P = s.panel || {}, rng = (...a) => { const v = a.flatMap(x => x.slice(from)).filter(x => x != null), l = Math.min(...v), h = Math.max(...v), p = (h - l) * .1 || 1; return [l - p, h + p]; };
    if (P.rsi) sub(88, `RSI ${P.rsi}`, scaled(88, [[C.rsi(closes, P.rsi), "s3"]], 0, 100, [30, 70]));
    if (P.stoch) { const k = C.stochastic(all, ...P.stoch); sub(88, "Stochastic %K, %D", scaled(88, [[k.k, "s1"], [k.d, "s2"]], 0, 100, [20, 80])); }
    if (P.adx) { const a = C.adx(all, P.adx); sub(92, "ADX, +DI, -DI", scaled(92, [[a.pdi, "up thin"], [a.mdi, "dn thin"], [a.adx, "s1"]], 0, Math.max(50, ...a.adx.slice(from).filter(Boolean)) + 5, [25])); }
    if (P.atr) { const a = C.atr(all, P.atr); sub(74, `ATR ${P.atr}`, scaled(74, [[a, "s1"]], ...rng(a))); }
    if (P.obv) { const a = C.obv(all); sub(74, "On-balance volume", scaled(74, [[a, "s1"]], ...rng(a))); }
    if (P.macd) { const m = C.macd(closes, ...P.macd), [l, h] = rng(m.line, m.signal, m.hist); sub(92, "MACD, signal", (t, hh) => { const y = v => t + 4 + (hh - 8) * (h - v) / (h - l); return m.hist.map((v, i) => i < from || v == null ? "" : `<rect class="${v >= 0 ? "cu" : "cd"} soft" x="${f1(X(i) - bw / 2)}" y="${f1(Math.min(y(0), y(v)))}" width="${f1(bw)}" height="${f1(Math.abs(y(v) - y(0)))}"/>`).join("") + scaled(hh, [[m.line, "s1"], [m.signal, "s2"]], l, h, [0])(t); }); }
    if (s.xl) { b += s.xl.map(([i, t]) => txt(X(i), H + 15, t, "ax", i <= from + 2 ? "start" : i >= from + n - 3 ? "end" : "middle")).join(""); H += 20; }
    b += `<path class="cross" d="" data-h="${H}"/>`;
    return { svg: svg(W, H, s.alt || "Price chart", b), data: d, step, x0 };
  }

  function payoff(s, W) {
    const ks = s.legs.map(l => l[1]), mid = s.spot || ks[0], span = s.span || Math.max(mid * .025, (Math.max(...ks) - Math.min(...ks)) * .9), lo = Math.min(...ks, mid) - span, hi = Math.max(...ks, mid) + span;
    const F = C.payoffFacts(s.legs), xs = [...new Set([lo, ...ks, ...F.breakevens, hi])].filter(x => x >= lo && x <= hi).sort((a, b) => a - b), ys = xs.map(x => C.pnl(s.legs, x));
    const H = W < 520 ? 220 : 280, L = 46, B = 24, m = Math.max(...ys.map(Math.abs)) * 1.15, top = Math.max(...ys, m * .25) * 1.2, bot = Math.min(...ys, -m * .25) * 1.2;
    const X = v => L + (W - L - 6) * (v - lo) / (hi - lo), Y = v => 6 + (H - B - 6) * (top - v) / (top - bot);
    let b = ticks(bot, top).map(v => `<path class="grid" d="M${L} ${f1(Y(v))}H${W - 6}"/>${txt(L - 6, Y(v) + 4, fmt(v), "ax", "end")}`).join("");
    const area = (sgn, cls) => `<path class="${cls}" d="M${f1(X(xs[0]))} ${f1(Y(0))}L${xs.map((x, i) => `${f1(X(x))} ${f1(Y(sgn * ys[i] > 0 ? ys[i] : 0))}`).join("L")}L${f1(X(xs.at(-1)))} ${f1(Y(0))}Z"/>`;
    b += area(1, "gain") + area(-1, "loss") + `<path class="zero" d="M${L} ${f1(Y(0))}H${W - 6}"/>`;
    if (s.today) b += line(Array.from({ length: 41 }, (_, i) => { const x = lo + (hi - lo) * i / 40; return [X(x), Math.max(4, Math.min(H - B, Y(s.today(x))))]; }), "s2 dash");
    b += line(xs.map((x, i) => [X(x), Y(ys[i])]), "pay");
    b += F.breakevens.filter(x => x > lo && x < hi).map(x => `<circle class="be" cx="${f1(X(x))}" cy="${f1(Y(0))}" r="5"/>`).join("");
    let last = -99; for (const k of [...new Set(ks)].sort((a, b) => a - b)) { const x = X(k); b += `<path class="grid" d="M${f1(x)} 6V${H - B}"/>`; if (x - last > 52) { b += txt(x, H - 7, fmt(k), "ax", "middle"); last = x; } }
    return { svg: svg(W, H, s.alt || "Profit and loss at expiry", b), facts: F };
  }
  /** Plain lines: [{name, pts:[[x,y]], cls}] with optional x labels. */
  function plot(s, W) {
    const H = s.h || (W < 520 ? 210 : 270), L = 46, R = 8, B = 24, P = s.sets.flatMap(x => x.pts), ys = P.map(p => p[1]), xs = P.map(p => p[0]);
    const lo = s.min ?? Math.min(...ys), hi = s.max ?? Math.max(...ys) * 1.06, x0 = Math.min(...xs), x1 = Math.max(...xs), X = v => L + (W - L - R) * (v - x0) / (x1 - x0), Y = v => 8 + (H - B - 8) * (hi - v) / (hi - lo);
    let b = ticks(lo, hi).map(v => `<path class="grid" d="M${L} ${f1(Y(v))}H${W - R}"/>${txt(L - 6, Y(v) + 4, (s.pre || "") + fmt(v) + (s.suf || ""), "ax", "end")}`).join("");
    b += s.sets.map(t => line(t.pts.map(p => [X(p[0]), Y(p[1])]), t.cls)).join("");
    for (const [x, y, t, dy = -10] of s.dots || []) b += `<circle class="be" cx="${f1(X(x))}" cy="${f1(Y(y))}" r="5"/>` + tag(X(x), Y(y) + dy, t, W - R);
    b += (s.xl || []).map(([x, t]) => txt(X(x), H - 6, t, "ax", x === x0 ? "start" : x === x1 ? "end" : "middle")).join("");
    const key = s.sets.length > 1 ? `<div class="key">${s.sets.map(t => `<span><svg viewBox="0 0 20 8" aria-hidden="true"><path class="${t.cls}" d="M1 4H19"/></svg>${esc(t.name)}</span>`).join("")}</div>` : "";
    return { svg: svg(W, H, s.alt || "Line chart", b), key };
  }
  /** Horizontal bars with the value written at the end. Negative values are drawn in the loss colour. */
  function bars(s, W) {
    const rh = 30, H = s.rows.length * rh + 4, L = Math.min(W * .42, Math.max(...s.rows.map(r => width(r[0]))) + 10), m = Math.max(...s.rows.map(r => Math.abs(r[1]))), R = Math.max(...s.rows.map(r => width(r[2] ?? fmt(r[1])))) + 14;
    return { svg: svg(W, H, s.alt || "Bar chart", s.rows.map(([n, v, t, c], i) => { const w = Math.max(2, (W - L - R) * Math.abs(v) / m), y = 2 + i * rh; return txt(0, y + 18, n, "lab") + `<rect class="${c || (v < 0 ? "cd" : "b1")}" x="${f1(L)}" y="${y + 5}" width="${f1(w)}" height="18" rx="3"/>` + txt(L + w + 6, y + 18, t ?? fmt(v), "val"); }).join("")) };
  }
  return { candles, payoff, plot, bars, fmt };
})();
