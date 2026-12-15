# Production Mastery

Production troubleshooting, debugging, observability and incident-response guide. Pick a symptom, then follow a guided investigation instead of guessing.

- 102 scenarios in 10 categories, each with flow diagram, first 5 minutes, investigation steps with decision tree, root causes, mitigation, fix, verification, prevention and documentation
- 99 copyable commands, labelled read-only or state-changing
- 9 labs, 8 scored incident simulations, editable templates, offline search
- Vanilla HTML/CSS/JS PWA; Android build via Capacitor in CI

## Content
Content lives in `tools/content/` (scenarios, commands, sims as a text DSL; labs as Markdown).
`node tools/build.mjs` validates it and regenerates `js/content.js` (committed; CI checks it is current).
