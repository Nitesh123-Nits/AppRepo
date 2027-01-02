// Copies one web app into ./www (the folder bundled into that app's native build).
// Usage: node scripts/prepare-web.mjs <app-id>
import { cpSync, rmSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
const id = process.argv[2];
const app = JSON.parse(readFileSync('native/apps.json', 'utf8')).find(a => a.id === id);
if (!app) throw new Error(`Unknown app "${id}". See native/apps.json`);
rmSync('www', { recursive: true, force: true });
// Nazar's and Nikhar's model runtimes and Panna's document libraries are pinned npm packages copied in at build time. (Nikhar's WebGPU files stay out of the app, which has a native runtime.)
if (existsSync(`apps/${id}/tools/vendor.mjs`)) execSync(`npm ci --ignore-scripts --no-audit --no-fund --prefix apps/${id}/tools && node apps/${id}/tools/vendor.mjs`, { stdio: 'inherit' });
if (existsSync(`apps/${id}/next.config.mjs`)) {
  // Next.js static-export apps (Chromora, Penumbra) are built first; the exported site is what gets bundled (served from the app root, no base path).
  const env = { ...process.env, NEXT_PUBLIC_BASE_PATH: '' };
  execSync('npm ci --no-audit --no-fund && npm run build', { cwd: `apps/${id}`, stdio: 'inherit', env });
  cpSync(`apps/${id}/out`, 'www', { recursive: true });
} else cpSync(`apps/${id}`, 'www', { recursive: true, filter: s => !/apps[\\/]aahar[\\/]tools([\\/]|$)|apps[\\/]production-mastery[\\/]tools([\\/]|$)|apps[\\/]offer-ready[\\/]tools([\\/]|$)|apps[\\/]mobile-mastery[\\/]tools([\\/]|$)|apps[\\/]kamai[\\/]tools([\\/]|$)|apps[\\/]muftpedia[\\/]tools([\\/]|$)|apps[\\/]nazar[\\/]tools([\\/]|$)|apps[\\/]viveka[\\/]tools([\\/]|$)|apps[\\/]nikhar[\\/]tools([\\/]|$)|apps[\\/]panna[\\/](tools([\\/]|$)|sw\.js$)|apps[\\/]nikhar[\\/]js[\\/]vendor[\\/].*(asyncify|webgpu)|README\.md$|[\\/](tests|node_modules)([\\/]|$)|package(-lock)?\.json$/.test(s) });
if (app.start && app.start !== 'index.html') {
  // Make the start page the app's index (e.g. nk.books opens the admin dashboard; public store stays as store.html).
  renameSync('www/index.html', 'www/store.html');
  renameSync(`www/${app.start}`, 'www/index.html');
  writeFileSync('www/index.html', readFileSync('www/index.html', 'utf8').replace(/href="index\.html"/g, 'href="store.html"'));
}
writeFileSync('www/native-app.json', JSON.stringify(app, null, 2));
if (!existsSync('www/index.html')) throw new Error('www/index.html missing');
console.log(`www/ ready for ${app.name}`);
