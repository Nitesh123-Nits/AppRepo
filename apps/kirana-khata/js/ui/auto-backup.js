// Automatic backups: run when the app is open or brought back to the screen and one is due
// (daily = once per day, weekly = every 7 days). Shops open the app every day, so this keeps
// backups current without background services.
import { toast } from './dom.js';
import { t } from './i18n.js';
import { store, loadSettings } from './store.js';
import { deviceStorage } from './device-storage.js';
import { driveAdapter } from './google-drive.js';
import { isBackupDue } from '../core/backup-plan.js';
import { runBackup } from '../app/backups.js';
import { db } from '../data/db.js';

let running = false;

export const backupSchedule = () => store.settings.autoBackup ?? 'daily';

export async function checkAutoBackup() {
  if (running) return null;
  if (!isBackupDue(backupSchedule(), store.settings.lastAutoBackupAt)) return null;
  const drive = driveAdapter({ interactive: false });
  if (!deviceStorage.available() && !drive.ready()) return null; // web without Drive: the reminder banner covers it
  if ((await db.products.count()) === 0) return null;
  running = true;
  try {
    const { entry } = await runBackup({ trigger: 'auto', device: deviceStorage, drive, keep: store.settings.backupKeep ?? 30 });
    await loadSettings();
    if (entry.device?.ok || entry.drive?.ok) toast(`✓ ${t('autoBackupSaved')}`, 'ok');
    return entry;
  } catch (e) {
    console.warn('Auto backup failed', e);
    return null;
  } finally {
    running = false;
  }
}

export function startAutoBackup() {
  setTimeout(checkAutoBackup, 4000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkAutoBackup(); });
  setInterval(checkAutoBackup, 30 * 60 * 1000);
}
