// Checks every skill, then writes what the site, the Android app and the server need.
//   public/data/catalog.json            metadata for lists and search
//   public/packages/<slug>/<version>/…  raw files, plus files.json for bundles made in the browser
//   public/packages/<slug>-<version>.zip and public/packages/collections/<slug>.zip
//   ../../java/kaushal/…/seed/library.json   the official library for the server (committed, checked by --check)
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { catalog, collections, latest, packageFiles, skillMeta, skillSlugs, taxonomy } from "../lib/library";
import { review } from "../lib/standard";
import type { SkillPackage } from "../lib/types";
import { singleFile, zipPackages } from "../lib/zip";

const check = process.argv.includes("--check"), problems: string[] = [];
const t = taxonomy(), slugs = skillSlugs(), known = new Set(slugs);
const ids = { categories: new Set(t.categories.flatMap((c) => c.children.map((k) => `${c.slug}/${k.slug}`))), technologies: new Set(t.technologies.map((x) => x.slug)), domains: new Set(t.domains.map((x) => x.slug)) };
const packages = new Map<string, SkillPackage>();
for (const slug of slugs) {
  const meta = skillMeta(slug), bad = (m: string) => problems.push(`${slug}: ${m}`);
  if (meta.slug !== slug) bad("slug does not match the folder");
  for (const k of ["categories", "technologies", "domains"] as const) for (const v of meta[k]) if (!ids[k].has(v)) bad(`unknown ${k} "${v}"`);
  for (const k of ["related", "requires", "conflicts"] as const) for (const v of meta[k]) if (!known.has(v) || v === slug) bad(`${k} points to "${v}"`);
  for (const c of meta.conflicts) if (!skillMeta(c).conflicts.includes(slug)) bad(`conflict with ${c} is not stated on both sides`);
  if (!meta.categories.length || !meta.tags.length) bad("needs a category and tags");
  if (meta.summary.length > 180) bad("summary is longer than 180 characters");
  for (const { version } of meta.versions) {
    if (!existsSync(join("library", slug, version, "SKILL.md"))) { bad(`version ${version} has no SKILL.md`); continue; }
    const files = packageFiles(meta, version), report = review(slug, files, meta.format);
    for (const f of report.findings) bad(`${version}: ${f.level}: ${f.message}`);
    packages.set(`${slug}@${version}`, { slug, version, files });
  }
}
for (const c of collections()) for (const s of c.skills) if (!known.has(s)) problems.push(`collection ${c.slug}: unknown skill ${s}`);
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }

const seed = JSON.stringify({
  taxonomy: t, collections: collections(),
  skills: slugs.map((slug) => { const { versions, maintainer, source, ...m } = skillMeta(slug); return { ...m, versions: versions.map((v) => ({ version: v.version, date: v.date, changelog: v.changes.join("\n"), files: packages.get(`${slug}@${v.version}`)!.files })) }; }),
}) + "\n";
const seedPath = "../../java/kaushal/src/main/resources/seed/library.json";
if (check) {
  if (!existsSync(seedPath) || readFileSync(seedPath, "utf8") !== seed) { console.error("The server's copy of the library is out of date. Run: npm run library"); process.exit(1); }
  console.log(`${slugs.length} skills are valid`); process.exit(0);
}
const write = (path: string, data: string | Uint8Array) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, data); };
if (existsSync("../../java")) write(seedPath, seed);
rmSync("public/packages", { recursive: true, force: true });
write("public/data/catalog.json", JSON.stringify({ skills: catalog(), taxonomy: t, collections: collections() }));
for (const p of packages.values()) {
  const base = `public/packages/${p.slug}/${p.version}`;
  for (const f of p.files) write(`${base}/${f.path}`, f.content);
  write(`${base}/files.json`, JSON.stringify(p));
  write(`${base}/${p.slug}.md`, singleFile(p.files));
  write(`public/packages/${p.slug}-${p.version}.zip`, zipPackages([p]));
}
for (const c of collections()) write(`public/packages/collections/${c.slug}.zip`, zipPackages(c.skills.map((s) => packages.get(`${s}@${latest(skillMeta(s)).version}`)!)));
console.log(`${slugs.length} skills, ${packages.size} packages, ${collections().length} collections`);
