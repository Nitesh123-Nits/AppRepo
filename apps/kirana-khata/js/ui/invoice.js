// A4 PDF invoices: each bill is drawn on canvas pages (so Hindi names render exactly), then the
// pages are packed into a PDF by core/pdf.js. One or many bills per file.

import { shareOrDownload, downloadBlob, toast, IS_NATIVE } from './dom.js';
import { t, getLang } from './i18n.js';
import { inr, qtyOf, lineQty, lineRate, payLabel } from './format.js';
import { mrpSavings, udhaarOf } from '../core/billing.js';
import { formatDateTime, dayKey } from '../core/dates.js';
import { perUnitLabel } from '../core/units.js';
import { amountInWords } from '../core/money.js';
import { gstBreakup } from '../core/billing.js';
import { buildImagePdf } from '../core/pdf.js';
import { currentPayment, loadImage } from './payment-details.js';

// A4 at 150 dpi
export const W = 1240;
export const H = 1754;
export const M = 70; // margin
const ROW = 50;
export const FOOT = 110; // reserved at the bottom of every page
const FONT = '"Noto Sans", "Noto Sans Devanagari", "Segoe UI", Roboto, system-ui, sans-serif';
export const C = { ink: '#1c1b18', muted: '#6b675e', line: '#d9d4c8', band: '#0e7a4b', bandInk: '#ffffff', soft: '#eef6f1', accent: '#e8860c', red: '#c62828' };

export const modeLabel = (m) => ({ CASH: t('cash'), UPI: 'UPI', UDHAAR: t('udhaar') }[m] ?? m);
export const lineName = (l) => (getLang() === 'hi' && l.hindiName ? l.hindiName : l.name);

export function fit(c, text, maxWidth) {
  let s = String(text ?? '');
  if (c.measureText(s).width <= maxWidth) return s;
  while (s.length > 1 && c.measureText(`${s}…`).width > maxWidth) s = s.slice(0, -1);
  return `${s}…`;
}

/** Wrap text into lines that fit maxWidth (at most maxLines). */
export function wrap(c, text, maxWidth, maxLines = 3) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (c.measureText(next).width <= maxWidth) cur = next;
    else { if (cur) lines.push(cur); cur = w; }
    if (lines.length === maxLines) break;
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

export function newPage() {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H);
  c.textBaseline = 'alphabetic';
  return { canvas, c };
}

export function text(c, s, x, y, { size = 24, weight = 400, color = C.ink, align = 'left', max } = {}) {
  c.font = `${weight} ${size}px ${FONT}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(max ? fit(c, s, max) : s, x, y);
}

export function hline(c, y, color = C.line, x1 = M, x2 = W - M, width = 1.5) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x1, y);
  c.lineTo(x2, y);
  c.stroke();
}

/** Column layout depends on whether any line has GST or a discount. */
function columns(sale) {
  const hasGst = sale.lines.some((l) => Number(l.gstPct) > 0);
  const hasDisc = sale.lines.some((l) => l.discount > 0);
  const right = W - M;
  const cols = [];
  let x = right;
  const add = (key, width, label, align = 'right') => { cols.unshift({ key, label, align, x2: x, x1: x - width }); x -= width; };
  add('amount', 190, t('amount'));
  if (hasDisc) add('disc', 130, t('discount'));
  if (hasGst) add('gst', 100, 'GST%');
  add('rate', 190, t('rate'));
  add('qty', sale.lines.some((l) => l.pack) ? 290 : 170, t('quantity')); // "1 Carton (48 pkt)" needs room
  cols.unshift({ key: 'item', label: t('itemCol'), align: 'left', x1: M + 60, x2: x - 16 });
  cols.unshift({ key: 'no', label: '#', align: 'left', x1: M + 10, x2: M + 60 });
  return cols;
}

function drawTableHeader(c, cols, y) {
  c.fillStyle = C.soft;
  c.fillRect(M, y, W - 2 * M, ROW);
  for (const col of cols) {
    text(c, col.label, col.align === 'right' ? col.x2 - 10 : col.x1, y + 33, { size: 21, weight: 700, color: C.muted, align: col.align });
  }
  return y + ROW;
}

function cell(l, key, i) {
  switch (key) {
    case 'no': return String(i + 1);
    case 'item': return lineName(l);
    case 'qty': return lineQty(l);
    case 'rate': return lineRate(l);
    case 'gst': return Number(l.gstPct) > 0 ? `${l.gstPct}%` : '—';
    case 'disc': return l.discount ? `−${inr(l.discount)}` : '—';
    case 'amount': return inr(l.net);
    default: return '';
  }
}

function drawHeader(c, sale, shop, customer, compact) {
  // Green band with shop details
  const bandH = compact ? 110 : 200;
  c.fillStyle = C.band;
  c.fillRect(0, 0, W, bandH);
  text(c, shop.shopName || t('appName'), M, compact ? 70 : 88, { size: compact ? 38 : 50, weight: 800, color: C.bandInk, max: W - 2 * M - 360 });
  if (!compact) {
    const line1 = [shop.shopAddress, shop.shopPhone ? `${t('phone')}: ${shop.shopPhone}` : ''].filter(Boolean).join('   ·   ');
    const line2 = shop.gstin ? `GSTIN: ${shop.gstin}` : ''; // UPI/QR only when chosen, in the payment box
    text(c, line1, M, 140, { size: 24, color: C.bandInk, max: W - 2 * M - 300 });
    text(c, line2, M, 176, { size: 24, color: C.bandInk, max: W - 2 * M - 300 });
  }
  text(c, t('invoice').toUpperCase(), W - M, compact ? 70 : 88, { size: compact ? 30 : 40, weight: 800, color: C.bandInk, align: 'right' });
  if (!compact) text(c, `#${sale.id}`, W - M, 140, { size: 30, weight: 700, color: C.bandInk, align: 'right' });
  if (compact) return bandH + 40;

  // Bill meta + bill to
  let y = bandH + 56;
  text(c, t('billTo'), M, y, { size: 21, weight: 700, color: C.muted });
  text(c, t('invoiceDetails'), W / 2 + 40, y, { size: 21, weight: 700, color: C.muted });
  y += 40;
  text(c, customer?.name || t('walkInCustomer'), M, y, { size: 28, weight: 700, max: W / 2 - M });
  text(c, `${t('billNo')}: ${sale.id}`, W / 2 + 40, y, { size: 24 });
  y += 36;
  if (customer?.phone) text(c, customer.phone, M, y, { size: 24, color: C.muted });
  text(c, `${t('date')}: ${formatDateTime(sale.at)}`, W / 2 + 40, y, { size: 24 });
  y += 36;
  text(c, `${t('paymentMode')}: ${payLabel(sale)}`, W / 2 + 40, y, { size: 24 });
  return y + 40;
}

export function drawFooter(c, shop, pageNo, pageCount, label = t('computerGenerated')) {
  hline(c, H - FOOT + 20);
  text(c, label, M, H - FOOT + 60, { size: 20, color: C.muted, max: W - 2 * M - 200 });
  text(c, `${t('page')} ${pageNo} / ${pageCount}`, W - M, H - FOOT + 60, { size: 20, color: C.muted, align: 'right' });
}

function drawVoidStamp(c) {
  c.save();
  c.translate(W / 2, H / 2);
  c.rotate(-Math.PI / 7);
  c.globalAlpha = 0.18;
  text(c, t('cancelledStamp').toUpperCase(), 0, 0, { size: 150, weight: 900, color: C.red, align: 'center' });
  c.restore();
}

/** Height the totals block needs, so it moves to a new page instead of overflowing. */
function totalsHeight(sale, pay) {
  const gst = gstBreakup(sale);
  const rows = 2 + (sale.lineDiscounts + sale.billDiscount > 0 ? 1 : 0) + (sale.roundOff ? 1 : 0);
  const gstH = gst.length ? 70 + gst.length * 40 : 0;
  const payH = pay ? 46 + (pay.upiId ? 38 : 0) + (pay.img ? PAY_QR + 54 : 0) + 44 : 0;
  return Math.max(rows * 42 + 210, payH) + gstH + 80;
}

const PAY_QR = 260;

/** Payment box on the left of the totals: "Pay to PhonePe", UPI ID, QR code. Only when chosen. */
export function drawPaymentBox(c, pay, x, y, maxW = W / 2 - M - 20) {
  if (!pay) return y;
  y += 46;
  text(c, `${t('payTo')}: ${pay.label}`, x, y, { size: 22, weight: 800, color: C.muted, max: maxW });
  if (pay.upiId) { y += 38; text(c, `UPI: ${pay.upiId}`, x, y, { size: 24, weight: 700, color: C.band, max: maxW }); }
  if (pay.img) {
    const ratio = pay.img.naturalWidth / pay.img.naturalHeight || 1;
    const w = ratio >= 1 ? PAY_QR : PAY_QR * ratio;
    const hh = ratio >= 1 ? PAY_QR / ratio : PAY_QR;
    y += 18;
    c.drawImage(pay.img, x, y, w, hh);
    y += hh;
    text(c, t('scanToPay'), x + w / 2, y + 28, { size: 20, color: C.muted, align: 'center' });
    y += 36;
  }
  return y;
}

function drawTotals(c, sale, shop, y, pay) {
  const payEnd = drawPaymentBox(c, pay, M, y);
  const x1 = W / 2 + 40;
  const x2 = W - M;
  const kv = (k, v, opts = {}) => {
    text(c, k, x1, y, { size: 24, color: opts.color ?? C.ink, weight: opts.weight ?? 400 });
    text(c, v, x2, y, { size: 24, color: opts.color ?? C.ink, weight: opts.weight ?? 600, align: 'right' });
    y += 42;
  };
  y += 46;
  kv(t('subtotal'), inr(sale.subtotal));
  const disc = sale.lineDiscounts + sale.billDiscount;
  if (disc > 0) kv(t('discount'), `−${inr(disc)}`);
  if (sale.roundOff) kv(t('roundOff'), `${sale.roundOff > 0 ? '+' : ''}${inr(sale.roundOff)}`);
  hline(c, y - 16, C.ink, x1, x2, 2);
  y += 30;
  text(c, t('total'), x1, y, { size: 34, weight: 800 });
  text(c, inr(sale.total), x2, y, { size: 40, weight: 900, color: C.band, align: 'right' });
  y += 60;
  c.font = `italic 400 22px ${FONT}`;
  const words = wrap(c, amountInWords(sale.total), W - 2 * M, 2);
  words.forEach((w, i) => text(c, w, x2, y + i * 32, { size: 22, color: C.muted, align: 'right' }));
  y += words.length * 32 + 30;
  const saved = mrpSavings(sale.lines);
  if (saved > 0) {
    text(c, `🎉 ${t('youSaved')} ${inr(saved)} (${t('vsMrp')})`, x2, y, { size: 24, weight: 700, color: C.band, align: 'right' });
    y += 44;
  }

  y = Math.max(y, pay ? payEnd + 44 : y); // GST table goes below the payment box, never under it
  const gst = gstBreakup(sale);
  if (gst.length) {
    text(c, t('gstIncluded'), M, y, { size: 21, weight: 700, color: C.muted });
    y += 36;
    const cx = [M, M + 200, M + 470, M + 700];
    [t('gstRate'), t('taxableValue'), 'CGST + SGST', t('total')].forEach((h, i) => text(c, h, cx[i], y, { size: 20, weight: 700, color: C.muted }));
    y += 36;
    for (const g of gst) {
      text(c, `${g.rate}%`, cx[0], y, { size: 22 });
      text(c, inr(g.taxable), cx[1], y, { size: 22 });
      text(c, `${inr(Math.floor(g.tax / 2))} + ${inr(g.tax - Math.floor(g.tax / 2))}`, cx[2], y, { size: 22 });
      text(c, inr(g.value), cx[3], y, { size: 22 });
      y += 40;
    }
    y += 10;
  }
  if (udhaarOf(sale) > 0) {
    text(c, sale.paymentMode === 'SPLIT' ? `${t('addedToUdhaar')}: ${inr(udhaarOf(sale))}` : t('addedToUdhaar'), M, y, { size: 22, weight: 700, color: C.accent });
    y += 40;
  }
  y = Math.max(y, payEnd);
  text(c, t('thankYou'), W / 2, y + 30, { size: 26, weight: 600, align: 'center' });
  return y + 60;
}

/** Render one bill to one or more A4 canvases. */
export function renderInvoice(sale, shop, customer, pay = null) {
  const pages = [];
  const cols = columns(sale);
  const limit = H - FOOT;
  let { canvas, c } = newPage();
  pages.push(canvas);
  let y = drawHeader(c, sale, shop, customer, false);
  y = drawTableHeader(c, cols, y);

  const nextPage = () => {
    ({ canvas, c } = newPage());
    pages.push(canvas);
    y = drawHeader(c, sale, shop, customer, true);
  };

  sale.lines.forEach((l, i) => {
    if (y + ROW > limit) { nextPage(); y = drawTableHeader(c, cols, y); }
    for (const col of cols) {
      const isItem = col.key === 'item';
      text(c, cell(l, col.key, i), col.align === 'right' ? col.x2 - 10 : col.x1, y + 33, {
        size: 23, weight: isItem || col.key === 'amount' ? 600 : 400, align: col.align, max: col.x2 - col.x1 - 12,
      });
    }
    hline(c, y + ROW);
    y += ROW;
  });

  if (y + totalsHeight(sale, pay) > limit) nextPage();
  drawTotals(c, sale, shop, y, pay);

  pages.forEach((p, i) => {
    const ctx = p.getContext('2d');
    if (sale.status === 'VOIDED') drawVoidStamp(ctx);
    drawFooter(ctx, shop, i + 1, pages.length);
  });
  return pages;
}

export async function canvasToJpeg(canvas) {
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.88));
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height };
}

/**
 * Build one PDF for one or many bills.
 * @param {object[]} sales
 * @param {object} shop settings
 * @param {Map<number, object>} customers id -> customer
 */
/** The chosen payment details with the QR picture loaded (null = share none). */
export async function paymentForPdf() {
  const pay = currentPayment();
  if (!pay) return null;
  return { ...pay, img: pay.qr ? await loadImage(pay.qr) : null };
}

export async function invoicePdf(sales, shop, customers = new Map()) {
  const pages = [];
  const pay = await paymentForPdf();
  for (const s of sales) {
    for (const canvas of renderInvoice(s, shop, customers.get(s.customerId), pay)) {
      pages.push(await canvasToJpeg(canvas));
      canvas.width = canvas.height = 0; // free memory on low-end phones
    }
  }
  const title = sales.length === 1 ? `${shop.shopName || 'Kirana'} invoice ${sales[0].id}` : `${shop.shopName || 'Kirana'} invoices`;
  return new Blob([buildImagePdf(pages, { title, author: shop.shopName || 'Kirana Khata' })], { type: 'application/pdf' });
}

export function invoiceFileName(sales) {
  if (sales.length === 1) return `Invoice-${sales[0].id}-${dayKey(sales[0].at)}.pdf`;
  const days = sales.map((s) => dayKey(s.at)).sort();
  return days[0] === days.at(-1) ? `Invoices-${days[0]}.pdf` : `Invoices-${days[0]}-to-${days.at(-1)}.pdf`;
}

/** Open the share sheet with the PDF (WhatsApp, Gmail, Drive…); falls back to download. */
export async function shareInvoicePdf(sales, shop, customers) {
  const blob = await invoicePdf(sales, shop, customers);
  const r = await shareOrDownload(blob, invoiceFileName(sales), t('invoice'));
  if (r === 'downloaded') toast(t('pdfDownloaded'), 'ok');
  return r;
}

/** Save the PDF to the phone (Downloads). In the Android app the share sheet offers "Save". */
export async function downloadInvoicePdf(sales, shop, customers) {
  const blob = await invoicePdf(sales, shop, customers);
  if (IS_NATIVE) return shareOrDownload(blob, invoiceFileName(sales), t('invoice'));
  downloadBlob(blob, invoiceFileName(sales));
  toast(t('pdfDownloaded'), 'ok');
  return 'downloaded';
}
