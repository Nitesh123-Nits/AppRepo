# Chuckle & Chisel

Laugh hard. Think deep. Build better. Endless memes, a wisdom wall, a motivation reel and bite-sized code lessons in one app.

- **Today:** quote of the day (share as image), meme of the day, daily challenge, code byte, power line, mood picker, streak
- **Memes:** infinite feed across 8 categories (All, Wholesome, Programmer, Desi, Dank, Animals, Science & Maths, History), NSFW and spoilers filtered, plus a "Wholesome only" switch
- **Code:** Java 21, Spring, system design and Git lessons with copyable snippets, mixed with dev jokes and programmer memes
- **Wisdom:** curated, attributed quotes (Stoics, Gita, Vivekananda, Lao Tzu, Nietzsche, scientists, builders), filterable by mood or school
- **Motivation:** full-screen swipe-up reel of power lines plus micro-challenges
- **Saved**, Focus mode (hides memes), light/dark theme, works offline with curated content

**Platforms:** web (PWA) and Android. Built by `build.yml` like the other apps (`native/apps.json` → `chuckle-chisel`, Android only).

**Live data:** memes from [meme-api.com](https://github.com/D3vd/Meme_Api) (Reddit), jokes from [JokeAPI](https://jokeapi.dev) in safe mode. When offline, the app falls back to its built-in jokes, quotes and lessons.

Single file app: everything is in `index.html`. Bump `CACHE` in `sw.js` when you change it.
