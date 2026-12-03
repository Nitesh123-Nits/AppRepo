// nk Suite desktop shell (Windows / macOS / Linux)
const { app, BrowserWindow, Menu, protocol, net, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = app.isPackaged ? path.join(process.resourcesPath, 'www') : path.join(__dirname, '..', 'www');
const APPS = [['Today', 'today/index.html'], ['Ledger', 'ledger/index.html'], ['Prod Diary', 'prod-diary/index.html'],
  ['Wealth OS', 'wealth-os/index.html'], ['Store Admin', 'storefront/admin.html'], ['Storefront (public)', 'storefront/index.html']];

// One privileged origin (app://suite) => localStorage is shared, so the apps can read each other's data.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();
let win;

function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 860, minWidth: 380, minHeight: 560, title: 'nk Suite', backgroundColor: '#0a0c11',
    autoHideMenuBar: process.platform !== 'darwin', show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true },
  });
  win.webContents.setUserAgent(win.webContents.getUserAgent() + ' nkSuite');
  // Anything outside the bundled apps opens in the system browser / mail client.
  win.webContents.setWindowOpenHandler(({ url }) => { if (!url.startsWith('app://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); shell.openExternal(url); } });
  win.once('ready-to-show', () => win.show());
  win.loadURL('app://suite/today/index.html');
}

function buildMenu() {
  const go = p => () => win && win.loadURL('app://suite/' + p);
  const template = [
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'Apps', submenu: APPS.map(([label, p], i) => ({ label, accelerator: `CmdOrCtrl+${i + 1}`, click: go(p) })) },
    { label: 'Navigate', submenu: [
      { label: 'Back', accelerator: process.platform === 'darwin' ? 'Cmd+[' : 'Alt+Left', click: () => win?.webContents.navigationHistory.goBack() },
      { label: 'Forward', accelerator: process.platform === 'darwin' ? 'Cmd+]' : 'Alt+Right', click: () => win?.webContents.navigationHistory.goForward() },
      { type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' } ] },
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  protocol.handle('app', async req => {
    let pathname = decodeURIComponent(new URL(req.url).pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const file = path.normalize(path.join(ROOT, pathname));
    if (!file.startsWith(ROOT)) return new Response('Forbidden', { status: 403 });
    try { return await net.fetch(pathToFileURL(file).toString()); }
    catch { return new Response('Not found', { status: 404 }); }
  });
  buildMenu();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
