// Pure logic: search, routes, saved data and the live-library adapters. No DOM, so it runs under node --test.
const Core = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = s => { try { const u = new URL(String(s).trim()); return /^https?:$/.test(u.protocol) && (u.hostname.includes(".") || u.hostname === "localhost") ? u.href : ""; } catch { return ""; } };
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
  const plain = s => String(s ?? "").replace(/<[^>]*>/g, "").replace(/&quot;/g, '"').replace(/&#0?39;|&rsquo;|&lsquo;/g, "'").replace(/&hellip;/g, "…").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const clip = (s, n) => s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n) > n / 2 ? s.lastIndexOf(" ", n) : n).replace(/[\s,;:.]+$/, "") + "…";

  // ---- search ----
  const STOP = new Set("a an and the to of in on for how do i is are my me with want learn learning best free online what can you it from start get about".split(" "));
  const words = s => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{M}\p{N}+#]+/gu, " ").trim().split(" ").filter(Boolean);
  const terms = q => { const all = words(q), kept = all.filter(w => !STOP.has(w)); return kept.length ? kept : all; };
  function near(a, b) { // one typo: a changed, missing, extra or swapped letter
    if (a === b) return true; if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    const x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  }
  const hit = (term, list) => { let best = 0; for (const w of list) { if (w === term) return 1; if (term.length > 1 && w.startsWith(term)) best = Math.max(best, .8); else if (term.length > 4 && w.length > 3 && term.startsWith(w)) best = Math.max(best, .6); else if (near(term, w)) best = Math.max(best, .5); } return best; };
  const index = topics => topics.map(t => ({ t, name: words(t.name), alias: words(t.alias + " " + t.id), intro: words(t.intro), links: t.links.map(l => ({ l, title: words(l.title), rest: words(l.note + " " + host(l.url)) })) }));
  function search(ix, q) {
    const ts = terms(q); if (!ts.length) return { topics: [], links: [] };
    const phrase = words(q).join(" "), topics = [], links = [], seen = new Set();
    for (const x of ix) {
      let score = 0, matched = 0;
      for (const w of ts) { const s = Math.max(hit(w, x.name) * 10, hit(w, x.alias) * 7, x.intro.includes(w) ? 1.5 : 0); if (s) matched++; score += s; }
      if (x.name.join(" ") === phrase) score += 20; else if ((" " + x.t.alias.toLowerCase() + ",").includes(" " + phrase + ",")) score += 8;
      if (matched && score > 3) topics.push([score * matched / ts.length, x.t]);
      for (const r of x.links) {
        let s = 0, n = 0; for (const w of ts) { const v = Math.max(hit(w, r.title) * 8, hit(w, r.rest) * 3); if (v) n++; s += v; }
        if (n === ts.length && s > 2.5 && !seen.has(r.l.url)) { seen.add(r.l.url); links.push([s, { ...r.l, topic: x.t.id }]); }
      }
    }
    const sorted = a => a.sort((p, q) => q[0] - p[0]).map(p => p[1]), top = sorted(topics);
    return { topics: top.slice(0, 12), links: sorted(links).slice(0, 40) };
  }

  // ---- routes: plain #names made of letters, digits and hyphens ----
  const route = hash => { let h = String(hash || "").replace(/^#/, ""); try { h = decodeURIComponent(h); } catch { } const m = /^(c|t|find)-(.+)$/.exec(h); return m ? { view: m[1], id: m[2] } : { view: ["az", "explore", "saved"].includes(h) ? h : "home", id: "" }; };
  const findHash = q => { const s = words(q).join("-"); return /^[a-z0-9-]+$/.test(s) ? "find-" + s : ""; };

  function shuffled(list, seed) { // the same seed gives the same order
    const a = [...list]; let s = seed >>> 0 || 1; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a;
  }
  const dayNumber = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

  // ---- saved data ----
  const EMPTY = () => ({ v: 1, saved: {}, opened: {}, steps: {}, own: [] });
  function clean(raw) {
    const out = EMPTY(); if (!raw || typeof raw !== "object") return out;
    const text = (s, n) => typeof s === "string" ? s.slice(0, n) : "";
    for (const [k, x] of Object.entries(raw.saved || {})) { const url = safeUrl(k); if (url && x && text(x.title, 300)) out.saved[k] = { title: text(x.title, 300), note: text(x.note, 600), kind: text(x.kind, 40), at: +x.at || 0 }; }
    for (const [k, x] of Object.entries(raw.opened || {})) if (safeUrl(k)) out.opened[k] = +x || 1;
    for (const k of Object.keys(raw.steps || {})) if (/^[a-z0-9-]+:\d+$/.test(k)) out.steps[k] = 1;
    for (const x of Array.isArray(raw.own) ? raw.own : []) { const url = safeUrl(x?.url); if (url && text(x.title, 300) && text(x.topic, 80)) out.own.push({ topic: text(x.topic, 80), title: text(x.title, 300), url, note: text(x.note, 600) }); }
    return out;
  }
  const merge = (a, b) => { const out = clean(a), add = clean(b), key = x => x.topic + " " + x.url, have = new Set(out.own.map(key)); for (const k of ["saved", "opened", "steps"]) out[k] = { ...add[k], ...out[k] }; add.own.forEach(x => have.has(key(x)) || out.own.push(x)); return out; };

  // ---- live libraries: every source here is open and needs no key ----
  const enc = encodeURIComponent, PER = 8;
  const wiki = (site, name, kind) => ({
    name, kind, url: (q, p) => `https://${site}/w/api.php?action=query&list=search&srsearch=${enc(q)}&srlimit=${PER}&sroffset=${p * PER}&srprop=snippet&format=json&formatversion=2&origin=*`,
    read: j => ({ items: (j.query?.search || []).map(x => ({ title: x.title, url: `https://${site}/wiki/${enc(x.title.replace(/ /g, "_")).replace(/%2F/g, "/").replace(/%3A/g, ":")}`, note: clip(plain(x.snippet), 170) })), more: !!j.continue }),
    page: q => `https://${site}/w/index.php?search=${enc(q)}`,
  });
  const SOURCES = {
    wikipedia: wiki("en.wikipedia.org", "Wikipedia", "Article"),
    wikibooks: wiki("en.wikibooks.org", "Wikibooks", "Open textbook"),
    wikiversity: wiki("en.wikiversity.org", "Wikiversity", "Open course"),
    openlibrary: {
      name: "Open Library", kind: "Free book", url: (q, p) => `https://openlibrary.org/search.json?q=${enc(q + " ebook_access:public")}&fields=key,title,author_name,first_publish_year&limit=${PER}&page=${p + 1}`,
      read: (j, p) => ({ items: (j.docs || []).filter(d => /^\/works\/\w+$/.test(d.key || "")).map(d => ({ title: plain(d.title), url: "https://openlibrary.org" + d.key, note: [d.author_name?.slice(0, 2).join(" and "), d.first_publish_year].filter(Boolean).join(", ") })), more: (p + 1) * PER < (j.numFound || 0) }),
      page: q => `https://openlibrary.org/search?q=${enc(q)}&mode=ebooks`,
    },
    questions: {
      name: "Stack Exchange", kind: "Answered question", url: (q, p, site) => `https://api.stackexchange.com/2.3/search/advanced?q=${enc(q)}&site=${enc(site)}&accepted=True&order=desc&sort=votes&pagesize=${PER}&page=${p + 1}`,
      read: j => ({ items: (j.items || []).map(x => ({ title: plain(x.title), url: x.link, note: `${x.answer_count} ${x.answer_count === 1 ? "answer" : "answers"}, ${x.score} votes` })), more: !!j.has_more }),
      page: (q, site) => `https://${site === "stackoverflow" ? "stackoverflow.com" : site === "superuser" ? "superuser.com" : site + ".stackexchange.com"}/search?q=${enc(q)}`,
    },
    github: {
      name: "GitHub", kind: "Open-source project", url: (q, p) => `https://api.github.com/search/repositories?q=${enc(q)}&sort=stars&per_page=${PER}&page=${p + 1}`,
      read: (j, p) => ({ items: (j.items || []).map(x => ({ title: x.full_name, url: x.html_url, note: clip(plain(x.description || ""), 150) })), more: (p + 1) * PER < Math.min(j.total_count || 0, 1000) }),
      page: q => `https://github.com/search?type=repositories&q=${enc(q)}`,
    },
  };
  const sourcesFor = (cat, ask) => ["wikipedia", "openlibrary", "wikiversity", "wikibooks", ...(ask ? ["questions"] : []), ...(cat?.code ? ["github"] : [])];
  function interleave(lists) { const out = [], n = Math.max(0, ...lists.map(l => l.length)); for (let i = 0; i < n; i++) for (const l of lists) if (l[i]) out.push(l[i]); return out; }
  const ELSEWHERE = [["YouTube", q => `https://www.youtube.com/results?search_query=${enc(q + " tutorial")}`], ["Free courses", q => `https://www.classcentral.com/search?q=${enc(q)}&free=true`], ["Internet Archive", q => `https://archive.org/search?query=${enc(q)}`], ["Google Scholar", q => `https://scholar.google.com/scholar?q=${enc(q)}`], ["NPTEL and SWAYAM", q => `https://www.google.com/search?q=${enc(q + " site:nptel.ac.in OR site:swayam.gov.in")}`], ["MIT", q => `https://ocw.mit.edu/search/?q=${enc(q)}`]];

  return { esc, safeUrl, host, plain, clip, words, terms, near, index, search, route, findHash, shuffled, dayNumber, clean, merge, EMPTY, SOURCES, sourcesFor, interleave, ELSEWHERE };
})();
if (typeof module !== "undefined") module.exports = Core;
