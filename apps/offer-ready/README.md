# Offer Ready

Interview preparation for senior Java backend engineers targeting top product and financial companies. One codebase ships as a **responsive web app / PWA** and an **Android app**, with an optional **Spring Boot backend** (content API and AI interviewer). The app itself works fully offline and needs no account.

- **Web:** https://nitesh123-nits.github.io/AppRepo/offer-ready/
- **Android:** `Offer-Ready-Android-<version>.apk` in [Releases → Latest](https://github.com/Nitesh123-Nits/AppRepo/releases/latest)
- **Backend:** [`java/offer-ready`](../../java/offer-ready) (self-hosted; optional)

## What's inside

| Module | Content |
|---|---|
| DSA | 14 fundamentals cards, 30 pattern chapters with templates, 81 LeetCode problems (statement, intuition, complexity, Java solution, edge cases, mistakes, follow-ups); Top 50 and Top 75 lists |
| DSA Sheets | Offer Ready Special (130 hand-picked problems, 65 core, each with its key idea), Love Babbar 450, Striver A2Z and NeetCode 150, with LeetCode links wherever a match exists |
| Java | Fundamentals, collections internals, Java 8+, concurrency (incl. virtual threads), JVM internals and troubleshooting |
| Spring Boot | Core container, Boot, Data/JPA (N+1, locking, transactions), Security |
| Backend | API design, idempotency, microservices, Kafka/RabbitMQ, outbox, sagas, CQRS, resilience, caching, Redis, locks |
| LLD | OOP, SOLID, UML, all 20 listed GoF patterns with compiling Java, 25 design problems with diagrams and code |
| HLD | 20 fundamentals, a 14-part building blocks catalogue (edge, scalability, data, messaging, reliability, coordination, observability, security, cross-cutting, Kubernetes, cloud-native, cloud patterns) and 25 system designs, each with requirements, estimates, API, schema, architecture diagram, scaling, failures and trade-offs |
| Database | SQL, window functions, indexes and plans, isolation and locking, interview queries, NoSQL, schema design |
| Cloud & DevOps | Cloud fundamentals, AWS, Docker, Kubernetes, Helm, CI/CD, deployment strategies, Terraform |
| AI Engineering | LLM fundamentals, RAG, agents, MCP, guardrails, Spring AI / LangChain4j, cost and rate limits |
| Production | 25 incident scenarios in a 10-step template, plus the observability and debugging toolkit |
| Behavioral | STAR and 12 answer structures |
| Companies | 18 company paths: rounds, focus areas, checklists and a practice set |

Every Java snippet that's marked as compilable (all DSA solutions, LLD code, patterns and runnable examples) is compiled in CI, and runnable ones are executed.

**Look:** a transit map. Every module is a line with its own colour (`.ln-<module>` in `css/app.css`), topics are stops and the offer is the last station. Bricolage Grotesque for titles, Newsreader for intros and summaries, Figtree for reading and JetBrains Mono for code (all SIL OFL).

**Roadmaps:** `tools/roadmaps.mjs` holds the stops and topics, and `tools/roadmap-links.mjs` says which question or chapter each topic opens. The build fails if a topic leads nowhere. Run `node tools/add-roadmaps.mjs` only when adding a module.

**About the sheets:** the Love Babbar, Striver and NeetCode sheets belong to their creators; the app stores only problem titles and links, credits them and links to the originals. `≈` marks a LeetCode problem that is a close variant rather than the same task. Problem data was gathered from public community copies: [450-DSA-Tracker](https://github.com/sounishnath003/450-DSA-Tracker), [striver-a2z-sheet](https://github.com/geckguy/striver-a2z-sheet) (MIT) and [neetcode-gh/leetcode](https://github.com/neetcode-gh/leetcode) (MIT).

**About company data:** company pages summarise publicly described interview formats; practice sets are general questions that fit each company's style. Nothing is presented as a verified list of questions asked, and no frequency data is invented. The content model supports verified tags (`companies:` + `source:`) if you add sourced data later.

## Features

The app is a reader built around content. There is no progress tracking, streaks, revision queue or mock scoring: open a topic and read.

- Frameworks first: a 9-step LLD framework and an 8-step HLD framework, then every design problem follows the same structure
- LLD problems: clarifying questions, requirements, entities, relationships, class diagram, design patterns with why each is used, main flow diagram, compiling Java code, concurrency, edge cases, extensibility, how to present it
- HLD designs: requirements, capacity estimates, API, data model, component diagram, request flow diagrams, deep dives, patterns and why, scaling, failures, trade-offs, how to present it
- Concept answers (Java, Spring Boot, backend, database, cloud, AI, DSA fundamentals) include a plain-language explanation with an example and a "How to say it in the interview" answer; production scenarios include a worked incident; behavioral questions include an example answer
- Every DSA problem links to its LeetCode page ("Solve on LeetCode"); premium-only problems are marked
- Around 80 theme-aware illustrations (inline SVG, work offline, adapt to dark and light) explain databases, CDNs, caching, Kubernetes, JVM memory, RAG, DSA patterns and more
- Every module opens with a roadmap.sh-style roadmap (core path, must-know and go-deeper topics, links to the chapters); edit the data in `tools/illus/scenes-roadmap.mjs` and run `node tools/add-roadmaps.mjs`
- Answers are shown in full on one page (no collapsible sections), with a section index for long answers, highlighted copyable code and Mermaid diagrams
- Global search (`/` or `Ctrl K`), keyboard shortcuts (`?`), dark/light themes, offline support

## Architecture

```
apps/offer-ready/
  index.html, css/app.css         UI shell and design system (no framework, no build step)
  js/app.js                       router + views (home, modules, chapters, questions, browse, search, companies, settings)
  js/store.js                     theme preference only
  js/content.js                   GENERATED content bundle (do not edit)
  js/sheets.js                    GENERATED DSA sheets (do not edit)
  tools/content/<module>/*.md     the content, one Markdown file per chapter
  tools/content/companies.md      company paths
  tools/build.mjs                 Markdown → js/content.js and java/offer-ready/.../seed/questions.json
  tools/sheets/*.txt              the DSA sheets, one problem per line; leetcode.json holds number, title, difficulty
  tools/build-sheets.mjs          tools/sheets → js/sheets.js (format described at the top of the file)
  tools/check-java.mjs            compiles every Java snippet
  tests/                          node:test unit tests
java/offer-ready/                 Spring Boot 3 / Java 21 backend (PostgreSQL, Flyway, JWT)
```

Decisions:
- **One client codebase, two platforms.** Android is the same web app packaged with Capacitor (the repo's existing native pipeline), so there is no separate business logic per client. A native Kotlin/Compose app would double the UI work for no feature gain here.
- **Offline, no account.** Everything works offline. The app stores nothing but the theme. The backend's progress endpoints remain in `java/offer-ready` but the app no longer calls them.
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
### Key points          # short revision checklist at the end of the answer
- …
```
Links between questions or chapters: `[[question-id]]` or `[[id|label]]`. Callouts: `> [!TIP]`, `[!NOTE]`, `[!WARN]`, `[!KEY]`, `[!INTERVIEW]`. Diagrams: ```` ```mermaid ````. Illustrations: a paragraph with only `![caption](illus:<scene>)` becomes an inline SVG figure; scenes live in `tools/illus/scenes-*.mjs` and are built from the primitives in `tools/illus/kit.mjs` (themed by the `.il` rules in `css/app.css`).

## Local development

```bash
cd apps/offer-ready/tools && npm install && cd -
node apps/offer-ready/tools/build.mjs           # rebuild js/content.js + backend seed after editing content
node apps/offer-ready/tools/build-sheets.mjs    # rebuild js/sheets.js after editing a DSA sheet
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

See [`java/offer-ready/README.md`](../../java/offer-ready/README.md). The app does not need the backend; it is there for the content API and as a reference implementation.

## CI

`.github/workflows/offer-ready-tests.yml`: content bundle up to date and links valid, Java snippets compile/run, web unit tests, scripts parse, backend `mvn verify` (H2 integration tests and a PostgreSQL Testcontainers migration test) and Docker image build.
