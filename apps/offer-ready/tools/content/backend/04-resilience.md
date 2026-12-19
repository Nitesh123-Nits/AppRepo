title: Resilience Patterns
blurb: Timeouts, retries with backoff, circuit breakers, bulkheads and rate limiting with Resilience4j.
group: Resilience & Data

## Timeouts: the first resilience pattern
id: timeouts
level: Medium
time: 6
tags: timeouts, connect timeout, read timeout, deadline, cascading failure
related: retry-backoff, circuit-breaker, prod-timeout-issues

### Quick
Every remote call needs a **connect timeout** and a **read/response timeout**, sized from the dependency's latency SLO (e.g. p99 × 1.5), and ideally a **deadline** propagated from the caller so downstream work stops when nobody is waiting. Without timeouts, a slow dependency holds threads until the pool is exhausted and the failure cascades.

### Answer
- Defaults are dangerous: many HTTP clients default to infinite or very long read timeouts.
- Budget: if your endpoint has a 1 s SLO and calls two services sequentially, their timeouts plus retries must fit inside it.
- Timeouts at every layer should shrink inward: gateway > service > client call > DB query timeout.
- A timeout is an **unknown outcome**: the operation may have succeeded; only retry idempotent operations.

### Key points
- Connect vs read timeouts
- Sizing from latency data
- Deadline propagation and nested budgets
- Timeout = ambiguous outcome

### Mistakes
- Setting a 30 s timeout on a call inside a 2 s user-facing request.

### Follow-ups
- How do you configure timeouts for `RestClient`/`WebClient` and for JDBC queries?

## Retries with exponential backoff and jitter
id: retry-backoff
level: Medium
time: 8
tags: retry, exponential backoff, jitter, retry storm, idempotency
compile: yes
related: timeouts, idempotency, circuit-breaker

### Quick
Retry only **transient** failures (timeouts, 503, connection resets, 429 respecting `Retry-After`), only for **idempotent** operations, a small bounded number of times, with **exponential backoff + jitter** so clients don't retry in synchronised waves. Retry at one layer only, and cap total time.

### Answer
```java
class Backoff {
    // "Full jitter": sleep a random time between 0 and min(cap, base * 2^attempt)
    static long delayMillis(int attempt, long baseMs, long capMs) {
        long exp = Math.min(capMs, baseMs * (1L << Math.min(attempt, 20)));
        return ThreadLocalRandom.current().nextLong(exp + 1);
    }
}
```
- **Retry storms**: 3 retries at each of 4 layers = up to 4⁴ = 256 attempts at the bottom. Retry at the edge or the closest client only; others fail fast.
- Retry budgets (e.g. retries ≤ 10% of requests) protect overloaded dependencies.
- Combine with a circuit breaker so you stop retrying a dependency that's clearly down.

### Key points
- Transient + idempotent only
- Exponential backoff with jitter
- Single retry layer, budgets
- Pair with circuit breakers

### Mistakes
- Retrying 400s or non-idempotent POSTs without an idempotency key.

### Follow-ups
- Why does jitter matter? (Avoids synchronised thundering-herd retries.)

## Circuit breaker
id: circuit-breaker
level: Medium
time: 10
tags: circuit breaker, resilience4j, fallback, half-open, failure rate
compile: no
related: retry-backoff, bulkhead, resilience4j, prod-downstream-service-failure

### Quick
A circuit breaker watches calls to a dependency. **Closed**: calls flow, failures and slow calls are counted over a sliding window. When the failure rate exceeds a threshold it **opens**: calls fail immediately (or use a fallback) for a wait period, giving the dependency time to recover and freeing your threads. Then **half-open**: a few trial calls decide whether to close or reopen.

### Answer
```yaml
resilience4j.circuitbreaker.instances.payments:
  sliding-window-type: COUNT_BASED
  sliding-window-size: 50
  minimum-number-of-calls: 20
  failure-rate-threshold: 50
  slow-call-duration-threshold: 2s
  slow-call-rate-threshold: 60
  wait-duration-in-open-state: 30s
  permitted-number-of-calls-in-half-open-state: 5
```
- Fallbacks must be meaningful: cached data, default values, degraded feature, or a queued "we'll process it later": not silently swallowing a payment failure.
- Breaker per dependency (and sometimes per endpoint), never one global breaker.
- Export breaker state metrics and alert on open circuits.

### Key points
- Closed → open → half-open state machine
- Failure-rate and slow-call thresholds
- Meaningful fallbacks
- Per-dependency breakers + metrics

### Mistakes
- Counting 4xx client errors as failures (opens the breaker because of bad input).

### Follow-ups
- Order of decorators in Resilience4j? (Retry wraps CircuitBreaker wraps RateLimiter/TimeLimiter/Bulkhead, so each retry attempt is recorded by the breaker.)

## Bulkhead pattern
id: bulkhead
level: Medium
time: 6
tags: bulkhead, isolation, thread pool, semaphore, resilience
related: circuit-breaker, thread-pool-executor, java-synchronizers

### Quick
Isolate resources per dependency or workload so one failing part can't sink the whole service, like watertight compartments in a ship. Implement with separate thread pools per downstream client, semaphores limiting concurrent calls, separate connection pools, or separate deployments for critical vs batch traffic.

### Answer
- Resilience4j offers `SemaphoreBulkhead` and `ThreadPoolBulkhead`.
- Size each compartment from expected concurrency (Little's law: concurrency = throughput × latency).
- Infrastructure bulkheads: separate node pools, per-tenant rate limits, dedicated Kafka consumer groups for priority traffic.

### Key points
- Compartmentalisation idea
- Thread-pool vs semaphore bulkheads
- Little's law sizing
- Infrastructure-level bulkheads

### Mistakes
- One shared HTTP client pool for a critical and a flaky dependency.

### Follow-ups
- How did bulkheads change with virtual threads? (Use semaphores to bound concurrency instead of pool sizes.)

## Rate limiting: algorithms and implementation
id: rate-limiting
level: Hard
time: 10
tags: rate limiting, token bucket, leaky bucket, sliding window, redis, 429
related: lld-rate-limiter, hld-rate-limiter, api-gateway

### Quick
Limit how many requests a client (user, API key, IP, tenant) may make to protect capacity and enforce fair use; reject with **429** + `Retry-After`. Algorithms: **token bucket** (allows bursts up to bucket size, refills at a rate: most common), **leaky bucket** (smooth constant outflow), **fixed window counter** (simple, bursty at window edges), **sliding window log** (precise, memory-heavy), **sliding window counter** (weighted approximation, good balance).

### Answer
- Distributed limits use a shared store: Redis with an atomic Lua script (token bucket per key), or approximate local limits per instance (limit / instances).
- Place limits at the edge (gateway) for coarse protection and in services for business quotas.
- Return headers: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` (IETF draft) or the `X-RateLimit-*` conventions.
- Rate limiting ≠ concurrency limiting (bulkhead) ≠ load shedding (reject when overloaded regardless of client).
- Deep dives: [[lld-rate-limiter]] (code) and [[hld-rate-limiter]] (distributed design).

### Key points
- Algorithms and their trade-offs
- Distributed counters with atomic Redis scripts
- 429 + Retry-After and headers
- Rate vs concurrency vs load shedding

### Mistakes
- Read-then-write counters in Redis without atomicity (race lets bursts through).

### Follow-ups
- How do you rate-limit per tenant with different plans? (Config-driven limits keyed by tenant ID.)

## Resilience4j in Spring Boot
id: resilience4j
level: Medium
time: 7
tags: resilience4j, spring boot, circuitbreaker, retry, timelimiter, ratelimiter
compile: no
related: circuit-breaker, retry-backoff, bulkhead

### Quick
Resilience4j provides lightweight, functional decorators: `CircuitBreaker`, `Retry`, `RateLimiter`, `Bulkhead`, `TimeLimiter`, `Cache`. In Spring Boot use annotations (`@CircuitBreaker(name="payments", fallbackMethod="…")`, `@Retry`, `@Bulkhead`) with YAML configuration, and export metrics through Micrometer/Actuator.

### Answer
```java
@Service
class PaymentGateway {
    @CircuitBreaker(name = "payments", fallbackMethod = "queueForLater")
    @Retry(name = "payments")
    public PaymentResult charge(ChargeRequest req) { return client.charge(req); }

    PaymentResult queueForLater(ChargeRequest req, Throwable t) {
        outbox.enqueue(req);                       // degrade gracefully, don't lose the intent
        return PaymentResult.pending(req.idempotencyKey());
    }
}
```
- Annotations are AOP proxies: self-invocation bypasses them.
- Fallback signature: same parameters + a `Throwable` (or specific exception).
- Spring Cloud Circuit Breaker offers an abstraction over Resilience4j.

### Key points
- Available decorators
- Annotation + YAML config
- Fallback method contract
- Metrics via Micrometer

### Mistakes
- Fallbacks that hide failures the caller must know about.

### Follow-ups
- How would you test a circuit breaker opening? (WireMock delays/faults + assertions on state transitions.)
