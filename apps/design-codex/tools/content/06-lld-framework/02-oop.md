---
id: oop-principles
title: OOP Fundamentals for Design Rounds
summary: Encapsulation, abstraction, inheritance, polymorphism, composition over inheritance, interfaces vs abstract classes — with interview-grade Java examples.
---
## The four pillars

### Encapsulation
Bundle data with the behaviour that maintains its invariants; hide internal state.

```java
public class BankAccount {
    private final String id;
    private long balancePaise;                       // never exposed for direct mutation

    public BankAccount(String id) { this.id = id; }

    public synchronized void withdraw(long amount) {
        if (amount <= 0) throw new IllegalArgumentException("amount must be positive");
        if (amount > balancePaise) throw new InsufficientFundsException(id, amount, balancePaise);
        balancePaise -= amount;                       // invariant: balance never negative
    }
    public synchronized void deposit(long amount) {
        if (amount <= 0) throw new IllegalArgumentException("amount must be positive");
        balancePaise += amount;
    }
    public synchronized long balance() { return balancePaise; }
}
```

A `setBalance()` would let any caller break the invariant. **Tell, don't ask:** call `account.withdraw(x)` instead of reading the balance, checking it outside, and setting it back.

### Abstraction
Expose *what* an object does, hide *how*. Callers depend on `PaymentGateway.charge()` — not on HTTP calls, retries, or the provider's SDK.

### Inheritance
"Is-a" reuse of type and behaviour. Use it when subclasses are truly **substitutable** for the parent (Liskov). Deep hierarchies are brittle: a change in the base class ripples everywhere ("fragile base class").

### Polymorphism
One interface, many implementations, chosen at runtime (dynamic dispatch) or compile time (overloading, generics).

```java
interface Shape { double area(); }
record Circle(double r) implements Shape { public double area() { return Math.PI * r * r; } }
record Rect(double w, double h) implements Shape { public double area() { return w * h; } }

double total(List<Shape> shapes) { return shapes.stream().mapToDouble(Shape::area).sum(); }  // no instanceof chains
```

## Composition over inheritance

Prefer **has-a** with delegation over **is-a** when you need to vary behaviour.

```java
// ✘ Inheritance explosion: EmailNotifier, SmsNotifier, EmailAndSmsNotifier, UrgentEmailNotifier…
// ✔ Composition: a notifier HAS channels and a retry policy
public class Notifier {
    private final List<Channel> channels;
    private final RetryPolicy retry;
    public Notifier(List<Channel> channels, RetryPolicy retry) { this.channels = channels; this.retry = retry; }
    public void send(Message m) { channels.forEach(c -> retry.run(() -> c.deliver(m))); }
}
```

Composition lets you combine behaviours at runtime, test parts in isolation, and avoid tight coupling to a parent's internals. Strategy, Decorator, Bridge and State patterns are all applications of this principle.

## Interface vs abstract class (Java 17+)

| | Interface | Abstract class |
|---|---|---|
| Multiple inheritance | A class implements many | Extends only one |
| State | No instance fields (constants only) | Instance fields, constructors |
| Methods | Abstract, `default`, `static`, `private` | Any, including protected |
| Use for | Capabilities/contracts (`Comparable`, `PricingStrategy`) | Shared base implementation + state for a family (template method) |

Default to **interfaces**; add an abstract base class when several implementations share real code and state. Sealed interfaces (`sealed interface Shape permits Circle, Rect`) restrict implementations when the set is closed — great with `switch` pattern matching.

## Other concepts interviewers probe

- **Overloading vs overriding:** compile-time (same name, different params) vs runtime (subclass replaces behaviour; same signature; covariant return allowed).
- **`equals`/`hashCode` contract:** equal objects must have equal hash codes; override both (records do this for you). Entities often compare by id; value objects by all fields.
- **Immutability:** final fields, no setters, defensive copies (`List.copyOf`) — thread-safe and easy to reason about. Records are concise immutable carriers.
- **Static vs instance:** static for stateless utilities/factories; avoid static mutable state (hidden global coupling, hard to test).
- **Access modifiers:** `private` by default; package-private for collaborators within a module; `public` only for the API.
- **Cohesion and coupling:** high cohesion (a class does one thing), low coupling (depends on few, stable abstractions).

## Modelling checklist

1. Does each class have one clear responsibility?
2. Is data private and mutated only via methods that keep invariants?
3. Is inheritance used only for true substitutable "is-a"?
4. Are varying behaviours behind interfaces (composition)?
5. Are value objects immutable and entities identified by id?
