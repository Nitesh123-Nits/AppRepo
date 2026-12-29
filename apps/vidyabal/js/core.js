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
  /** Lower case, and Hindi letters with or without the dot below are treated as the same. */
  fold: s => s.toLowerCase().normalize("NFD").replace(/[\u093c\u0300-\u036f]/g, ""),
  /** `text` maps a chapter to its text in the current language. */
  search(chapters, q, text = c => c) {
    const words = this.fold(q).split(/\s+/).filter(Boolean);
    return chapters.filter(c => {
      const x = text(c), all = this.fold([c.n, x.t, x.o || "", x.idea, ...x.ex, ...x.use].join(" "));
      return words.every(w => all.includes(w));
    });
  },
  /** Pairs every English chapter with its Hindi text (line order is described at the top of each js/hi file). */
  buildHindi(books, hi) {
    const map = new Map();
    for (const b of books) {
      const blocks = hi[b.key].trim().split(/\n\s*\n/);
      if (blocks.length !== b.chapters.length) throw new Error(`Hindi ${b.key}: ${blocks.length} chapters`);
      b.chapters.forEach((c, i) => {
        const l = blocks[i].split("\n"), x = { t: l.shift(), idea: l.shift() };
        if (c.qt) x.qt = l.shift();
        if (c.why) x.why = l.shift();
        if (c.back) x.ex = [l.shift(), l.shift()];
        else { const e = l.shift().split(" :: "); x.ex = e[1] ? e : [hi.ui.examples[c.ex[0]], e[0]]; }
        x.use = l.shift().split(" | ");
        if (c.back) x.back = l.shift();
        x.guard = l.shift();
        if (b.key === "niti") x.o = c.o.replace(/verses?/, "श्लोक").replace("and", "और").replace(/(\d+) to (\d+)/, "$1 से $2");
        if (l.length || !x.guard || x.use.length !== 3 || !x.ex[0]) throw new Error(`Hindi ${b.key} ${i + 1}: wrong number of lines`);
        map.set(c, x);
      });
    }
    return map;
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
