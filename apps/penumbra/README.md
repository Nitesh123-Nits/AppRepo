# Penumbra

A psychology and dark psychology academy: 121 topics in 15 subjects, 12 case studies and 12 interactive labs. Next.js 14 static export (App Router), TypeScript, Tailwind, Framer Motion and Zustand. The same build is served by GitHub Pages and bundled in the Android app.

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # content links, search, scoring, simulations, sync merge
npm run build        # static export to out/  (NEXT_PUBLIC_BASE_PATH=/AppRepo/penumbra for GitHub Pages)
```

## Architecture

```mermaid
flowchart LR
  T[content/*.txt] -->|parse + validate| B[Next.js build]
  B --> P[Static pages: web + Android]
  B --> J[public/data/*.json: search, quiz, cards]
  P --> L[(On-device library)]
  L <-.optional sync.-> S[Spring Boot]
  S --- D[(PostgreSQL)]
  E[Content studio] -.editor role.-> S
  S -.npm run content:pull.-> T
```

- **Static first.** Reading, search, tests and progress need no server, so hosting is free and the app works offline once pages are cached. The trade-off: new articles appear after a rebuild.
- **One canonical page per topic.** A topic can belong to several subjects (social proof is in Social, Influence and Biases), so nothing is duplicated.
- **Local-first state.** `lib/store.ts` holds everything. `mergeLibrary` is a union in which the newer record wins, so two devices never lose data. The cost is that an item removed on one device can return from another.

| Path | What it holds |
|---|---|
| `content/topics/*.txt`, `cases.txt`, `references.txt` | All writing, in plain text |
| `lib/parse.ts` | Parser shared by the build, the tests and the studio |
| `lib/content-core.ts` | Loads and cross-checks content; a broken link fails the build |
| `lib/categories.ts` | Subjects, navigation, accent and drawing for each |
| `lib/art.ts`, `components/art/` | Every illustration, generated as contour lines. No image files |
| `lib/data/` | Quizzes, scales, simulations, challenges, paths |
| `components/lab/` | Interactive labs |
| `../../java/penumbra` | Optional server |

## Adding a topic

Append a block to any file in `content/topics/`, or write it in `/studio/`, which checks it as you type.

```
# slug | Title | subject, other-subject | level 1-3 | solid|mixed|contested
sum: / def: / bg: / brain: / why: / ethics:          one paragraph each
mech:                                                four lines, "- Name: explanation"
ex: / daily: / signs: / use:                         lists
myth:                                                "- myth => correction"
ev:                                                  "- solid|mixed|weak: claim"
rel: slug, slug        refs: reference-id            (ids are in references.txt)
```

Dark psychology topics also need `harm`, `scene`, `respond` and `notthis`. Optional: `limits`, `misuse`, `reflect`, `observe`, `safety: yes`. Subjects are defined in `lib/categories.ts`, because each needs a drawing and an accent.

## Editorial rules

Grade every claim. Say when a famous result failed to replicate. Never invent a study, a figure or a testimonial. Write dark psychology for the person on the receiving end. No cue proves a lie, and no test here diagnoses anyone. The evidence grades are editorial summaries, not systematic reviews.

## Optional server

`java/penumbra` (Java 21, Spring Boot, PostgreSQL, Flyway, JWT) adds accounts, library sync, trending topics and the content studio's storage.

```bash
cd java/penumbra
cp .env.example .env      # JWT_SECRET, DATABASE_PASSWORD, EDITOR_EMAIL, EDITOR_PASSWORD
docker compose up --build
```

Connect from **Your library → Sync between devices**. After publishing in the studio, run `API_URL=https://your-server npm run content:pull` and rebuild.

| Endpoint | Access |
|---|---|
| `POST /api/auth/register`, `/login` | Public; 8 failed logins lock an address for 15 minutes |
| `GET /api/articles`, `/{slug}`, `/export`, `GET /api/trending` | Public |
| `GET`/`PUT /api/library`, `POST /api/topics/{slug}/view` | Signed in |
| `/api/editor/articles/**` | Editor role; saves use a version number, so nobody overwrites a colleague |

Known limits: no email verification or password reset, the login limiter is per instance, and tokens last 30 days and can't be revoked early.
