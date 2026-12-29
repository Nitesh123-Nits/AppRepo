// One interface over three ways to run the model: the Android app's native runtime, WebGPU, or WebAssembly.
// If one fails or returns garbage, the next one takes over from the same tile.
(() => {
  const C = NikharCore, native = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.Nikhar : null;
  const b64 = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
  const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a; };

  let worker, next = 1; const waiting = new Map();
  function ask(msg, transfer = []) {
    if (!worker) {
      worker = new Worker("js/worker.js", { type: "module" });
      worker.onmessage = ({ data: m }) => { const p = waiting.get(m.id); waiting.delete(m.id); m.error ? p.no(new Error(m.error)) : p.yes(m.ok); };
      worker.onerror = e => { e.preventDefault(); stop(new Error("The enhancer stopped unexpectedly.")); };
    }
    return new Promise((yes, no) => { const id = next++; waiting.set(id, { yes, no }); worker.postMessage({ id, ...msg }, transfer); });
  }
  const stop = err => { worker?.terminate(); worker = null; for (const p of waiting.values()) p.no(err); waiting.clear(); };

  const inWorker = (name, gpu, core) => ({
    name, core,
    async start() { const r = await ask({ op: "start", gpu }); if (gpu && r.kind !== "gpu") throw new Error("no gpu"); this.info = `${r.kind} ${r.threads}`; },
    run(job) { // a graphics driver can hang instead of failing: give up on it and let the processor take over
      const timer = gpu && setTimeout(() => stop(new Error("timed out")), 25000);
      return ask({ op: "tile", ...job }).then(r => r.rgb).finally(() => clearTimeout(timer));
    },
  });
  const force = new URLSearchParams(location.search).get("engine"); // for tests: ?engine=gpu or cpu
  const engines = [
    native && { name: "native", core: 160, async start() { this.info = `native ${(await native.start()).threads}`; }, run: async ({ rgb, ...job }) => bytes((await native.tile({ ...job, rgb: b64(rgb) })).rgb) },
    !native && force !== "cpu" && inWorker("gpu", force === "gpu" ? "force" : true, 224),
    inWorker("cpu", false, 128),
  ].filter(Boolean);
  let current = 0;

  /** Enhances the model input `rgba`; calls onTile(x, y, w, h, rgba) in output pixels as pieces finish. */
  async function enhance({ rgba, plan: p, look, signal, onTile }) {
    const k = 4 / p.shrink, check = () => { if (signal.aborted) throw new DOMException("Cancelled", "AbortError"); };
    for (;; current++) {
      const e = engines[current];
      try {
        await e.start(); check();
        const { tw, th, list } = C.tiles(p.mw, p.mh, e.core), t0 = performance.now(); let n = 0;
        for (const t of list) {
          const rgb = C.cut(rgba, p.mw, p.mh, t, tw, th), out = await e.run({ model: look, rgb, tw, th, w: t.w, h: t.h, shrink: p.shrink });
          check();
          if (!C.sane(rgb, tw, th, t, out)) throw new Error("bad output");
          n++;
          const spent = (performance.now() - t0) / 1000;
          onTile({ x: t.x * k, y: t.y * k, w: t.w * k, h: t.h * k, data: C.toRGBA(out), done: n / list.length, left: n > 1 || spent > 3 ? spent / n * (list.length - n) : null });
        }
        return e.info;
      } catch (err) {
        if (err.name === "AbortError" || signal.aborted || current === engines.length - 1) { if (current === engines.length - 1 && !signal.aborted) stop(err); throw err; }
        console.warn(`${e.name} engine unavailable, trying the next one:`, err.message);
      }
    }
  }
  window.NikharEngine = { enhance, native, b64 };
})();
