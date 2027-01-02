---
name: frontend-testing
description: "Designs frontend tests with Vitest or Jest, Testing Library, MSW and Playwright - what to test at which level, queries by role, network mocking, stable end-to-end tests and visual checks. Use when adding frontend tests, fixing flaky tests, or reviewing test quality."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Frontend Testing

## Purpose

Catch broken user journeys before users do, with tests that survive a refactoring.

## Scope

Covers web interfaces. Backend tests are in spring-boot-testing.

## When to use

- Adding or reviewing frontend tests.
- End-to-end tests are slow or flaky.

## When not to use

- Checking that a library works.

## Prerequisites

- Vitest or Jest, Testing Library with `user-event`, Mock Service Worker, and Playwright.

## Core principles

- The more a test resembles real use, the more it is worth.
- Static checks first: types and linting find many mistakes for free.
- Few end-to-end tests, for journeys that earn money or trust.

## Mandatory engineering rules

1. Query by role and name (`getByRole("button", { name: "Pay" })`). Use a test id only when nothing visible identifies the element.
2. Act with `user-event`, and not with `fireEvent` or by calling handlers.
3. Assert what appears, not internal state, class names or the number of renders.
4. Fake at the network with MSW, so that your client, cache and error handling are tested too.
5. Test loading, empty, error and retry for each screen with data.
6. Wait for conditions: `findBy…`, and web-first assertions such as `await expect(locator).toBeVisible()`. Never a fixed pause.
7. Put pure logic into plain functions, and test it without rendering.
8. Run end-to-end tests against a real build with their own data, and create state through the API instead of through screens.
9. Make every end-to-end test independent, so that they can run in parallel.
10. Save a trace, a screenshot and a video when a test fails in CI.
11. Quarantine a flaky test on the same day, and fix or delete it within a week.
12. Add one accessibility check with axe per main page.

## Recommended implementation patterns

- One test for a whole form journey instead of ten for its parts.
- Visual comparison for design system stories, in one fixed browser image.
- Fix the clock and random values for stable output.

## Project structure

```
src/features/checkout/checkout.test.tsx
src/test/handlers.ts         # shared network fakes
e2e/checkout.spec.ts
playwright.config.ts
```

## Naming conventions

- Titles state behaviour: "keeps the cart when payment fails".

## Security requirements

- Keep test accounts out of production, and take passwords from CI secrets.
- Include one test that a signed-out visitor sees no private page.

## Performance considerations

- Keep component tests under a few minutes in total. Reuse the signed-in state in Playwright.

## Testing requirements

- Break the feature by hand, and see the test fail.
- Repeat new end-to-end tests 20 times with `--repeat-each=20` before merging.

## Anti-patterns

- Snapshots of whole pages that everyone updates without reading.
- Mocking your own hooks and components.
- `waitForTimeout(3000)`.
- End-to-end tests for each validation rule.

## Code examples

- [`examples/checkout.spec.ts`](examples/checkout.spec.ts): One journey, found by role, with a failure from the network and no fixed waits.

## Implementation checklist

- [ ] Elements are found by role, label or text.
- [ ] The network is faked, own modules are not.
- [ ] Error and empty states are tested.
- [ ] No fixed waits exist.
- [ ] New end-to-end tests passed 20 times in a row.

## Definition of Done

- A refactoring without a change in behaviour breaks no test.
- The team trusts a red build enough to stop and look.

## References

- [Testing Library: guiding principles](https://testing-library.com/docs/guiding-principles)
- [Playwright best practices](https://playwright.dev/docs/best-practices)
- [Mock Service Worker](https://mswjs.io/docs/)
