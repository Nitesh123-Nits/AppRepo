---
name: modular-monolith
description: "Designs a modular monolith with enforced module boundaries, separate schemas, internal events and a path to later extraction. Use when starting a new system, when a monolith has become tangled, or when deciding between a monolith and microservices."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Modular Monolith

## Purpose

Get independent, understandable modules while keeping one deployment, one transaction manager and one debugger.

## Scope

Covers boundaries inside one deployable. Splitting into services is in microservices-architecture.

## When to use

- New products and teams of up to about a few dozen engineers.
- A tangled monolith needs order before anything else.

## When not to use

- Parts that need very different scaling, security isolation or release schedules today.

## Prerequisites

- A first idea of the business areas, which will change.

## Core principles

- A boundary that the build does not enforce does not exist.
- Modules talk through a small public API or events.
- Each module owns its data.

## Mandatory engineering rules

1. Create one top-level package or build module per business area, never per technical layer.
2. Expose one small API package. Make everything else package-private or internal.
3. Verify boundaries in the build with Spring Modulith (`ApplicationModules.of(App.class).verify()`), ArchUnit or separate modules.
4. Allow no cycles between modules. Break them with an event or by moving the shared concept.
5. Give each module its own tables, ideally its own schema. No module queries or joins another's tables.
6. Use foreign keys inside a module only. Across modules, store the id.
7. Call another module's API when you need an answer now, and publish an event when you only announce a fact.
8. Make events survive a crash, with an outbox or Spring Modulith's event publication registry.
9. Keep the shared kernel tiny: ids, money, time.

## Recommended implementation patterns

- One team owns each module. A team can own several, but two teams never share one.
- Migrations grouped by module.
- Extraction path: the API becomes HTTP, events move to a broker, and the schema moves last.

## Project structure

```
com.example.shop
├── catalogue/  CatalogueApi.java, internal/…
├── ordering/   OrderingApi.java, OrderPlaced.java, internal/…
├── billing/    internal/…
└── shared/     Money.java
db/migration/ordering/V1__orders.sql
```

## Naming conventions

- Modules are named for the business area: `ordering`, not `order-service`.
- The public entry is `<Area>Api`.

## Security requirements

- Use one authentication setup for the process, and check permissions inside each module's API.
- Give each schema its own database role when modules differ in sensitivity.

## Performance considerations

- In-process calls are cheap, so do not add caches between modules by reflex.
- Separate pools or queues protect modules from one heavy neighbour.

## Testing requirements

- The boundary check runs in every build.
- Test each module alone, with others replaced by fakes of their API.
- A few end-to-end tests cross the modules.

## Anti-patterns

- A `common` module that contains half of the business.
- Joining across schemas "only for this report". Build a read model.
- Splitting into services to fix a tangle. You get a distributed tangle.

## Code examples

- [`examples/ModuleBoundariesTest.java`](examples/ModuleBoundariesTest.java): The build fails when a module reaches into another one's internals.

## Implementation checklist

- [ ] Packages are divided by business area first.
- [ ] The build fails on an illegal import or a cycle.
- [ ] No SQL touches another module's tables.
- [ ] Events between modules survive a crash.
- [ ] The shared kernel contains no business rules.

## Definition of Done

- One module can be understood and tested without reading the others.
- Extracting a module would change wiring, not business code.

## References

- [Spring Modulith reference](https://docs.spring.io/spring-modulith/reference/)
- [MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html)
