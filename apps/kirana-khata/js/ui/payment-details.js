// Payment details (UPI IDs and QR images): managed in Settings, chosen at share time.
// Default is "None": bills, invoices, statements and reminders carry no payment details
// unless the shopkeeper picks a method. The last choice is remembered.

import { h, mount, sheet, toast, showError, field, pickFile, confirmDialog, shareOrDownload } from './dom.js';
import { t } from './i18n.js';
import { store, setSetting } from './store.js';
import { confirmCritical } from './pin.js';
import { migrateMethods, resolvePayment, validateMethod, describeChoice, isValidUpiId } from '../core/payments.js';

export function paymentMethods() {
  const { methods, migrated } = migrateMethods(store.settings);
  if (migrated) { setSetting('paymentMethods', methods); setSetting('upiId', ''); }
  return methods;
}

/** What to put on the next shared bill (null = nothing). */
export function currentPayment() {
  return resolvePayment(paymentMethods(), store.settings.sharePayment);
}

export function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('QR image could not be read'));
    img.src = dataUrl;
  });
}

/** Read a picked photo/screenshot, scale it to at most 800 px, return a PNG/JPEG data URL. */
async function imageFileToDataUrl(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const png = c.toDataURL('image/png');
    return png.length < 400000 ? png : c.toDataURL('image/jpeg', 0.92);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function dataUrlToBlob(dataUrl) {
  const [head, b64] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(head)[1];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/** Send a QR code picture through the share sheet (WhatsApp etc.). */
export async function shareQr(method) {
  const blob = dataUrlToBlob(method.qr);
  await shareOrDownload(blob, `${method.label.replace(/[^\p{L}\p{N}]+/gu, '-')}-QR.${blob.type.includes('png') ? 'png' : 'jpg'}`, method.label);
}

/** Add / edit one payment method. Resolves with the method, 'delete', or null. */
function methodSheet(existing) {
  const m = existing ? { ...existing } : { id: `pm${Date.now().toString(36)}`, label: '', upiId: '', qr: null };
  return sheet((close) => {
    const label = h('input', { class: 'input', value: m.label, placeholder: 'PhonePe / Google Pay / Paytm', autofocus: !existing });
    const upi = h('input', { class: 'input', value: m.upiId ?? '', placeholder: 'shopname@okhdfcbank', autocapitalize: 'off', autocomplete: 'off', inputmode: 'email' });
    const upiHint = h('div', { class: 'hint' });
    const qrBox = h('div');
    const err = h('div', { class: 'err' });
    upi.addEventListener('input', () => {
      const v = upi.value.trim();
      upiHint.textContent = !v ? '' : isValidUpiId(v) ? `✓ ${t('upiLooksRight')}` : `⚠ ${t('upiLooksWrong')}`;
      upiHint.className = `hint ${!v ? '' : isValidUpiId(v) ? 'pos' : 'neg'}`;
    });
    const drawQr = () => mount(qrBox, m.qr
      ? h('div', { class: 'row', style: 'align-items:flex-start' },
        h('img', { src: m.qr, alt: t('qrCode'), style: 'width:120px;height:120px;object-fit:contain;background:#fff;border-radius:10px;border:1px solid var(--line)' }),
        h('div', { class: 'stack grow' },
          h('button', { type: 'button', class: 'btn soft block', onclick: pickQr }, t('changeQr')),
          h('button', { type: 'button', class: 'btn ghost block', style: 'color:var(--danger)', onclick: () => { m.qr = null; drawQr(); } }, t('removeQr'))))
      : h('button', { type: 'button', class: 'btn soft block', onclick: pickQr }, `📷 ${t('uploadQr')}`));
    async function pickQr() {
      const file = await pickFile('image/*');
      if (!file) return;
      try { m.qr = await imageFileToDataUrl(file); drawQr(); } catch (e) { showError(e); }
    }
    drawQr();
    return h('form', { onsubmit: (e) => {
      e.preventDefault();
      const next = { ...m, label: label.value.trim(), upiId: upi.value.trim() || null };
      const problem = validateMethod(next);
      if (problem) { err.textContent = problem; return; }
      close(next);
    } },
    h('h3', {}, existing ? t('editPaymentMethod') : t('addPaymentMethod')),
    field(t('methodName'), label),
    field(t('upiIdOptional'), upi), upiHint,
    h('div', { class: 'field' }, h('span', {}, t('qrCodeOptional')), qrBox, h('div', { class: 'hint' }, t('qrHint'))),
    err,
    h('div', { class: 'actions' },
      existing ? h('button', { type: 'button', class: 'btn danger', onclick: () => close('delete') }, t('remove')) : h('button', { type: 'button', class: 'btn soft', onclick: () => close(null) }, t('cancel')),
      h('button', { type: 'submit', class: 'btn primary' }, t('save'))));
  });
}

/** Settings card: list of payment methods. */
export function paymentMethodsCard() {
  const card = h('div', { class: 'card' });
  const draw = () => {
    const list = paymentMethods();
    mount(card,
      h('h2', {}, t('paymentDetails')),
      h('p', { class: 'small muted', style: 'margin-top:0' }, t('paymentDetailsHelp')),
      list.length ? h('div', { class: 'list', style: 'margin-bottom:10px' }, list.map((m, i) => h('button', { class: 'item', onclick: async () => {
        const r = await methodSheet(m);
        if (!r) return;
        const next = [...list];
        if (r === 'delete') {
          if (!(await confirmDialog({ title: `${t('remove')} ${m.label}?`, okText: t('remove'), danger: true })) || !(await confirmCritical(`${t('remove')} ${m.label}`))) return;
          next.splice(i, 1);
          if (store.settings.sharePayment?.methodId === m.id) await setSetting('sharePayment', null);
        } else next[i] = r;
        await setSetting('paymentMethods', next);
        draw();
      } },
      m.qr ? h('img', { src: m.qr, alt: '', style: 'width:44px;height:44px;object-fit:contain;background:#fff;border-radius:8px;flex:none' }) : h('span', { style: 'font-size:28px;width:44px;text-align:center' }, '💳'),
      h('div', { class: 'grow' }, h('div', { class: 'title' }, m.label), h('div', { class: 'sub ellipsis' }, [m.upiId, m.qr ? t('qrCode') : null].filter(Boolean).join(' · ')))))) : null,
      h('button', { class: 'btn soft block', onclick: async () => {
        const r = await methodSheet(null);
        if (r && r !== 'delete') { await setSetting('paymentMethods', [...paymentMethods(), r]); draw(); }
      } }, `+ ${t('addPaymentMethod')}`));
  };
  draw();
  return card;
}

/** Choose what goes on shared bills: None, or a method with UPI and/or QR. Resolves true if changed. */
export async function choosePayment() {
  const list = paymentMethods();
  const cur = store.settings.sharePayment ?? null;
  const pick = await sheet((close) => {
    let sel = cur?.methodId && list.some((m) => m.id === cur.methodId) ? cur.methodId : null;
    let upi = cur?.upi !== false;
    let qr = cur?.qr !== false;
    const body = h('div');
    const draw = () => {
      const m = list.find((x) => x.id === sel);
      mount(body,
        h('h3', {}, t('paymentOnBill')),
        h('p', { class: 'small muted', style: 'margin-top:0' }, t('paymentOnBillHelp')),
        h('div', { class: 'list' },
          [null, ...list].map((x) => h('button', { type: 'button', class: 'item', 'aria-pressed': String((x?.id ?? null) === sel), onclick: () => { sel = x?.id ?? null; draw(); } },
            h('span', { class: `check ${(x?.id ?? null) === sel ? 'on' : ''}` }, (x?.id ?? null) === sel ? '✓' : ''),
            h('div', { class: 'grow' }, h('div', { class: 'title' }, x ? x.label : t('noPaymentDetails')),
              x ? h('div', { class: 'sub' }, [x.upiId, x.qr ? t('qrCode') : null].filter(Boolean).join(' · ')) : h('div', { class: 'sub' }, t('noPaymentDetailsSub')))))),
        m ? h('div', { class: 'card', style: 'margin-top:10px' },
          m.upiId ? h('label', { class: 'row', style: 'min-height:48px' }, h('input', { type: 'checkbox', checked: upi, onchange: (e) => { upi = e.target.checked; } }), h('span', {}, `${t('includeUpiId')} (${m.upiId})`)) : null,
          m.qr ? h('label', { class: 'row', style: 'min-height:48px' }, h('input', { type: 'checkbox', checked: qr, onchange: (e) => { qr = e.target.checked; } }), h('span', {}, t('includeQr')))
            : null) : null,
        !list.length ? h('div', { class: 'banner info', style: 'margin-top:10px' }, t('noPaymentMethodsYet')) : null,
        h('div', { class: 'actions' },
          h('button', { class: 'btn soft', onclick: () => close(null) }, t('cancel')),
          h('button', { class: 'btn primary', onclick: () => close({ methodId: sel, upi, qr }) }, t('ok'))));
    };
    draw();
    return body;
  });
  if (!pick) return false;
  await setSetting('sharePayment', pick.methodId ? pick : null);
  return true;
}

/** Compact row shown next to share buttons: "💳 Payment details: None  [Change]". */
export function paymentChoiceRow(onChange = () => {}) {
  const row = h('div', { class: 'row between', style: 'margin:10px 0 2px;gap:6px' });
  const draw = () => {
    const pay = currentPayment();
    mount(row,
      h('span', { class: 'small ellipsis', style: 'text-align:left' }, `💳 ${t('paymentDetails')}: `, h('b', {}, pay ? `${pay.label} · ${describeChoice(pay)}` : t('none'))),
      h('button', { type: 'button', class: 'btn ghost sm', onclick: async () => { if (await choosePayment()) { draw(); onChange(); } } }, t('change')));
  };
  draw();
  return row;
}
