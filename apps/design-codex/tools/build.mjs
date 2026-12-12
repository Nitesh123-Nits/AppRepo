// Builds ../js/content.js from content/<NN-part>/<NN-slug>.md
//   node build.mjs          → write js/content.js
//   node build.mjs --check  → fail if js/content.js is stale or content is invalid (CI)
// Markdown extras: ```mermaid blocks (rendered in the app), ```java etc. (highlighted here),
// GitHub-style callouts: > [!TIP] / [!NOTE] / [!WARN] / [!INTERVIEW] / [!KEY]
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";
import hljs from "highlight.js";
import { buildScenes } from "./build-scenes.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const CONTENT = join(here, "content");
const OUT = join(here, "..", "js", "content.js");
const DRAFT = process.argv.includes("--draft"); // allow empty parts / dangling links while writing

// Part metadata. `track` groups parts into the HLD and LLD tabs.
const PARTS = {
  "hld-framework":  { track: "hld", n: 1, title: "The HLD Interview Framework", blurb: "How to drive a 45-minute system design round, step by step, with the numbers you must know." },
  "building-blocks":{ track: "hld", n: 2, title: "Building Blocks", blurb: "The components every large system is assembled from: load balancers, caches, databases, queues, CDNs, search…" },
  "distributed":    { track: "hld", n: 3, title: "Distributed Systems Concepts", blurb: "CAP, consistency, replication, consensus, clocks, transactions and failure — the theory behind the boxes." },
  "microservices":  { track: "hld", n: 4, title: "Microservices Concepts", blurb: "Decomposition, communication, data ownership, sagas, outbox, CQRS, resilience, deployment and observability." },
  "hld-questions":  { track: "hld", n: 5, title: "HLD Interview Questions", blurb: "The system design questions asked at top product companies, each solved end to end." },
  "lld-framework":  { track: "lld", n: 6, title: "The LLD Interview Framework", blurb: "How to run a machine-coding / object-design round, plus OOP, SOLID and UML essentials." },
  "patterns":       { track: "lld", n: 7, title: "Design Patterns", blurb: "All 23 GoF patterns plus the modern ones, with Java code, when to use which, and how to answer pattern questions." },
  "lld-questions":  { track: "lld", n: 8, title: "LLD Interview Questions", blurb: "Splitwise, Parking Lot, BookMyShow, Elevator and the rest — requirements, class design and working Java code." },
};

const SCENE_DIR = join(here, "scenes");
const SCENE_OUT = join(here, "..", "js", "scenes.js");
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = s => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function parseFront(src, file) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) throw new Error(`${file}: missing front matter`);
  const meta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: src.slice(m[0].length) };
}

function makeMarked(headings) {
  const marked = new Marked({ gfm: true });
  const CALLOUTS = { TIP: "Tip", NOTE: "Note", WARN: "Pitfall", INTERVIEW: "Interview tip", KEY: "Key idea" };
  marked.use({
    renderer: {
      code({ text, lang }) {
        lang = (lang || "").trim().split(/\s+/)[0];
        if (lang === "mermaid") return `<div class="mmd" data-src="${esc(text)}"><pre class="mmd-src">${esc(text)}</pre></div>\n`;
        let html;
        if (lang && hljs.getLanguage(lang)) html = hljs.highlight(text, { language: lang, ignoreIllegals: true }).value;
        else html = esc(text);
        const label = lang ? `<span class="lang">${esc(lang)}</span>` : "";
        return `<div class="code">${label}<button class="copy" aria-label="Copy code">Copy</button><pre><code>${html}</code></pre></div>\n`;
      },
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const id = slug(inner);
        if (depth === 2 || depth === 3) headings.push({ d: depth, id, t: inner.replace(/<[^>]+>/g, "") });
        return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
      },
      blockquote({ tokens }) {
        let body = this.parser.parse(tokens);
        const m = body.match(/^<p>\[!(TIP|NOTE|WARN|INTERVIEW|KEY)\]\s*/);
        if (m) {
          body = body.replace(m[0], "<p>");
          return `<aside class="callout ${m[1].toLowerCase()}"><b class="ct">${CALLOUTS[m[1]]}</b>${body}</aside>\n`;
        }
        return `<blockquote>${body}</blockquote>\n`;
      },
      table(token) {
        // default table, wrapped so it scrolls on phones
        const head = token.header.map(c => `<th${c.align ? ` style="text-align:${c.align}"` : ""}>${this.parser.parseInline(c.tokens)}</th>`).join("");
        const rows = token.rows.map(r => "<tr>" + r.map(c => `<td${c.align ? ` style="text-align:${c.align}"` : ""}>${this.parser.parseInline(c.tokens)}</td>`).join("") + "</tr>").join("\n");
        return `<div class="tbl"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>\n`;
      },
    },
  });
  return marked;
}

const errors = [];
const chapters = [];
const seen = new Set();
const partDirs = readdirSync(CONTENT).filter(d => /^\d\d-/.test(d)).sort();
for (const dir of partDirs) {
  const partId = dir.slice(3);
  if (!PARTS[partId]) { errors.push(`unknown part folder ${dir}`); continue; }
  const files = readdirSync(join(CONTENT, dir)).filter(f => f.endsWith(".md")).sort();
  for (const f of files) {
    const file = `${dir}/${f}`;
    const { meta, body } = parseFront(readFileSync(join(CONTENT, dir, f), "utf8"), file);
    const id = meta.id || f.replace(/^\d+-/, "").replace(/\.md$/, "");
    if (seen.has(id)) errors.push(`${file}: duplicate id ${id}`);
    seen.add(id);
    if (!meta.title) errors.push(`${file}: missing title`);
    if ((body.match(/^```/gm) || []).length % 2) errors.push(`${file}: unbalanced code fence`);
    const headings = [];
    let md = body;
    if (partId === "lld-questions" && md.includes("```java")) {
      // Every LLD solution is compiled and run by tools/check-java.mjs: tell the reader how to run it.
      md = md.replace("```java", "> [!NOTE] Complete, runnable Java 21 (compiled and run in CI). To try it: put the blocks in one `Main.java`, " +
        "add the standard imports (`java.util.*`, `java.util.concurrent.*`, `java.util.concurrent.atomic.*`, `java.util.concurrent.locks.*`, " +
        "`java.time.*`, `java.time.temporal.*`, `java.util.function.*`, `java.util.stream.*`) and drop the top-level `public` modifiers, or split into one file per class.\n\n```java");
    }
    const html = makeMarked(headings).parse(md);
    const words = body.replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter(Boolean).length;
    chapters.push({
      id, part: partId, title: meta.title, short: meta.short || "",
      summary: meta.summary || "",
      companies: meta.companies ? meta.companies.split(",").map(s => s.trim()).filter(Boolean) : [],
      level: meta.level || "",
      mins: Math.max(2, Math.round(words / 200)),
      diagrams: (body.match(/```mermaid/g) || []).length,
      headings, html,
    });
  }
}

// Cross-links: [[chapter-id]] or [[chapter-id|label]] inside the html
const byId = new Map(chapters.map(c => [c.id, c]));
for (const c of chapters) {
  c.html = c.html.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_, id, label) => {
    const t = byId.get(id);
    if (!t) { if (!DRAFT) errors.push(`${c.id}: broken link [[${id}]]`); return label || id; }
    return `<a class="xref" href="#/c/${id}">${label || t.title}</a>`;
  });
}

const parts = Object.entries(PARTS).map(([id, p]) => ({ id, ...p, chapters: chapters.filter(c => c.part === id).map(c => c.id) }));
if (!DRAFT) for (const p of parts) if (!p.chapters.length) errors.push(`part ${p.id} has no chapters`);

// Video walkthroughs: scenes/*.scene → ../js/scenes.js (format described in scenes/README.md)
const scenes = buildScenes(SCENE_DIR, byId, errors);
if (!DRAFT) for (const c of chapters) if ((c.part === "building-blocks" || c.part === "hld-questions") && !scenes[c.id]) errors.push(`${c.id}: no video scene in tools/scenes`);

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const sceneOut = `// GENERATED by tools/build.mjs from tools/scenes/*.scene: do not edit by hand.\nwindow.SCENES = ${JSON.stringify(scenes)};\n`;
const out = `// GENERATED by tools/build.mjs from tools/content/**/*.md: do not edit by hand.\nwindow.CODEX = ${JSON.stringify({ parts, chapters })};\n`;
if (process.argv.includes("--check")) {
  const cur = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
  const curScenes = existsSync(SCENE_OUT) ? readFileSync(SCENE_OUT, "utf8") : "";
  if (cur !== out || curScenes !== sceneOut) { console.error("js/content.js is stale: run node apps/design-codex/tools/build.mjs and commit it"); process.exit(1); }
  console.log(`OK: ${chapters.length} chapters, ${chapters.reduce((a, c) => a + c.diagrams, 0)} diagrams`);
} else {
  writeFileSync(OUT, out);
  writeFileSync(SCENE_OUT, sceneOut);
  console.log(`wrote js/scenes.js: ${Object.keys(scenes).length} videos`);
  const kb = Math.round(out.length / 1024);
  console.log(`wrote js/content.js: ${chapters.length} chapters, ${chapters.reduce((a, c) => a + c.diagrams, 0)} diagrams, ${kb} KB`);
  for (const p of parts) console.log(`  ${p.n}. ${p.title}: ${p.chapters.length}`);
}
