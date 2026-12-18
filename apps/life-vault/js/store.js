// Life Vault storage. Items and document photos live in IndexedDB; settings in one "kv" record. Everything stays on the device.
const Store = (() => {
  const DB = "life-vault", VER = 1;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const blank = () => ({ v: 1, settings: { theme: "dark", name: "", pin: null, salt: "" } });
  let db = null, meta = blank(), list = [], fallback = false;
  const LS_META = "life-vault.meta", LS_ITEMS = "life-vault.items";

  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("items", { keyPath: "id" }); d.createObjectStore("pics", { keyPath: "id" }).createIndex("item", "item"); d.createObjectStore("kv"); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const done = t => new Promise((res, rej) => { t.oncomplete = res; t.onerror = t.onabort = () => rej(t.error); });
  const merge = m => ({ ...blank(), ...m, settings: { ...blank().settings, ...(m && m.settings) } });
  const mirrorTheme = () => { try { localStorage.setItem("life-vault.theme", meta.settings.theme); } catch {} };

  async function init() {
    try {
      db = await open();
      const t = db.transaction(["items", "kv"]);
      const [its, m] = await Promise.all([req(t.objectStore("items").getAll()), req(t.objectStore("kv").get("meta"))]);
      list = its || []; if (m) meta = merge(m);
    } catch (e) {
      console.warn("IndexedDB unavailable, using localStorage", e); fallback = true;
      try { list = JSON.parse(localStorage.getItem(LS_ITEMS)) || []; const m = JSON.parse(localStorage.getItem(LS_META)); if (m) meta = merge(m); } catch {}
    }
    navigator.storage?.persist?.().catch(() => {});
    mirrorTheme();
  }

  const saveMeta = async () => {
    mirrorTheme();
    if (fallback) { try { localStorage.setItem(LS_META, JSON.stringify(meta)); } catch {} return; }
    const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(meta, "meta"); await done(t);
  };
  const flushList = () => { try { localStorage.setItem(LS_ITEMS, JSON.stringify(list)); } catch { throw new Error("Storage is full"); } };

  async function save(item) {
    item = { ...item, id: item.id || uid(), updated: Date.now() };
    item.created = item.created || item.updated;
    const i = list.findIndex(x => x.id === item.id);
    if (fallback) { const prev = list.slice(); i < 0 ? list.push(item) : (list[i] = item); try { flushList(); } catch (e) { list = prev; throw e; } return item; }
    const t = db.transaction("items", "readwrite"); t.objectStore("items").put(item); await done(t);
    i < 0 ? list.push(item) : (list[i] = item);
    return item;
  }
  async function saveMany(items) {
    const out = items.map(x => ({ ...x, id: x.id || uid(), updated: Date.now(), created: x.created || Date.now() }));
    if (fallback) { const prev = list.slice(); out.forEach(o => { const i = list.findIndex(x => x.id === o.id); i < 0 ? list.push(o) : (list[i] = o); }); try { flushList(); } catch (e) { list = prev; throw e; } return out; }
    const t = db.transaction("items", "readwrite"); out.forEach(o => t.objectStore("items").put(o)); await done(t);
    out.forEach(o => { const i = list.findIndex(x => x.id === o.id); i < 0 ? list.push(o) : (list[i] = o); });
    return out;
  }
  async function remove(id) {
    if (fallback) { list = list.filter(x => x.id !== id); flushList(); return; }
    const t = db.transaction(["items", "pics"], "readwrite");
    t.objectStore("items").delete(id);
    const idx = t.objectStore("pics").index("item"), c = idx.openKeyCursor(IDBKeyRange.only(id));
    c.onsuccess = () => { const cur = c.result; if (cur) { t.objectStore("pics").delete(cur.primaryKey); cur.continue(); } };
    await done(t); list = list.filter(x => x.id !== id);
  }

  // ---- Photos (blobs). Not available when IndexedDB is missing. ----
  const canPics = () => !fallback;
  async function pics(itemId) {
    if (fallback) return [];
    const r = await req(db.transaction("pics").objectStore("pics").index("item").getAll(IDBKeyRange.only(itemId)));
    return r.sort((a, b) => a.created - b.created);
  }
  async function picCounts() {
    if (fallback) return {};
    const all = await req(db.transaction("pics").objectStore("pics").getAll()), m = {};
    all.forEach(p => { m[p.item] = (m[p.item] || 0) + 1; }); return m;
  }
  async function addPic(item, blob) {
    const p = { id: uid(), item, blob, created: Date.now() };
    const t = db.transaction("pics", "readwrite"); t.objectStore("pics").put(p); await done(t); return p;
  }
  async function removePic(id) { const t = db.transaction("pics", "readwrite"); t.objectStore("pics").delete(id); await done(t); }

  // ---- Settings & PIN ----
  const hash = async (pin, salt) => {
    const data = new TextEncoder().encode(salt + ":" + pin);
    if (crypto?.subtle) return [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].map(b => b.toString(16).padStart(2, "0")).join("");
    let h = 5381; for (const b of data) h = ((h << 5) + h + b) >>> 0; return "x" + h.toString(16);
  };
  const setSettings = async patch => { Object.assign(meta.settings, patch); await saveMeta(); };
  async function setPin(pin) {
    if (!pin) return setSettings({ pin: null, salt: "" });
    const salt = uid() + uid(); return setSettings({ pin: await hash(pin, salt), salt });
  }
  const checkPin = async pin => !!meta.settings.pin && (await hash(pin, meta.settings.salt)) === meta.settings.pin;

  // ---- Backup ----
  const blobToData = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
  const dataToBlob = async d => (await fetch(d)).blob();
  async function exportAll() {
    const photos = [];
    if (!fallback) for (const p of await req(db.transaction("pics").objectStore("pics").getAll())) photos.push({ id: p.id, item: p.item, created: p.created, data: await blobToData(p.blob) });
    const { pin, salt, ...settings } = meta.settings; // the PIN never leaves the device
    return JSON.stringify({ app: "life-vault", v: 1, exported: new Date().toISOString(), settings, items: list, photos });
  }
  // Returns {items, photos}. Existing items with the same id are replaced; everything else is kept.
  async function importAll(text) {
    let j; try { j = JSON.parse(text); } catch { throw new Error("That file isn't a valid backup"); }
    if (!j || j.app !== "life-vault" || !Array.isArray(j.items)) throw new Error("That isn't a Life Vault backup");
    const items = j.items.map(Core.sanitize).filter(Boolean);
    await saveMany(items);
    let photos = 0;
    if (!fallback && Array.isArray(j.photos)) {
      const ids = new Set(items.map(i => i.id));
      for (const p of j.photos) {
        if (!p || typeof p.data !== "string" || !p.data.startsWith("data:image/") || !ids.has(p.item)) continue;
        const blob = await dataToBlob(p.data); // decode first: awaiting inside an open transaction would let it auto-commit
        const t = db.transaction("pics", "readwrite"); t.objectStore("pics").put({ id: String(p.id || uid()), item: p.item, created: +p.created || Date.now(), blob }); await done(t); photos++;
      }
    }
    if (j.settings && typeof j.settings.name === "string" && !meta.settings.name) await setSettings({ name: j.settings.name.slice(0, 40) });
    return { items: items.length, photos };
  }
  async function wipe() {
    list = []; meta = blank();
    if (fallback) { try { localStorage.removeItem(LS_ITEMS); localStorage.removeItem(LS_META); } catch {} return; }
    const t = db.transaction(["items", "pics", "kv"], "readwrite"); ["items", "pics", "kv"].forEach(s => t.objectStore(s).clear()); await done(t); mirrorTheme();
  }

  return { init, uid, canPics, get items() { return list; }, get settings() { return meta.settings; }, get(id) { return list.find(x => x.id === id); },
    save, saveMany, remove, pics, picCounts, addPic, removePic, setSettings, setPin, checkPin, exportAll, importAll, wipe };
})();
