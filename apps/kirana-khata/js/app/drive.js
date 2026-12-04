// Google Drive backups through the Drive REST API (v3), using only the "drive.file" scope:
// the app can see and change only the folder and files it creates, never the rest of the Drive.
// Sign-in is pluggable: the web version uses Google Identity Services; the token never leaves memory.

import { DRIVE_FOLDER_NAME } from '../core/backup-plan.js';

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

export class DriveError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
    this.needsSignIn = status === 401 || status === 403;
  }
}

/**
 * @param {{getToken: () => Promise<string>, fetch?: typeof fetch}} opts
 *   getToken returns a valid OAuth access token (or throws DriveError with needsSignIn).
 */
export function createDriveClient({ getToken, fetch: f = (...a) => fetch(...a) }) {
  async function call(url, init = {}) {
    const token = await getToken();
    const res = await f(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      let msg = `Google Drive error ${res.status}`;
      try { msg = (await res.json()).error?.message ?? msg; } catch { /* not json */ }
      throw new DriveError(msg, res.status);
    }
    return res;
  }

  /** Returns the backup folder id, creating the folder when it doesn't exist (or was deleted). */
  async function ensureFolder(knownId) {
    if (knownId) {
      try {
        const r = await (await call(`${API}/files/${encodeURIComponent(knownId)}?fields=id,trashed`)).json();
        if (!r.trashed) return r.id;
      } catch (e) { if (e.needsSignIn) throw e; }
    }
    const q = `name='${DRIVE_FOLDER_NAME.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const found = await (await call(`${API}/files?q=${encodeURIComponent(q)}&fields=files(id)&spaces=drive`)).json();
    if (found.files?.length) return found.files[0].id;
    const created = await (await call(`${API}/files?fields=id`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: DRIVE_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }),
    })).json();
    return created.id;
  }

  /** Upload one backup file into the folder. */
  async function upload(folderId, fileName, text, appProperties = {}) {
    const boundary = `kk${Date.now().toString(36)}`;
    const meta = { name: fileName, parents: [folderId], mimeType: 'application/json', appProperties: { app: 'kirana-khata', ...appProperties } };
    const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`
      + `--${boundary}\r\nContent-Type: application/json\r\n\r\n${text}\r\n--${boundary}--`;
    const r = await call(`${UPLOAD}?uploadType=multipart&fields=id,name,size,createdTime`, {
      method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body,
    });
    return r.json();
  }

  async function list(folderId) {
    const q = `'${folderId}' in parents and trashed=false`;
    const r = await call(`${API}/files?q=${encodeURIComponent(q)}&orderBy=createdTime desc&pageSize=200&fields=files(id,name,size,createdTime)`);
    return (await r.json()).files ?? [];
  }

  async function download(fileId) {
    return (await call(`${API}/files/${encodeURIComponent(fileId)}?alt=media`)).text();
  }

  async function remove(fileId) {
    await call(`${API}/files/${encodeURIComponent(fileId)}`, { method: 'DELETE' });
  }

  async function whoAmI() {
    const r = await (await call(`${API}/about?fields=user(emailAddress,displayName)`)).json();
    return r.user ?? {};
  }

  return { ensureFolder, upload, list, download, remove, whoAmI };
}
