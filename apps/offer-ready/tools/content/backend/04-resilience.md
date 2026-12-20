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

### Explanation
Every remote call (HTTP, database, cache, broker) can hang: the network drops packets, the downstream is overloaded, a lock is held. **Without a timeout, your thread waits indefinitely**: threads pile up, the pool is exhausted, and your service stops responding even to requests that don't need the slow dependency. One slow dependency cascades into a full outage.

**Kinds of timeouts**
- **Connection timeout**: how long to wait to establish a TCP/TLS connection (short: ~1–3 s).
- **Read/response timeout**: how long to wait for data after connecting (based on the dependency's p99 latency, plus margin).
- **Connection-pool acquisition timeout**: how long to wait for a free connection (HikariCP `connectionTimeout`, HTTP client pool).
- **Overall request deadline**: the total time budget for the whole operation, including retries.

**Setting them**
- Base them on **measured latency** (p99/p999), not defaults. Many client defaults are infinite or very long (e.g. some HTTP clients, JDBC socket timeouts).
- **Deadline propagation**: if the gateway gives a request 2 s, downstream calls must fit within what's left; retrying after the caller has already given up is wasted work. gRPC propagates deadlines automatically; with HTTP you pass a header or compute budgets.
- **Timeouts must be shorter as you go deeper**: the edge timeout > service timeout > dependency timeout, otherwise outer layers give up while inner ones keep working.
- Database: statement/query timeouts and lock timeouts too.

**Example**: checkout has a 2 s budget. It calls inventory (timeout 300 ms, one retry) and payment (timeout 1.2 s, no blind retry because charges aren't idempotent without a key). If inventory times out twice, return 503 quickly instead of holding the thread.

### Answer
- Defaults are dangerous: many HTTP clients default to infinite or very long read timeouts.
- Budget: if your endpoint has a 1 s SLO and calls two services sequentially, their timeouts plus retries must fit inside it.
- Timeouts at every layer should shrink inward: gateway > service > client call > DB query timeout.
- A timeout is an **unknown outcome**: the operation may have succeeded; only retry idempotent operations.

### How to say it in the interview
"Timeouts are the first line of defence: without them a slow dependency ties up threads until the whole service stalls. I set connect, read and pool-acquisition timeouts on every client based on the dependency's measured p99, make them shrink as calls go deeper, and enforce an overall deadline that retries must fit within, propagating it downstream so no one works on requests the caller already abandoned."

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

### Explanation
Many failures are **transient**: a brief network glitch, a pod restarting, a leader election, a 503 from a momentarily overloaded service. Retrying often succeeds. But naive retries make outages worse.

**Rules for retrying well**
1. **Retry only transient, retryable errors**: timeouts, connection resets, 502/503/504, 429 (respecting `Retry-After`). Never retry 400/401/403/404/409/422: they'll fail again.
2. **Only retry idempotent operations** (GET, PUT, DELETE, or POST with an idempotency key). Retrying a non-idempotent payment creates duplicates.
3. **Exponential backoff**: wait longer each attempt (e.g. 100 ms, 200 ms, 400 ms, 800 ms) so the struggling service gets breathing room.
4. **Jitter**: randomise the delay (full jitter: random between 0 and the backoff). Without it, thousands of clients that failed at the same moment retry at the same moments, creating synchronised waves (**thundering herd**).
5. **Limit attempts** (2–3) and respect the overall **deadline**.
6. **Retry at one layer only**: if the gateway, service A and service B each retry 3 times, one user request can become 27 calls to the database (**retry amplification**).
7. **Retry budgets** / circuit breakers: stop retrying when the failure rate is high, because the dependency is down, not glitching.

**Libraries**: Resilience4j `Retry`, Spring Retry (`@Retryable`), built-in client retries (AWS SDK); Kafka consumers use retry topics and dead-letter topics for message-level retries.

**Example**: calling an inventory API: retry up to 2 times on timeout/503 with exponential backoff starting at 100 ms and full jitter, within a 1 s total budget; if a circuit breaker is open, fail immediately with a fallback.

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

### How to say it in the interview
"I retry only transient failures like timeouts, 503 and 429, and only for idempotent operations or ones protected by idempotency keys. Retries use exponential backoff with jitter to avoid synchronised retry storms, a small attempt limit inside the overall deadline, and happen at a single layer to avoid amplification, combined with a circuit breaker so we stop retrying a dependency that's actually down."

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

### Explanation
If a dependency is down or very slow, continuing to call it wastes threads and time, adds load to a struggling system, and makes your own service slow. A **circuit breaker** (named after the electrical device) detects that a dependency is failing and **stops calling it for a while**, failing fast instead.

![The circuit breaker sits in a chain of guards](illus:bb-resilience)

**States**
- **Closed** (normal): calls pass through; the breaker records outcomes in a sliding window (last N calls or last N seconds).
- **Open**: when the failure rate (errors or slow calls above a threshold, e.g. 50% of at least 20 calls) is exceeded, the breaker opens. Calls fail **immediately** (`CallNotPermittedException`) without touching the dependency; you return a **fallback** (cached data, default value, degraded response, or a clear 503).
- **Half-open**: after a wait (e.g. 30 s), a limited number of trial calls are allowed. If they succeed, the breaker closes; if they fail, it opens again.

**Why it helps**
- Protects **your** service's threads and latency (fail fast instead of waiting for timeouts).
- Gives the **dependency** time to recover instead of being hammered.
- Makes degradation explicit and observable (breaker state is a great metric/alert).

**Design choices**: one breaker per dependency (or per endpoint), count slow calls as failures, combine with timeouts (the breaker needs failures to count), retries (retry inside the breaker or not at all when open) and bulkheads. Don't count client errors (4xx) as failures.

**Example**: product pages call a recommendations service. When it starts timing out, the breaker opens and the page renders without the recommendations widget (fallback: "popular items" from cache) instead of every page taking 3 seconds.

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

### How to say it in the interview
"A circuit breaker tracks the failure and slow-call rate of a dependency in a sliding window. When it crosses a threshold it opens and calls fail fast with a fallback instead of waiting on timeouts; after a cooldown it goes half-open and lets a few trial calls through, closing again if they succeed. It protects our threads and latency and gives the dependency room to recover. I use one per dependency, combined with timeouts, limited retries and bulkheads, and alert on breaker state."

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

### Explanation
A ship's hull is divided into watertight compartments (bulkheads) so one breach doesn't sink the ship. In software, a **bulkhead** isolates resources so **one failing or slow dependency can't consume everything**.

**The problem it solves**: your service has 200 Tomcat threads. A downstream "reports" API becomes slow (10 s per call). Requests needing reports keep arriving, each holding a thread for 10 s; soon all 200 threads are stuck waiting on reports, and **unrelated endpoints** (checkout, login) can't get a thread. One slow dependency took down the whole service.

**Implementations**
- **Thread-pool bulkhead**: calls to each dependency run in their own small pool (e.g. 20 threads for reports). When it's full, new calls are rejected immediately (or queued briefly) instead of taking request threads.
- **Semaphore bulkhead**: limit concurrent calls to a dependency (e.g. max 20 in flight) on the caller's thread; simpler and cheaper; a good fit with virtual threads.
- **Separate connection pools** per downstream/database.
- **Infrastructure-level**: separate deployments or node pools for critical vs non-critical workloads, separate queues per priority (OTP vs marketing notifications), per-tenant quotas so one big customer can't starve others.

**Combined with other patterns**: bulkhead limits concurrency, timeouts limit waiting, circuit breakers stop calling a broken dependency, fallbacks keep the user experience acceptable.

### Answer
- Resilience4j offers `SemaphoreBulkhead` and `ThreadPoolBulkhead`.
- Size each compartment from expected concurrency (Little's law: concurrency = throughput × latency).
- Infrastructure bulkheads: separate node pools, per-tenant rate limits, dedicated Kafka consumer groups for priority traffic.

### How to say it in the interview
"A bulkhead isolates resources per dependency or workload so one slow dependency can't exhaust shared threads or connections and take down unrelated features. I implement it with semaphore or thread-pool bulkheads per downstream, separate connection pools, and at the infrastructure level with separate queues, deployments or tenant quotas, combined with timeouts and circuit breakers."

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

### Explanation
**Rate limiting** caps how many requests a client can make in a time window. It protects services from overload and abuse (brute force, scraping, buggy clients in a retry loop), enforces fair usage between tenants and pricing tiers, and controls costs.

![Token bucket: bursts up to the capacity, steady rate equal to the refill](illus:token-bucket)

**Algorithms**
| Algorithm | How | Behaviour |
|---|---|---|
| **Fixed window** | Count requests per calendar window (per minute) | Simple; allows bursts of up to 2× around window boundaries |
| **Sliding window log** | Keep timestamps of recent requests | Exact; memory per request |
| **Sliding window counter** | Weighted current + previous window counts | Smooth and cheap; good default |
| **Token bucket** | Tokens refill at rate r up to capacity b; each request takes one | Allows bursts up to b, enforces the average rate; most common for APIs |
| **Leaky bucket** | Requests queue and leave at a fixed rate | Smooths output; adds latency |

**Where to enforce**
- At the **edge** (API gateway, CDN/WAF) for per-client/IP limits.
- In **services** for business quotas (e.g. 5 OTPs per hour per phone number).
- **Outbound** limiting to respect partners' limits.

**Distributed implementation**: counters in **Redis**, updated atomically with a Lua script (or Redis-cell); local in-memory limiters for approximate per-instance limits. Libraries: Bucket4j, Resilience4j RateLimiter, Spring Cloud Gateway's Redis rate limiter.

**Client experience**: respond **429 Too Many Requests** with `Retry-After` and rate-limit headers; document limits; well-behaved clients back off with jitter.

### Answer
- Distributed limits use a shared store: Redis with an atomic Lua script (token bucket per key), or approximate local limits per instance (limit / instances).
- Place limits at the edge (gateway) for coarse protection and in services for business quotas.
- Return headers: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` (IETF draft) or the `X-RateLimit-*` conventions.
- Rate limiting ≠ concurrency limiting (bulkhead) ≠ load shedding (reject when overloaded regardless of client).
- Deep dives: [[lld-rate-limiter]] (code) and [[hld-rate-limiter]] (distributed design).

### How to say it in the interview
"Rate limiting caps requests per client to prevent overload, abuse and noisy neighbours. Token bucket is my default because it allows bounded bursts while enforcing an average rate; sliding window counters are a good alternative and fixed windows allow boundary bursts. I enforce limits at the gateway with Redis and atomic Lua scripts for consistency across instances, add business quotas inside services, and return 429 with Retry-After."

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

### Explanation
**Resilience4j** is a lightweight Java library (the successor to Netflix Hystrix) implementing the resilience patterns as composable decorators: **CircuitBreaker**, **Retry**, **TimeLimiter**, **Bulkhead** (semaphore or thread pool), **RateLimiter**, plus caching and fallbacks.

**In Spring Boot** (`resilience4j-spring-boot3` starter):
- Annotate a method that calls a dependency: `@CircuitBreaker(name = "inventory", fallbackMethod = "inventoryFallback")`, `@Retry(name = "inventory")`, `@Bulkhead(name = "inventory")`, `@TimeLimiter` (for async methods returning `CompletableFuture`).
- Configure each instance in `application.yml`: sliding window size, failure-rate threshold, slow-call threshold, wait duration in open state, retry attempts with exponential backoff and jitter, which exceptions count (`recordExceptions`/`ignoreExceptions`).
- **Fallback methods** take the same parameters plus the exception, returning a degraded response.
- Metrics are exported via Micrometer (breaker state, calls, retries), and Actuator shows health and events.

**Order of decorators matters**: with annotations, the default aspect order is Retry(outer) → CircuitBreaker → RateLimiter → TimeLimiter → Bulkhead(inner). So each retry attempt goes through the breaker, and once the breaker opens, retries fail fast (configure Retry to not retry `CallNotPermittedException`).

**Example configuration intent**: inventory calls time out at 500 ms; retry twice with exponential backoff and jitter for timeouts and 503s only; open the breaker if 50% of the last 50 calls fail or are slower than 1 s; stay open 30 s; allow 20 concurrent calls (bulkhead); fallback to "availability unknown, allow checkout with reservation later".

Spring Cloud Circuit Breaker offers an abstraction over Resilience4j if you want to swap implementations.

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

### How to say it in the interview
"Resilience4j provides circuit breaker, retry, time limiter, bulkhead and rate limiter as composable decorators. In Spring Boot I apply them with annotations on client methods, configure them per dependency in YAML with failure and slow-call thresholds, backoff and which exceptions count, add fallback methods, and export their state through Micrometer. I keep the decorator order in mind: retry wraps the breaker, so I exclude the breaker's not-permitted exception from retries."

### Key points
- Available decorators
- Annotation + YAML config
- Fallback method contract
- Metrics via Micrometer

### Mistakes
- Fallbacks that hide failures the caller must know about.

### Follow-ups
- How would you test a circuit breaker opening? (WireMock delays/faults + assertions on state transitions.)
