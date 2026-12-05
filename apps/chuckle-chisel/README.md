# Chuckle & Chisel

Laugh hard. Think deep. Build better. Endless memes, a wisdom wall, a motivation reel and bite-sized code lessons in one app.

- **Today:** quote of the day (share as image), meme of the day, daily challenge, code byte, power line, mood picker, streak
- **Memes:** infinite feed across 8 categories (All, Wholesome, Programmer, Desi, Dank, Animals, Science & Maths, History), NSFW and spoilers filtered, plus a "Wholesome only" switch
- **Code (infinite):** 90+ built-in lessons (Java 21, Spring, system design, DSA, SQL, Kafka, DevOps, Git) with copyable, highlighted snippets. They're mixed with live **DEV.to articles** (top of the year, then latest) and top-voted **Stack Overflow questions** for the chosen topic, plus dev jokes and programmer memes. Dedicated **Articles**, **Q&A** and **Jokes** tabs page forever.
- **Wisdom (infinite):** about 2,100 attributed quotes in `data/quotes.json` (from the MIT-licensed [Quotable dataset](https://github.com/quotable-io/data), tagged by mood and school with `tools/build-quotes.py`) plus the hand-picked ones. In "Anything", live quotes from DummyJSON (and ZenQuotes in the Android app) are mixed in.
- **Motivation (infinite):** a full-screen swipe-up reel mixing about 80 power lines with about 500 motivational quotes from the library, occasional live advice slips, and 120 micro-challenges
- **Saved**, Focus mode (hides memes), light/dark theme, works offline with curated content

**Platforms:** web (PWA) and Android. Built by `build.yml` like the other apps (`native/apps.json` → `chuckle-chisel`, Android only).

**Live data:** memes from [meme-api.com](https://github.com/D3vd/Meme_Api) (Reddit), jokes from [JokeAPI](https://jokeapi.dev) in safe mode, articles from the [DEV API](https://developers.forem.com/api), questions from the [Stack Exchange API](https://api.stackexchange.com), quotes from [DummyJSON](https://dummyjson.com/docs/quotes) and [ZenQuotes](https://zenquotes.io) (Android only), and advice from [Advice Slip](https://api.adviceslip.com). The big libraries in `data/` are cached for offline use. When offline, every feed keeps scrolling through the built-in content.

The app is `index.html` plus the content libraries in `data/` (`quotes.json`, `power.json`, `challenges.json`, `bytes.json`). Bump `CACHE` in `sw.js` when you change them.
