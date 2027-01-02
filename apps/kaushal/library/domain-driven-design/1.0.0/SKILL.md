---
name: domain-driven-design
description: "Guides strategic and tactical domain-driven design - bounded contexts, context mapping, aggregates, value objects, domain events and invariants. Use when modelling a complex domain, deciding service or module boundaries, or designing aggregates."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Domain-Driven Design

## Purpose

Put the model and the boundaries where the business has them, so that software changes follow business changes.

## Scope

Covers context boundaries and the building blocks inside one context.

## When to use

- The same word means different things to different teams.
- Rules span several objects and break when two users act together.

## When not to use

- Generic needs such as login or billing. Buy or reuse.
- Data entry without rules.

## Prerequisites

- Regular access to someone who knows the domain.

## Core principles

- Boundaries come from language. Where "customer" changes meaning, a context ends.
- An aggregate is a consistency boundary, not an object tree.
- Spend design effort on the core domain, where you compete.

## Mandatory engineering rules

1. Keep a glossary, and use exactly those words in code, APIs and conversations.
2. Give each bounded context its own model and its own tables. Share ids and events, never entities.
3. Write down the relation between contexts: who decides the contract, and where translation happens.
4. Design an aggregate around one invariant that must hold at every commit. List the invariant in the class comment.
5. Keep aggregates small, and refer to others by id, not by object reference.
6. Change one aggregate per transaction. Everything else follows through events.
7. Send all changes through the root. Expose behaviour (`order.cancel(reason)`) and no setters.
8. Use value objects for anything with rules or a unit: `Money`, `Quantity`, `EmailAddress`.
9. Name domain events in the past tense, and carry what consumers need to know, not your whole state.
10. Protect your model from foreign ones with a translation layer.

## Recommended implementation patterns

- Event storming to find events, commands and hot spots in one workshop.
- A policy object for rules that change by market or plan.
- Factories when creating an aggregate needs several checks.

## Project structure

```
sales/            # context: an order is a promise to a customer
├── Order.java    # aggregate root
├── OrderPlaced.java
└── Orders.java   # repository of the aggregate
shipping/         # context: an order is a set of parcels
```

## Naming conventions

- Events: `OrderPlaced`, `PaymentCaptured`. Commands: `PlaceOrder`.
- Repositories are named for the collection: `Orders`.

## Security requirements

- Put rules about who may do what in the model when they are business rules, such as "the approver cannot be the requester".
- Keep personal data in one context, and pass ids to the others.

## Performance considerations

- Large aggregates cause lock contention and slow loads. Split them along their invariants.
- Use separate read models for screens. Do not load aggregates to fill a table.

## Testing requirements

- Test invariants on the aggregate root in plain Java: valid changes succeed, each violation fails.
- Test two concurrent changes to one aggregate: one must fail or retry.

## Anti-patterns

- One shared `Customer` class for the whole company.
- Aggregates with thousands of children.
- Calling everything a "domain service" while entities hold only data.
- Contexts that match database tables or teams' wishes instead of meaning.

## Code examples

- [`examples/PurchaseRequest.java`](examples/PurchaseRequest.java): An aggregate that states its invariants and lets nobody bypass them.

## Implementation checklist

- [ ] Every class name appears in the glossary.
- [ ] Each aggregate lists its invariants.
- [ ] No transaction changes two aggregates.
- [ ] No entity is shared between contexts.
- [ ] Foreign models are translated at the edge.

## Definition of Done

- A domain expert recognises the steps when you read the code aloud.
- Concurrent edits cannot break an invariant.

## References

- [Domain-Driven Design Reference, Eric Evans](https://www.domainlanguage.com/ddd/reference/)
- [Bounded context](https://martinfowler.com/bliki/BoundedContext.html)
