// Ranking and matching. Pure functions, used by the site and covered by tests/search.test.ts.
import type { CatalogEntry, Taxonomy } from "./types";

export interface Filters { category: string; tech: string[]; domain: string; level: string; trust: string; tag: string; security: boolean; picks: boolean; standard: boolean; since: string }
export const NO_FILTERS: Filters = { category: "", tech: [], domain: "", level: "", trust: "", tag: "", security: false, picks: false, standard: false, since: "" };
export type Sort = "relevance" | "updated" | "title" | "downloads" | "trending" | "rating";
export interface Stat { downloads: number; week: number; rating: number | null; ratings: number }

/** Words people use for the same thing. Each group is searched as one. */
const SYNONYMS = [
  ["auth", "authentication", "login", "signin", "authorization", "oauth", "oauth2", "jwt"], ["db", "database", "databases"], ["k8s", "kubernetes"], ["postgres", "postgresql"],
  ["test", "tests", "testing"], ["perf", "performance", "speed", "slow", "latency"], ["a11y", "accessibility", "wcag"], ["cicd", "pipeline", "deployment", "deploy"], ["ai", "llm", "genai"],
  ["vector", "embeddings", "rag", "retrieval"], ["agent", "agents", "agentic"], ["log", "logs", "logging"], ["monitoring", "observability", "metrics", "tracing"], ["cache", "caching"], ["queue", "messaging", "kafka", "events"],
  ["thread", "threads", "multithreading", "concurrency"], ["exception", "exceptions", "error", "errors"], ["payment", "payments", "checkout"], ["tenant", "tenancy", "multitenant"], ["mock", "mockito"], ["memory", "heap", "oom", "leak"],
  ["encrypt", "encryption", "kms"], ["refactor", "refactoring", "legacy"], ["migration", "migrations", "flyway", "liquibase"], ["ui", "frontend", "interface"], ["api", "rest", "endpoint", "apis"],
].map((g) => new Set(g));
const STOP = new Set("a an and are as at be by for from how i in is it my of on or that the this to use using we what when with".split(" "));
export const tokenize = (text: string) => text.toLowerCase().normalize("NFKD").replace(/ci\/cd/g, "cicd").split(/[^a-z0-9+#]+/).filter((t) => t && !STOP.has(t));

interface Doc { fields: [string[], number][] }
const docs = new WeakMap<CatalogEntry, Doc>();
function doc(s: CatalogEntry, t: Taxonomy): Doc {
  let d = docs.get(s);
  if (!d) {
    const tech = t.technologies.filter((x) => s.technologies.includes(x.slug)), dom = t.domains.filter((x) => s.domains.includes(x.slug));
    const cats = t.categories.flatMap((c) => c.children.filter((k) => s.categories.includes(`${c.slug}/${k.slug}`)).flatMap((k) => [c.name, k.name]));
    d = { fields: [[tokenize(s.title), 10], [tokenize(s.slug), 6], [tokenize(s.tags.join(" ")), 6], [tokenize([...tech.map((x) => x.name), ...tech.flatMap((x) => x.aliases)].join(" ")), 4], [tokenize([...dom.flatMap((x) => [x.name, ...x.aliases]), ...cats].join(" ")), 3], [tokenize(s.summary), 3], [tokenize(s.description), 1.5]] };
    docs.set(s, d);
  }
  return d;
}
/** True when b can be reached from a with one typing mistake. Only for words long enough to be sure. */
export function nearly(a: string, b: string): boolean {
  if (a.length < 5 || Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const restA = a.slice(i), restB = b.slice(i);
  return restA.slice(1) === restB || restA === restB.slice(1) || restA.slice(1) === restB.slice(1) || (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2));
}
function wordScore(word: string, words: string[]): number {
  let best = 0;
  for (const w of words) { if (w === word) return 1; if (word.length > 1 && w.startsWith(word)) best = Math.max(best, 0.7); else if (word.length > 3 && w.includes(word)) best = Math.max(best, 0.4); else if (nearly(word, w) || (w.length > word.length + 1 && nearly(word, w.slice(0, word.length)))) best = Math.max(best, 0.35); }
  return best;
}
/** 0 when any word of the query is not found. Otherwise higher is better. */
export function score(s: CatalogEntry, query: string, t: Taxonomy): number {
  const words = tokenize(query); if (!words.length) return 1;
  const fields = doc(s, t).fields; let total = 0;
  for (const word of words) {
    let best = 0;
    for (const [list, weight] of fields) best = Math.max(best, wordScore(word, list) * weight);
    const group = SYNONYMS.find((g) => g.has(word));
    if (group) for (const other of group) if (other !== word) for (const [list, weight] of fields) if (list.includes(other)) best = Math.max(best, 0.6 * weight);
    if (!best) return 0;
    total += best;
  }
  return total / words.length + (s.editorsPick ? 0.2 : 0);
}
export function matches(s: CatalogEntry, f: Filters): boolean {
  return (!f.category || s.categories.some((c) => c === f.category || c.startsWith(f.category + "/"))) && f.tech.every((x) => s.technologies.includes(x)) && (!f.domain || s.domains.includes(f.domain))
    && (!f.level || s.level === f.level) && (!f.trust || s.trust === f.trust) && (!f.tag || s.tags.includes(f.tag)) && (!f.security || s.securityFocused) && (!f.picks || s.editorsPick) && (!f.standard || s.format === "standard") && (!f.since || s.updated >= f.since);
}
export function search(all: CatalogEntry[], query: string, f: Filters, sort: Sort, t: Taxonomy, stats: Record<string, Stat> = {}): CatalogEntry[] {
  const hits = all.filter((s) => matches(s, f)).map((s) => ({ s, n: score(s, query, t) })).filter((h) => h.n > 0);
  const stat = (s: CatalogEntry, k: "downloads" | "week" | "rating") => stats[s.slug]?.[k] ?? 0;
  const by: Record<Sort, (a: (typeof hits)[0], b: (typeof hits)[0]) => number> = {
    relevance: (a, b) => b.n - a.n, updated: (a, b) => b.s.updated.localeCompare(a.s.updated), title: () => 0,
    downloads: (a, b) => stat(b.s, "downloads") - stat(a.s, "downloads"), trending: (a, b) => stat(b.s, "week") - stat(a.s, "week"), rating: (a, b) => stat(b.s, "rating") - stat(a.s, "rating"),
  };
  return hits.sort((a, b) => by[sort](a, b) || a.s.title.localeCompare(b.s.title)).map((h) => h.s);
}
export function readFilters(p: URLSearchParams): { query: string; sort: Sort; filters: Filters } {
  const sorts: Sort[] = ["relevance", "updated", "title", "downloads", "trending", "rating"], sort = p.get("sort") as Sort;
  const one = (k: string) => (p.get(k) ?? "").slice(0, 80);
  return { query: (p.get("q") ?? "").slice(0, 200), sort: sorts.includes(sort) ? sort : "relevance", filters: { category: one("category"), tech: one("tech").split(",").filter(Boolean), domain: one("domain"), level: one("level"), trust: one("trust"), tag: one("tag"), since: /^\d{4}-\d\d-\d\d$/.test(one("since")) ? one("since") : "", security: p.has("security"), picks: p.has("picks"), standard: p.has("standard") } };
}
export function writeFilters(query: string, sort: Sort, f: Filters): string {
  const p = new URLSearchParams();
  if (query) p.set("q", query);
  for (const k of ["category", "domain", "level", "trust", "tag", "since"] as const) if (f[k]) p.set(k, f[k]);
  if (f.tech.length) p.set("tech", f.tech.join(","));
  for (const k of ["security", "picks", "standard"] as const) if (f[k]) p.set(k, "1");
  if (sort !== "relevance") p.set("sort", sort);
  return p.toString();
}
