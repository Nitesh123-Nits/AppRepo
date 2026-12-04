// Quick Sale: the home screen. Search / scan / tap → quantity → one-tap Cash, UPI or Udhaar.

import { h, mount, sheet, toast, showError, debounce, field, confirmDialog } from '../dom.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { store, refresh, frequentProducts, setSetting } from '../store.js';
import { inr, pname, altName, priceLabel, qtyOf, lineQty } from '../format.js';
import { qtyKeypad, amountKeypad } from '../keypad.js';
import { scanBarcode } from '../scanner.js';
import { shareBillWhatsApp, shareBillImage, printBill } from '../bill.js';
import { pdfButtons } from '../invoice-actions.js';
import { pickCustomer, statement } from './udhaar.js';
import { shopDetailsSheet, hasShopName } from '../shop-details.js';
import { paymentChoiceRow } from '../payment-details.js';
import { requirePin, pinEnabled, confirmCritical } from '../pin.js';
import { searchProducts } from '../../core/search.js';
import { computeBill, isBelowCost } from '../../core/billing.js';
import { unitFactor, isLoose, amountFor } from '../../core/units.js';
import { checkout, undoSale, canUndo, UNDO_WINDOW_MS, setSaleCustomer } from '../../app/sales.js';
import { customerPriceMap, setCustomerPrice } from '../../app/pricing.js';
import { effectivePrice, repriceLines } from '../../core/pricing.js';
import { dashboard } from '../../app/reports.js';
import { backupDue } from '../../app/backup.js';
import * as repo from '../../data/repos.js';

// Cart survives screen changes; a draft is also saved to IndexedDB in case the app is closed.
let cart = { lines: [], billDiscount: 0, customer: null };
let draftLoaded = false;
let lineSeq = 1;
let specialMap = new Map(); // the bill customer's special prices: productId -> paise
const saveDraft = debounce(() => setSetting('draftCart', cart).catch(() => {}), 400);

function cartQty(productId, exceptKey) {
  return cart.lines.filter((l) => l.productId === productId && l.key !== exceptKey).reduce((s, l) => s + l.qty, 0);
}

export async function render(root, { go }) {
  if (!draftLoaded) {
    const draft = store.settings.draftCart;
    if (draft?.lines?.length) {
      cart = { lines: draft.lines.filter((l) => store.byId.get(l.productId)), billDiscount: draft.billDiscount ?? 0, customer: draft.customer ?? null };
      lineSeq = Math.max(1, ...cart.lines.map((l) => l.key + 1));
    }
    draftLoaded = true;
  }
  specialMap = await customerPriceMap(cart.customer?.id);

  const banners = h('div');
  const stats = h('div', { class: 'stats' });
  const cartBox = h('div');
  const freqBox = h('div');
  const results = h('div', { class: 'results list hidden' });
  const input = h('input', {
    class: 'input', type: 'search', inputmode: 'search', autocomplete: 'off', enterkeyhint: 'search',
    placeholder: t('searchPlaceholder'), 'aria-label': t('searchPlaceholder'),
  });
  const clearBtn = h('button', { class: 'iconbtn clear hidden', 'aria-label': t('clear'), html: icon.x, onclick: () => { input.value = ''; showResults(); input.focus(); } });
  const checkoutBar = h('div', { class: 'checkout hidden' });
  root.classList.add('has-checkout');

  // ---------- search ----------
  let lastResults = [];
  function showResults() {
    const q = input.value.trim();
    clearBtn.classList.toggle('hidden', !q);
    if (!q) { results.classList.add('hidden'); return; }
    lastResults = searchProducts(store.index, q, { limit: 12, boost: store.popularity });
    results.classList.remove('hidden');
    if (!lastResults.length) {
      mount(results, h('div', { class: 'empty' }, t('noMatch'), h('div', {},
        h('button', { class: 'btn ghost', onclick: () => go('products', `new=1&name=${encodeURIComponent(q)}`) }, `+ ${t('addProduct')} "${q}"`))));
      return;
    }
    mount(results, lastResults.map((p) => {
      const stock = store.stock.get(p.id) ?? 0;
      return h('button', { class: 'item', onclick: () => pick(p) },
        h('div', { class: 'grow' },
          h('div', { class: 'title ellipsis' }, pname(p)),
          h('div', { class: 'sub ellipsis' }, [altName(p), `${t('stock')}: ${qtyOf(p, stock)}`].filter(Boolean).join(' · '))),
        h('div', { class: 'end' }, h('div', { class: 'result-price' }, shownPrice(p)),
          stock <= 0 ? h('span', { class: `badge ${stock < 0 ? 'danger' : 'warn'}` }, stock < 0 ? t('negative') : t('out')) : null));
    }));
  }
  input.addEventListener('input', debounce(showResults, 90));
  input.addEventListener('keydown', async (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    // Hardware barcode scanners type the code and press Enter.
    const byCode = await repo.products.byBarcode(q);
    if (byCode?.active) { pick(byCode); return; }
    if (lastResults.length) pick(lastResults[0]);
  });
  document.addEventListener('click', onDocClick);
  function onDocClick(e) {
    if (!root.contains(e.target) || (!results.contains(e.target) && e.target !== input)) results.classList.add('hidden');
  }
  input.addEventListener('focus', () => { if (input.value.trim()) showResults(); });

  async function scan() {
    const code = await scanBarcode();
    if (!code) return;
    const p = await repo.products.byBarcode(code);
    if (p?.active) pick(p);
    else if (await confirmDialog({ title: t('unknownBarcode'), message: `${code}\n${t('addAsNewProduct')}`, okText: t('addProduct') })) {
      go('products', `new=1&barcode=${encodeURIComponent(code)}`);
    }
  }

  // ---------- adding items ----------
  async function pick(p) {
    input.value = '';
    showResults();
    input.blur();
    if (!isLoose(p)) {
      const existing = cart.lines.find((l) => l.productId === p.id && l.amountOverride == null && !l.pack);
      if (existing) existing.qty += 1;
      else cart.lines.push(newLine(p, 1));
      navigator.vibrate?.(15);
      afterChange();
      warnIfShort(p);
      return;
    }
    const stock = (store.stock.get(p.id) ?? 0) - cartQty(p.id);
    const base = newLine(p, 0);
    const r = await qtyKeypad(p, { stock, unitPrice: base.unitPrice });
    if (!r) return;
    cart.lines.push({ ...base, qty: r.qty, amountOverride: r.amountOverride, pack: r.pack ?? null });
    afterChange();
    warnIfShort(p);
  }

  /** Price label for search results and tiles: the bill customer's special price, starred. */
  function shownPrice(p) {
    const e = effectivePrice(p, specialMap);
    return e.special ? `⭐ ${priceLabel(p, e.price)}` : priceLabel(p);
  }

  function newLine(p, qty) {
    const { price, special } = effectivePrice(p, specialMap);
    return { key: lineSeq++, productId: p.id, qty, unitPrice: price, specialPrice: special, factor: unitFactor(p.sellUnit), amountOverride: null, discount: 0 };
  }

  /** Attach / change / remove the bill's customer and re-price lines to their special prices. */
  async function setCustomer(c) {
    cart.customer = c ? { id: c.id, name: c.name, phone: c.phone ?? '' } : null;
    specialMap = await customerPriceMap(cart.customer?.id);
    const r = repriceLines(cart.lines, store.byId, specialMap);
    cart.lines = r.lines;
    afterChange();
    if (r.changed) toast(c ? `${t('pricesAppliedFor')} ${c.name} (${r.changed})` : t('normalPricesRestored'), 'ok');
    return r.changed;
  }

  function warnIfShort(p) {
    const avail = store.stock.get(p.id) ?? 0;
    if (cartQty(p.id) > avail) toast(`${pname(p)}: ${t('onlyInStock')} ${qtyOf(p, Math.max(0, avail))}`, 'error');
  }

  function afterChange() {
    saveDraft();
    renderCart();
  }

  // ---------- line editing ----------
  async function editLine(line) {
    const p = store.byId.get(line.productId);
    const action = await sheet((close) => {
      const gross = line.amountOverride ?? amountFor(line.qty, line.unitPrice, line.factor);
      const cost = store.cost.get(p.id);
      return h('div', {},
        h('h3', {}, pname(p)),
        h('div', { class: 'card' },
          h('div', { class: 'kv' }, h('span', {}, t('quantity')), h('span', { class: 'v' }, lineQty({ ...line, unitType: p.unitType, sellUnit: p.sellUnit }))),
          h('div', { class: 'kv' }, h('span', {}, t('pricePer')), h('span', { class: 'v' }, priceLabel(p, line.unitPrice))),
          line.discount ? h('div', { class: 'kv' }, h('span', {}, t('discount')), h('span', { class: 'v' }, `-${inr(line.discount)}`)) : null,
          h('div', { class: 'kv' }, h('span', {}, t('amount')), h('span', { class: 'v' }, inr(gross - line.discount))),
          cost ? h('div', { class: 'kv' }, h('span', { class: 'muted' }, t('buyPrice')), h('span', { class: 'muted' }, priceLabel(p, cost))) : null),
        h('div', { class: 'stack' },
          h('button', { class: 'btn block', onclick: () => close('qty') }, t('changeQty')),
          h('button', { class: 'btn block', onclick: () => close('price') }, t('changePrice')),
          h('button', { class: 'btn block', onclick: () => close('discount') }, t('lineDiscount')),
          h('button', { class: 'btn block danger', onclick: () => close('remove') }, t('remove'))));
    });
    if (action === 'qty') {
      const stock = (store.stock.get(p.id) ?? 0) - cartQty(p.id, line.key);
      const r = await qtyKeypad(p, { qty: line.qty, amountOverride: line.amountOverride, unitPrice: line.unitPrice, stock, pack: line.pack });
      if (r) { line.qty = r.qty; line.amountOverride = r.amountOverride; line.pack = r.pack ?? null; line.discount = Math.min(line.discount, gross(line)); }
    } else if (action === 'price') {
      const normal = effectivePrice(p, specialMap);
      const v = await amountKeypad(`${t('pricePer')} ${p.sellUnit}`, { initial: line.unitPrice, allowZero: true,
        hint: `${t('normalPrice')}: ${priceLabel(p)}${normal.special ? ` · ${cart.customer.name}: ${priceLabel(p, normal.price)}` : ''}` });
      if (v != null) {
        line.unitPrice = v;
        line.manualPrice = v !== normal.price;
        line.specialPrice = false;
        if (cart.customer && v !== normal.price && await confirmDialog({
          title: `${t('rememberPriceQ')} ${cart.customer.name}?`,
          message: `${pname(p)}: ${priceLabel(p, v)} (${t('normalPrice')} ${priceLabel(p)})\n${t('rememberPriceText')}`,
          okText: t('rememberPrice'), cancelText: t('onlyThisBill'),
        })) {
          try {
            await setCustomerPrice(cart.customer.id, p.id, v);
            specialMap = await customerPriceMap(cart.customer.id);
            line.manualPrice = false;
            line.specialPrice = true;
            toast(t('specialPriceSaved'), 'ok');
          } catch (e) { showError(e); }
        }
        if (line.pack) line.amountOverride = null; // a typed unit price replaces the pack rate; contents stay
        else if (line.amountOverride != null) { line.qty = Math.max(1, Math.round((line.amountOverride * line.factor) / Math.max(1, v))); }
        const cost = store.cost.get(p.id);
        if (isBelowCost(v, cost)) toast(`${t('belowCost')} (${inr(cost)})`, 'error');
      }
    } else if (action === 'discount') {
      const v = await amountKeypad(t('lineDiscount'), { initial: line.discount || null, allowZero: true, hint: `${t('max')} ${inr(gross(line))}` });
      if (v != null) {
        if (v > gross(line)) toast(t('discountTooBig'), 'error');
        else line.discount = v;
      }
    } else if (action === 'remove') {
      cart.lines = cart.lines.filter((l) => l !== line);
    }
    afterChange();
  }
  const gross = (l) => l.amountOverride ?? amountFor(l.qty, l.unitPrice, l.factor);

  function step(line, delta) {
    line.qty += delta;
    if (line.qty <= 0) cart.lines = cart.lines.filter((l) => l !== line);
    navigator.vibrate?.(10);
    afterChange();
    if (delta > 0) warnIfShort(store.byId.get(line.productId));
  }

  // ---------- rendering ----------
  function renderCart() {
    const bill = computeBill(cart.lines, cart.billDiscount);
    if (!cart.lines.length) {
      mount(cartBox);
      checkoutBar.classList.add('hidden');
      renderFreq();
      return;
    }
    mount(cartBox,
      h('div', { class: 'row between' },
        h('div', { class: 'section-title' }, `${t('cart')} · ${cart.lines.length}`),
        h('button', { class: 'btn ghost sm', onclick: clearCart }, t('clearCart'))),
      h('div', { class: 'list' }, cart.lines.map((l, i) => {
        const p = store.byId.get(l.productId);
        const avail = store.stock.get(p.id) ?? 0;
        const short = cartQty(p.id) > avail;
        const cost = store.cost.get(p.id);
        const below = isBelowCost(l.unitPrice, cost);
        const net = bill.lines[i].net;
        return h('div', { class: 'cartline' },
          h('button', { class: 'info', onclick: () => editLine(l) },
            h('div', { class: 'title ellipsis bold' }, pname(p)),
            h('div', { class: 'sub muted small' }, l.pack
              ? `📦 ${l.pack.count} ${l.pack.label} (${qtyOf(p, l.qty)})${l.amountOverride != null ? ` · ${t('packRate')}` : ` × ${priceLabel(p, l.unitPrice)}`}${l.discount ? ` −${inr(l.discount)}` : ''}`
              : `${qtyOf(p, l.qty)} × ${priceLabel(p, l.unitPrice)}${l.discount ? ` −${inr(l.discount)}` : ''}`),
            short ? h('div', { class: 'warnline' }, `⚠ ${t('stock')}: ${qtyOf(p, avail)}`) : null,
            below ? h('div', { class: 'warnline' }, `⚠ ${t('belowCost')}`) : null,
            l.specialPrice ? h('div', { class: 'tiny pos bold' }, `⭐ ${t('specialPrice')} · ${t('normal')} ${priceLabel(p)}`)
              : l.manualPrice ? h('div', { class: 'tiny muted' }, `✎ ${t('priceChanged')} · ${t('normal')} ${priceLabel(p)}`) : null),
          !isLoose(p) && l.amountOverride == null && !l.pack
            ? h('div', { class: 'stepper' },
              h('button', { 'aria-label': t('less'), onclick: () => step(l, -1) }, '−'),
              h('button', { 'aria-label': t('more'), onclick: () => step(l, 1) }, '+'))
            : null,
          h('div', { class: 'amt', style: 'min-width:72px' }, inr(net)));
      })));
    renderCheckout(bill);
    renderFreq();
  }

  function renderCheckout(bill) {
    checkoutBar.classList.remove('hidden');
    const discountTotal = bill.lineDiscounts + bill.billDiscount;
    mount(checkoutBar, h('div', { class: 'inner' },
      h('div', { class: 'totalrow' },
        h('div', { class: 'row', style: 'gap:2px;min-width:0' },
          h('button', { class: 'btn ghost sm', onclick: billDiscount }, discountTotal ? `${t('discount')} −${inr(discountTotal)}` : `+ ${t('discount')}`),
          cart.customer
            ? h('button', { class: 'btn soft sm ellipsis', style: 'max-width:150px', 'aria-label': t('removeCustomer'), onclick: () => setCustomer(null) }, `👤 ${cart.customer.name} ✕`)
            : h('button', { class: 'btn ghost sm', onclick: chooseCustomer }, `+ ${t('customer')}`)),
        h('div', { class: 'right' },
          bill.roundOff ? h('div', { class: 'tiny muted' }, `${t('roundOff')} ${bill.roundOff > 0 ? '+' : ''}${inr(bill.roundOff)}`) : null,
          h('div', { class: 'total' }, inr(bill.total)))),
      h('div', { class: 'pay' },
        h('button', { class: 'btn primary', onclick: () => pay('CASH') }, t('cash')),
        h('button', { class: 'btn upi', onclick: () => pay('UPI') }, 'UPI'),
        h('button', { class: 'btn accent', onclick: () => pay('UDHAAR') }, t('udhaar')))));
  }

  function renderFreq() {
    const items = frequentProducts(cart.lines.length ? 9 : 12);
    if (!items.length) {
      mount(freqBox, h('div', { class: 'card empty' }, t('noProductsYet'), h('div', {},
        h('button', { class: 'btn primary', style: 'margin-top:12px', onclick: () => go('products', 'new=1') }, `+ ${t('addProduct')}`))));
      return;
    }
    mount(freqBox, h('div', { class: 'section-title' }, t('frequent')), h('div', { class: 'freq' }, items.map((p) => {
      const stock = store.stock.get(p.id) ?? 0;
      return h('button', { class: `tile ${stock < 0 ? 'short' : ''}`, onclick: () => pick(p) },
        h('span', { class: 'tname' }, pname(p)),
        h('span', { class: 'tprice' }, shownPrice(p)));
    })));
  }

  async function chooseCustomer() {
    const c = await pickCustomer();
    if (c) await setCustomer(c);
  }

  async function billDiscount() {
    const bill = computeBill(cart.lines, 0);
    const v = await amountKeypad(t('billDiscount'), { initial: cart.billDiscount || null, allowZero: true, hint: `${t('max')} ${inr(bill.rawTotal)}` });
    if (v == null) return;
    if (v > bill.rawTotal) { toast(t('discountTooBig'), 'error'); return; }
    cart.billDiscount = v;
    afterChange();
  }

  async function clearCart() {
    if (!(await confirmDialog({ title: t('clearCartQ'), okText: t('clearCart'), danger: true }))) return;
    cart = { lines: [], billDiscount: 0, customer: null };
    specialMap = new Map();
    afterChange();
  }

  let paying = false;
  async function pay(mode) {
    if (paying) return;
    let customer = cart.customer;
    if (mode === 'UDHAAR' && !customer) {
      const c = await pickCustomer();
      if (!c) return;
      if (await setCustomer(c)) { toast(`${t('pricesAppliedFor')} ${c.name} — ${t('checkTotalTapAgain')}`, 'ok'); return; }
      customer = cart.customer;
    }
    const customerId = customer?.id ?? null;
    paying = true;
    try {
      const lines = cart.lines.map(({ key, manualPrice, specialPrice, ...l }) => l);
      const sale = await checkout({ lines, billDiscount: cart.billDiscount, paymentMode: mode, customerId });
      cart = { lines: [], billDiscount: 0, customer: null };
      specialMap = new Map();
      await setSetting('draftCart', null);
      await setSetting('lastSale', { id: sale.id, at: sale.at });
      navigator.vibrate?.([20, 40, 20]);
      await refresh();
      renderCart();
      renderTop();
      afterSale(sale, customer);
    } catch (e) {
      showError(e);
    } finally {
      paying = false;
    }
  }

  async function afterSale(sale, customer) {
    const shop = store.settings;
    let next = null; // re-open the sheet after adding a customer or shop name
    await sheet((close) => h('div', { style: 'text-align:center' },
      h('div', { style: 'font-size:48px;line-height:1' }, '✅'),
      h('h3', {}, `${inr(sale.total)} · ${{ CASH: t('cash'), UPI: 'UPI', UDHAAR: t('udhaar') }[sale.paymentMode]}`),
      h('p', { class: 'muted small' }, `${t('billNo')} ${sale.id}${customer ? ` · ${customer.name}` : ''}`),
      !customer && sale.paymentMode !== 'UDHAAR' ? h('button', { class: 'btn soft block', style: 'margin-bottom:8px', onclick: async () => {
        const c = await pickCustomer();
        if (!c) return;
        try { const updated = await setSaleCustomer(sale.id, c.id); next = () => afterSale(updated, c); close(); } catch (e) { showError(e); }
      } }, `👤 ${t('addCustomerToBill')}`) : null,
      !hasShopName() ? h('button', { class: 'btn soft block', style: 'margin-bottom:8px', onclick: async () => {
        if (await shopDetailsSheet({ intro: false })) { next = () => afterSale(sale, customer); close(); renderTop(); }
      } }, `🏪 ${t('addShopNameForBills')}`) : null,
      sale.warnings?.length ? h('div', { class: 'banner warn' }, `⚠ ${t('soldBeyondStock')}: ${sale.warnings.map((w) => w.name).join(', ')}`) : null,
      sale.paymentMode === 'CASH' ? changeCalc(sale.total) : null,
      paymentChoiceRow(),
      h('div', { class: 'grid2', style: 'margin-top:8px' },
        h('button', { class: 'btn', html: icon.whatsapp, onclick: () => shareBillWhatsApp(sale, shop, customer) }, h('span', {}, 'WhatsApp')),
        h('button', { class: 'btn', html: icon.share, onclick: () => shareBillImage(sale, shop, customer).catch(showError) }, h('span', {}, t('image')))),
      pdfButtons([sale], shop, customer),
      customer ? h('button', { class: 'btn soft block', style: 'margin-top:8px', onclick: async () => { close(); await statement(customer.id); } }, `📄 ${t('customerStatement')}: ${customer.name}`) : null,
      h('div', { class: 'grid2', style: 'margin-top:8px' },
        h('button', { class: 'btn', html: icon.print, onclick: () => printBill(sale, shop, customer) }, h('span', {}, t('print'))),
        h('button', { class: 'btn', html: icon.undo, onclick: async () => { close(); await doUndo(sale.id); } }, h('span', {}, t('undo')))),
      h('button', { class: 'btn primary block', style: 'margin-top:12px', autofocus: true, onclick: () => close() }, t('newBill'))));
    if (next) await next();
  }

  function changeCalc(total) {
    const out = h('div', { class: 'muted' });
    const presets = [10000, 20000, 50000, 100000, 200000].filter((v) => v > total).slice(0, 3);
    if (!presets.length) return null;
    return h('div', { class: 'card', style: 'margin:8px 0' },
      h('div', { class: 'small muted' }, t('cashReceived')),
      h('div', { class: 'chips', style: 'justify-content:center' }, presets.map((v) => h('button', {
        class: 'chip', onclick: () => { out.textContent = `${t('returnChange')}: ${inr(v - total)}`; out.className = 'bold pos'; },
      }, inr(v)))), out);
  }

  async function doUndo(saleId) {
    if (!(await confirmDialog({ title: t('undoQ'), message: t('undoText'), okText: t('undo'), danger: true })) || !(await confirmCritical(t('undoBill')))) return;
    try {
      await undoSale(saleId);
      await setSetting('lastSale', null);
      await refresh();
      toast(t('saleUndone'), 'ok');
      renderTop();
      renderCart();
    } catch (e) { showError(e); }
  }

  // ---------- dashboard, banners ----------
  let showProfit = !pinEnabled();
  let undoTimer;
  async function renderTop() {
    const [d, due] = await Promise.all([dashboard(), backupDue()]);
    mount(stats,
      h('button', { class: 'stat', onclick: () => go('bills') }, h('div', { class: 'label' }, t('todaySales')), h('div', { class: 'value' }, inr(d.sales)), h('div', { class: 'tiny muted' }, `${d.bills} ${t('bills')}`)),
      h('button', { class: 'stat', onclick: async () => { if (!showProfit && (await requirePin())) { showProfit = true; renderTop(); } else go('reports'); } },
        h('div', { class: 'label' }, t('todayProfit')), h('div', { class: 'value' }, showProfit ? inr(d.profit) : '•••')),
      h('button', { class: `stat ${d.lowStock ? 'alert' : ''}`, onclick: () => go('inventory', 'filter=low') }, h('div', { class: 'label' }, t('lowStock')), h('div', { class: 'value' }, String(d.lowStock))));

    const items = [];
    if (!hasShopName()) {
      items.push(h('div', { class: 'banner warn' }, h('span', {}, t('addShopNameBanner')), h('button', { class: 'btn sm soft', onclick: async () => { if (await shopDetailsSheet({ intro: false })) renderTop(); } }, t('add'))));
    }
    if (store.settings.demo) {
      items.push(h('div', { class: 'banner info' }, h('span', {}, t('demoBanner')), h('button', { class: 'btn sm soft', onclick: () => go('backup', 'clearDemo=1') }, t('clearDemo'))));
    }
    if (due && !store.settings.demo) items.push(h('div', { class: 'banner warn' }, h('span', {}, t('backupDue')), h('button', { class: 'btn sm soft', onclick: () => go('backup') }, t('backupNow'))));
    const last = store.settings.lastSale;
    if (last && Date.now() - last.at < UNDO_WINDOW_MS) {
      const sale = await repo.sales.get(last.id);
      if (canUndo(sale)) {
        const label = h('span');
        const tick = () => {
          const left = UNDO_WINDOW_MS - (Date.now() - sale.at);
          if (left <= 0) { clearInterval(undoTimer); renderTop(); return; }
          label.textContent = `${t('lastBill')} ${inr(sale.total)} · ${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`;
        };
        clearInterval(undoTimer);
        tick();
        undoTimer = setInterval(tick, 1000);
        items.push(h('div', { class: 'banner info' }, label, h('button', { class: 'btn sm soft', html: icon.undo, onclick: () => doUndo(sale.id) }, h('span', {}, t('undo')))));
      }
    }
    mount(banners, items);
  }

  mount(root,
    banners,
    stats,
    h('div', { class: 'searchbar' },
      h('div', { class: 'searchwrap' }, input, clearBtn, results),
      h('button', { class: 'btn primary', 'aria-label': t('scan'), html: icon.scan, onclick: scan })),
    cartBox,
    freqBox,
    checkoutBar);
  renderCart();
  renderTop();

  return () => {
    clearInterval(undoTimer);
    document.removeEventListener('click', onDocClick);
  };
}
