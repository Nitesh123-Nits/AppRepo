---
name: resilience-patterns
description: "Applies timeouts, retries with backoff and jitter, circuit breakers, bulkheads, load shedding and fallbacks to remote calls. Use when calling another service, handling slow or failing dependencies, configuring Resilience4j, or reviewing retry logic."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Resilience: Timeouts, Retries, Circuit Breakers, Bulkheads

## Purpose

Limit the damage when a dependency is slow, down or wrong.

## Scope

Covers synchronous remote calls. Message consumers have their own retry rules in kafka-messaging.

## When to use

- Your code calls something over a network.
- An outage spread from one service to others.

## When not to use

- In-process calls. Retrying a bug only repeats it.

## Prerequisites

- Latency numbers (p50, p99) for each dependency, and knowledge of which calls are safe to repeat.

## Core principles

- Slow is worse than down. Slow calls hold threads and connections.
- Retries multiply load exactly when the other side has the least to spare.
- Decide with the product owner what the user gets when a dependency is gone.

## Mandatory engineering rules

1. Set a connect timeout and a response timeout on every client. Most libraries wait forever, or nearly so, by default.
2. Derive timeouts from the caller's budget. If the user waits at most 2 seconds, inner calls get less than that in total, retries included.
3. Retry only calls that are safe to repeat, and only on failures that may pass: connection errors, 503, 429, and timeouts of idempotent calls. Never on 400, 401, 403, 404 or 422.
4. Use exponential backoff with full jitter, at most 2 or 3 attempts, and respect `Retry-After`.
5. Retry in one layer only. Three layers with three attempts each make 27 calls.
6. Add a circuit breaker per dependency and measure slow calls as well as failures.
7. Order the policies as retry outside, then circuit breaker, then timeout around the call itself. Do not retry when the breaker is open.
8. Give each dependency its own limit of concurrent calls, so that one cannot use up all threads.
9. Shed load early. Answer 503 with `Retry-After` when the queue is full, instead of accepting work that will time out.
10. Make fallbacks honest. Serve stale data marked as stale, or hide the feature. Never pretend that a failed write succeeded.
11. After a timeout on a write, treat the result as unknown. Query it by key, or repeat it with the same idempotency key.

## Recommended implementation patterns

- Resilience4j for breaker, bulkhead and retry with metrics. Spring Framework 7 also has built-in `@Retryable` and `@ConcurrencyLimit`.
- A retry budget, for example at most 10 percent extra calls, protects large fleets.
- Pass the deadline downstream, so that nobody works on a request whose caller has left.
- Hedged requests for read-only calls with a long tail, with a strict cap.

## Project structure

```
client/payment/
├── PaymentClient.java         # the HTTP call and its timeouts
├── PaymentClientConfig.java   # breaker, bulkhead, retry
└── PaymentFallback.java       # the agreed degraded behaviour
```

## Naming conventions

- Name each instance after the dependency (`payments`), so that metrics and configuration match.

## Security requirements

- Never fall back to "allowed" when the authorisation service is down.
- Do not put response bodies of failed calls into logs without masking.

## Performance considerations

- Timeout near the p99.9 of a healthy dependency, not at a round 30 seconds.
- Load test with the dependency slowed down, not only stopped.

## Testing requirements

- Stub a delay longer than the timeout and assert the total time.
- Assert the exact number of attempts, and that a 400 is never retried.
- Open the breaker in a test, then see it recover through half-open.
- In staging, block a dependency and watch the rest of the system.

## Anti-patterns

- Retrying a payment without an idempotency key.
- Immediate retries in a loop.
- One shared HTTP pool for all dependencies.
- A circuit breaker without metrics or an alert, so nobody knows it is open.

## Code examples

- [`examples/RetryWithJitter.java`](examples/RetryWithJitter.java): Backoff with full jitter that stays inside the caller's deadline.

## Implementation checklist

- [ ] Every remote call has explicit connect and response timeouts.
- [ ] Retries are capped, jittered, in one layer, and limited to repeatable calls.
- [ ] Each dependency has its own concurrency limit and breaker.
- [ ] The degraded behaviour was agreed and is visible to the user.
- [ ] Attempts, breaker state and rejections are on a dashboard.

## Definition of Done

- With the dependency slowed to 30 seconds, the service still answers within its own limit.
- When the dependency returns, the system recovers without a person.

## References

- [AWS: timeouts, retries and backoff with jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)
- [Resilience4j documentation](https://resilience4j.readme.io/)
- [Google SRE: addressing cascading failures](https://sre.google/sre-book/addressing-cascading-failures/)
