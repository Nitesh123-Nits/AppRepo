---
id: service-communication
title: Inter-Service Communication, Discovery, BFF and Service Mesh
summary: Sync vs async calls, service discovery, API gateway and Backend-for-Frontend, and what a service mesh gives you.
---
## Synchronous vs asynchronous

| | Synchronous (REST, gRPC) | Asynchronous (events/commands over a broker) |
|---|---|---|
| Coupling | Temporal: callee must be up now | Decoupled in time; broker buffers |
| Latency | Adds to caller's latency (chains add up) | Caller returns immediately |
| Failure | Propagates unless guarded | Isolated; retried later |
| Consistency | Immediate result | Eventual |
| Use for | Queries needing an answer now (get price, validate token) | State changes others react to (OrderPlaced), long work, fan-out |

**Rule of thumb:** query synchronously, propagate state changes asynchronously. Avoid long synchronous chains — availability multiplies (five 99.9% services in series ≈ 99.5%).

### Events vs commands
- **Event:** a fact in past tense, broadcast, the producer doesn't care who listens — `OrderPlaced`, `PaymentFailed`.
- **Command:** a request to a specific service to do something — `ReserveInventory`. Can be sent over a queue (async request/reply).

## Service discovery

How does `order-service` find healthy instances of `payment-service` when instances come and go?

| Pattern | How | Examples |
|---|---|---|
| Client-side discovery | Client queries a registry, picks an instance (client-side LB) | Eureka + Spring Cloud LoadBalancer, Consul |
| Server-side discovery | Client calls a stable name; a LB/proxy routes | Kubernetes Service (DNS + kube-proxy), AWS ALB |
| Service mesh | Sidecar proxy handles discovery + LB transparently | Istio, Linkerd (Envoy) |

In Kubernetes, `http://payment-service.payments.svc.cluster.local` already resolves to healthy pods — you rarely need Eureka there.

## API gateway and Backend-for-Frontend (BFF)

- **API gateway:** single entry point; auth, rate limits, routing, TLS — see [[load-balancing]].
- **BFF:** one thin backend per client type (mobile, web, partner) that aggregates and shapes data for that client. Keeps the gateway free of client-specific logic and lets each frontend team evolve its API.

```mermaid
flowchart TB
  M[Mobile app] --> BM[Mobile BFF]
  W[Web app] --> BW[Web BFF]
  BM --> GW{{Gateway: auth, rate limit}}
  BW --> GW
  GW --> U[User svc]
  GW --> O[Order svc]
  GW --> R[Recommendation svc]
```

## Service mesh

A mesh moves networking concerns out of application code into **sidecar proxies** (Envoy) controlled by a control plane:

- mTLS between all services (zero-trust identity), authorisation policies.
- Retries, timeouts, circuit breaking, outlier detection.
- Traffic shifting (canary, mirroring), fault injection.
- Uniform metrics and traces for every hop.

Cost: extra latency per hop (~1 ms), resource use, operational complexity. Worth it with many services and polyglot stacks; overkill for a handful of Spring services that already use Resilience4j and OpenTelemetry.

## Protocol choices

- **gRPC** for internal calls: typed contracts, HTTP/2 multiplexing, streaming, deadlines.
- **REST/JSON** at the edge and for simple internal APIs.
- **Kafka** for event streams; **RabbitMQ/SQS** for work queues.
- Always define contracts explicitly (OpenAPI, `.proto`, AsyncAPI + schema registry) and test them (consumer-driven contract tests with Spring Cloud Contract/Pact).
