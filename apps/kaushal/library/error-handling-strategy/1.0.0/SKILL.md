---
name: error-handling-strategy
description: "Designs error handling for backend services - exception types, translation between layers, RFC 9457 responses, retryable versus permanent failures and logging once. Use when adding exception handling, defining error responses, or fixing swallowed or double-logged errors."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Error Handling Strategy

## Purpose

Make every failure visible once, understandable to the caller, and recoverable where recovery is possible.

## Scope

Covers exception design, translation between layers, HTTP error responses and logging of failures. Retry and circuit-breaker policy is in resilience-patterns.

## When to use

- Designing a new service or API.
- Errors are swallowed, logged several times, or reach clients as a bare 500.

## When not to use

- Expected outcomes that are not failures. "Card declined" is a result type, not an exception that crosses five layers.

## Prerequisites

- An agreed list of error codes that clients may depend on.

## Core principles

- Catch only where you can add something: recover, translate, or answer the caller.
- Separate three kinds: the caller's mistake, a business refusal, and our fault or a dependency's.
- An error message has two readers. The client gets what to do next. The operator gets what happened.

## Mandatory engineering rules

1. Use one small hierarchy of unchecked exceptions for the application, each with a stable machine-readable code.
2. Translate at boundaries: an adapter turns `SQLException` or an HTTP client error into an application exception and keeps the cause.
3. Map exceptions to responses in one place. In Spring, a single `@RestControllerAdvice` that returns `ProblemDetail` (RFC 9457).
4. Status codes: 400 malformed, 401 not signed in, 403 not allowed, 404 absent, 409 conflict with current state, 422 understood but refused, 429 too many, 503 with `Retry-After` when a dependency is down.
5. Never put a stack trace, SQL, class name or host name in a response.
6. Log a failure once, where it is handled, with the cause and the ids needed to find the request.
7. Log caller mistakes at INFO or lower. ERROR means that someone should look.
8. Never catch `Throwable`, and never leave a catch block empty. If ignoring is right, say why in the block.
9. Restore the interrupt flag when catching `InterruptedException`.
10. Say whether a failure can be retried, so that callers do not guess.
11. Release resources with try-with-resources, never with a manual `finally`.

## Recommended implementation patterns

- A sealed result type for expected outcomes (`Approved`, `Declined(reason)`), and exceptions for the unexpected.
- Return all validation errors together, each with a field and a message.
- Put the trace id in the error body, so support can find the log line.

## Project structure

```
exception/
├── AppException.java          # status, code, safe message
├── ErrorCode.java             # the public contract
└── ApiExceptionHandler.java   # the only mapping to HTTP
```

## Naming conventions

- Codes are stable and in `UPPER_SNAKE_CASE`: `COUPON_EXPIRED`. Never reuse a code with a new meaning.
- Exception names say what went wrong: `InsufficientStockException`, not `OrderException2`.

## Security requirements

- Use the same message and the same timing for "unknown user" and "wrong password".
- Return 404 instead of 403 when the existence of the resource is itself private.
- Do not echo unescaped input in messages.

## Performance considerations

- Exceptions are for exceptional paths. Filling in stack traces on every request of a hot path costs measurable time.

## Testing requirements

- For each error code, one test asserts status, code and that no internals leak.
- An unexpected exception returns a generic 500 body and logs the cause.
- A dependency timeout gives the documented status, not a hang.

## Anti-patterns

- `catch (Exception e) { return null; }`.
- Log and rethrow at every layer, which yields five stack traces for one fault.
- HTTP 200 with `"success": false`.
- Clients that parse the human message because no code exists.

## Code examples

- [`examples/ApiExceptionHandler.java`](examples/ApiExceptionHandler.java): One mapping from application failures to RFC 9457 problem documents.

## Implementation checklist

- [ ] Exactly one place maps exceptions to responses.
- [ ] Every public error has a stable code in the API documentation.
- [ ] No catch block is empty or only logs and continues.
- [ ] Each failure appears once in the log, with its cause.
- [ ] Responses contain no internal detail.

## Definition of Done

- A client developer can handle every documented error without reading your code.
- An operator can go from an error response to the log line with one search.

## References

- [RFC 9457 Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)
- [Spring error responses](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html)
