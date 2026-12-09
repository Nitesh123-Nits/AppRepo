// Paisa charts: small hand-built SVGs (no library, works offline). Colours come from CSS variables.
const Charts = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // Rounded "nice" ceiling for an axis: 7,300 → 8,000
  function niceMax(v) {
    if (v <= 0) return 1;
    const p = 10 ** Math.floor(Math.log10(v)), n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }

  // Grouped bars: income (left, green) and expense (right, coral) per bucket.
  // opts: { height, showIncome, fmt(paise) → axis label, highlight: bucket key, onlyExpense }
  function bars(buckets, { height = 180, showIncome = true, fmt = String, highlight = null } = {}) {
    const W = 340, H = height, top = 10, bottom = 22, left = 38, right = 4;
    const max = niceMax(Math.max(1, ...buckets.map(b => Math.max(b.expense, showIncome ? b.income : 0))));
    const n = buckets.length || 1, slot = (W - left - right) / n;
    const per = showIncome ? 2 : 1, gap = Math.min(4, slot * 0.18);
    const bw = Math.max(1.5, Math.min(18, (slot - gap * 2) / per));
    const y = v => top + (H - top - bottom) * (1 - v / max);
    const grid = [0, 0.5, 1].map(f => { const v = max * f, yy = y(v).toFixed(1);
      return `<line x1="${left}" x2="${W - right}" y1="${yy}" y2="${yy}" class="grid"/><text x="${left - 6}" y="${(+yy + 3.5).toFixed(1)}" text-anchor="end" class="axis">${esc(fmt(v))}</text>`; }).join("");
    const every = Math.ceil(n / 8);
    let body = "";
    buckets.forEach((b, i) => {
      const x0 = left + slot * i + (slot - bw * per) / 2;
      const bar = (v, x, cls) => { const h = Math.max(v ? 2 : 0, H - bottom - y(v)); return h ? `<rect x="${x.toFixed(1)}" y="${(H - bottom - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(3, bw / 2).toFixed(1)}" class="${cls}"/>` : ""; };
      const dim = highlight && b.key !== highlight ? " dim" : "";
      if (showIncome) body += bar(b.income, x0, "b-in" + dim);
      body += bar(b.expense, x0 + (showIncome ? bw : 0), "b-ex" + dim);
      if (i % every === 0 || i === n - 1 && n <= 12) body += `<text x="${(left + slot * i + slot / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" class="axis">${esc(b.label)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trend chart">${grid}${body}</svg>`;
  }

  // Donut of shares. items: [{ amount, color }]; centre: { big, small }
  function donut(items, { size = 168, thick = 22, big = "", small = "" } = {}) {
    const r = (size - thick) / 2, c = size / 2, C = 2 * Math.PI * r;
    const total = items.reduce((a, b) => a + b.amount, 0);
    let off = 0, arcs = "";
    if (!total) arcs = `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${thick}"/>`;
    else for (const it of items) {
      const len = C * it.amount / total, gapLen = items.length > 1 ? Math.min(2, len / 3) : 0;
      arcs += `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${it.color}" stroke-width="${thick}" stroke-dasharray="${Math.max(0, len - gapLen).toFixed(2)} ${(C - len + gapLen).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 ${c} ${c})"/>`;
      off += len;
    }
    return `<svg class="donut" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Category split">${arcs}
      <text x="${c}" y="${c - 2}" text-anchor="middle" class="d-big">${esc(big)}</text><text x="${c}" y="${c + 16}" text-anchor="middle" class="d-small">${esc(small)}</text></svg>`;
  }

  // Thin progress ring for budgets. ratio may exceed 1.
  function ring(ratio, { size = 54, thick = 6 } = {}) {
    const r = (size - thick) / 2, c = size / 2, C = 2 * Math.PI * r, f = Math.min(1, Math.max(0, ratio));
    const cls = ratio > 1 ? "over" : ratio > 0.85 ? "warn" : "ok";
    return `<svg class="ring ${cls}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${c}" cy="${c}" r="${r}" class="rt" stroke-width="${thick}" fill="none"/>
      <circle cx="${c}" cy="${c}" r="${r}" class="rv" stroke-width="${thick}" fill="none" stroke-linecap="round" stroke-dasharray="${(C * f).toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 ${c} ${c})"/>
      <text x="${c}" y="${c + 4}" text-anchor="middle" class="rl">${Math.round(ratio * 100)}%</text></svg>`;
  }

  return { bars, donut, ring, niceMax };
})();
