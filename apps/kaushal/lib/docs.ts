import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderMarkdown } from "./markdown";
import { BASE, REPO, SITE } from "./site";
import { SECTIONS } from "./standard";
export const DOCS = [["getting-started", "Getting started"], ["agents", "Coding agents"], ["standard", "The skill standard"], ["server", "Server and API"]] as const;
export function doc(slug: string) {
  const list = SECTIONS.map((s, i) => `${i + 1}. **${s.title}.** ${s.hint}${s.minItems ? ` At least ${s.minItems}.` : ""}`).join("\n");
  const text = readFileSync(join(process.cwd(), "docs", `${slug}.md`), "utf8").replaceAll("{{SITE}}", SITE).replaceAll("{{REPO}}", REPO).replace("{{SECTIONS}}", list);
  return { ...renderMarkdown(text, (p) => BASE + p), title: DOCS.find(([s]) => s === slug)![1] };
}
