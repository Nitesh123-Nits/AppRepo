// Builds js/content.js from tools/content/** and validates every reference.
// Usage: node apps/mobile-mastery/tools/build.mjs          (writes js/content.js)
//        node apps/mobile-mastery/tools/build.mjs --check  (CI: fails if content.js is stale or any problem is found)
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const C = join(root, "tools", "content");
const OUT = join(root, "js", "content.js");
const errs = [];
const err = m => errs.push(m);

// Official documentation hosts only: lesson links must point at the framework owners' docs.
const HOSTS = new Set(["docs.flutter.dev", "dart.dev", "pub.dev", "api.flutter.dev", "api.dart.dev", "reactnative.dev", "react.dev", "www.typescriptlang.org", "docs.expo.dev", "hermesengine.dev", "www.swift.org", "developer.apple.com", "developer.android.com", "firebase.google.com", "docs.swift.org", "redux-toolkit.js.org", "tanstack.com", "reactnavigation.org", "docs.swmansion.com", "zustand.docs.pmnd.rs", "wix.github.io", "docs.maestro.dev", "reactnative.dev", "hookform.io", "react-hook-form.com", "zod.dev", "docs.sentry.io", "owasp.org", "mas.owasp.org"]);
const LEVELS = { 1: "Absolute Beginner", 2: "Intermediate", 3: "Advanced", 4: "Expert and Mastery" };

// ---------- outline (tracks, levels, modules, topics) ----------
const tracks = [];
const OD = join(C, "outline");
for (const f of readdirSync(OD).filter(f => f.endsWith(".txt")).sort()) {
  let tr = null, lv = null, mod = null;
  for (const raw of readFileSync(join(OD, f), "utf8").replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("//")) continue;
    let m;
    if ((m = line.match(/^track:\s*(.*)$/))) {
      const [id, name, lang, blurb, color] = m[1].split("|").map(s => s.trim());
      tr = { id, name, lang, blurb, color, levels: [] }; tracks.push(tr); lv = mod = null;
    } else if ((m = line.match(/^L\s+(\d)\s*\|\s*(.*)$/))) {
      lv = { n: +m[1], name: m[2].trim(), modules: [] }; tr.levels.push(lv); mod = null;
      if (LEVELS[lv.n] === undefined) err(`${f}: unknown level ${lv.n}`);
    } else if ((m = line.match(/^M\s+(.*)$/))) {
      const [id, num, title, kind] = m[1].split("|").map(s => s.trim());
      if (!lv) { err(`${f}: module ${id} before a level`); continue; }
      mod = { id, num: num || "", title, lesson: kind === "lesson", topics: [] }; lv.modules.push(mod);
    } else if (line.startsWith("- ")) {
      if (!mod) { err(`${f}: topic outside a module: ${line}`); continue; }
      mod.topics.push(line.slice(2).trim());
    } else err(`${f}: cannot parse "${line}"`);
  }
}
const modules = tracks.flatMap(t => t.levels.flatMap(l => l.modules.map(m => ({ ...m, track: t.id, level: l.n }))));
{ const seen = new Set(); for (const m of modules) { if (seen.has(m.id)) err(`outline: duplicate module id ${m.id}`); seen.add(m.id); if (!m.topics.length) err(`outline: module ${m.id} has no topics`); } }

// ---------- generic helpers ----------
const FIELD = /^(Short|Detail|Mistake|Follow-up|Why|Hint|Solution|Explain|Input|Expected|Complexity):\s*(.*)$/;
// Splits an item body into its free text and its labelled fields. Fenced code stays inside the field it appears in.
function fields(text) {
  const out = { body: [], f: [] }; let cur = null, fence = false;
  for (const line of text.split("\n")) {
    if (/^```/.test(line)) fence = !fence;
    const m = !fence && !/^```/.test(line) && line.match(FIELD);
    if (m) { cur = { k: m[1], v: [m[2]] }; out.f.push(cur); continue; }
    (cur ? cur.v : out.body).push(line);
  }
  const get = k => out.f.filter(x => x.k === k).map(x => x.v.join("\n").trim());
  return { body: out.body.join("\n").trim(), get, one: k => get(k)[0] || "" };
}
// Splits markdown into chunks by a heading prefix, ignoring headings inside fenced code.
function split(text, prefix) {
  const out = []; let cur = null, fence = false;
  for (const line of text.split("\n")) {
    if (/^```/.test(line)) fence = !fence;
    if (!fence && line.startsWith(prefix)) { cur = { head: line.slice(prefix.length).trim(), lines: [] }; out.push(cur); continue; }
    if (cur) cur.lines.push(line);
  }
  return out.map(c => ({ head: c.head, text: c.lines.join("\n").trim() }));
}
const words = s => String(s).split(/\s+/).filter(Boolean).length;

// ---------- lessons ----------
const lessons = {};
const LROOT = join(C);
for (const dir of readdirSync(LROOT, { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== "outline")) {
  for (const f of readdirSync(join(LROOT, dir.name)).filter(f => f.endsWith(".md")).sort()) {
    const where = `${dir.name}/${f}`;
    const t = readFileSync(join(LROOT, dir.name, f), "utf8").replace(/\r/g, "");
    const m = t.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) { err(`${where}: missing front matter`); continue; }
    const fm = Object.fromEntries(m[1].split("\n").map(l => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
    const mod = modules.find(x => x.id === fm.module);
    if (!fm.id || !fm.title || !fm.blurb || !mod) { err(`${where}: needs id, title, blurb and a module that exists in the outline (got module "${fm.module}")`); continue; }
    if (lessons[fm.id]) { err(`${where}: duplicate lesson id ${fm.id}`); continue; }
    const L = { id: fm.id, track: mod.track, level: mod.level, module: mod.id, title: fm.title, blurb: fm.blurb, mins: +fm.mins || 0,
      objectives: (fm.objectives || "").split("|").map(s => s.trim()).filter(Boolean), prereqs: (fm.prereqs || "none") === "none" ? [] : fm.prereqs.split(",").map(s => s.trim()),
      links: (fm.links || "").split(";;").map(s => s.trim()).filter(Boolean).map(s => { const [title, url] = s.split("|").map(x => x.trim()); return { title, url }; }),
      sections: [], summary: "", quiz: [], exercises: [], interview: [] };
    for (const sec of split(m[2], "## ")) {
      if (sec.head === "Summary") L.summary = sec.text;
      else if (sec.head === "Knowledge check") {
        split(sec.text, "### ").forEach((q, i) => {
          const fl = fields(q.text); const opts = [];
          for (const line of fl.body.split("\n")) { const o = line.match(/^- (\[x\] )?(.*)$/); if (o) opts.push({ t: o[2].trim(), ok: !!o[1] }); }
          const item = { id: `${L.id}-q${i + 1}`, q: q.head, opts: opts.map(o => o.t), ans: opts.findIndex(o => o.ok), why: fl.one("Why") };
          if (opts.length < 3 || opts.filter(o => o.ok).length !== 1 || !item.why) err(`${where}: quiz "${q.head.slice(0, 40)}" needs >=3 options, exactly one [x], and Why:`);
          L.quiz.push(item);
        });
      } else if (sec.head === "Exercises") {
        split(sec.text, "### ").forEach((e, i) => {
          const dm = e.head.match(/^(.*?)\s*\{(easy|medium|hard)\}$/); const fl = fields(e.text);
          if (!dm) { err(`${where}: exercise "${e.head}" needs {easy|medium|hard}`); return; }
          const sol = fl.one("Solution").match(/```(\w*)\n([\s\S]*?)```/);
          const item = { id: `${L.id}-e${i + 1}`, title: dm[1], diff: dm[2], statement: fl.body, input: fl.one("Input"), expected: fl.one("Expected"), complexity: fl.one("Complexity"), hints: fl.get("Hint"), lang: sol ? sol[1] : "", solution: sol ? sol[2].trimEnd() : "", explain: fl.one("Explain") };
          if (!item.statement || !item.hints.length || !item.solution || !item.explain) err(`${where}: exercise "${dm[1]}" needs a statement, Hint:, Solution: with a code fence, and Explain:`);
          L.exercises.push(item);
        });
      } else if (sec.head === "Interview") {
        split(sec.text, "### ").forEach((q, i) => {
          const dm = q.head.match(/^(.*?)\s*\{(beginner|intermediate|advanced)\}$/); const fl = fields(q.text);
          if (!dm) { err(`${where}: interview "${q.head}" needs {beginner|intermediate|advanced}`); return; }
          const item = { id: `${L.id}-i${i + 1}`, q: dm[1], diff: dm[2], short: fl.one("Short"), detail: fl.one("Detail"), mistake: fl.one("Mistake"), follow: fl.one("Follow-up").split("|").map(s => s.trim()).filter(Boolean) };
          if (!item.short || !item.detail || !item.mistake || !item.follow.length) err(`${where}: interview "${dm[1].slice(0, 40)}" needs Short:, Detail:, Mistake:, Follow-up:`);
          L.interview.push(item);
        });
      } else if (sec.head) L.sections.push({ h: sec.head, md: sec.text });
    }
    // validation
    if (L.sections.length < 3) err(`${where}: needs at least 3 content sections`);
    if (L.objectives.length < 3) err(`${where}: needs at least 3 objectives`);
    if (!L.summary) err(`${where}: missing ## Summary`);
    if (L.quiz.length < 4) err(`${where}: needs at least 4 quiz questions (has ${L.quiz.length})`);
    if (L.exercises.length < 2) err(`${where}: needs at least 2 exercises`);
    if (L.interview.length < 3) err(`${where}: needs at least 3 interview questions`);
    if (L.links.length < 2) err(`${where}: needs at least 2 documentation links`);
    for (const l of L.links) { try { const u = new URL(l.url); if (u.protocol !== "https:" || !HOSTS.has(u.hostname)) err(`${where}: link host not on the official-docs list: ${l.url}`); } catch { err(`${where}: bad link "${l.url}"`); } }
    if (!L.mins) L.mins = Math.max(5, Math.round(words(L.sections.map(s => s.md).join(" ")) / 180));
    lessons[L.id] = L;
  }
}
for (const m of modules) if (m.lesson && !lessons[m.id]) err(`outline: module ${m.id} is marked "lesson" but has no lesson file`);
for (const L of Object.values(lessons)) { if (!modules.find(m => m.id === L.module).lesson) err(`${L.id}: its module is not marked "lesson" in the outline`); for (const p of L.prereqs) if (!lessons[p]) err(`${L.id}: prereq ${p} is not a lesson`); }

// ---------- topic coverage: every outline topic of a written module must be discussed in its lesson (keyword match) ----------
const STOP = new Set("and the a an of to in on for with vs or is are how what why when".split(" "));
const norm = s => s.toLowerCase().replace(/[^a-z0-9+#.\s-]/g, " ").replace(/\s+/g, " ");
const key = w => w.replace(/^\.+|\.+$/g, "").slice(0, 5);
function covered(topic, hay) {
  if (hay.includes(norm(topic).trim())) return true;
  const ws = norm(topic).split(" ").map(key).filter(w => w.length > 1 && !STOP.has(w));
  return ws.length > 0 && ws.every(w => hay.includes(w));
}
const missing = [];
for (const m of modules.filter(m => m.lesson)) {
  const L = lessons[m.id]; if (!L) continue;
  const hay = norm([L.sections.map(s => s.h + " " + s.md).join(" "), L.summary].join(" "));
  for (const t of m.topics) if (!covered(t, hay)) missing.push(`${m.id}: "${t}"`);
}
if (missing.length) err(`topics from the outline that the lesson never mentions (${missing.length}):\n  ` + missing.join("\n  "));

// ---------- comparison page ----------
const cmpText = existsSync(join(C, "compare.md")) ? readFileSync(join(C, "compare.md"), "utf8").replace(/\r/g, "") : "";
const cmpSecs = split(cmpText, "## ");
const compare = { intro: cmpText.split(/^## /m)[0].replace(/^# .*\n/, "").trim(), sections: cmpSecs.map(s => ({ h: s.head, md: s.text })) };
if (cmpText && cmpSecs.length < 8) err("compare.md: needs the comparison sections");

// ---------- unique ids across every searchable item ----------
{ const seen = new Set(); for (const L of Object.values(lessons)) for (const id of [L.id, ...L.quiz.map(x => x.id), ...L.exercises.map(x => x.id), ...L.interview.map(x => x.id)]) { if (seen.has(id)) err(`duplicate item id ${id}`); seen.add(id); } }

if (process.argv.includes("--dev")) for (const t of tracks) for (const l of t.levels) for (const m of l.modules) m.lesson = m.lesson && !!lessons[m.id]; // unwritten modules show as outline while drafting
const order = tracks.flatMap(t => t.levels.flatMap(l => l.modules.filter(m => m.lesson).map(m => m.id)));
const out = { tracks, levels: LEVELS, lessons, order, compare };
const js = "// Generated by tools/build.mjs from tools/content. Do not edit by hand.\nwindow.MM = " + JSON.stringify(out) + ";\n";
const stats = Object.values(lessons).reduce((a, L) => ({ q: a.q + L.quiz.length, e: a.e + L.exercises.length, i: a.i + L.interview.length, w: a.w + words(L.sections.map(s => s.md).join(" ")) }), { q: 0, e: 0, i: 0, w: 0 });
console.log(`tracks ${tracks.length} · modules ${modules.length} (${modules.filter(m => m.lesson).length} with lessons) · topics ${modules.reduce((n, m) => n + m.topics.length, 0)} · lessons ${Object.keys(lessons).length} · ~${stats.w} words · quiz ${stats.q} · exercises ${stats.e} · interview ${stats.i}`);
const DEV = process.argv.includes("--dev"); // while lessons are still being written: report problems but still write content.js
if (errs.length) { console.error(errs.slice(0, 80).join("\n") + (errs.length > 80 ? `\n… ${errs.length - 80} more` : "")); console.error(`${errs.length} problem(s)`); if (!DEV) process.exit(1); }
if (process.argv.includes("--check")) {
  if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== js) { console.error("js/content.js is out of date: run node apps/mobile-mastery/tools/build.mjs and commit it"); process.exit(1); }
} else writeFileSync(OUT, js);
