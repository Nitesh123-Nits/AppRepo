// Collects catalogue entries: places and artworks (Wikidata), plants (iNaturalist), products (tools/products.txt).
// People are never collected: no query asks for them, and any entry typed as a human is dropped.
import { readFileSync } from 'node:fs';
import { json, pool, chunk, commons, commonsSearch } from './net.mjs';

const sparql = q => json(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`).then(r => r.results.bindings);
const fileOf = u => decodeURIComponent(u.split('/Special:FilePath/')[1]).replace(/_/g, ' ');
// Wikidata class -> how many Wikipedias must cover an item for it to be famous enough.
const PLACES = { Q570116: 28, Q23413: 25, Q12518: 28, Q1440300: 22, Q12280: 28, Q537127: 28, Q158555: 25, Q12570: 25, Q11303: 40, Q16560: 25, Q44539: 22, Q842402: 12, Q32815: 28, Q16970: 40, Q2977: 35, Q56242215: 35, Q1785071: 10, Q57831: 25, Q92026: 12, Q4989906: 28, Q179700: 28, Q839954: 35, Q33506: 40, Q207694: 40, Q8502: 60, Q23397: 60, Q34038: 25, Q46169: 40, Q8072: 50, Q162875: 20, Q12516: 28, Q180987: 14, Q120560: 40, Q483110: 45, Q174782: 28, Q39715: 28, Q44613: 35, Q22698: 35, Q697295: 25, Q317557: 40, Q160742: 40 };
const ART = { Q3305213: 12, Q860861: 12, Q11060274: 8, Q93184: 12, Q22669139: 15, Q134194: 12, Q134307: 15 };

// English Wikipedia titles -> their pages, following redirects.
async function wikipedia(titles) {
  const out = new Map();
  for (const b of chunk(titles, 50)) {
    const q = (await json('https://en.wikipedia.org/w/api.php', { method: 'POST', body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', prop: 'pageimages|description|pageprops', piprop: 'name', pilimit: '50', ppprop: 'wikibase_item', titles: b.join('|') }) })).query;
    const hop = new Map([...(q.normalized || []), ...(q.redirects || [])].map(r => [r.from, r.to])), pages = new Map(q.pages.map(p => [p.title, p]));
    for (const x of b) { let t = x; for (let i = 0; i < 4 && hop.has(t); i++) t = hop.get(t); const p = pages.get(t); if (p && !p.missing) out.set(x, p); else console.log(`  page missing: ${x}`); }
  }
  return out;
}
const lines = f => readFileSync(new URL(f, import.meta.url), 'utf8').split('\n').filter(l => l && l[0] !== '#');

async function wikidata(classes, kind) {
  const found = new Map();
  await pool(Object.entries(classes), 2, async ([c, min]) => {
    const ask = (extra, m) => sparql(`SELECT ?i ?s ?p WHERE { ?i wdt:P31 wd:${c}; ${extra} wikibase:sitelinks ?s; wdt:P18 ?p. FILTER(?s >= ${m}) }`).catch(e => (console.log(`  ${c}: ${e.message.slice(0, 80)}`), []));
    const rows = await ask('', min), india = kind === 'place' ? await ask('wdt:P17 wd:Q668;', Math.max(8, Math.floor(min / 3))) : [];
    for (const r of [...rows, ...india]) { const id = r.i.value.split('/').pop(); if (!found.has(id)) found.set(id, { id, s: +r.s.value, file: fileOf(r.p.value) }); }
    console.log(`  ${kind} ${c}: ${rows.length} + ${india.length}`);
  });
  if (kind === 'place') for (const p of (await wikipedia(lines('./places.txt'))).values()) { const id = p.pageprops?.wikibase_item; if (id && found.has(id)) found.get(id).famous = true; else if (id && p.pageimage) found.set(id, { id, s: 0, famous: true, file: p.pageimage.replace(/_/g, ' ') }); }
  const all = [...found.values()], people = new Set(), info = new Map(), refs = new Map();
  const ents = async (ids, props) => (await pool(chunk(ids, 50), 2, b => json(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&languages=en&props=${encodeURIComponent(props)}&sitefilter=enwiki&ids=${b.join('%7C')}`))).filter(Boolean).flatMap(r => Object.values(r.entities));
  const claim = (e, p) => e.claims?.[p]?.find(c => c.mainsnak.datavalue)?.mainsnak.datavalue.value.id;
  for (const e of await ents(all.map(a => a.id), 'labels|descriptions|sitelinks|claims')) {
    if (e.claims?.P31?.some(c => c.mainsnak.datavalue?.value.id === 'Q5')) people.add(e.id);
    info.set(e.id, { name: e.labels?.en?.value, desc: e.descriptions?.en?.value || '', wiki: e.sitelinks?.enwiki?.title, ref: claim(e, kind === 'artwork' ? 'P170' : 'P17') });
  }
  for (const e of await ents([...new Set([...info.values()].map(i => i.ref).filter(Boolean))], 'labels')) refs.set(e.id, e.labels?.en?.value);
  return all.filter(a => !people.has(a.id) && info.get(a.id)?.name && info.get(a.id).wiki).map(a => { const i = info.get(a.id); return { kind, name: i.name, desc: i.desc, wiki: i.wiki, sub: refs.get(i.ref) || '', file: a.file, s: a.s, famous: a.famous }; });
}

const MORE = 4; // extra reference photos per plant, product and famous place
async function plants() {
  const seen = new Map();
  const pull = async (q, pages) => { for (let p = 1; p <= pages; p++) for (const r of (await json(`https://api.inaturalist.org/v1/observations/species_counts?iconic_taxa=Plantae&per_page=500&page=${p}&${q}`)).results) if (r.taxon.rank === 'species') seen.set(r.taxon.id, r.taxon); };
  await pull('quality_grade=research', 2); await pull('quality_grade=research&place_id=6681', 1); // world, India
  await pull('captive=true', 1); // garden and house plants
  const list = [...seen.values()].filter(t => t.default_photo?.license_code), more = new Map();
  await pool(chunk(list, 30), 1, async b => { for (const t of (await json(`https://api.inaturalist.org/v1/taxa/${b.map(t => t.id).join(',')}`)).results) more.set(t.id, (t.taxon_photos || []).map(p => p.photo).filter(p => p.license_code && p.medium_url && p.id !== t.default_photo?.id).slice(0, MORE).map(p => p.medium_url)); });
  return list.map(t => ({ more: more.get(t.id) || [],
    kind: 'plant', name: t.preferred_common_name ? t.preferred_common_name[0].toUpperCase() + t.preferred_common_name.slice(1) : t.name, sub: t.name, desc: '', wiki: t.wikipedia_url ? decodeURIComponent(t.wikipedia_url.split('/wiki/')[1]).replace(/_/g, ' ') : t.name,
    taxon: t.id, s: t.observations_count, img: t.default_photo.medium_url, by: (t.default_photo.attribution || '').replace(/^\(c\)\s*/, '').split(',')[0].slice(0, 70), lic: t.default_photo.license_code.toUpperCase(), src: `https://www.inaturalist.org/photos/${t.default_photo.id}` }));
}

async function products() {
  const list = lines('./products.txt').map(l => { const [t, n, w] = l.split('|').map(s => s.trim()); return { t, n: n || t, w: w || n || t }; });
  const page = await wikipedia(list.map(x => x.t));
  return list.map(x => {
    const p = page.get(x.t);
    return { kind: 'product', name: x.n, words: x.w, sub: '', desc: p?.description || '', wiki: p?.title || x.n, file: p?.pageimage?.replace(/_/g, ' '), s: 0 };
  });
}

export async function collect() {
  const items = [...await wikidata(PLACES, 'place'), ...await wikidata(ART, 'artwork'), ...await products()];
  const meta = await commons(items.map(i => i.file).filter(Boolean));
  for (const i of items) Object.assign(i, meta.get(i.file));
  // A product whose Wikipedia lead picture isn't free gets the first Commons match instead.
  await pool(items.filter(i => i.kind === 'product' && !i.img), 2, async i => { i.file = (await commonsSearch(i.words, 1))[0]; if (i.file) Object.assign(i, (await commons([i.file])).get(i.file)); });
  // More reference photos from a Commons search. The builder drops the ones that don't look like the entry.
  const want = items.filter(i => i.img && (i.kind === 'product' || i.famous));
  await pool(want, 2, async i => { i.names = (await commonsSearch(i.kind === 'product' ? i.words : `intitle:"${i.name}"`, 9)).filter(f => f !== i.file).slice(0, MORE + 2); });
  const extra = await commons(want.flatMap(i => i.names || []));
  for (const i of want) { i.more = (i.names || []).map(f => extra.get(f)?.img).filter(Boolean).slice(0, MORE); delete i.names; }
  const seen = new Set();
  return [...items, ...await plants()].filter(i => { const k = `${i.kind}|${i.wiki}`; return i.img && !seen.has(k) && seen.add(k); });
}
