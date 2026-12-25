# Mobile Mastery

A learning platform for mobile engineering, written for a backend engineer (Java, Spring Boot) moving into Flutter, React Native and Swift. It is a plain HTML, CSS and JavaScript PWA that also ships as an Android app through the repository's Capacitor build. There is no server and no account: progress, notes and bookmarks live on the device.

## What is in this version

| Area | State |
|---|---|
| Flutter track | **Complete.** 15 modules in 4 levels, 15 lessons, about 26,000 words, 75 quiz questions, 42 exercises with reference solutions, 45 interview questions, official-docs links in every lesson |
| React Native track | **Complete.** 8 modules in 4 levels (JavaScript and TypeScript through the New Architecture, testing, internals and enterprise production), 8 lessons covering all 99 topics from the specification |
| Swift track | **Complete.** 10 modules (Swift fundamentals through production iOS engineering), 10 lessons covering every topic in the specification |
| Comparison | Flutter vs React Native vs native iOS: concept table, twelve engineering areas and when to choose each |
| Learning engine | Dashboard with next lesson and goals, track "spine" view, lesson reader with objectives, on-this-page navigation, notes, bookmarks, previous and next |
| Practice | Quizzes, exercises (hints, then reference solution) and interview questions with difficulty filters |
| Search | Full-text over lessons, exercises and questions with filters for track, level, type, status and bookmarks; highlighted snippets |
| Progress | Completion per track, quiz best scores, 14-day activity, streak, milestones, history, backup export and import |

### Not built in this pass

The specification has six delivery phases. This version covers phases 1 to 3 for all three tracks (33 lessons, about 62,000 words including code, 165 quiz questions, 96 exercises, 99 interview questions). Not built:

- Phases 4 and 5: the projects academy, mobile system design, performance, security and debugging academies, mock interviews, custom learning paths.
- Accounts, cloud sync and a backend. Data stays on the device by design; use Export backup to move it.
- A code snippet library beyond the per-block copy buttons.
- Running code. See "Honesty rules" below.

## Honesty rules

These come from the specification and are enforced by the build:

- **No fake progress.** A module without a written lesson shows "Outline", and a track with no written lessons shows no percentage. A level milestone is earned only when every module of that level is a finished lesson.
- **Code is labelled.** There is no Dart or Swift runtime in the app or in CI, so exercise solutions are marked "reference code, not executed". Treat them as studied examples and run them in your own project.
- **Official sources.** Every lesson links to official documentation, and the build rejects links to hosts outside an allowlist.
- **Version awareness.** Lessons state version-sensitive facts with care. Lesson 3 carries a note that Flutter 3.50 (Dart 3.14, November 2026) moved the bundled Material and Cupertino libraries to the `material_ui` and `cupertino_ui` packages. Where I could not confirm a detail (for example the current default renderer per platform), the lesson says to check the documentation for your version.

## Architecture

```
index.html            shell, loads scripts in order
js/core.js            pure logic (progress, streaks, search index, scoring, backup sanitising); unit tested
js/content.js         GENERATED from tools/content by tools/build.mjs; committed
js/md.js              small Markdown renderer and syntax highlighter (dart, swift, ts, kotlin, java, bash, yaml, json)
js/store.js           localStorage persistence (key mm.v1), backup export and import
js/icons.js           inline SVG icons
js/app.js             hash router and all views
css/app.css           design tokens, layout (rail on wide screens, tab bar on phones), dark theme
sw.js                 service worker: precaches the shell, network-first for pages
tools/build.mjs       content compiler and validator
tools/content/        the source of truth for all learning content
tests/core.test.js    unit tests for js/core.js
```

Design decisions:

- **Web-first PWA plus Android wrapper.** Matches the other apps in this repository: `apps/mobile-mastery` is the single source, `native/apps.json` registers the Capacitor build and `pages.yml` publishes the web version.
- **Vanilla JavaScript, no framework or runtime dependencies.** The content is large but the interactions are simple; this keeps the app small, offline-friendly and free of supply-chain churn.
- **Content as Markdown, compiled and validated at build time.** Authors write lessons as text; the build refuses malformed content instead of shipping it.
- **Pure core, thin views.** Everything that can be wrong (progress, streaks, scoring, search ranking) is a pure function covered by tests.
- **On-device only.** No backend means no accounts, no network failure modes and nothing to secure beyond the device. The cost is no cross-device sync, so backups are a first-class feature.
- **The "spine".** Each track is shown as a vertical line of modules whose nodes fill as lessons are completed, in the track colour (Flutter blue, React Native teal, Swift orange). It shows sequence and progress in one picture.

## Content model

Source files:

- `tools/content/outline/<track>.txt` defines tracks, levels and modules with their topic lists.
- `tools/content/<track>/NN-name.md` holds one lesson for a module marked `lesson` in the outline.
- `tools/content/compare.md` is the comparison page.

Outline format:

```
track: flutter | Flutter Development Mastery | Dart | One-line description | #2563eb
L 1 | Absolute Beginner
M f-m01 | 1 | Introduction to Flutter | lesson
- Topic one
- Topic two
M rn-1 | | React Native Fundamentals | outline
```

Lesson format (front matter, content sections, then four reserved sections):

```
---
id: f-m04
module: f-m04
title: UI Development
blurb: One or two sentences.
mins: 55
objectives: First objective | Second objective | Third objective
prereqs: f-m03
links: Title | https://docs.flutter.dev/... ;; Title | https://dart.dev/...
---
## Any content heading
Body text, tables, code fences, and callouts: > [!NOTE] / > [!TIP] / > [!WARN]

## Summary
## Knowledge check
### Question text?
- wrong option
- [x] right option
Why: explanation.

## Exercises
### Title {easy|medium|hard}
Statement. Then Input:, Expected:, Complexity:, Hint: (repeatable), Solution: with a code fence, Explain:

## Interview
### Question {beginner|intermediate|advanced}
Short:, Detail:, Mistake:, Follow-up: a | b
```

## Validation (what the build enforces)

`node tools/build.mjs` fails with a list of problems unless every written lesson has: at least three content sections, three objectives, a summary, four quiz questions with exactly one correct option each, two exercises, three interview questions and two official-docs links; unique ids; prerequisites that exist; and a lesson file for every outline module marked `lesson`.

It also checks **topic coverage**: every topic listed in the outline for a module must appear in that module's lesson text (matched on word stems), so the written curriculum cannot silently drift from the specification.

`--check` additionally fails if the committed `js/content.js` is not what the content would produce. `--dev` reports problems but still writes output, for working on a half-finished track.

## How to add a lesson

1. Pick a module in `tools/content/outline/<track>.txt` and change `outline` to `lesson`.
2. Create `tools/content/<track>/NN-name.md` following the format above, covering every topic in the outline.
3. Run `node tools/build.mjs` and fix what it reports.
4. Run the tests: `node --test tests/*.test.js`.
5. Commit the lesson and the regenerated `js/content.js`.

Lessons are discovered automatically: every `.md` file in any directory under `tools/content/` (other than `outline/`) is read, and its `module` must match an outline module. A track shows progress as soon as it has one written lesson.

## How to add a track

Add `tools/content/outline/<id>.txt` with a `track:` header, levels and modules, and a lesson directory when the first lesson is written. Choose a colour with enough contrast on both themes: the UI derives its text colour from it.

## Setup and development

No install step. From the repository root:

```bash
node apps/mobile-mastery/tools/build.mjs            # validate content, regenerate js/content.js
node apps/mobile-mastery/tools/build.mjs --check    # CI mode
node --test apps/mobile-mastery/tests/*.test.js     # unit tests
cd apps/mobile-mastery && python3 -m http.server 8765   # then open http://localhost:8765
```

Bump `VERSION` in `sw.js` whenever you ship changes to the app shell so installed copies update.

## Deploy

- **Web:** `.github/workflows/pages.yml` copies the app into the GitHub Pages site (without `tools/` and `tests/`) on every push to `main`.
- **Android:** the app is listed in `native/apps.json` (id `mobile-mastery`, package `io.github.nitesh123nits.mobilemastery`); `build.yml` builds a signed APK per push to `main`. Icons and splash sources are in `native/icons/mobile-mastery/`.
- **CI checks:** `.github/workflows/mobile-mastery-tests.yml` runs the content validation, the staleness check, the unit tests and a syntax check, in three time zones.

## Testing

- `tests/core.test.js`: unit tests for progress, streaks across day boundaries, scoring, search ranking and filters, and backup sanitising (a hostile or foreign backup is rejected).
- Browser checks used during development (not committed): quiz grading, hints and solutions, completion, notes, bookmarks, persistence across reload, search with highlighting, backup export and import round trip, rejection of a foreign backup, offline load through the service worker, no horizontal overflow on phone and desktop widths in light and dark, and no console errors.

## Known limits

- Dart and Swift code is not compiled or executed anywhere in this project. It was written carefully against the official documentation, but treat any snippet as unverified until you run it. Package APIs (Riverpod, Dio, Drift, flutter_blue_plus, nfc_manager, Workmanager and others) change between releases, and the lessons say so where it matters.
- The lessons describe Flutter as of the 3.50 release. Check the release notes for newer changes.
- The app has not been tested on a physical Android device or through the Capacitor build in this environment.
