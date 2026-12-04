// "Share PDF" / "Download PDF" buttons used on the after-sale sheet, bill details and bill selection.
import { h, showError } from './dom.js';
import { t } from './i18n.js';
import { icon } from './icons.js';
import { shareInvoicePdf, downloadInvoicePdf } from './invoice.js';

/**
 * @param {object[]|() => Promise<object[]>} sales bills, or a function that returns them
 * @param {object} shop settings
 * @param {object|Map} customers one customer (single bill) or Map id -> customer
 */
export function pdfButtons(sales, shop, customers) {
  const map = customers instanceof Map ? customers : new Map(customers ? [[customers.id, customers]] : []);
  const run = (btn, fn) => async () => {
    const list = typeof sales === 'function' ? await sales() : sales;
    if (!list.length) return;
    const label = btn.querySelector('span').textContent;
    btn.disabled = true;
    btn.querySelector('span').textContent = t('makingPdf');
    try { await fn(list, shop, map); } catch (e) { showError(e); } finally {
      btn.disabled = false;
      btn.querySelector('span').textContent = label;
    }
  };
  const share = h('button', { class: 'btn primary', html: icon.share }, h('span', {}, t('sharePdf')));
  const save = h('button', { class: 'btn', html: icon.backup }, h('span', {}, t('downloadPdf')));
  share.addEventListener('click', run(share, shareInvoicePdf));
  save.addEventListener('click', run(save, downloadInvoicePdf));
  return h('div', { class: 'grid2', style: 'margin-top:8px' }, share, save);
}
