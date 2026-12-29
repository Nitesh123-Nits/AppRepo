// Installs the debug APK on a running emulator, enhances the sample inside the app and saves it to the gallery.   node tests/android.mjs <shotsDir>
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { _android } from 'playwright';
const shots = process.argv[2] || 'shots', pkg = 'io.github.nitesh123nits.nikhar'; mkdirSync(shots, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 256 << 20, timeout: 120000 });
// An emulator can stall without an error, so say which step it was and stop.
let step = 'installing'; const at = s => { step = s; console.log(`${s}...`); }; setTimeout(() => { console.error(`Timed out while ${step}`); process.exit(2); }, 8 * 60000).unref();
adb('install', '-r', `out/${readdirSync('out').find(f => /^Nikhar.*\.apk$/.test(f))}`); adb('logcat', '-c');
at('connecting'); const [device] = await _android.devices();
try {
  at('opening the app'); await device.shell(`am start -n ${pkg}/.MainActivity`);
  const page = await (await device.webView({ pkg }, { timeout: 90000 })).page(), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => ['warning', 'error'].includes(m.type()) && console.log('app:', m.text().slice(0, 300)));
  await page.waitForSelector('body[data-view=home]'); await new Promise(r => setTimeout(r, 4000)); writeFileSync(`${shots}/a-home.png`, await device.screenshot());
  at('enhancing'); const sample = readFileSync(new URL('../sample.jpg', import.meta.url)).toString('base64');
  await page.evaluate(b64 => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'cat.jpg', { type: 'image/jpeg' })); const f = document.querySelector('#file'); f.files = d.files; f.dispatchEvent(new Event('change')); }, sample);
  const t = Date.now(); await page.waitForFunction(() => document.body.dataset.state === 'done', null, { timeout: 240000 });
  const engine = await page.evaluate(() => document.body.dataset.engine); console.log('enhanced in', Date.now() - t, 'ms on', engine); assert.match(engine, /^native/, 'the native engine did the work');
  await new Promise(r => setTimeout(r, 1500)); writeFileSync(`${shots}/a-done.png`, await device.screenshot());
  at('saving'); await page.evaluate(() => document.querySelector('#save').click()); await page.waitForFunction(() => /Saved to your gallery|couldn't/.test(document.querySelector('#toast').textContent), null, { timeout: 60000 });
  assert.match(await page.evaluate(() => document.querySelector('#toast').textContent), /Saved to your gallery/);
  const files = adb('shell', 'ls -l /sdcard/Pictures/Nikhar'); console.log(files); assert.match(files, /cat-nikhar\.jpg/); adb('pull', '/sdcard/Pictures/Nikhar/cat-nikhar.jpg', `${shots}/a-saved.jpg`);
  assert.deepEqual(errors, []); console.log('Android checks passed');
} finally { writeFileSync(`${shots}/logcat.txt`, adb('logcat', '-d')); await device.close(); }
