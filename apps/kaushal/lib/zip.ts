import { strToU8, unzipSync, strFromU8, zipSync, type Zippable } from "fflate";
import { LIMITS } from "./standard";
import type { PackageFile, SkillPackage } from "./types";

const FIXED = new Date(2026, 0, 1); // the same content always gives the same file
/** One folder per skill, ready to be unpacked into .claude/skills or .agents/skills. */
export function zipPackages(packages: SkillPackage[]): Uint8Array {
  const tree: Zippable = {};
  for (const p of packages) for (const f of p.files) tree[`${p.slug}/${f.path}`] = [strToU8(f.content), { mtime: FIXED, ...(f.path.endsWith(".sh") ? { os: 3, attrs: 0o100755 << 16 } : {}) }];
  return zipSync(tree, { level: 9 });
}
/** Reads an uploaded package. Accepts files at the top level or inside one folder. */
export function readPackageZip(data: Uint8Array): PackageFile[] {
  let total = 0, count = 0;
  const entries = unzipSync(data, {
    filter: (f) => {
      if (f.name.endsWith("/") || f.name.startsWith("__MACOSX/") || f.name.endsWith(".DS_Store")) return false;
      total += f.originalSize; count += 1;
      if (total > LIMITS.totalBytes || count > LIMITS.files) throw new Error("The ZIP is larger than 1 MB or has more than 40 files");
      return true;
    },
  });
  const names = Object.keys(entries);
  const root = names.find((n) => /^([^/]+\/)?SKILL\.md$/.test(n))?.replace("SKILL.md", "");
  if (root === undefined) throw new Error("No SKILL.md at the top of the ZIP");
  return names.filter((n) => n.startsWith(root)).map((n) => {
    const content = strFromU8(entries[n]!);
    if (content.includes("\0")) throw new Error(`${n} is not a text file`);
    return { path: n.slice(root.length), content };
  }).sort((a, b) => (a.path === "SKILL.md" ? -1 : b.path === "SKILL.md" ? 1 : a.path < b.path ? -1 : 1));
}
/** For agents that take a single file: the skill followed by its example files. */
export function singleFile(files: PackageFile[]): string {
  const skill = files.find((f) => f.path === "SKILL.md")?.content ?? "";
  const extra = files.filter((f) => f.path.startsWith("examples/"));
  if (!extra.length) return skill;
  const fence = (text: string) => (text.includes("```") ? "````" : "```");
  return `${skill.trimEnd()}\n\n---\n\n${extra.map((f) => `### ${f.path}\n\n${fence(f.content)}${languageOf(f.path)}\n${f.content.trimEnd()}\n${fence(f.content)}`).join("\n\n")}\n`;
}
const LANGUAGES: Record<string, string> = { java: "java", ts: "typescript", tsx: "typescript", js: "javascript", mjs: "javascript", sql: "sql", sh: "bash", json: "json", yaml: "yaml", yml: "yaml", py: "python", kt: "kotlin", dart: "dart", lua: "lua", tf: "ini", md: "markdown", css: "css", html: "xml", xml: "xml" };
export const languageOf = (path: string) => (/(^|\/)Dockerfile$/.test(path) ? "dockerfile" : LANGUAGES[path.split(".").pop() ?? ""] ?? "");
