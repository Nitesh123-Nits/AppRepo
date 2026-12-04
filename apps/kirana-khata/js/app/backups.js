// Backups: one JSON file per backup, saved to every available destination (phone folder,
// Google Drive), with a history log. Destinations are adapters so this stays testable.

import * as repo from '../data/repos.js';
import { exportAll, importAll, markBackedUp, validateBackup } from './backup.js';
import { backupFileName, backupCounts, addToLog, prunable } from '../core/backup-plan.js';

/**
 * @typedef {{available: () => boolean, save: (name:string, text:string) => Promise<string>,
 *   read: (name:string) => Promise<string>, remove: (name:string) => Promise<void>}} DeviceAdapter
 * @typedef {{ready: () => boolean, ensureFolder: (id?:string) => Promise<string>,
 *   upload: Function, download: Function, remove: Function}} DriveAdapter
 */

/** Two backups in the same second get _2, _3… so neither file is overwritten. */
function uniqueName(name, log) {
  const taken = new Set(log.map((e) => e.fileName));
  if (!taken.has(name)) return name;
  for (let i = 2; ; i++) {
    const candidate = name.replace(/\.json$/, `_${i}.json`);
    if (!taken.has(candidate)) return candidate;
  }
}

export async function backupLog() {
  return (await repo.settings.get('backupLog')) ?? [];
}

/**
 * Make a backup now.
 * @param {{trigger?: 'manual'|'auto', device?: DeviceAdapter, drive?: DriveAdapter, now?: number, keep?: number}} opts
 * @returns {Promise<{entry: object, text: string}>} the log entry and the file contents
 */
export async function runBackup({ trigger = 'manual', device, drive, now = Date.now(), keep = 30 } = {}) {
  const dump = await exportAll(now);
  const fileName = uniqueName(backupFileName(now, { trigger }), await backupLog());
  const counts = backupCounts(dump);
  const text = JSON.stringify({ ...dump, meta: { fileName, trigger, createdAt: now, counts } });
  const entry = { id: fileName, fileName, at: now, trigger, bytes: new Blob([text]).size, counts, device: null, drive: null };

  if (device?.available()) {
    try { entry.device = { ok: true, path: await device.save(fileName, text) }; } catch (e) { entry.device = { ok: false, error: e.message }; }
  }
  if (drive?.ready()) {
    try {
      const folderId = await drive.ensureFolder(await repo.settings.get('driveFolderId'));
      await repo.settings.set('driveFolderId', folderId);
      const f = await drive.upload(folderId, fileName, text, { trigger });
      entry.drive = { ok: true, fileId: f.id };
    } catch (e) {
      entry.drive = { ok: false, error: e.message, needsSignIn: !!e.needsSignIn };
    }
  }
  await saveEntry(entry);
  if (entry.device?.ok || entry.drive?.ok) await recordSuccess(entry);
  if (trigger === 'auto') await prune({ device, drive, keep });
  return { entry, text };
}

async function saveEntry(entry) {
  await repo.settings.set('backupLog', addToLog(await backupLog(), entry));
}

async function recordSuccess(entry) {
  await markBackedUp(entry.at);
  if (entry.trigger === 'auto') await repo.settings.set('lastAutoBackupAt', entry.at);
}

/** For the web version's manual backup: the file was downloaded by the browser. */
export async function markDownloaded(entry) {
  const updated = { ...entry, download: { ok: true } };
  await saveEntry(updated);
  await recordSuccess(updated);
  return updated;
}

/** Delete automatic backups beyond the newest `keep` from the phone folder and Drive. */
export async function prune({ device, drive, keep }) {
  const log = await backupLog();
  const old = prunable(log, keep);
  if (!old.length) return 0;
  for (const e of old) {
    if (e.device?.ok && device?.available()) { try { await device.remove(e.fileName); } catch { /* already gone */ } }
    if (e.drive?.ok && drive?.ready()) { try { await drive.remove(e.drive.fileId); } catch { /* already gone */ } }
  }
  const ids = new Set(old.map((e) => e.id));
  await repo.settings.set('backupLog', log.filter((e) => !ids.has(e.id)));
  return old.length;
}

/** Read a backup from its saved location (phone folder first, then Drive). */
export async function readBackup(entry, { device, drive }) {
  if (entry.device?.ok && device?.available()) {
    try { return await device.read(entry.fileName); } catch { /* fall through to Drive */ }
  }
  if (entry.drive?.ok && drive?.ready()) return drive.download(entry.drive.fileId);
  throw new Error('This backup file is not reachable here. Use "Restore from file" and pick it.');
}

/** Parse + validate backup text; returns {data, summary}. */
export function parseBackup(text) {
  const data = JSON.parse(text);
  return { data, summary: validateBackup(data) };
}

export async function restore(data) {
  await importAll(data);
}
