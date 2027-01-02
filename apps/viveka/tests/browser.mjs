// Drives the real app in a browser. Run: node tests/browser.mjs            (serves the app itself; needs playwright)
// With SERVER=http://localhost:8080 it also creates an account, syncs two devices and talks to the AI coach.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(process.env.PLAYWRIGHT_ROOT ?? import.meta.url)('playwright');
const ROOT = new URL('..', import.meta.url), TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const web = createServer(async (q, r) => { const p = new URL(q.url, 'http://x').pathname.replace(/^\/$/, '/index.html'); try { const body = await readFile(new URL(`.${p}`, ROOT)); r.writeHead(200, { 'Content-Type': TYPES[p.split('.').pop()] ?? 'text/plain' }).end(body); } catch { r.writeHead(404).end(); } });
await new Promise(ok => web.listen(8123, ok));
const URL_ = 'http://localhost:8123/', browser = await chromium.launch({ executablePath: process.env.CHROME || undefined }), problems = [];
const step = async (name, work) => { try { await work(); console.log(`ok   ${name}`); } catch (e) { console.log(`FAIL ${name}`); throw e; } };
async function device(options = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options }), page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => problems.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(m.text()); });
  await page.goto(URL_); await page.click('[data-act=begin] >> nth=0'); await page.waitForSelector('.lake');
  return { context, page, go: async h => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(120); } };
}
const data = page => page.evaluate(async () => { const { store } = await import('./js/data/store.js'); return { attempts: store.attempts.length, entries: store.journal.length, learning: store.learning }; });
/** Works through whatever exercise is open, until the session is over. */
async function finish(page, limit = 80) {
  const LONG = 'I would first compare the records from both periods, because a change could be seasonal. Another explanation is possible. However, I am not sure, so I would ask ten people and check again next month before deciding anything that costs a lot.';
  for (let i = 0; i < limit; i++) {
    await page.waitForTimeout(60);
    const on = async s => { const e = page.locator(s).first(); return await e.count() && await e.isVisible() && await e.isEnabled() ? e : null; };
    let e;
    if (!await page.locator('.play').count()) return;
    if (e = await on('.play a.btn:text-is("Done")')) return e.click();
    if (e = await on('[data-act=next]')) { await e.click(); continue; }
    if (e = await on('#why')) await e.fill('Because it follows from the facts that were given here');
    if (e = await on('[data-act=submit]')) { await e.click(); continue; }
    if (e = await on('[data-act=pick]')) { await e.click(); continue; }
    if (e = await on('[data-act=goon]')) { await e.click(); continue; }
    if (e = await on('[data-act=decide]')) { await e.click(); continue; }
    if (await page.locator('[data-act=checksort]').count()) { for (const row of await page.locator('.sortrow').all()) await row.locator('.chip').first().click(); await page.click('[data-act=checksort]'); continue; }
    if (await page.locator('[data-act=checkloop]').count()) { for (const row of await page.locator('.sortrow').all()) await row.locator('.chip').first().click(); await page.click('[data-act=checkloop]'); continue; }
    if (e = await on('#idea')) { for (const x of ['a tent', 'boat for ants', 'lamp shade']) { await page.fill('#idea', x); await page.keyboard.press('Enter'); } await page.click('[data-act=lens]'); await page.click('[data-act=finishideas]'); await page.click('[data-act=best]'); continue; }
    if (e = await on('#answer')) { await e.fill(LONG); await page.locator('.dock .btn').click(); if (await on('[data-act=compare]')) await page.click('[data-act=compare]'); continue; }
    if (e = await on('[data-act=finishopen]')) { await page.locator('.checks input').first().check(); await e.click(); continue; }
    throw new Error(`Stuck at: ${(await page.locator('#view').innerText()).slice(0, 300)}`);
  }
  throw new Error('The session did not end');
}

const a = await device(), { page, go } = a;
await step('the seven daily exercises can be completed', async () => { for (let i = 0; i < 7; i++) { await page.click('.under .btn'); await finish(page); await page.waitForSelector('.lake'); } assert.equal(await page.locator('.pad.done').count(), 7); assert.match(await page.locator('h1').innerText(), /crossed/); });
await step('a chosen answer and the current tab are marked', async () => { await go('#/play/item/log-ded-1'); await page.click('[data-act=pick] >> nth=1'); assert.deepEqual(await page.locator('.opt').evaluateAll(xs => xs.map(x => x.getAttribute('aria-checked'))), ['false', 'true', 'false', 'false']); await page.click('[data-act=close]'); await go('#/reports'); assert.equal(await page.locator('#view a[aria-pressed=true]').innerText(), 'Reports'); await go('#/'); });
await step('progress survives a reload', async () => { const before = await data(page); await page.reload(); await page.waitForSelector('.lake'); assert.deepEqual(await data(page), before); assert.equal(before.attempts, 7); });
await step('every practice mode works to the end', async () => { for (const id of ['quick', 'timed', 'untimed', 'interview', 'deep', 'expert', 'challenge']) { await go('#/train'); await page.click(`[data-act=mode][data-id=${id}]`); await page.waitForSelector('.play'); await finish(page); } });
await step('a decision, a case and a cause map work from their lists', async () => { for (const [list, link] of [['#/decide', 'a.item'], ['#/m/critical', 'a.item'], ['#/systems', 'a[href*=loop]']]) { await go(list); await page.click(link); await page.waitForSelector('.play'); await finish(page); } });
await step('every page opens', async () => {
  const pack = JSON.parse(await readFile(new URL('content/core.json', ROOT)));
  const pages = ['', 'train', 'm/logic', 'm/critical', 'm/analysis', 'biases', 'methods', 'decide', 'scenarios', 'scenarios/finance', 'creative', 'systems', 'model/queue', 'model/stock', 'model/fish', 'library', 'fallacies', 'saved', 'search', 'path', 'progress', 'reports', 'patterns', 'journal', 'settings', 'coach', 'arena', ...pack.biases.map(b => `bias/${b.id}`), ...pack.frameworks.map(f => `method/${f.id}`), ...pack.library.map(l => `article/${l.id}`), ...pack.roadmap.flatMap(l => [`level/${l.id}`, `lesson/${l.lessons[0].id}`]), ...pack.debates.map(d => `debate/${d.id}`)];
  for (const p of pages) { await go(`#/${p}`); const text = await page.locator('#view').innerText(); assert.ok(text.length > 40 && !/does not exist|undefined|NaN|\[object/.test(text), `${p}: ${text.slice(0, 200)}`); const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(wide <= 0, `${p} is ${wide}px too wide`); }
  await go('#/nonsense'); assert.match(await page.locator('#view').innerText(), /does not exist/);
});
await step('the built-in coach holds a whole conversation', async () => { await go('#/coach'); await page.click('[data-act=starter]'); for (let i = 0; i < 20 && await page.locator('#say').count(); i++) { await page.fill('#say', `Point ${i}: the three customers we spoke to in March asked for it.`); await page.click('.compose .btn'); await page.waitForTimeout(80); } assert.match(await page.locator('#view').innerText(), /Your argument/); });
await step('a debate runs through three rounds and a change of sides', async () => { await go('#/debate/deb-remote'); await page.click('[data-s=for]'); for (let i = 0; i < 3; i++) { await page.fill('#say', 'People save hours of travel, because the record shows that commuting takes 90 minutes a day.'); await page.click('.compose .btn'); await page.waitForTimeout(80); } await page.fill('#steel', 'Newcomers learn by sitting near experienced colleagues, and trust in a team grows through unplanned contact during the day.'); await page.click('[data-form=steel] .btn'); assert.match(await page.locator('.verdict').innerText(), /quality/i); });
await step('the assessment opens the next level together with the assignment', async () => {
  await go('#/level/level-1'); await page.click('[data-act=test]'); await finish(page);
  await go('#/level/level-1'); await page.click('[data-act=assign]'); await finish(page); await page.waitForTimeout(150); assert.match(await page.locator('#view').innerText(), /Handed in/);
});
await step('notes can be written, changed and deleted, and markup stays text', async () => {
  await go('#/journal'); await page.click('[data-act=new]'); await page.fill('#nt', '<img src=x onerror=alert(1)>'); await page.fill('#nb', 'First'); await page.click('[data-act=save]'); await page.waitForSelector('.passage'); assert.equal(await page.locator('#view img').count(), 0);
  await page.click('a:text-is("Edit")'); await page.fill('#nb', 'Second'); await page.click('[data-act=save]'); await page.waitForSelector('.passage'); assert.match(await page.locator('.passage').innerText(), /Second/); const n = (await data(page)).entries; await page.click('[data-act=del]'); await page.click('dialog [value=yes]'); await page.waitForTimeout(150); assert.equal((await data(page)).entries, n - 1);
});
await step('search finds lessons and questions', async () => { await go('#/search'); await page.fill('#q', 'sunk cost'); assert.match(await page.locator('#hits').innerText(), /Sunk cost fallacy/); });
await step('a backup can be exported and imported on another device', async () => {
  await go('#/settings'); const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=export]')]); const path = await file.path(), mine = await data(page);
  const b = await device(); await b.go('#/settings'); await b.page.setInputFiles('#file', path); await b.page.waitForTimeout(600); const theirs = await data(b.page); assert.equal(theirs.attempts, mine.attempts); assert.equal(theirs.entries, mine.entries); await b.context.close();
});
await step('dark theme is kept', async () => { await go('#/settings'); await page.click('[data-act=theme][data-v=dark]'); await page.waitForSelector('[data-v=dark][aria-pressed=true]'); await page.reload(); await page.waitForSelector('h1'); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark'); });
await step('it works offline', async () => { await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(800); await a.context.setOffline(true); await page.reload(); await page.waitForSelector('h1'); await go('#/library'); assert.match(await page.locator('#view').innerText(), /Library/); await a.context.setOffline(false); });

if (process.env.SERVER) {
  const email = `e2e-${Date.now()}@example.com`, password = 'correct horse battery';
  const sign = async (d, kind) => { await d.go('#/settings'); await d.page.fill('#url', process.env.SERVER); await d.page.fill('#email', email); await d.page.fill('#pw', password); await d.page.click(`button[value=${kind}]`); await d.page.waitForSelector('[data-act=sync]', { timeout: 20000 }); };
  const b = await device();
  await step('an account brings everything to a second device', async () => { await sign(a, 'register'); await page.waitForTimeout(500); const mine = await data(page); await sign(b, 'login'); await b.page.waitForTimeout(800); const theirs = await data(b.page); assert.equal(theirs.attempts, mine.attempts); assert.equal(theirs.entries, mine.entries); assert.deepEqual(theirs.learning.passed, mine.learning.passed); });
  await step('changes and deletions travel back', async () => { await b.go('#/note'); await b.page.fill('#nb', 'Written on the second device'); await b.page.click('[data-act=save]'); await b.page.waitForSelector('.passage'); const sync = async d => { await d.go('#/settings'); await d.page.click('[data-act=sync]'); await d.page.waitForTimeout(900); }; await sync(b); await sync(a); await go('#/journal'); assert.match(await page.locator('#view').innerText(), /second device/); await page.click('a.item:has-text("second device")'); await page.click('[data-act=del]'); await page.click('dialog [value=yes]'); await page.waitForTimeout(200); await sync(a); await sync(b); await b.go('#/journal'); assert.doesNotMatch(await b.page.locator('#view').innerText(), /second device/); });
  await step('the AI coach answers and reviews through the server', async () => { await go('#/coach'); if (await page.locator('[data-act=new]').count()) await page.click('[data-act=new]'); await page.fill('#say', 'I think our product will succeed because it is good.'); await page.click('.compose .btn'); await page.waitForSelector('.msg:not(.you):has-text("STUB")'); await go('#/play/item/sce-biz-1'); await page.fill('#answer', 'I would compare the numbers first, because the fall could be seasonal and not caused by the copy. Then I would ask ten customers why they buy from us and decide next month.'); await page.click('[data-act=nudge]'); await page.click('[data-act=compare]'); await page.click('[data-act=finishopen]'); await page.click('[data-act=ai]'); await page.waitForSelector('text=STUB summary'); await page.click('[data-act=next]'); });
  await step('deleting the account signs out and keeps the local data', async () => { await go('#/settings'); await page.click('[data-act=delacc]'); await page.fill('#dpw', password); await page.click('[data-form=delete] .btn'); await page.waitForSelector('#url'); assert.ok((await data(page)).attempts > 7); });
}
assert.deepEqual(problems, []);
await browser.close(); web.close(); console.log('All browser checks passed');
