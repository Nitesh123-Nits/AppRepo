// "Ask the Scriptures": retrieval-augmented answers over the app's own verified library.
// Library mode (default, offline): retrieves source-linked passages and answers only with them.
// AI mode (optional, user's own Anthropic API key): the same retrieved passages are sent to Claude with
// strict instructions to answer only from them and cite them; anything else is refused.
import { C, index, rank, tokens, named } from "./content.js";
import { store } from "./store.js";
import { esc } from "./ui.js";

const MIN_SCORE = 2.2;      // below this, the library has nothing reliable to say
const MIN_COVERAGE = 0.34;  // share of meaningful question words that must appear in the best passage

export async function retrieve(question, k = 7) {
  const idx = await index();
  const hits = rank(idx, question, { chunksOnly: true, limit: 40, ...named(question) });
  // diversify: at most two passages per chapter, prefer verses and concepts
  const out = [], per = {};
  for (const h of hits) {
    const key = h.d.book ? `${h.d.book}/${h.d.ch}` : h.d.cite;
    if ((per[key] = (per[key] || 0) + 1) > 2) continue;
    out.push(h); if (out.length >= k) break;
  }
  const best = out[0];
  const reliable = !!best && best.s >= MIN_SCORE && out.some(h => h.coverage >= MIN_COVERAGE) && tokens(question).length > 0;
  return { hits: out, reliable };
}

const NO_ANSWER = `The library doesn't contain a reliable answer to this yet. It currently holds complete editions of the Bhagavad Gita, Isha, Katha and Mandukya Upanishads and the Ashtavakra Gita, plus a concept glossary. Try rephrasing, or ask about a teaching found in those texts.`;

function snippet(d, question, max = 260) {
  if (d.verse) return d.verse.translation;
  const q = new Set(tokens(question));
  const sents = d.text.split(/(?<=[.!?])\s+/);
  const scored = sents.map((s, i) => ({ s, i, n: tokens(s).filter(t => q.has(t)).length })).sort((a, b) => b.n - a.n || a.i - b.i);
  let out = scored[0]?.s || d.text;
  if (out.length < 140 && scored[1]) out += " " + scored[1].s;
  return out.length > max ? out.slice(0, max).replace(/\s\S*$/, "") + "…" : out;
}

export function libraryAnswer(question, { hits, reliable }) {
  if (!reliable) return { html: `<p>${esc(NO_ANSWER)}</p>`, sources: [] };
  const top = hits.slice(0, 5);
  const concept = top.find(h => h.d.concept);
  const parts = [];
  parts.push(`<p>Here is what the library's sources say. Each point links to its source.</p><ul>`);
  top.forEach((h, i) => {
    const d = h.d;
    const label = d.verse ? `${esc(d.cite)} says` : d.type === "Concept" ? `${esc(d.title.split(" — ")[0])}` : esc(d.title);
    parts.push(`<li><b>${label}:</b> ${esc(snippet(d, question))} <a class="ref" href="${d.href}">[${i + 1}]</a></li>`);
  });
  parts.push(`</ul>`);
  if (concept) {
    const c = C.concept(concept.d.concept);
    if (c?.schools) parts.push(`<p><b>Where interpretations differ:</b> ${esc(c.schools)}</p>`);
  }
  parts.push(`<p class="small muted">Library mode quotes the app's own summaries and translations — it does not generate new claims.</p>`);
  return { html: parts.join(""), sources: top };
}

const SYSTEM = `You are "Ask the Scriptures", a careful guide to Hindu scriptures inside the Gyan Kosh app.
Rules:
- Answer ONLY from the numbered SOURCES provided. Cite every claim with its source number like [1] or [2][4].
- Never invent verses, Sanskrit, verse numbers, chapter names or quotations. Quote only text that appears in the sources.
- If the sources do not contain enough to answer reliably, say so plainly and suggest what the user could explore instead.
- Explain in simple, warm, clear language. Keep it under 250 words unless the user asks for depth.
- When Hindu schools (Advaita, Vishishtadvaita, Dvaita, etc.) differ, say so and describe each fairly; never present them as holding the same view.
- Distinguish what a scripture explicitly says from traditional or modern interpretation.
- Do not present spiritual teaching as medical or psychological treatment.`;

export async function aiAnswer(question, history, ret) {
  const s = store.s.settings;
  if (!ret.reliable) return { html: `<p>${esc(NO_ANSWER)}</p>`, sources: [] };
  const sources = ret.hits;
  const block = sources.map((h, i) => `[${i + 1}] ${h.d.cite} (${h.d.type})\n${h.d.verse ? `Sanskrit (IAST): ${h.d.verse.iast}\nTranslation: ${h.d.verse.translation}\nExplanation: ${h.d.verse.explanation}` : `${h.d.title}\n${h.d.text}`}`).join("\n\n");
  const msgs = [...history.slice(-4), { role: "user", content: `SOURCES:\n${block}\n\nQUESTION: ${question}` }];
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": s.apiKey, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
    body: JSON.stringify({ model: s.model || "claude-sonnet-5-5", max_tokens: 900, system: SYSTEM, messages: msgs })
  });
  if (!res.ok) { const t = await res.text().catch(() => ""); throw new Error(`AI request failed (${res.status}). ${t.slice(0, 160)}`); }
  const data = await res.json();
  const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();
  return { html: mdLite(text, sources), sources, raw: text };
}

// Minimal, safe Markdown → HTML for the AI answer: paragraphs, bullet lists, bold, and [n] citation links.
function mdLite(text, sources) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[(\d+)\]/g, (m, n) => sources[n - 1] ? `<a class="ref" href="${sources[n - 1].d.href}">[${n}]</a>` : m);
  return text.split(/\n{2,}/).map(block => {
    const lines = block.split("\n");
    if (lines.every(l => /^\s*[-*•]\s+/.test(l))) return `<ul>${lines.map(l => `<li>${inline(l.replace(/^\s*[-*•]\s+/, ""))}</li>`).join("")}</ul>`;
    return `<p>${lines.map(inline).join("<br>")}</p>`;
  }).join("");
}
