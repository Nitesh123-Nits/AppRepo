---
id: failure-handling
title: Failure Detection, Gossip and Handling Partial Failure
summary: Heartbeats and gossip, timeouts, retries with backoff and jitter, circuit breakers, bulkheads, backpressure and load shedding.
---
In a distributed system, **partial failure** is normal: one node is slow, one link drops packets, one dependency returns errors. The goal is to **detect** failures quickly, **contain** them, and **degrade gracefully** instead of cascading.

## Failure detection

- **Heartbeats:** nodes ping a monitor or each other; missing N heartbeats → suspected dead. A timeout can't distinguish *dead* from *slow* or *partitioned* — so failure detection is always probabilistic.
- **Phi-accrual detector** (Cassandra, Akka): outputs a suspicion level from the heartbeat inter-arrival distribution instead of a fixed timeout.
- **Gossip protocols** (SWIM, Cassandra, Consul Serf): each node periodically exchanges membership/health state with a few random peers; information spreads epidemically in O(log N) rounds. Scales to thousands of nodes with no central monitor. SWIM adds *indirect probes* (ask k peers to ping a suspect) to reduce false positives.

## Timeouts

Every remote call needs a timeout. No timeout = threads stuck forever = cascading outage.
- Set timeouts from the dependency's **p99/p99.9 latency** plus margin, not arbitrary seconds.
- Propagate **deadlines** across hops (gRPC deadline, a header with remaining budget) so downstream services don't keep working on requests the caller has abandoned.

## Retries done right

- Retry only **transient** failures (timeouts, 503, connection reset) and only **idempotent** operations (or with idempotency keys).
- **Exponential backoff + jitter**: `sleep = random(0, min(cap, base × 2^attempt))` — prevents synchronized retry waves.
- **Retry budgets:** cap retries to ~10% of requests; retry at **one layer** only (retries at every layer multiply: 3 × 3 × 3 = 27× load).
- Never retry on 4xx validation errors.

## Circuit breaker

Wraps calls to a dependency; when the failure rate crosses a threshold, it **opens** and fails fast (or serves a fallback) for a cool-down period, then lets a few trial requests through (**half-open**).

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: failure rate > 50% over window
  Open --> HalfOpen: after wait duration
  HalfOpen --> Closed: trial calls succeed
  HalfOpen --> Open: trial calls fail
```

## Bulkheads

Isolate resources per dependency or per tenant (separate thread pools, connection pools, semaphores, even separate deployments) so one slow dependency can't exhaust everything. Like watertight compartments in a ship.

## Backpressure and load shedding

- **Backpressure:** a consumer signals producers to slow down (bounded queues, reactive streams `request(n)`, TCP flow control, Kafka consumer lag driving autoscaling).
- **Load shedding:** when overloaded, reject excess requests early (`429/503`) — prioritise critical traffic (checkout over recommendations). Better to serve 80% well than 100% badly.
- **Rate limiting** at the edge per client — see [[rate-limiter]].

## Graceful degradation

- Serve **stale cache** when the DB is slow.
- Turn off non-critical features (recommendations, live counts) via **feature flags / kill switches**.
- Return partial responses (feed without the "who to follow" widget).

## Cascading failure anatomy

1. Dependency slows down → callers' threads block → their latency rises.
2. Callers' callers time out and **retry** → load multiplies.
3. Thread pools/connection pools exhaust → healthy endpoints fail too → outage spreads.

**Defences, in order:** timeouts → limited retries with jitter → circuit breakers → bulkheads → load shedding → graceful degradation. Implementation with Resilience4j is in [[resilience-patterns]].

> [!INTERVIEW] When asked "what if service X goes down?", walk the chain: *detect (health checks) → contain (timeouts, breaker, bulkhead) → degrade (fallback/cache) → recover (retries with backoff, replay from queue) → observe (alerts on error rate and latency SLOs).*
