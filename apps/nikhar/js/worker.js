// Runs the model off the page's thread: on the graphics chip where WebGPU works, otherwise on the processor.
import "./core.js";
const C = self.NikharCore;
let ort, kind, session, loaded;

async function hasGpu() {
  try { const a = await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" }); return !!a && !(a.info?.isFallbackAdapter ?? a.isFallbackAdapter); } catch { return false; }
}
const ops = {
  async start({ gpu }) {
    const want = gpu === "force" || (gpu && await hasGpu()) ? "gpu" : "cpu";
    if (want !== kind) {
      await session?.release?.(); session = null; loaded = null; ort = null;
      ort = await import(want === "gpu" ? "./vendor/ort.webgpu.min.mjs" : "./vendor/ort.wasm.min.mjs");
      ort.env.wasm.wasmPaths = new URL("./vendor/", import.meta.url).href;
      ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(8, Math.max(1, navigator.hardwareConcurrency - (navigator.hardwareConcurrency > 4 ? 1 : 0))) : 1;
      kind = want;
    }
    return { kind, threads: ort.env.wasm.numThreads };
  },
  async tile({ model, rgb, tw, th, w, h, shrink }) {
    if (loaded !== model) {
      await session?.release?.(); session = null; loaded = null;
      const r = await fetch(new URL(`../models/${model}.onnx`, import.meta.url)); if (!r.ok) throw new Error("The enhancer didn't download. Check your connection and try again.");
      session = await ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()), { executionProviders: [kind === "gpu" ? "webgpu" : "wasm"], graphOptimizationLevel: "all" });
      loaded = model;
    }
    const input = new ort.Tensor("float32", C.toTensor(rgb), [1, 3, th, tw]), { enhanced } = await session.run({ image: input });
    const out = C.fromTensor(await enhanced.getData(), tw, th, w, h, shrink);
    enhanced.dispose?.(); input.dispose?.();
    return { rgb: out };
  },
};
let queue = Promise.resolve();
onmessage = ({ data: m }) => { queue = queue.then(async () => { try { const ok = await ops[m.op](m); postMessage({ id: m.id, ok }, ok.rgb ? [ok.rgb.buffer] : []); } catch (e) { postMessage({ id: m.id, error: String(e?.message || e) }); } }); };
