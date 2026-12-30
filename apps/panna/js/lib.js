// Loads the big libraries only when a job needs them.
const v = f => new URL(`vendor/${f}`, import.meta.url).href, once = {}, load = (k, f) => once[k] ||= f().catch(e => { delete once[k]; throw e; });
export const lib = name => load(name, () => import(v(`${name}.js`)));
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Part of the app didn\'t load. Check the connection and try again')); document.head.append(s); });
export const mermaid = () => load('mermaid', async () => { await script(v('mermaid.js')); globalThis.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral', htmlLabels: false, fontFamily: 'Arial, Helvetica, sans-serif', flowchart: { htmlLabels: false } }); return globalThis.mermaid; });
export const pdfjs = () => load('pdfjs', async () => { const m = await import(v('pdfjs/pdf.min.js')); m.GlobalWorkerOptions.workerSrc = v('pdfjs/pdf.worker.min.js'); return m; });

/** Opens a PDF for display. The bytes are copied, because pdf.js hands them to its worker. */
export async function openPdf(bytes, password) {
  const m = await pdfjs(), task = m.getDocument({ data: bytes.slice(), password, cMapUrl: v('pdfjs/cmaps/'), cMapPacked: true, standardFontDataUrl: v('pdfjs/standard_fonts/'), wasmUrl: v('pdfjs/wasm/'), iccUrl: v('pdfjs/iccs/'), isEvalSupported: false, enableXfa: false });
  return task.promise;
}

/** Runs the qpdf command line on files held in memory. Every run gets a fresh copy, as its state isn't reusable after an error. */
export async function qpdf(args, files) {
  await load('qpdf', async () => { await script(v('qpdf.js')); });
  const log = [], q = await globalThis.Module({ locateFile: () => v('qpdf.wasm'), noInitialRun: true, print: () => {}, printErr: s => log.push(s) });
  for (const [name, data] of Object.entries(files)) q.FS.writeFile('/' + name, data);
  let code; try { code = q.callMain(args); } catch (e) { code = e?.status ?? 2; }
  let out = null; try { out = q.FS.readFile('/out.pdf'); } catch { /* no result */ }
  if ((code !== 0 && code !== 3) || !out?.length) { const e = new Error(log.join('\n') || 'The file could not be processed'); e.password = /password/i.test(e.message); throw e; }
  return new Uint8Array(out);
}

let ocr, lang;
/** Text recognition for one picture. Keeps its worker between pages. */
export async function recognise(canvas, langs) {
  const T = (await lib('tesseract')).default;
  if (!ocr || lang !== langs) { await ocr?.terminate(); ocr = await T.createWorker(langs.split('+'), 1, { workerPath: v('ocr/worker.js'), corePath: v('ocr/core.js'), langPath: v('ocr').replace(/\/$/, ''), gzip: false, workerBlobURL: false, cacheMethod: 'none' }); lang = langs; }
  return (await ocr.recognize(canvas, {}, { blocks: true, text: true })).data;
}
export async function ocrDone() { await ocr?.terminate(); ocr = null; }
