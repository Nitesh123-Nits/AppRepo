// Installs the debug APK on a running emulator: README to PDF saved in Downloads, that PDF opened from another app, then PDF to Word.   node tests/android.mjs <shotsDir>
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { _android } from 'playwright';
const shots = process.argv[2] || 'shots', pkg = 'io.github.nitesh123nits.panna'; mkdirSync(shots, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 256 << 20, timeout: 120000 }), wait = ms => new Promise(r => setTimeout(r, ms));
let step = 'installing', passed = false; const at = s => { step = s; console.log(`${s}...`); }; setTimeout(() => { console.error(`Timed out while ${step}`); process.exit(2); }, 8 * 60000).unref();
adb('install', '-r', `out/${readdirSync('out').find(f => /^Panna.*\.apk$/.test(f))}`); adb('shell', 'rm -rf /sdcard/Download/Panna'); adb('logcat', '-c');
at('connecting'); const [device] = await _android.devices();
try {
  at('opening the app'); await device.shell(`am start -n ${pkg}/.MainActivity`); const page = await (await device.webView({ pkg }, { timeout: 90000 })).page(), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => ['warning', 'error'].includes(m.type()) && console.log('app:', m.text().slice(0, 300)));
  const shot = async n => { await wait(1200); writeFileSync(`${shots}/${n}.png`, await device.screenshot()); }, click = s => page.evaluate(s => document.querySelector(s).click(), s), until = (f, a) => page.waitForFunction(f, a, { timeout: 120000 });
  console.log(await page.evaluate(() => navigator.userAgent)); await page.waitForSelector('.tile'); await wait(2500); await shot('a-home');
  at('making a PDF from the sample README'); await page.evaluate(() => { location.hash = '#/tool/read'; }); await until(() => [...document.querySelectorAll('button')].some(b => b.textContent === 'See a sample')); await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent === 'See a sample').click());
  await until(() => document.querySelector('.md .diagram svg')); await shot('a-readme'); await click('#export'); await until(() => document.querySelector('dialog .go')); await click('dialog .go'); await until(() => document.querySelector('#save')); await click('#save'); await until(() => document.querySelector('#toast').className); assert.match(await page.evaluate(() => document.querySelector('#toast').textContent), /Saved to Downloads\/Panna/); await shot('a-done');
  const list = adb('shell', 'ls -l /sdcard/Download/Panna'); console.log(list); assert.match(list, /Sample\.pdf/); adb('pull', '/sdcard/Download/Panna/Sample.pdf', `${shots}/Sample.pdf`); assert.equal(readFileSync(`${shots}/Sample.pdf`).subarray(0, 5).toString(), '%PDF-');
  at('opening that PDF from outside'); const row = /_id=(\d+)/.exec(adb('shell', `content query --uri content://media/external/downloads --projection _id:_display_name | grep Sample.pdf`))[1];
  adb('shell', `am start -a android.intent.action.VIEW -t application/pdf -d content://media/external/downloads/${row} --grant-read-uri-permission -n ${pkg}/.MainActivity`); await until(() => document.querySelector('.leaf canvas') && /Sample/.test(document.querySelector('#title').textContent)); await shot('a-editor');
  at('turning it into Word'); await click('#acts .icon[aria-label=More]'); await until(() => document.querySelector('dialog [data-id=pdf2word]')); await click('dialog [data-id=pdf2word]'); await until(() => document.querySelector('.side .go')); await click('.side .go'); await until(() => document.querySelector('#save') && /docx/.test(document.querySelector('.outcome').textContent)); await shot('a-word');
  assert.deepEqual(errors, []); passed = true; console.log('Android checks passed');
} finally { const log = adb('logcat', '-d'); writeFileSync(`${shots}/logcat.txt`, log); if (!passed) console.log('from the device log:\n' + log.split('\n').filter(l => /panna|webview|chromium|Fatal|FATAL|am_|lowmemory|has died|Killing|relaunch|Force stopping/i.test(l) && !/Finsky|dex2oat/.test(l)).slice(-90).map(l => l.slice(0, 230)).join('\n')); await device.close(); }
