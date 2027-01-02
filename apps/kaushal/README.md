# Kaushal

A library of engineering skills for developers and coding agents. 63 skills in the open [Agent Skills](https://agentskills.io) format, with search, a project matcher, bundles and an editor. Next.js 16 static export, TypeScript, Tailwind 4. An optional Spring Boot and PostgreSQL server ([`java/kaushal`](../../java/kaushal/README.md)) adds accounts, submissions, review, ratings and administration.

```bash
npm ci
npm run dev             # http://localhost:3000
npm test                # standard, search, matching, packaging, TypeScript examples
npm run build           # static site in out/
node tests/browser.mjs  # walk-through in a browser, after the build
```

## Architecture

```mermaid
flowchart LR
  L[library/] -->|check + pack| B[build-library]
  B --> P[Static site + ZIPs]
  B --> S[seed/library.json]
  P --> W[Web and Android]
  S --> A[Spring Boot API]
  A --- D[(PostgreSQL)]
  W -.accounts, submissions, ratings.-> A
```

- **Static first.** Reading, matching and downloading need no server, so they are free to host and work offline. The price: a change to the official library needs a rebuild.
- **One library, two readers.** The build writes the server's copy, and CI fails when the two differ.
- **Unpublished content is separate.** Submissions stay in their own table until somebody other than the author approves them.
- **No invented numbers.** Downloads, trends and ratings appear only when a server has counted them.

| Path | What it holds |
|---|---|
| `library/<skill>/skill.json` | Metadata: categories, technologies, relations, versions |
| `library/<skill>/<version>/` | The skill itself. Checklist, changelog and license are added when packing |
| `library/taxonomy.json`, `collections.json` | Categories, technologies, industries, bundles |
| `lib/standard.ts` | The quality rules. `SkillQualityChecker` on the server applies the same errors |
| `lib/search.ts`, `lib/match.ts` | Search, and project matching with reasons |
| `examples-check/` | Compiles and tests the Java inside the skills |

## Add or change a skill

1. Create `library/<id>/skill.json` and `library/<id>/1.0.0/SKILL.md`, or export a ZIP from the editor at `/submit/`.
2. For a change, add a new version folder and put it first in `versions`. Published versions never change.
3. Run `npm run library && npm test`, and commit the updated `seed/library.json` as well.
