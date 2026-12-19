title: Microservices Architecture
blurb: Service boundaries, communication styles, discovery, gateways and tracing: what changes when you split a monolith.
group: Microservices

## Microservices vs monolith: when should you split?
id: microservices-vs-monolith
level: Medium
time: 10
tags: microservices, monolith, modular monolith, bounded context, conway
related: service-communication, saga-pattern

### Quick
A **monolith** (ideally a well-modularised one) is simpler to build, test, deploy and keep consistent. **Microservices** buy independent deployment, scaling and team autonomy around bounded contexts, at the price of network calls, distributed data, eventual consistency, and heavy operational overhead (CI/CD, observability, on-call). Split when team scale or conflicting scaling/release needs justify it, along domain boundaries, not technical layers.

### Answer
- Signals to split: many teams blocked on one release train, parts with very different scaling or availability needs, clear bounded contexts with little shared data.
- Signals not to: small team, unclear domain, shared database you can't separate.
- Rules: **database per service** (no shared tables), communicate via APIs/events, design for failure, automate everything.
- Migration: **strangler fig**: route one capability at a time to a new service behind a gateway/facade; carve out data with change-data-capture or dual writes guarded by an outbox.
- Anti-pattern: the **distributed monolith** (services that must deploy together, chatty synchronous chains, shared DB).

### Key points
- Trade-off framing, not hype
- Bounded contexts and database per service
- Strangler fig migration
- Distributed monolith warning signs

### Mistakes
- Splitting by layer (UI service, logic service, data service).

### Follow-ups
- How do you handle a report that needs data from five services? (CQRS read model fed by events, or a data platform; not five synchronous joins per request.)

## Synchronous vs asynchronous service communication
id: service-communication
level: Medium
time: 8
tags: synchronous, asynchronous, events, coupling, latency
related: rest-vs-grpc, event-driven-architecture, kafka-fundamentals

### Quick
**Synchronous** (REST/gRPC) is simple and gives immediate answers, but couples availability and latency: if any service in the chain is down or slow, the request fails. **Asynchronous** messaging (Kafka, RabbitMQ, SQS) decouples producers from consumers in time and absorbs spikes, at the cost of eventual consistency, harder debugging, and message-handling concerns (ordering, duplicates, DLQs).

### Answer
- Use sync for queries needing an immediate answer and for commands whose result the user waits on.
- Use async for side effects and propagation (send email, update search index, notify other domains), long-running work, and fan-out.
- Availability math: a call chain of 5 services each at 99.9% is ~99.5% at best.
- Mix: sync API that writes + publishes an event via the outbox; downstream reacts asynchronously.
- For sync calls always set timeouts, retries with backoff, circuit breakers and bulkheads ([[circuit-breaker]]).

### Key points
- Coupling in time and availability
- When each style fits
- Chained availability math
- Resilience patterns for sync calls

### Mistakes
- Long synchronous chains (A→B→C→D) for one user request.

### Follow-ups
- How does the user learn the result of an async operation? (202 + status endpoint, WebSocket/SSE push, or notifications.)

## REST vs gRPC
id: rest-vs-grpc
level: Medium
time: 6
tags: rest, grpc, protobuf, http2, streaming
related: service-communication, rest-api-design

### Quick
**gRPC** uses HTTP/2 and Protobuf: compact binary payloads, strongly typed generated clients, deadlines, and bidirectional streaming: great for internal, high-throughput service-to-service calls. **REST/JSON** is universal, human-readable, cache-friendly and browser-native: best for public and partner APIs.

### Answer
| | REST/JSON | gRPC |
|---|---|---|
| Payload | text JSON | binary Protobuf |
| Contract | OpenAPI (optional) | `.proto` (required) |
| Streaming | SSE/WebSocket add-ons | built in (client, server, bidi) |
| Browser support | native | needs gRPC-Web/proxy |
| Load balancing | per request, easy | long-lived HTTP/2 connections need L7/client-side LB |
| Debugging | curl | grpcurl, tooling |

- Protobuf evolution: never reuse field numbers; add fields as optional.
- gRPC through Kubernetes Services (L4) pins traffic to one pod per connection: use a mesh, headless services with client-side balancing, or an L7 proxy.

### Key points
- Internal performance vs external reach
- Schema evolution rules
- HTTP/2 connection load-balancing gotcha

### Mistakes
- Choosing gRPC for a public API consumed by browsers without a gateway.

### Follow-ups
- How do deadlines propagate in gRPC and why does it matter for cascading failures?

## Service discovery
id: service-discovery
level: Easy
time: 6
tags: service discovery, eureka, consul, kubernetes dns, client-side load balancing
related: api-gateway, k8s-services-ingress

### Quick
Instances come and go, so callers find them through a registry. **Client-side discovery**: the client queries the registry (Eureka, Consul) and load-balances itself (Spring Cloud LoadBalancer). **Server-side discovery**: the client calls a stable name and a load balancer/router resolves it. In **Kubernetes**, Services + DNS (`orders.prod.svc.cluster.local`) and kube-proxy do this for you, so Eureka is usually unnecessary.

### Answer
- Health checks remove dead instances; registration TTLs and caches mean brief windows of stale routing: retries and timeouts cover them.
- Service meshes (Istio, Linkerd) add L7 discovery features: retries, mTLS, traffic splitting.

### Key points
- Client-side vs server-side
- Kubernetes DNS built in
- Stale entries need retries/timeouts

### Mistakes
- Running Eureka on Kubernetes out of habit.

### Follow-ups
- How does a canary release split traffic between two versions of a service?

## API gateway: responsibilities and pitfalls
id: api-gateway
level: Medium
time: 8
tags: api gateway, bff, routing, authentication, rate limiting, spring cloud gateway
related: service-discovery, rate-limiting, hld-api-gateway

### Quick
A gateway is the single entry point for clients: routing, TLS termination, authentication (token validation), rate limiting, request/response transformation, CORS, caching, and aggregation for specific clients (**Backend for Frontend**). Keep business logic out of it, run it highly available, and avoid making it a shared bottleneck that every team must change.

### Answer
- Products: Spring Cloud Gateway, Kong, NGINX, Envoy, AWS API Gateway, Apigee.
- BFF: one gateway/aggregation layer per client type (mobile, web) owned by that client's team.
- Gateway vs service mesh: gateway handles north-south (client → system) traffic; mesh handles east-west (service ↔ service).
- Still authorise inside services: the gateway authenticates and does coarse checks.

### Key points
- Cross-cutting edge concerns
- BFF pattern
- North-south vs east-west
- No business logic at the edge

### Mistakes
- Turning the gateway into an orchestration layer full of domain logic.

### Follow-ups
- Design the gateway itself at scale: [[hld-api-gateway]].

## Distributed tracing
id: distributed-tracing
level: Medium
time: 8
tags: distributed tracing, opentelemetry, trace context, spans, sampling, tempo
related: observability-micrometer-otel, prod-distributed-tracing-failures

### Quick
A **trace** follows one request across services; each unit of work is a **span** with timing, attributes and a parent. Context propagates in headers (W3C `traceparent`) for HTTP/gRPC and in message headers for Kafka. With trace IDs also written into logs (MDC), you jump from a slow trace to the exact log lines. Instrument with OpenTelemetry (or Micrometer Tracing in Spring Boot 3) and store in Tempo/Jaeger/Zipkin.

### Answer
- **Sampling**: head-based (decide at the start, e.g. 10%) is cheap; tail-based (decide after seeing the whole trace, keep errors and slow ones) is smarter but needs a collector tier.
- Async boundaries break traces unless context is propagated (executor wrapping, Kafka header propagation).
- Use traces to find where latency lives (a span waiting on a DB pool vs executing SQL), fan-out patterns and retries storms.

### Key points
- Trace, span, context propagation
- Logs correlated by trace ID
- Sampling strategies
- Async propagation gaps

### Mistakes
- 100% sampling at high traffic with no budget; missing context across thread pools.

### Follow-ups
- Traces show gaps between spans: what could cause it? (Uninstrumented work, thread pool queueing, GC pauses.)
