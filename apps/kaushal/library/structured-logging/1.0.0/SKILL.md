---
name: structured-logging
description: "Sets logging standards for services - structured JSON events, levels, correlation ids, sampling and redaction of personal data and secrets. Use when adding log statements, configuring Logback or reviewing logs for noise, missing context or leaks."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Structured Logging

## Purpose

Let an on-call engineer answer "what happened to this request?" in minutes, without leaking data and without paying to store noise.

## Scope

Covers application logs. Metrics and traces are in spring-observability. Legally relevant records are in audit-logging, because ordinary logs can be dropped or sampled.

## When to use

- Adding or reviewing log statements.
- Setting up logging for a new service.

## When not to use

- Business audit trails or analytics. Store those as data.
- Counting things. Use a metric.

## Prerequisites

- A log store that can index JSON fields.
- A trace or correlation id that arrives with each request.

## Core principles

- A log line is an event with fields, not a sentence to be parsed later.
- Log at boundaries and decisions, not on every line of progress.
- If nobody would act on it or search for it, do not log it.

## Mandatory engineering rules

1. Write JSON to standard output in deployed environments, and let the platform collect it. Spring Boot 3.4 and later can do this with `logging.structured.format.console`.
2. Use parameterised messages (`log.info("Order placed orderId={}", id)`) or key-value pairs. Never build messages with `+`.
3. Put the trace id in every line through MDC, and clear or restore MDC when the work ends.
4. Levels: ERROR needs a person, WARN is unusual but handled, INFO is a business event or a lifecycle step, DEBUG is for diagnosis and is off in production.
5. Pass the exception as the last argument so that the stack trace is kept.
6. Log each failure once, where it is handled.
7. Never log passwords, tokens, full card or account numbers, authentication headers, or full request bodies.
8. Mask identifiers when you need them for searching (`****4417`), and log internal ids instead of names and emails.
9. Strip or encode line breaks in user input, so nobody can forge log lines.
10. Keep the message text constant and put the variable parts in fields, so that events can be grouped.

## Recommended implementation patterns

- One "request finished" line with route, status, duration and ids is worth more than ten progress lines.
- Change levels at runtime through a protected admin endpoint instead of redeploying.
- Sample repetitive warnings, and report how many were dropped.

## Project structure

```
src/main/resources/
└── application.yml            # format and levels per environment
src/main/java/…/logging/
├── CorrelationFilter.java     # reads or creates the id
└── Masking.java               # the only place that masks
```

## Naming conventions

- Fields use one spelling across all services: `orderId`, `customerId`, `durationMs`.
- Put the unit in the field name.

## Security requirements

- Treat logs as a data store with personal data: restrict access and set a retention period.
- Validate an incoming correlation id against a short pattern before you log it.

## Performance considerations

- Guard expensive arguments with `log.isDebugEnabled()` or a supplier.
- Use an asynchronous appender under heavy load, and decide whether it drops or blocks when full.

## Testing requirements

- Capture output in a test and assert that a known secret never appears.
- Assert that the id from the request header shows up in log lines, including lines from async work.

## Anti-patterns

- `log.error(e.getMessage())`, which loses the stack trace.
- Logging inside tight loops.
- ERROR for a user's typing mistake. People stop reading ERROR.
- Dumping whole entities with `toString()`.

## Code examples

- [`examples/CorrelationFilter.java`](examples/CorrelationFilter.java): Accepts a safe incoming id or creates one, and always cleans up.

## Implementation checklist

- [ ] Deployed services write JSON, one event per line.
- [ ] Every line of a request carries the same id.
- [ ] Grep for `password`, `token` and `authorization` in sample output finds nothing sensitive.
- [ ] No message is built by string concatenation.
- [ ] Retention and access are defined.

## Definition of Done

- Given an id from a customer complaint, one query shows the whole request.
- ERROR lines in a normal day are few enough to read them all.

## References

- [Spring Boot structured logging](https://docs.spring.io/spring-boot/reference/features/logging.html)
- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
