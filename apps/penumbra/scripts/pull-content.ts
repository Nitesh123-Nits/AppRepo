// Brings published studio articles into the static site: API_URL=https://... npm run content:pull
// Writes content/topics/90-studio.txt after checking that every article parses. Rebuild the site afterwards.
import { rmSync, writeFileSync } from "node:fs";
import { parseBlocks, toTopic } from "../lib/parse";
const url = process.env.API_URL; if (!url) { console.error("Set API_URL to your Penumbra server"); process.exit(1); }
const res = await fetch(url.replace(/\/+$/, "") + "/api/articles/export"); if (!res.ok) throw new Error(`Export failed: ${res.status}`);
const text = await res.text(), topics = text.trim() ? parseBlocks(text).map(toTopic) : [], file = "content/topics/90-studio.txt";
if (topics.length) writeFileSync(file, text); else rmSync(file, { force: true });
console.log(`${topics.length} studio articles. Run "npm run content" to check links and references.`);
