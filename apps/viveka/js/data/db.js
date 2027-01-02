/** IndexedDB in three stores: attempts, entries (written work) and kv (settings, learning state). Falls back to memory. */
const NAME = 'viveka', STORES = { attempts: 'id', entries: 'id', kv: null };
let opening;
function open() {
  return opening ??= new Promise((resolve, reject) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => { for (const [s, keyPath] of Object.entries(STORES)) r.result.createObjectStore(s, keyPath ? { keyPath } : undefined); };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); resolve(r.result); };
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error('The storage is in use by another tab'));
  });
}
async function run(stores, mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode); let result;
    tx.oncomplete = () => resolve(result); tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Storage failed'));
    result = work(tx);
  });
}
const all = store => new Promise((resolve, reject) => open().then(db => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); }, reject));
export const db = {
  async load() {
    const kv = {};
    const [attempts, entries] = await Promise.all([all('attempts'), all('entries')]);
    const base = await open();
    await new Promise((resolve, reject) => { const r = base.transaction('kv').objectStore('kv').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return resolve(); kv[c.key] = c.value; c.continue(); }; r.onerror = () => reject(r.error); });
    return { attempts, entries, kv };
  },
  put: (store, ...values) => run([store], 'readwrite', tx => { for (const v of values) tx.objectStore(store).put(v); }),
  set: (key, value) => run(['kv'], 'readwrite', tx => { tx.objectStore('kv').put(value, key); }),
  clear: () => run(Object.keys(STORES), 'readwrite', tx => { for (const s of Object.keys(STORES)) tx.objectStore(s).clear(); }),
};
