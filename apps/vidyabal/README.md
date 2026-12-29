# Vidyabal

Famous books on power, explained chapter by chapter. Seven books, 186 short chapters: *The 48 Laws of Power* (48), *The Art of War* (13), *The Art of Seduction* (24), *How to Win Friends and Influence People* (30), *How to Stop Worrying and Start Living* (28), *Chanakya Niti* (17) and *The Prince* (26). "What are you facing?" (`js/situations.js`) suggests chapters for 16 situations.

Each chapter: idea, why it works, an example, how to use it, when it backfires, how to protect yourself. Titles, stories, advice and drawings are original commentary; no text from the modern books is reproduced (Sun Tzu quotations are from the public-domain 1910 Giles translation, Machiavelli from the 1908 Marriott translation; Chanakya Niti is paraphrased because its common English translations are modern), and new books should follow the same rule.

- English and Hindi: the header button switches the whole site. Hindi text is in `js/hi/`, one line per field, in the same chapter order as the English files, and is loaded only when needed. When you change an English chapter, change its Hindi block too.
- Content: `js/books/*.js`. Named drawings are in `js/figs.js`. Drawings use a tiny notation described at the top of `power-1.js`.
- Finished chapters, the last chapter and the language are the only things stored, in localStorage. No account, works offline.
- Plain HTML/CSS/JS, no build step. Test: `node --test apps/vidyabal/tests/*.test.js`.
