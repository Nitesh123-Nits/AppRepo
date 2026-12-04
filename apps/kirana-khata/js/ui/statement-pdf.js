// Customer statement PDF: items bought per bill, paid vs udhaar, payments received, pending balance.

import { shareOrDownload, downloadBlob, toast, IS_NATIVE } from './dom.js';
import { t, getLang } from './i18n.js';
import { inr, qtyOf, lineQty, lineRate } from './format.js';
import { formatDate, formatDateTime, dayKey } from '../core/dates.js';
import { perUnitLabel } from '../core/units.js';
import { amountInWords } from '../core/money.js';
import { productSummary } from '../core/statement.js';
import { buildImagePdf } from '../core/pdf.js';
import { W, H, M, FOOT, C, newPage, text, hline, drawFooter, canvasToJpeg, lineName, modeLabel, drawPaymentBox, paymentForPdf } from './invoice.js';

const ENTRY_LABEL = () => ({
  OPENING: t('openingEntry'), PAYMENT: t('paymentReceived'), RETURN_CREDIT: t('returnCredit'),
  SALE_UNDO: t('saleUndone'), CREDIT_SALE: t('creditSale'),
});
const BAL_X = W - M; // running balance column (right edge)
const AMT_X = W - M - 230; // amount column (right edge)

function band(c, shop, compact) {
  const bandH = compact ? 110 : 190;
  c.fillStyle = C.band;
  c.fillRect(0, 0, W, bandH);
  text(c, shop.shopName || t('appName'), M, compact ? 70 : 86, { size: compact ? 38 : 48, weight: 800, color: C.bandInk, max: W - 2 * M - 420 });
  if (!compact) {
    const line1 = [shop.shopAddress, shop.shopPhone ? `${t('phone')}: ${shop.shopPhone}` : ''].filter(Boolean).join('   ·   ');
    const line2 = shop.gstin ? `GSTIN: ${shop.gstin}` : '';
    text(c, line1, M, 136, { size: 23, color: C.bandInk, max: W - 2 * M - 300 });
    text(c, line2, M, 170, { size: 23, color: C.bandInk, max: W - 2 * M - 300 });
  }
  text(c, t('statement').toUpperCase(), W - M, compact ? 70 : 86, { size: compact ? 28 : 36, weight: 800, color: C.bandInk, align: 'right' });
  return bandH;
}

/** Render the statement to A4 canvases. data comes from customerStatementData(). */
export function renderStatement(data, shop, pay = null) {
  const { customer, from, to, opening, closing, entries, totals } = data;
  const pages = [];
  const limit = H - FOOT;
  let { canvas, c } = newPage();
  pages.push(canvas);
  let y = band(c, shop, false) + 56;

  // Customer + period
  text(c, t('customer'), M, y, { size: 21, weight: 700, color: C.muted });
  text(c, t('period'), W / 2 + 40, y, { size: 21, weight: 700, color: C.muted });
  y += 40;
  text(c, customer.name, M, y, { size: 30, weight: 800, max: W / 2 - M });
  text(c, `${from ? formatDate(from) : t('beginning')} – ${formatDate(to - 1)}`, W / 2 + 40, y, { size: 24 });
  y += 36;
  if (customer.phone) text(c, customer.phone, M, y, { size: 24, color: C.muted });
  text(c, `${t('generatedOn')}: ${formatDateTime(Date.now())}`, W / 2 + 40, y, { size: 22, color: C.muted });
  y += 44;

  // Summary boxes
  const boxes = [
    [t('totalPurchases'), inr(totals.purchased), C.ink],
    [t('totalPaid'), inr(totals.totalPaid), C.band],
    [t('pendingAmount'), inr(Math.max(0, closing)), closing > 0 ? C.red : C.band],
  ];
  const bw = (W - 2 * M - 40) / 3;
  boxes.forEach(([label, value, color], i) => {
    const x = M + i * (bw + 20);
    c.fillStyle = C.soft;
    c.fillRect(x, y, bw, 120);
    text(c, label, x + 22, y + 42, { size: 21, weight: 700, color: C.muted, max: bw - 40 });
    text(c, value, x + 22, y + 95, { size: 38, weight: 900, color, max: bw - 40 });
  });
  y += 150;
  const sumLine = [
    `${t('openingEntry')}: ${inr(opening)}`,
    `${t('paidAtCounter')}: ${inr(totals.paidAtCounter)}`,
    `${t('udhaarAdded')}: ${inr(totals.udhaarAdded)}`,
    `${t('paymentsReceived')}: ${inr(totals.paymentsReceived)}`,
    totals.returnsCredited ? `${t('returnCredit')}: ${inr(totals.returnsCredited)}` : '',
  ].filter(Boolean).join('   ·   ');
  text(c, sumLine, M, y, { size: 21, color: C.muted, max: W - 2 * M });
  y += 40;
  if (closing < 0) { text(c, `${t('advanceWithShop')}: ${inr(-closing)}`, M, y, { size: 22, weight: 700, color: C.band }); y += 36; }

  const nextPage = () => {
    ({ canvas, c } = newPage());
    pages.push(canvas);
    y = band(c, shop, true) + 50;
    drawColumns();
  };
  const ensure = (h) => { if (y + h > limit) nextPage(); };
  function drawColumns() {
    c.fillStyle = C.soft;
    c.fillRect(M, y, W - 2 * M, 48);
    text(c, t('detailsCol'), M + 14, y + 32, { size: 20, weight: 700, color: C.muted });
    text(c, t('amount'), AMT_X, y + 32, { size: 20, weight: 700, color: C.muted, align: 'right' });
    text(c, t('pendingCol'), BAL_X - 10, y + 32, { size: 20, weight: 700, color: C.muted, align: 'right' });
    y += 86;
  }

  // Opening row + entries
  ensure(140);
  drawColumns();
  if (from || opening) { // an all-time statement starts at zero; its opening entries are listed below
    text(c, from ? `${t('openingEntry')} (${formatDate(from)})` : t('openingEntry'), M + 14, y, { size: 23, weight: 600 });
    text(c, inr(opening), BAL_X - 10, y, { size: 23, weight: 700, align: 'right' });
    y += 20;
    hline(c, y);
    y += 40;
  }

  const labels = ENTRY_LABEL();
  for (const e of entries) {
    if (e.kind === 'BILL') {
      const s = e.sale;
      ensure(80 + Math.min(s.lines.length, 4) * 34);
      text(c, `${formatDateTime(s.at)}  ·  ${t('billNo')} #${s.id}  ·  ${modeLabel(s.paymentMode)}`, M + 14, y, { size: 23, weight: 700, max: AMT_X - M - 260 });
      text(c, inr(s.total), AMT_X, y, { size: 23, weight: 700, align: 'right' });
      text(c, inr(e.balance), BAL_X - 10, y, { size: 23, weight: 700, align: 'right', color: e.balance > 0 ? C.red : C.ink });
      y += 36;
      for (const l of s.lines) {
        ensure(34);
        text(c, `• ${lineName(l)}`, M + 40, y, { size: 21, max: 470 });
        text(c, `${lineQty(l)} × ${lineRate(l)}`, M + 560, y, { size: 21, color: C.muted, max: 300 });
        text(c, inr(l.net), AMT_X, y, { size: 21, align: 'right', color: C.muted });
        y += 32;
      }
      const extra = [];
      if (s.lineDiscounts + s.billDiscount) extra.push(`${t('discount')} −${inr(s.lineDiscounts + s.billDiscount)}`);
      if (s.roundOff) extra.push(`${t('roundOff')} ${s.roundOff > 0 ? '+' : ''}${inr(s.roundOff)}`);
      extra.push(e.udhaar ? `${t('udhaar')} ${inr(e.udhaar)}` : `${t('paid')} ${inr(e.paid)}`);
      ensure(34);
      text(c, extra.join('   ·   '), M + 40, y, { size: 20, color: e.udhaar ? C.accent : C.band, weight: 600 });
      y += 22;
    } else {
      ensure(60);
      const sign = e.change > 0 ? '+' : '−';
      text(c, `${formatDateTime(e.at)}  ·  ${labels[e.kind] ?? e.kind}${e.mode ? ` (${e.mode})` : ''}`, M + 14, y, { size: 23, weight: 700, color: e.change < 0 ? C.band : C.ink, max: AMT_X - M - 260 });
      text(c, `${sign}${inr(Math.abs(e.change))}`, AMT_X, y, { size: 23, weight: 700, align: 'right', color: e.change < 0 ? C.band : C.ink });
      text(c, inr(e.balance), BAL_X - 10, y, { size: 23, weight: 700, align: 'right', color: e.balance > 0 ? C.red : C.ink });
      if (e.note && e.kind !== 'PAYMENT') { y += 30; text(c, e.note, M + 40, y, { size: 20, color: C.muted, max: 700 }); }
    }
    y += 16;
    hline(c, y);
    y += 40;
  }
  if (!entries.length) { ensure(60); text(c, t('noActivityInPeriod'), M + 14, y, { size: 23, color: C.muted }); y += 50; }

  // Products bought (merged) and closing balance
  const products = productSummary(entries);
  if (products.length) {
    ensure(120);
    y += 10;
    text(c, t('productsBought'), M, y, { size: 22, weight: 800, color: C.muted });
    y += 40;
    for (const p of products) {
      ensure(34);
      const name = getLang() === 'hi' && p.hindiName ? p.hindiName : p.name;
      text(c, name, M + 14, y, { size: 21, max: 500 });
      text(c, qtyOf(p, p.qty), M + 640, y, { size: 21, align: 'right' });
      text(c, `${p.bills} ${t(p.bills === 1 ? 'billSingular' : 'billsPlural')}`, M + 800, y, { size: 21, color: C.muted, align: 'right' });
      text(c, inr(p.amount), BAL_X - 10, y, { size: 21, weight: 600, align: 'right' });
      y += 34;
    }
    y += 10;
  }
  ensure(pay ? Math.max(170, (pay.img ? 380 : 0) + 120) : 170);
  const payTop = y;
  hline(c, y, C.ink, W / 2, W - M, 2);
  y += 52;
  text(c, closing >= 0 ? t('pendingAmount') : t('advanceWithShop'), W / 2, y, { size: 30, weight: 800 });
  text(c, inr(Math.abs(closing)), W - M, y, { size: 40, weight: 900, color: closing > 0 ? C.red : C.band, align: 'right' });
  y += 44;
  text(c, amountInWords(Math.abs(closing)), W - M, y, { size: 21, color: C.muted, align: 'right', max: W / 2 + 100 });
  drawPaymentBox(c, pay, M, payTop - 30); // only when the shopkeeper chose to share payment details

  pages.forEach((p, i) => drawFooter(p.getContext('2d'), shop, i + 1, pages.length, t('computerGeneratedStatement')));
  return pages;
}

export async function statementPdf(data, shop) {
  const pages = [];
  const pay = await paymentForPdf();
  for (const canvas of renderStatement(data, shop, pay)) {
    pages.push(await canvasToJpeg(canvas));
    canvas.width = canvas.height = 0;
  }
  return new Blob([buildImagePdf(pages, { title: `Statement ${data.customer.name}`, author: shop.shopName || 'Kirana Khata' })], { type: 'application/pdf' });
}

export function statementFileName(data) {
  const safe = data.customer.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'Customer';
  return `Statement-${safe}-${dayKey(data.to - 1)}.pdf`;
}

export async function shareStatementPdf(data, shop) {
  const r = await shareOrDownload(await statementPdf(data, shop), statementFileName(data), t('statement'));
  if (r === 'downloaded') toast(t('pdfDownloaded'), 'ok');
}

export async function downloadStatementPdf(data, shop) {
  const blob = await statementPdf(data, shop);
  if (IS_NATIVE) { await shareOrDownload(blob, statementFileName(data), t('statement')); return; }
  downloadBlob(blob, statementFileName(data));
  toast(t('pdfDownloaded'), 'ok');
}
