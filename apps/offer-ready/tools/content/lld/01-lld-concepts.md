title: Core OOP and Design Concepts
blurb: OOP pillars, SOLID, relationships, coupling and cohesion, UML, and the framework for running an LLD round.
group: Foundations

## How do you approach an LLD / machine-coding interview?
id: lld-framework
level: Medium
time: 8
tags: lld framework, machine coding, interview approach
related: solid-principles, uml-diagrams

### Quick
Spend the first 5–8 minutes on **requirements** (functional, explicit non-goals, scale/concurrency needs), then identify **entities and their responsibilities**, sketch the **class diagram** with relationships and interfaces, pick patterns only where a change axis exists, write the **core flow** code first (happy path, then validations and edge cases), and finish with **concurrency, extensibility and testing** talking points.

### Answer
1. **Clarify**: actors, use cases, what "done" means in 60 minutes; write them down.
2. **Model**: nouns → candidate classes, verbs → methods; separate entities (data + invariants) from services (workflows) and strategies (variable policies).
3. **Interfaces at change points**: pricing, allocation, notification channels, payment methods.
4. **Code**: driver/demo `main`, in-memory repositories, enums for states, exceptions for invalid operations.
5. **Discuss**: thread safety (which state is shared?), how to add a new feature without editing existing classes (OCP), and how you'd test it.

### Key points
- Requirements first, timeboxed
- Entities vs services vs strategies
- Interfaces only at real variation points
- Working core flow before polish
- Close with concurrency and extensibility

### Mistakes
- Starting with a pattern catalogue ("I'll use Factory, Singleton, Observer…") before understanding requirements.
- Writing getters/setters for 20 minutes instead of behaviour.

### Follow-ups
- How do you decide what's an enum vs a class hierarchy? (Enums for closed sets with little behaviour; polymorphism when behaviour varies and new types appear.)

## The four OOP pillars: encapsulation, abstraction, inheritance, polymorphism
id: oop-pillars
level: Easy
time: 8
tags: oop, encapsulation, abstraction, inheritance, polymorphism
compile: yes
related: composition-vs-inheritance, interfaces-vs-abstract-classes

### Quick
**Encapsulation**: hide state behind methods that protect invariants. **Abstraction**: expose what an object does, not how (interfaces, simple APIs). **Inheritance**: reuse and specialise a base type ("is-a"). **Polymorphism**: one interface, many implementations; the call is dispatched to the runtime type (overriding), or chosen by signature at compile time (overloading).

### Answer
```java
interface Shape { double area(); }                       // abstraction
final class Circle implements Shape {
    private final double r;                                // encapsulation: no setters, validated state
    Circle(double r) { if (r <= 0) throw new IllegalArgumentException("radius"); this.r = r; }
    public double area() { return Math.PI * r * r; }
}
final class Rect implements Shape {
    private final double w, h;
    Rect(double w, double h) { this.w = w; this.h = h; }
    public double area() { return w * h; }
}
class Geometry {
    static double total(List<Shape> shapes) {              // polymorphism: dynamic dispatch
        return shapes.stream().mapToDouble(Shape::area).sum();
    }
}
```
- Encapsulation is about invariants, not just `private` + getters/setters ("anemic" objects with public setters break it).
- Overloading is resolved at compile time on static types; overriding at runtime on the actual object.

### Key points
- One-line definition and example of each pillar
- Encapsulation protects invariants
- Static vs dynamic polymorphism

### Mistakes
- Equating abstraction with abstract classes only.

### Follow-ups
- Can you override a static method? (No: it's hidden, resolved by the reference type.)

## SOLID principles with examples
id: solid-principles
level: Medium
time: 12
tags: solid, srp, ocp, lsp, isp, dip
compile: yes
related: lld-framework, strategy-pattern, dependency-injection-coupling

### Quick
**S**ingle Responsibility: one reason to change. **O**pen/Closed: add behaviour by adding code, not editing stable code. **L**iskov Substitution: subtypes must honour the base type's contract. **I**nterface Segregation: small, client-specific interfaces. **D**ependency Inversion: high-level policy depends on abstractions; details implement them.

### Answer
```java
// OCP + DIP: checkout depends on an abstraction; new discount types are new classes.
interface DiscountPolicy { long apply(long amountMinor); }
final class NoDiscount implements DiscountPolicy { public long apply(long a) { return a; } }
final class PercentOff implements DiscountPolicy {
    private final int pct;
    PercentOff(int pct) { this.pct = pct; }
    public long apply(long a) { return a - a * pct / 100; }
}
final class Checkout {
    private final DiscountPolicy discount;                // injected, not new'd inside
    Checkout(DiscountPolicy discount) { this.discount = discount; }
    long total(long subtotalMinor) { return discount.apply(subtotalMinor); }
}
```
- **SRP** example: split `ReportService` that queries, formats PDF and emails into three collaborators.
- **LSP** violation: `Square extends Rectangle` where `setWidth` also changes height breaks callers that set width and height independently; or a `ReadOnlyList` subclass throwing on `add`.
- **ISP**: `Printer`, `Scanner`, `Fax` interfaces instead of one `Machine` forcing empty methods.
- **DIP** is what Spring's DI makes easy, but DI ≠ DIP: the abstraction should be owned by the high-level module.

### Key points
- Definition + concrete example per principle
- LSP as behavioural contract (preconditions/postconditions)
- DIP vs DI

### Mistakes
- Applying OCP everywhere up front (speculative interfaces); apply it at observed change points.

### Follow-ups
- Which principle does a `switch` on payment type that grows every sprint violate? (OCP; replace with polymorphism/strategy.)

## Composition vs inheritance
id: composition-vs-inheritance
level: Medium
time: 7
tags: composition, inheritance, favor composition, fragile base class
compile: yes
related: oop-pillars, decorator-pattern, strategy-pattern

### Quick
Inheritance ("is-a") couples the subclass to the parent's implementation (fragile base class problem) and is fixed at compile time. Composition ("has-a") assembles behaviour from collaborators behind interfaces and can change at runtime. Prefer composition; use inheritance for true subtype relationships with stable base classes (or abstract templates designed for extension).

### Answer
```java
// Inheritance trap: InstrumentedSet extends HashSet double-counts because addAll() calls add().
// Composition (forwarding) fixes it and works with any Set implementation:
final class CountingSet<E> {
    private final Set<E> inner;
    private int added;
    CountingSet(Set<E> inner) { this.inner = inner; }
    boolean add(E e) { added++; return inner.add(e); }
    boolean addAll(Collection<? extends E> c) { added += c.size(); return inner.addAll(c); }
    int added() { return added; }
}
```
- Design for inheritance explicitly (document self-use, make other classes `final`) or prohibit it.
- Sealed classes let you use inheritance for closed hierarchies safely.

### Key points
- Fragile base class problem
- Runtime flexibility of composition
- When inheritance is right

### Mistakes
- Deep hierarchies (`Animal → Mammal → Dog → ServiceDog → …`) to share code.

### Follow-ups
- Effective Java's `InstrumentedHashSet` example: explain why `addAll` double-counts.

## Association, aggregation and composition
id: association-aggregation-composition
level: Easy
time: 5
tags: association, aggregation, composition, uml relationships
related: uml-diagrams, composition-vs-inheritance

### Quick
**Association**: objects know about each other (Driver — Car). **Aggregation**: whole-part where parts can exist independently (Team ◇— Player). **Composition**: whole-part with owned lifecycle; parts die with the whole (Order ◆— OrderLine). Dependency (dashed arrow) is a weaker, temporary use (a method parameter).

### Answer
| Relationship | UML | Lifetime | Example |
|---|---|---|---|
| Dependency | `..>` | method scope | `OrderService` uses `Clock` |
| Association | `—` | independent | `Customer` — `Address` reference |
| Aggregation | `o—` | independent parts | `Library` o— `Book` |
| Composition | `*—` | parts owned | `ParkingLot` *— `ParkingFloor` |
| Inheritance | `<|—` | is-a | `Car` <|— `ElectricCar` |
| Realisation | `<|..` | implements | `Payment` <|.. `UpiPayment` |

In JPA terms, composition maps to cascade + orphanRemoval within an aggregate.

### Key points
- Ownership and lifecycle distinguish them
- UML notation
- Mapping to aggregates

### Mistakes
- Drawing composition for shared objects.

### Follow-ups
- Is the relationship between Order and Customer aggregation or association? (Association: neither owns the other's lifecycle.)

## Interfaces vs abstract classes
id: interfaces-vs-abstract-classes
level: Easy
time: 6
tags: interface, abstract class, default methods, template method
related: oop-pillars, template-method-pattern

### Quick
Use an **interface** to define a capability/contract that unrelated classes can implement (multiple inheritance of type, default methods since Java 8, no instance state). Use an **abstract class** to share state and partially implemented behaviour among closely related classes (constructors, protected fields, template methods). A common combination: interface for the contract + abstract base class for convenience.

### Answer
| | Interface | Abstract class |
|---|---|---|
| State | constants only | instance fields |
| Constructors | no | yes |
| Multiple | a class can implement many | extend only one |
| Methods | abstract, default, static, private | any |
| Evolution | add default methods | add concrete methods |

### Key points
- Capability vs shared implementation
- State and constructors
- Combine both

### Mistakes
- Using abstract classes just to share utility methods (use composition or static helpers).

### Follow-ups
- Why did Java add default methods? (Evolve interfaces like `Collection.stream()` without breaking implementers.)

## Dependency injection, loose coupling and high cohesion
id: dependency-injection-coupling
level: Medium
time: 7
tags: dependency injection, coupling, cohesion, testability
related: solid-principles, spring-ioc-di

### Quick
**Coupling** is how much a class depends on others' details; **cohesion** is how focused a class's responsibilities are. Aim for **low coupling, high cohesion**. Dependency injection supports this: a class receives its collaborators (as interfaces) instead of constructing them, so implementations can change and tests can substitute fakes.

### Answer
- Coupling smells: `new ConcreteThing()` deep inside logic, static calls to globals, reaching through objects (`a.getB().getC().doX()`, Law of Demeter).
- Cohesion smells: "Manager"/"Util" classes with unrelated methods, classes whose fields are used by disjoint method groups.
- Constructor injection makes dependencies visible; too many parameters signals low cohesion.
- In LLD rounds, inject strategies and repositories into services and wire them in `main`.

### Key points
- Definitions of coupling and cohesion
- DI as an enabler
- Smells and fixes

### Mistakes
- Service locators (`Registry.get(X.class)`) hiding dependencies.

### Follow-ups
- How does DI make a parking-lot fee calculator testable?

## UML class, sequence and state diagrams
id: uml-diagrams
level: Easy
time: 8
tags: uml, class diagram, sequence diagram, state diagram
related: association-aggregation-composition, lld-framework

### Quick
**Class diagrams** show types, key fields/methods and relationships. **Sequence diagrams** show how objects collaborate over time for one use case. **State diagrams** show an entity's states and allowed transitions (orders, elevators, vending machines). In interviews, keep them small and focused on what explains the design.

### Answer
```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Paid: payment succeeded
    Pending --> Cancelled: timeout / user cancels
    Paid --> Shipped: dispatched
    Paid --> Refunded: refund
    Shipped --> Delivered
    Delivered --> [*]
```

```mermaid
sequenceDiagram
    participant C as Client
    participant S as OrderService
    participant P as PaymentGateway
    participant R as OrderRepository
    C->>S: placeOrder(cart)
    S->>R: save(order PENDING)
    S->>P: charge(amount, idempotencyKey)
    P-->>S: approved
    S->>R: update(order PAID)
    S-->>C: orderId
```
- State machines map naturally to the State pattern or an enum with a transition table.

### Key points
- Purpose of each diagram type
- Keep diagrams minimal
- State diagrams drive state-pattern code

### Mistakes
- Drawing every getter in a class diagram.

### Follow-ups
- Draw the state diagram for an elevator.

## Extensibility and maintainability in LLD answers
id: lld-extensibility
level: Medium
time: 6
tags: extensibility, maintainability, testability, open closed
related: solid-principles, lld-framework

### Quick
Show the interviewer **where** change will happen and that your design absorbs it with new classes rather than edits: strategies for policies, factories/registries for new types, events for new side effects, configuration for limits. Keep classes small, names precise, state immutable where possible, and the code testable with injected dependencies.

### Answer
- Typical extension questions: "add a new vehicle type", "add surge pricing", "notify via WhatsApp", "support multiple currencies": each should map to one new class plus registration.
- Avoid premature generalisation: one implementation behind an interface is fine when a second is clearly coming; otherwise keep it simple and say how you'd extract it later.
- Maintainability signals: clear package/module boundaries, no god classes, domain exceptions, unit tests for the core rules.

### Key points
- Identify change axes explicitly
- Extension by addition
- Avoid speculative abstraction

### Mistakes
- Adding interfaces for every class "for flexibility".

### Follow-ups
- How would you add plugin-style extensions loaded at runtime? (`ServiceLoader`, Spring auto-detection of beans implementing an interface.)
