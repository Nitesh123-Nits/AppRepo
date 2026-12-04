// Camera barcode scanning with the browser's built-in BarcodeDetector (Chrome on Android).
// No extra library, so it works offline. Falls back to typing the code.

import { h } from './dom.js';
import { t } from './i18n.js';

export const canScan = () => 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;

/** Opens a full-screen camera view. Resolves with the code, or null if cancelled. */
export function scanBarcode() {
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
