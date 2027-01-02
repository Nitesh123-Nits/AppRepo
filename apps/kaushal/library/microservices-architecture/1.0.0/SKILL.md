---
name: microservices-architecture
description: "Guides decisions on microservices - whether to split, service boundaries, data ownership, API gateway, sync versus async communication, contracts and operational readiness. Use when splitting a monolith, adding a service, or reviewing a distributed design."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Microservices Architecture

## Purpose

Split a system only where the split pays for the network, and then make it survive that network.

## Scope

Covers boundaries, communication, data ownership and readiness. Sagas and outbox are in event-driven-architecture.

## When to use

- Deciding whether something should be its own service.
- Reviewing a design with several services.

## When not to use

- Small teams and new products. Start with modular-monolith.

## Prerequisites

- Automated deployment, central logs, metrics and traces, and someone on call.

## Core principles

- The reason to split is independent change, scaling or isolation. "Cleaner code" is not one.
- A service owns its data. Without that it is a remote module.
- Every call can be slow, fail, or succeed without telling you.

## Mandatory engineering rules

1. Write the reason for each service as one sentence naming what must change, scale or fail independently.
2. Cut along business capabilities. Never cut by layer or by entity (`user-service` used by everyone).
3. Give each service its own database, and allow access only through its API or events.
4. Keep the chain of synchronous calls short. With five services at 99.9 percent each, the chain reaches 99.5.
5. Copy the data you need to read through events. Do not call three services to draw one page.
6. Design each call with a timeout, limited retries and an idempotency key for writes.
7. Evolve contracts by adding only, and verify them with consumer-driven contract tests.
8. Deploy each service alone. If two always deploy together, merge them.
9. Keep the gateway to routing, authentication, limits and aggregation. No business rules.
10. Authenticate between services (mTLS or signed tokens), and pass on the user's identity.
11. Propagate one trace context everywhere.

## Recommended implementation patterns

- Strangler: route one capability at a time out of the monolith.
- Backend for frontend when web and mobile need different shapes.
- A service template with logging, metrics, health and pipeline included.

## Project structure

```
services/
├── ordering/   src, Dockerfile, deploy/, openapi.yaml, OWNERS
├── billing/    …
platform/       # shared pipeline and templates, no business code
```

## Naming conventions

- Services are named for capabilities: `ordering`, `pricing`.
- Events are versioned: `ordering.order-placed.v1`.

## Security requirements

- The internal network is not trusted. Check authorisation in every service.
- Give each service its own credentials with the least access.

## Performance considerations

- Batch or cache chatty calls. Ten sequential calls of 20 ms already cost 200 ms.
- Plan capacity for the retries of others.

## Testing requirements

- Contract tests between each pair, instead of a large end-to-end suite.
- Kill one dependency in staging and check that the rest degrades as agreed.

## Anti-patterns

- A shared database.
- A shared library with domain classes, which forces common releases.
- Distributed transactions with two-phase commit across services.
- One service per table.

## Code examples

- [`examples/service-readiness.md`](examples/service-readiness.md): The questions to answer before a new service is created.

## Implementation checklist

- [ ] The split has a written reason that a module could not satisfy.
- [ ] No other service reads its tables.
- [ ] Each synchronous dependency has a described failure behaviour.
- [ ] Contracts are tested in the pipeline.
- [ ] It deploys without coordination.

## Definition of Done

- Each service can be released on a normal day without telling another team.
- Losing one service removes one capability, not the whole product.

## References

- [Microservices](https://martinfowler.com/articles/microservices.html)
- [Azure Architecture Center: microservices](https://learn.microsoft.com/azure/architecture/guide/architecture-styles/microservices)
