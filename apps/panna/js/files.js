// Getting files in and out: browser downloads, Android Downloads and share sheet, files opened from other apps, recent files.
import { MIME, extOf } from './core.js';
const cap = () => globalThis.Capacitor, native = () => cap()?.isNativePlatform?.() ? cap().Plugins.Panna : null;
export const isApp = () => !!native();

const base64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(new Blob([b])); });
async function toCache(P, name, bytes) { const { id } = await P.begin({ name }); for (let i = 0; i < bytes.length; i += 3 << 19) await P.append({ id, data: await base64(bytes.subarray(i, i + (3 << 19))) }); return id; }

/** Returns the message to show once the file is safe. */
export async function save(name, bytes) {
  const P = native();
  if (P) { const id = await toCache(P, name, bytes), r = await P.save({ id, name, mime: MIME[extOf(name)] || 'application/octet-stream' }); if (r.saved) return `Saved to Downloads/Panna as ${r.name || name}`; await P.share({ id, name, mime: MIME[extOf(name)] || '*/*' }); return null; }
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([bytes], { type: MIME[extOf(name)] || 'application/octet-stream' })); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return `Saved ${name}`;
}
export const canShare = () => isApp() || !!navigator.canShare?.({ files: [new File([new Uint8Array(1)], 'a.pdf', { type: MIME.pdf })] });
export async function share(name, bytes) {
  const P = native(), mime = MIME[extOf(name)] || 'application/octet-stream'; if (P) { const id = await toCache(P, name, bytes); await P.share({ id, name, mime }); return; }
  try { await navigator.share({ files: [new File([bytes], name, { type: mime })] }); } catch (e) { if (e.name !== 'AbortError') throw new Error('This browser can\'t share that kind of file. Save it instead'); }
}
/** Files handed over by other Android apps ("Open with" and "Share"). */
export function onOpened(cb) {
  const P = native(); if (!P) return; const take = async () => { const { files = [] } = await P.opened(); if (files.length) cb(await Promise.all(files.map(async f => new File([await (await fetch(cap().convertFileSrc(f.path))).blob()], f.name)))); }; P.addListener('opened', take); take().catch(() => {});
}

// ---------- recent files, on this device only ----------
let dbp; const db = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open('panna', 1); r.onupgradeneeded = () => { r.result.createObjectStore('files', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('files', mode), q = f(t.objectStore('files')); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); }); };
const LIMIT = 12, MAX = 25 << 20;
export async function remember(name, kind, bytes, id = crypto.randomUUID?.() || String(Math.random())) { if (bytes.length > MAX) return null; try { const old = await recents(), twin = old.find(o => o.name === name && o.kind === kind); if (twin) id = twin.id; await run('readwrite', s => s.put({ id, name, kind, bytes, size: bytes.length, at: Date.now() })); for (const o of old.filter(o => o.id !== id).slice(LIMIT - 1)) await forget(o.id); return id; } catch { return null; } }
export const recents = async () => { try { return (await run('readonly', s => s.getAll())).sort((a, b) => b.at - a.at); } catch { return []; } };
export const forget = id => run('readwrite', s => id ? s.delete(id) : s.clear());
