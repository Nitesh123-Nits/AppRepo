// Compiles every Java solution in the content so no broken code ships.
//   - DSA problems (type: problem): the ```java block is compiled as-is, with LeetCode's helper types
//     (ListNode, TreeNode, Node) and the usual imports provided.
//   - Any question with `compile: yes` in its header: every ```java block of that question is compiled together
//     as one file (top-level `public` modifiers are dropped); if it has `run: yes`, its main() is run too.
// Needs a JDK 21 on PATH (CI installs Temurin 21).
import { readdirSync, readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const CONTENT = join(here, "content");
const IMPORTS = ["java.util.*", "java.util.concurrent.*", "java.util.concurrent.atomic.*", "java.util.concurrent.locks.*", "java.util.function.*",
  "java.util.stream.*", "java.time.*", "java.time.temporal.*", "java.io.*", "java.math.*"].map(i => `import ${i};`).join("\n");
const HELPERS = `
class ListNode { int val; ListNode next; ListNode() {} ListNode(int v) { val = v; } ListNode(int v, ListNode n) { val = v; next = n; } }
class TreeNode { int val; TreeNode left, right; TreeNode() {} TreeNode(int v) { val = v; } TreeNode(int v, TreeNode l, TreeNode r) { val = v; left = l; right = r; } }
class Node { public int val; public List<Node> neighbors; public Node() { neighbors = new ArrayList<>(); } public Node(int v) { val = v; neighbors = new ArrayList<>(); } }
`;

const jobs = [];
for (const mod of readdirSync(CONTENT, { withFileTypes: true }).filter(d => d.isDirectory())) {
  for (const f of readdirSync(join(CONTENT, mod.name)).filter(f => f.endsWith(".md"))) {
    const src = readFileSync(join(CONTENT, mod.name, f), "utf8");
    for (const block of src.split(/^## (?!#)/m).slice(1)) {
      const title = block.split("\n")[0].trim();
      const head = block.slice(0, block.search(/^### /m) >= 0 ? block.search(/^### /m) : block.length);
      const meta = Object.fromEntries([...head.matchAll(/^([a-z]+):\s*(.*)$/gm)].map(m => [m[1], m[2].trim()]));
      const codes = [...block.matchAll(/```java\n([\s\S]*?)```/g)].map(m => m[1]);
      if (!codes.length) continue;
      if (meta.type === "problem") jobs.push({ name: `${mod.name}/${f} › ${title}`, code: codes.join("\n"), helpers: true });
      else if (meta.compile === "yes") jobs.push({ name: `${mod.name}/${f} › ${title}`, code: codes.join("\n"), run: meta.run === "yes" });
    }
  }
}

const tmp = mkdtempSync(join(tmpdir(), "or-java-"));
let failed = 0;
for (const [i, j] of jobs.entries()) {
  const dir = join(tmp, "j" + i);
  mkdirSync(dir);
  const body = j.code.replace(/^public\s+(?=(final\s+|abstract\s+|sealed\s+|non-sealed\s+)*(class|interface|enum|record)\b)/gm, "");
  const hasMain = /static\s+void\s+main\s*\(/.test(body);
  const file = join(dir, "Main.java");
  writeFileSync(file, `${IMPORTS}\n${j.helpers && !/class\s+(ListNode|TreeNode|Node)\b/.test(body) ? HELPERS : ""}\n${body}\n${hasMain ? "" : "class Main { public static void main(String[] a) {} }"}\n`);
  try {
    execFileSync("javac", ["-Xlint:none", "-nowarn", "-d", dir, file], { stdio: "pipe" });
    if (j.run) {
      // Runnable snippets keep their entry point in a class named Main.
      execFileSync("java", ["-cp", dir, "Main"], { stdio: "pipe", timeout: 20000 });
    }
  } catch (e) {
    failed++;
    console.error(`FAIL ${j.name}\n${(e.stderr || e.stdout || e.message).toString().split("\n").filter(l => !l.startsWith("Picked up")).slice(0, 12).join("\n")}\n`);
  }
}
rmSync(tmp, { recursive: true, force: true });
if (failed) { console.error(`${failed} of ${jobs.length} Java snippets failed`); process.exit(1); }
console.log(`OK: ${jobs.length} Java snippets compile${jobs.some(j => j.run) ? " (runnable ones ran)" : ""}`);
