// Markdown to HTML for our own and for community content. Raw HTML is shown as text and links are limited to safe protocols.
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash"; import css from "highlight.js/lib/languages/css"; import dart from "highlight.js/lib/languages/dart"; import dockerfile from "highlight.js/lib/languages/dockerfile"; import ini from "highlight.js/lib/languages/ini";
import java from "highlight.js/lib/languages/java"; import javascript from "highlight.js/lib/languages/javascript"; import json from "highlight.js/lib/languages/json"; import kotlin from "highlight.js/lib/languages/kotlin"; import lua from "highlight.js/lib/languages/lua";
import markdown from "highlight.js/lib/languages/markdown"; import python from "highlight.js/lib/languages/python"; import sql from "highlight.js/lib/languages/sql"; import typescript from "highlight.js/lib/languages/typescript"; import xml from "highlight.js/lib/languages/xml"; import yaml from "highlight.js/lib/languages/yaml";
import { Marked, type Tokens } from "marked";

for (const [name, language] of Object.entries({ bash, css, dart, dockerfile, ini, java, javascript, json, kotlin, lua, markdown, python, sql, typescript, xml, yaml })) hljs.registerLanguage(name, language);
hljs.registerAliases(["ts", "tsx"], { languageName: "typescript" }); hljs.registerAliases(["sh"], { languageName: "bash" });

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const highlight = (code: string, language: string) => (hljs.getLanguage(language) ? hljs.highlight(code, { language, ignoreIllegals: true }).value : escapeHtml(code));
export const headingId = (text: string) => text.toLowerCase().replace(/<[^>]+>|[^a-z0-9 -]/g, "").trim().replace(/ +/g, "-");

export interface Heading { id: string; text: string }
/** @param link turns a path inside the package into an address on this site */
export function renderMarkdown(source: string, link: (path: string) => string | null = () => null): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const marked = new Marked({
    gfm: true,
    renderer: {
      html: ({ text }: Tokens.HTML | Tokens.Tag) => (/^\s*<!--/.test(text) ? "" : escapeHtml(text)),
      heading({ tokens, depth, text }: Tokens.Heading) {
        const id = headingId(text); if (depth === 2) headings.push({ id, text: text.replace(/[`*]/g, "") });
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      link({ href, tokens }: Tokens.Link) {
        const inner = this.parser.parseInline(tokens);
        if (/^https?:\/\//i.test(href)) return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer nofollow">${inner}</a>`;
        const local = /^[\w./-]+$/.test(href) ? link(href) : null;
        return local ? `<a href="${escapeHtml(local)}">${inner}</a>` : inner;
      },
      image: ({ text }: Tokens.Image) => escapeHtml(text),
      code: ({ text, lang }: Tokens.Code) => `<pre tabindex="0"><code>${highlight(text, (lang ?? "").split(/\s/)[0] ?? "")}</code></pre>\n`,
      table(token: Tokens.Table) {
        const cell = (c: Tokens.TableCell, tag: string) => `<${tag}>${this.parser.parseInline(c.tokens)}</${tag}>`;
        return `<div class="scroll-x" tabindex="0"><table><thead><tr>${token.header.map((c) => cell(c, "th")).join("")}</tr></thead><tbody>${token.rows.map((r) => `<tr>${r.map((c) => cell(c, "td")).join("")}</tr>`).join("")}</tbody></table></div>\n`;
      },
    },
  });
  return { html: marked.parse(source, { async: false }), headings };
}
