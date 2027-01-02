---
name: solid-in-practice
description: "Applies SOLID principles to object-oriented code with decision tests that prevent over-abstraction. Use when designing classes or interfaces, splitting a large class, adding variants of a behaviour, or reviewing for coupling and unnecessary abstraction."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# SOLID in Practice

## Purpose

Turn the five SOLID principles into decisions you can defend in review. Applied as slogans they produce one interface per class. Applied as tests they show where the next change will hurt.

## Scope

Covers class and interface design inside one deployable. Service boundaries belong to domain-driven-design and microservices-architecture.

## When to use

- A class changes for unrelated reasons, or every feature touches it.
- You are adding the third variant of a behaviour behind an `if` or `switch`.
- Tests need a database or a network to check a business rule.

## When not to use

- Scripts, prototypes and plain data holders.
- When there is one implementation and no outside dependency to isolate. Add the interface when the second case arrives.

## Prerequisites

- Unit tests around the code you will reshape.

## Core principles

- SRP is about who asks for the change, not how many methods exist.
- OCP is worth its cost only along an axis that has already varied.
- LSP is about behaviour: same promises, no new exceptions, no stronger preconditions.
- ISP belongs to the caller: it should see only what it uses.
- DIP means that policy owns the interface and detail implements it. Using a DI framework is not the same thing.

## Mandatory engineering rules

1. Before splitting a class, write down two different people or systems that would ask for changes to it. If you cannot, leave it whole.
2. Put an interface at a boundary you do not control (payment provider, clock, queue, database) or where two implementations exist today.
3. Declare that interface in the package that uses it, in that package's words. `PaymentGateway.charge(…)`, not `RazorpayClientInterface`.
4. Replace a type switch with polymorphism only when new types arrive more often than new operations. Otherwise use a sealed type and an exhaustive `switch`.
5. A subtype never throws `UnsupportedOperationException` for an inherited method. Split the interface.
6. Prefer composition. Inherit only for a true "is a" relationship that also keeps every promise of the parent.
7. Inject dependencies through the constructor. More than about five is a signal to look for a second responsibility.
8. Domain classes import no framework, HTTP or persistence types.

## Recommended implementation patterns

- Strategy chosen by a map: `Map<PaymentMethod, PaymentHandler>` built at startup, which fails fast when a method has no handler.
- Sealed interface with records for closed sets such as payment results.
- Decorator for cross-cutting behaviour (caching, metrics) around an interface that already exists.
- Role interfaces: the same class can implement `ReadOrders` and `SaveOrders` for different callers.

## Project structure

```
checkout/
├── CheckoutService.java     # policy
├── PaymentGateway.java      # interface owned by the policy
└── adapter/
    └── RazorpayGateway.java # detail, depends inward
```

## Naming conventions

- Interfaces are named for the role (`PaymentGateway`). No `I` prefix, and no `Impl` when a real distinguishing name exists.
- Strategies end with what varies: `FlatRateShipping`, `WeightBasedShipping`.

## Security requirements

- Keep authorisation in one place that every implementation passes through, never repeated in each strategy.
- An unknown strategy key is rejected. It never falls back to a default handler.

## Performance considerations

- Interface dispatch is almost never the bottleneck. Object churn in a hot loop can be, so measure it.

## Testing requirements

- Test policy with a small hand-written fake of the interface.
- Run one shared contract test against every implementation. This is how LSP is checked.
- Assert at startup that every enum value has a handler.

## Anti-patterns

- `OrderService` and `OrderServiceImpl` with nothing else ever implementing it, unless the codebase already follows that convention.
- An abstract base class that exists to share two helper methods.
- `instanceof` checks scattered over callers of an interface.
- Splitting a cohesive class until following one use case needs ten files.

## Code examples

- [`examples/ShippingQuotes.java`](examples/ShippingQuotes.java): Strategies resolved at startup, so a missing one fails at boot and not at checkout.

## Implementation checklist

- [ ] Every new interface sits at an outside boundary or has two real implementations.
- [ ] Interfaces live with their callers.
- [ ] No inherited method is unsupported.
- [ ] Domain code compiles without the framework on the classpath.
- [ ] Every implementation runs the shared contract test.

## Definition of Done

- You can name the next likely change and the single place it will touch.
- The change adds no abstraction that only one caller and one implementation use without a boundary reason.

## References

- [The Dependency Inversion Principle in the Wild](https://martinfowler.com/articles/dipInTheWild.html)
- [Sealed classes (JEP 409)](https://openjdk.org/jeps/409)
