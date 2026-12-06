# AI Engineering: From Tokens to Production

Ebook reader (PWA + Android). Content: 10 parts and 43 chapters following the AI engineering roadmap, plus glossary, 12-week checklist and further reading.

- `index.html`: the whole reader with the book content embedded (chapter screens, prev/next and swipe, search, progress, text size, dark mode)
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
