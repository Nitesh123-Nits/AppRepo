# Viveka

*Viveka* is Sanskrit for discernment: telling apart what is true from what only looks true. The app trains that, 20 to 30 minutes a day, on Android and the web. It works offline and without an account.

## What is inside

| Part | Content |
|---|---|
| Today | Seven exercises that adapt to each skill, a daily challenge, a streak |
| Question bank | 183 written questions in 60+ topics and 4 difficulties. Every option explains why it is right or wrong |
| Generated puzzles | Sequences, syllogisms, orderings, liar puzzles and base-rate problems. Each is solved by exhaustive search while it is made, so the answer is proven |
| Critical thinking lab | 8 cases taken apart step by step: claim, assumptions, evidence, counterargument, own conclusion |
| Biases and methods | 12 biases and 12 problem-solving frameworks, each with examples, limits and practice |
| Decisions | 6 branching simulations, scored on six dimensions of *how* you decided |
| Debate | 10 motions. Three rounds against an opponent, then you argue the other side |
| Also | 24 creative prompts, 27 scenarios, 6 cause maps, 3 system simulations, 9 articles, 16 fallacies |
| Path | 8 levels. An assessment (80%) and an assignment complete a level. Lessons can be skipped |
| Progress | Seven skill ratings, accuracy, confidence calibration, weekly and monthly reports, reasoning patterns, journal |

Scores describe results in these exercises. They are not an IQ, and the app says so.

## Two coaches

- **Built in:** a rule-based Socratic dialogue (`js/core/coach.js`, `reasoning.js`). It recognises patterns in the text, such as absolutes, guessed motives or sunk costs, and asks about them. It does not understand meaning, and the app tells the user so.
- **AI coach:** used when the person is signed in to a server that has an `AI_API_KEY`. The key stays on the server.

## Structure

```
js/core/   pure logic, no browser: taxonomy, scoring, scheduling, generators, reasoning, coach, simulations, merge, pack validation
js/data/   IndexedDB, store, API client, content repository
js/ui/     templates (every value is escaped), drawings, player, views
tools/     content source (text), compiler and validator
tests/     core.test.js (unit), browser.mjs (whole app), model-stub.mjs
```

`core` knows nothing of `data` or `ui`. A new exercise type needs a validator rule in `pack.js`, a renderer in `player.js` and a parser in `build.mjs`.

```bash
node tools/build.mjs            # after any change: validates the content, writes content/ and sw.js
npm test
npx http-server . -p 8123       # any static server works
node tests/browser.mjs          # needs playwright; set CHROME to use an installed Chrome
```

## Adding questions

**In the app:** add to `tools/content/*.txt` and build. The compiler rejects missing explanations, more than one right answer, broken simulation paths and so on.

```
== log-ded-9 | deductive | 2 | Title
The situation. The question?
O: what it trains
+ The right answer :: why it is right
- A wrong answer :: why it is wrong
A: how to think about it
U: where it helps
```

**Without a release:** an editor publishes a pack on the server with `PUT /api/editor/packs/{id}` and `{"title", "published", "content": {"questions": [...]}}`, in the format of `content/core.json`. Apps connected to the server load it at the next start and validate it again.

## Server (optional)

`java/viveka`: Java 21, Spring Boot, PostgreSQL, Flyway, in layers (controller, service, impl, repository, dto).

```bash
cd java/viveka && cp .env.example .env    # JWT_SECRET, DATABASE_PASSWORD, optionally AI_API_KEY
docker compose up --build                 # http://localhost:8080
```

Put it behind HTTPS, then enter its address in the app under Settings.

| Endpoint | Purpose |
|---|---|
| `POST /api/auth/register`, `/login` | JWT for 30 days; 8 wrong passwords lock the address for 15 minutes |
| `POST /api/sync` | Sends changes and receives those of other devices |
| `POST /api/coach/chat`, `/review`, `GET /status` | AI coach, debate partner and review of written answers |
| `GET /api/content/packs`, `/{id}` | Published content packs |
| `GET, PUT, DELETE /api/editor/packs` | Needs the EDITOR role |
| `DELETE /api/account` | Deletes the account and all its data |

**Decisions worth knowing**

- *Sync* uses a number from a database sequence and not timestamps. A row lock on the user keeps one person's numbers in commit order, so a device can never skip a change.
- *Conflicts:* attempts never change, so they are only added. For texts the later edit wins. Learning progress is merged field by field.
- *Tokens cannot be revoked* before they expire. For a personal server that is a fair trade against session storage. Change `JWT_SECRET` to sign everyone out.
- *The login guard is in memory.* With several instances, move it to a shared store. The AI limit is in the database already.

Fonts: Rethink Sans and Literata, SIL Open Font License (`fonts/`).
