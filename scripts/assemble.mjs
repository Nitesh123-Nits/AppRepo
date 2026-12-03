// Copies the five web apps from ./apps into ./www (the folder bundled into every native app).
import { cpSync, rmSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
const APPS = ['today', 'ledger', 'prod-diary', 'wealth-os', 'storefront'];
rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const a of APPS) {
  if (!existsSync(`apps/${a}`)) throw new Error(`Missing apps/${a}`);
  cpSync(`apps/${a}`, `www/${a}`, { recursive: true, filter: s => !/README\.md$|\.git(\/|$)/.test(s) });
}
writeFileSync('www/index.html', `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{background:#0a0c11;margin:0}</style><script>location.replace('today/index.html')</script></head><body></body></html>`);
console.log('www/ assembled:', APPS.join(', '));
