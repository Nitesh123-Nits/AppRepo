# Gyan Kosh · ज्ञान कोश

A digital library of Hindu scriptures: chapter-by-chapter guides with authentic Sanskrit verses, original
translations and explanations, practical lessons, a concept explorer, daily wisdom and source-cited Q&A.
Android app + web/PWA. No backend: all content ships as JSON, and user data stays on the device.

## Library status

All **52 scriptures** have complete editions with the standard 7 sections (introduction, every division,
concepts, 10–20 teachings, practical wisdom, key verses, final summary): 332 divisions, 154 verses, 33 concepts.

- **By chapter / section:** Bhagavad Gita, all 11 principal Upanishads, Ashtavakra & Avadhuta Gita, Yoga Sutras,
  Narada Bhakti Sutras, Brahma Sutras, Bhagavata Dharma, Bhaja Govindam, Soundarya Lahari, Vivekachudamani,
  Tirukkural (9 iyals, Tamil kurals), Manusmriti (historical-critical), Yoga Vasistha.
- **By traditional books** (texts with hundreds of chapters): Ramayana (7 kandas), Ramcharitmanas (7 kands),
  Mahabharata (18 parvas), Rigveda (10 mandalas), Yajurveda, Samaveda, Atharvaveda, the 18 Mahapuranas
  (skandhas, amshas, samhitas, khandas, padas) and Devi Bhagavatam (12 skandhas). Puranas without fixed larger
  books are divided by subject, and say so.
- **Thematic:** Ribhu Gita (Sanskrit and Tamil chapter divisions differ) and the Upanishadic Philosophy guide.

Sanskrit verses are included only where checked; divisions without one say so.

## Architecture

```
index.html, css/app.css      shell + design system (cream / maroon / saffron / gold; Cormorant · Source Sans 3 · Tiro Devanagari)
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
tools/build_content.py       adds Devanagari from IAST and validates the whole content model
```

### Content model (entity → where it lives)

- **Scripture / Category / SourceReference** → `library.json` (`books`, `categories`, `sources`)
- **Section** → `parts` in a book file (adhyayas, parvas, kandas…)
- **Chapter** → `chapters[]`: number, original title, English title, intro, events, concepts, message, verses, explanation, modern lessons, 3–5 takeaways
- **Verse** → `chapters[].verses[]`: `ref`, `iast`, generated `deva`, `translation`, `explanation`, `lesson`, optional `key` + `significance` (shown in Key Verses and used by Daily Wisdom)
- **Concept** → `concepts.json`, referenced by id from books
- **Teaching** → `teachings[]` (10–20 per book: principle, simple, example, apply)
- **DailyWisdom** → derived from every verse (stable day-based rotation; no separate file)
- **Bookmark / Highlight / UserNote / ReadingProgress** → device storage (`store.js`)

### Adding a scripture

1. Write `content/<id>.gk` (compact format documented at the top of `tools/gk_compile.py`) and run
   `python3 tools/gk_compile.py <id>` — or write `data/books/<id>.json` directly. Sanskrit only as IAST; never
   hand-type Devanagari. Non-Devanagari originals (Tamil) use the `o` verse line.
2. Run `python3 tools/mark_complete.py` to mark it complete in `library.json`.
3. Run `pip install indic_transliteration && python3 tools/build_content.py` — it fills Devanagari and fails on any missing field or broken reference.

No code changes are needed; search, Ask, Daily Wisdom and reading paths pick it up automatically.

### Ask the Scriptures (RAG)

Every chapter, verse, teaching, practical note, concept and Explore answer is indexed as a **source-linked chunk**
(scripture, chapter, verse ref, link). Questions are expanded with Sanskrit synonyms and ranked with BM25, boosted
when the question names a scripture ("What does Krishna…" → Gita) or a concept.

- **Library mode** (default, offline): answers are built only from retrieved passages, each with a link. If the
  best match is weak, it says the library has no reliable answer instead of guessing.
- **AI mode** (optional): the user adds their own Anthropic API key in Settings. Only the retrieved passages are
  sent to Claude, with instructions to answer only from them, cite `[n]`, never invent verses, and describe
  differing schools fairly. The key stays on the device and is excluded from backups.

## Content principles

All translations, summaries and explanations are original; Sanskrit is from public-domain traditional texts.
Traditional attributions are labelled as traditional. Verses are only included when checked against the standard
text; chapters without a verified verse say so. Where Advaita, Vishishtadvaita and Dvaita differ, the app says so.
Summaries do not replace the original scriptures. Have a Sanskrit scholar review content before wide publication.
