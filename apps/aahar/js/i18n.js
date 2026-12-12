// Translation layer. Views stay in English; this rewrites the rendered text for the chosen language.
// To add a language: write its data and UI files like hi-data.js / hi-ui.js and add one entry to LANGS.
(g => {
const LANGS = {
  en: { name: "English", short: "EN" },
  hi: { name: "हिन्दी", short: "हिं", data: () => g.HI_DATA, ui: () => g.HI_UI, patterns: () => g.HI_PATTERNS },
};
const ATTRS = ["placeholder", "aria-label", "title", "alt"];
const cache = {};

// Exact strings, plus the pieces the views split out of them ("a|b" meal lists, "a, b" bullet lists).
function dictionary(code) {
  if (cache[code]) return cache[code];
  const exact = new Map(), folded = new Map();
  const add = (en, out) => { en = en.trim(); if (!en || exact.has(en)) return; out = out.trim(); exact.set(en, out); folded.set(en.toLowerCase(), out); };
  const all = Object.entries({ ...LANGS[code].data(), ...LANGS[code].ui() });
  all.forEach(([en, out]) => add(en, out));
  for (const [en, out] of all) for (const sep of ["|", ","]) {
    const bars = sep === "," && en.includes("|") ? [en.split("|"), out.split("|")] : [[en], [out]];
    bars[0].forEach((part, i) => {
      const a = part.split(sep), b = (bars[1][i] || "").split(sep);
      if (a.length > 1 && a.length === b.length) a.forEach((x, j) => add(x, b[j]));
    });
  }
  return cache[code] = { exact, folded, patterns: LANGS[code].patterns() };
}

// Returns the translation, or the input unchanged when there is none.
function translate(text, code) {
  if (code === "en" || !LANGS[code]) return text;
  const s = text.replace(/\s+/g, " ").trim();
  if (!s) return text;
  const { exact, folded, patterns } = dictionary(code);
  const find = x => exact.get(x) ?? folded.get(x.toLowerCase());
  let out = find(s);
  if (out === undefined && s.includes(" · ")) {
    const joined = s.split(" · ").map(x => translate(x, code)).join(" · ");
    if (joined !== s) out = joined;
  }
  for (let i = 0; out === undefined && i < patterns.length; i++) {
    const [re, template] = patterns[i], m = s.match(re);
    if (!m) continue;
    let known = true;
    const word = x => { const w = find(x); if (w === undefined) known = false; return w ?? x; };
    const result = template.replace(/\$(t|list)?(\d)/g, (_, kind, n) =>
      kind === "t" ? word(m[n]) : kind === "list" ? m[n].split(", ").map(word).join(", ") : m[n]);
    if (known) out = result;
  }
  return out === undefined ? text : text.match(/^\s*/)[0] + out + text.match(/\s*$/)[0];
}

// Rewrites text and visible attributes under root. Originals are remembered so switching back works.
const originals = new WeakMap();
function apply(root, code) {
  const swap = (node, key, current, write) => {
    const seen = originals.get(node) || originals.set(node, {}).get(node);
    if (!(key in seen)) seen[key] = current;
    const next = translate(seen[key], code);
    if (next !== current) write(next);
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = root; n; n = walker.nextNode()) {
    if (n.nodeType === 3) swap(n, "text", n.nodeValue, v => n.nodeValue = v);
    else for (const a of ATTRS) if (n.hasAttribute(a)) swap(n, a, n.getAttribute(a), v => n.setAttribute(a, v));
  }
}

g.I18N = { LANGS, translate, apply };
})(typeof globalThis !== "undefined" ? globalThis : this);
