# Gyan Kosh · ज्ञान कोश

A digital library of Hindu scriptures: clear chapter-by-chapter summaries written in plain English, explanations of key ideas, practical lessons, a concept explorer, daily wisdom and source-cited Q&A.
Android app + web/PWA. No backend: all content ships as JSON, and user data stays on the device.

## Library status

All **52 scriptures** have complete editions with the standard 7 sections (introduction, every division,
concepts, 10–20 teachings, practical wisdom, final summary): 345 divisions, 565 teachings, 33 concepts.

- **By chapter / section:** Bhagavad Gita, all 11 principal Upanishads, Ashtavakra & Avadhuta Gita, Yoga Sutras,
  Narada Bhakti Sutras, Brahma Sutras, Bhagavata Dharma, Bhaja Govindam, Soundarya Lahari, Vivekachudamani,
  Tirukkural (9 iyals, Tamil kurals), Manusmriti (historical-critical), Yoga Vasistha.
- **By traditional books** (texts with hundreds of chapters): Ramayana (7 kandas), Ramcharitmanas (7 kands),
  Mahabharata (18 parvas), Rigveda (10 mandalas), Yajurveda, Samaveda, Atharvaveda, the 18 Mahapuranas
  (skandhas, amshas, samhitas, khandas, padas) and Devi Bhagavatam (12 skandhas). Puranas without fixed larger
  books are divided by subject, and say so.
- **Thematic:** Ribhu Gita (Sanskrit and Tamil chapter divisions differ) and the Upanishadic Philosophy guide.

Books are **summaries only** — no Sanskrit verses or scripture text are quoted; the validator enforces this.

## Architecture

```
index.html, css/app.css      shell + design system (cream / maroon / saffron / gold; Cormorant · Source Sans 3)
js/app.js                    hash router and the 14 screens
js/reader.js                 ebook reader: progress, bookmarks, highlights + notes, settings, contents
js/content.js                content loading, reference resolver, BM25 search/retrieval index
js/ask.js                    "Ask the Scriptures" (retrieval-augmented)
js/store.js                  user data in localStorage + JSON backup
sw.js                        offline: shell precached, books cached when read or saved offline
data/library.json            categories, catalogue (Scripture), reading paths, source notes
data/books/<id>.json         one file per complete scripture
data/concepts.json           Concept glossary + search synonyms
data/explore.json            Explore Wisdom questions
tools/build_content.py       validates the whole content model (summaries only, every reference resolves)
```

### Content model (entity → where it lives)

- **Scripture / Category / SourceReference** → `library.json` (`books`, `categories`, `sources`)
- **Section** → `parts` in a book file (adhyayas, parvas, kandas…)
- **Chapter** → `chapters[]`: number, original title, English title, intro, events, concepts, message, explanation, modern lessons, 3–5 takeaways
- **Concept** → `concepts.json`, referenced by id from books
- **Teaching** → `teachings[]` (10–20 per book: principle, simple, example, apply)
- **DailyWisdom** → derived from every book's teachings (stable day-based rotation; no separate file)
- **Bookmark / Highlight / UserNote / ReadingProgress** → device storage (`store.js`)

### Adding a scripture

1. Write `content/<id>.gk` (compact format documented at the top of `tools/gk_compile.py`) and run
   `python3 tools/gk_compile.py <id>` — or write `data/books/<id>.json` directly.
2. Run `python3 tools/mark_complete.py` to mark it complete in `library.json`.
3. Run `python3 tools/build_content.py` — it fails on any missing field, any verse, or a broken reference.

No code changes are needed; search, Ask, Daily Wisdom and reading paths pick it up automatically.

### Ask the Scriptures (RAG)

Every chapter, teaching, practical note, concept and Explore answer is indexed as a **source-linked chunk**
(scripture, chapter, link). Questions are expanded with Sanskrit synonyms and ranked with BM25, boosted
when the question names a scripture ("What does Krishna…" → Gita) or a concept.

- **Library mode** (default, offline): answers are built only from retrieved passages, each with a link. If the
  best match is weak, it says the library has no reliable answer instead of guessing.
- **AI mode** (optional): the user adds their own Anthropic API key in Settings. Only the retrieved passages are
  sent to Claude, with instructions to answer only from them, cite `[n]`, never invent quotations, and describe
  differing schools fairly. The key stays on the device and is excluded from backups.

### Audiobook (`js/audio.js`)
Headphones icon in the reader (or **Listen** on a book page) reads the chapter aloud: header, intro, every list item and
paragraph, then moves on to the next chapter by itself. The current paragraph is highlighted and followed on screen.
- **Voices:** every English voice on the device (India first, then UK/US/…, plus Hindi voices for an Indian accent),
  labelled female/male from the voice name (a best guess; each has a preview). Tone (pitch) and speed 0.75–2×.
- **Engine:** Android app → native text-to-speech via `@capacitor-community/text-to-speech` (the WebView has no speech of
  its own); web → the browser's `speechSynthesis`. The whole chapter is queued up front so playback can continue with the
  screen off. Pause restarts the current paragraph on resume (the native engine has no pause).
- **Sleep timer:** 15–60 minutes or end of chapter. Voice, speed and tone are saved in settings.

## Content principles

All summaries and explanations are original, and no scripture text is quoted.
Traditional attributions are labelled as traditional. Where Advaita, Vishishtadvaita and Dvaita differ, the app says so.
Summaries do not replace the original scriptures. Have someone who knows these traditions review content before wide publication.
