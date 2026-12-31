# Panna

Document toolkit ("panna" is Hindi for page, and for emerald). Android + web, no server, no account, no upload.

| Group | Jobs |
|---|---|
| Photos and forms | Photo to an exact KB limit, signature resizer, passport photo sheet, name and date on a photo, resize, crop, convert, PDF under a KB limit |
| Text and code | Base64 encode/decode (text and files), compare two texts |
| README and Markdown | View, write with live preview, open from a GitHub link, README ↔ Word, README → PDF / web page |
| Turn into PDF | Word, Excel/CSV, HTML, pictures, camera scans (shadows evened out) |
| Turn a PDF into | Word, Excel, JPEG/PNG, README, plain text |
| Pages | Merge PDFs and pictures, split, organise (move, turn, delete, repeat, insert), page numbers, crop |
| Edit and sign | Change a line, add text, highlight, draw, shapes, pictures, signature, fill forms, watermark, redact |
| Protect and fix | Compress, AES-256 password, unlock, OCR (English, Hindi), repair, compare |

On Android, files can be opened with Panna or shared to it, and results go to Downloads/Panna.

## How it works
```mermaid
flowchart LR
  MD[Markdown] --> H[Laid-out page]
  W[Word] --> H
  X[Excel, HTML] --> H
  H -->|dompdf.js| P[PDF]
  P -->|pdf.js text + lines| B[Blocks: headings, lists, tables]
  H --> B
  B --> D[Word]
  B --> E[Excel]
  B --> M[Markdown]
  P -->|pdf-lib, qpdf| P
```
| Decision | Why | Trade-off |
|---|---|---|
| The PDF writer reads line positions from the browser's own layout and draws the same words with the same bundled fonts | Real, selectable text that matches the preview; one engine serves Markdown, Word, Excel and HTML | Anything the fonts lack (emoji, Devanagari shaping) is a sharp picture; Hindi gets a hidden text layer so it can be searched |
| One block model between readers and writers | n readers + m writers, not n × m converters | Anything the model can't express (text boxes, charts) is dropped |
| Everything on the device | Private, free to run, works offline | Limited by the phone's memory; PowerPoint and exact layout of complex files need a server engine such as LibreOffice |
| Redaction turns the page into a picture | Drawing a black box leaves the text underneath in the file | Text on that page can't be selected |

## Limits
- **Editing text covers the old line and writes a new one.** The old text stays in the file unless "Remove it for good" is chosen on saving.
- PDF → Word rebuilds structure from positions: good for reports, letters and invoices, approximate for brochures and forms.
- Word → PDF uses the closest bundled font (Carlito for Calibri, Liberation for Arial, Times and Courier). Text boxes, charts and tracked changes are not drawn.
- The signature is a picture, not a certificate-based digital signature.
- Not included: PowerPoint, PDF/A, translation, Markdown maths.

## Run locally
```bash
npm ci --ignore-scripts --prefix apps/panna/tools && node apps/panna/tools/vendor.mjs   # libraries, not in git
npx serve apps/panna
```
`js/core.js` pure logic · `js/dompdf.js` page → PDF · `js/render.js` files → page · `js/convert.js` blocks → Word/Excel · `js/pdfops.js` PDF → PDF · `js/tools.js` list of jobs · `js/editor.js` page editor · `js/app.js` screens · `js/files.js` saving, sharing, recent files · `native/android/panna` Android half.
**To add a job**, add an entry to `TOOLS` in `js/tools.js` (what it accepts, its options, `run`), an icon in `js/icons.js`, an address in `js/slugs.js` and its page text in `tools/content.mjs`. A unit test fails if one is missing. Bump `CACHE` in `sw.js` when fonts or library versions change.

## Website and ads
`tools/pages.mjs` writes one static page per job (`/merge-pdf/`, `/compress-photo-to-20kb/` ...), plus About, Contact, Privacy and a site map, when the site is deployed. The Android app doesn't include them. Try it: `cp -r apps/panna /tmp/panna && node apps/panna/tools/pages.mjs /tmp/panna && npx serve /tmp`.

Settings are in `tools/site.json`:
- `url`: change it when the site moves to its own domain. Canonical links and the site map follow.
- `adsense`: empty means no ad code at all. After approval, put the publisher ID (`ca-pub-...`) here and the ad unit numbers in `slots`. This adds the ads, `ads.txt` and the advertising part of the privacy page. `ads.txt` has to be at the root of the domain.

## Tests
`node --test apps/panna/tests/*.test.js` for the logic. `tests/e2e.mjs` runs every job in a browser and reads the results back; `tests/site.mjs` tests the generated website; `tests/android.mjs` does save, open-with and convert on an emulator (CI: `panna-tests.yml`).

## Credits
pdf.js, tesseract.js, docx-preview, qpdf (Apache-2.0) · pdf-lib (`@cantoo/pdf-lib`), docx, markdown-it, Mermaid, JSZip, fontkit, core-js (MIT) · DOMPurify (Apache-2.0/MPL-2.0) · highlight.js (BSD-3-Clause) · mammoth (BSD-2-Clause). Fonts: OFL, see `fonts/OFL.txt`.
