---
name: refactoring-legacy-code
description: "Guides safe refactoring of legacy code using characterization tests, seams, small behaviour-preserving steps and the strangler approach. Use when changing untested code, breaking up a large class, paying down technical debt, or replacing an old module."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Refactoring Legacy Code Safely

## Purpose

Improve the structure of code that you do not fully understand without changing what it does.

## Scope

Covers characterization tests, seams, step size, and gradual replacement of a module. It does not cover choosing a new architecture.

## When to use

- You must change code that has few or no tests.
- A class or method has grown until every change is risky.
- An old module has to be replaced while it stays in use.

## When not to use

- Code that is stable, rarely touched and understood. Leave it alone.
- Code that will be deleted soon.

## Prerequisites

- Version control and a build you can run locally in minutes.
- A way to observe the current behaviour: logs, a test environment or recorded inputs.

## Core principles

- Refactoring and changing behaviour are two different activities. Never do both in one commit.
- Pin what the code does today, including its bugs. Someone may depend on them.
- Small steps that always compile are faster than one large step that breaks.

## Mandatory engineering rules

1. Before editing, write characterization tests: run the code with real inputs and assert what it returns now, even when that looks wrong.
2. Record surprising behaviour as a finding. Do not fix it silently while refactoring.
3. Find a seam to isolate the code: a constructor parameter, an extracted interface, or an overridable method. Prefer the smallest one.
4. Use automated IDE refactorings (rename, extract, move, inline) before manual edits.
5. Commit after each green step. If tests have been red for more than about ten minutes, revert to the last green commit.
6. Keep moves and renames in commits of their own, so reviewers can skip them.
7. Improve only the code on the path of your current task, unless a debt item was agreed.
8. When replacing a module, run old and new behind one interface, compare outputs on real traffic, then switch gradually.
9. Delete the old path, its flag and its tests once the switch is complete. An unfinished migration is worse than the original.

## Recommended implementation patterns

- **Sprout:** put new logic in a new tested class and call it from the old one.
- **Wrap:** rename the old method, and add a new one with the old name that does extra work around it.
- **Parallel change:** add the new signature, move callers one at a time, remove the old one.
- **Strangler:** route one use case at a time to the new module.

## Project structure

```
billing/
├── LegacyInvoiceCalculator.java   # unchanged while callers move
├── InvoiceCalculator.java         # new interface
├── ComparingCalculator.java       # runs both, reports differences
└── TieredInvoiceCalculator.java   # replacement
```

## Naming conventions

- Name characterization tests for what happens, not what should happen: `returnsZeroForNegativeQuantity_currentBehaviour`.
- Mark temporary classes with the ticket that removes them.

## Security requirements

- Do not copy production personal data into fixtures. Mask it first.
- Side effects must not run twice during comparison: shadow calls never send emails, charge cards or write.

## Performance considerations

- Measure the path before and after. A cleaner structure that adds a query per row is a regression.

## Testing requirements

- Cover the branches you will touch with characterization tests.
- In comparison mode, log differences with the input's id and count them. Zero over a full business cycle (often a month end) is the exit criterion.
- Use golden-file tests for large text or JSON outputs.

## Anti-patterns

- The rewrite branch that lives for months.
- "While I was here" changes mixed into a refactoring commit.
- Adding mocks for every collaborator, which freezes the structure you want to change.
- Raising coverage with tests that assert nothing.

## Code examples

- [`examples/ComparingCalculator.java`](examples/ComparingCalculator.java): Runs old and new side by side and trusts only the old result.

## Implementation checklist

- [ ] Characterization tests exist for each branch I will touch.
- [ ] Each commit either changes structure or behaviour, never both.
- [ ] Surprising behaviour is written down and raised.
- [ ] Comparison ran over real inputs before the switch.
- [ ] The old path and its flag are deleted.

## Definition of Done

- The same inputs give the same outputs, shown by tests or a comparison log.
- The next change to this area is smaller than the last one was.

## References

- [Strangler Fig Application](https://martinfowler.com/bliki/StranglerFigApplication.html)
- [Parallel Change](https://martinfowler.com/bliki/ParallelChange.html)
