---
name: hexagonal-architecture
description: "Structures an application with ports and adapters (hexagonal, clean, onion) so that domain logic does not depend on frameworks, databases or HTTP. Use when business rules are complex, when infrastructure may change, or when converting a layered service."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Hexagonal and Clean Architecture

## Purpose

Protect the rules that make the business money from the technology around them, so that each can change at its own pace.

## Scope

Covers hexagonal, clean and onion architecture, which share one rule: source dependencies point towards the domain. Modelling the domain itself is in domain-driven-design.

## When to use

- Rules are complex, change often and need fast tests.
- The same use case is triggered by HTTP, a message and a schedule.

## When not to use

- CRUD services. Three layers (spring-boot-architecture) give the same value with a third of the files.
- Short-lived services.

## Prerequisites

- A team that agrees on the dependency rule and a test that enforces it.

## Core principles

- Coming from controller, service and repository: the service becomes the use case, the repository interface becomes an output port, and the JPA code becomes an adapter.
- The domain defines what it needs. Adapters provide it.
- The number of rings does not matter. The direction of imports does.

## Mandatory engineering rules

1. The domain package imports nothing from Spring, JPA, Jackson or HTTP.
2. Write one class per use case with a command in and a result out.
3. Declare output ports in the application layer, in business words: `LoadAccount`, not `AccountJpaPort`.
4. Map at the edges. JPA entities and JSON records never enter the domain.
5. Put transactions around the use case, in the application layer or a decorator, never in the domain.
6. Enforce the direction with ArchUnit or separate build modules. Agreement alone lasts about three months.
7. Wire everything in one configuration class. Domain and use cases carry no annotations.
8. Introduce an input port interface only when callers need to be separated from the use case. Otherwise call the class.

## Recommended implementation patterns

- Start with layers, and extract ports for the one area that is complex.
- In-memory adapters for tests, which double as documentation of the port.
- Hand-written mappers for small models, MapStruct for large ones.

## Project structure

```
payments/
├── domain/              # Money, Transfer, TransferPolicy: plain Java
├── application/
│   ├── TransferMoney.java          # use case
│   └── port/ LoadAccount, SaveTransfer
└── adapter/
    ├── in/web/TransferController.java
    └── out/persistence/JpaAccounts.java
```

## Naming conventions

- Use cases are verbs: `TransferMoney`, `CloseAccount`.
- Adapters name the technology: `JpaAccounts`, `KafkaTransferEvents`.

## Security requirements

- Check permissions in the use case, so that every way in is covered, including messages and jobs.
- Validate format in the input adapter and meaning in the domain.

## Performance considerations

- Mapping costs little next to I/O. Watch for ports so narrow that one use case needs ten queries.

## Testing requirements

- Domain and use cases run without Spring or a database, in milliseconds.
- Each output adapter passes the same contract tests as its in-memory version.
- An architecture test fails on a forbidden import.

## Anti-patterns

- Ports that mirror `JpaRepository` method by method.
- An anaemic domain with all rules in use cases, which pays for the layers and gains nothing.
- Four identical copies of each class for a form with five fields.

## Code examples

- [`examples/TransferMoney.java`](examples/TransferMoney.java): A use case with ports it owns, and not one framework import.

## Implementation checklist

- [ ] The domain compiles without any framework on the classpath.
- [ ] Ports are named in business words.
- [ ] An architecture test protects the direction.
- [ ] Permissions are checked in the use case.
- [ ] The extra layers are justified by real rules.

## Definition of Done

- A new way in (message, job) needs an adapter and no change to rules.
- Business rules are tested in under a second in total.

## References

- [Hexagonal architecture, Alistair Cockburn](https://alistair.cockburn.us/hexagonal-architecture/)
