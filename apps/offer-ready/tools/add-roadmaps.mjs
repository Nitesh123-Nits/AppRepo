// Writes (or refreshes) the roadmap block at the top of each module's first chapter intro.
// Run: node tools/add-roadmaps.mjs   (idempotent: replaces an existing block between the markers)
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ROADMAPS, roadmapMarkdown } from "./illus/scenes-roadmap.mjs";
const root = join(dirname(fileURLToPath(import.meta.url)), "content");
const START = "<!-- roadmap:start -->", END = "<!-- roadmap:end -->";
for (const key of Object.keys(ROADMAPS)) {
  const first = readdirSync(join(root, key)).filter(f => f.endsWith(".md")).sort()[0];
  const file = join(root, key, first);
  let src = readFileSync(file, "utf8");
  const block = `${START}\n${roadmapMarkdown(key)}${END}\n`;
  if (src.includes(START)) src = src.replace(new RegExp(`${START}[\\s\\S]*?${END}\\n`), block);
  else {
    const i = src.indexOf("\n\n"); // end of the header block
    src = src.slice(0, i + 2) + block + "\n" + src.slice(i + 2);
  }
  writeFileSync(file, src);
  console.log(`roadmap → ${key}/${first}`);
}
