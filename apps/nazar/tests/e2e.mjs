// Browser test with the real model, index and live Wikimedia APIs (needs network, so CI only).   node tests/e2e.mjs <shotsDir>
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { commons, commonsSearch, image } from '../tools/net.mjs';
const root = resolve(import.meta.dirname, '..'), shots = process.argv[2] || 'shots'; mkdirSync(shots, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer((q, r) => { try { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); const b = readFileSync(join(root, p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': types[extname(p)] || (p === '/' ? 'text/html' : 'application/octet-stream') }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const base = `http://localhost:${server.address().port}/`;
const items = JSON.parse(readFileSync(join(root, 'index/catalog.json'))).items;
const photo = async (file, q, name) => { const own = items.find(x => x.n === name)?.u || ''; const m = await commons(await commonsSearch(q, 8)); const f = [...m.values()].find(v => v.src !== own); const p = `${shots}/${file}.jpg`; writeFileSync(p, await image(f.img)); console.log(file, f.src); return p; };

const browser = await chromium.launch(), ctx = await browser.newContext({ ...{ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } }), page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
const shot = async (n, p = page) => { await p.waitForTimeout(1500); await p.screenshot({ path: `${shots}/${n}.png` }); };
const wide = async p => assert.ok(await p.evaluate(() => [...document.querySelectorAll('main > *, .found, .stagewrap, .best')].filter(e => !e.matches('.hero')).every(e => e.getBoundingClientRect().right <= screen.width + 1)), 'content is wider than the screen');
const settled = p => p.waitForFunction(() => { const f = document.querySelector('#found'); return f && !document.querySelector('.stage.busy') && f.querySelector('h1') && !/^Looking/.test(f.querySelector('h1').textContent); }, null, { timeout: 240000 });
const look = async (file, p = page) => { const t = Date.now(); await p.setInputFiles('#file', file); await p.waitForTimeout(150); await settled(p); const r = await p.locator('#found').innerText(); console.log(`${file}: ${Date.now() - t} ms ->`, r.replace(/\n+/g, ' | ').slice(0, 260)); return r; };

await page.goto(base); await page.waitForSelector('.tile'); await wide(page); await shot('m-home');
const taj = await look(await photo('taj', 'intitle:"Taj Mahal" Agra', 'Taj Mahal')); assert.match(taj, /Taj Mahal/); await wide(page); await shot('m-taj');
// crop
const h = await page.locator('[data-h=se]').boundingBox(); await page.mouse.move(h.x + 20, h.y + 20); await page.mouse.down(); await page.mouse.move(h.x - 60, h.y - 40, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(100); await settled(page);
assert.ok(parseFloat(await page.locator('#box').evaluate(e => e.style.width)) < 95, 'crop box moved'); await shot('m-crop');
await page.locator('.best, #found .tile').first().click(); await page.waitForSelector('#wall img', { timeout: 60000 }); await page.waitForSelector('#sim .tile'); await page.waitForFunction(() => document.querySelectorAll('#wall [data-s]').length > 8, null, { timeout: 120000 }); await wide(page); await shot('m-item');
await page.locator('#save').click(); await page.screenshot({ path: `${shots}/m-item-full.png`, fullPage: true });
const res = {};
for (const [f, q, n, re] of [['sunflower', 'intitle:sunflower Helianthus annuus flower', 'Common Sunflower', /^common sunflower$/i], ['greatwall', 'intitle:"Great Wall of China"', 'Great Wall of China', /Great Wall/], ['indiagate', 'intitle:"India Gate" Delhi', 'India Gate', /India Gate/], ['starry', 'intitle:"Starry Night" Van Gogh', 'The Starry Night', /Starry Night/], ['watch', 'intitle:wristwatch', 'Wristwatch', /watch/i], ['guitar', 'intitle:"acoustic guitar"', 'Acoustic guitar', /guitar/i]]) { await look(await photo(f, q, n)); res[f] = (await page.locator('.best h1, #found .tile b').allInnerTexts()).slice(0, 5).some(t => re.test(t)); await shot(`m-${f}`); }
console.log(res); assert.ok(Object.values(res).filter(Boolean).length >= 5, 'known things are found');
const who = await look(await photo('selfie', 'selfie woman smiling', '')); assert.match(who, /doesn't identify people/); assert.equal(await page.locator('#found .tile').count(), 0); await shot('m-person');
// words: by name first, then by meaning
await page.fill('#q', 'blue flower'); await page.press('#q', 'Enter'); await page.waitForSelector('#semantic'); await shot('m-names'); await page.click('#semantic'); await page.waitForSelector('text=Matched by name and by what', { timeout: 240000 }); console.log('blue flower ->', (await page.locator('.tile b').allInnerTexts()).slice(0, 12).join(', ')); await shot('m-words');
await page.goto(base + '#saved'); await page.waitForSelector('.tile'); await shot('m-saved');
// offline, after a restart
await page.goto(base + '#home'); await page.waitForTimeout(3000); await ctx.setOffline(true); await page.reload(); await page.waitForSelector('.tile'); assert.match(await look(`${shots}/taj.jpg`), /Taj Mahal/); console.log('offline search works'); await ctx.setOffline(false);
// desktop and dark
const d = await browser.newContext({ viewport: { width: 1280, height: 860 }, colorScheme: 'dark' }), dp = await d.newPage(); await dp.goto(base); await dp.waitForSelector('.tile'); await wide(dp); await shot('d-home-dark', dp);
const l = await browser.newContext({ viewport: { width: 1280, height: 860 } }), lp = await l.newPage(); await lp.goto(base); await lp.waitForSelector('.tile'); await shot('d-home', lp); await look(`${shots}/taj.jpg`, lp); await wide(lp); await shot('d-taj', lp);
assert.deepEqual(errors, []); console.log('All browser checks passed'); await browser.close(); server.close();
