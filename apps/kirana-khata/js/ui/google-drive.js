// Google Drive sign-in for the web version (Google Identity Services token flow).
// Scope drive.file: the app sees only the "Kirana Khata Backups" folder and files it created.
// The access token is kept in memory only (about 1 hour); automatic backups use it while valid.
import { IS_NATIVE } from './dom.js';
import { store, setSetting } from './store.js';
import { GOOGLE_CLIENT_ID } from '../config.js';
import { createDriveClient, DriveError, DRIVE_SCOPE } from '../app/drive.js';

let token = null;
let expiresAt = 0;

export const driveConfigured = () => !!GOOGLE_CLIENT_ID && !IS_NATIVE;
export const driveConnected = () => driveConfigured() && !!store.settings.driveConnected;
const tokenValid = () => !!token && Date.now() < expiresAt;

function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = resolve;
    s.onerror = () => reject(new DriveError('Could not reach Google. Check the internet connection.', 0));
    document.head.append(s);
  });
}

async function requestToken(prompt) {
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: DRIVE_SCOPE,
      prompt,
      callback: (r) => {
        if (r.error) { reject(new DriveError(r.error_description || r.error, 401)); return; }
        token = r.access_token;
        expiresAt = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000;
        resolve(token);
      },
      error_callback: (e) => reject(new DriveError(e?.message || 'Google sign-in was closed', 401)),
    });
    client.requestAccessToken({ prompt });
  });
}

/** Token for a request. Non-interactive calls (automatic backups) never open a sign-in popup. */
async function getToken(interactive) {
  if (tokenValid()) return token;
  if (!interactive) throw new DriveError('Google Drive sign-in needed', 401);
  return requestToken('');
}

/** Must be called from a button tap (popup). */
export async function connectDrive() {
  await requestToken('consent');
  const client = createDriveClient({ getToken: () => getToken(true) });
  let email = '';
  try { email = (await client.whoAmI()).emailAddress ?? ''; } catch { /* name is optional */ }
  await setSetting('driveConnected', true);
  await setSetting('driveEmail', email);
  return email;
}

/** Sign in again ahead of a manual backup, while the button tap still allows a popup. */
export async function ensureDriveToken() {
  if (!driveConnected() || tokenValid()) return;
  await requestToken('');
}

export async function disconnectDrive() {
  try { if (token) window.google?.accounts?.oauth2?.revoke(token, () => {}); } catch { /* ignore */ }
  token = null;
  expiresAt = 0;
  await setSetting('driveConnected', false);
  await setSetting('driveEmail', '');
  await setSetting('driveFolderId', null);
}

/** Adapter for app/backups.js. interactive = a person is pressing a button right now. */
export function driveAdapter({ interactive = false } = {}) {
  const c = createDriveClient({ getToken: () => getToken(interactive) });
  return {
    ready: () => driveConnected() && (interactive || tokenValid()),
    ensureFolder: c.ensureFolder, upload: c.upload, download: c.download, remove: c.remove, list: c.list,
  };
}
