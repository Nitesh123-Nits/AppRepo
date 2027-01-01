// Pure calculations: no DOM here, so everything is unit tested.
var BH = globalThis.BH = globalThis.BH || {};
BH.core = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const inr = (n, d = 0) => (n < 0 ? "-" : "") + "₹" + Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });

  // ---- indicators: arrays in, arrays out, null while there is not enough history ----
  const sma = (a, n) => a.map((_, i) => i < n - 1 || a[i - n + 1] == null ? null : a.slice(i - n + 1, i + 1).reduce((x, y) => x + y, 0) / n);
  /** EMA seeded with the simple average of the first n values; leading nulls are skipped. */
  function ema(a, n) {
    const k = 2 / (n + 1), s = a.findIndex(x => x != null); let p = null;
    return a.map((x, i) => {
      if (s < 0 || i < s + n - 1) return null;
      return p = p == null ? a.slice(s, s + n).reduce((u, v) => u + v, 0) / n : x * k + p * (1 - k);
    });
  }
  /** Wilder's smoothing, used by RSI, ATR and ADX. */
  function wilder(a, n) {
    const s = a.findIndex(x => x != null); let p = null;
    return a.map((x, i) => s < 0 || i < s + n - 1 ? null : p = p == null ? a.slice(s, s + n).reduce((u, v) => u + v, 0) / n : (p * (n - 1) + x) / n);
  }
  function rsi(c, n = 14) {
    const d = c.map((x, i) => i ? x - c[i - 1] : null);
    const g = wilder(d.map(x => x == null ? null : Math.max(x, 0)), n), l = wilder(d.map(x => x == null ? null : Math.max(-x, 0)), n);
    return g.map((x, i) => x == null ? null : l[i] === 0 ? (x === 0 ? 50 : 100) : 100 - 100 / (1 + x / l[i]));
  }
  function macd(c, f = 12, s = 26, g = 9) {
    const a = ema(c, f), b = ema(c, s), line = a.map((x, i) => x == null || b[i] == null ? null : x - b[i]), signal = ema(line, g);
    return { line, signal, hist: line.map((x, i) => signal[i] == null ? null : x - signal[i]) };
  }
  function bollinger(c, n = 20, k = 2) {
    const mid = sma(c, n), sd = c.map((_, i) => mid[i] == null ? null : Math.sqrt(c.slice(i - n + 1, i + 1).reduce((t, x) => t + (x - mid[i]) ** 2, 0) / n));
    return { mid, up: mid.map((m, i) => m == null ? null : m + k * sd[i]), lo: mid.map((m, i) => m == null ? null : m - k * sd[i]) };
  }
  const tr = d => d.map((x, i) => i ? Math.max(x.h - x.l, Math.abs(x.h - d[i - 1].c), Math.abs(x.l - d[i - 1].c)) : x.h - x.l);
  const atr = (d, n = 14) => wilder(tr(d), n);
  function supertrend(d, n = 10, k = 3) {
    const a = atr(d, n), line = [], dir = []; let ub, lb, up = true;
    d.forEach((x, i) => {
      if (a[i] == null) { line.push(null); dir.push(null); return; }
      const m = (x.h + x.l) / 2, u = m + k * a[i], l = m - k * a[i], pc = d[i - 1]?.c;
      ub = ub == null || u < ub || pc > ub ? u : ub;
      lb = lb == null || l > lb || pc < lb ? l : lb;
      up = up ? x.c >= lb : x.c > ub;
      line.push(up ? lb : ub); dir.push(up ? 1 : -1);
    });
    return { line, dir };
  }
  function stochastic(d, n = 14, k = 3, s = 3) {
    const raw = d.map((x, i) => {
      if (i < n - 1) return null;
      const w = d.slice(i - n + 1, i + 1), lo = Math.min(...w.map(y => y.l)), hi = Math.max(...w.map(y => y.h));
      return hi === lo ? 50 : 100 * (x.c - lo) / (hi - lo);
    });
    const K = sma(raw, k); return { k: K, d: sma(K, s) };
  }
  function vwap(d) { let pv = 0, v = 0; return d.map(x => { pv += (x.h + x.l + x.c) / 3 * x.v; v += x.v; return pv / v; }); }
  function obv(d) { let t = 0; return d.map((x, i) => t += i ? Math.sign(x.c - d[i - 1].c) * x.v : 0); }
  function adx(d, n = 14) {
    const up = d.map((x, i) => i ? x.h - d[i - 1].h : null), dn = d.map((x, i) => i ? d[i - 1].l - x.l : null);
    const p = wilder(up.map((u, i) => u == null ? null : u > dn[i] && u > 0 ? u : 0), n), m = wilder(dn.map((u, i) => u == null ? null : u > up[i] && u > 0 ? u : 0), n);
    const t = wilder(tr(d).map((x, i) => i ? x : null), n), pdi = p.map((x, i) => x == null ? null : 100 * x / t[i]), mdi = m.map((x, i) => x == null ? null : 100 * x / t[i]);
    return { pdi, mdi, adx: wilder(pdi.map((x, i) => x == null ? null : x + mdi[i] === 0 ? 0 : 100 * Math.abs(x - mdi[i]) / (x + mdi[i])), n) };
  }
  function psar(d, step = 0.02, max = 0.2) {
    let up = d[1].c >= d[0].c, af = step, ep = up ? d[0].h : d[0].l, s = up ? d[0].l : d[0].h; const out = [null], dir = [null];
    for (let i = 1; i < d.length; i++) {
      s += af * (ep - s);
      const p = d[i - 1], q = d[i - 2] || p;
      s = up ? Math.min(s, p.l, q.l) : Math.max(s, p.h, q.h);
      if (up ? d[i].l < s : d[i].h > s) { up = !up; s = ep; ep = up ? d[i].h : d[i].l; af = step; }
      else if (up ? d[i].h > ep : d[i].l < ep) { ep = up ? d[i].h : d[i].l; af = Math.min(max, af + step); }
      out.push(s); dir.push(up ? 1 : -1);
    }
    return { line: out, dir };
  }
  function ichimoku(d, a = 9, b = 26, c = 52) {
    const mid = n => d.map((_, i) => i < n - 1 ? null : (Math.max(...d.slice(i - n + 1, i + 1).map(x => x.h)) + Math.min(...d.slice(i - n + 1, i + 1).map(x => x.l))) / 2);
    const t = mid(a), k = mid(b), B = mid(c), shift = x => d.map((_, i) => i < b ? null : x[i - b]);
    return { conv: t, base: k, a: shift(t.map((x, i) => x == null || k[i] == null ? null : (x + k[i]) / 2)), b: shift(B) };
  }
  const pivots = (h, l, c) => { const p = (h + l + c) / 3; return { r3: h + 2 * (p - l), r2: p + h - l, r1: 2 * p - l, p, s1: 2 * p - h, s2: p - h + l, s3: l - 2 * (h - p) }; };

  // ---- example prices: a repeatable series that follows a drawn path ----
  function random(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  function series({ path, n, noise = 1, seed = 7, vol = {} }) {
    const r = random(seed * 7919), out = []; let prev = path[0][1];
    for (let i = 0; i < n; i++) {
      const j = Math.max(1, path.findIndex(p => p[0] >= i)), [x0, y0] = path[j - 1], [x1, y1] = path[j];
      const base = y0 + (y1 - y0) * Math.min(1, (i - x0) / (x1 - x0)), c = path.some(p => p[0] === i) ? base : base + (r() - .5) * 2 * noise;
      const o = prev, h = Math.max(o, c) + r() * noise * .55, l = Math.min(o, c) - r() * noise * .55;
      const v = (vol[i] || 1) * (55 + r() * 30 + Math.min(45, Math.abs(c - o) / noise * 22));
      out.push({ o, h, l, c, v }); prev = c;
    }
    return out;
  }

  // ---- options ----
  /** Profit per unit at expiry. Leg: [type C|P|F, strike or entry price, premium, signed quantity]. */
  const pnl = (legs, s) => legs.reduce((t, [k, x, p, q]) => t + q * (k === "F" ? s - x : Math.max(0, k === "C" ? s - x : x - s) - p), 0);
  function payoffFacts(legs) {
    const ks = [...new Set([0, ...legs.map(l => l[1])])].sort((a, b) => a - b), far = ks.at(-1) * 2 + 1, xs = [...ks, far], ys = xs.map(s => pnl(legs, s));
    const slope = legs.reduce((t, l) => t + (l[0] === "P" ? 0 : l[3]), 0), be = [];
    for (let i = 1; i < xs.length; i++) if (ys[i - 1] * ys[i] < 0) be.push(xs[i - 1] + (xs[i] - xs[i - 1]) * ys[i - 1] / (ys[i - 1] - ys[i]));
      else if (Math.abs(ys[i]) < 1e-9 && i < xs.length - 1) be.push(xs[i]);
    const at = ys.slice(0, -1);
    return { maxProfit: slope > 0 ? Infinity : Math.max(...at), maxLoss: slope < 0 ? -Infinity : Math.min(...at), breakevens: be, lossAtZero: slope >= 0 && ys[0] === Math.min(...at) && ys[0] < ys[1] };
  }
  const phi = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  function cdf(x) { // Abramowitz & Stegun 26.2.17, error below 1e-7
    const t = 1 / (1 + .2316419 * Math.abs(x)), p = phi(x) * t * (.31938153 + t * (-.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return x >= 0 ? 1 - p : p;
  }
  /** Black-Scholes price and Greeks. iv and r in percent; theta per day, vega per 1 point of IV. */
  function option(type, s, k, days, iv, r = 6.5) {
    const call = type === "C", t = days / 365, v = iv / 100, R = r / 100;
    if (t <= 0 || v <= 0) return { price: Math.max(0, call ? s - k : k - s), delta: call ? +(s > k) : -(s < k), gamma: 0, theta: 0, vega: 0 };
    const q = Math.sqrt(t), d1 = (Math.log(s / k) + (R + v * v / 2) * t) / (v * q), d2 = d1 - v * q, D = k * Math.exp(-R * t);
    return {
      price: call ? s * cdf(d1) - D * cdf(d2) : D * cdf(-d2) - s * cdf(-d1), delta: call ? cdf(d1) : cdf(d1) - 1, gamma: phi(d1) / (s * v * q),
      theta: (-s * phi(d1) * v / (2 * q) - (call ? 1 : -1) * R * D * cdf(call ? d2 : -d2)) / 365, vega: s * phi(d1) * q / 100
    };
  }

  // ---- money ----
  function costs(seg, buy, sell, qty, R = BH.rules) {
    const b = buy * qty, s = sell * qty, t = b + s, pc = x => x / 100;
    const fee = v => seg === "delivery" ? 0 : seg === "options" ? R.brokerCap : Math.min(R.brokerCap, v * pc(R.brokerPct));
    const brokerage = fee(b) + fee(s), stt = pc(R.stt[seg]) * (seg === "delivery" ? t : s), txn = t * pc(R.txn[seg]), sebi = t * R.sebiPerCrore / 1e7;
    const stamp = b * pc(R.stamp[seg]), gst = pc(R.gst) * (brokerage + txn + sebi), dp = seg === "delivery" ? R.dp : 0, total = brokerage + stt + txn + sebi + stamp + gst + dp;
    return { brokerage, stt, txn, sebi, stamp, gst, dp, total, gross: s - b, net: s - b - total, breakeven: total / qty };
  }
  function positionSize(capital, riskPct, entry, stop, lot = 1) {
    const per = Math.abs(entry - stop), risk = capital * riskPct / 100;
    if (!(per > 0) || !(capital > 0) || !(lot >= 1)) return null;
    const qty = Math.floor(risk / per / lot + 1e-9) * lot;
    return { risk, per, qty, value: qty * entry, loss: qty * per };
  }
  const expectancy = (win, avgWin, avgLoss) => win / 100 * avgWin - (1 - win / 100) * avgLoss;
  function sip(monthly, lump, rate, years) { // rate is an effective yearly return
    const m = (1 + rate / 100) ** (1 / 12) - 1, rows = []; let v = lump;
    for (let y = 1; y <= years; y++) { for (let i = 0; i < 12; i++) v = (v + monthly) * (1 + m); rows.push({ y, put: lump + monthly * 12 * y, v }); }
    return rows;
  }
  function dcf(fcf, g, years, disc, term, netDebt, shares) {
    if (disc <= term || !(shares > 0)) return null;
    let pv = 0, f = fcf; for (let y = 1; y <= years; y++) { f *= 1 + g / 100; pv += f / (1 + disc / 100) ** y; }
    const tv = f * (1 + term / 100) / ((disc - term) / 100) / (1 + disc / 100) ** years;
    return { pv, tv, ev: pv + tv, perShare: (pv + tv - netDebt) / shares, tvShare: tv / (pv + tv) };
  }

  // ---- lesson text ----
  const fill = t => t.replace(/\{\{(\w+)(?:\.(\w+))?\}\}/g, (_, a, b) => b ? BH.rules[a][b] : BH.rules[a]);
  const curl = t => t.replace(/"([^"]*)"/g, "“$1”").replace(/'/g, "’"), inline = t => esc(curl(fill(t))).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[([^\]]+)\]\((#[\w/-]+)\)/g, '<a href="$2">$1</a>');
  function parse(text) {
    return text.trim().split(/^=== /m).slice(1).map(s => {
      const nl = s.indexOf("\n"), [id, title, short] = s.slice(0, nl).split("|").map(x => curl(x.trim()));
      return { id, title, short, body: s.slice(nl + 1).trim(), figs: [...s.matchAll(/^@(\w+)/gm)].map(m => m[1]) };
    });
  }
  function html(body) {
    const wrap = (ls, re, tag) => `<${tag}>${ls.map(l => `<li>${inline(l.replace(re, ""))}</li>`).join("")}</${tag}>`;
    return body.split(/\n\s*\n/).map(b => {
      const ls = b.trim().split("\n"), f = ls[0];
      if (f.startsWith("## ")) return `<h2>${inline(f.slice(3))}</h2>` + (ls.length > 1 ? html(ls.slice(1).join("\n")) : "");
      if (f.startsWith("@")) return ls.map(l => `<figure data-fig="${esc(l.slice(1).trim())}"></figure>`).join("");
      if (f.startsWith("- ")) return wrap(ls, /^- /, "ul");
      if (/^\d+\. /.test(f)) return wrap(ls, /^\d+\. /, "ol");
      if (f.startsWith("> ")) return `<div class="eg"><b>Example</b><p>${inline(ls.join(" ").slice(2))}</p></div>`;
      if (f.startsWith("! ")) return `<div class="warn"><b>Watch out</b><p>${inline(ls.join(" ").slice(2))}</p></div>`;
      if (f.startsWith("= ")) return `<p class="formula">${ls.map(l => inline(l.replace(/^= /, ""))).join("<br>")}</p>`;
      if (f.startsWith("|")) {
        const rows = ls.map(l => l.replace(/^\||\|$/g, "").split("|").map(c => inline(c.trim())));
        return `<div class="tbl"><table><thead><tr>${rows[0].map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      }
      return `<p>${inline(ls.join(" "))}</p>`;
    }).join("\n");
  }
  /** Every word must match; a title match outranks the summary, which outranks the body. */
  function search(items, q) {
    const ws = q.toLowerCase().split(/\s+/).filter(Boolean); if (!ws.length) return [];
    return items.map(x => {
      const T = x.title.toLowerCase(), S = (x.short || "").toLowerCase(), B = (x.body || "").toLowerCase(); let score = 0;
      for (const w of ws) { const s = T.startsWith(w) ? 12 : T.includes(w) ? 9 : S.includes(w) ? 4 : B.includes(w) ? 1 : 0; if (!s) return null; score += s; }
      return { x, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).map(r => r.x);
  }
  return { esc, inr, sma, ema, wilder, rsi, macd, bollinger, atr, supertrend, stochastic, vwap, obv, adx, psar, ichimoku, pivots, series, pnl, payoffFacts, option, costs, positionSize, expectancy, sip, dcf, fill, inline, parse, html, search };
})();
BH.tracks = [];
BH.track = (meta, text) => BH.tracks.push({ ...meta, lessons: BH.core.parse(text) });
