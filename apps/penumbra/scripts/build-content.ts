// Validates all content and writes the small JSON files the browser needs (search index, quiz statements, flashcards).
import { mkdirSync, writeFileSync } from "node:fs";
import { CASES, INDEX, REFERENCES, STATEMENTS, TOPICS, validate } from "../lib/content-core";
const errs = validate();
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
mkdirSync("public/data", { recursive: true });
const cards = TOPICS.flatMap((t) => t.mech.slice(0, 4).map((m, i) => ({ id: `${t.slug}-${i}`, slug: t.slug, cats: t.cats, topic: t.title, front: m.name, back: m.text })));
const cases = CASES.map((c) => ({ slug: c.slug, title: c.title, sum: c.sum }));
writeFileSync("public/data/index.json", JSON.stringify({ topics: INDEX, cases }));
writeFileSync("public/data/statements.json", JSON.stringify(STATEMENTS));
writeFileSync("public/data/cards.json", JSON.stringify(cards));
console.log(`${TOPICS.length} topics, ${CASES.length} cases, ${REFERENCES.length} references, ${STATEMENTS.length} statements, ${cards.length} cards, ${TOPICS.reduce((n, t) => n + t.words, 0)} words`);
