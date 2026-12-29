# Vidyabal

Famous books on power, explained chapter by chapter. Five books, 143 short chapters: *The 48 Laws of Power* (48), *The Art of War* (13), *The Art of Seduction* (24), *How to Win Friends and Influence People* (30), *How to Stop Worrying and Start Living* (28).

Each chapter: idea, why it works, an example, how to use it, when it backfires, how to protect yourself. Titles, stories, advice and drawings are original commentary; no text from the modern books is reproduced (Sun Tzu quotations are from the public-domain 1910 Giles translation), and new books should follow the same rule.

- Content: `js/books/*.js`. Named drawings are in `js/figs.js`. Drawings use a tiny notation described at the top of `power-1.js`.
- Finished chapters are the only thing stored, in localStorage. No account, works offline.
- Plain HTML/CSS/JS, no build step. Test: `node --test apps/vidyabal/tests/*.test.js`.
