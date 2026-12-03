/* Storefront Admin — sales, subscribers, catalog editor (local only) */
const store = makeStore('storefront.admin.v1', { sales: [], subs: [], catalog: null });
let S = store.load(), tab = 'dash';
const save = () => { store.save(S); render(); };
const CHANNELS = ['Razorpay', 'Gumroad', 'Topmate', 'UPI direct', 'Instamojo', 'Leanpub', 'Other'];

async function loadCatalog(force) {
  if (S.catalog && !force) return;
  try { S.catalog = await (await fetch('books.json', { cache: 'no-cache' })).json(); store.save(S); if (force) toast('Catalog reloaded from live file'); }
  catch (e) { if (!S.catalog) S.catalog = { store: {}, books: [], bundles: [], faq: [] }; toast('Could not read books.json'); }
}
const products = () => [...(S.catalog?.books || []).map(b => [b.id, b.title]), ...(S.catalog?.bundles || []).map(b => [b.id, '📦 ' + b.title])];
const pname = id => products().find(p => p[0] === id)?.[1] || id;

/* ---------- sales ---------- */
function saleForm(s = {}) {
  const sh = sheet(s.id ? 'Edit sale' : 'Log a sale', `
    <label class="f"><span>Product</span><select name="product" id="pSel">${opts(products(), s.product)}</select></label>
    <div class="frow">
      <label class="f"><span>Amount received (₹) *</span><input type="number" min="0" name="amount" required value="${s.amount ?? ''}"></label>
      <label class="f"><span>Date</span><input type="date" name="date" value="${s.date || today()}"></label>
    </div>
    <div class="frow">
      <label class="f"><span>Channel</span><select name="channel">${opts(CHANNELS, s.channel || 'Razorpay')}</select></label>
      <label class="f"><span>Buyer email</span><input type="email" name="email" value="${esc(s.email)}"></label>
    </div>
    <label class="f"><span>Note</span><input name="note" value="${esc(s.note)}" placeholder="coupon, referral…"></label>`, {
    onSubmit: d => {
      const o = { id: s.id || uid(), product: d.product, amount: +d.amount || 0, date: d.date || today(), channel: d.channel, email: d.email.trim(), note: d.note.trim() };
      if (s.id) S.sales = S.sales.map(x => x.id === s.id ? o : x); else S.sales.push(o);
      if (o.email && !S.subs.some(x => x.email === o.email)) S.subs.push({ email: o.email, date: o.date, source: 'buyer' });
      save(); toast('Sale logged 💰');
    },
    onDelete: s.id ? () => { S.sales = S.sales.filter(x => x.id !== s.id); save(); } : null,
  });
  if (!s.product) { const b = $('#pSel', sh); const p = S.catalog?.books?.find(x => x.id === b.value); if (p?.price) $('[name=amount]', sh).value = p.price; b.onchange = () => { const q = S.catalog.books.find(x => x.id === b.value) || S.catalog.bundles.find(x => x.id === b.value); if (q?.price) $('[name=amount]', sh).value = q.price; }; }
}
function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
function importSalesCsv(text) {
  const rows = parseCSV(text); if (rows.length < 2) return toast('CSV looks empty');
  const h = rows[0].map(x => x.trim().toLowerCase()), ix = k => h.findIndex(x => x.includes(k));
  const iD = ix('date'), iP = ix('product') >= 0 ? ix('product') : ix('item'), iA = ix('amount'), iC = ix('channel'), iE = ix('email');
  if (iA < 0) return toast('Need at least an "amount" column');
  let n = 0;
  rows.slice(1).forEach(r => {
    const amt = parseFloat(String(r[iA]).replace(/[^\d.]/g, '')); if (!(amt > 0)) return;
    const raw = iP >= 0 ? r[iP].trim() : '', match = products().find(p => p[0] === raw || p[1].toLowerCase() === raw.toLowerCase());
    const dt = iD >= 0 && !isNaN(new Date(r[iD])) ? isoDate(new Date(r[iD])) : today();
    S.sales.push({ id: uid(), product: match ? match[0] : raw || 'unknown', amount: amt, date: dt, channel: iC >= 0 ? r[iC].trim() : 'Other', email: iE >= 0 ? r[iE].trim() : '', note: 'csv import' });
    n++;
  });
  save(); toast(`Imported ${n} sales`);
}

/* ---------- catalog ---------- */
function bookForm(b = {}) {
  sheet(b.id ? 'Edit book' : 'Add book', `
    <label class="f"><span>Title *</span><input name="title" required value="${esc(b.title)}"></label>
    <label class="f"><span>Subtitle</span><input name="subtitle" value="${esc(b.subtitle)}"></label>
    <div class="frow"><label class="f"><span>Category</span><input name="category" value="${esc(b.category || 'System Design')}"></label><label class="f"><span>Badge</span><input name="badge" value="${esc(b.badge)}" placeholder="New, Early access…"></label></div>
    <div class="frow"><label class="f"><span>Price (₹)</span><input type="number" min="0" name="price" value="${b.price ?? ''}"></label><label class="f"><span>MRP (₹, strike-through)</span><input type="number" min="0" name="mrp" value="${b.mrp ?? ''}"></label></div>
    <div class="frow"><label class="f"><span>Pages</span><input type="number" min="0" name="pages" value="${b.pages ?? ''}"></label><label class="f"><span>Cover colour</span><input type="color" name="color" value="${b.color || '#1e3a8a'}" style="height:46px;padding:4px"></label></div>
    <label class="f"><span>Format</span><input name="format" value="${esc(b.format || 'PDF')}"></label>
    <label class="f"><span>Payment link (Razorpay / Gumroad / Topmate)</span><input name="buyUrl" value="${esc(b.buyUrl)}" placeholder="https://rzp.io/l/…  (empty = Coming soon)"></label>
    <label class="f"><span>Free sample link (PDF on Drive etc.)</span><input name="sampleUrl" value="${esc(b.sampleUrl)}"></label>
    <label class="f"><span>Description</span><textarea name="blurb">${esc(b.blurb)}</textarea></label>
    <label class="f"><span>What's inside (one point per line)</span><textarea name="inside">${esc((b.inside || []).join('\n'))}</textarea></label>
    <label class="f"><span>Who it's for</span><input name="forWho" value="${esc(b.forWho)}"></label>`, {
    onSubmit: d => {
      const o = { ...b, ...d, id: b.id || d.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), price: d.price === '' ? null : +d.price, mrp: d.mrp === '' ? null : +d.mrp, pages: d.pages === '' ? null : +d.pages, inside: d.inside.split('\n').map(x => x.trim()).filter(Boolean) };
      const bs = S.catalog.books; const i = bs.findIndex(x => x.id === b.id);
      if (i >= 0) bs[i] = o; else bs.push(o);
      save(); toast('Saved — export books.json to publish');
    },
    onDelete: b.id ? () => { S.catalog.books = S.catalog.books.filter(x => x.id !== b.id); save(); } : null,
  });
}
function storeSettings() {
  const s = S.catalog.store || {};
  sheet('Store settings', ['brand', 'name', 'tagline', 'author', 'authorBio', 'email', 'formEndpoint', 'portfolio', 'github'].map(k => `<label class="f"><span>${k}${k === 'formEndpoint' ? ' (Formspree / Getform URL — empty = mailto)' : ''}</span>${k === 'tagline' || k === 'authorBio' ? `<textarea name="${k}">${esc(s[k])}</textarea>` : `<input name="${k}" value="${esc(s[k])}">`}</label>`).join('') +
    `<h4 class="muted small bold" style="margin:14px 0 8px">BUNDLES</h4>` + (S.catalog.bundles || []).map((b, i) => `<div class="frow" style="grid-template-columns:1.2fr .6fr"><label class="f"><span>${esc(b.title)} — payment link</span><input name="bu${i}" value="${esc(b.buyUrl)}"></label><label class="f"><span>Price ₹</span><input type="number" name="bp${i}" value="${b.price}"></label></div>`).join(''), {
    onSubmit: d => {
      Object.keys(s).concat(['brand', 'name', 'tagline', 'author', 'authorBio', 'email', 'formEndpoint', 'portfolio', 'github']).forEach(k => { if (k in d) s[k] = d[k].trim(); });
      S.catalog.store = s;
      (S.catalog.bundles || []).forEach((b, i) => { b.buyUrl = (d['bu' + i] || '').trim(); b.price = +d['bp' + i] || b.price; });
      save(); toast('Saved — export books.json to publish');
    },
  });
}

/* ---------- render ---------- */
function render() {
  const sales = [...S.sales].sort((a, b) => b.date.localeCompare(a.date));
  const tot = sales.reduce((s, x) => s + x.amount, 0), m = monthKey(), mt = sales.filter(x => monthKey(x.date) === m).reduce((s, x) => s + x.amount, 0);
  const pd = new Date(); pd.setDate(1); pd.setMonth(pd.getMonth() - 1); const pm = isoDate(pd).slice(0, 7), pt = sales.filter(x => monthKey(x.date) === pm).reduce((s, x) => s + x.amount, 0);
  $('#rTotal').textContent = inr(tot); $('#rMonth').textContent = inr(mt);
  $('#rDelta').innerHTML = pt ? `<span class="${mt >= pt ? 'ok-t' : 'bad-t'}">${mt >= pt ? '▲' : '▼'} ${Math.abs(Math.round((mt - pt) / pt * 100))}% vs last month</span>` : '';
  $('#rOrders').textContent = sales.length; $('#rAov').textContent = sales.length ? inr(tot / sales.length) : '—'; $('#rSubs').textContent = S.subs.length;
  const months = []; for (let k = 11; k >= 0; k--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); months.push(isoDate(d).slice(0, 7)); }
  const firstIdx = months.findIndex(mm => sales.some(x => monthKey(x.date) <= mm));
  $('#rChart').innerHTML = lineChart(months.slice(Math.max(0, Math.min(firstIdx, 10))).map(mm => ({ label: monthLabel(mm).split(' ')[0], value: sales.filter(x => monthKey(x.date) === mm).reduce((s, x) => s + x.amount, 0) })), 140, '#eab308');
  const bars = (key, el) => { const g = {}; sales.forEach(x => g[x[key]] = (g[x[key]] || 0) + x.amount); const e = Object.entries(g).sort((a, b) => b[1] - a[1]), mx = e[0]?.[1] || 1; $(el).innerHTML = e.map(([k, v]) => `<div class="hbar"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(key === 'product' ? pname(k) : k)}</span><div class="bar"><i style="width:${v / mx * 100}%"></i></div><b style="text-align:right">${inrShort(v)}</b></div>`).join('') || '<div class="muted small">No sales yet. Your first one is coming. 🚀</div>'; };
  bars('product', '#rByBook'); bars('channel', '#rByCh');
  $('#salesList').innerHTML = sales.map(s => `<div class="item" data-sale="${s.id}"><div class="em">🧾</div><div class="body"><div class="row between"><div class="t">${esc(pname(s.product))}</div><b class="ok-t">${inr(s.amount)}</b></div><div class="muted small">${fmtDate(s.date)} · ${esc(s.channel)}${s.email ? ' · ' + esc(s.email) : ''}</div></div></div>`).join('') || '<div class="empty"><div class="e">🧾</div>No sales logged yet.</div>';
  const q = $('#qs').value.trim().toLowerCase();
  const subs = [...S.subs].filter(x => !q || x.email.toLowerCase().includes(q)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  $('#subsList').innerHTML = subs.map(x => `<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><div class="bold">${esc(x.email)}</div><div class="muted tiny">${fmtDate(x.date)} · ${esc(x.source || 'manual')}</div></div><button class="btn sm danger" data-unsub="${esc(x.email)}">✕</button></div>`).join('') || '<div class="muted small" style="padding:12px 0">No subscribers yet. Buyers you log are added automatically.</div>';
  const books = S.catalog?.books || [];
  $('#catList').innerHTML = books.map(b => `<div class="item" data-bk="${b.id}"><div class="sw" style="background:${esc(b.color)};width:34px;height:46px;border-radius:3px 7px 7px 3px"></div><div class="body"><div class="t">${esc(b.title)}</div><div class="muted small">${b.price ? '₹' + b.price : 'no price'} · ${esc(b.category)}</div><div class="meta chips">${b.buyUrl ? '<span class="chip ok">Payment link ✓</span>' : '<span class="chip warn">No payment link</span>'}${b.sampleUrl ? '<span class="chip">Sample ✓</span>' : ''}${b.badge ? `<span class="chip">${esc(b.badge)}</span>` : ''}</div></div></div>`).join('');
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-sale]'); if (a) saleForm(S.sales.find(x => x.id === a.dataset.sale));
  const b = e.target.closest('[data-bk]'); if (b) bookForm(S.catalog.books.find(x => x.id === b.dataset.bk));
  const u = e.target.closest('[data-unsub]'); if (u && confirm('Remove ' + u.dataset.unsub + '?')) { S.subs = S.subs.filter(x => x.email !== u.dataset.unsub); save(); }
});
$('#fab').onclick = () => tab === 'catalog' ? bookForm() : tab === 'subs' ? $('#btnPaste').click() : saleForm();
$('#btnImportCsv').onclick = () => pickFile('.csv,text/csv', importSalesCsv);
$('#btnPaste').onclick = () => sheet('Add subscribers', `<label class="f"><span>Emails (any separator)</span><textarea name="list" placeholder="a@x.com, b@y.com"></textarea></label>`, {
  submitText: 'Add', onSubmit: d => { const em = (d.list.match(/[^\s,;<>"]+@[^\s,;<>"]+\.[^\s,;<>"]+/g) || []).map(x => x.toLowerCase()); let n = 0; em.forEach(x => { if (!S.subs.some(s => s.email === x)) { S.subs.push({ email: x, date: today(), source: 'manual' }); n++; } }); save(); toast(`Added ${n}`); },
});
$('#btnSubExp').onclick = () => download(`subscribers-${today()}.csv`, 'email,date,source\n' + S.subs.map(x => `${x.email},${x.date || ''},${x.source || ''}`).join('\n'), 'text/csv');
$('#qs').oninput = render;
$('#btnExportCat').onclick = () => { download('books.json', JSON.stringify(S.catalog, null, 2)); toast('Commit this file to your repo'); };
$('#btnStoreSet').onclick = storeSettings;
$('#btnReloadCat').onclick = async () => { if (confirm('Discard local catalog edits and reload books.json from the site?')) { await loadCatalog(true); render(); } };
$('#btnBackup').onclick = () => backupSheet('storefront-admin', store, () => S, d => { S = d; save(); });
tabs(t => tab = t);
loadCatalog().then(render);
render();
