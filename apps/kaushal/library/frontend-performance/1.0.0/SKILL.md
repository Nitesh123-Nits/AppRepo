---
name: frontend-performance
description: "Measures and improves web performance - LCP, INP, CLS, bundle size, images, fonts, rendering, caching and budgets. Use when a page is slow or janky, Core Web Vitals or Lighthouse scores are poor, bundles grow, or when reviewing frontend changes for performance."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Frontend Performance and Core Web Vitals

## Purpose

Make pages appear quickly, react at once and stay still, on the phones and networks that users have.

## Scope

Covers loading and interaction in browsers. API speed is in postgresql-engineering and redis-caching.

## When to use

- A page is slow or fails Core Web Vitals.
- Before adding a large dependency.

## When not to use

- Micro-optimisation without a measurement.

## Prerequisites

- Field data (your own measurements or the Chrome UX Report), and a mid-range Android phone or its emulation.

## Core principles

- Field data decides. Lab tools explain.
- Good means, at the 75th percentile: LCP up to 2.5 s, INP up to 200 ms, CLS up to 0.1.
- The fastest code is the code you do not send.

## Mandatory engineering rules

1. Find out which metric, on which page and device, before changing anything.
2. For LCP, split the time: server response, resource delay, download, rendering. Fix the largest part.
3. Put the main image into the HTML with `fetchpriority="high"`, and never load it lazily.
4. Serve images in AVIF or WebP with `srcset`, `sizes`, and `width` and `height`. Lazy-load those below the fold.
5. Send HTML with content. Do not make the first view wait for JavaScript.
6. Split by route, and load heavy parts (editor, charts, maps) on demand.
7. Set a budget for JavaScript per route (for example 170 KB compressed), and fail CI above it.
8. For INP, keep tasks under 50 ms: yield between chunks, move heavy work to a worker, render less.
9. Show feedback for a tap in the next frame, and do the slow part afterwards.
10. Reserve space for images, ads, embeds and late banners.
11. Use one or two fonts as subset WOFF2 files with `font-display: swap` and a fallback adjusted with `size-adjust`.
12. Cache hashed files for a year as `immutable`, and HTML briefly.
13. Load third-party scripts late, and measure the page without them once.

## Recommended implementation patterns

- `content-visibility: auto` for long pages.
- `preconnect` to one or two origins that the first view needs.
- Virtualise lists beyond a few hundred rows.
- `startTransition` and `useDeferredValue` for searches over large lists.

## Project structure

```
performance/
├── budgets.json
├── vitals.ts          # sends field data
└── notes/2027-01-home.md
```

## Naming conventions

- Name measurements after the user's goal: `search-results-visible`.

## Security requirements

- Field data contains no personal data and no full URLs with parameters.

## Performance considerations

- Test with 4x CPU slowdown and Slow 4G.
- Compare medians of at least five runs.

## Testing requirements

- Lighthouse CI or a bundle check on each pull request.
- Watch field data for two weeks after a change.

## Anti-patterns

- Chasing a Lighthouse score of 100 while field data is poor.
- `memo` around everything.
- A spinner for content that the server could have sent.
- Importing a whole library for one function.

## Code examples

- [`examples/vitals.ts`](examples/vitals.ts): Sends real users' measurements with the element to blame and no personal data.

## Implementation checklist

- [ ] The problem is shown in field data, by metric and page.
- [ ] The main image is in the HTML and not lazy.
- [ ] The JavaScript budget is enforced in CI.
- [ ] No content moves after it has appeared.
- [ ] Before and after numbers come from the same setup.

## Definition of Done

- The 75th percentile meets the targets for mobile visitors.
- A change that breaks the budget cannot be merged unnoticed.

## References

- [web.dev: Web Vitals](https://web.dev/articles/vitals)
- [web.dev: optimize LCP](https://web.dev/articles/optimize-lcp)
- [web.dev: optimize INP](https://web.dev/articles/optimize-inp)
