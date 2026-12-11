---
id: microservices-patterns-catalogue
title: Microservices & Cloud Patterns Catalogue
summary: Every pattern you're expected to name in an interview, the problem it solves and where it's covered.
---
A quick-reference map. Each row: the problem, the pattern, and a one-line "how".

## Decomposition & migration

| Problem | Pattern | How |
|---|---|---|
| Where to split services? | Decompose by business capability / subdomain | DDD bounded contexts — [[microservices-decomposition]] |
| Replace a legacy monolith safely | Strangler fig | Route capability by capability to new services |
| Protect a new model from a legacy one | Anti-corruption layer | Translator/adapter at the boundary |

## Communication

| Problem | Pattern | How |
|---|---|---|
| One entry point for clients | API gateway | Auth, routing, rate limit — [[load-balancing]] |
| Different clients need different shapes | Backend for Frontend | One BFF per client type |
| Find service instances | Service registry & discovery | Eureka/Consul or K8s Services |
| Cross-cutting networking | Service mesh / sidecar | Envoy sidecars: mTLS, retries, telemetry |
| Decouple producers/consumers | Publish–subscribe, event-driven | Kafka topics — [[message-queues]] |
| Async request/response | Request–reply over queue | Correlation id + reply queue |

## Data

| Problem | Pattern | How |
|---|---|---|
| Independent schemas | Database per service | Private DB, API/events only |
| Atomic DB change + event | Transactional outbox / CDC | Outbox table + relay or Debezium — [[data-management-microservices]] |
| Cross-service transaction | Saga (choreography/orchestration), TCC | Local txns + compensations — [[distributed-transactions]] |
| Queries across services | API composition, CQRS read model | Denormalised views fed by events |
| Audit + rebuildable state | Event sourcing | Append-only event store + projections |
| Hot reads | Cache-aside, materialised view | [[caching]] |
| Large datasets | Sharding | [[sharding-partitioning]] |

## Reliability

| Problem | Pattern | How |
|---|---|---|
| Hanging calls | Timeout | Per-call deadline |
| Transient failures | Retry with backoff + jitter | Idempotent ops only |
| Failing dependency | Circuit breaker | Fail fast, half-open probing — [[resilience-patterns]] |
| Resource exhaustion | Bulkhead | Separate pools per dependency |
| Overload | Rate limiting, load shedding, backpressure | [[rate-limiter]], [[failure-handling]] |
| Duplicate messages | Idempotent consumer | Dedupe by event id — [[idempotency]] |
| Poison messages | Dead-letter queue | Park after N attempts, alert, replay |
| Singleton work | Leader election | Lease + fencing — [[consensus]] |

## Deployment & operations

| Problem | Pattern | How |
|---|---|---|
| Zero-downtime release | Rolling, blue-green, canary | [[deployment-strategies]] |
| Decouple deploy from release | Feature flags / toggles | Runtime switches, kill switches |
| Environment-specific config | Externalised configuration | Env vars, config server, secret manager |
| Know what's healthy | Health check API | Liveness/readiness probes |
| Debug across services | Distributed tracing, log aggregation, correlation id | [[observability]] |
| Consistent service skeleton | Microservice chassis | Shared starter: logging, metrics, security defaults |
| Schema changes without downtime | Expand–migrate–contract | Backward-compatible steps |

## Security

| Problem | Pattern | How |
|---|---|---|
| User identity across services | Access token (JWT) at the edge | OAuth2/OIDC — [[microservices-security]] |
| Service identity | mTLS / workload identity | Mesh or SPIFFE |
| Secrets | Secret store + rotation | Vault, cloud KMS |
