/* Storefront — public catalog rendered from books.json */
let DATA = null, cat = 'All';

const discount = b => b.mrp && b.price && b.mrp > b.price ? Math.round((1 - b.price / b.mrp) * 100) : 0;
const coverHTML = b => `<div class="cover" style="background:linear-gradient(160deg,${b.color} 0%,color-mix(in srgb,${b.color} 55%,#000) 100%)">
  ${b.badge ? `<div class="badge">${esc(b.badge)}</div>` : ''}
  <div class="cat" style="color:#fff">${esc(b.category)}</div><div class="rule"></div>
  <div class="ct">${esc(b.title)}</div><div class="cs">${esc(b.subtitle)}</div>
  <div class="ca">${esc(DATA.store.author)}</div></div>`;
const priceHTML = b => b.price ? `<span class="price">₹${b.price}</span>${b.mrp > b.price ? `<span class="mrp">₹${b.mrp}</span><span class="off">${discount(b)}% off</span>` : ''}` : '<span class="muted small">Price coming soon</span>';
const buyBtn = (url, label = 'Buy now') => url ? `<a class="btn primary block" href="${esc(url)}" target="_blank" rel="noopener">${label} →</a>` : `<a class="btn block" href="#" data-notify>Coming soon — notify me</a>`;

function render() {
  const s = DATA.store;
  $('#brand').textContent = s.brand || s.name;
  $('#tagline').textContent = s.tagline;
  $('#author').textContent = s.author; $('#bio').textContent = s.authorBio;
  $('#lnkPortfolio').href = s.portfolio || '#'; $('#lnkGithub').href = s.github || '#';
  $('#yr').textContent = new Date().getFullYear(); $('#fAuthor').textContent = s.author;
  $('#fMail').href = 'mailto:' + s.email; $('#fMail').textContent = s.email;
  const cats = ['All', ...new Set(DATA.books.map(b => b.category))];
  $('#cats').innerHTML = cats.map(c => `<button class="chip ${c === cat ? 'acc' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
  $('#grid').innerHTML = DATA.books.filter(b => cat === 'All' || b.category === cat).map(b => `<div class="bk" data-book="${b.id}">${coverHTML(b)}<div class="meta"><div class="t">${esc(b.title)}</div><div style="margin-top:4px">${priceHTML(b)}</div></div></div>`).join('');
  const byId = Object.fromEntries(DATA.books.map(b => [b.id, b]));
  $('#bundleGrid').innerHTML = DATA.bundles.map((bu, i) => {
    const items = bu.bookIds.includes('*') ? DATA.books : bu.bookIds.map(id => byId[id]).filter(Boolean);
    const worth = items.reduce((s, b) => s + (b.price || 0), 0);
    return `<div class="bundle ${i === DATA.bundles.length - 1 ? 'feat' : ''}"><div class="bold" style="font-size:19px">${esc(bu.title)}</div><div class="muted small">${esc(bu.desc)}</div>
      <div style="margin-top:12px"><span class="price" style="font-size:26px">₹${bu.price}</span>${worth > bu.price ? `<span class="mrp">₹${worth}</span><span class="off">save ₹${worth - bu.price}</span>` : ''}</div>
      <ul>${items.map(b => `<li>${esc(b.title)}</li>`).join('')}</ul>${buyBtn(bu.buyUrl, 'Get the bundle')}</div>`;
  }).join('');
  $('#faqList').innerHTML = DATA.faq.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
}
function openBook(b) {
  const sh = sheet(b.title, `<div class="row" style="gap:18px;align-items:flex-start;flex-wrap:wrap">
      <div class="dcover">${coverHTML(b)}</div>
      <div style="flex:1;min-width:200px"><div class="muted">${esc(b.subtitle)}</div>
        <div class="chips" style="margin:12px 0"><span class="chip acc">${esc(b.category)}</span><span class="chip">${esc(b.format)}</span>${b.pages ? `<span class="chip">${b.pages} pages</span>` : ''}${b.badge ? `<span class="chip warn">${esc(b.badge)}</span>` : ''}</div>
        <div>${priceHTML(b)}</div></div></div>
    <div class="detail"><p style="margin-top:16px">${esc(b.blurb)}</p>
      <h4>What's inside</h4><ul style="padding-left:18px;display:grid;gap:6px">${b.inside.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <h4>Who it's for</h4><p>${esc(b.forWho)}</p></div>
    <div class="grid" style="gap:8px;margin-top:18px">${buyBtn(b.buyUrl)}${b.sampleUrl ? `<a class="btn block" href="${esc(b.sampleUrl)}" target="_blank" rel="noopener">📖 Read a free sample</a>` : ''}</div>`);
  history.replaceState(null, '', '#book=' + b.id);
}
async function subscribe(email) {
  const ep = DATA.store.formEndpoint;
  if (!ep) { location.href = `mailto:${DATA.store.email}?subject=${encodeURIComponent('Notify me about new books')}&body=${encodeURIComponent('Please add me to the list: ' + email)}`; return; }
  try {
    const fd = new FormData(); fd.append('email', email); fd.append('source', 'storefront');
    const r = await fetch(ep, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
    toast(r.ok ? "You're on the list 🎉" : 'Could not subscribe — try again');
    if (r.ok) $('#subForm').reset();
  } catch (e) { toast('Network error — try again'); }
}

document.addEventListener('click', e => {
  const c = e.target.closest('[data-cat]'); if (c) { cat = c.dataset.cat; render(); }
  const b = e.target.closest('[data-book]'); if (b) openBook(DATA.books.find(x => x.id === b.dataset.book));
  if (e.target.closest('[data-notify]')) { e.preventDefault(); closeSheet(); $('#subForm input').focus(); $('#subForm').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
});
$('#subForm').onsubmit = e => { e.preventDefault(); const v = e.target.email.value.trim(); if (/^\S+@\S+\.\S+$/.test(v)) subscribe(v); else toast('Enter a valid email'); };

fetch('books.json', { cache: 'no-cache' }).then(r => r.json()).then(d => {
  DATA = d; render();
  const m = location.hash.match(/book=([\w-]+)/); if (m) { const bk = DATA.books.find(x => x.id === m[1]); if (bk) openBook(bk); }
}).catch(() => { $('#grid').innerHTML = '<div class="empty">Could not load the catalog. Please refresh.</div>'; });
registerSW();
