export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** The public address, used in commands and shared links. The Android app runs on https://localhost, so it cannot use its own. */
export const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://nitesh123-nits.github.io/AppRepo/kaushal";
export const REPO = "https://github.com/Nitesh123-Nits/AppRepo";
/** Set when the site is built for a running server. People can also enter an address on the account page. */
export const DEFAULT_API = process.env.NEXT_PUBLIC_API_URL ?? "";
export const packagePath = (slug: string, version: string, file = "") => `/packages/${slug}/${version}/${file}`;
export const zipPath = (slug: string, version: string) => `/packages/${slug}-${version}.zip`;
export const LEVELS = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" } as const;
export const TRUST = { official: { name: "Official", hint: "Maintained with this library and checked by its tests" }, reviewed: { name: "Reviewed", hint: "Written by the community and approved by a moderator" }, community: { name: "Community", hint: "Passed the automatic checks only" } } as const;
export const formatDate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

export interface Agent { id: string; name: string; folder: string; personal: string; note: string; docs: string }
/** Folders checked in the agents' documentation in January 2027. */
export const AGENTS: Agent[] = [
  { id: "claude", name: "Claude Code", folder: ".claude/skills", personal: "~/.claude/skills", note: "Cursor and GitHub Copilot read this folder too.", docs: "https://code.claude.com/docs/en/skills" },
  { id: "cursor", name: "Cursor", folder: ".cursor/skills", personal: "~/.cursor/skills", note: "Cursor also reads .agents/skills and .claude/skills.", docs: "https://cursor.com/docs/skills" },
  { id: "copilot", name: "GitHub Copilot", folder: ".github/skills", personal: "~/.copilot/skills", note: "For the cloud agent, code review, Copilot CLI and agent mode in the editor. Copilot also reads .claude/skills and .agents/skills.", docs: "https://docs.github.com/en/copilot/concepts/agents/about-agent-skills" },
  { id: "codex", name: "OpenAI Codex", folder: ".agents/skills", personal: "~/.agents/skills", note: "Cursor and GitHub Copilot read this folder too.", docs: "https://developers.openai.com/codex/skills" },
  { id: "kiro", name: "Kiro", folder: ".kiro/skills", personal: "~/.kiro/skills", note: "Works in the Kiro IDE and CLI. In the IDE you can also unpack the ZIP and use Agent Steering & Skills, +, Import a skill.", docs: "https://kiro.dev/docs/skills/" },
];
export const installCommand = (address: string, folder: string) => `mkdir -p ${folder} && curl -fsSL "${address}" -o /tmp/skills.zip && unzip -oq /tmp/skills.zip -d ${folder} && rm /tmp/skills.zip`;
