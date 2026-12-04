import 'fake-indexeddb/auto';
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { backupFileName, isBackupDue, prunable, addToLog, backupCounts, humanSize } from '../js/core/backup-plan.js';
import { openDb, useDb, db } from '../js/data/db.js';
import * as repo from '../js/data/repos.js';
import { createProduct } from '../js/app/catalog.js';
import { runBackup, backupLog, readBackup, parseBackup, restore, markDownloaded } from '../js/app/backups.js';
import { createDriveClient } from '../js/app/drive.js';

const IST = (y, m, d, hh, mm, ss = 0) => Date.UTC(y, m - 1, d, hh, mm, ss) - 330 * 60000;

describe('backup rules (pure)', () => {
  test('date-wise IST file names', () => {
    assert.equal(backupFileName(IST(2026, 12, 4, 22, 15, 8)), 'KiranaKhata_Backup_2026-12-04_22-15-08.json');
    assert.equal(backupFileName(IST(2026, 12, 5, 0, 5), { trigger: 'auto' }), 'KiranaKhata_Backup_2026-12-05_00-05-00_auto.json');
  });
  test('schedule: daily once per IST day, weekly after 7 days, off never', () => {
    const last = IST(2026, 12, 4, 23, 50);
    assert.equal(isBackupDue('daily', last, IST(2026, 12, 4, 23, 59)), false);
    assert.equal(isBackupDue('daily', last, IST(2026, 12, 5, 0, 1)), true);
    assert.equal(isBackupDue('weekly', last, IST(2026, 12, 10, 23, 0)), false);
    assert.equal(isBackupDue('weekly', last, IST(2026, 12, 11, 23, 51)), true);
    assert.equal(isBackupDue('off', null), false);
    assert.equal(isBackupDue('daily', null), true);
  });
  test('retention keeps manual backups and the newest N automatic ones', () => {
    const log = [1, 2, 3, 4, 5].map((i) => ({ id: `a${i}`, at: i, trigger: 'auto' })).concat([{ id: 'm', at: 0, trigger: 'manual' }]);
    assert.deepEqual(prunable(log, 3).map((e) => e.id), ['a2', 'a1']);
    assert.deepEqual(prunable(log, 0), []);
    assert.equal(addToLog(log, { id: 'n', at: 9 }, 4).length, 4);
    assert.equal(addToLog(log, { id: 'n', at: 9 })[0].id, 'n');
  });
  test('counts and sizes', () => {
    assert.deepEqual(backupCounts({ tables: { products: [1, 2], sales: [1], customers: [] } }), { products: 2, bills: 1, customers: 0, purchases: 0 });
    assert.equal(humanSize(2048), '2.0 KB');
  });
});

/** In-memory stand-ins for the phone folder and Google Drive. */
function fakeDevice() {
  const files = new Map();
  return { files, available: () => true, save: async (n, t) => { files.set(n, t); return `Documents/KiranaKhata/Backups/${n}`; }, read: async (n) => { if (!files.has(n)) throw new Error('gone'); return files.get(n); }, remove: async (n) => { files.delete(n); } };
}
function fakeDrive({ fail = false } = {}) {
  const files = new Map();
  let seq = 0;
  return {
    files, ready: () => true,
    ensureFolder: async (id) => id ?? 'folder1',
    upload: async (folder, name, text) => { if (fail) throw Object.assign(new Error('Sign in again'), { needsSignIn: true }); const id = `f${++seq}`; files.set(id, { name, text, folder }); return { id }; },
    download: async (id) => files.get(id).text,
    remove: async (id) => { files.delete(id); },
  };
}

describe('backup service', () => {
  let n = 0;
  beforeEach(async () => { useDb(openDb(`bk-${++n}`)); await db.open(); });

  test('saves to phone folder and Drive, logs it, and restores from either', async () => {
    await createProduct({ name: 'Salt', unitType: 'piece', sellUnit: 'pcs', salePrice: 2800 });
    const device = fakeDevice();
    const drive = fakeDrive();
    const at = IST(2026, 12, 4, 21, 0);
    const { entry } = await runBackup({ device, drive, now: at });
    assert.equal(entry.fileName, 'KiranaKhata_Backup_2026-12-04_21-00-00.json');
    assert.equal(entry.device.ok, true);
    assert.equal(entry.drive.ok, true);
    assert.equal(entry.counts.products, 1);
    assert.ok(device.files.has(entry.fileName));
    assert.equal((await backupLog())[0].id, entry.id);
    assert.equal(await repo.settings.get('lastBackupAt'), at);
    assert.equal(await repo.settings.get('driveFolderId'), 'folder1');
    // wipe products, restore from the phone file, then from Drive only
    await db.products.clear();
    await restore(parseBackup(await readBackup(entry, { device, drive })).data);
    assert.equal(await db.products.count(), 1);
    device.files.clear();
    const fromDrive = parseBackup(await readBackup(entry, { device, drive }));
    assert.equal(fromDrive.summary.products, 1);
    assert.equal(fromDrive.data.meta.fileName, entry.fileName);
  });

  test('restoring an old backup keeps this phone\'s backup history and Drive link', async () => {
    const device = fakeDevice();
    const { entry: first } = await runBackup({ device, now: 1000 });
    await repo.settings.set('driveConnected', true);
    await runBackup({ device, now: 2000 });
    await restore(parseBackup(device.files.get(first.fileName)).data);
    assert.equal((await backupLog()).length, 2);
    assert.equal(await repo.settings.get('driveConnected'), true);
  });

  test('Drive failure is recorded without losing the phone copy', async () => {
    const { entry } = await runBackup({ device: fakeDevice(), drive: fakeDrive({ fail: true }), now: 5 });
    assert.equal(entry.device.ok, true);
    assert.deepEqual([entry.drive.ok, entry.drive.needsSignIn], [false, true]);
    assert.equal(await repo.settings.get('lastBackupAt'), 5);
  });

  test('automatic backups: last-auto time, and old ones cleaned from folder and Drive', async () => {
    const device = fakeDevice();
    const drive = fakeDrive();
    for (let i = 1; i <= 5; i++) await runBackup({ trigger: 'auto', device, drive, now: IST(2026, 12, i, 9, 0), keep: 3 });
    await runBackup({ trigger: 'manual', device, drive, now: IST(2026, 12, 5, 10, 0), keep: 3 });
    const log = await backupLog();
    assert.equal(log.filter((e) => e.trigger === 'auto').length, 3);
    assert.equal(log.filter((e) => e.trigger === 'manual').length, 1);
    assert.equal(device.files.size, 4);
    assert.equal(drive.files.size, 4);
    assert.equal(await repo.settings.get('lastAutoBackupAt'), IST(2026, 12, 5, 9, 0));
  });

  test('two backups in the same second keep separate files', async () => {
    const device = fakeDevice();
    await runBackup({ device, now: 1000 });
    const { entry } = await runBackup({ device, now: 1000 });
    assert.ok(entry.fileName.endsWith('_2.json'));
    assert.equal((await backupLog()).length, 2);
    assert.equal(device.files.size, 2);
  });

  test('web download is logged as a successful backup', async () => {
    const { entry } = await runBackup({ now: 77 });
    assert.equal(entry.device, null);
    assert.equal(await repo.settings.get('lastBackupAt'), undefined ?? null);
    await markDownloaded(entry);
    assert.equal((await backupLog())[0].download.ok, true);
    assert.equal(await repo.settings.get('lastBackupAt'), 77);
  });
});

describe('Google Drive client (fake API)', () => {
  function fakeApi() {
    const calls = [];
    const store = { folders: [], files: [] };
    const fetch = async (url, init = {}) => {
      calls.push({ url, method: init.method ?? 'GET', auth: init.headers?.Authorization, body: init.body });
      const json = (o, status = 200) => ({ ok: status < 400, status, json: async () => o, text: async () => (typeof o === 'string' ? o : JSON.stringify(o)) });
      if (url.includes('/upload/')) {
        const name = /"name":"([^"]+)"/.exec(init.body)[1];
        const content = init.body.split('\r\n\r\n')[2].split('\r\n--')[0];
        const f = { id: `file${store.files.length + 1}`, name, content };
        store.files.push(f);
        return json({ id: f.id, name });
      }
      if (url.includes('alt=media')) return json(store.files.find((f) => url.includes(f.id)).content);
      if (init.method === 'POST') { store.folders.push('fold1'); return json({ id: 'fold1' }); }
      if (init.method === 'DELETE') { store.files = store.files.filter((f) => !url.includes(f.id)); return json({}); }
      if (url.includes("mimeType%3D'application%2Fvnd.google-apps.folder'")) return json({ files: store.folders.map((id) => ({ id })) });
      if (url.includes('in%20parents')) return json({ files: store.files.map(({ id, name }) => ({ id, name })) });
      if (url.includes('/files/fold1?')) return json({ id: 'fold1', trashed: false });
      if (url.includes('/files/gone?')) return json({ error: { message: 'File not found' } }, 404);
      return json({}, 404);
    };
    return { fetch, calls, store };
  }
  test('creates the folder once, uploads, lists, downloads and deletes with the token', async () => {
    const api = fakeApi();
    const drive = createDriveClient({ getToken: async () => 'tok', fetch: api.fetch });
    const folder = await drive.ensureFolder();
    assert.equal(folder, 'fold1');
    assert.equal(await drive.ensureFolder('gone'), 'fold1', 'deleted folder id falls back to search');
    assert.equal(api.store.folders.length, 1, 'no duplicate folder');
    const f = await drive.upload(folder, 'KiranaKhata_Backup_x.json', '{"app":"kirana-khata"}');
    assert.equal((await drive.list(folder))[0].name, 'KiranaKhata_Backup_x.json');
    assert.equal(await drive.download(f.id), '{"app":"kirana-khata"}');
    await drive.remove(f.id);
    assert.equal((await drive.list(folder)).length, 0);
    assert.ok(api.calls.every((c) => c.auth === 'Bearer tok'));
  });
  test('auth errors ask the user to sign in again', async () => {
    const drive = createDriveClient({ getToken: async () => 'x', fetch: async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'Invalid Credentials' } }) }) });
    await assert.rejects(drive.ensureFolder(), (e) => e.needsSignIn && /Invalid Credentials/.test(e.message));
  });
});
