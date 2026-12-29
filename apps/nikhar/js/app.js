(() => {
  const C = NikharCore, E = NikharEngine, V = NikharViewer, $ = id => document.getElementById(id), body = document.body;
  const native = E.native, phone = !!native || /Android|iPhone|iPad/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
  // Browsers fail quietly on canvases that are too large, so results are capped: iOS at its own limit, other phones by memory.
  const CAP = /iPhone|iPad|Mac(?=.*Safari)(?!.*Chrome)/.test(navigator.userAgent) ? 16.7e6 : phone ? 24e6 : 64e6;
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }, ctx = c => c.getContext("2d", { willReadFrequently: true });
  let src = null, result = null, job = null, opts = null, made = null, lut = null, lock = null, format = "jpg", touched = false; // src: { canvas, name, alpha }

  let hush; const toast = (t, ms = 3500) => { $("toast").textContent = t; $("toast").classList.add("on"); clearTimeout(hush); hush = setTimeout(() => $("toast").classList.remove("on"), ms); };
  const px = (w, h) => `${w.toLocaleString("en-IN")} × ${h.toLocaleString("en-IN")}`;
  const say = (a, b) => { $("headline").textContent = a; $("sub").textContent = b; };
  const state = s => { body.dataset.state = s; };
  const planFor = o => C.plan(src.canvas.width, src.canvas.height, { ...o, cap: CAP });
  const yieldNow = () => new Promise(r => setTimeout(r));

  // ---- opening a photo
  async function open(file) {
    if (!file) return; touched = true;
    if (file.type && !file.type.startsWith("image/")) return toast("That isn't a picture. Choose a JPEG, PNG or WebP photo.");
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { return toast(/heic|heif/i.test(file.type + file.name) ? "This browser can't open HEIC photos. Save it as JPEG and try again." : "This file couldn't be opened. Try a JPEG, PNG or WebP photo.", 6000); }
    job?.abort();
    const s = Math.min(1, Math.sqrt(CAP / (bmp.width * bmp.height))), c = canvas(Math.max(1, Math.round(bmp.width * s)), Math.max(1, Math.round(bmp.height * s))), g = ctx(c);
    g.imageSmoothingQuality = "high"; g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    src = { canvas: c, name: file.name, alpha: !/jpe?g/i.test(file.type) && seeThrough(c) }; result = null; made = null;
    opts = C.defaults(c.width, c.height); format = src.alpha ? "png" : "jpg";
    if (body.dataset.view !== "work") history.pushState({ work: 1 }, ""); body.dataset.view = "work";
    V.show(c, null, c.width, c.height); body.classList.add("nosplit"); $("panel").scrollTop = 0; controls(); run();
  }
  function seeThrough(c) { const t = canvas(200, 200), g = ctx(t); g.drawImage(c, 0, 0, 200, 200); const d = g.getImageData(0, 0, 200, 200).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true; return false; }

  // ---- options
  function controls() {
    $("scale").innerHTML = [1, 2, 4].map(s => { const p = planFor({ ...opts, scale: s }); return `<label><input type="radio" name="scale" value="${s}" ${s > 1 && planFor({ ...opts, scale: s / 2 }).capped ? "disabled" : ""}><span>${s === 1 ? "Same size" : s + "× larger"}<small>${px(p.w, p.h)}</small></span></label>`; }).join("");
    const tick = (n, v) => { const e = document.querySelector(`input[name=${n}][value="${v}"]`); if (e) e.checked = true; };
    tick("scale", opts.scale); tick("look", opts.look); tick("speed", opts.fast ? "fast" : "best"); tick("format", format);
    $("speedSet").hidden = !planFor(opts).canFast;
  }
  const key = o => { const p = planFor(o); return [p.mw, p.w, o.look].join(); };
  document.querySelector(".work").addEventListener("change", e => {
    const { name, value } = e.target;
    if (name === "format") { format = value; return; }
    if (name === "scale") opts.scale = +value; else if (name === "look") opts.look = value; else if (name === "speed") opts.fast = value === "fast"; else return;
    controls(); document.querySelector(`input[name=${name}][value="${value}"]`)?.focus({ preventScroll: true });
    if (!result) run(); else if (key(opts) === key(made)) finished(); else { const p = planFor(opts); state("redo"); say("Settings changed", `New size: ${px(p.w, p.h)}`); }
  });
  $("redo").onclick = () => run(); $("undo").onclick = () => { opts = { ...made }; controls(); finished(); };

  // ---- enhancing
  const awake = async on => { try { if (native) await native.awake({ on }); else if (on) lock = await navigator.wakeLock?.request("screen"); else { await lock?.release(); lock = null; } } catch { /* the screen may sleep; the work continues */ } };
  async function run() {
    job?.abort(); const me = job = new AbortController(), p = planFor(opts), using = { ...opts }, old = result && { result, made };
    const out = canvas(p.w, p.h), g = ctx(out);
    if (!g) return toast("There isn't enough memory for that size. Choose a smaller one.");
    state("busy"); body.classList.add("nosplit"); say("Enhancing your photo", "Getting ready"); bar(0); awake(true);
    try {
      const m = canvas(p.mw, p.mh), mg = ctx(m); if (src.alpha) { mg.fillStyle = "#fff"; mg.fillRect(0, 0, p.mw, p.mh); }
      mg.imageSmoothingQuality = "high"; mg.drawImage(src.canvas, 0, 0, p.mw, p.mh);
      const rgba = mg.getImageData(0, 0, p.mw, p.mh).data; m.width = 0;
      result = null; V.begin(src.canvas, out); await yieldNow();
      const info = await E.enhance({ rgba, plan: p, look: using.look, signal: me.signal, onTile: t => { g.putImageData(new ImageData(t.data, t.w, t.h), t.x, t.y); V.tile(t); bar(t.done); $("sub").textContent = `${Math.round(t.done * 100)}%` + (t.left ? `, ${C.timeLeft(t.left)}` : ""); } });
      if (src.alpha) { g.globalCompositeOperation = "destination-in"; g.imageSmoothingQuality = "high"; g.drawImage(src.canvas, 0, 0, p.w, p.h); g.globalCompositeOperation = "source-over"; }
      result = out; made = using; body.dataset.engine = info; measure(); V.finish(); body.classList.remove("nosplit"); finished();
    } catch (err) {
      if (job !== me) return; // a newer photo or run took over
      if (old) { ({ result, made } = old); opts = { ...made }; controls(); V.begin(src.canvas, result); V.finish(); body.classList.remove("nosplit"); finished(); }
      else { V.show(src.canvas, null, src.canvas.width, src.canvas.height); state("redo"); $("undo").hidden = true; say(me.signal.aborted ? "Stopped" : "That didn't work", me.signal.aborted ? "Change the settings or start again" : "Try a smaller size, or start again"); }
      if (!me.signal.aborted) { console.warn(err); toast(/download|fetch|import/i.test(err.message) ? "The enhancer didn't download. Check your connection and try again." : "The photo couldn't be enhanced at this size. Try a smaller one.", 6000); }
    } finally { if (job === me) { job = null; awake(false); } }
  }
  const bar = f => { $("bar").style.setProperty("--p", f); $("bar").setAttribute("aria-valuenow", Math.round(f * 100)); };
  function finished() { $("undo").hidden = false; state("done"); say("Your photo is ready", `${px(src.canvas.width, src.canvas.height)} to ${px(result.width, result.height)} pixels`); applyTune(); }
  $("cancel").onclick = () => job?.abort();

  // ---- finishing touches: previewed on what's visible, applied to every pixel when saving
  function measure() { const t = canvas(256, 256), g = ctx(t); g.drawImage(result, 0, 0, 256, 256); lut = C.autoLight(g.getImageData(0, 0, 256, 256).data); }
  const tuning = () => ({ lut: $("light").checked ? lut : null, sharp: +$("sharp").value, colour: +$("colour").value });
  const reach = () => Math.max(1, result.width / src.canvas.width * 0.8);
  function applyTune() { for (const id of ["sharp", "colour"]) $(id).nextElementSibling.textContent = $(id).value; if (result) V.tune(tuning(), reach()); }
  for (const id of ["light", "sharp", "colour"]) $(id).addEventListener("input", applyTune);

  // ---- saving
  async function encode() {
    const w = result.width, h = result.height, t = tuning(), jpg = format === "jpg"; let c = result;
    if (!C.plain(t) || (jpg && src.alpha)) {
      c = canvas(w, h); const g = ctx(c), from = ctx(result), R = Math.ceil(reach()), step = 256;
      for (let y = 0; y < h; y += step) { // strips, with enough overlap for the sharpening reach
        const a = Math.max(0, y - R), b = Math.min(h, y + step + R), d = from.getImageData(0, a, w, b - a);
        g.putImageData(new ImageData(C.plain(t) ? d.data : C.adjust(d.data, w, b - a, { ...t, radius: reach() }), w, b - a), 0, a, 0, y - a, w, Math.min(step, h - y)); await yieldNow();
      }
      if (jpg && src.alpha) { g.globalCompositeOperation = "destination-over"; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); }
    }
    const blob = await new Promise(r => c.toBlob(r, jpg ? "image/jpeg" : "image/png", 0.95)); if (!blob) throw new Error("encode");
    return { blob, name: C.outName(src.name, format) };
  }
  async function toCache({ blob, name }) { // the bridge carries text, so the file goes across in pieces
    const { Filesystem: F } = window.Capacitor.Plugins, buf = new Uint8Array(await blob.arrayBuffer()), step = 3 << 20; let uri;
    for (let i = 0; i < buf.length; i += step) { const data = E.b64(buf.subarray(i, i + step)); if (i) await F.appendFile({ path: name, directory: "CACHE", data }); else uri = (await F.writeFile({ path: name, directory: "CACHE", data })).uri; }
    return uri;
  }
  const sheet = (name, uri) => window.Capacitor.Plugins.Share.share({ title: name, files: [uri] }).catch(e => { if (!/cancel/i.test(e.message)) throw e; });
  async function deliver(btn, share) {
    const label = btn.textContent; btn.disabled = true; btn.textContent = share ? "Preparing" : "Saving";
    try {
      const f = await encode();
      if (native) {
        const uri = await toCache(f);
        if (share) await sheet(f.name, uri); else { const { saved } = await native.save({ uri, name: f.name }); if (saved) toast("Saved to your gallery, in the Nikhar album."); else await sheet(f.name, uri); }
      } else if (share) await navigator.share({ files: [new File([f.blob], f.name, { type: f.blob.type })] }).catch(e => { if (e.name !== "AbortError") throw e; });
      else { const a = document.createElement("a"); a.href = URL.createObjectURL(f.blob); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast(`Saved ${f.name}`); }
    } catch (e) { console.warn(e); toast(share ? "The photo couldn't be shared. Save it instead." : "The photo couldn't be saved. Free up some space, or choose a smaller size.", 6000); }
    btn.disabled = false; btn.textContent = label;
  }
  $("save").onclick = e => deliver(e.currentTarget, false); $("share").onclick = e => deliver(e.currentTarget, true);
  $("share").hidden = !(native || (phone && navigator.canShare?.({ files: [new File([""], "a.jpg", { type: "image/jpeg" })] })));

  // ---- ways in
  for (const b of document.querySelectorAll(".pick")) b.onclick = () => $("file").click();
  $("snap").onclick = () => $("cam").click(); $("snap").hidden = !phone;
  for (const id of ["file", "cam"]) $(id).onchange = e => { open(e.target.files[0]); e.target.value = ""; };
  addEventListener("paste", e => { const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith("image/")); if (f) open(f); });
  addEventListener("dragover", e => { e.preventDefault(); body.classList.add("dragging"); });
  addEventListener("dragleave", e => { if (!e.relatedTarget) body.classList.remove("dragging"); });
  addEventListener("drop", e => { e.preventDefault(); body.classList.remove("dragging"); open(e.dataTransfer.files[0]); });

  // ---- home and back
  const load = u => new Promise((y, n) => { const i = new Image(); i.onload = () => y(i); i.onerror = n; i.src = u; });
  async function home() {
    job?.abort(); body.dataset.view = "home"; state(""); $("resume").hidden = !src;
    try { const [b, a] = await Promise.all([load("sample.jpg"), load("sample-after.webp")]); if (body.dataset.view === "home") { V.show(b, a, a.width, a.height); body.classList.remove("nosplit"); } } catch { /* the page still works without the demo */ }
  }
  function back() { body.dataset.view = "work"; V.show(src.canvas, result, (result || src.canvas).width, (result || src.canvas).height); body.classList.toggle("nosplit", !result); controls(); if (result) { opts = { ...made }; controls(); finished(); } else { state("redo"); $("undo").hidden = true; say("Stopped", "Change the settings or start again"); } }
  $("resume").onclick = () => { history.pushState({ work: 1 }, ""); back(); };
  addEventListener("popstate", () => { if (history.state?.work && src) back(); else home(); });
  if (history.state?.work) history.replaceState(null, "");
  home();

  // ---- offline, and faster processing: the service worker adds the headers that allow several processor threads
  if (!native && "serviceWorker" in navigator) {
    for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => { touched = true; }, { once: true, capture: true }); // never reload under someone's hands
    const had = navigator.serviceWorker.controller;
    navigator.serviceWorker.register("sw.js").catch(() => {});
    if (!had) navigator.serviceWorker.addEventListener("controllerchange", () => { if (!crossOriginIsolated && !touched) location.reload(); }, { once: true });
  }
})();
