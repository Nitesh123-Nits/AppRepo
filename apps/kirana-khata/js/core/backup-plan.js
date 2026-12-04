// Backup naming, schedule and retention rules. Pure.

import { dayKey, IST_OFFSET_MS, DAY_MS } from './dates.js';

export const BACKUP_FOLDER = 'KiranaKhata/Backups';
export const DRIVE_FOLDER_NAME = 'Kirana Khata Backups';
export const SCHEDULES = Object.freeze(['off', 'daily', 'weekly']);

const pad = (n) => String(n).padStart(2, '0');

/** Date-wise file name in IST, sortable: KiranaKhata_Backup_2026-12-04_22-15-08.json */
export function backupFileName(at, { trigger = 'manual' } = {}) {
  const d = new Date(at + IST_OFFSET_MS);
  const time = `${pad(d.getUTCHours())}-${pad(d.getUTCMinutes())}-${pad(d.getUTCSeconds())}`;
  return `KiranaKhata_Backup_${dayKey(at)}_${time}${trigger === 'auto' ? '_auto' : ''}.json`;
}

/** Whether an automatic backup is due. Daily: once per IST day. Weekly: 7 days after the last one. */
export function isBackupDue(schedule, lastAutoAt, now = Date.now()) {
  if (schedule === 'off' || !SCHEDULES.includes(schedule)) return false;
  if (!lastAutoAt) return true;
  if (schedule === 'daily') return dayKey(now) !== dayKey(lastAutoAt);
  return now - lastAutoAt >= 7 * DAY_MS;
}

/** Record counts shown in the backup history. */
export function backupCounts(dump) {
  const n = (t) => dump.tables?.[t]?.length ?? 0;
  return { products: n('products'), bills: n('sales'), customers: n('customers'), purchases: n('purchases') };
}

/**
 * Automatic backups beyond the newest `keep` are deleted from the phone folder and Drive.
 * Manual backups are never deleted automatically.
 * @returns entries to prune
 */
export function prunable(log, keep) {
  if (!(keep > 0)) return [];
  return log
    .filter((e) => e.trigger === 'auto')
    .sort((a, b) => b.at - a.at)
    .slice(keep);
}

/** Add an entry to the newest-first history, capped. */
export function addToLog(log, entry, max = 200) {
  return [entry, ...(log ?? []).filter((e) => e.id !== entry.id)].slice(0, max);
}

export function humanSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
