// Bundles the libraries (pinned in package-lock.json) into js/vendor/, which is not in git.
//   npm ci --ignore-scripts --prefix apps/panna/tools && node apps/panna/tools/vendor.mjs
import { build } from 'esbuild';
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url)), nm = here + 'node_modules/', out = fileURLToPath(new URL('../js/vendor/', import.meta.url));
rmSync(out, { recursive: true, force: true }); mkdirSync(out + 'pdfjs', { recursive: true }); mkdirSync(out + 'ocr', { recursive: true });
const bundles = {
  markdown: `import hljs from '@highlightjs/cdn-assets/es/highlight.min.js'; export { hljs };
    export { default as MarkdownIt } from 'markdown-it'; export { default as footnote } from 'markdown-it-footnote'; export { full as emoji } from 'markdown-it-emoji';`,
  purify: `export { default } from 'dompurify';`,
  pdflib: `export * from '@cantoo/pdf-lib'; export { default as fontkit } from '@pdf-lib/fontkit';`,
  docx: `export * from 'docx';`,
  office: `export { renderAsync } from 'docx-preview'; export { default as JSZip } from 'jszip'; export { default as mammoth } from 'mammoth/mammoth.browser.js';`,
  zip: `export { default } from 'jszip';`,
  tesseract: `export { default } from 'tesseract.js/dist/tesseract.esm.min.js';`,
};
for (const [name, contents] of Object.entries(bundles))
  await build({ stdin: { contents, resolveDir: here }, bundle: true, minify: true, format: 'esm', target: ['chrome89', 'safari15'], define: { global: 'globalThis' }, outfile: `${out}${name}.js`, logLevel: 'error', legalComments: 'linked' });
copyFileSync(nm + 'mermaid/dist/mermaid.min.js', out + 'mermaid.js');
for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) copyFileSync(`${nm}pdfjs-dist/legacy/build/${f}`, `${out}pdfjs/${f.replace('.mjs', '.js')}`);
for (const d of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) cpSync(`${nm}pdfjs-dist/${d}`, `${out}pdfjs/${d}`, { recursive: true });
for (const f of ['qpdf.js', 'qpdf.wasm']) copyFileSync(`${nm}@neslinesli93/qpdf-wasm/dist/${f}`, out + f);
copyFileSync(nm + 'tesseract.js/dist/worker.min.js', out + 'ocr/worker.js'); copyFileSync(nm + 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js', out + 'ocr/core.js');
for (const l of ['eng', 'hin']) writeFileSync(`${out}ocr/${l}.traineddata`, gunzipSync(readFileSync(`${nm}@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`))); // unpacked: Android renames .gz assets
