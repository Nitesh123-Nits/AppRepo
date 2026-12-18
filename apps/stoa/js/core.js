// Pure helpers for Stoa (no DOM): escaping, reading time, daily pick, search, backup sanitising.
globalThis.StoaCore = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = n => String(n).padStart(2, "0");
  const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // A stable index for a given day: the same item all day, a different one tomorrow. 7 is coprime with most list sizes.
  const dayNumber = key => { const [y, m, d] = key.split("-").map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5); };
  const pickIndex = (n, key = dkey(), salt = 0) => n > 0 ? (((dayNumber(key) + salt) * 7) % n + n) % n : 0;
  const pick = (arr, key = dkey(), salt = 0) => arr.length ? arr[pickIndex(arr.length, key, salt)] : undefined;
  const words = text => String(text || "").trim().split(/\s+/).filter(Boolean).length;
  const readMins = (parts, wpm = 200) => Math.max(1, Math.round(words((parts || []).join(" ")) / wpm));
  // Case-insensitive search. Every term must match; title hits rank above body hits.
  const search = (items, query, limit = 40) => {
    const terms = String(query || "").toLowerCase().split(/\s+/).filter(t => t.length > 1);
    if (!terms.length) return [];
    const out = [];
    for (const it of items) {
      const title = String(it.title || "").toLowerCase(), text = String(it.text || "").toLowerCase();
      if (!terms.every(t => title.includes(t) || text.includes(t))) continue;
      out.push({ it, score: terms.reduce((s, t) => s + (title.includes(t) ? 10 : 0) + (text.includes(t) ? 1 : 0), 0) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, limit).map(x => x.it);
  };
  const prefs = raw => {
    const o = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const scale = [0.9, 1, 1.12, 1.25].includes(o.scale) ? o.scale : 1;
    const theme = ["dark", "light", "system"].includes(o.theme) ? o.theme : "dark";
    const bm = Array.isArray(o.bm) ? [...new Set(o.bm.filter(x => typeof x === "string" && /^[\w:-]{1,40}$/.test(x)))].slice(0, 500) : [];
    const last = typeof o.last === "string" && /^[\w:-]{1,40}$/.test(o.last) ? o.last : "";
    return { v: 2, theme, scale, bm, last };
  };
  return { esc, dkey, dayNumber, pickIndex, pick, words, readMins, search, prefs };
})();
