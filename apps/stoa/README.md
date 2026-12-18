# Stoa

A reading-first library of philosophy for living well. Offline, no account, no network calls.

- **The Stoic Course**: 12 modules, 48 short lessons.
- **Stoicism in Depth**: 13 long chapters (history, the three disciplines, Marcus, Epictetus, Seneca, ethics, practices, emotions, fate, criticisms, how to read the texts honestly).
- **Great Philosophies**: Socrates and Plato, Aristotle, Epicurus, Cynics and Skeptics, Confucius, Taoism, Buddhism, the Gita, Nietzsche and existentialism, and when to use which.
- **People Skills**: listening, reading people, presence, influence, speaking and writing, negotiation, conflict, boundaries, trust, feedback.
- **Politics & Power**: sources of power, Machiavelli, Chanakya, Sun Tzu, Thucydides, political theory, reading ideas fairly, propaganda, office politics, Gandhi.
- **Mind & Psychology** and **Wealth & Success**: biases, decisions, emotions, habits, attention, resilience, self-knowledge, money foundations, career capital, risk, patience, success.
- **In the Moment**: 22 short guides for hard situations.
- 30 thinkers, 165 illustrated quote cards, a glossary and a reading list.

The only things stored on the device are theme, text size, bookmarks and the last chapter read (localStorage, key `stoa.v2`).

Quotes are plain-English paraphrases with references; doubtful attributions are flagged or left out. Illustrations are original SVG drawn in `js/art.js` and `js/art2.js`. Chapters live in `js/ch-*.js` and `js/path*.js`; `js/data.js` assembles shelves and quote cards.

Plain HTML/CSS/JS, no build step. Test: `node --test apps/stoa/tests/*.test.js`.
