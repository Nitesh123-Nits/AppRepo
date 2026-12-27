// Reads and cross-checks every file in content/ once per build.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CAT } from "@/lib/categories";
import { minutes, parseBlocks, toCase, toReferences, toTopic } from "@/lib/parse";
import type { CaseStudy, IndexEntry, Reference, Statement, Topic } from "@/lib/types";

const dir = join(process.cwd(), "content");
const read = (f: string) => readFileSync(join(dir, f), "utf8");

export const REFERENCES: Reference[] = toReferences(read("references.txt"));
export const REF: Record<string, Reference> = Object.fromEntries(REFERENCES.map((r) => [r.id, r]));
export const TOPICS: Topic[] = readdirSync(join(dir, "topics")).filter((f) => f.endsWith(".txt")).sort().flatMap((f) => parseBlocks(read(`topics/${f}`)).map(toTopic));
export const TOPIC: Record<string, Topic> = Object.fromEntries(TOPICS.map((t) => [t.slug, t]));
export const CASES: CaseStudy[] = parseBlocks(read("cases.txt")).map(toCase);

/** Every broken link, duplicate or unknown id, so authors see all problems at once. */
export function validate(): string[] {
  const errs: string[] = [];
  const dup = (kind: string, ids: string[]) => ids.filter((x, i) => ids.indexOf(x) !== i).forEach((x) => errs.push(`Duplicate ${kind}: ${x}`));
  dup("topic", TOPICS.map((t) => t.slug)); dup("reference", REFERENCES.map((r) => r.id)); dup("case", CASES.map((c) => c.slug));
  for (const t of TOPICS) {
    t.cats.filter((c) => !CAT[c]).forEach((c) => errs.push(`${t.slug}: unknown category ${c}`));
    t.rel.filter((r) => !TOPIC[r]).forEach((r) => errs.push(`${t.slug}: unknown related topic ${r}`));
    if (t.rel.includes(t.slug)) errs.push(`${t.slug}: links to itself`);
    t.refs.filter((r) => !REF[r]).forEach((r) => errs.push(`${t.slug}: unknown reference ${r}`));
    if (t.cats[0] === "dark" && !(t.harm && t.scene && t.notthis && t.respond?.length)) errs.push(`${t.slug}: dark psychology pages need harm, scene, respond and notthis`);
    if (t.cats.includes("persuasion") && t.cats[0] !== "dark" && t.limits === undefined && t.misuse) errs.push(`${t.slug}: add limits`);
  }
  for (const c of CASES) { c.topics.filter((x) => !TOPIC[x]).forEach((x) => errs.push(`case ${c.slug}: unknown topic ${x}`)); c.refs.filter((x) => !REF[x]).forEach((x) => errs.push(`case ${c.slug}: unknown reference ${x}`)); }
  return errs;
}

export const INDEX: IndexEntry[] = TOPICS.map((t) => ({ slug: t.slug, title: t.title, sum: t.sum, cats: t.cats, level: t.level, status: t.status, min: minutes(t.words), keys: [...t.mech.map((m) => m.name), ...t.cats.map((c) => CAT[c]?.title ?? "")].join(" ").toLowerCase() }));
export const STATEMENTS: Statement[] = TOPICS.flatMap((t) => t.ev.map((e) => ({ slug: t.slug, title: t.title, cats: t.cats, text: e.text, grade: e.grade })));
export const inCategory = (cat: string) => TOPICS.filter((t) => t.cats.includes(cat)).sort((a, b) => a.level - b.level || a.cats.indexOf(cat) - b.cats.indexOf(cat));
export const casesFor = (slug: string) => CASES.filter((c) => c.topics.includes(slug));
export const citedBy = (ref: string) => TOPICS.filter((t) => t.refs.includes(ref));
