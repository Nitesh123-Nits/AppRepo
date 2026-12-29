# Nikhar

Photo enhancer ("nikhar" is Hindi for a new glow). Give it a small, blurry, noisy or over-compressed photo and it returns a cleaner, larger one. Android + web, no server, no account, photos are never uploaded.

- **Up to 4× larger**, or the same size but cleaner. Results are capped at 64 megapixels on a computer, 24 on Android and 16.7 on iPhone and Safari.
- **Before/after slider** with pinch and wheel zoom. Finished pieces appear while it works, with the time left.
- **Clean-up:** Natural keeps texture such as skin, sand and fabric. Strong removes more noise.
- **Finishing touches:** auto light, sharpness and colour, previewed live and applied to every pixel on saving.

## How it works
```
photo ─ size plan ─ overlapping tiles, centre first ─ model (4×) ─ check brightness ─ average down to the size asked for ─ stitch ─ touches ─ JPEG / PNG
                                                       │
                     Android: ONNX Runtime, native ─ web: WebGPU ─ web fallback: WebAssembly threads
```
| Decision | Why | When to change it |
|---|---|---|
| Real-ESRGAN `realesr-general-x4v3` | Handles blur, noise and JPEG damage together in 1.2M parameters (2.4 MB as 16-bit). The larger RRDB models are about 14× the size and minutes per photo on a phone | A server-side "highest quality" option |
| Natural = average of the two published networks' weights | Real-ESRGAN's own denoise control at 0.5; the strong one alone smooths texture away | |
| Native runtime in the Android app | The WebView has no processor threads for WebAssembly | |
| Service worker adds COOP/COEP headers | GitHub Pages can't send them, and without them WebAssembly is limited to one thread. The page reloads itself once on the first visit | If hosting can set headers |
| Every tile is checked for a brightness shift, and a stuck GPU is dropped after 25 s | Some graphics drivers return garbage or hang; the next engine takes over | |

## Limits
- Fine detail is the model's estimate. It can't recover a face or text that is only a few pixels wide, and shouldn't be used to identify anyone or read a number plate.
- Photo information such as date and location isn't copied to the saved file.
- HEIC opens only where the browser supports it.

## Run locally
```bash
npm ci --ignore-scripts --prefix apps/nikhar/tools && node apps/nikhar/tools/vendor.mjs   # model runtime, not in git
npx serve apps/nikhar
```
`js/core.js` pure image maths · `js/engine.js` picks and drives an engine · `js/worker.js` web engine · `js/viewer.js` before/after canvas · `js/app.js` screens · `models/` built by `tools/convert.py` · `native/android/nikhar` Android engine and gallery saving. Bump `CACHE` in `sw.js` when the models, fonts or runtime change.

## Tests
`node --test apps/nikhar/tests/*.test.js` for the maths. `tests/e2e.mjs` runs the real model in a browser; `tests/android.mjs` runs the APK on an emulator (CI: `nikhar-tests.yml`).

## Credits
Real-ESRGAN by Xintao Wang and others (BSD-3-Clause, `models/LICENSE`). ONNX Runtime (MIT). Sample photo: Chelsea the cat by Stéfan van der Walt (CC0), shrunk and compressed. Fonts: Anybody and Albert Sans (OFL, `fonts/OFL.txt`).
