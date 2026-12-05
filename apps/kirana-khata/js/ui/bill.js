// Bill rendering for WhatsApp text, shareable image, and 58mm thermal printing.

import { h, shareOrDownload, toast } from './dom.js';
import { t, getLang } from './i18n.js';
import { inr, qtyOf, lineQty, lineRate, payLabel } from './format.js';
import { mrpSavings } from '../core/billing.js';
import { formatDateTime } from '../core/dates.js';
import { perUnitLabel } from '../core/units.js';
import { whatsappLink } from '../core/ledgers.js';
import { currentPayment, loadImage } from './payment-details.js';

const lineName = (l) => (getLang() === 'hi' && l.hindiName ? l.hindiName : l.name);
const modeLabel = (m) => ({ CASH: t('cash'), UPI: 'UPI', UDHAAR: t('udhaar') }[m] ?? m);

export function billText(sale, shop, customer) {
  const out = [];
  out.push(`*${shop.shopName || 'Kirana Store'}*`);
  if (shop.shopPhone) out.push(`📞 ${shop.shopPhone}`);
  out.push(`${t('billNo')} ${sale.id} · ${formatDateTime(sale.at)}`);
  if (customer) out.push(`${t('customer')}: ${customer.name}`);
  out.push('------------------------');
  for (const l of sale.lines) {
    const qty = lineQty(l);
    out.push(`${lineName(l)}`);
    out.push(`  ${qty} × ${lineRate(l)} = ${inr(l.gross)}${l.discount ? ` (-${inr(l.discount)})` : ''}`);
  }
  out.push('------------------------');
  if (sale.lineDiscounts + sale.billDiscount > 0) out.push(`${t('discount')}: -${inr(sale.lineDiscounts + sale.billDiscount)}`);
  if (sale.roundOff) out.push(`${t('roundOff')}: ${sale.roundOff > 0 ? '+' : ''}${inr(sale.roundOff)}`);
  out.push(`*${t('total')}: ${inr(sale.total)}*  (${payLabel(sale)})`);
  const saved = mrpSavings(sale.lines);
  if (saved > 0) out.push(`🎉 ${t('youSaved')} ${inr(saved)} (${t('vsMrp')})`);
  const pay = currentPayment(); // only when the shopkeeper chose to share payment details
  if (pay?.upiId) out.push(`${t('payTo')} (${pay.label}): UPI ${pay.upiId}`);
  if (pay?.qr && !pay.upiId) out.push(t('qrInImagePdf'));
  out.push(t('thankYou'));
  return out.join('\n');
}

export function shareBillWhatsApp(sale, shop, customer) {
  window.open(whatsappLink(customer?.phone, billText(sale, shop, customer)), '_blank', 'noopener');
}

/** Draw the bill on a canvas, returning a PNG blob. */
export async function billImage(sale, shop, customer) {
  const scale = 2;
  const W = 380;
  const rows = [];
  const push = (left, right = '', style = 'normal') => rows.push({ left, right, style });
  push(shop.shopName || 'Kirana Store', '', 'title');
  if (shop.shopAddress) push(shop.shopAddress, '', 'muted');
  if (shop.shopPhone) push(shop.shopPhone, '', 'muted');
  push(`${t('billNo')} ${sale.id}`, formatDateTime(sale.at), 'muted');
  if (customer) push(`${t('customer')}: ${customer.name}`, '', 'muted');
  push('', '', 'rule');
  for (const l of sale.lines) {
    push(lineName(l), inr(l.gross), 'item');
    push(`${lineQty(l)} × ${lineRate(l)}${l.discount ? `  −${inr(l.discount)}` : ''}`, '', 'muted');
  }
  push('', '', 'rule');
  push(t('subtotal'), inr(sale.subtotal));
  if (sale.lineDiscounts + sale.billDiscount > 0) push(t('discount'), `−${inr(sale.lineDiscounts + sale.billDiscount)}`);
  if (sale.roundOff) push(t('roundOff'), `${sale.roundOff > 0 ? '+' : ''}${inr(sale.roundOff)}`);
  push(t('total'), inr(sale.total), 'total');
  push(payLabel(sale), '', 'muted');
  const saved = mrpSavings(sale.lines);
  if (saved > 0) push(`${t('youSaved')} ${inr(saved)} (${t('vsMrp')})`, '', 'center');
  const pay = currentPayment();
  if (pay?.upiId) push(`${t('payTo')} (${pay.label}): UPI ${pay.upiId}`, '', 'muted');
  if (pay?.qr) push('', '', 'qr');
  push(t('thankYou'), '', 'center');

  const qrImg = pay?.qr ? await loadImage(pay.qr) : null;
  const heights = { title: 34, rule: 14, total: 34, item: 24, muted: 20, normal: 22, center: 30, qr: 250 };
  const H = 24 + rows.reduce((s, r) => s + heights[r.style], 0);
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H);
  const font = '"Noto Sans", "Noto Sans Devanagari", system-ui, sans-serif';
  let y = 12;
  for (const r of rows) {
    const hgt = heights[r.style];
    y += hgt;
    c.fillStyle = r.style === 'muted' ? '#666' : '#111';
    c.font = { title: `800 22px ${font}`, total: `800 22px ${font}`, item: `600 16px ${font}`, muted: `13px ${font}`, normal: `15px ${font}`, center: `600 15px ${font}` }[r.style] ?? `15px ${font}`;
    if (r.style === 'qr') {
      if (qrImg) {
        const size = 220;
        const ratio = qrImg.naturalWidth / qrImg.naturalHeight || 1;
        const w = ratio >= 1 ? size : size * ratio;
        const hh = ratio >= 1 ? size / ratio : size;
        c.drawImage(qrImg, (W - w) / 2, y - hgt + 12, w, hh);
      }
      continue;
    }
    if (r.style === 'rule') {
      c.strokeStyle = '#bbb';
      c.setLineDash([4, 3]);
      c.beginPath(); c.moveTo(16, y - 6); c.lineTo(W - 16, y - 6); c.stroke();
      continue;
    }
    if (r.style === 'title' || r.style === 'center') {
      c.textAlign = 'center';
      c.fillText(r.left, W / 2, y - 8, W - 32);
      c.textAlign = 'left';
      continue;
    }
    c.textAlign = 'left';
    c.fillText(r.left, 16, y - 6, r.right ? W - 150 : W - 32);
    if (r.right) { c.textAlign = 'right'; c.fillText(r.right, W - 16, y - 6); c.textAlign = 'left'; }
  }
  return new Promise((res) => canvas.toBlob(res, 'image/png'));
}

export async function shareBillImage(sale, shop, customer) {
  const blob = await billImage(sale, shop, customer);
  const r = await shareOrDownload(blob, `bill-${sale.id}.png`, `${t('billNo')} ${sale.id}`);
  if (r === 'downloaded') toast(t('imageSaved'));
}

/** 32-character-wide plain text for 58mm printers, printed through the system print dialog. */
export function printBill(sale, shop, customer) {
  const W = 32;
  const pad = (l, r) => {
    const space = W - l.length - r.length;
    return space >= 1 ? l + ' '.repeat(space) + r : `${l}\n${' '.repeat(Math.max(0, W - r.length))}${r}`;
  };
  const center = (s) => ' '.repeat(Math.max(0, Math.floor((W - s.length) / 2))) + s;
  const lines = [center(shop.shopName || 'Kirana Store')];
  if (shop.shopAddress) lines.push(center(shop.shopAddress.slice(0, W)));
  if (shop.shopPhone) lines.push(center(shop.shopPhone));
  lines.push(pad(`Bill ${sale.id}`, formatDateTime(sale.at)));
  if (customer) lines.push(`Cust: ${customer.name}`);
  lines.push('-'.repeat(W));
  for (const l of sale.lines) {
    lines.push(l.name.slice(0, W));
    lines.push(pad(`  ${lineQty(l)} x ${lineRate(l)}`, inr(l.net)));
  }
  lines.push('-'.repeat(W));
  if (sale.lineDiscounts + sale.billDiscount) lines.push(pad('Discount', `-${inr(sale.lineDiscounts + sale.billDiscount)}`));
  if (sale.roundOff) lines.push(pad('Round off', inr(sale.roundOff)));
  lines.push(pad('TOTAL', inr(sale.total)));
  lines.push(pad('Paid by', sale.paymentMode === 'SPLIT' ? 'Split' : sale.paymentMode));
  if (sale.paymentMode === 'SPLIT') for (const [k, v] of Object.entries(sale.payments ?? {})) if (v > 0) lines.push(pad(`  ${k}`, inr(v)));
  if (mrpSavings(sale.lines) > 0) lines.push(center(`You saved ${inr(mrpSavings(sale.lines))} vs MRP`));
  lines.push('', center('Thank you! Visit again'), '', '');
  const area = document.getElementById('print-area');
  area.replaceChildren(h('pre', {}, lines.join('\n')));
  window.print();
}
