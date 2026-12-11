---
id: resilience-patterns
title: Resilience Patterns with Resilience4j
summary: Timeouts, retries, circuit breakers, bulkheads, rate limiters and fallbacks — configured and combined in Spring Boot.
---
The theory is in [[failure-handling]]; this chapter is the practical Spring Boot toolkit. **Resilience4j** is the standard library (Hystrix is retired).

## The patterns and their order

From the outside in, Resilience4j's Spring Boot aspect applies them by default as **Retry → CircuitBreaker → RateLimiter → TimeLimiter → Bulkhead → the call**, i.e. `Retry(CircuitBreaker(RateLimiter(TimeLimiter(Bulkhead(fn)))))`, with the **fallback** at the outside. Because retries wrap the breaker, every retry attempt is recorded by the breaker, and once it opens the remaining retries fail fast.

## Configuration

```yaml
resilience4j:
  circuitbreaker:
    instances:
      payment:
        sliding-window-type: COUNT_BASED
        sliding-window-size: 50
        minimum-number-of-calls: 20
        failure-rate-threshold: 50          # % failures to open
        slow-call-duration-threshold: 2s
        slow-call-rate-threshold: 50        # slow calls also count
        wait-duration-in-open-state: 30s
        permitted-number-of-calls-in-half-open-state: 5
        record-exceptions: [java.io.IOException, java.util.concurrent.TimeoutException]
        ignore-exceptions: [com.shop.payment.InvalidCardException]   # business errors don't trip it
  retry:
    instances:
      payment:
        max-attempts: 3
        wait-duration: 200ms
        enable-exponential-backoff: true
        exponential-backoff-multiplier: 2
        enable-randomized-wait: true        # jitter
        retry-exceptions: [java.io.IOException]
  bulkhead:
    instances:
      payment:
        max-concurrent-calls: 25
        max-wait-duration: 50ms
  timelimiter:
    instances:
      payment:
        timeout-duration: 2s
```

## Using it

```java
@Service
@RequiredArgsConstructor
public class PaymentClient {
    private final RestClient restClient;

    @CircuitBreaker(name = "payment", fallbackMethod = "fallback")
    @Retry(name = "payment")
    @Bulkhead(name = "payment")
    public PaymentResult charge(ChargeRequest req, String idempotencyKey) {
        return restClient.post().uri("/charges")
            .header("Idempotency-Key", idempotencyKey)     // retries are safe only because of this
            .body(req).retrieve().body(PaymentResult.class);
    }

    // Same signature + the exception. Don't pretend success: queue for later or report "pending".
    private PaymentResult fallback(ChargeRequest req, String key, Throwable t) {
        return PaymentResult.pending(key, "Payment provider unavailable, will retry");
    }
}
```

Also set **HTTP client timeouts** (connect ~1 s, read from p99) — annotations don't replace them.

## Pattern cheat sheet

| Pattern | Protects against | Key settings |
|---|---|---|
| Timeout / TimeLimiter | Hanging calls holding threads | From dependency p99 + margin |
| Retry | Transient blips | Few attempts, exponential backoff + jitter, idempotent ops only |
| Circuit breaker | Hammering a failing dependency; slow cascades | Failure + slow-call thresholds, open duration, half-open trials |
| Bulkhead | One dependency exhausting all threads/connections | Max concurrent calls per dependency |
| Rate limiter (client side) | Exceeding a partner's quota | Permits per period |
| Fallback | User-facing failure | Cached/default data, degrade feature, queue for later |

## Fallback strategies

- **Cached value:** last known product price/recommendations (mark as possibly stale).
- **Default/empty:** no recommendations widget, generic banner.
- **Queue for later:** accept the order as PENDING and process when the dependency recovers.
- **Fail fast with a clear error:** for operations where a wrong default is worse than an error (payments, authorisation).

> [!WARN] Fallbacks that silently return fake success hide outages and corrupt data. Every fallback should be **observable** (metric + log) and **honest** to the caller.

## Observability for resilience

Resilience4j publishes Micrometer metrics: breaker state, failure rate, slow-call rate, retry counts, bulkhead saturation. Alert on breakers stuck open and on retry rate spikes — they're early warning signs of a dependency problem.
