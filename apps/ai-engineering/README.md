# AI Engineering: From Tokens to Production

Ebook reader (PWA + Android). Content: 10 parts and 43 chapters following the AI engineering roadmap, plus glossary, 12-week checklist and further reading.

- `index.html`: the whole reader with the book content embedded. It has chapter screens with prev/next and swipe, search, per-part progress, a "continue reading" card, an "In this chapter" outline, copyable code blocks, and reading settings (text size, sans/serif typeface, auto/light/dark theme).
- **Design** (edition v2): Inter for UI and headings, sans body text by default (Lora serif optional), and warm-paper light and deep-ink dark palettes tuned for contrast. Key, Pitfall and TL;DR callouts, diagrams, tables and syntax-highlighted code all have their own colours in both modes, with no inverted images.
- `listen.js`, `listen.css`: audio mode. Read any chapter aloud, playlists, speed, tone, female/male/Indian voices (uses the device's voices).
- `sw.js`, `manifest.webmanifest`, `icons/`: offline + install
- `AI-Engineering-From-Tokens-to-Production.pdf`: PDF edition, linked from the web home screen (hidden in the Android app)

## New edition
Source is in `tools/`: `content/p01.md`…`p10.md` (one file per part), plus `p00_front.md` and `p99_back.md`.
```bash
cd apps/ai-engineering/tools/build
pip install weasyprint markdown pygments numpy pillow
python3 cover.py && python3 build_pdf.py && python3 build_pwa.py   # → tools/out/
```
Then copy `tools/out/pwa/*` into `apps/ai-engineering/`, the PDF to `AI-Engineering-From-Tokens-to-Production.pdf`, and bump `VERSION` in `build_pwa.py` so phones pick up the new edition. `tools/` is not deployed to the website.
