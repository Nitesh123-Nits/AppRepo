# Backend Forge

Hardcore Backend + AI Engineer checklist and roadmaps. Android app + web PWA, offline, data on device.

- **Checklist**: 17 domains, 81 sections, 564 topics (OS, networking, Java/JVM, Spring, databases, APIs, messaging, microservices, distributed systems, scalability, production failures, observability, cloud/K8s, security, HLD/LLD, AI engineering, polyglot + learning skills). Each topic has a short answer (what it is · in real systems · remember), plus To learn → Learning → Mastered, level, notes, AI quiz prompt. Each section has a "Prove it" drill.
- **Roadmaps**: 30-day sprint, 60-day deep dive, 6-month (26-week) mastery. Each covers every section once, with a daily/weekly build task growing one capstone (OrderFlow AI).
- **Forward Deployed Engineer track** (`js/fde.js`): a domain of 11 sections with short answers per topic, interview questions with tap-to-reveal answers, a 12-week roadmap with goal / build / done-when per week, and a playbook chapter.
- **Review**: active-recall flashcards; two "Got it" in a row promotes to Mastered, "Shaky" demotes.
- **Guide**: how to use it, mastery definition, learn-any-language concept map, AI integration blueprint, daily loop, sources.

Content lives in `js/checklist.js`, `js/answers.js`, `js/roadmaps.js`, `js/guide.js`, `js/fde.js`. After editing run `node apps/backend-forge/tools/validate.mjs` (also run in CI) to check ids, answers and roadmap coverage.
