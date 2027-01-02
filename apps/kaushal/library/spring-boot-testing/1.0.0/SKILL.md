---
name: spring-boot-testing
description: "Designs and writes tests for Spring Boot applications with JUnit 5, Mockito, test slices, Testcontainers and WireMock. Use when adding tests, choosing between unit and integration tests, fixing flaky or slow suites, or reviewing test quality in Java."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Spring Boot Testing with JUnit, Mockito and Testcontainers

## Purpose

Get tests that fail when behaviour breaks and only then, and that are fast enough to run before every commit.

## Scope

Covers unit, slice and integration tests in Java. Browser tests are in frontend-testing.

## When to use

- Writing tests for new or changed code.
- The suite is slow, flaky, or passes while production breaks.

## When not to use

- Throwaway spikes.

## Prerequisites

- JUnit 5 or 6, AssertJ, Mockito, and Docker for Testcontainers.

## Core principles

- Test behaviour through a public entry point, not private structure.
- Put each risk in the cheapest test that can catch it.
- A flaky test is a bug. Fix it or delete it within a day.

## Mandatory engineering rules

1. Test business rules as plain Java, without Spring.
2. Use `@WebMvcTest` for the HTTP contract: status, body, validation and security.
3. Use a real database engine through Testcontainers for anything with SQL. H2 behaves differently exactly where it hurts.
4. Stub remote HTTP with WireMock, including timeouts, 500s and malformed bodies. Do not mock your own HTTP client class.
5. Mock only types you own, at a boundary. Prefer a small fake when a mock needs more than two stubs.
6. Assert the outcome. Use `verify` only when the call itself is the outcome, such as sending an email.
7. For every bug fix, write the failing test first.
8. Control time with a `Clock`, ids with a supplier, and wait with Awaitility. Never `Thread.sleep`.
9. Each test creates its own data and passes alone and in any order.
10. Use `@MockitoBean`. `@MockBean` is deprecated since Spring Boot 3.4 and gone in 4.0.
11. Know that `@Transactional` on a test hides commit-time problems such as constraint checks and after-commit listeners.

## Recommended implementation patterns

- `@ServiceConnection` on a container replaces manual property wiring.
- Test data builders with sensible defaults: `anOrder().paid().build()`.
- `@ParameterizedTest` for rules with many cases.
- Keep few distinct context configurations. Each new combination of mocks and properties starts another Spring context.

## Project structure

```
src/test/java/…/order/
├── OrderPricingTest.java        # plain Java, milliseconds
├── OrderControllerTest.java     # @WebMvcTest
├── OrderRepositoryTest.java     # @DataJpaTest + PostgreSQL
└── PlaceOrderIT.java            # whole application
```

## Naming conventions

- Name tests for the behaviour: `refusesToCancelAPaidOrder`.
- `*Test` runs on every build and `*IT` in the verify phase.

## Security requirements

- Test the refusals: no token, wrong role, another person's data.
- No production data or real credentials in fixtures.

## Performance considerations

- Start containers once per JVM and reuse them. Clean the data, not the container.
- Watch the slowest ten tests. They decide whether people run the suite.

## Testing requirements

- Mutation testing (PIT) on the core rules shows whether the tests would notice a change.
- Run concurrency-sensitive tests many times in CI.
- Coverage shows what is untested. It does not show what is tested well.

## Anti-patterns

- `@SpringBootTest` for everything.
- Mocks that return mocks.
- Asserting only `isNotNull()` or that no exception was thrown.
- Tests that repeat the implementation line by line.

## Code examples

- [`examples/RefundPolicyTest.java`](examples/RefundPolicyTest.java): Rules as a table, a fixed clock, and names that read as behaviour.

## Implementation checklist

- [ ] Every new rule has a plain Java test, including its boundary values.
- [ ] SQL runs against the production engine in tests.
- [ ] Remote failures (timeout, 500, bad body) are tested.
- [ ] No `sleep`, no dependence on order, no real network.
- [ ] Reverting the change makes at least one test fail.

## Definition of Done

- The suite passes ten times in a row, locally and in CI.
- A reader learns the rules of the feature from the test names.

## References

- [Testing in Spring Boot](https://docs.spring.io/spring-boot/reference/testing/index.html)
- [Testcontainers for Java](https://java.testcontainers.org/)
- [JUnit user guide](https://docs.junit.org/current/user-guide/)
