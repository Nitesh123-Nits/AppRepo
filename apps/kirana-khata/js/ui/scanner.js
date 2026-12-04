// Barcode scanning.
// - Android app: Google ML Kit's native scanner screen (fast, works in poor light, no camera
//   permission needed: Google Play services shows the camera). The scanner module downloads once.
// - Web/PWA: the browser's BarcodeDetector camera view, then typing the code as a last resort.

import { h, toast } from './dom.js';
import { t } from './i18n.js';

export const canScan = () => 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;

const mlkit = () => (window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.BarcodeScanner : null);
const INSTALL = { COMPLETED: 4, CANCELED: 3, FAILED: 5 };

/** Make sure Google's scanner module is on the phone (first use downloads it, ~1 MB). */
async function ensureGoogleScanner(B) {
  const { available } = await B.isGoogleBarcodeScannerModuleAvailable();
  if (available) return;
  toast(t('scannerDownloading'));
  await new Promise((resolve, reject) => {
    let handle;
    const done = (fn, arg) => { handle?.remove?.(); clearTimeout(timer); fn(arg); };
    const timer = setTimeout(() => done(reject, new Error(t('scannerDownloadSlow'))), 90000);
    Promise.resolve(B.addListener('googleBarcodeScannerModuleInstallProgress', (e) => {
      if (e.state === INSTALL.COMPLETED) done(resolve);
      else if (e.state === INSTALL.CANCELED || e.state === INSTALL.FAILED) done(reject, new Error(t('scannerDownloadFailed')));
    })).then((h2) => { handle = h2; });
    B.installGoogleBarcodeScannerModule().catch((err) => done(reject, err));
  });
}

/** Native ML Kit scan. Returns the code, null if cancelled, or undefined if native scanning isn't possible. */
async function scanNative() {
  const B = mlkit();
  if (!B) return undefined;
  try {
    const { supported } = await B.isSupported();
    if (!supported) return undefined;
    await ensureGoogleScanner(B);
    const { barcodes } = await B.scan();
    return barcodes?.[0]?.rawValue ?? null;
  } catch (e) {
    if (/cancel/i.test(String(e?.message ?? e))) return null;
    console.warn('Native scanner unavailable, using camera view', e);
    return undefined;
  }
}

/** Scan a barcode. Resolves with the code, or null if cancelled. */
export async function scanBarcode() {
  const native = await scanNative();
  if (native !== undefined) return native;
  return scanInBrowser();
}

/** Opens a full-screen camera view. Resolves with the code, or null if cancelled. */
function scanInBrowser() {
  return new Promise(async (resolve) => {
    if (!canScan()) {
      const typed = prompt(t('scanNotSupported'));
      resolve(typed ? typed.trim() : null);
      return;
    }
    let stream;
    let stopped = false;
    const video = h('video', { playsinline: true, muted: true, autoplay: true });
    const msg = h('div', { class: 'msg' }, t('pointCamera'));
    const stop = (value) => {
      if (stopped) return;
      stopped = true;
      stream?.getTracks().forEach((tr) => tr.stop());
      view.remove();
      window.removeEventListener('popstate', onBack);
      resolve(value);
    };
    const onBack = () => stop(null);
    const view = h('div', { class: 'scanner' }, video, h('div', { class: 'frame' }), msg,
      h('div', { class: 'bar' },
        h('button', { class: 'btn soft block', onclick: () => stop(null) }, t('cancel')),
        h('button', { class: 'btn soft block', onclick: () => {
          const typed = prompt(t('typeBarcode'));
          if (typed) stop(typed.trim());
        } }, t('typeCode'))));
    document.body.append(view);
    window.addEventListener('popstate', onBack);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      video.srcObject = stream;
      await video.play();
      const formats = await window.BarcodeDetector.getSupportedFormats?.() ?? undefined;
      const detector = new window.BarcodeDetector(formats ? { formats } : undefined);
      const tick = async () => {
        if (stopped) return;
        try {
          const codes = await detector.detect(video);
          if (codes.length) {
            navigator.vibrate?.(60);
            stop(codes[0].rawValue);
            return;
          }
        } catch { /* frame not ready */ }
        setTimeout(tick, 180);
      };
      tick();
    } catch (e) {
      msg.textContent = t('cameraBlocked');
    }
  });
}
