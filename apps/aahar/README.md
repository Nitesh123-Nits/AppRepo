# Aahar: Diet & Skin Guide

Indian-first diet and skincare guide (PWA + Android). No server; user details stay in localStorage.

- Content: `js/diets.js`, `conditions.js`, `goals.js`, `cuisines.js`, `foods.js`, `skin.js`
- Logic (BMI, Mifflin-St Jeor targets, meal filtering): `js/engine.js`; UI: `js/app.js`
- Tests: `node --test apps/aahar/tests/*.test.js`
- Bump `VERSION` in `sw.js` when shipping changes.

Content is educational and has not been reviewed by a clinician.
