// Compiles (and runs, if it has a Main) the Java code of every LLD question chapter, so the solutions in the
// app are guaranteed to be real, working code.   node check-java.mjs [chapter-id ...]   (needs JDK 21+)
// All ```java blocks of a chapter are concatenated into one Main.java (top-level `public` removed).
// A block whose first line is `// snippet` is skipped (illustrative fragments).
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, "content", "08-lld-questions");
const only = process.argv.slice(2);
const IMPORTS = ["java.util.*", "java.util.concurrent.*", "java.util.concurrent.atomic.*", "java.util.concurrent.locks.*",
  "java.time.*", "java.time.format.*", "java.time.temporal.*", "java.util.function.*", "java.util.stream.*"].map(i => `import ${i};`).join("\n");

let failed = 0, checked = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith(".md")).sort()) {
  const src = readFileSync(join(dir, f), "utf8");
  const id = (src.match(/^id:\s*(.+)$/m) || [])[1]?.trim() || f;
  if (only.length && !only.includes(id)) continue;
  const blocks = [...src.matchAll(/```java\n([\s\S]*?)```/g)].map(m => m[1]).filter(b => !b.startsWith("// snippet"));
  if (!blocks.length) continue;
  const code = blocks.join("\n")
    .replace(/^public ((?:final |abstract |sealed |non-sealed )*)(class|interface|record|enum) /gm, "$1$2 ");
  const work = join(tmpdir(), "dc-java", id);
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  writeFileSync(join(work, "Main.java"), `${IMPORTS}\n\n${code}`);
  checked++;
  try {
    execFileSync("javac", ["-d", work, "-Xlint:none", join(work, "Main.java")], { stdio: "pipe" });
    if (/\bclass Main\b/.test(code)) {
      const out = execFileSync("java", ["-cp", work, "Main"], { stdio: "pipe", timeout: 20000 }).toString();
      console.log(`✔ ${id}\n${out.split("\n").slice(0, 8).map(l => "    " + l).join("\n")}`);
    } else console.log(`✔ ${id} (compiled)`);
  } catch (e) {
    failed++;
    console.error(`✘ ${id}\n${(e.stderr || e.stdout || e.message).toString().split("\n").slice(0, 30).join("\n")}`);
  }
}
console.log(`\n${checked - failed}/${checked} LLD chapters compile${failed ? "" : " and run"}`);
process.exit(failed ? 1 : 0);
