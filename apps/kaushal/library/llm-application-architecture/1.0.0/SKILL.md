---
name: llm-application-architecture
description: "Designs applications that call large language models - model gateway, model choice, structured output, validation, streaming, timeouts, cost control, fallbacks and tracing. Use when adding an LLM feature, choosing a model or framework (LangChain, Spring AI), or reviewing cost, latency or reliability of LLM calls."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# LLM Application Architecture

## Purpose

Use a language model as one unreliable but useful component, inside a system that stays predictable.

## Scope

Covers the application around the model. Retrieval is in rag-pipeline, autonomous loops in agent-workflows.

## When to use

- Adding a feature that calls an LLM.
- Cost, latency or quality of such a feature is out of control.

## When not to use

- A rule, a query or a classic classifier solves it. It will be cheaper, faster and testable.

## Prerequisites

- Twenty or more real examples of input and wanted output, before any prompt is written.

## Core principles

- The output is untrusted input to the rest of your system.
- Start with one call. Add steps only when an evaluation shows that they help.
- Models change and disappear. Your code should not notice.

## Mandatory engineering rules

1. Send all calls through one gateway in your code, which owns models, keys, timeouts, retries, logging and budgets.
2. Put the model name and parameters in configuration, and pin a dated version where the provider has one.
3. Ask for structured output with a schema, parse it strictly, and validate the meaning as well: known ids, allowed ranges.
4. On invalid output, retry once with the error message, and then fail in a defined way.
5. Keep decisions with consequences in code. The model proposes, and the code checks permissions, limits and totals.
6. Set a timeout, a maximum number of output tokens, and a budget per request, user and day.
7. Retry 429 and 5xx with backoff and jitter, and respect `Retry-After`. Do not retry refusals.
8. Stream to people. Validate the whole answer before a machine uses it.
9. Version prompts like code, and record the version with every call.
10. Log model, prompt version, tokens, latency, cost and outcome. Keep content only with consent and redaction.
11. Define the fallback: another model, a cached answer, a simpler feature, or an honest message.
12. Change the model or prompt only when the evaluation set does not get worse.

## Recommended implementation patterns

- Route by difficulty: a small model for classification, a large one for hard cases.
- Put stable content first in the prompt, so that provider prompt caching applies.
- Use batch interfaces for work that can wait.
- Frameworks (Spring AI, LangChain) are helpful for connectors. Keep your domain logic outside them.

## Project structure

```
ai/
├── ModelGateway.java          # the only place that calls a provider
├── prompts/triage-v3.md
├── TicketTriage.java          # builds input, validates output
└── evals/triage.jsonl
```

## Naming conventions

- Name prompts by task and version: `triage-v3`.
- Name features by what the user gets, not by the model.

## Security requirements

- Keep provider keys on the server, never in a browser or app.
- Know where data goes, how long it is kept, and whether it trains models. Write it down.
- Never send one customer's data as context for another.

## Performance considerations

- Output tokens dominate latency. Ask for short answers.
- Run independent calls in parallel, and cache answers to identical requests where that is allowed.

## Testing requirements

- Unit tests use a fake gateway with good, malformed, empty and slow answers.
- Evaluations with real models run on prompt or model changes, not in every unit test run.

## Anti-patterns

- Parsing free text with regular expressions.
- "The prompt tells it not to" as an access control.
- A chain of seven calls where one would do.
- Judging quality by trying three inputs by hand.

## Code examples

- [`examples/TicketTriage.java`](examples/TicketTriage.java): The model proposes, the code decides: strict parsing, one repair, honest fallback.

## Implementation checklist

- [ ] One gateway makes all model calls.
- [ ] Outputs are validated against a schema and against real data.
- [ ] Limits exist for time, tokens and money.
- [ ] The fallback is implemented and tested.
- [ ] Prompt and model versions are recorded per call.

## Definition of Done

- The provider can be down for an hour without breaking the product.
- A change of model is a configuration change plus an evaluation run.

## References

- [Anthropic: building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
- [Spring AI reference](https://docs.spring.io/spring-ai/reference/)
