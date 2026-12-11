---
id: microservices-decomposition
title: Monolith vs Microservices and Service Decomposition
summary: When microservices are worth it, how to find service boundaries with DDD, and how to migrate with the strangler fig pattern.
---
## Monolith, modular monolith, microservices

| | Monolith | Modular monolith | Microservices |
|---|---|---|---|
| Deploy unit | One | One, with enforced module boundaries | Many, independently deployable |
| Data | One DB | One DB, schema per module | DB per service |
| Strengths | Simple dev, test, deploy, debug; local transactions | Monolith simplicity + clean boundaries; easy later split | Independent scaling & deploys, team autonomy, fault isolation, tech freedom |
| Costs | Coupling grows; one team's change blocks others; scale everything together | Discipline needed | Network latency & failures, distributed data, observability, ops overhead |
| Fits | Startups, small teams, unclear domain | Most mid-size products | Many teams (≈ 50+ engineers), well-understood domains, different scaling needs |

> [!KEY] Microservices are an **organisational scaling** tool first (Conway's law: systems mirror team communication). If you have one team, a well-structured modular monolith usually wins.

## Finding service boundaries with Domain-Driven Design

- **Bounded context:** a boundary inside which a model and its language are consistent. "Product" in *Catalog* (descriptions, images) ≠ "Product" in *Inventory* (SKU, stock) ≠ in *Pricing*.
- **Aggregate:** a cluster of entities changed together within one transaction, with one root (Order + OrderLines). Transactions shouldn't cross aggregates; a service owns one or more aggregates.
- **Ubiquitous language** shared by engineers and domain experts inside each context.
- **Context map:** how contexts relate — customer/supplier, conformist, **anti-corruption layer** (translate a legacy or external model at the boundary).

### Decomposition heuristics
1. **By business capability:** Catalog, Cart, Ordering, Payments, Shipping, Notifications, Identity.
2. **By subdomain:** core (competitive advantage — build), supporting, generic (buy: auth, email).
3. Services should be **loosely coupled** (change one without others) and **highly cohesive** (things that change together live together).
4. Avoid **chatty** boundaries: if two services must call each other on every request or share a transaction, they probably belong together.
5. Each service owns its data; no other service reads its tables.

```mermaid
flowchart TB
  GW[API gateway] --> CAT[Catalog]
  GW --> CART[Cart]
  GW --> ORD[Ordering]
  ORD --> PAY[Payments]
  ORD -.event.-> INV[Inventory]
  ORD -.event.-> SHIP[Shipping]
  ORD -.event.-> NOTIF[Notifications]
  CAT --- DB1[(Catalog DB: Mongo)]
  CART --- DB2[(Redis)]
  ORD --- DB3[(Orders: Postgres)]
  PAY --- DB4[(Ledger: Postgres)]
```

## Anti-patterns

- **Distributed monolith:** services that must be deployed together, share a DB, or call each other synchronously in long chains. All the costs, none of the benefits.
- **Nano-services:** one service per entity or function; overhead dwarfs logic.
- **Shared database** between services: hidden coupling, schema changes break others.
- **Shared domain library** with business logic that every service must upgrade in lockstep.

## Migrating: the strangler fig pattern

1. Put a routing layer (gateway/proxy) in front of the monolith.
2. Build a new service for one capability; route its endpoints to the new service.
3. Sync data during transition (CDC from the monolith DB, or events).
4. Repeat capability by capability until the monolith is gone (or small).

Also useful: **branch by abstraction** inside the code, and an **anti-corruption layer** between new services and the legacy model.

> [!INTERVIEW] If asked "would you use microservices here?", don't say yes reflexively. Tie it to team count, independent scaling needs (e.g. search vs checkout), deploy frequency and domain clarity — and mention the modular monolith as a valid start.
