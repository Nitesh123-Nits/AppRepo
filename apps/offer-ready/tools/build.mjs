// Builds ../js/content.js (the app's offline content bundle) and the backend seed
// (java/offer-ready/src/main/resources/seed/questions.json) from content/<module>/<NN-chapter>.md.
//
//   node build.mjs           write both outputs
//   node build.mjs --check   fail if an output is stale or the content is invalid (CI)
//
// File format (one file = one chapter):
//   title: Collections Framework          <- chapter header (key: value lines)
//   blurb: One line shown under the title
//   <optional Markdown intro: pattern card, template code…>
//   ## Question title                     <- one question
//   id: hashmap-internals                  <- optional, defaults to a slug of the title
//   level: Easy | Medium | Hard
//   time: 10                               <- minutes to prepare
//   type: concept | coding | problem | design | scenario | behavioral
//   tags: a, b, c
//   related: other-id, another-id
//   lists: top50, top75                     <- DSA preparation lists
//   lc: 1                                   <- LeetCode number (problems)
//   leetcode: two-sum                       <- LeetCode problem slug: links to leetcode.com/problems/<slug>/
//   pattern: two-pointers                   <- DSA pattern chapter id (problems in other chapters)
//   ### Quick / ### Answer / ### Code / ### Key points / ### Mistakes / ### Follow-ups / any other heading
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";
import hljs from "highlight.js";
import { SCENES as BB } from "./illus/scenes-bb.mjs";
import { SCENES as CORE } from "./illus/scenes-core.mjs";
import { SCENES as MORE } from "./illus/scenes-more.mjs";
import { SCENES as DSA } from "./illus/scenes-dsa.mjs";
import { ROADMAPS } from "./roadmaps.mjs";
import { LINKS } from "./roadmap-links.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const CONTENT = join(here, "content");
const OUT = join(here, "..", "js", "content.js");
const SEED = join(here, "..", "..", "..", "java", "offer-ready", "src", "main", "resources", "seed", "questions.json");
const CHECK = process.argv.includes("--check");
const DRAFT = process.argv.includes("--draft"); // while writing: allow dangling links and empty modules

// Module order = navigation order.
export const MODULES = [
  { id: "dsa", title: "DSA", long: "Data Structures & Algorithms", icon: "dsa", blurb: "Pattern-first problem solving: 30 patterns, fundamentals and the must-solve list with clean Java." },
  { id: "java", title: "Java", long: "Core Java", icon: "java", blurb: "Language, collections, Java 8+, concurrency and the JVM, at the depth senior rounds expect." },
  { id: "spring", title: "Spring Boot", long: "Spring & Spring Boot", icon: "spring", blurb: "Core container, Boot, persistence and security: how it works under the annotations." },
  { id: "backend", title: "Backend", long: "Backend & Microservices", icon: "backend", blurb: "APIs, messaging, resilience, data consistency and caching across services." },
  { id: "lld", title: "LLD", long: "Low-Level Design", icon: "lld", blurb: "OOP, SOLID, the GoF patterns and 25 machine-coding problems sized for a 60-minute round." },
  { id: "hld", title: "HLD", long: "High-Level Design", icon: "hld", blurb: "Fundamentals, the building blocks catalogue and 25 system design problems, each driven through the same framework." },
  { id: "database", title: "Database", long: "Database & SQL", icon: "db", blurb: "SQL you write on a whiteboard, indexes and plans, transactions and NoSQL modelling." },
  { id: "cloud", title: "Cloud & DevOps", long: "Cloud & DevOps", icon: "cloud", blurb: "AWS building blocks, containers, Kubernetes and delivery pipelines, interview-sized." },
  { id: "ai", title: "AI Engineering", long: "AI Engineering for Backend Engineers", icon: "ai", blurb: "LLMs, RAG, agents and running AI features in a Spring Boot backend." },
  { id: "production", title: "Production", long: "Production Debugging", icon: "prod", blurb: "25 incidents, each worked through the same 10-step troubleshooting template." },
  { id: "behavioral", title: "Behavioral", long: "Behavioral & Managerial", icon: "talk", blurb: "Answer structures for the stories every loop asks for." },
];
const TYPES = new Set(["concept", "coding", "problem", "design", "scenario", "behavioral"]);
const LEVELS = new Set(["Easy", "Medium", "Hard"]);
const LISTS = { top50: "Top 50 must-solve", top75: "Top 75 interview set", top150: "Top 150 (extended)" };

// Canonical section keys. Headings not listed are kept under their own (slugged) key and title.
const SECTION_KEYS = {
  "quick": "quick", "quick answer": "quick",
  "explanation": "explain", "concept": "explain", "explain": "explain",
  "answer": "answer", "expected answer": "answer",
  "problem": "statement", "statement": "statement",
  "example": "example", "examples": "example",
  "constraints": "constraints",
  "approach": "approach", "intuition": "intuition",
  "complexity": "complexity",
  "code": "code", "java": "code", "solution": "code",
  "real world": "realworld", "real-world example": "realworld", "in production": "realworld",
  "key points": "keypoints", "what the interviewer expects": "keypoints",
  "edge cases": "edge",
  "mistakes": "mistakes", "common mistakes": "mistakes",
  "follow-ups": "followups", "follow-up questions": "followups",
};

const slug = s => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const strip = h => h.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();


// Mermaid renders `class A { +a() +b() }` written on one line as a single member, so content may use the compact
// one-line form and the build expands it to one member per line.
function expandClassMembers(src) {
  if (!/^\s*classDiagram/.test(src)) return src;
  return src.split("\n").map(line => {
    const m = line.match(/^(\s*)(class\s+[^{]+?)\s*\{(.*)\}\s*$/);
    if (!m) return line;
    const members = m[3].trim().split(/\s+(?=[+\-#~][A-Za-z_<]|<<)/).map(x => x.trim()).filter(Boolean);
    return `${m[1]}${m[2]} {\n${members.map(x => `${m[1]}  ${x}`).join("\n")}\n${m[1]}}`;
  }).join("\n");
}

// Illustrations: a paragraph holding only ![caption](illus:<scene>) becomes an inline, theme-aware SVG figure.
export const ILLUS = { ...BB, ...CORE, ...MORE, ...DSA };
const illusUsed = new Set();
function figure(href, caption) {
  const name = href.slice(6);
  if (!ILLUS[name]) { errors.push(`unknown illustration ${name}`); return ""; }
  illusUsed.add(name);
  return `<figure class="illus">${ILLUS[name]()}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ""}</figure>\n`;
}

const errors = [];
const marked = new Marked({ gfm: true });
const CALLOUTS = { TIP: "Tip", NOTE: "Note", WARN: "Pitfall", INTERVIEW: "Say this", KEY: "Key idea" };
marked.use({
  renderer: {
    paragraph({ tokens }) {
      if (tokens.length === 1 && tokens[0].type === "image" && tokens[0].href.startsWith("illus:")) return figure(tokens[0].href, tokens[0].text);
      return `<p>${this.parser.parseInline(tokens)}</p>\n`;
    },
    image({ href, text, title }) {
      if (href.startsWith("illus:")) return figure(href, text);
      return `<img src="${esc(href)}" alt="${esc(text || "")}"${title ? ` title="${esc(title)}"` : ""} loading="lazy">`;
    },
    code({ text, lang }) {
      lang = (lang || "").trim().split(/\s+/)[0];
      if (lang === "mermaid") { text = expandClassMembers(text); return `<div class="mmd" data-src="${esc(text)}"><pre class="mmd-src">${esc(text)}</pre></div>\n`; }
      const html = lang && hljs.getLanguage(lang) ? hljs.highlight(text, { language: lang, ignoreIllegals: true }).value : esc(text);
      const label = lang ? `<span class="lang">${esc(lang)}</span>` : "";
      return `<div class="code">${label}<button class="copy" type="button" aria-label="Copy code">Copy</button><pre><code>${html}</code></pre></div>\n`;
    },
    blockquote({ tokens }) {
      let body = this.parser.parse(tokens);
      const m = body.match(/^<p>\[!(TIP|NOTE|WARN|INTERVIEW|KEY)\]\s*/);
      if (m) return `<aside class="callout ${m[1].toLowerCase()}"><b class="ct">${CALLOUTS[m[1]]}</b>${body.replace(m[0], "<p>")}</aside>\n`;
      return `<blockquote>${body}</blockquote>\n`;
    },
    table(token) {
      const head = token.header.map(c => `<th>${this.parser.parseInline(c.tokens)}</th>`).join("");
      const rows = token.rows.map(r => "<tr>" + r.map(c => `<td>${this.parser.parseInline(c.tokens)}</td>`).join("") + "</tr>").join("\n");
      return `<div class="tbl"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>\n`;
    },
  },
});

function readMeta(lines, start) {
  const meta = {};
  let i = start;
  for (; i < lines.length; i++) {
    const m = lines[i].match(/^([a-z]+):\s*(.*)$/);
    if (!m) break;
    meta[m[1]] = m[2].trim();
  }
  return { meta, next: i };
}
const list = v => (v ? v.split(",").map(s => s.trim()).filter(Boolean) : []);

const chapters = [];
const questions = [];
const seen = new Map();

for (const mod of MODULES) {
  const dir = join(CONTENT, mod.id);
  if (!existsSync(dir)) { if (!DRAFT) errors.push(`module ${mod.id}: no content folder`); continue; }
  for (const f of readdirSync(dir).filter(f => /^\d\d-.*\.md$/.test(f)).sort()) {
    const file = `${mod.id}/${f}`;
    const src = readFileSync(join(dir, f), "utf8").replace(/\r\n/g, "\n");
    if ((src.match(/^```/gm) || []).length % 2) errors.push(`${file}: unbalanced code fence`);
    const blocks = src.split(/^## (?!#)/m);
    const head = blocks.shift().split("\n");
    const { meta: cm, next } = readMeta(head, 0);
    const chId = f.replace(/^\d\d-/, "").replace(/\.md$/, "");
    if (!cm.title) errors.push(`${file}: missing chapter title`);
    const chapter = { id: chId, module: mod.id, title: cm.title || chId, blurb: cm.blurb || "", group: cm.group || "",
      intro: marked.parse(head.slice(next).join("\n").trim()), questions: [] };
    if (seen.has(`ch:${chId}`)) errors.push(`${file}: duplicate chapter id ${chId}`);
    seen.set(`ch:${chId}`, file);
    for (const block of blocks) {
      const lines = block.split("\n");
      const title = lines[0].trim();
      const { meta, next: n2 } = readMeta(lines, 1);
      const id = meta.id || slug(title);
      const where = `${file} › ${title}`;
      if (seen.has(id)) errors.push(`${where}: duplicate id ${id} (also in ${seen.get(id)})`);
      seen.set(id, file);
      const type = meta.type || (mod.id === "behavioral" ? "behavioral" : "concept");
      if (!TYPES.has(type)) errors.push(`${where}: bad type ${type}`);
      const level = meta.level || "Medium";
      if (!LEVELS.has(level)) errors.push(`${where}: bad level ${level}`);
      const sections = [];
      const body = lines.slice(n2).join("\n");
      const parts = body.split(/^### /m);
      if (parts.shift().trim()) errors.push(`${where}: text before the first ### section`);
      for (const p of parts) {
        const nl = p.indexOf("\n");
        const st = (nl < 0 ? p : p.slice(0, nl)).trim();
        const md = nl < 0 ? "" : p.slice(nl + 1).trim();
        if (!md) { errors.push(`${where}: empty section ${st}`); continue; }
        const key = SECTION_KEYS[st.toLowerCase()] || slug(st);
        sections.push({ k: key, t: st, h: marked.parse(md) });
      }
      const sec = k => sections.find(s => s.k === k);
      if (!sec("quick")) errors.push(`${where}: missing ### Quick`);
      if (type === "problem") for (const k of ["statement", "example", "approach", "complexity", "code", "edge"]) if (!sec(k)) errors.push(`${where}: problem missing ${k}`);
      if (type === "problem" && mod.id === "dsa" && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(meta.leetcode || "")) errors.push(`${where}: DSA problem needs leetcode: <slug>`);
      for (const l of list(meta.lists)) if (!LISTS[l]) errors.push(`${where}: unknown list ${l}`);
      const words = body.replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter(Boolean).length;
      const q = {
        id, title, module: mod.id, chapter: chId, type, level,
        time: Number(meta.time) || Math.max(3, Math.round(words / 120)),
        tags: list(meta.tags), related: list(meta.related), lists: list(meta.lists),
        lc: meta.lc ? Number(meta.lc) : undefined, leetcode: meta.leetcode || undefined, premium: meta.premium === "yes" || undefined, pattern: meta.pattern || (mod.id === "dsa" && type === "problem" ? chId : undefined),
        companies: list(meta.companies), // only verified associations, with source in meta.source
        source: meta.source || undefined,
        sections,
      };
      questions.push(q);
      chapter.questions.push(id);
    }
    chapters.push(chapter);
  }
}

// Companies (content/companies.md): "## Name" blocks with fields and ### sections.
const companies = [];
{
  const src = existsSync(join(CONTENT, "companies.md")) ? readFileSync(join(CONTENT, "companies.md"), "utf8") : "";
  const blocks = src.split(/^## /m).slice(1);
  for (const block of blocks) {
    const lines = block.split("\n");
    const name = lines[0].trim();
    const { meta, next } = readMeta(lines, 1);
    const parts = lines.slice(next).join("\n").split(/^### /m).slice(1);
    const sections = parts.map(p => { const nl = p.indexOf("\n"); return { k: slug(p.slice(0, nl)), t: p.slice(0, nl).trim(), h: marked.parse(p.slice(nl + 1).trim()) }; });
    companies.push({ id: meta.id || slug(name), name, kind: meta.kind || "product", focus: list(meta.focus), practice: list(meta.practice), sections });
  }
}

// Cross references: related ids, company practice ids and [[id]] / [[id|label]] links in html.
const byId = new Map(questions.map(q => [q.id, q]));
const chById = new Map(chapters.map(c => [c.id, c]));
const linkify = (html, from) => html.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_, id, label) => {
  const t = byId.get(id) || chById.get(id);
  if (!t) { if (!DRAFT) errors.push(`${from}: broken link [[${id}]]`); return label || id; }
  return `<a class="xref" href="#/${byId.has(id) ? "q" : "c"}/${id}">${label || t.title}</a>`;
});
for (const q of questions) {
  // related may name questions or chapters
  q.relatedChapters = q.related.filter(r => !byId.has(r) && chById.has(r));
  if (DRAFT) q.related = q.related.filter(r => byId.has(r) || chById.has(r));
  for (const r of q.related) if (!byId.has(r) && !chById.has(r)) errors.push(`${q.id}: related id ${r} not found`);
  q.related = q.related.filter(r => byId.has(r));
  if (q.pattern && !chById.has(q.pattern)) errors.push(`${q.id}: pattern ${q.pattern} not found`);
  for (const s of q.sections) s.h = linkify(s.h, q.id);
}
for (const c of chapters) c.intro = linkify(c.intro, c.id);
for (const co of companies) {
  for (const p of co.practice) if (!byId.has(p)) errors.push(`company ${co.id}: practice id ${p} not found`);
  for (const s of co.sections) s.h = linkify(s.h, co.id);
}
// Roadmaps: every topic must lead to a question or chapter that exists.
const roadmaps = {};
for (const [key, R] of Object.entries(ROADMAPS)) {
  const links = LINKS[key] || {}, used = new Set();
  const topic = (stage, label) => {
    const id = links[label]; used.add(label);
    if (!byId.has(id) && !chById.has(id)) { if (!DRAFT) errors.push(`roadmap ${key} › ${stage} › ${label}: no link in roadmap-links.mjs, or unknown id ${id}`); return [label, ""]; }
    return [label, `#/${byId.has(id) ? "q" : "c"}/${id}`];
  };
  roadmaps[key] = R.stages.map(([t, ch, , must, deeper]) => {
    if (!chById.has(ch) && !DRAFT) errors.push(`roadmap ${key} › ${t}: unknown chapter ${ch}`);
    return { t, ch, must: must.map(x => topic(t, x)), deep: deeper.map(x => topic(t, x)) };
  });
  for (const l of Object.keys(links)) if (!used.has(l)) errors.push(`roadmap-links ${key}: "${l}" is not on the roadmap`);
}
if (!DRAFT) for (const m of MODULES) if (!chapters.some(c => c.module === m.id)) errors.push(`module ${m.id} has no chapters`);

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
const illusUnused = Object.keys(ILLUS).filter(k => !illusUsed.has(k));

const modules = MODULES.filter(m => !DRAFT || chapters.some(c => c.module === m.id)).map(m => ({ ...m, chapters: chapters.filter(c => c.module === m.id).map(c => c.id) }));
const lists = Object.entries(LISTS).map(([id, title]) => ({ id, title, ids: questions.filter(q => q.lists.includes(id)).map(q => q.id) })).filter(l => l.ids.length);
const data = { modules, chapters, questions, companies, lists, roadmaps };
const out = `// GENERATED by tools/build.mjs from tools/content/**/*.md: do not edit by hand.\nwindow.OR_CONTENT = ${JSON.stringify(data)};\n`;

// Backend seed: metadata + quick answer + key points as plain text (the clients ship the full rendered bundle).
const plain = (q, k) => { const s = q.sections.find(x => x.k === k); return s ? strip(s.h) : ""; };
const seed = JSON.stringify({
  modules: modules.map(({ id, title, long }) => ({ id, title, long })),
  chapters: chapters.map(({ id, module, title, blurb }) => ({ id, module, title, blurb })),
  questions: questions.map(q => ({ id: q.id, title: q.title, module: q.module, chapter: q.chapter, type: q.type, level: q.level,
    time: q.time, tags: q.tags, lists: q.lists, quick: plain(q, "quick"), keyPoints: plain(q, "keypoints") })),
}, null, 1) + "\n";

if (CHECK) {
  const stale = [];
  if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== out) stale.push("apps/offer-ready/js/content.js");
  if (!existsSync(SEED) || readFileSync(SEED, "utf8") !== seed) stale.push("java/offer-ready/src/main/resources/seed/questions.json");
  if (stale.length) { console.error(`stale: ${stale.join(", ")}: run node apps/offer-ready/tools/build.mjs and commit`); process.exit(1); }
  console.log(`OK: ${questions.length} questions in ${chapters.length} chapters, ${companies.length} companies`);
} else {
  writeFileSync(OUT, out);
  mkdirSync(dirname(SEED), { recursive: true });
  writeFileSync(SEED, seed);
  console.log(`wrote js/content.js (${Math.round(out.length / 1024)} KB) and backend seed: ${questions.length} questions, ${chapters.length} chapters, ${companies.length} companies`);
  for (const m of modules) console.log(`  ${m.title.padEnd(16)} ${String(questions.filter(q => q.module === m.id).length).padStart(4)} questions, ${m.chapters.length} chapters`);
  for (const l of lists) console.log(`  list ${l.title}: ${l.ids.length}`);
  console.log(`  illustrations: ${illusUsed.size} used${illusUnused.length ? `, unused: ${illusUnused.join(", ")}` : ""}`);
}
