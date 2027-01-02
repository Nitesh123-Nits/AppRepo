// Build-time access to library/. Never imported by client components.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { frontmatter, listItems, sections } from "./standard";
import type { CatalogEntry, Collection, PackageFile, SkillMeta, Taxonomy } from "./types";

export const LIBRARY = join(process.cwd(), "library");
const json = <T,>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;
export const taxonomy = (): Taxonomy => json(join(LIBRARY, "taxonomy.json"));
export const collections = (): Collection[] => json(join(LIBRARY, "collections.json"));
export const skillSlugs = () => readdirSync(LIBRARY).filter((d) => existsSync(join(LIBRARY, d, "skill.json"))).sort();
export const skillMeta = (slug: string): SkillMeta => json(join(LIBRARY, slug, "skill.json"));
export const latest = (meta: SkillMeta) => meta.versions[0]!;

function walk(dir: string, prefix = ""): PackageFile[] {
  return readdirSync(dir).sort().flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path, `${prefix}${name}/`) : [{ path: prefix + name, content: readFileSync(path, "utf8") }];
  });
}
/** The authored files plus those that follow from them: checklist, changelog and license. */
export function packageFiles(meta: SkillMeta, version: string): PackageFile[] {
  const files = walk(join(LIBRARY, meta.slug, version));
  const upTo = meta.versions.slice(meta.versions.findIndex((v) => v.version === version));
  if (meta.format === "standard") {
    const parts = sections(frontmatter(files.find((f) => f.path === "SKILL.md")!.content).body);
    const ticks = (title: string) => listItems(parts.get(title) ?? "").map((i) => `- [ ] ${i}`).join("\n");
    files.push({ path: "templates/review-checklist.md", content: `# Review checklist: ${meta.title}\n\nCopy this into a pull request.\n\n**Before review**\n\n${ticks("Implementation checklist")}\n\n**Before merge**\n\n${ticks("Definition of Done")}\n` });
  }
  files.push({ path: "CHANGELOG.md", content: `# Changelog\n\n${upTo.map((v) => `## ${v.version} (${v.date})\n\n${v.changes.map((c) => `- ${c}`).join("\n")}`).join("\n\n")}\n` });
  files.push({ path: "LICENSE", content: readFileSync(join(LIBRARY, "LICENSE"), "utf8") });
  return files.sort((a, b) => (a.path === "SKILL.md" ? -1 : b.path === "SKILL.md" ? 1 : a.path < b.path ? -1 : 1));
}
export function catalogEntry(slug: string): CatalogEntry {
  const meta = skillMeta(slug), current = latest(meta), files = packageFiles(meta, current.version);
  return { ...meta, trust: "official", description: frontmatter(files[0]!.content).fields.description ?? "", version: current.version, updated: current.date, files: files.length, bytes: files.reduce((n, f) => n + Buffer.byteLength(f.content), 0) };
}
let cached: CatalogEntry[] | undefined;
export const catalog = () => (cached ??= skillSlugs().map(catalogEntry));
