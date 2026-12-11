---
id: load-balancing
title: Load Balancers, Reverse Proxies and API Gateways
summary: L4 vs L7 balancing, algorithms, health checks, sticky sessions, and what an API gateway adds on top.
---
A load balancer (LB) spreads requests across a pool of servers so that no single server is overwhelmed and a dead server stops receiving traffic. It is what makes **horizontal scaling** and **high availability** possible for stateless services.

```mermaid
flowchart TB
  C[Clients] --> LB1[LB active]
  C -.-> LB2[LB standby, shared VIP]
  LB1 --> A[App 1]
  LB1 --> B[App 2]
  LB1 --> D[App 3]
  A --> DB[(Database)]
  B --> DB
  D --> DB
```

## L4 vs L7

| | Layer 4 (transport) | Layer 7 (application) |
|---|---|---|
| Sees | IP + port, TCP/UDP | HTTP method, path, headers, cookies, gRPC service |
| Routing | By connection | By request: `/api/users/*` → user service |
| Speed | Very fast, low overhead | More CPU (parses HTTP, often terminates TLS) |
| Features | Simple forwarding | TLS termination, path routing, header rewrite, retries, compression, caching |
| Examples | AWS NLB, LVS, HAProxy (TCP mode) | AWS ALB, NGINX, Envoy, HAProxy (HTTP mode) |

> [!NOTE] With HTTP/2 and gRPC, many requests share one long-lived TCP connection, so an **L4 balancer pins all of them to one backend**. Use an L7 balancer (or client-side balancing) for gRPC.

## Balancing algorithms

| Algorithm | How it works | Use when |
|---|---|---|
| Round robin | Next server in turn | Homogeneous servers, similar request cost |
| Weighted round robin | More turns for bigger servers | Mixed instance sizes, canary (5% weight) |
| Least connections | Server with fewest active connections | Long-lived or uneven requests (WebSockets) |
| Least response time | Fastest + least loaded | Latency-sensitive services |
| IP hash / consistent hash | Hash of client IP or key → server | Session affinity, cache locality (same user → same cache) |
| Power of two choices | Pick 2 random servers, send to the less loaded | Large fleets; near-optimal with little state |

## Health checks

- **Active:** LB polls `/health` every few seconds; N failures → remove, M successes → re-add.
- **Passive:** LB watches real traffic; too many 5xx/timeouts → eject (outlier detection in Envoy).
- Separate **liveness** (process alive) from **readiness** (can serve traffic: DB reachable, warmed up). Spring Boot Actuator exposes both: `/actuator/health/liveness` and `/actuator/health/readiness`.

## Sticky sessions — and why to avoid them

Sticky sessions route a user to the same server (cookie or IP hash) so in-memory session state works. They break even load distribution and lose sessions when a server dies. **Prefer stateless servers**: keep session state in a JWT or in Redis, so any server can handle any request.

## Avoiding the LB as a single point of failure

- Run LBs in an **active–passive pair** sharing a virtual IP (keepalived/VRRP), or active–active behind DNS/anycast.
- Cloud LBs (ALB/NLB, GCP LB) are already distributed and multi-AZ.
- Multi-region: GeoDNS or anycast in front of regional LBs.

## Reverse proxy

A reverse proxy sits in front of servers and handles requests on their behalf: TLS termination, compression, caching, static files, request buffering (protecting slow app servers from slow clients), and hiding backend topology. NGINX and Envoy are both reverse proxies *and* L7 load balancers.

## API gateway

An API gateway is an L7 reverse proxy specialised for APIs — the single entry point for clients in a microservice system.

| Responsibility | Example |
|---|---|
| Routing | `/orders/**` → order-service |
| Authentication | Validate JWT / OAuth2 token once, pass user id downstream |
| Rate limiting & quotas | 100 req/min per API key |
| Request shaping | Header injection, protocol translation (REST ↔ gRPC) |
| Aggregation | Combine 3 service calls into one response (or use a BFF) |
| Observability | Access logs, metrics, trace id injection |
| Canary/AB routing | 5% of traffic to v2 |

Examples: Spring Cloud Gateway, Kong, AWS API Gateway, Apigee, Envoy-based gateways.

```java
// Spring Cloud Gateway: route + rate limit + circuit breaker
@Bean
RouteLocator routes(RouteLocatorBuilder b) {
    return b.routes()
        .route("orders", r -> r.path("/api/orders/**")
            .filters(f -> f.stripPrefix(1)
                .requestRateLimiter(c -> c.setRateLimiter(redisRateLimiter()))
                .circuitBreaker(c -> c.setName("orders").setFallbackUri("forward:/fallback/orders")))
            .uri("lb://order-service"))   // lb:// = client-side balancing via discovery
        .build();
}
```

> [!WARN] Don't put business logic in the gateway. It becomes a distributed monolith that every team must change. Keep it to cross-cutting concerns; use a **Backend-for-Frontend (BFF)** per client type for aggregation.
