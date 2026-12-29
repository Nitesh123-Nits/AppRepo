// Copies the model runtime (pinned in package-lock.json) into js/vendor/, which is not in git.
//   npm ci --ignore-scripts --prefix apps/nikhar/tools && node apps/nikhar/tools/vendor.mjs
import { copyFileSync, mkdirSync } from 'node:fs';
const from = new URL('./node_modules/onnxruntime-web/dist/', import.meta.url), to = new URL('../js/vendor/', import.meta.url);
mkdirSync(to, { recursive: true });
for (const f of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'ort.webgpu.min.mjs', 'ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm']) copyFileSync(new URL(f, from), new URL(f, to));
