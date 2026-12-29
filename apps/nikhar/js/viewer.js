// The before/after canvas: pan, pinch, wheel zoom and a draggable divider. Only visible pixels are drawn and adjusted.
(() => {
  const C = NikharCore, $ = id => document.getElementById(id), stage = $("stage"), cv = $("view"), ctx = cv.getContext("2d", { willReadFrequently: true });
  let before = null, after = null, small = null, W = 1, H = 1; // W x H: the picture's size in result pixels
  let zoom = 1, cx = 0, cy = 0, fitted = true, split = 0.5, tune = {}, reach = 1, whole = false, raf = 0;
  const size = () => stage.getBoundingClientRect(), fit = () => { const r = size(); return Math.min(r.width / W, r.height / H); };
  const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
  const redraw = () => { raf ||= requestAnimationFrame(() => { raf = 0; draw(); }); };

  function clamp() {
    const f = fit(), r = size(); if (fitted) zoom = f; zoom = Math.min(Math.max(zoom, f), Math.max(4, f * 8));
    const mx = Math.min(W / 2, r.width / 2 / zoom), my = Math.min(H / 2, r.height / 2 / zoom);
    cx = Math.min(W - mx, Math.max(mx, cx)); cy = Math.min(H - my, Math.max(my, cy));
  }
  function draw() {
    if (!before) return;
    const r = size(), d = Math.min(2, devicePixelRatio || 1), vw = Math.round(r.width * d), vh = Math.round(r.height * d);
    if (cv.width !== vw || cv.height !== vh) { cv.width = vw; cv.height = vh; }
    clamp();
    const z = zoom * d, left = vw / 2 - cx * z, top = vh / 2 - cy * z;
    const x0 = Math.max(0, left), y0 = Math.max(0, top), x1 = Math.min(vw, left + W * z), y1 = Math.min(vh, top + H * z);
    const put = (img, a, b) => { // draws screen columns a..b
      if (b - a < 0.5) return; const kx = img.width / W / z, ky = img.height / H / z;
      ctx.drawImage(img, (a - left) * kx, (y0 - top) * ky, (b - a) * kx, (y1 - y0) * ky, a, y0, b - a, y1 - y0);
    };
    ctx.clearRect(0, 0, vw, vh); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    const line = whole ? x0 : Math.min(x1, Math.max(x0, split * vw));
    if (!after) return put(before, x0, x1);
    put(before, x0, whole ? x1 : line); // while enhancing, finished tiles appear on top of the original
    if (!whole) ctx.clearRect(line, y0, x1 - line, y1 - y0);
    put(small && z * W < small.width * 1.2 ? small : after, line, x1);
    if (!C.plain(tune)) {
      const a = Math.floor(line), b = Math.floor(y0), w = Math.ceil(x1) - a, h = Math.ceil(y1) - b;
      if (w > 0 && h > 0) { const p = ctx.getImageData(a, b, w, h); ctx.putImageData(new ImageData(C.adjust(p.data, w, h, { ...tune, radius: reach * z }), w, h), a, b); }
    }
  }
  function setSplit(v) { split = Math.min(1, Math.max(0, v)); $("split").style.setProperty("--at", split * 100 + "%"); $("splitRange").value = split * 100; $("tagBefore").style.opacity = split < 0.2 ? 0 : 1; $("tagAfter").style.opacity = split > 0.8 ? 0 : 1; redraw(); }
  function zoomAt(k, px, py) {
    const r = size(), ox = (px ?? r.width / 2) - r.width / 2, oy = (py ?? r.height / 2) - r.height / 2, was = zoom;
    fitted = false; zoom *= k; clamp(); if (zoom <= fit() * 1.001) fitted = true;
    cx += ox / was - ox / zoom; cy += oy / was - oy / zoom; stage.classList.toggle("pan", !fitted); redraw();
  }

  const fingers = new Map(); let gap = 0, moved = 0, tapped = 0;
  const at = e => { const r = size(); return [e.clientX - r.left, e.clientY - r.top]; };
  stage.addEventListener("pointerdown", e => { if (e.target.closest("#split i, #zoom")) return; stage.setPointerCapture(e.pointerId); fingers.set(e.pointerId, at(e)); gap = 0; if (fingers.size === 1) moved = 0; });
  stage.addEventListener("pointermove", e => {
    const was = fingers.get(e.pointerId); if (!was || !before) return; const now = at(e); fingers.set(e.pointerId, now);
    const n = fingers.size; cx -= (now[0] - was[0]) / zoom / n; cy -= (now[1] - was[1]) / zoom / n; moved += Math.hypot(now[0] - was[0], now[1] - was[1]);
    if (n === 2) { const [a, b] = [...fingers.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoomAt(g / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = g; }
    redraw();
  });
  const up = e => { const p = fingers.get(e.pointerId); fingers.delete(e.pointerId); gap = 0; if (!p || e.type !== "pointerup" || moved > 8) return; const t = e.timeStamp; if (t - tapped < 320) { fitted ? zoomAt(Math.max(2.5, 1 / zoom), ...p) : reset(); tapped = 0; } else tapped = t; };
  stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
  stage.addEventListener("wheel", e => { if (document.body.dataset.view !== "work") return; e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), ...at(e)); }, { passive: false });
  const knob = document.querySelector("#split i");
  knob.addEventListener("pointerdown", e => { knob.setPointerCapture(e.pointerId); e.preventDefault(); });
  knob.addEventListener("pointermove", e => { if (knob.hasPointerCapture(e.pointerId)) setSplit(at(e)[0] / size().width); });
  $("splitRange").addEventListener("input", e => setSplit(e.target.value / 100));
  $("zoomIn").onclick = () => zoomAt(1.6); $("zoomOut").onclick = () => zoomAt(1 / 1.6);
  const reset = () => { fitted = true; stage.classList.remove("pan"); redraw(); }; $("zoomFit").onclick = reset;
  new ResizeObserver(redraw).observe(stage);

  window.NikharViewer = {
    show(b, a, w, h) { before = b; after = a; small = null; W = w; H = h; cx = W / 2; cy = H / 2; whole = false; tune = {}; reset(); },
    /** Starts showing an empty result that fills up tile by tile. Keeps the zoom when only the size changes. */
    begin(b, a) {
      const k = a.width / W; zoom /= k; cx *= k; cy *= k; before = b; after = a; W = a.width; H = a.height; whole = true; tune = {};
      const s = Math.min(1, 2000 / Math.max(W, H)); small = s < 0.7 ? canvas(Math.round(W * s), Math.round(H * s)) : null; redraw();
    },
    tile(t) { if (small) { const k = small.width / W, q = small.height / H, c = small.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(after, t.x, t.y, t.w, t.h, t.x * k, t.y * q, t.w * k, t.h * q); } redraw(); },
    finish() { whole = false; if (small) { const c = small.getContext("2d"); c.clearRect(0, 0, small.width, small.height); c.imageSmoothingQuality = "high"; c.drawImage(after, 0, 0, small.width, small.height); } setSplit(0.5); },
    tune(o, r) { tune = o; reach = r; redraw(); }, reset, redraw,
  };
  setSplit(0.5);
})();
