// Stock count: enter what's physically on the shelf, review differences, confirm adjustments.

import { confirmCritical } from '../pin.js';
import { h, mount, toast, showError, confirmDialog, debounce, chips } from '../dom.js';
import { t } from '../i18n.js';
import { store, refresh } from '../store.js';
import { pname, qtyOf, inSellUnit } from '../format.js';
import { parseQty, perUnitLabel } from '../../core/units.js';
import { applyCount } from '../../app/inventory.js';
import { normalize } from '../../core/search.js';

const counted = new Map(); // productId -> base qty (kept while the app is open)

export async function render(root, { go }) {
  const cats = ['all', ...new Set(store.products.filter((p) => p.active).map((p) => p.category))];
  let cat = 'all';
  const q = h('input', { class: 'input', type: 'search', placeholder: t('searchPlaceholder') });
  const listBox = h('div');
  const footer = h('div', { class: 'card' });

  const changes = () => [...counted.entries()].map(([productId, c]) => ({ productId, counted: c, diff: c - (store.stock.get(productId) ?? 0) })).filter((r) => r.diff !== 0);

  function drawFooter() {
    const ch = changes();
    mount(footer,
      h('div', { class: 'row between' }, h('span', {}, `${counted.size} ${t('counted')} · ${ch.length} ${t(ch.length === 1 ? 'difference' : 'differences')}`),
        counted.size ? h('button', { class: 'btn ghost sm', onclick: () => { counted.clear(); draw(); } }, t('reset')) : null),
      h('button', { class: 'btn primary block', style: 'margin-top:8px', disabled: !ch.length, onclick: review }, t('reviewAndApply')));
  }

  async function review() {
    const ch = changes();
    const lines = ch.map((r) => {
      const p = store.byId.get(r.productId);
      return `${pname(p)}: ${qtyOf(p, store.stock.get(p.id) ?? 0)} → ${qtyOf(p, r.counted)} (${r.diff > 0 ? '+' : ''}${qtyOf(p, r.diff)})`;
    }).join('\n');
    if (!(await confirmDialog({ title: t('applyCountQ'), message: lines, okText: t('apply') })) || !(await confirmCritical(t('applyCountQ')))) return;
    try {
      const { changed } = await applyCount(ch.map(({ productId, counted: c }) => ({ productId, counted: c })));
      counted.clear();
      await refresh();
      toast(`${changed} ${t('itemsAdjusted')}`, 'ok');
      go('inventory');
    } catch (e) { showError(e); }
  }

  function draw() {
    const s = normalize(q.value);
    const list = store.products.filter((p) => p.active && (cat === 'all' || p.category === cat) && (!s || normalize(`${p.name} ${p.hindiName} ${p.keywords}`).includes(s)))
      .sort((a, b) => a.name.localeCompare(b.name));
    mount(listBox, h('div', { class: 'list' }, list.map((p) => {
      const sys = store.stock.get(p.id) ?? 0;
      const c = counted.get(p.id);
      const diffEl = h('div', { class: 'tiny' });
      const showDiff = (v) => {
        if (v == null) { diffEl.textContent = ''; return; }
        const d = v - sys;
        diffEl.textContent = d === 0 ? '✓' : `${d > 0 ? '+' : ''}${qtyOf(p, d)}`;
        diffEl.className = `tiny bold ${d === 0 ? 'pos' : 'neg'}`;
      };
      const input = h('input', { class: 'input', inputmode: 'decimal', style: 'width:96px;text-align:right', value: c != null ? inSellUnit(p, c) : '', placeholder: inSellUnit(p, Math.max(0, sys)), 'aria-label': `${t('counted')} ${p.name}` });
      input.addEventListener('input', () => {
        const v = input.value.trim() === '' ? null : parseQty(input.value, p.sellUnit);
        if (v == null) counted.delete(p.id);
        else if (Number.isFinite(v) && v >= 0) counted.set(p.id, v);
        showDiff(counted.get(p.id));
        drawFooter();
      });
      showDiff(c);
      return h('div', { class: 'item' },
        h('div', { class: 'grow' }, h('div', { class: 'title' }, pname(p)), h('div', { class: 'sub' }, `${t('systemStock')}: ${qtyOf(p, sys)}`), diffEl),
        input, h('span', { class: 'small muted', style: 'width:28px' }, perUnitLabel(p.sellUnit)));
    })));
    drawFooter();
  }
  q.addEventListener('input', debounce(draw, 120));

  mount(root,
    h('p', { class: 'muted small' }, t('countHelp')),
    q, h('div', { style: 'height:8px' }),
    chips(cats.map((c) => [c, c === 'all' ? t('all') : c]), cat, (v) => { cat = v; draw(); }),
    footer,
    listBox);
  draw();
}
