// Polite HTTP for the index builder: named client, retries, honours Retry-After, limited concurrency.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const UA = 'NazarIndexBuilder/1.0';
const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function get(url, opts = {}, tries = 6) {
  for (let i = 0; ; i++) {
    let res, err;
    try { res = await fetch(url, { ...opts, headers: { 'User-Agent': UA, ...opts.headers }, signal: AbortSignal.timeout(90_000) }); } catch (e) { err = e; }
    if (res?.ok) return res;
    if (i >= tries - 1 || (res && res.status !== 429 && res.status < 500)) throw new Error(`${res?.status ?? err} ${url.slice(0, 160)}`);
    await sleep(Math.min(60_000, (Number(res?.headers.get('retry-after')) || 0) * 1000 || 1500 * 2 ** i));
  }
}
export const json = async (url, opts) => (await get(url, opts)).json();
export async function pool(items, size, fn) {
  const out = new Array(items.length); let next = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (next < items.length) { const i = next++; try { out[i] = await fn(items[i], i); } catch (e) { out[i] = null; console.log(`  skipped: ${e.message}`); } } }));
  return out;
}
export const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const DIR = process.env.NAZAR_CACHE || '.nazar-cache'; mkdirSync(DIR, { recursive: true });
export async function image(url) {
  const f = `${DIR}/${createHash('sha1').update(url).digest('hex')}`;
  if (existsSync(f)) return readFileSync(f);
  const b = Buffer.from(await (await get(url)).arrayBuffer()); writeFileSync(f, b); return b;
}
// Commons file names -> thumbnail, author and licence.
export async function commons(files) {
  const out = new Map();
  await pool(chunk([...new Set(files)], 50), 2, async names => {
    const body = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '330', iiextmetadatafilter: 'Artist|LicenseShortName', titles: names.map(n => `File:${n}`).join('|') });
    const { query } = await json('https://commons.wikimedia.org/w/api.php', { method: 'POST', body });
    const back = new Map((query.normalized || []).map(n => [n.to, n.from]));
    for (const p of query.pages) {
      const ii = p.imageinfo?.[0]; if (!ii?.thumburl || !/jpe?g|png|webp|tiff/.test(ii.mime)) continue;
      const strip = s => (s || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
      out.set((back.get(p.title) || p.title).replace(/^File:/, ''), { img: ii.thumburl, by: strip(ii.extmetadata?.Artist?.value).slice(0, 70), lic: ii.extmetadata?.LicenseShortName?.value || '', src: ii.descriptionurl });
    }
  });
  return out;
}
export async function commonsSearch(q, limit = 5) {
  const p = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', list: 'search', srnamespace: '6', srlimit: String(limit), srsearch: `filetype:bitmap ${q}` });
  return (await json(`https://commons.wikimedia.org/w/api.php?${p}`)).query.search.map(s => s.title.replace(/^File:/, ''));
}
