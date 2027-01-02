---
name: code-review-standards
description: "Reviews a diff or pull request in a fixed order (behaviour, data, security, concurrency, tests, readability) and reports findings with severity and a failure scenario. Use when asked to review code, check a PR, or prepare a change for review."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Code Review Standards

## Purpose

Find the defects that matter before they reach production, and say so in a way the author can act on.

## Scope

Covers reading a diff, ranking findings and writing comments. Also covers how to prepare a change so that it can be reviewed.

## When to use

- Reviewing a pull request, patch or working-tree diff.
- Checking your own change before asking someone else.

## When not to use

- Architecture decisions. Discuss them in a design document before code exists.
- Formatting. Let tools enforce it.

## Prerequisites

- The full diff, the reason for the change, and the code that calls what changed.
- A green build, or an explanation of why it is red.

## Core principles

- Review the behaviour that changed, not only the lines that changed.
- A finding without a failure scenario is an opinion. Label it as one.
- Correct and slightly ugly beats elegant and wrong.

## Mandatory engineering rules

1. Read the description first and state in one sentence what the change should do. If you cannot, ask before reading code.
2. Review in this order: correctness, data and migrations, security, concurrency and failure handling, tests, performance, readability. Stop early if an earlier step fails badly.
3. Open the callers of every changed public method. Many real bugs are in code that the diff does not show.
4. Give each finding a severity: **blocker** (data loss, security, wrong result), **should fix** (will hurt soon), **nit** (optional).
5. For blockers, give the input or sequence that breaks it and what happens. Example: "two requests with the same key both pass the check on line 40, so the card is charged twice".
6. Suggest a fix, or ask a real question. Never write only "this is wrong".
7. Check every new query for an index and a bounded result, and every new remote call for a timeout.
8. Check that each bug fix includes a test that fails without the fix.
9. Confirm that a deploy can run old and new code side by side: additive migrations, tolerant readers, flags for risky paths.
10. Keep changes under about 400 changed lines. Ask for a split above that, except for mechanical renames in their own commit.

## Recommended implementation patterns

- Read tests first. They show what the author believes the code does.
- For concurrency, pick two threads and walk through the worst interleaving.
- For money, time and permissions, review line by line and slowly.
- Approve with nits. Block only for blockers.

## Project structure

```
.github/
├── pull_request_template.md   # what, why, risk, how it was tested
└── CODEOWNERS                 # who must look at sensitive paths
```

## Naming conventions

- Prefix comments with the severity: `blocker:`, `should fix:`, `nit:`, `question:`.
- PR titles describe the effect: "Reject expired coupons at checkout", not "Fix bug".

## Security requirements

- Look for missing ownership checks: can user A pass user B's id?
- Look for secrets, tokens and personal data in code, logs and test fixtures.
- Treat changes to CI workflows, dependencies and authentication as sensitive. They need an owner's approval.

## Performance considerations

- Ask how many rows, calls and bytes this path handles at peak, not in the test.
- Flag queries or remote calls inside loops.

## Testing requirements

- Tests assert outcomes, not that a mock was called.
- Edge cases: empty, one, many, duplicate, null, maximum, and a repeated request.
- A test that cannot fail is a finding.

## Anti-patterns

- "LGTM" within a minute on a 600-line change.
- Twenty nits that hide one blocker.
- Demanding your preferred style when the codebase already has a convention.
- Reviewing only the happy path.

## Code examples

- [`examples/review-comment.md`](examples/review-comment.md): One finding written so the author can act on it.

## Implementation checklist

- [ ] I can state what the change does and why.
- [ ] I opened the callers of changed public code.
- [ ] Every blocker has a failure scenario and a suggested fix.
- [ ] Migrations and API changes are safe during a rolling deploy.
- [ ] Tests fail when the change is reverted.

## Definition of Done

- All blockers are fixed or explicitly accepted, with a name and a reason.
- The author knows which comments are optional.

## References

- [Google Engineering Practices: Code Review](https://google.github.io/eng-practices/review/)
