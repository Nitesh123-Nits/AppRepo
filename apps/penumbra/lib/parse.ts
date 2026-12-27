// Parser for the plain-text content format in content/. Pure and dependency-free: shared by the build, the tests and the in-browser studio.
import type { CaseStudy, Claim, Myth, Named, Reference, Topic } from "@/lib/types";

const LIST_KEYS = new Set(["mech", "ex", "daily", "signs", "respond", "myth", "use", "misuse", "ev", "lessons", "applications", "mechanisms"]);
type Raw = { head: string[]; text: Record<string, string>; list: Record<string, string[]> };

export function parseBlocks(src: string): Raw[] {
  const out: Raw[] = [];
  let cur: Raw | null = null, key = "";
  src.split(/\r?\n/).forEach((line, i) => {
    if (line.startsWith("# ")) { cur = { head: line.slice(2).split("|").map((s) => s.trim()), text: {}, list: {} }; out.push(cur); key = ""; return; }
    if (!line.trim()) return;
    if (!cur) throw new Error(`Line ${i + 1}: text before the first "# slug | Title" heading`);
    if (line.startsWith("- ")) {
      if (!key || !LIST_KEYS.has(key)) throw new Error(`Line ${i + 1}: list item outside a list section (${cur.head[0]})`);
      cur.list[key].push(line.slice(2).trim()); return;
    }
    const m = /^([a-z]+):\s*(.*)$/.exec(line);
    if (!m) throw new Error(`Line ${i + 1}: expected "key: text" or "- item" (${cur.head[0]})`);
    key = m[1];
    if (cur.text[key] !== undefined || cur.list[key]) throw new Error(`Line ${i + 1}: "${key}" appears twice in ${cur.head[0]}`);
    if (LIST_KEYS.has(key)) cur.list[key] = [];
    if (m[2]) cur.text[key] = m[2].trim();
  });
  return out;
}

const csv = (s?: string) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : []);
const named = (items: string[] = []): Named[] => items.map((s) => { const i = s.indexOf(": "); return i < 0 ? { name: s, text: "" } : { name: s.slice(0, i), text: s.slice(i + 2) }; });
const countWords = (r: Raw) => [...Object.entries(r.text).filter(([k]) => k !== "refs" && k !== "rel").map(([, v]) => v), ...Object.values(r.list).flat()].join(" ").split(/\s+/).length;

function need(r: Raw, texts: string[], lists: string[]) {
  const missing = [...texts.filter((k) => !r.text[k]), ...lists.filter((k) => !r.list[k]?.length)];
  if (missing.length) throw new Error(`${r.head[0]}: missing ${missing.join(", ")}`);
}

export function toTopic(r: Raw): Topic {
  need(r, ["sum", "def", "bg", "brain", "why", "ethics", "rel", "refs"], ["mech", "ex", "daily", "signs", "myth", "use", "ev"]);
  const [slug, title, cats, level, status] = r.head;
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(`"${slug}" is not a valid slug (lower-case letters, digits and hyphens)`);
  if (!["1", "2", "3"].includes(level)) throw new Error(`${slug}: level must be 1, 2 or 3`);
  if (!["solid", "mixed", "contested"].includes(status)) throw new Error(`${slug}: status must be solid, mixed or contested`);
  const myth: Myth[] = r.list.myth.map((s) => { const [a, b] = s.split(" => "); if (!b) throw new Error(`${slug}: write myths as "- myth => correction"`); return { myth: a, fact: b }; });
  const ev: Claim[] = r.list.ev.map((s) => { const m = /^(solid|mixed|weak): (.+)$/.exec(s); if (!m) throw new Error(`${slug}: evidence lines start with solid:, mixed: or weak:`); return { grade: m[1] as Claim["grade"], text: m[2] }; });
  return {
    slug, title, cats: csv(cats), level: Number(level) as Topic["level"], status: status as Topic["status"], safety: r.text.safety === "yes",
    sum: r.text.sum, def: r.text.def, bg: r.text.bg, brain: r.text.brain, why: r.text.why, ethics: r.text.ethics,
    mech: named(r.list.mech), ex: r.list.ex, daily: r.list.daily, signs: r.list.signs, myth, use: r.list.use, ev,
    rel: csv(r.text.rel), refs: csv(r.text.refs),
    harm: r.text.harm, scene: r.text.scene, notthis: r.text.notthis, respond: r.list.respond, limits: r.text.limits, misuse: r.list.misuse,
    reflect: r.text.reflect, observe: r.text.observe, words: countWords(r),
  };
}

export function toCase(r: Raw): CaseStudy {
  need(r, ["sum", "scenario", "background", "patterns", "interpretations", "alternatives", "refs"], ["mechanisms", "lessons", "applications"]);
  const [slug, title, kind, topics] = r.head;
  if (kind !== "research" && kind !== "fictional") throw new Error(`${slug}: kind must be research or fictional`);
  return { slug, title, kind, topics: csv(topics), sum: r.text.sum, scenario: r.text.scenario, background: r.text.background, patterns: r.text.patterns, mechIntro: r.text.mechanisms ?? "", mechanisms: named(r.list.mechanisms), interpretations: r.text.interpretations, alternatives: r.text.alternatives, lessons: r.list.lessons, applications: r.list.applications, refs: csv(r.text.refs), words: countWords(r) };
}

export function toReferences(src: string): Reference[] {
  return src.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#")).map((l) => {
    const [id, type, authors, year, title, outlet] = l.split(" | ").map((s) => s.trim());
    if (!outlet || !["paper", "review", "book"].includes(type) || !/^\d{4}$/.test(year)) throw new Error(`Bad reference line: ${l}`);
    return { id, type: type as Reference["type"], authors, year: Number(year), title, outlet };
  });
}
export const minutes = (words: number) => Math.max(1, Math.round(words / 210));
