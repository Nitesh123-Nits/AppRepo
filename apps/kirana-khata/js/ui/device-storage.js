// Phone folder for backups: Documents/KiranaKhata/Backups (Android app only).
// Files in public Documents survive uninstalling the app. After a reinstall Android only lets the
// new install open them through the file picker ("Restore from file").
import { IS_NATIVE } from './dom.js';
import { BACKUP_FOLDER } from '../core/backup-plan.js';

const fs = () => window.Capacitor?.Plugins?.Filesystem;
const DIR = 'DOCUMENTS';

let permissionChecked = false;
async function ensurePermission() {
  if (permissionChecked) return;
  try {
    const p = await fs().checkPermissions();
    if (p.publicStorage !== 'granted') await fs().requestPermissions();
  } catch { /* Android 11+ needs no permission for files the app creates */ }
  permissionChecked = true;
}

export const deviceStorage = {
  available: () => IS_NATIVE && !!fs(),
  folderLabel: `Documents/${BACKUP_FOLDER}`,
  async save(name, text) {
    await ensurePermission();
    await fs().writeFile({ path: `${BACKUP_FOLDER}/${name}`, data: text, directory: DIR, encoding: 'utf8', recursive: true });
    return `Documents/${BACKUP_FOLDER}/${name}`;
  },
  async read(name) {
    const r = await fs().readFile({ path: `${BACKUP_FOLDER}/${name}`, directory: DIR, encoding: 'utf8' });
    return typeof r.data === 'string' ? r.data : await r.data.text();
  },
  async remove(name) {
    await fs().deleteFile({ path: `${BACKUP_FOLDER}/${name}`, directory: DIR });
  },
  /** Open the Android share sheet with a saved backup (e.g. "Save to Drive", WhatsApp to self). */
  async share(name) {
    const { uri } = await fs().getUri({ path: `${BACKUP_FOLDER}/${name}`, directory: DIR });
    await window.Capacitor.Plugins.Share.share({ title: name, url: uri, dialogTitle: name });
  },
};
