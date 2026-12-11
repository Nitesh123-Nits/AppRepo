---
id: clean-design-principles
title: Clean Design Principles Beyond SOLID
summary: DRY, KISS, YAGNI, Law of Demeter, cohesion and coupling, GRASP, fail-fast, and error-handling conventions in Java.
---
## The short list

| Principle | Meaning | Interview phrasing |
|---|---|---|
| **DRY** — Don't Repeat Yourself | Each piece of knowledge has one authoritative place | "Fee calculation lives only in the pricing strategy" |
| **KISS** — Keep It Simple | Simplest design that meets requirements | "A HashMap repository is enough; no need for a cache layer here" |
| **YAGNI** — You Aren't Gonna Need It | Don't build speculative features | "I'll leave a strategy interface for pricing, but not a plugin system" |
| **Law of Demeter** | Talk to friends, not strangers: avoid `a.getB().getC().doX()` | "The lot asks floors for a free spot instead of reaching into their spots" |
| **High cohesion / low coupling** | Classes focused; few, stable dependencies | — |
| **Composition over inheritance** | Combine behaviours via delegation | See [[oop-principles]] |
| **Fail fast** | Validate early, throw meaningful exceptions | Constructor validation, `Objects.requireNonNull` |
| **Principle of least astonishment** | APIs behave as names suggest | `isFree()` has no side effects |

## GRASP — assigning responsibilities

GRASP patterns answer "which class should do this?":

- **Information Expert:** give the responsibility to the class with the data needed. `Order.total()` sums its own lines.
- **Creator:** the class that contains/aggregates objects creates them. `Order.addLine(product, qty)` creates the `OrderLine`.
- **Controller:** a non-UI class handles a use case (`BookingService.book()`).
- **Low coupling / High cohesion:** evaluate alternatives by these.
- **Polymorphism:** handle type-based variation with polymorphic objects, not conditionals.
- **Pure fabrication:** invent a class that isn't a domain concept to keep cohesion (`Repository`, `PaymentGatewayAdapter`).
- **Indirection / Protected variations:** put an interface around things likely to change.

## Error handling conventions

- Use **unchecked domain exceptions** for business rule violations (`SeatUnavailableException extends RuntimeException`) with useful messages and ids.
- Don't use exceptions for normal control flow (e.g. "is there a free spot?" → return `Optional<Spot>`).
- Return `Optional` for "may be absent" lookups; never return `null` collections (return empty).
- Validate at boundaries (constructors, public methods); keep invariants inside the object.

```java
public record Money(long paise, String currency) {
    public Money {
        if (paise < 0) throw new IllegalArgumentException("negative money");
        Objects.requireNonNull(currency);
    }
    public Money plus(Money o) { requireSameCurrency(o); return new Money(paise + o.paise, currency); }
    private void requireSameCurrency(Money o) { if (!currency.equals(o.currency)) throw new IllegalArgumentException("currency mismatch"); }
}
```

## Naming and structure

- Classes are nouns (`TicketPrinter`), methods are verbs (`printTicket`), booleans read as questions (`isExpired`).
- Avoid generic names (`Manager`, `Helper`, `Util`) that attract unrelated logic.
- Keep methods short and at one level of abstraction; extract intention-revealing helpers.
- Use enums with behaviour instead of string constants and scattered switches.

```java
enum VehicleType {
    BIKE(SpotSize.SMALL), CAR(SpotSize.MEDIUM), TRUCK(SpotSize.LARGE);
    private final SpotSize requiredSize;
    VehicleType(SpotSize s) { this.requiredSize = s; }
    public SpotSize requiredSize() { return requiredSize; }
}
```

## Testability

- Inject dependencies (including `Clock` and random generators) through constructors.
- Keep domain logic free of I/O so it can be unit-tested directly.
- One behaviour per test; name tests after behaviour (`exitTwiceThrows`).
