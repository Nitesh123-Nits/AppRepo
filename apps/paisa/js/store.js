// Paisa storage. Transactions live in IndexedDB (one record each, so years of data never hit the localStorage cap);
// settings, categories, budgets and recurring rules live in a single "meta" record. Everything stays on the device.
const Store = (() => {
  const DB = "paisa", VER = 1;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const EXPENSE = [
    ["food", "Food & dining", "🍽️", "#f97362"], ["groceries", "Groceries", "🛒", "#f5a524"], ["transport", "Transport", "🚕", "#38bdf8"],
    ["fuel", "Fuel", "⛽", "#fb923c"], ["rent", "Rent & housing", "🏠", "#a78bfa"], ["bills", "Bills & utilities", "💡", "#facc15"],
    ["mobile", "Mobile & internet", "📱", "#22d3ee"], ["shopping", "Shopping", "🛍️", "#f472b6"], ["health", "Health", "💊", "#34d399"],
    ["education", "Education", "📚", "#60a5fa"], ["fun", "Entertainment", "🎬", "#e879f9"], ["travel", "Travel", "✈️", "#2dd4bf"],
    ["care", "Personal care", "💈", "#fda4af"], ["family", "Family & gifts", "🎁", "#fb7185"], ["emi", "EMI & loans", "🏦", "#94a3b8"],
    ["sip", "Savings & SIP", "📈", "#4ade80"], ["insurance", "Insurance", "🛡️", "#818cf8"], ["subs", "Subscriptions", "🔁", "#c084fc"],
    ["other", "Other", "📦", "#9ca3af"],
  ];
  const INCOME = [
    ["salary", "Salary", "💼", "#34d399"], ["freelance", "Freelance", "💻", "#22d3ee"], ["business", "Business", "🏪", "#f5a524"],
    ["interest", "Interest", "🏦", "#60a5fa"], ["dividend", "Dividends", "📊", "#a78bfa"], ["rental", "Rental income", "🏘️", "#fb923c"],
    ["bonus", "Bonus", "🎉", "#facc15"], ["refund", "Refund", "↩️", "#94a3b8"], ["gift-in", "Gift", "🎁", "#f472b6"],
    ["other-in", "Other income", "💰", "#4ade80"],
  ];
  const METHODS = [["upi", "UPI", "⚡"], ["cash", "Cash", "💵"], ["debit", "Debit card", "💳"], ["credit", "Credit card", "💳"], ["netbank", "Net banking", "🏛️"], ["wallet", "Wallet", "👛"]];

  const blankMeta = () => ({
    v: 1,
    settings: { theme: "dark", currency: "INR", weekStart: 1, name: "", pin: null, lastMethod: "upi" },
    categories: [...EXPENSE.map(([id, name, emoji, color]) => ({ id, type: "expense", name, emoji, color })),
                 ...INCOME.map(([id, name, emoji, color]) => ({ id, type: "income", name, emoji, color }))],
    methods: METHODS.map(([id, name, emoji]) => ({ id, name, emoji })),
    budgets: { total: 0, cats: {} },
    rules: [],
  });

  let db = null, meta = blankMeta(), txns = [], fallback = false;
  const LS_META = "paisa.meta", LS_TX = "paisa.tx";

  function open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("tx", { keyPath: "id" }); d.createObjectStore("kv"); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = (stores, mode = "readonly") => db.transaction(stores, mode);
  const done = t => new Promise((res, rej) => { t.oncomplete = res; t.onerror = t.onabort = () => rej(t.error); });

  async function init() {
    try {
      db = await open();
      const t = tx(["tx", "kv"]);
      const [list, m] = await Promise.all([req(t.objectStore("tx").getAll()), req(t.objectStore("kv").get("meta"))]);
      txns = list || []; if (m) meta = merge(m);
    } catch (e) {
      console.warn("IndexedDB unavailable, using localStorage", e); fallback = true;
      try { txns = JSON.parse(localStorage.getItem(LS_TX)) || []; const m = JSON.parse(localStorage.getItem(LS_META)); if (m) meta = merge(m); } catch {}
    }
    navigator.storage?.persist?.().catch(() => {});
    return runRecurring();
  }
  // Forward-compatible merge: new default settings/categories appear without touching the user's own.
  function merge(m) {
    const b = blankMeta();
    return { ...b, ...m, settings: { ...b.settings, ...(m.settings || {}) }, budgets: { ...b.budgets, ...(m.budgets || {}) },
      categories: m.categories?.length ? m.categories : b.categories, methods: m.methods?.length ? m.methods : b.methods, rules: m.rules || [] };
  }

  async function saveMeta() {
    if (fallback) return void localStorage.setItem(LS_META, JSON.stringify(meta));
    const t = tx(["kv"], "readwrite"); t.objectStore("kv").put(meta, "meta"); await done(t);
  }
  async function putTx(list) {
    if (fallback) return void localStorage.setItem(LS_TX, JSON.stringify(txns));
    const t = tx(["tx"], "readwrite"); const s = t.objectStore("tx"); list.forEach(x => s.put(x)); await done(t);
  }
  async function delTx(ids) {
    if (fallback) return void localStorage.setItem(LS_TX, JSON.stringify(txns));
    const t = tx(["tx"], "readwrite"); const s = t.objectStore("tx"); ids.forEach(id => s.delete(id)); await done(t);
  }

  // ---------- Transactions ----------
  function clean(d) {
    const amount = Math.round(Number(d.amount));
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount above zero");
    if (amount > 1e13) throw new Error("That amount is too large");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date || "")) throw new Error("Pick a valid date");
    if (!["income", "expense"].includes(d.type)) throw new Error("Choose income or expense");
    return { type: d.type, amount, category: d.category || (d.type === "income" ? "other-in" : "other"), method: d.method || "upi",
      date: d.date, note: String(d.note || "").trim().slice(0, 200) };
  }
  async function add(d) {
    const t = { id: uid(), ...clean(d), created: Date.now(), updated: Date.now(), ...(d.rule ? { rule: d.rule } : {}) };
    txns.push(t); meta.settings.lastMethod = t.method;
    await putTx([t]); await saveMeta(); return t;
  }
  async function update(id, d) {
    const i = txns.findIndex(t => t.id === id); if (i < 0) throw new Error("Entry not found");
    txns[i] = { ...txns[i], ...clean(d), updated: Date.now() }; await putTx([txns[i]]); return txns[i];
  }
  async function remove(id) { const t = txns.find(x => x.id === id); txns = txns.filter(x => x.id !== id); await delTx([id]); return t; }
  async function restore(t) { txns.push(t); await putTx([t]); }

  // ---------- Recurring rules ----------
  async function addRule(template, every, from) {
    const r = { id: uid(), every, next: from, day: Number(from.slice(8)), template: clean({ ...template, date: from }), created: Date.now() };
    meta.rules.push(r); await saveMeta(); return runRecurring();
  }
  async function removeRule(id) { meta.rules = meta.rules.filter(r => r.id !== id); await saveMeta(); }
  // Materialise every occurrence due up to today (catches up after days without opening the app).
  async function runRecurring() {
    const today = Core.dkey(); const made = [];
    for (const r of meta.rules) {
      const { dates, next } = Core.dueOccurrences(r, today);
      for (const date of dates) made.push({ id: uid(), ...r.template, date, rule: r.id, created: Date.now(), updated: Date.now() });
      r.next = next;
    }
    if (made.length) { txns.push(...made); await putTx(made); }
    if (meta.rules.length) await saveMeta();
    return made.length;
  }

  // ---------- Categories / methods / budgets / settings ----------
  const cat = id => meta.categories.find(c => c.id === id) || { id, name: "Unknown", emoji: "❔", color: "#9ca3af", type: "expense" };
  const method = id => meta.methods.find(m => m.id === id) || { id, name: id || "—", emoji: "•" };
  const cats = type => meta.categories.filter(c => c.type === type && !c.hidden);
  async function saveCategory(c) {
    const name = String(c.name || "").trim().slice(0, 30); if (!name) throw new Error("Give the category a name");
    if (c.id) Object.assign(cat(c.id), { name, emoji: c.emoji || "📦", color: c.color });
    else meta.categories.push({ id: "c-" + uid(), type: c.type, name, emoji: c.emoji || "📦", color: c.color || "#9ca3af" });
    await saveMeta();
  }
  async function hideCategory(id, hidden = true) { const c = meta.categories.find(x => x.id === id); if (c) { c.hidden = hidden; await saveMeta(); } }
  async function setBudget(key, paise) {
    if (key === "total") meta.budgets.total = paise || 0;
    else if (paise) meta.budgets.cats[key] = paise; else delete meta.budgets.cats[key];
    await saveMeta();
  }
  async function setSetting(k, v) { meta.settings[k] = v; await saveMeta(); }

  // ---------- Backup ----------
  const exportAll = () => JSON.stringify({ app: "paisa", exported: new Date().toISOString(), meta, txns });
  async function importAll(text) {
    let data; try { data = JSON.parse(text); } catch { throw new Error("That file isn't a Paisa backup"); }
    if (data?.app !== "paisa" || !Array.isArray(data.txns)) throw new Error("That file isn't a Paisa backup");
    const list = data.txns.filter(t => t && t.id && t.date && t.amount > 0 && (t.type === "income" || t.type === "expense"));
    await wipe(); meta = merge(data.meta || {}); txns = list;
    await putTx(list); await saveMeta(); return list.length;
  }
  async function wipe() {
    txns = []; meta = blankMeta();
    if (fallback) { localStorage.removeItem(LS_TX); localStorage.removeItem(LS_META); return; }
    const t = tx(["tx", "kv"], "readwrite"); t.objectStore("tx").clear(); t.objectStore("kv").clear(); await done(t);
  }

  return {
    init, add, update, remove, restore, addRule, removeRule, runRecurring,
    cat, cats, method, saveCategory, hideCategory, setBudget, setSetting, exportAll, importAll, wipe,
    get txns() { return txns; }, get meta() { return meta; }, get settings() { return meta.settings; },
    get methods() { return meta.methods; }, get budgets() { return meta.budgets; }, get rules() { return meta.rules; },
  };
})();
