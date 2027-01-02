---
name: idempotent-apis
description: "Implements idempotency for APIs and message handlers using idempotency keys, request fingerprints, unique constraints and stored responses. Use when an endpoint creates, charges or sends something, when clients retry, or when duplicates appear."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Idempotent APIs

## Purpose

Let clients, queues and users repeat a request without repeating its effect.

## Scope

Covers HTTP writes and message handlers backed by a relational database.

## When to use

- A POST creates an order, moves money or sends a message.
- Double clicks, client retries or redeliveries create duplicates.

## When not to use

- Operations that are idempotent already: GET, a PUT of a full state, DELETE by id.

## Prerequisites

- A database with unique constraints in the same transaction as the effect.

## Core principles

- The client owns the intent, so the client creates the key.
- The constraint decides races. A check in code does not.
- A replay returns the original answer, including its status.

## Mandatory engineering rules

1. Require an `Idempotency-Key` header on writes that are not naturally idempotent, and reject a missing key with 400.
2. Scope the key to the caller and the operation: unique on `(caller_id, operation, key)`.
3. Store a hash of the request. The same key with another body is a client error: answer 422.
4. Insert the key in the same transaction as the effect. If the effect rolls back, so does the key.
5. When the same key is still in progress, answer 409 and let the client retry, or wait on the row lock for a short time.
6. Store the response status and body, and return them for repeats.
7. Do not store transient failures (5xx, timeouts) as the final answer.
8. When the effect is a remote call, save the intent first, commit, call with a key derived from your own id, and then save the result. After a crash, a recovery job asks the provider for the outcome.
9. Keep keys longer than any client can retry (24 hours is common, longer for payments), and document the period.
10. Use the event id as the key in message handlers.

## Recommended implementation patterns

- A natural business key beats a header where one exists: one invoice per order and month.
- The client creates a UUID when the user opens the form, and reuses it for every retry of that submission.

## Project structure

```
idempotency/
├── IdempotencyRepository.java
├── IdempotentExecutor.java
└── V5__idempotency_key.sql
```

## Naming conventions

- Use `Idempotency-Key` as the header, `idempotency_key` as the column, and `requestHash` for the fingerprint.

## Security requirements

- Never look a key up without the caller's id. Otherwise one customer could read another's stored response.
- Limit key length and characters. Encrypt or trim stored responses that contain personal data.

## Performance considerations

- One extra insert per write. Delete old keys in small batches, or partition by day and drop partitions.

## Testing requirements

- Send 20 parallel requests with one key: one effect, and 20 consistent answers (the original or 409).
- Same key with another body gives 422.
- Crash after the commit and before the response, then retry: the original answer comes back.

## Anti-patterns

- Checking `existsByKey` and then inserting, without a constraint.
- A key kept only in Redis while the effect is in PostgreSQL. They can disagree after a crash.
- Using a hash of the body as the key. Two real orders can be identical.
- A new key for every retry.

## Code examples

- [`examples/IdempotentExecutor.java`](examples/IdempotentExecutor.java): The key and the effect commit together, and the unique constraint settles races.

## Implementation checklist

- [ ] A unique constraint covers caller, operation and key.
- [ ] The key and the effect share one transaction, or a recovery job resolves the gap.
- [ ] Key reuse with another request is refused.
- [ ] Repeats get the original response.
- [ ] The retention period is documented.

## Definition of Done

- The parallel test shows exactly one effect.
- Support can find the original request from a key.

## References

- [IETF draft: the Idempotency-Key header](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/)
- [Stripe: idempotent requests](https://docs.stripe.com/api/idempotent_requests)
