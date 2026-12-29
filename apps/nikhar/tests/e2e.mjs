// Browser test with the real model.   node tests/e2e.mjs <shotsDir>   (CHROME=path uses an installed Chrome; GPU=1 adds a software WebGPU run)
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const root = resolve(import.meta.dirname, '..'), shots = process.argv[2] || 'shots'; mkdirSync(shots, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer((q, r) => { try { const p = new URL(q.url, 'http://x').pathname; r.writeHead(200, { 'content-type': types[extname(p)] || (p === '/' ? 'text/html' : 'application/octet-stream') }).end(readFileSync(join(root, p === '/' ? 'index.html' : p))); } catch { r.writeHead(404).end(); } }).listen(0);
const base = `http://localhost:${server.address().port}/`, launch = args => chromium.launch({ executablePath: process.env.CHROME, args });
const errors = [], watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); };
const done = p => p.waitForSelector('body[data-state=done]', { timeout: 300000 });
const sharpness = (p, sel) => p.evaluate(async src => { // mean step between neighbouring pixels at a common size
  const i = await createImageBitmap(await (await fetch(src)).blob()), c = new OffscreenCanvas(1000, 800), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 1000, 800);
  const d = g.getImageData(0, 0, 1000, 800).data; let s = 0; for (let k = 0; k < d.length - 4; k += 4) s += Math.abs(d[k + 1] - d[k + 5]); return s / (d.length / 4); }, sel);

let browser = await launch([]);
const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true }), page = await ctx.newPage(); watch(page);
await page.goto(base); await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 60000 }); console.log('isolated: several threads available');
await page.waitForTimeout(1500); await page.screenshot({ path: `${shots}/m-home.png` });
let t = Date.now(); await page.setInputFiles('#file', join(root, 'sample.jpg')); await page.waitForFunction(() => +document.querySelector('#bar').getAttribute('aria-valuenow') > 20, null, { timeout: 120000 }); await page.screenshot({ path: `${shots}/m-busy.png` });
await done(page); console.log('4x of 250x200 in', Date.now() - t, 'ms on', await page.getAttribute('body', 'data-engine'));
assert.match(await page.textContent('#sub'), /250 × 200 to 1,000 × 800/); await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/m-done.png` });
const save = async name => { const [d] = await Promise.all([page.waitForEvent('download'), page.click('#save')]); await d.saveAs(`${shots}/${name}`); return d.suggestedFilename(); };
assert.equal(await save('out.jpg'), 'sample-nikhar.jpg');
const url = f => `data:image/${extname(f).slice(1)};base64,${readFileSync(f).toString('base64')}`;
const was = await sharpness(page, 'sample.jpg'), now = await sharpness(page, url(`${shots}/out.jpg`)); console.log('edge detail', was.toFixed(2), '->', now.toFixed(2)); assert.ok(now > was * 1.1, 'the result has more detail');
// touches change the saved file, strips leave no seams with plain settings
await page.locator('#light').check(); await page.locator('#sharp').fill('60'); await page.locator('#colour').fill('30'); await page.locator('[name=format][value=png]').check({ force: true });
assert.equal(await save('tuned.png'), 'sample-nikhar.png'); assert.ok(await sharpness(page, url(`${shots}/tuned.png`)) > now * 1.1); await page.locator('#panel').evaluate(e => e.scrollTo(0, 300)); await page.screenshot({ path: `${shots}/m-tuned.png` });
// zoom, other settings, keep result, cancel
await page.click('#zoomIn'); await page.click('#zoomIn'); await page.waitForTimeout(200); await page.screenshot({ path: `${shots}/m-zoom.png` }); await page.click('#zoomFit');
await page.locator('[name=scale][value="1"]').check({ force: true }); assert.equal(await page.getAttribute('body', 'data-state'), 'redo'); await page.screenshot({ path: `${shots}/m-redo.png` }); await page.click('#undo'); assert.equal(await page.getAttribute('body', 'data-state'), 'done'); assert.ok(await page.locator('[name=scale][value="4"]').isChecked());
await page.locator('[name=scale][value="1"]').check({ force: true }); await page.locator('[name=look][value=strong]').check({ force: true }); await page.click('#redo'); await done(page); assert.match(await page.textContent('#sub'), /to 250 × 200/);
await page.locator('[name=scale][value="4"]').check({ force: true }); await page.click('#redo'); await page.click('#cancel'); await done(page); assert.match(await page.textContent('#sub'), /to 250 × 200/, 'cancel keeps the earlier result');
// transparency survives, back button goes home and returns, wrong files are explained
const png = Buffer.from((await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 90; c.height = 60; const g = c.getContext('2d'); g.fillStyle = '#06c'; g.fillRect(30, 0, 60, 60); return c.toDataURL(); })).split(',')[1], 'base64'); writeFileSync(`${shots}/clear.png`, png);
await page.setInputFiles('#file', `${shots}/clear.png`); await page.waitForSelector('body[data-state=busy]'); await done(page); await save('clear-out.png');
const alpha = await page.evaluate(async u => { const i = await createImageBitmap(await (await fetch(u)).blob()), c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); return [g.getImageData(20, 20, 1, 1).data[3], [...g.getImageData(300, 100, 1, 1).data]]; }, url(`${shots}/clear-out.png`)); assert.equal(alpha[0], 0); assert.equal(alpha[1][3], 255); assert.ok(alpha[1][2] > 150, String(alpha[1]));
await page.goBack(); await page.waitForSelector('body[data-view=home]'); await page.click('#resume'); await page.waitForSelector('body[data-state=done]');
await page.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('nope') }); await page.waitForSelector('#toast.on'); assert.match(await page.textContent('#toast'), /couldn't be opened/);
// offline after first use
await ctx.setOffline(true); await page.goto(base); await page.setInputFiles('#file', join(root, 'sample.jpg')); await done(page); console.log('works offline'); await ctx.setOffline(false);
// desktop
for (const colorScheme of ['light', 'dark']) { const d = await browser.newPage({ viewport: { width: 1280, height: 820 }, colorScheme }); watch(d); await d.goto(base); await d.waitForFunction(() => crossOriginIsolated); await d.waitForTimeout(1500); await d.screenshot({ path: `${shots}/d-home-${colorScheme}.png` }); await d.setInputFiles('#file', join(root, 'sample.jpg')); await done(d); await d.waitForTimeout(300); await d.screenshot({ path: `${shots}/d-done-${colorScheme}.png` }); await d.close(); }
await browser.close();
if (process.env.GPU) { // software WebGPU: far too slow for a photo, so the picture test proves the watchdog hands over, and one small tile proves both paths agree
  browser = await launch(['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan']); const g = await browser.newPage(); await g.goto(base + '?engine=gpu'); await g.waitForFunction(() => crossOriginIsolated); await g.waitForTimeout(1500);
  const diff = await g.evaluate(async () => {
    const w = new Worker('js/worker.js', { type: 'module' }); let id = 0; const ask = m => new Promise((y, n) => { const me = ++id, h = ({ data: d }) => { if (d.id !== me) return; w.removeEventListener('message', h); d.error ? n(new Error(d.error)) : y(d.ok); }; w.addEventListener('message', h); w.postMessage({ id: me, ...m }); });
    const rgb = new Uint8Array(64 * 64 * 3).map((_, i) => 128 + 90 * Math.sin(i / 37)), out = {};
    for (const gpu of ['force', false]) { const { kind } = await ask({ op: 'start', gpu }); out[kind] = (await ask({ op: 'tile', model: 'natural', rgb, tw: 64, th: 64, w: 32, h: 32, shrink: 1 })).rgb; } w.terminate();
    return out.gpu.reduce((m, v, i) => Math.max(m, Math.abs(v - out.cpu[i])), 0); });
  console.log('largest GPU/CPU difference:', diff, 'of 255'); assert.ok(diff <= 3);
  await g.setInputFiles('#file', join(root, 'sample.jpg')); await done(g); const used = await g.getAttribute('body', 'data-engine'); console.log('picture finished on', used); await browser.close();
}
assert.deepEqual(errors, []); console.log('All browser checks passed'); server.close();
