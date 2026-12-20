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

### Explanation
A **monolith** is one deployable application containing all features; a **microservices** architecture splits the system into small, independently deployable services, each owning one business capability and its own data.

![Microservices split code and data by business capability](illus:monolith-ms)

**What microservices buy you**
- **Independent deployment**: the payments team ships without coordinating with catalogue.
- **Independent scaling**: scale search to 50 instances and admin to 2.
- **Fault isolation**: a crash in recommendations doesn't take down checkout (if designed well).
- **Team autonomy and technology choice** per service.

**What they cost**
- **Distributed systems problems**: network failures, latency, partial failures, retries, timeouts.
- **Data consistency**: no cross-service transactions; you need sagas, outbox, eventual consistency.
- **Operational overhead**: many deployments, observability (tracing, central logs), service discovery, CI/CD per service, platform teams.
- **Testing and debugging** across services is harder.

**When to split**
- Several teams are stepping on each other in one codebase, deployments are bottlenecked, parts have very different scaling or reliability needs, and **domain boundaries are clear**.
- Don't split when the team is small, the domain is still being discovered, or you lack CI/CD and observability maturity.

**The middle path: a modular monolith**: one deployable, but strict internal module boundaries (separate packages, no shared tables between modules, explicit interfaces, enforced with ArchUnit or Spring Modulith). It keeps the simplicity of one deployment and makes a later split straightforward along the module lines.

**How to split** (strangler fig): extract one capability at a time behind the gateway, give it its own database, communicate via APIs/events, and route traffic gradually.

### Answer
- Signals to split: many teams blocked on one release train, parts with very different scaling or availability needs, clear bounded contexts with little shared data.
- Signals not to: small team, unclear domain, shared database you can't separate.
- Rules: **database per service** (no shared tables), communicate via APIs/events, design for failure, automate everything.
- Migration: **strangler fig**: route one capability at a time to a new service behind a gateway/facade; carve out data with change-data-capture or dual writes guarded by an outbox.
- Anti-pattern: the **distributed monolith** (services that must deploy together, chatty synchronous chains, shared DB).

### How to say it in the interview
"A monolith is simpler to build, test and operate; microservices give independent deployment, scaling and fault isolation at the cost of distributed-systems complexity, eventual consistency and operational overhead. I'd split only when team scale, deployment contention or very different scaling needs justify it and the domain boundaries are clear. Otherwise I'd build a modular monolith with strict boundaries and extract services later with the strangler pattern."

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

### Explanation
Services talk to each other in two styles:

**Synchronous (request/response)**: REST, gRPC. The caller waits for the answer.
- Natural for **queries** and when the caller needs the result immediately ("is this item in stock?", "authorise this payment").
- Creates **temporal coupling**: if the callee is slow or down, the caller is too. Chains multiply latency and failure: if A → B → C each have 99.9% availability, the chain has ~99.7%.
- Needs timeouts, retries with backoff, circuit breakers and fallbacks.

**Asynchronous (messaging/events)**: Kafka, RabbitMQ, SQS. The caller publishes and continues.
- Natural for **events and commands that don't need an immediate answer** ("order placed" → email, inventory, analytics).
- **Decouples availability**: if the consumer is down, messages wait in the broker.
- Absorbs traffic spikes (buffering) and enables fan-out to many consumers.
- Costs: eventual consistency, harder debugging and tracing, duplicate and out-of-order messages (consumers must be idempotent), operational burden of the broker.

**Choosing per interaction**
- User is waiting and needs data now → synchronous, with a tight timeout.
- Side effects and notifications → asynchronous events.
- Long-running workflows → async with a saga and status polling/webhooks.
- Avoid long **synchronous chains**; prefer each service having the data it needs (replicated via events) or an orchestrator.

**Example**: checkout synchronously calls inventory (reserve) and payment (authorise) because the user waits; then publishes `OrderPlaced`, which email, loyalty and analytics consume asynchronously.

### Answer
- Use sync for queries needing an immediate answer and for commands whose result the user waits on.
- Use async for side effects and propagation (send email, update search index, notify other domains), long-running work, and fan-out.
- Availability math: a call chain of 5 services each at 99.9% is ~99.5% at best.
- Mix: sync API that writes + publishes an event via the outbox; downstream reacts asynchronously.
- For sync calls always set timeouts, retries with backoff, circuit breakers and bulkheads ([[circuit-breaker]]).

### How to say it in the interview
"Synchronous REST or gRPC suits queries and steps where the caller needs an immediate answer, but it couples availability and latency, so I add timeouts, retries and circuit breakers and avoid deep call chains. Asynchronous messaging suits events and background side effects: it decouples availability, buffers spikes and allows fan-out, at the cost of eventual consistency and idempotent consumers. In a checkout I'd call inventory and payment synchronously and publish OrderPlaced for everything else."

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

### Explanation
**REST over HTTP/JSON**
- Human-readable, works with any client (browsers, curl, partners), huge tooling ecosystem, easy caching with HTTP semantics.
- JSON is verbose and slower to parse; contracts are documented by OpenAPI but not enforced by the protocol.

**gRPC**
- Uses **Protocol Buffers** (compact binary encoding) over **HTTP/2** (multiplexed streams over one connection, header compression).
- **Strongly typed contracts** in `.proto` files; client and server code are **generated** in many languages, so mismatches fail at compile time.
- **Streaming**: server streaming, client streaming and bidirectional streaming built in.
- Built-in deadlines/cancellation propagation.
- Downsides: not natively usable from browsers (needs gRPC-Web/a proxy), binary payloads are harder to debug, load balancing needs L7 awareness (long-lived HTTP/2 connections break naive L4 balancing), less suitable for public APIs.

**Typical choice**
| Use | Choice |
|---|---|
| Public/partner APIs, browser clients | REST/JSON |
| High-throughput internal service-to-service, polyglot teams, strict contracts | gRPC |
| Real-time streams between services | gRPC streaming (or Kafka) |
| Mobile apps | REST, or gRPC where performance matters |

**Schema evolution in protobuf**: never reuse field numbers, add new optional fields, don't change types; old and new clients stay compatible.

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

### How to say it in the interview
"REST with JSON is universal and easy to debug, so I use it for public, partner and browser-facing APIs. gRPC uses protobuf over HTTP/2: compact binary messages, multiplexing, generated type-safe clients, streaming and deadlines, which suits high-throughput internal calls between services. Its costs are browser support, harder debugging and needing L7 load balancing for long-lived connections."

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

### Explanation
In a dynamic environment, service instances come and go (autoscaling, deployments, failures) and their IP addresses change. **Service discovery** lets a caller find healthy instances of `payment-service` by name.

![Instances register themselves; callers look them up instead of hard-coding addresses](illus:discovery)

**Two patterns**
- **Client-side discovery**: instances register in a **registry** (Eureka, Consul, ZooKeeper) and send heartbeats; callers query the registry and **load-balance themselves** (Spring Cloud LoadBalancer). Fewer hops, but every client needs the logic.
- **Server-side discovery**: callers call a stable address (a load balancer or DNS name); the infrastructure routes to healthy instances. Simpler clients.

**In Kubernetes** (the most common today): a `Service` object gives a stable DNS name (`payment-service.payments.svc.cluster.local`) and virtual IP; kube-proxy (or the service mesh) routes to healthy pod endpoints selected by labels, using readiness probes to include only ready pods. You usually don't need Eureka on Kubernetes.

**Service mesh** (Istio, Linkerd): a sidecar proxy next to every service handles discovery, load balancing, retries, timeouts, mTLS and telemetry, configured centrally.

**Health matters**: discovery only works well if unhealthy instances are removed quickly: heartbeats/TTLs in registries, readiness probes in Kubernetes, and graceful shutdown (deregister, then drain in-flight requests) during deployments.

### Answer
- Health checks remove dead instances; registration TTLs and caches mean brief windows of stale routing: retries and timeouts cover them.
- Service meshes (Istio, Linkerd) add L7 discovery features: retries, mTLS, traffic splitting.

### How to say it in the interview
"Service discovery maps a service name to its current healthy instances. With client-side discovery, instances register with something like Eureka and callers load-balance themselves; with server-side discovery, a load balancer or DNS routes for them. On Kubernetes, a Service gives a stable DNS name routing to ready pods, and a mesh can add retries, mTLS and telemetry. Accurate health checks and graceful deregistration on shutdown are what make it reliable."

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

### Explanation
An **API gateway** is the single entry point between external clients and your services. Clients call `api.example.com`; the gateway routes to the right service and handles **cross-cutting concerns** once instead of in every service:
- routing and load balancing (path/host-based, canary weights),
- **authentication** (validate JWTs/API keys) and coarse authorization,
- **rate limiting** and quotas,
- TLS termination, request/response transformation, compression,
- observability (access logs, metrics, trace propagation),
- protocol translation (REST ↔ gRPC), WebSocket proxying,
- resilience (timeouts, retries, circuit breakers).

![One entry point that handles the concerns every API shares](illus:gateway-hub)

Implementations: Spring Cloud Gateway, Kong, NGINX, Envoy, AWS API Gateway, Apigee.

**Pitfalls**
- **Business logic in the gateway**: it becomes a shared monolith that every team must change; keep domain logic in services.
- **Single point of failure / bottleneck**: run it redundantly, stateless, autoscaled.
- **Team bottleneck** for route changes: make configuration self-service (GitOps).
- **Over-trusting**: services behind the gateway should still verify identity (zero trust), not assume every request came through it.
- Too many hops adding latency.

**BFF (Backend for Frontend)**: a client-specific gateway/aggregator (one for mobile, one for web) that combines calls into the shape each UI needs. It's where aggregation logic belongs, not the generic gateway.

### Answer
- Products: Spring Cloud Gateway, Kong, NGINX, Envoy, AWS API Gateway, Apigee.
- BFF: one gateway/aggregation layer per client type (mobile, web) owned by that client's team.
- Gateway vs service mesh: gateway handles north-south (client → system) traffic; mesh handles east-west (service ↔ service).
- Still authorise inside services: the gateway authenticates and does coarse checks.

### How to say it in the interview
"An API gateway is the single entry point that handles cross-cutting concerns once: routing, authentication, rate limiting, TLS, observability and resilience. I keep business logic out of it, run it stateless and redundant, make route configuration self-service, and still have services verify identity. Client-specific aggregation goes into BFFs rather than the shared gateway."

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

### Explanation
In a monolith a stack trace shows the whole request; in microservices one user request touches the gateway, five services, a database and Kafka. **Distributed tracing** reconstructs that journey.

![One trace, many spans: the slow span stands out immediately](illus:trace-waterfall)

**Concepts**
- A **trace** represents one request end to end, identified by a **trace id**.
- A **span** is one unit of work inside it (an HTTP call, a DB query, a Kafka publish) with start time, duration, attributes and a parent span id. Spans form a tree.
- **Context propagation**: the trace id and current span id travel with every outgoing call, in the W3C `traceparent` header for HTTP/gRPC and in message headers for Kafka, so the next service continues the same trace.

**How it works in Spring Boot 3**: Micrometer Tracing with an OpenTelemetry bridge (or the OpenTelemetry Java agent) creates spans automatically for incoming requests, `RestClient`/`WebClient` calls, JDBC, Kafka; exports them to a collector and a backend (Jaeger, Grafana Tempo, Zipkin, AWS X-Ray, Datadog). The trace id is put into the logging MDC so every log line can be correlated.

**What it answers**
- Where did 2 seconds go? (the waterfall shows the slow span)
- Which downstream failed? Which services does this endpoint really depend on?
- Fan-out and N+1 patterns across services.

**Sampling**: tracing every request is expensive at scale. **Head sampling** decides at the start (e.g. 10%); **tail sampling** (in the collector) keeps all errors and slow traces plus a sample of normal ones, which is usually what you want.

### Answer
- **Sampling**: head-based (decide at the start, e.g. 10%) is cheap; tail-based (decide after seeing the whole trace, keep errors and slow ones) is smarter but needs a collector tier.
- Async boundaries break traces unless context is propagated (executor wrapping, Kafka header propagation).
- Use traces to find where latency lives (a span waiting on a DB pool vs executing SQL), fan-out patterns and retries storms.

### How to say it in the interview
"A trace follows one request across services as a tree of spans, each timing a unit of work like an HTTP call, query or Kafka publish. The trace context is propagated through W3C traceparent headers and message headers. In Spring Boot I use Micrometer Tracing with OpenTelemetry to instrument automatically, export to Tempo or Jaeger, and put the trace id in logs for correlation, with tail sampling to keep errors and slow requests."

### Key points
- Trace, span, context propagation
- Logs correlated by trace ID
- Sampling strategies
- Async propagation gaps

### Mistakes
- 100% sampling at high traffic with no budget; missing context across thread pools.

### Follow-ups
- Traces show gaps between spans: what could cause it? (Uninstrumented work, thread pool queueing, GC pauses.)
