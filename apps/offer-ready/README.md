# Offer Ready

Interview preparation for senior Java backend engineers targeting top product and financial companies. One codebase ships as a **responsive web app / PWA** and an **Android app**, with an optional **Spring Boot backend** that syncs progress between them and hosts an AI interviewer.

- **Web:** https://nitesh123-nits.github.io/AppRepo/offer-ready/
- **Android:** `Offer-Ready-Android-<version>.apk` in [Releases → Latest](https://github.com/Nitesh123-Nits/AppRepo/releases/latest)
- **Backend:** [`java/offer-ready`](../../java/offer-ready) (self-hosted; optional)

## What's inside

| Module | Content |
|---|---|
| DSA | 14 fundamentals cards, 30 pattern chapters with templates, 81 LeetCode problems (statement, intuition, complexity, Java solution, edge cases, mistakes, follow-ups); Top 50 and Top 75 lists |
| Java | Fundamentals, collections internals, Java 8+, concurrency (incl. virtual threads), JVM internals and troubleshooting |
| Spring Boot | Core container, Boot, Data/JPA (N+1, locking, transactions), Security |
| Backend | API design, idempotency, microservices, Kafka/RabbitMQ, outbox, sagas, CQRS, resilience, caching, Redis, locks |
| LLD | OOP, SOLID, UML, all 20 listed GoF patterns with compiling Java, 25 design problems with diagrams and code |
| HLD | 20 fundamentals and 25 system designs, each with requirements, estimates, API, schema, architecture diagram, scaling, failures and trade-offs |
| Database | SQL, window functions, indexes and plans, isolation and locking, interview queries, NoSQL, schema design |
| Cloud & DevOps | Cloud fundamentals, AWS, Docker, Kubernetes, Helm, CI/CD, deployment strategies, Terraform |
| AI Engineering | LLM fundamentals, RAG, agents, MCP, guardrails, Spring AI / LangChain4j, cost and rate limits |
| Production | 25 incident scenarios in a 10-step template, plus the observability and debugging toolkit |
| Behavioral | STAR and 12 answer structures |
| Companies | 18 company paths: rounds, focus areas, checklists and a practice set |

Every Java snippet that's marked as compilable (all DSA solutions, LLD code, patterns and runnable examples) is compiled in CI, and runnable ones are executed.

**About company data:** company pages summarise publicly described interview formats; practice sets are general questions that fit each company's style. Nothing is presented as a verified list of questions asked, and no frequency data is invented. The content model supports verified tags (`companies:` + `source:`) if you add sourced data later.

## Features

- Dashboard: overall and per-module progress, today's plan, continue where you left off, due revisions, weak topics, bookmarks, company readiness, mock history
- Daily plan with customisable targets per area (Settings → Daily target)
- Question pages with quick and deep views, expandable sections, copyable highlighted code, Mermaid diagrams, notes, bookmarks, difficulty flags, completion and revision status
- Spaced repetition (1–4 self-rating) and a weak-area analysis by chapter and module
- Mock interviews for 11 interview types plus company-style mixes: timer, written answer, reveal, key-point checklist, self-rating, history; optional AI follow-ups through the backend
- Global search (`/` or `Ctrl K`), keyboard shortcuts (`?`), dark/light themes, offline support, backup export/import

## Architecture

```
apps/offer-ready/
  index.html, css/app.css         UI shell and design system (no framework, no build step)
  js/app.js                       router + views (dashboard, modules, questions, search, mock, revision, companies, settings)
  js/store.js                     local-first state: progress, SRS, mocks, settings; sync client for the backend
  js/content.js                   GENERATED content bundle (do not edit)
  tools/content/<module>/*.md     the content, one Markdown file per chapter
  tools/content/companies.md      company paths
  tools/build.mjs                 Markdown → js/content.js and java/offer-ready/.../seed/questions.json
  tools/check-java.mjs            compiles every Java snippet
  tests/                          node:test unit tests
java/offer-ready/                 Spring Boot 3 / Java 21 backend (PostgreSQL, Flyway, JWT)
```

Decisions:
- **One client codebase, two platforms.** Android is the same web app packaged with Capacitor (the repo's existing native pipeline), so there is no separate business logic per client. A native Kotlin/Compose app would double the UI work for no feature gain here.
- **Local-first.** Everything works offline with no account. Signing in to a backend adds cross-device sync (newest-change-wins per question; mock sessions are append-only and deduplicated) and the AI interviewer.
- **Content as data.** Questions are Markdown with a small header; the build validates structure, links and IDs, renders HTML once, and emits a metadata seed for the backend. No question text lives in UI code.
- **No framework on the web side.** The repository's other apps are framework-free PWAs; this keeps the bundle small, the PWA fully offline, and the Capacitor build unchanged.

## Content format

```markdown
## How does HashMap work internally?
id: hashmap-internals
level: Medium            # Easy | Medium | Hard
time: 12                 # minutes to prepare
type: concept            # concept | coding | problem | design | scenario | behavioral
tags: hashmap, buckets
related: concurrenthashmap, java-equals-hashcode
lists: top50, top75      # DSA lists
compile: yes             # compile the ```java blocks in CI (run: yes also runs class Main)

### Quick
…short answer…
### Answer
…
### Key points          # used as the interviewer checklist in mock interviews
- …
```
Links between questions or chapters: `[[question-id]]` or `[[id|label]]`. Callouts: `> [!TIP]`, `[!NOTE]`, `[!WARN]`, `[!KEY]`, `[!INTERVIEW]`. Diagrams: ```` ```mermaid ````.

## Local development

```bash
cd apps/offer-ready/tools && npm install && cd -
node apps/offer-ready/tools/build.mjs           # rebuild js/content.js + backend seed after editing content
node apps/offer-ready/tools/check-java.mjs      # compile all Java snippets (JDK 21)
node --test apps/offer-ready/tests/*.test.mjs   # unit tests
cd apps/offer-ready && python3 -m http.server 8765   # open http://localhost:8765
```
`node build.mjs --draft` tolerates dangling links while writing. Bump `VERSION` in `sw.js` when shipping so installed PWAs refresh.

## Android build

The repository's workflow builds every app in `native/apps.json` on push to `main` and publishes APKs to Releases. Locally (Android SDK + JDK 21):
```bash
npm ci
bash scripts/build-mobile.sh android offer-ready     # APK in out/
```
Signing uses the repository's `ANDROID_*` secrets (see the root README). An AAB can be produced from the generated Gradle project with `./gradlew bundleRelease` in `android/`.

## Web deployment

GitHub Pages workflow (`.github/workflows/pages.yml`) publishes `apps/offer-ready` (without `tools/` and `tests/`) to `/AppRepo/offer-ready/` on every push to `main`.

## Backend

See [`java/offer-ready/README.md`](../../java/offer-ready/README.md). Then in the app: **Settings → Sync & AI interviewer**, enter the server URL, create an account or sign in.

## CI

`.github/workflows/offer-ready-tests.yml`: content bundle up to date and links valid, Java snippets compile/run, web unit tests, scripts parse, backend `mvn verify` (H2 integration tests and a PostgreSQL Testcontainers migration test) and Docker image build.
