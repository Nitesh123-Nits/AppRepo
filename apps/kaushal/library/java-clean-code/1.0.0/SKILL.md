---
name: java-clean-code
description: "Applies concrete clean-code rules to Java - naming, method shape, nesting, comments, null handling and duplication. Use when writing, reviewing or tidying Java classes, or when the user asks for readable, clean or maintainable Java."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Java Clean Code

## Purpose

Make Java code that a teammate can change safely without asking its author. "Clean" here means measurable things: a name says what a value is, a method works at one level of detail, and a reader never has to hold more than a few facts in mind.

## Scope

Covers names, methods, classes, comments, nulls and duplication inside a Java module. It does not cover module boundaries (use hexagonal-architecture) or object design (use solid-in-practice).

## When to use

- Writing new Java production or test code.
- Reviewing a change for readability.
- Tidying a class you are about to modify anyway.

## When not to use

- Generated code (OpenAPI, protobuf, MapStruct). Fix the generator input.
- Hot loops where a profiler has shown that the readable version is too slow. Keep the fast version and say why in a comment.

## Prerequisites

- Java 17 or later.
- A formatter in the build (Spotless or google-java-format), so that layout is never a review topic.

## Core principles

- Code is read far more often than it is written, so spend effort on the reader.
- Consistency with the surrounding file beats your personal preference.
- A small improvement in each change beats a large cleanup that nobody can review.

## Mandatory engineering rules

1. Name values by meaning and unit: `timeoutMillis`, `unpaidInvoices`. Never `data`, `info`, `temp`, `list1` or `flag`.
2. Name methods by effect. `find…` returns an `Optional`, `get…` throws when the value is missing, `is…` and `has…` return a boolean and change nothing.
3. Keep one level of detail per method. If a comment introduces a block inside a method, extract the block and turn the comment into its name.
4. Return early on invalid cases. Nest at most two levels; a third level means that a method or a type is missing.
5. Take at most four parameters. Beyond that, pass a record. Two adjacent parameters of the same type are a bug waiting to happen, so wrap them in value types (`CustomerId`, `OrderId`).
6. Never pass a boolean that selects behaviour (`save(order, true)`). Write two methods or pass an enum.
7. Never return `null` for a collection (return an empty one) or for a lookup (return `Optional`). Never use `Optional` as a field or a parameter.
8. Make fields `final` and prefer records for data. Mutable state needs a reason.
9. Comment why, never what. Delete commented-out code, because version control remembers it.
10. Replace magic numbers with a named constant that includes the unit, or a `Duration`.
11. Extract duplication on its third appearance, and only when the copies change for the same reason.

## Recommended implementation patterns

- Guard clauses at the top, the normal path unindented below.
- A `record` with a compact constructor for a value that has rules.
- A `switch` expression over a sealed type or an enum instead of an `if` chain on strings.
- Static factory names such as `Money.ofMinor(1050, "INR")` where a constructor call would be ambiguous.

## Project structure

```
orders/
├── Order.java            # one public type per file
├── OrderId.java          # value types next to the concept they identify
├── PlaceOrderService.java
└── OrderRepository.java
```

## Naming conventions

- Classes are nouns (`InvoiceCalculator`), never `Manager`, `Helper` or `Util` unless every member really is a stateless utility.
- Booleans read as a claim: `isExpired`, `hasStock`.
- Constants use `UPPER_SNAKE_CASE`; enum types are singular (`OrderStatus`).
- Tests read as sentences: `rejectsExpiredCoupon`.

## Security requirements

- Keep secrets and personal data out of `toString()`. Override it in records that carry them, because the generated version prints every component.
- Validate in the constructor, so an invalid object cannot exist.

## Performance considerations

- Readability comes first. Change a clean version only with a JMH or profiler result in hand.
- Do not concatenate strings in a loop, and do not compile a `Pattern` on every call.

## Testing requirements

- Each extracted rule has a test that names the rule.
- Refactoring for readability changes no test assertion. If one must change, behaviour changed.
- Constructors that validate have one test for each rejected case.

## Anti-patterns

- `catch (Exception e) {}` or a catch that only logs and carries on.
- A `Utils` class that grows without limit. Move each method to the type it works on.
- An interface with a single implementation, added "for later".
- Clever stream pipelines longer than about five steps. Name the intermediate results, or write a loop.

## Code examples

- [`examples/Coupon.java`](examples/Coupon.java): Guard clauses, a value type and named constants in place of flags and nesting.

## Implementation checklist

- [ ] No name in the change needs its surrounding code to be understood.
- [ ] No method mixes business decisions with parsing, SQL or HTTP details.
- [ ] No boolean parameter selects behaviour.
- [ ] No method returns null where `Optional` or an empty collection would do.
- [ ] The formatter and static analysis pass without new suppressions.

## Definition of Done

- A teammate who did not write the code can explain each changed method in one sentence.
- Behaviour is unchanged, or the change in behaviour has its own test and commit.

## References

- [Google Java Style Guide](https://google.github.io/styleguide/javaguide.html)
- [Java records (JEP 395)](https://openjdk.org/jeps/395)
