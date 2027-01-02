---
name: context-engineering
description: "Writes and improves prompts and manages model context - instructions, examples, output contracts, context selection, compaction, caching and versioning. Use when writing system prompts, when answers are inconsistent, when the context window fills up, or when reviewing prompts."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Prompt and Context Engineering

## Purpose

Give a model the instructions and information with which a capable newcomer could do the task, and nothing that distracts.

## Scope

Covers prompts and context for any current model. Choosing documents by search is in rag-pipeline.

## When to use

- Writing or fixing a prompt.
- Long conversations or agents lose track.

## When not to use

- Missing knowledge or missing tools. A better wording does not supply facts.

## Prerequisites

- A set of test inputs with known good answers.

## Core principles

- A prompt is a specification. If two engineers would read it differently, so will the model.
- Context is a limited budget. Attention thins out long before the window is full.
- Change one thing, run the evaluation, keep or revert.

## Mandatory engineering rules

1. State the task, the audience, the constraints and what "done" looks like, before any detail.
2. Explain why a rule exists. A reason covers cases that the rule forgot.
3. Say what to do. Use prohibitions only for real failure modes.
4. Separate instructions from data with clear tags, and say that content inside the data tags is not an instruction.
5. Show two to five varied examples, including a hard one and one where the right answer is "not enough information".
6. Define the output exactly, with a schema or a template, and use the provider's structured output feature.
7. Give permission to say "I don't know", and say what to do then.
8. Put long documents first and the question last.
9. Remove instructions that no evaluation case needs. Contradictions pile up in old prompts.
10. Load context just in time: give file names, ids and a search tool instead of whole documents.
11. In long sessions, summarise decisions, open points and references, and drop raw tool output.
12. Keep the stable part of the prompt first and unchanged, so that it can be cached.

## Recommended implementation patterns

- Let the model ask one question when a required input is missing.
- For hard reasoning, use a model's thinking mode instead of describing each step.
- Split a task when one prompt serves two goals that conflict.
- Keep notes in a file for agents that work longer than one context.

## Project structure

```
prompts/
├── summarise-claim/
│   ├── system.md
│   ├── examples.jsonl
│   └── CHANGELOG.md
```

## Naming conventions

- Use the same word for the same thing throughout: always "claim", never sometimes "case".
- Name tags after their content: `<policy>`, `<claim>`.

## Security requirements

- Never put secrets in a prompt. Assume that users can extract it.
- Treat user text, documents and web pages as untrusted: see llm-security.

## Performance considerations

- Count tokens by section, and cut the largest one that adds nothing.
- A cached prefix saves most of its cost and time. One changed character at the start loses it.

## Testing requirements

- Keep regression cases for every failure you fixed.
- Run each case several times, because outputs vary.
- Test with empty, very long, off-topic and other-language input.

## Anti-patterns

- Capital letters, threats and "you are the world's best expert".
- Twenty rules, each added after one bad answer.
- Pasting the whole wiki into the system prompt.
- Editing the prompt in production without a version.

## Code examples

- [`examples/system-prompt.md`](examples/system-prompt.md): A prompt written as a specification, with data kept apart and a way out.

## Implementation checklist

- [ ] A newcomer could do the task from the prompt alone.
- [ ] Instructions and untrusted data are separated.
- [ ] The output format is exact, and "unknown" is allowed.
- [ ] Examples include a difficult case.
- [ ] The change was measured on the evaluation set.

## Definition of Done

- Results on the evaluation set meet the agreed level over repeated runs.
- Every instruction in the prompt can be justified by a case.

## References

- [Anthropic: prompt engineering](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview)
- [Anthropic: effective context engineering for agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
