// Builds js/content.js from tools/content/** and validates every reference.
// Usage: node apps/production-mastery/tools/build.mjs        (CI also runs it and checks the output is committed)
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const C = join(root, "tools", "content");
const errs = [];
const err = m => errs.push(m);
const sp = v => v.split(/\s+@@\s+/).map(s => s.trim().replace(/\\n/g, "\n"));
const csv = v => v.split(",").map(s => s.trim()).filter(Boolean);

export const CATS = [
  { id: "api", name: "API & Application", blurb: "HTTP errors, latency, timeouts, payloads", icon: "zap" },
  { id: "jvm", name: "Java & JVM", blurb: "Heap, GC, threads, CPU, native memory", icon: "cpu" },
  { id: "db", name: "Database", blurb: "Slow SQL, locks, pools, replication, Hibernate", icon: "db" },
  { id: "dist", name: "Microservices & Distributed", blurb: "Timeouts, cascades, retries, partitions", icon: "net" },
  { id: "kafka", name: "Kafka & Messaging", blurb: "Lag, rebalances, duplicates, poison messages", icon: "msg" },
  { id: "redis", name: "Redis & Caching", blurb: "Stampede, hot keys, eviction, locks", icon: "layers" },
  { id: "k8s", name: "Kubernetes & Infra", blurb: "CrashLoop, OOMKilled, probes, HPA, nodes", icon: "box" },
  { id: "net", name: "Networking & Security", blurb: "TLS, DNS, resets, firewalls, gateways", icon: "shield" },
  { id: "deploy", name: "Build, Deploy & Config", blurb: "Startup, migrations, rollouts, flags", icon: "rocket" },
  { id: "data", name: "Data Consistency", blurb: "Races, duplicates, outbox, sagas, drift", icon: "git" },
];
const catIds = new Set(CATS.map(c => c.id));

// ---------- generic block parser ----------
function blocks(text) {
  const out = []; let cur = null, fence = null, tree = null;
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    if (fence) { if (/^```/.test(raw)) { cur.items.push(["code", fence.head, fence.body.join("\n")]); fence = null; } else fence.body.push(raw); continue; }
    if (/^## /.test(raw)) { cur = { head: raw.slice(3).trim(), items: [] }; out.push(cur); tree = null; continue; }
    if (!cur) continue;
    if (tree) { if (/^\s+\S/.test(raw)) { tree.lines.push(raw); continue; } if (!raw.trim()) continue; cur.items.push(["tree", "", tree.lines.join("\n")]); tree = null; }
    const m = raw.match(/^([a-z][a-z0-9.]*):\s*(.*)$/);
    if (!m) continue;
    if (m[1] === "tree") { tree = { lines: [] }; continue; }
    if (m[1] === "code") { fence = { head: m[2], body: [] }; const next = true; cur._expectFence = next; continue; }
    cur.items.push([m[1], m[2], ""]);
  }
  return out;
}
// code: header line is followed by a ``` fenced block; fix up so the fence opener is swallowed
function preprocess(text) { return text.replace(/^(code:.*)\n```[\w-]*\n/gm, "$1\n"); }

// ---------- scenarios ----------
const scenarios = [];
const SDIR = join(C, "scenarios");
for (const f of readdirSync(SDIR).filter(f => f.endsWith(".txt")).sort()) {
  for (const b of blocks(preprocess(readFileSync(join(SDIR, f), "utf8")))) {
    const h = b.head.split("|").map(s => s.trim());
    const [id, name, cat, sev, freq, diff] = h;
    const s = { id, name, cat, sev: +sev, freq, diff, kw: [], comps: [], tech: [], sym: { user: [], app: [], logs: [], metrics: [], traces: [], infra: [] }, imp: null, flow: "", flowNote: "", f5: [], tree: "", steps: [], causes: [], mit: [], fix: [], ver: [], prev: [], code: [], rel: [] };
    const where = `${f}:${id}`;
    if (!id || !name || !catIds.has(cat) || ![1, 2, 3, 4].includes(+sev) || !["common", "occasional", "rare"].includes(freq) || !["beginner", "intermediate", "advanced", "expert"].includes(diff)) err(`${where}: bad header "${b.head}"`);
    for (const [k, v, body] of b.items) {
      if (k === "kw") s.kw = csv(v); else if (k === "comps") s.comps = csv(v); else if (k === "tech") s.tech = csv(v); else if (k === "rel") s.rel = csv(v);
      else if (["user", "app", "logs", "metrics", "traces", "infra"].includes(k.replace(/^sym\./, "")) && /^sym\./.test(k)) s.sym[k.slice(4)] = sp(v);
      else if (k === "imp") { const p = sp(v); s.imp = { who: p[0], avail: p[1], data: p[2], revenue: p[3], scope: p[4] }; if (p.length !== 5) err(`${where}: imp needs 5 parts`); }
      else if (k === "flow") s.flow = v; else if (k === "flow.note") s.flowNote = v;
      else if (k === "f5") { s.f5 = sp(v); if (s.f5.length !== 7) err(`${where}: f5 needs 7 parts (has ${s.f5.length})`); }
      else if (k === "tree") s.tree = body;
      else if (k === "step") { const p = sp(v); if (p.length !== 9) err(`${where}: step needs 9 parts (has ${p.length}): ${p[0]}`); s.steps.push(Object.fromEntries(["what", "why", "where", "tool", "cmd", "expect", "interp", "pos", "next"].map((n, i) => [n, p[i] || ""]))); }
      else if (k === "cause") { const p = sp(v); if (p.length !== 6) err(`${where}: cause needs 6 parts (has ${p.length}): ${p[0]}`); s.causes.push(Object.fromEntries(["name", "support", "disprove", "isolate", "confirm", "fp"].map((n, i) => [n, p[i] || ""]))); }
      else if (k === "mit") { const p = sp(v); if (p.length !== 3) err(`${where}: mit needs 3 parts`); s.mit.push({ a: p[0], risk: p[1], rb: p[2] }); }
      else if (["fix", "ver", "prev"].includes(k)) { const p = sp(v); if (p.length !== 2) err(`${where}: ${k} needs 2 parts: ${v.slice(0, 40)}`); s[k].push({ k: p[0], d: p[1] }); }
      else if (k === "code") { const [lang, title] = sp(v); s.code.push({ lang, title: title || "", body }); }
      else if (/^sym\./.test(k)) err(`${where}: unknown symptom key ${k}`);
      else err(`${where}: unknown key "${k}"`);
    }
    for (const [need, ok] of [["kw", s.kw.length], ["comps", s.comps.length], ["tech", s.tech.length], ["imp", s.imp], ["flow", s.flow], ["f5", s.f5.length], ["tree", s.tree], ["steps>=3", s.steps.length >= 3], ["causes>=2", s.causes.length >= 2], ["mit>=1", s.mit.length], ["fix>=2", s.fix.length >= 2], ["ver>=2", s.ver.length >= 2], ["prev>=2", s.prev.length >= 2]]) if (!ok) err(`${where}: missing ${need}`);
    for (const g of ["user", "app", "logs", "metrics"]) if (!s.sym[g].length) err(`${where}: missing sym.${g}`);
    if (scenarios.some(x => x.id === id)) err(`${where}: duplicate id`);
    scenarios.push(s);
  }
}
for (const s of scenarios) for (const r of s.rel) if (!scenarios.some(x => x.id === r)) err(`${s.id}: rel → unknown scenario ${r}`);

// ---------- commands ----------
const commands = [];
const cmdFile = join(C, "commands.txt");
if (existsSync(cmdFile)) {
  let group = "", gid = "";
  for (const raw of readFileSync(cmdFile, "utf8").replace(/\r/g, "").split("\n")) {
    if (/^## /.test(raw)) { [group, gid] = raw.slice(3).split("|").map(s => s.trim()); continue; }
    const m = raw.match(/^cmd:\s*(.*)$/); if (!m) continue;
    const p = sp(m[1]);
    if (p.length < 9) { err(`commands: "${p[0]}" needs 9+ parts (has ${p.length})`); continue; }
    if (!["ro", "hv", "mut"].includes(p[1])) err(`commands: "${p[0]}" kind must be ro|hv|mut`);
    commands.push({ id: `${gid}-${commands.length}`, group, gid, name: p[0], kind: p[1], purpose: p[2], syntax: p[3], example: p[4], output: p[5], interp: p[6], mistakes: p[7], safety: p[8], top: p[9] === "top" });
  }
}

// ---------- simulator ----------
const sims = [];
const simFile = join(C, "sims.txt");
if (existsSync(simFile)) {
  for (const b of blocks(readFileSync(simFile, "utf8"))) {
    const [id, title, level, mins] = b.head.split("|").map(s => s.trim());
    const s = { id, title, level, mins, intro: "", alert: "", acts: [], rc: [], mit: [], prev: [] };
    if (!["beginner", "intermediate", "advanced", "expert"].includes(level)) err(`sim ${id}: bad level`);
    for (const [k, v] of b.items) {
      if (k === "intro") s.intro = v; else if (k === "alert") s.alert = v;
      else if (k === "act") { const p = sp(v); if (p.length !== 6) err(`sim ${id}: act needs 6 parts: ${p[0]}`); s.acts.push({ id: p[0], label: p[1], group: p[2], kind: p[3], ev: p[4], insight: p[5] }); if (!["key", "use", "noise"].includes(p[3])) err(`sim ${id}: act kind ${p[3]}`); }
      else if (["rc", "mit", "prev"].includes(k)) { const p = sp(v); if (p.length !== 4) err(`sim ${id}: ${k} needs 4 parts: ${p[0]}`); s[k].push({ id: p[0], text: p[1], ok: p[2] === "1", why: p[3] }); }
      else err(`sim ${id}: unknown key ${k}`);
    }
    for (const k of ["rc", "mit", "prev"]) if (s[k].filter(o => o.ok).length !== 1) err(`sim ${id}: ${k} needs exactly one correct option`);
    if (s.acts.filter(a => a.kind === "key").length < 2) err(`sim ${id}: needs >=2 key acts`);
    sims.push(s);
  }
}

// ---------- learn modules ----------
const learn = [];
const LD = join(C, "learn");
for (const f of readdirSync(LD).filter(f => f.endsWith(".md")).sort()) {
  const t = readFileSync(join(LD, f), "utf8").replace(/\r/g, "");
  const m = t.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) { err(`learn/${f}: missing front matter`); continue; }
  const fm = Object.fromEntries(m[1].split("\n").map(l => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  learn.push({ id: fm.id, title: fm.title, blurb: fm.blurb, icon: fm.icon || "book", order: +fm.order || 99, body: m[2].trim() });
}
learn.sort((a, b) => a.order - b.order);

const out = { cats: CATS, scenarios, commands, sims, learn };
writeFileSync(join(root, "js", "content.js"), "// Generated by tools/build.mjs from tools/content. Do not edit by hand.\nwindow.PM = " + JSON.stringify(out) + ";\n");
const per = CATS.map(c => `${c.id}:${scenarios.filter(s => s.cat === c.id).length}`).join(" ");
console.log(`scenarios ${scenarios.length} (${per}) · commands ${commands.length} · sims ${sims.length} · learn ${learn.length}`);
if (errs.length) { console.error(errs.slice(0, 60).join("\n") + (errs.length > 60 ? `\n… ${errs.length - 60} more` : "")); console.error(`${errs.length} problem(s)`); process.exit(1); }
