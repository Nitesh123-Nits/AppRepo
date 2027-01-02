// Type-checks the TypeScript in every skill with strict settings. The files are copied here first, so that they find node_modules.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { latest, skillMeta, skillSlugs } from "../lib/library";
const out = ".examples"; rmSync(out, { recursive: true, force: true });
let count = 0;
for (const slug of skillSlugs()) {
  const dir = `library/${slug}/${latest(skillMeta(slug)).version}/examples`; if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((n) => /\.tsx?$/.test(n))) { mkdirSync(`${out}/${slug}`, { recursive: true }); cpSync(`${dir}/${f}`, `${out}/${slug}/${f}`); count++; }
}
writeFileSync(`${out}/tsconfig.json`, JSON.stringify({ compilerOptions: { target: "ES2022", lib: ["dom", "dom.iterable", "es2023"], module: "esnext", moduleResolution: "bundler", jsx: "react-jsx", strict: true, noUncheckedIndexedAccess: true, noImplicitOverride: true, noEmit: true, skipLibCheck: true, types: ["node"] }, include: ["**/*.ts", "**/*.tsx"] }));
execFileSync("npx", ["tsc", "-p", out], { stdio: "inherit" });
console.log(`${count} TypeScript examples pass`);
