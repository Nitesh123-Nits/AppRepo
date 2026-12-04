// Backup & data: automatic and manual backups (phone folder / Google Drive), history, restore,
// CSV exports, demo data, reset.
import { confirmCritical } from '../pin.js';
import { h, mount, toast, showError, confirmDialog, shareOrDownload, pickFile, sheet, field, downloadBlob, seg, IS_NATIVE } from '../dom.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { store, refresh, loadSettings, setSetting } from '../store.js';
import { resetBusinessData, salesCsv, purchasesCsv, inventoryCsv } from '../../app/backup.js';
import { runBackup, backupLog, readBackup, parseBackup, restore, markDownloaded } from '../../app/backups.js';
import { seedDemo } from '../../app/seed.js';
import { formatDateTime, rangeFor, dayKey } from '../../core/dates.js';
import { humanSize } from '../../core/backup-plan.js';
import { setLang } from '../i18n.js';
import { deviceStorage } from '../device-storage.js';
import { driveConfigured, driveConnected, connectDrive, disconnectDrive, ensureDriveToken, driveAdapter } from '../google-drive.js';
import { backupSchedule } from '../auto-backup.js';

export async function render(root, { params, go }) {
  const statusBox = h('div', { class: 'card' });
  const autoBox = h('div', { class: 'card' });
  const driveBox = h('div');
  const historyBox = h('div');
  let log = await backupLog();

  const where = (e) => [
    e.device?.ok ? `📱 ${t('phoneFolder')}` : null,
    e.drive?.ok ? '☁️ Google Drive' : e.drive && !e.drive.ok ? `⚠️ Drive: ${e.drive.needsSignIn ? t('signInNeeded') : t('failed')}` : null,
    e.download?.ok ? `⬇️ ${t('downloaded')}` : null,
  ].filter(Boolean).join(' · ') || `⚠️ ${t('notSaved')}`;

  function drawStatus() {
    const last = log.find((e) => e.device?.ok || e.drive?.ok || e.download?.ok);
    mount(statusBox,
      h('h2', {}, t('lastBackup')),
      last ? h('div', {}, h('div', { class: 'big-number', style: 'font-size:22px' }, formatDateTime(last.at)), h('div', { class: 'small muted' }, where(last)))
        : h('div', { class: 'neg bold' }, t('never')),
      h('button', { class: 'btn primary block', style: 'margin-top:12px', html: icon.backup, onclick: backupNow }, h('span', {}, t('backupNow'))),
      h('p', { class: 'small muted', style: 'margin:8px 0 0' }, deviceStorage.available()
        ? `${t('savedInFolder')} ${deviceStorage.folderLabel}${driveConnected() ? ' + Google Drive' : ''}`
        : driveConnected() ? t('savedToDriveAndDownloads') : t('savedToDownloads')));
  }

  function drawAuto() {
    const keep = store.settings.backupKeep ?? 30;
    const canAuto = deviceStorage.available() || driveConnected();
    mount(autoBox,
      h('h2', {}, t('automaticBackup')),
      seg([['off', t('off')], ['daily', t('daily')], ['weekly', t('weekly')]], backupSchedule(), async (v) => { await setSetting('autoBackup', v); drawAuto(); }),
      h('div', { class: 'small muted', style: 'margin:8px 0' }, canAuto
        ? (backupSchedule() === 'off' ? t('autoOffText') : t('autoOnText'))
        : t('autoNeedsDrive')),
      h('div', { class: 'field', style: 'margin:0' }, h('span', {}, t('keepAutoBackups')),
        h('div', { class: 'chips' }, [7, 30, 90].map((n) => h('button', { class: 'chip', 'aria-pressed': String(n === keep), onclick: async () => { await setSetting('backupKeep', n); drawAuto(); } }, `${n}`)))));
  }

  function drawDrive() {
    if (IS_NATIVE) {
      mount(driveBox, h('div', { class: 'card' },
        h('h2', {}, 'Google Drive'),
        h('p', { class: 'small muted', style: 'margin-top:0' }, t('driveInAppText')),
        h('button', { class: 'btn block', html: icon.share, disabled: !log.some((e) => e.device?.ok), onclick: async () => {
          const latest = log.find((e) => e.device?.ok);
          try { await deviceStorage.share(latest.fileName); } catch (e) { showError(e); }
        } }, h('span', {}, t('saveLatestToDrive')))));
      return;
    }
    if (!driveConfigured()) { mount(driveBox); return; }
    mount(driveBox, h('div', { class: 'card' },
      h('h2', {}, 'Google Drive'),
      driveConnected()
        ? h('div', {},
          h('div', { class: 'bold pos' }, `✓ ${t('connected')}${store.settings.driveEmail ? ` · ${store.settings.driveEmail}` : ''}`),
          h('p', { class: 'small muted' }, t('driveFolderText')),
          h('button', { class: 'btn soft block', onclick: async () => {
            if (!(await confirmDialog({ title: t('disconnectDriveQ'), message: t('disconnectDriveText'), okText: t('disconnect') }))) return;
            if (!(await confirmCritical(t('disconnect')))) return;
            await disconnectDrive(); drawDrive(); drawAuto(); drawStatus();
          } }, t('disconnect')))
        : h('div', {},
          h('p', { class: 'small muted', style: 'margin-top:0' }, t('connectDriveText')),
          h('button', { class: 'btn primary block', onclick: async () => {
            try { const email = await connectDrive(); toast(`${t('driveConnectedToast')}${email ? ` · ${email}` : ''}`, 'ok'); drawDrive(); drawAuto(); drawStatus(); } catch (e) { showError(e); }
          } }, t('connectDrive')))));
  }

  function drawHistory() {
    mount(historyBox,
      h('div', { class: 'section-title' }, `${t('backupHistory')} · ${log.length}`),
      log.length ? h('div', { class: 'list' }, log.map((e) => h('button', { class: 'item', onclick: () => entrySheet(e) },
        h('div', { class: 'grow' },
          h('div', { class: 'title' }, formatDateTime(e.at), h('span', { class: `badge ${e.trigger === 'auto' ? '' : 'ok'}`, style: 'margin-left:6px' }, e.trigger === 'auto' ? t('auto') : t('manual'))),
          h('div', { class: 'tiny muted ellipsis' }, e.fileName),
          h('div', { class: 'tiny' }, where(e))),
        h('div', { class: 'end tiny muted' }, humanSize(e.bytes), h('div', {}, `${e.counts?.bills ?? 0} ${t('bills')}`)))))
        : h('div', { class: 'card empty' }, t('noBackupsYet')));
  }

  async function reloadAll() {
    await loadSettings();
    log = await backupLog();
    drawStatus(); drawAuto(); drawDrive(); drawHistory();
  }

  let busy = false;
  async function backupNow() {
    if (busy) return;
    busy = true;
    try {
      if (driveConnected()) { try { await ensureDriveToken(); } catch (e) { toast(`Drive: ${e.message}`, 'error'); } }
      const { entry, text } = await runBackup({ trigger: 'manual', device: deviceStorage, drive: driveAdapter({ interactive: true }), keep: store.settings.backupKeep ?? 30 });
      let final = entry;
      if (!deviceStorage.available()) {
        downloadBlob(new Blob([text], { type: 'application/json' }), entry.fileName);
        final = await markDownloaded(entry);
      }
      await reloadAll();
      const ok = final.device?.ok || final.drive?.ok || final.download?.ok;
      toast(ok ? `✓ ${t('backupSaved')} · ${where(final)}` : t('backupFailed'), ok ? 'ok' : 'error');
    } catch (e) { showError(e); } finally { busy = false; }
  }

  async function confirmAndRestore(text) {
    let parsed;
    try { parsed = parseBackup(text); } catch (e) { showError(e instanceof SyntaxError ? new Error(t('notABackup')) : e); return; }
    const { summary, data } = parsed;
    const ok = await confirmDialog({
      title: t('restoreQ'),
      message: `${t('backupFrom')} ${summary.exportedAt ? formatDateTime(summary.exportedAt) : '?'}\n${summary.products} ${t('products')} · ${summary.sales} ${t('bills')} · ${summary.customers} ${t('customers')}\n\n${t('restoreWarning')}`,
      okText: t('restore'), danger: true,
    });
    if (!ok || !(await confirmCritical(t('restore')))) return;
    try {
      await restore(data);
      await loadSettings();
      setLang(store.settings.lang ?? 'en');
      await refresh();
      toast(t('restored'), 'ok');
      go('sale');
    } catch (e) { showError(e); }
  }

  async function entrySheet(e) {
    const action = await sheet((close) => h('div', {},
      h('h3', {}, formatDateTime(e.at)),
      h('div', { class: 'card' },
        h('div', { class: 'kv' }, h('span', {}, t('fileName')), h('span', { class: 'v small', style: 'word-break:break-all;text-align:right' }, e.fileName)),
        h('div', { class: 'kv' }, h('span', {}, t('size')), h('span', { class: 'v' }, humanSize(e.bytes))),
        h('div', { class: 'kv' }, h('span', {}, t('contains')), h('span', { class: 'v small' }, `${e.counts?.products ?? 0} ${t('products')} · ${e.counts?.bills ?? 0} ${t('bills')} · ${e.counts?.customers ?? 0} ${t('customers')}`)),
        h('div', { class: 'kv' }, h('span', {}, t('savedTo')), h('span', { class: 'v small', style: 'text-align:right' }, where(e))),
        e.device?.path ? h('div', { class: 'tiny muted', style: 'word-break:break-all;margin-top:6px' }, e.device.path) : null,
        e.drive && !e.drive.ok ? h('div', { class: 'tiny neg', style: 'margin-top:6px' }, e.drive.error) : null),
      h('div', { class: 'stack' },
        h('button', { class: 'btn danger block', onclick: () => close('restore') }, t('restoreThisBackup')),
        e.device?.ok ? h('button', { class: 'btn block', html: icon.share, onclick: () => close('share') }, h('span', {}, t('shareFile'))) : null,
        h('button', { class: 'btn soft block', onclick: () => close(null) }, t('close')))));
    if (action === 'share') { try { await deviceStorage.share(e.fileName); } catch (err) { showError(err); } }
    if (action === 'restore') {
      try {
        if (driveConnected() && e.drive?.ok && !e.device?.ok) await ensureDriveToken();
        const text = await readBackup(e, { device: deviceStorage, drive: driveAdapter({ interactive: true }) });
        await confirmAndRestore(text);
      } catch (err) { showError(err); }
    }
  }

  async function doRestoreFromFile() {
    const file = await pickFile('.json,application/json');
    if (file) await confirmAndRestore(await file.text());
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
    if (!(await confirmCritical(t('clearDemo')))) return;
    await resetBusinessData();
    await loadSettings();
    await refresh();
    toast(t('demoCleared'), 'ok');
    go('sale');
  }

  async function resetAll() {
    if (!(await confirmDialog({ title: t('resetQ'), message: t('resetText'), okText: t('resetAll'), danger: true }))) return;
    if (!(await confirmDialog({ title: t('areYouSure'), message: t('cannotUndo'), okText: t('resetAll'), danger: true }))) return;
    if (!(await confirmCritical(t('resetAll')))) return;
    await resetBusinessData();
    await loadSettings();
    await refresh();
    toast(t('dataErased'), 'ok');
    go('sale');
  }

  async function loadDemo() {
    if (store.products.length && !(await confirmDialog({ title: t('loadDemoQ'), message: t('loadDemoText'), okText: t('loadDemo') }))) return;
    if (store.products.length && !(await confirmCritical(t('loadDemo')))) return;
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

  mount(root,
    store.settings.demo ? h('div', { class: 'banner info' }, h('span', {}, t('demoBanner')), h('button', { class: 'btn sm danger', onclick: clearDemo }, t('clearDemo'))) : null,
    statusBox,
    autoBox,
    driveBox,
    historyBox,
    h('button', { class: 'btn block', html: icon.upload, style: 'margin-top:4px', onclick: doRestoreFromFile }, h('span', {}, t('restoreFromFile'))),
    h('p', { class: 'tiny muted', style: 'margin:6px 4px 0' }, t('restoreFromFileHint')),
    h('div', { class: 'section-title' }, t('exportCsv')),
    h('div', { class: 'stack' },
      h('button', { class: 'btn soft block', onclick: () => exportCsv('sales') }, t('exportSales')),
      h('button', { class: 'btn soft block', onclick: () => exportCsv('purchases') }, t('exportPurchases')),
      h('button', { class: 'btn soft block', onclick: () => exportCsv('inventory') }, t('exportInventory'))),
    h('div', { class: 'section-title' }, t('demoAndReset')),
    h('div', { class: 'stack' },
      store.settings.demo ? h('button', { class: 'btn block danger', onclick: clearDemo }, t('clearDemo')) : h('button', { class: 'btn soft block', onclick: loadDemo }, t('loadDemo')),
      h('button', { class: 'btn ghost block', style: 'color:var(--danger)', onclick: resetAll }, t('resetAll'))));
  drawStatus(); drawAuto(); drawDrive(); drawHistory();

  if (params.clearDemo) {
    history.replaceState(null, '', '#/backup');
    clearDemo();
  }
}
