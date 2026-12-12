# Design Codex – System Design & LLD Interview Atlas

Offline handbook (PWA + Android) for system design (HLD) and low-level design (LLD) interview rounds.

| Part | Track | Contents |
|---|---|---|
| 1. The HLD Interview Framework | HLD | 8-step framework, back-of-the-envelope estimation, trade-offs cheat sheet |
| 2. Building Blocks | HLD | DNS/CDN, load balancers & gateways, caching, databases & indexes, sharding, queues/Kafka, blob storage, search, ID generation, real-time protocols, probabilistic structures, geospatial indexes, API design |
| 3. Distributed Systems Concepts | HLD | CAP/PACELC, consistency models, replication, consistent hashing, consensus (Raft), clocks, distributed transactions/sagas, idempotency, distributed locks, failure handling, batch & stream processing |
| 4. Microservices Concepts | HLD | Decomposition (DDD), communication & discovery, data (outbox, CDC, CQRS, event sourcing), resilience (Resilience4j), observability, deployment, security, patterns catalogue |
| 5. HLD Interview Questions | HLD | 27 systems: URL shortener, rate limiter, KV store, crawler, notifications, news feed, chat, typeahead, YouTube, Drive, Instagram, Uber, proximity, ticket booking, payments, Kafka, hotel booking, leaderboard, metrics, ad clicks, job scheduler, flash-sale e-commerce, Google Docs, stock exchange, food delivery, top-k, Pastebin |
| 6. The LLD Interview Framework | LLD | Machine-coding framework, OOP, SOLID, UML, concurrency, clean design principles |
| 7. Design Patterns | LLD | Map of patterns, how to answer pattern questions, all 23 GoF patterns with Java code, modern patterns, "which pattern when" picker |
| 8. LLD Interview Questions | LLD | 21 problems with complete Java 21 solutions: parking lot, Splitwise, elevator, movie booking, vending machine, ATM, library, snake & ladder, tic-tac-toe, chess, LRU/LFU cache, rate limiter, logger, pub/sub, cart & checkout, Stack Overflow, task scheduler, file system, meeting scheduler, car rental, digital wallet |

Questions carry company tags (filter by company and level), chapters have outlines, Mermaid diagrams (rendered offline), copyable highlighted code, search, bookmarks, done-tracking, reading position, text size and light/dark themes. Progress can be exported/imported as JSON.

## Audio and video
- **Listen** (bottom-right button): reads any chapter aloud, with playlists, shuffle/repeat, sleep timer, resume, speed, tone and a female/male/Indian voice picker (`js/listen.js`; the same file is used by AI Engineering and DevStop).
- **Videos**: 40 animated, narrated request/response walkthroughs covering every building block and HLD question (`js/video.js`, scripts in `tools/scenes/`). "Play all" runs them one after another.
- Voices are the device's text-to-speech voices. The Android app plays with the screen off; browsers may pause speech when the screen locks.

## Editing content
Chapters are Markdown in `tools/content/<NN-part>/<NN-slug>.md` with front matter (`id`, `title`, `summary`, optional `level`, `companies`). Extras: ```` ```mermaid ```` diagrams, `> [!TIP]` / `[!NOTE]` / `[!WARN]` / `[!INTERVIEW]` / `[!KEY]` callouts, and `[[chapter-id]]` cross-links.

```bash
cd apps/design-codex/tools
npm install                 # marked, highlight.js, mermaid (dev only, not deployed)
node build.mjs              # → js/content.js  (use --draft while a part is empty)
node check-java.mjs         # compiles and runs every LLD solution (JDK 21+)
```
CI (`codex-content.yml`) fails if `js/content.js` is stale, a link is broken, or any LLD solution doesn't compile/run. Bump `VERSION` in `sw.js` when shipping content so installed PWAs refresh. `tools/` is not deployed.
