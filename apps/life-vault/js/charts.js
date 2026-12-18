// Tiny SVG charts (no libraries): ring, month bars and donut.
const Charts = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // Score ring: value 0-100
  function ring(value, color, size = 118, stroke = 10) {
    const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, value)) / 100);
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Vault health ${value} out of 100">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line2)" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"
        stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})" class="ring-arc"/>
    </svg>`;
  }

  // Bars: [{label, total, key}], selected key highlighted; labelFmt formats the top value
  function bars(data, { selected, fmt }) {
    const W = 340, H = 168, padB = 22, padT = 20, n = data.length, gap = 6, bw = (W - gap * (n - 1)) / n;
    const max = Math.max(1, ...data.map(d => d.total));
    return `<svg viewBox="0 0 ${W} ${H}" class="bars" role="img" aria-label="Payments due per month">` + data.map((d, i) => {
      const h = d.total ? Math.max(4, (H - padB - padT) * d.total / max) : 2, x = i * (bw + gap), y = H - padB - h, on = d.key === selected;
      return `<g data-bar="${d.key}" tabindex="0" role="button" aria-label="${esc(d.label)} ${esc(fmt(d.total))}">
        <rect x="${x.toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" fill="transparent"/>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="${on ? "url(#brass)" : "var(--bar)"}" opacity="${d.total ? 1 : .5}"/>
        ${on && d.total ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" class="bar-v">${esc(fmt(d.total))}</text>` : ""}
        <text x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" class="bar-l${on ? " on" : ""}">${esc(d.label[0])}</text></g>`;
    }).join("") + `<defs><linearGradient id="brass" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--brass1)"/><stop offset="1" stop-color="var(--brass2)"/></linearGradient></defs></svg>`;
  }

  // Donut: [{value, color}]
  function donut(parts, centerTop, centerBottom, size = 150, stroke = 22) {
    const total = parts.reduce((s, p) => s + p.value, 0) || 1, r = (size - stroke) / 2, c = 2 * Math.PI * r;
    let acc = 0;
    const arcs = parts.map(p => { const len = c * p.value / total, el = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${p.color}" stroke-width="${stroke}"
      stroke-dasharray="${Math.max(0, len - 2).toFixed(1)} ${(c - Math.max(0, len - 2)).toFixed(1)}" stroke-dashoffset="${(-acc).toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`; acc += len; return el; }).join("");
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Yearly cost by category"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${stroke}"/>${arcs}
      <text x="50%" y="47%" text-anchor="middle" class="dn-t">${esc(centerTop)}</text><text x="50%" y="60%" text-anchor="middle" class="dn-b">${esc(centerBottom)}</text></svg>`;
  }
  return { ring, bars, donut };
})();
