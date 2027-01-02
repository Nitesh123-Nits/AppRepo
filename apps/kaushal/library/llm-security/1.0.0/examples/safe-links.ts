/** Removes ways for model output to send data out. Use together with a strict content security policy. */
const IMAGE = /!\[([^\]]*)\]\([^)]*\)/g;
const LINK = /\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g;
const BARE_URL = /(?<![(\w])https?:\/\/[^\s<>()]+/g;

export function safeMarkdown(untrustedModelOutput: string, allowedHosts: ReadonlySet<string>): string {
  const allowed = (raw: string): string | null => {
    try {
      const url = new URL(raw);
      if (url.protocol !== "https:" || url.username || url.password) return null;
      return allowedHosts.has(url.hostname) ? url.href : null;
    } catch {
      return null;
    }
  };
  return untrustedModelOutput
    .replace(/</g, "&lt;") // no raw HTML
    .replace(IMAGE, (_all, alt: string) => (alt ? `[image removed: ${alt}]` : "[image removed]"))
    .replace(LINK, (_all, text: string, raw: string) => {
      const href = allowed(raw);
      return href ? `[${text}](${href})` : `${text} [link removed]`;
    })
    .replace(BARE_URL, (raw) => allowed(raw) ?? "[link removed]");
}
