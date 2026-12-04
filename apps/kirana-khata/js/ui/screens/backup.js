// Backup & data: JSON backup/restore, CSV exports, demo data, reset.
import { h, mount, toast, showError, confirmDialog, shareOrDownload, pickFile, sheet, field } from '../dom.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { store, refresh, loadSettings, setSetting } from '../store.js';
import { exportAll, importAll, validateBackup, backupFileName, markBackedUp, resetBusinessData, salesCsv, purchasesCsv, inventoryCsv } from '../../app/backup.js';
import { seedDemo } from '../../app/seed.js';
import { formatDateTime, rangeFor, dayKey } from '../../core/dates.js';
import { setLang } from '../i18n.js';

export async function render(root, { params, go }) {
  const info = h('div', { class: 'card' });
  const drawInfo = () => {
    const last = store.settings.lastBackupAt;
    mount(info,
      h('h2', {}, t('lastBackup')),
      h('div', { class: last ? '' : 'neg bold' }, last ? formatDateTime(last) : t('never')),
      h('p', { class: 'small muted' }, t('backupAdvice')));
  };

  async function doBackup() {
    try {
      const data = await exportAll();
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const r = await shareOrDownload(blob, backupFileName(), t('backup'));
      if (r === 'cancelled') return;
      await markBackedUp();
      await loadSettings();
      drawInfo();
      toast(r === 'shared' ? t('backupShared') : t('backupDownloaded'), 'ok');
    } catch (e) { showError(e); }
  }

  async function doRestore() {
    const file = await pickFile('.json,application/json');
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const summary = validateBackup(data);
      const ok = await confirmDialog({
        title: t('restoreQ'),
        message: `${t('backupFrom')} ${summary.exportedAt ? formatDateTime(summary.exportedAt) : '?'}\n${summary.products} ${t('products')} · ${summary.sales} ${t('bills')} · ${summary.customers} ${t('customers')}\n\n${t('restoreWarning')}`,
        okText: t('restore'), danger: true,
      });
      if (!ok) return;
      await importAll(data);
      await loadSettings();
      setLang(store.settings.lang ?? 'en');
      await refresh();
      toast(t('restored'), 'ok');
      go('sale');
    } catch (e) {
      showError(e instanceof SyntaxError ? new Error(t('notABackup')) : e);
    }
  }

  async function exportCsv(kind) {
    let range = null;
    if (kind !== 'inventory') {
      range = await sheet((close) => {
        const from = h('input', { class: 'input', type: 'date', value: dayKey(rangeFor('month').from) });
        const to = h('input', { class: 'input', type: 'date', value: dayKey(Date.now()) });
        return h('div', {}, h('h3', {}, t(kind === 'sales' ? 'exportSales' : 'exportPurchases')),
          h('div', { class: 'grid2' }, field(t('from'), from), field(t('to'), to)),
          h('div', { class: 'actions' }, h('button', { class: 'btn soft', onclick: () => close(null) }, t('cancel')),
            h('button', { class: 'btn primary', onclick: () => { try { close(rangeFor('custom', Date.now(), { from: from.value, to: to.value })); } catch (e) { toast(e.message, 'error'); } } }, t('export'))));
      });
      if (!range) return;
    }
    try {
      const csv = kind === 'sales' ? await salesCsv(range.from, range.to) : kind === 'purchases' ? await purchasesCsv(range.from, range.to) : await inventoryCsv();
      await shareOrDownload(new Blob(['﻿', csv], { type: 'text/csv' }), `${kind}-${dayKey(Date.now())}.csv`, kind);
    } catch (e) { showError(e); }
  }

  async function clearDemo() {
    if (!(await confirmDialog({ title: t('clearDemoQ'), message: t('clearDemoText'), okText: t('clearDemo'), danger: true }))) return;
    await resetBusinessData();
    await loadSettings();
    await refresh();
    toast(t('demoCleared'), 'ok');
    go('sale');
  }

  async function resetAll() {
    if (!(await confirmDialog({ title: t('resetQ'), message: t('resetText'), okText: t('resetAll'), danger: true }))) return;
    if (!(await confirmDialog({ title: t('areYouSure'), message: t('cannotUndo'), okText: t('resetAll'), danger: true }))) return;
    await resetBusinessData();
    await loadSettings();
    await refresh();
    toast(t('dataErased'), 'ok');
    go('sale');
  }

  async function loadDemo() {
    if (store.products.length && !(await confirmDialog({ title: t('loadDemoQ'), message: t('loadDemoText'), okText: t('loadDemo') }))) return;
    const progress = h('div', { class: 'big-number', style: 'text-align:center' }, '0%');
    let closeIt;
    const p = sheet((c) => { closeIt = c; return h('div', { style: 'text-align:center' }, h('h3', {}, t('loadingDemo')), progress); }, { dismissible: false });
    try {
      await resetBusinessData();
      await seedDemo({ onProgress: (x) => { progress.textContent = `${x}%`; } });
      await loadSettings();
      await refresh();
    } catch (e) { showError(e); }
    closeIt();
    await p;
    go('sale');
  }

  drawInfo();
  mount(root,
    store.settings.demo ? h('div', { class: 'banner info' }, h('span', {}, t('demoBanner')), h('button', { class: 'btn sm danger', onclick: clearDemo }, t('clearDemo'))) : null,
    info,
    h('div', { class: 'stack' },
      h('button', { class: 'btn primary block', html: icon.backup, onclick: doBackup }, h('span', {}, t('backupNow'))),
      h('button', { class: 'btn block', html: icon.upload, onclick: doRestore }, h('span', {}, t('restoreBackup')))),
    h('div', { class: 'section-title' }, t('exportCsv')),
    h('div', { class: 'stack' },
      h('button', { class: 'btn soft block', onclick: () => exportCsv('sales') }, t('exportSales')),
      h('button', { class: 'btn soft block', onclick: () => exportCsv('purchases') }, t('exportPurchases')),
      h('button', { class: 'btn soft block', onclick: () => exportCsv('inventory') }, t('exportInventory'))),
    h('div', { class: 'section-title' }, t('demoAndReset')),
    h('div', { class: 'stack' },
      store.settings.demo ? h('button', { class: 'btn block danger', onclick: clearDemo }, t('clearDemo')) : h('button', { class: 'btn soft block', onclick: loadDemo }, t('loadDemo')),
      h('button', { class: 'btn ghost block', style: 'color:var(--danger)', onclick: resetAll }, t('resetAll'))));

  if (params.clearDemo) {
    history.replaceState(null, '', '#/backup');
    clearDemo();
  }
}
