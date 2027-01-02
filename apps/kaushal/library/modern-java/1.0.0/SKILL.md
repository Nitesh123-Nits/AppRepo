---
name: modern-java
description: "Guides the use of modern Java features (records, sealed types, pattern matching, switch expressions, text blocks, sequenced collections, streams, Optional) by LTS version. Use when writing Java 17, 21 or 25 code or upgrading from Java 8 or 11."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Modern Java (17, 21, 25)

## Purpose

Use the language as it is today, so that models are immutable, cases are checked by the compiler, and less code needs reviewing.

## Scope

Covers language and core library features up to Java 25, by LTS release. Threads are in java-concurrency.

## When to use

- Writing new code on Java 17 or later.
- Modernising code written in Java 8 style.

## When not to use

- Libraries that must still support Java 8 or 11.
- Preview features in production. They can change or vanish in the next release.

## Prerequisites

- The `release` level in the build. Check it before using a feature.

## Core principles

- Immutable by default. Mutability is a local optimisation.
- Let the compiler check that every case is handled.
- Streams are for transforming data. Loops are for effects.

## Mandatory engineering rules

1. Model data carriers as records, and validate in the compact constructor. Copy collections with `List.copyOf` there, because a record is only shallowly immutable.
2. Do not use records as JPA entities. They fit projections, embeddables (Hibernate 6.2 and later) and DTOs.
3. Model closed sets of outcomes as a sealed interface with records, and consume them with a `switch` that has no `default`. Adding a case then breaks the build where it must be handled. Needs Java 21.
4. Use `var` only when the right-hand side makes the type obvious.
5. Return `Optional` from lookups. Never call `get()` on one; use `orElseThrow`, `map` or `ifPresent`.
6. Use `orElseGet` when the fallback costs something, because `orElse` always evaluates its argument.
7. Return unmodifiable collections from public methods. `stream.toList()` is unmodifiable, `Collectors.toList()` promises nothing.
8. Keep side effects out of `map`, `filter` and `peek`.
9. Do not use `parallelStream()` in a server. It shares the common pool with everything else in the process.
10. Use `java.time` only: `Instant` for moments, `LocalDate` for dates, `ZonedDateTime` for future local appointments. Inject a `Clock`.
11. Use `BigDecimal` or integer minor units for money, and compare `BigDecimal` with `compareTo`, because `equals` also compares scale.
12. Choose collections on purpose: `ArrayList` by default, `EnumMap` for enum keys, `ArrayDeque` for stacks and queues, `LinkedHashMap` when order matters.

## Recommended implementation patterns

- Java 17: records, sealed classes, text blocks, `instanceof` patterns, switch expressions.
- Java 21: record patterns, pattern matching for `switch`, virtual threads, sequenced collections (`getFirst`, `reversed`).
- Java 25: scoped values, flexible constructor bodies, module imports, and virtual threads that no longer pin in `synchronized` (fixed in 24).
- Text blocks for SQL and JSON. Never format user input into SQL.

## Project structure

```
pom.xml                  # <maven.compiler.release>21</maven.compiler.release>
src/main/java/…/PaymentResult.java   # sealed interface and its records in one file
```

## Naming conventions

- Record components are nouns without `get`: `order.total()`.
- Type variables are single letters, or a short word when there are several.

## Security requirements

- Never deserialise untrusted data with Java serialization. Use JSON with explicit types.
- Override `toString` in records that hold secrets.
- Use `SecureRandom` for tokens, never `Random` or `Math.random`.

## Performance considerations

- Give collections an initial size when it is known and large. `HashMap.newHashMap(n)` (Java 19) accounts for the load factor.
- Use primitive streams or arrays in numeric hot paths, to avoid boxing.

## Testing requirements

- One test for each sealed case, so that a new case without a test stands out.
- Test time logic with a fixed `Clock`, including a daylight-saving change and 29 February.

## Anti-patterns

- `Optional` fields, parameters, and `Optional<List<T>>`.
- A `default` branch on a sealed or enum switch, which hides new cases.
- `Collectors.toMap` without a merge function on data that can contain duplicates.
- Nested streams that turn a join into O(n²). Index one side in a map first.

## Code examples

- [`examples/PaymentResult.java`](examples/PaymentResult.java): A closed set of outcomes that the compiler forces every caller to handle.

## Implementation checklist

- [ ] The build's `release` matches the features used.
- [ ] Switches over sealed types and enums have no `default`.
- [ ] Public methods return unmodifiable collections.
- [ ] No `Optional.get()`, `parallelStream()` or `java.util.Date` in new code.
- [ ] Time-dependent code takes a `Clock`.

## Definition of Done

- The code compiles at the declared release level without preview flags or warnings.
- Adding a new outcome fails to compile wherever it needs a decision.

## References

- [Java language changes by release](https://docs.oracle.com/en/java/javase/25/language/java-language-changes-release.html)
- [Pattern matching for switch (JEP 441)](https://openjdk.org/jeps/441)
