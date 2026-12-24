# Engineer's bookshelf

Original study notes for every chapter of 20 software engineering books. Three programs share one set of notes:

| Part | Where | Stack |
|---|---|---|
| Web | `apps/engineer-bookshelf` | React, TypeScript, Vite; works offline |
| Android | `kotlin/engineer-bookshelf` | Kotlin, Jetpack Compose; notes packaged in the app |
| Server (optional) | `java/engineer-bookshelf` | Java 21, Spring Boot, PostgreSQL: content API, full-text search, accounts, progress sync |

```mermaid
flowchart LR
  T[content/*.txt] -->|npm run content| J[public/content/*.json]
  J --> W[Web app]
  J -->|assets| A[Android app]
  J -->|seed at startup| S[Spring Boot] --> P[(PostgreSQL)]
  W <-->|PUT /api/progress| S
  A <-->|PUT /api/progress| S
```

**Why the clients carry the notes themselves.** Reading must work offline and without a server to pay for. The server adds what a device can't do alone: sharing progress. The cost is that new notes need a new release or deployment.

**Sync.** Each chapter has one record with the time of its last change. The newest change wins, decided by one conditional upsert in PostgreSQL. Weakness: if you complete a chapter on one device and bookmark it on another while both are offline, only the later change survives.

## Run it

```bash
cd apps/engineer-bookshelf && npm ci && npm run dev          # web, http://localhost:5173

cd java/engineer-bookshelf && cp .env.example .env           # set JWT_SECRET and DATABASE_PASSWORD
docker compose up --build                                    # server, http://localhost:8080

cd kotlin/engineer-bookshelf && ./gradlew installDebug       # Android; the emulator reaches the server at http://10.0.2.2:8080
```

Before exposing the server to the internet, put it behind HTTPS and a rate limit on `/api/auth/**`; it has none of its own.

## API

| Request | Purpose |
|---|---|
| `GET /api/books`, `GET /api/books/{id}` | Books with their chapter lists |
| `GET /api/books/{id}/chapters/{chapterId}` | One chapter's notes |
| `GET /api/search?q=&book=&limit=` | Ranked full-text search |
| `POST /api/auth/register`, `POST /api/auth/login` | Returns a bearer token |
| `GET /api/progress`, `PUT /api/progress` | Read, or merge and read, the signed-in user's progress |

Errors are RFC 9457 problem documents with a stable `code`.

## Editing notes

Edit `content/NN-book.txt`, then run `npm run content` and commit the generated JSON. The format is one tag per line:

`# no | title` chapter, `## part`, `S:` summary, `C: name :: text` concept, `P:` principle, `E:` example, `R:` real systems, `D: title` followed by `| A -> B -[label]-> C` rows, `K:` takeaway, `Q: question :: answer`, `N:` revision note, `U:` why a section has no notes, and fenced code with a title after the language.

`content/depth/NN.txt` holds the longer explanation shown as *In depth*: `# no`, then one paragraph per line, at least 75 words in all. Each book also has a `@theme` (which decides its cloth colour, `@color`) and a line drawing for its cover in `tools/motifs.mjs`; web and Android draw the same cover from them.

CI fails if a chapter lacks a section, a code sample doesn't parse, or an algorithm sample gives a wrong answer.

## About the notes

- Contents lists were checked against the page linked in each book's `@source`.
- The notes were written in our own words **without the books at hand**, so check exact figures and wording in the book before quoting.
- Two sections of *Staff Engineer* (the interviews and a reading list) deliberately have no notes.
- Covers are original clothbound designs; publishers' artwork isn't included.

## Light and dark

Web and Android follow the device until the switch in the header is used. The choice is kept on that device, and is dropped again when it matches the device's own setting.
