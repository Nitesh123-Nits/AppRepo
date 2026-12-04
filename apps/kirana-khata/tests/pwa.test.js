// Guards offline support: every app file must be in the service worker precache.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

function walk(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

test('service worker precaches every app file', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const files = [...walk('js'), ...walk('css'), ...walk('vendor'), ...walk('icons')].map((f) => `./${f.split(path.sep).join('/')}`);
  const missing = files.filter((f) => !sw.includes(`'${f}'`));
  assert.deepEqual(missing, [], `Add these to ASSETS in sw.js: ${missing.join(', ')}`);
});

test('manifest icons exist', () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  for (const icon of m.icons) assert.ok(fs.existsSync(path.join(root, icon.src)), icon.src);
});

test('no business data in localStorage', () => {
  const offenders = walk('js').filter((f) => /\b(localStorage|sessionStorage)\s*[.[]/.test(fs.readFileSync(path.join(root, f), 'utf8')));
  assert.deepEqual(offenders, []);
});
