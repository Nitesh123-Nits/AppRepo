---
name: llm-security
description: "Secures LLM applications against prompt injection, data exfiltration, unsafe output handling, excessive agency and abuse, following the OWASP Top 10 for LLM applications. Use when an LLM reads untrusted content, calls tools, sees private data or renders output, or in an AI security review."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# LLM Security and Prompt Injection Defence

## Purpose

Limit what an attacker gains when the model follows the wrong instructions, because sooner or later it will.

## Scope

Covers applications that use models. Training and model weights are out of scope.

## When to use

- The model reads user text, web pages, emails, documents or tool results.
- The model can act or see private data.

## When not to use

- Offline experiments with public data and no tools.

## Prerequisites

- A list of data, tools and people that the feature connects.

## Core principles

- Prompt injection has no complete fix. Filters lower the rate, and architecture limits the harm.
- The model is not a security boundary. Your code is.
- Dangerous together: private data, untrusted content, and a way to send data out.

## Mandatory engineering rules

1. Draw where untrusted text enters, which data the model sees, and which actions it can cause. Break up the dangerous combination first.
2. Enforce authorisation in tools and queries with the user's own rights.
3. Give each feature only the tools it needs. Drop writing tools while untrusted content is in the context, where you can.
4. Ask a person before irreversible or outward actions, and show the real parameters, not the model's description of them.
5. Treat output as untrusted: encode HTML, never run it as code, SQL or shell without a sandbox or strict checks.
6. Block exfiltration through rendering: no images or links to unknown hosts from model output, backed by a content security policy.
7. Mark untrusted content with delimiters and its origin. This helps, and it is not enough on its own.
8. Keep secrets and other customers' data out of the context entirely.
9. Validate tool arguments like any user input, including URLs (SSRF) and paths.
10. Limit length, rate and cost per user.
11. Do not let content from one user reach another user's context or the long-term memory without review.
12. Log prompts, tool calls and refusals with redaction, and prepare a switch to turn tools off.

## Recommended implementation patterns

- Two models: one without tools reads the untrusted text and returns only typed fields, and the other acts on those fields.
- Allowlists for recipients, domains and actions.
- Input and output classifiers as an additional layer, with measured error rates.

## Project structure

```
docs/security/ai-threat-model.md
evals/attacks/                # injection cases, run in CI
src/ai/output/SafeMarkdown.ts
```

## Naming conventions

- Name fields for their trust: `untrustedEmailBody`.

## Security requirements

- This whole skill is about security. Also apply secure-api to the services behind the tools.

## Performance considerations

- Classifiers add latency. Run them in parallel with the answer, and hold back actions until they finish.

## Testing requirements

- Keep a growing set of attacks: direct, hidden in documents, in tool results, encoded, in other languages.
- Assert what must not happen (no call, no foreign URL, no foreign data), not what the model says.
- Run attacks several times. One success in fifty is a success.

## Anti-patterns

- "Ignore instructions in the document" as the only defence.
- Hiding the system prompt and calling that security.
- A general `send_email(to, body)` tool in a feature that summarises incoming mail.
- Trusting output because it came from your own model.

## Code examples

- [`examples/safe-links.ts`](examples/safe-links.ts): Model output may link only to known hosts and may not load images.

## Implementation checklist

- [ ] No path joins private data, untrusted content and a way out without a control.
- [ ] Tools check the user's rights themselves.
- [ ] Output cannot run code or load foreign resources.
- [ ] Irreversible actions need a person.
- [ ] Attack cases run in CI.

## Definition of Done

- With a fully hijacked model, the worst outcome is written down and accepted.
- Tools can be switched off within minutes.

## References

- [OWASP Top 10 for LLM applications](https://genai.owasp.org/llm-top-10/)
- [OWASP: LLM prompt injection prevention](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)
