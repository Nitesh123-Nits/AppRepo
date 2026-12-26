// Opens every link in the catalogue.  Usage: node apps/muftpedia/tools/check-links.mjs [report.tsv]
// "dead" (404, 410, unknown host) fails the run. "unsure" means the site refused or timed out for an automated
// visitor, which many sites (and most .gov.in sites, from outside India) do to servers but not to people.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { topics } = createRequire(import.meta.url)('../js/content.js');
const links = new Map(); for (const t of topics) for (const l of t.links) if (!links.has(l.url)) links.set(l.url, { ...l, topic: t.id });
const headers = { 'user-agent': 'link-checker/1.0', accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'accept-language': 'en-IN,en;q=0.9' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function visit(url, attempt = 0) {
  try {
    const r = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(25000) });
    const html = (r.headers.get('content-type') || '').includes('html') ? (await r.text()).slice(0, 200000) : '';
    const page = (/<title[^>]*>([^<]*)/i.exec(html)?.[1] || '').replace(/\s+/g, ' ').trim().slice(0, 90);
    if (r.ok) return { state: 'ok', why: r.status, final: r.url, page };
    if ([429, 500, 502, 503, 504].includes(r.status) && attempt < 2) { await sleep(4000 * (attempt + 1)); return visit(url, attempt + 1); }
    return { state: [404, 410].includes(r.status) ? 'dead' : 'unsure', why: r.status, final: r.url, page };
  } catch (e) {
    const code = e.cause?.code || e.name;
    if (attempt < 1) { await sleep(3000); return visit(url, attempt + 1); }
    const india = /\.(gov|nic)\.in$/.test(new URL(url).hostname); // many of these names only resolve inside India
    return { state: code === 'ENOTFOUND' && !india ? 'dead' : 'unsure', why: code, final: '', page: '' };
  }
}
const queue = [...links.values()], rows = [];
await Promise.all(Array.from({ length: 24 }, async () => { for (let l; (l = queue.shift());) rows.push({ ...l, ...await visit(l.url) }); }));
rows.sort((a, b) => a.topic.localeCompare(b.topic));
const line = r => [r.state, r.why, r.topic, r.title, r.page, r.url, r.final && r.final !== r.url ? r.final : ''].join('\t');
if (process.argv[2]) writeFileSync(process.argv[2], rows.map(line).join('\n') + '\n');
const of = s => rows.filter(r => r.state === s);
for (const s of ['dead', 'unsure']) of(s).forEach(r => console.log(line(r)));
console.log(`${rows.length} links: ${of('ok').length} open, ${of('unsure').length} refused an automated visit, ${of('dead').length} dead`);
if (of('dead').length) process.exitCode = 1;
