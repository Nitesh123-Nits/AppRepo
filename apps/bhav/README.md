# Bhav

The Indian stock market, explained one picture at a time. Plain HTML, CSS and JavaScript with no dependencies; works offline.

## Updating

- **Rules and rates** (STT, charges, lot sizes, tax): `js/rules.js`. Change the value and `asOf`. Lessons, the cost calculator and the rules page read from it. Market timings are written in `js/content/1-basics.js`, `js/content/7-options.js`, `js/screens.js` and the rules page in `js/app.js`.
- **Lessons**: `js/content/*.js`. `=== id | Title | Summary` starts a lesson. `@name` places a figure, `>` is an example, `!` a warning, `=` a formula, `|` a table.
- **Figures**: `js/figs.js` (charts) and `js/screens.js` (example screens and diagrams). Prices are invented; indicators, Greeks and payoffs are calculated by `js/core.js` and drawn by `js/draw.js`.
- After changing any file, raise the cache version in `sw.js`.

## Tests

`node --test apps/bhav/tests/*.test.js` checks that every lesson, link and figure resolves, that every chart draws, that strategy figures match the text, and that indicators, option prices and costs are correct.
