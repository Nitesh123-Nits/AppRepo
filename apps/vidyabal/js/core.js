// Pure helpers (no DOM), tested in tests/.
globalThis.VBCore = {
  verdicts: { fair: "Use it freely", care: "Handle with care", trap: "Learn it to spot it" },
  esc: s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]),
  /** Resolves a drawing: raw notation, "p13" for law 13's drawing, or a name in figs.js. */
  figOf: c => /^p\d+$/.test(c.fig) ? VB.laws[c.fig.slice(1) - 1].fig : VB.figs[c.fig] || c.fig,
  /** "D 24 24 5;L M0 0H9" -> SVG markup. */
  fig(src, label) {
    const body = src.split(";").map(s => {
      const k = s[0], rest = s.slice(2), [x, y, r] = rest.split(" ");
      if (k === "D") return `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
      if (k === "O") return `<circle cx="${x}" cy="${y}" r="${r}"/>`;
      if (k === "F") return `<path d="${rest}" fill="currentColor"/>`;
      return `<path d="${rest}"${k === "H" ? ' stroke-dasharray="2.5 3"' : ""}/>`;
    }).join("");
    const a11y = label ? `role="img" aria-label="${this.esc(label)}"` : 'aria-hidden="true"';
    return `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" ${a11y}>${body}</svg>`;
  },
  search(chapters, q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return chapters.filter(c => {
      const text = [c.n, c.t, c.o || "", c.idea, ...c.ex, ...c.use].join(" ").toLowerCase();
      return words.every(w => text.includes(w));
    });
  },
  /** Reads the saved list of finished chapters; anything malformed is dropped. */
  parseRead(raw, total) {
    try {
      const a = JSON.parse(raw);
      return Array.isArray(a) ? [...new Set(a)].filter(n => Number.isInteger(n) && n >= 1 && n <= total) : [];
    } catch { return []; }
  },
  nextUnread(read, total) { for (let n = 1; n <= total; n++) if (!read.includes(n)) return n; return 1; }
};
