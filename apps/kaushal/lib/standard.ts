/** The skill standard. The Java server applies the same errors (SkillQualityChecker), and both are tested on the whole library. */
export interface SectionRule { title: string; hint: string; minItems?: number }
export const SECTIONS: SectionRule[] = [
  { title: "Purpose", hint: "One or two sentences: what gets better when this skill is followed?" },
  { title: "Scope", hint: "What it covers, and which neighbouring topic it leaves to another skill." },
  { title: "When to use", hint: "Situations a person or an agent can recognise.", minItems: 1 },
  { title: "When not to use", hint: "Cases where this advice costs more than it gives.", minItems: 1 },
  { title: "Prerequisites", hint: "Versions, tools and knowledge that must be in place.", minItems: 1 },
  { title: "Core principles", hint: "Two to five ideas that decide the cases no rule covers.", minItems: 2 },
  { title: "Mandatory engineering rules", hint: "Numbered, checkable rules. Say what to do, and why when it is not obvious.", minItems: 6 },
  { title: "Recommended implementation patterns", hint: "Good options, with the situation in which each one fits.", minItems: 2 },
  { title: "Project structure", hint: "A small tree that shows where files belong." },
  { title: "Naming conventions", hint: "Names a reviewer can check.", minItems: 1 },
  { title: "Security requirements", hint: "What must hold for this topic in particular.", minItems: 1 },
  { title: "Performance considerations", hint: "Limits, costs and what to measure.", minItems: 1 },
  { title: "Testing requirements", hint: "Tests that prove the rules, including failure cases.", minItems: 2 },
  { title: "Anti-patterns", hint: "Mistakes people really make with this topic.", minItems: 3 },
  { title: "Code examples", hint: "Link the files in examples/ that show the rules at work.", minItems: 1 },
  { title: "Implementation checklist", hint: "Yes or no questions, as - [ ] items.", minItems: 4 },
  { title: "Definition of Done", hint: "The observable result that ends the work.", minItems: 1 },
  { title: "References", hint: "Primary sources with https links.", minItems: 1 },
];
export const LIMITS = { files: 40, fileBytes: 200_000, totalBytes: 1_000_000, skillLines: 500 };
/** Advice that tells nobody what to do. */
const VAGUE = [/\bwrite clean code\b/i, /\bfollow (the )?best practices\b/i, /\buse (proper|appropriate) (error handling|naming|security|logging)\b/i, /\bmake (it|sure it is) (scalable|secure|robust)\b/i, /\bas needed\.$/i, /\bhandle errors (properly|correctly|gracefully)\b/i];
const SECRETS = [/-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/, /\bAKIA[0-9A-Z]{16}\b/, /\bgh[pousr]_[A-Za-z0-9]{36}\b/, /\bsk-[A-Za-z0-9_-]{32,}\b/];
const PATH = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*){0,9}$/;

export interface Finding { level: "error" | "warning"; message: string; section?: string }
export interface Report { findings: Finding[]; score: number; passed: boolean }

/** Reads the small YAML subset that SKILL.md needs: top-level "key: value", with optional double quotes. */
export function frontmatter(source: string): { fields: Record<string, string>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match) return { fields: {}, body: source };
  const fields: Record<string, string> = {};
  for (const line of match[1]!.split(/\r?\n/)) {
    const pair = /^([a-z-]+):\s*(.*)$/.exec(line);
    if (!pair) continue;
    let value = pair[2]!.trim();
    if (value.startsWith('"')) { try { value = JSON.parse(value) as string; } catch { /* reported as invalid by the length checks */ } }
    fields[pair[1]!] = value;
  }
  return { fields, body: source.slice(match[0].length) };
}

/** Splits at "## " headings, ignoring those inside code fences. */
export function sections(body: string): Map<string, string> {
  const result = new Map<string, string>();
  let title = "", lines: string[] = [], fenced = false;
  const flush = () => { if (title) result.set(title, lines.join("\n").trim()); };
  for (const line of body.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^## (.+?)\s*$/.exec(line);
    if (heading) { flush(); title = heading[1]!; lines = []; } else lines.push(line);
  }
  flush();
  return result;
}
export const listItems = (text: string) => text.split(/\r?\n/).filter((l) => /^(-|\d+\.)\s+\S/.test(l)).map((l) => l.replace(/^(-|\d+\.)\s+(\[[ x]\]\s+)?/, ""));

export function review(slug: string, files: { path: string; content: string }[], format: "standard" | "domain-pack" = "standard"): Report {
  const findings: Finding[] = [];
  const error = (message: string, section?: string) => findings.push({ level: "error", message, section });
  const warn = (message: string, section?: string) => findings.push({ level: "warning", message, section });
  const bytes = (text: string) => new TextEncoder().encode(text).length;

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 64) error("The id may use only a-z, 0-9 and single hyphens, up to 64 characters");
  if (files.length > LIMITS.files) error(`At most ${LIMITS.files} files`);
  if (files.reduce((sum, f) => sum + bytes(f.content), 0) > LIMITS.totalBytes) error("The package is larger than 1 MB");
  const paths = new Set<string>();
  for (const file of files) {
    if (!PATH.test(file.path)) error(`File path not allowed: ${file.path.slice(0, 80)}`);
    if (paths.has(file.path.toLowerCase())) error(`Two files share the path ${file.path}`);
    paths.add(file.path.toLowerCase());
    if (bytes(file.content) > LIMITS.fileBytes) error(`${file.path} is larger than 200 KB`);
    if (SECRETS.some((s) => s.test(file.content))) error(`${file.path} seems to contain a secret key`);
  }
  const skill = files.find((f) => f.path === "SKILL.md");
  if (!skill) { error("SKILL.md is missing"); return finish(findings); }

  const { fields, body } = frontmatter(skill.content);
  if (fields.name !== slug) error(`"name" in SKILL.md must be ${slug}, the same as the folder`);
  const description = fields.description ?? "";
  if (!description) error('SKILL.md needs a "description"');
  else {
    if (description.length > 1024) error("The description may have at most 1,024 characters");
    if (description.length < 80) warn("The description is short. Say what the skill does and name words that should trigger it");
    if (!/\buse (this skill )?(when|for|whenever)\b/i.test(description)) warn('The description should say "Use when …", because agents decide by it');
  }
  if (!fields.license) warn("Name a license in SKILL.md");
  if (skill.content.split("\n").length > LIMITS.skillLines) warn("SKILL.md has more than 500 lines. Move detail to references/");
  for (const link of body.matchAll(/\]\(((?:examples|references|templates|scripts|assets)\/[^)#\s]+)/g)) {
    if (!files.some((f) => f.path === link[1])) error(`SKILL.md links to ${link[1]}, which is not in the package`);
  }
  if (format === "domain-pack") return finish(findings);

  const found = sections(body);
  const order = [...found.keys()].filter((t) => SECTIONS.some((s) => s.title === t));
  for (const rule of SECTIONS) {
    const text = found.get(rule.title);
    if (!text) { error(`Section missing or empty: ${rule.title}`, rule.title); continue; }
    const count = listItems(text).length;
    if (rule.minItems && count < rule.minItems) error(`${rule.title} needs at least ${rule.minItems} ${rule.minItems === 1 ? "item" : "items"}, found ${count}`, rule.title);
  }
  if (order.join() !== SECTIONS.filter((s) => found.has(s.title)).map((s) => s.title).join()) warn("Keep the sections in the standard order");
  for (const [title, text] of found) for (const item of listItems(text)) {
    if (title !== "Anti-patterns" && VAGUE.some((v) => v.test(item))) error(`Too vague to act on: "${item.slice(0, 90)}"`, title);
  }
  for (const rule of listItems(found.get("Mandatory engineering rules") ?? "")) if (rule.length < 30) warn(`Rule is very short: "${rule}"`, "Mandatory engineering rules");
  if (found.has("References") && !/\]\(https:\/\//.test(found.get("References")!)) error("References need at least one https link", "References");
  return finish(findings);
}
function finish(findings: Finding[]): Report {
  const errors = findings.filter((f) => f.level === "error").length, warnings = findings.length - errors;
  return { findings, passed: errors === 0, score: Math.max(0, 100 - errors * 12 - warnings * 4) };
}

/** Starting point for a new skill, with a hint in each section. */
export function template(slug: string, title: string, description: string): string {
  const head = ["---", `name: ${slug}`, `description: ${JSON.stringify(description)}`, "license: MIT", "---", "", `# ${title}`, ""];
  return [...head, ...SECTIONS.flatMap((s) => [`## ${s.title}`, "", `<!-- ${s.hint} -->`, ""])].join("\n").trimEnd() + "\n";
}
