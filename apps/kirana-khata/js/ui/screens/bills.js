// Bill history: re-share, print, see profit, undo the latest within 5 minutes.
import { h, mount, sheet, showError, toast, confirmDialog } from '../dom.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { store, refresh, setSetting } from '../store.js';
import { inr, qtyOf, pct } from '../format.js';
import { shareBillWhatsApp, shareBillImage, printBill } from '../bill.js';
import { recentBills, billProfit } from '../../app/reports.js';
import { canUndo, undoSale } from '../../app/sales.js';
import { requirePin } from '../pin.js';
import * as repo from '../../data/repos.js';
import { formatDateTime } from '../../core/dates.js';
import { perUnitLabel } from '../../core/units.js';

const MODE_BADGE = { CASH: 'ok', UPI: 'upi', UDHAAR: 'accent' };

async function billSheet(sale, reload) {
  const customer = sale.customerId ? await repo.customers.get(sale.customerId) : null;
  const shop = store.settings;
  await sheet((close) => {
    const profitBox = h('div');
    return h('div', {},
      h('h3', {}, `${t('billNo')} ${sale.id} · ${inr(sale.total)}`),
      h('div', { class: 'small muted' }, `${formatDateTime(sale.at)} · ${sale.paymentMode}${customer ? ` · ${customer.name}` : ''}`),
      sale.status === 'VOIDED' ? h('div', { class: 'banner warn', style: 'margin-top:8px' }, t('billVoided')) : null,
      h('div', { class: 'list', style: 'margin-top:10px' }, sale.lines.map((l) => h('div', { class: 'item' },
        h('div', { class: 'grow' }, h('div', { class: 'title' }, l.name), h('div', { class: 'sub' }, `${qtyOf(l, l.qty)} × ${inr(l.unitPrice)}/${perUnitLabel(l.sellUnit)}${l.discount ? ` −${inr(l.discount)}` : ''}`)),
        h('div', { class: 'end bold num' }, inr(l.net))))),
      h('div', { class: 'card' },
        sale.billDiscount ? h('div', { class: 'kv' }, h('span', {}, t('billDiscount')), h('span', { class: 'v' }, `−${inr(sale.billDiscount)}`)) : null,
        sale.roundOff ? h('div', { class: 'kv' }, h('span', {}, t('roundOff')), h('span', { class: 'v' }, inr(sale.roundOff))) : null,
        h('div', { class: 'kv' }, h('span', {}, t('total')), h('span', { class: 'v' }, inr(sale.total))),
        profitBox,
        h('button', { class: 'btn ghost sm', onclick: async () => {
          if (!(await requirePin())) return;
          const p = await billProfit(sale);
          mount(profitBox, h('div', { class: 'kv' }, h('span', {}, t('costOfGoods')), h('span', { class: 'v' }, inr(p.cogs))),
            h('div', { class: 'kv' }, h('span', {}, t('profit')), h('span', { class: `v ${p.profit < 0 ? 'neg' : 'pos'}` }, `${inr(p.profit)} (${pct(p.marginPct)})`)));
        } }, t('showProfit'))),
      h('div', { class: 'grid2' },
        h('button', { class: 'btn', html: icon.whatsapp, onclick: () => shareBillWhatsApp(sale, shop, customer) }, h('span', {}, 'WhatsApp')),
        h('button', { class: 'btn', html: icon.share, onclick: () => shareBillImage(sale, shop, customer).catch(showError) }, h('span', {}, t('image')))),
      h('div', { class: 'grid2', style: 'margin-top:8px' },
        h('button', { class: 'btn', html: icon.print, onclick: () => printBill(sale, shop, customer) }, h('span', {}, t('print'))),
        canUndo(sale) ? h('button', { class: 'btn danger', html: icon.undo, onclick: async () => {
          if (!(await confirmDialog({ title: t('undoQ'), message: t('undoText'), okText: t('undo'), danger: true }))) return;
          try { await undoSale(sale.id); await setSetting('lastSale', null); await refresh(); toast(t('saleUndone'), 'ok'); close(); reload(); } catch (e) { showError(e); }
        } }, h('span', {}, t('undo'))) : h('button', { class: 'btn soft', onclick: () => close() }, t('close'))));
  });
}

export async function render(root) {
  const box = h('div');
  async function load() {
    const [list, customers] = await Promise.all([recentBills(100), repo.customers.all()]);
    const names = new Map(customers.map((c) => [c.id, c.name]));
    mount(box, list.length ? h('div', { class: 'list' }, list.map((s) => h('button', { class: 'item', onclick: () => billSheet(s, load) },
      h('div', { class: 'grow' },
        h('div', { class: 'title' }, `#${s.id} · ${s.lines.length} ${t(s.lines.length === 1 ? 'item' : 'items')}`, s.status === 'VOIDED' ? h('span', { class: 'badge danger', style: 'margin-left:6px' }, t('voided')) : null),
        h('div', { class: 'sub' }, [formatDateTime(s.at), names.get(s.customerId)].filter(Boolean).join(' · '))),
      h('div', { class: 'end' }, h('div', { class: `bold num ${s.status === 'VOIDED' ? 'muted' : ''}`, style: s.status === 'VOIDED' ? 'text-decoration:line-through' : '' }, inr(s.total)),
        h('span', { class: `badge ${MODE_BADGE[s.paymentMode]}` }, s.paymentMode))))) : h('div', { class: 'card empty' }, t('noBills')));
  }
  mount(root, box);
  await load();
}
