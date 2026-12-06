# Gyan Kosh · ज्ञान कोश

A digital library of Hindu scriptures: chapter-by-chapter guides with authentic Sanskrit verses, original
translations and explanations, practical lessons, a concept explorer, daily wisdom and source-cited Q&A.
Android app + web/PWA. No backend: all content ships as JSON, and user data stays on the device.

## Library status

| Status | Scriptures |
|---|---|
| **Complete editions** (every chapter, all 7 sections) | Bhagavad Gita (18 ch.), Isha Upanishad, Katha Upanishad (6 vallis), Mandukya Upanishad, Ashtavakra Gita (20 ch.) |
| **Overview** (structure, attribution, summary; full edition in preparation) | the other 47: remaining Upanishads, all 18 Mahapuranas, Ramayana, Ramcharitmanas, Mahabharata, the 4 Vedas, Yoga Sutras, Narada Bhakti Sutras, Brahma Sutras, Tirukkural, Manusmriti (critical context), Devi Bhagavatam, Soundarya Lahari, Bhaja Govindam, Advaita texts |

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

1. Write `data/books/<id>.json` following an existing book (Sanskrit only as IAST; never hand-type Devanagari).
2. Set its catalogue entry in `library.json` to `"status": "complete"`.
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
