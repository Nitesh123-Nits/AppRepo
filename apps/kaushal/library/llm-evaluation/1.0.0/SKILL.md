---
name: llm-evaluation
description: "Builds evaluation for LLM features - datasets, code and model graders, judge calibration, repeated runs, regression gates, hallucination checks and production monitoring. Use when measuring LLM quality, comparing prompts or models, setting up evals in CI, or investigating quality drops."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# LLM Evaluation and Observability

## Purpose

Replace "it looks better" with a number you can trust and examples you can read.

## Scope

Covers quality of LLM features before and after release. General model benchmarks are out of scope.

## When to use

- Before changing a prompt, model, retriever or tool.
- Users complain, and nobody can tell how often it happens.

## When not to use

- Exact outputs from ordinary code. Use unit tests.

## Prerequisites

- Access to real inputs, with consent and redaction, and someone who can judge a good answer.

## Core principles

- Read outputs first. Metrics come after you know how it fails.
- Grade the simplest way that works: code, then a model, then people.
- An evaluation you do not run on each change protects nothing.

## Mandatory engineering rules

1. Collect 50 to 200 cases from real use. Add hard, rare, hostile and unanswerable ones.
2. Read failures and sort them into named types, and build graders for the types that matter.
3. Use code graders where possible: schema, exact fields, citations that exist, tests that pass.
4. For a model as judge, ask one clear question per criterion with a pass or fail answer and a reason. Avoid scores from 1 to 10.
5. Check the judge against at least 50 human labels, and report how often it agrees on passes and on failures separately.
6. Hide which version produced an answer, and swap the order in comparisons, because judges prefer the first and the longer one.
7. Run each case several times, and report the pass rate with its uncertainty. With 100 cases, a difference of 3 points usually means nothing.
8. Keep a held-out set that you do not look at while tuning.
9. Block a release when a critical case fails or the rate falls beyond an agreed margin.
10. Measure cost and latency in the same run.
11. In production, record version, tokens, latency and user signals, and review a random sample every week.
12. Turn each production failure into a case.

## Recommended implementation patterns

- Faithfulness: split the answer into claims, and check each against the sources.
- For agents, grade the end state and the number of steps, not one expected path.
- Compare versions in pairs on the same cases. This needs fewer cases than comparing averages.

## Project structure

```
evals/
├── datasets/triage.jsonl     # input, expected, tags, source
├── graders/
├── run.py
└── reports/2027-01-02-triage-v3.md
```

## Naming conventions

- Case ids are stable. Tags name the failure type: `wrong-date`, `invented-source`.

## Security requirements

- Remove personal data from datasets, and control who can read them.
- A judge that reads untrusted output can be injected too. Separate and delimit it.

## Performance considerations

- Run a small set on each change and the full set every night.
- Cache answers by model, prompt version and input.

## Testing requirements

- Test the graders: known good and known bad answers must be graded correctly.
- Give a deliberately worse prompt to the pipeline. It must be blocked.

## Anti-patterns

- One average over everything, which hides a category that always fails.
- Writing cases after looking at what the system can do.
- Tuning on the test set.
- Judging a model with itself and without calibration.

## Code examples

- [`examples/compare.py`](examples/compare.py): Paired comparison of two versions, with an interval instead of a single number.

## Implementation checklist

- [ ] Cases come from real use and include unanswerable ones.
- [ ] Graders were checked against human labels.
- [ ] Results show uncertainty and a breakdown by type.
- [ ] The release gate runs automatically.
- [ ] Production samples are reviewed on a schedule.

## Definition of Done

- You can say how good the feature is, how sure you are, and what fails most.
- A worse version cannot reach users unnoticed.

## References

- [Anthropic: define success and build evaluations](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)
- [Your AI product needs evals](https://hamel.dev/blog/posts/evals/)
