title: LLD Framework and Core Concepts
blurb: The step-by-step framework for any LLD round, then OOP, SOLID, relationships, coupling, UML and extensibility explained from scratch.
group: Foundations

<!-- roadmap:start -->
### LLD roadmap
Work down the core path in order. Finish the **must know** topics on the left of each step before moving on; the **go deeper** topics on the right are what separates a good answer from a senior one. Tap the roadmap to enlarge it.

![LLD roadmap: core path down the middle, must-know topics on the left, go-deeper topics on the right](illus:roadmap-lld)

1. **The LLD framework** · [[lld-concepts|LLD Framework and Core Concepts]]: Clarify requirements, Find entities, Relationships, Code the core flow. *Go deeper:* Extensibility talk.
2. **OOP & SOLID** · [[lld-concepts|LLD Framework and Core Concepts]]: Encapsulation, Polymorphism, SOLID principles, Composition first. *Go deeper:* Coupling & cohesion, UML class diagrams.
3. **Creational patterns** · [[creational-patterns|Creational Patterns]]: Singleton, Factory, Builder. *Go deeper:* Abstract factory, Prototype.
4. **Structural patterns** · [[structural-patterns|Structural Patterns]]: Adapter, Decorator, Facade, Proxy. *Go deeper:* Composite, Flyweight.
5. **Behavioral patterns** · [[behavioral-patterns|Behavioral Patterns]]: Strategy, Observer, State, Command. *Go deeper:* Chain of responsibility, Template method.
6. **Booking & mobility** · [[lld-problems-booking-and-mobility|LLD Problems: Booking, Commerce and Mobility]]: Parking lot, Elevator, BookMyShow, Splitwise. *Go deeper:* Cab booking, Payment gateway.
7. **Platforms & games** · [[lld-problems-platform|LLD Problems: Platforms, Games and Infrastructure]]: Vending machine, Rate limiter, Logging framework, Chess. *Go deeper:* Task scheduler, In-memory pub/sub.
<!-- roadmap:end -->

Low-level design (LLD) rounds test whether you can turn a vague problem ("design a parking lot") into **classes with clear responsibilities, correct relationships and working code** in about 45–60 minutes. Read the framework first: every LLD problem in this app is answered in exactly that order, so the structure becomes automatic.

## The LLD interview framework: how to answer any low-level design question
id: lld-framework
level: Medium
time: 15
type: concept
tags: lld framework, machine coding, interview approach, class diagram, design patterns
related: solid-principles, uml-diagrams, lld-parking-lot, lld-extensibility

### Quick
Use the same nine steps every time: **(1) clarify requirements, (2) list use cases, (3) find entities, (4) define relationships, (5) draw the class diagram, (6) choose design patterns where something varies, (7) walk the main flow as a sequence, (8) write the core code, (9) discuss concurrency, edge cases and extensibility.** Spend roughly 5 minutes on 1–2, 10 on 3–6, 25 on code and 5–10 on 9. Requirements come before patterns, and working code comes before polish.

### Explanation
An LLD interviewer is not checking whether you memorised a "correct" parking lot. They watch **how you think**: do you ask before assuming, can you split responsibilities so each class has one job, do you use inheritance and interfaces for the right reasons, and can you write code that a teammate could extend next month without rewriting it.

The framework below gives you a script so you never freeze. Each step produces something visible on the whiteboard or in the editor, so the interviewer can follow and steer you.

**Step 1: Clarify requirements (3–5 min).** Ask what the system must do and what it doesn't need to do. Write two short lists:
- *Functional*: the actions users perform ("park a car", "pay at exit").
- *Non-functional*: concurrency (many gates at once?), extensibility (new vehicle types later?), persistence (in-memory is usually fine), scale (one building or many?).
Also write **non-goals** ("no payment gateway integration, just compute the fee"). This protects you from scope creep.

**Step 2: Use cases and actors (2 min).** Who uses the system and what do they do? *Driver parks, driver exits and pays, admin adds a floor.* Use cases become the public methods of your service classes.

**Step 3: Entities (5 min).** Underline the nouns in the requirements: these are candidate classes. Then sort them:
- **Entities / value objects** hold data and protect rules (a `Spot` cannot hold two vehicles; a `Money` amount cannot be negative).
- **Services / managers** run workflows that touch several entities (`ParkingService.park()`).
- **Strategies / policies** are the parts that vary (pricing, spot allocation).
- **Enums** for closed sets with little behaviour (`VehicleType`, `BookingStatus`).
Verbs in the requirements become methods. Put each method on the class that owns the data it needs.

**Step 4: Relationships (2–3 min).** For each pair of classes decide: is-a (inheritance or interface), has-a and owns its lifetime (composition), has-a but shared (aggregation), or just uses (association/dependency). Say *why* out loud: "A floor is composed of spots: spots don't exist without the floor."

**Step 5: Class diagram (5 min).** Draw boxes with the key fields and methods only (not every getter), the relationships with multiplicities (`1` to `*`), and the interfaces at the variation points.

**Step 6: Design patterns (2–3 min).** Only now pick patterns, and only where the requirements show a **change axis**: "pricing differs by vehicle type and may change" → Strategy. "Many listeners need to know when a spot frees up" → Observer. "Object moves through states with different allowed actions" → State. For each pattern say *where* and *why*, and what would go wrong without it (usually: a growing `if/else` that must be edited for every new case, which breaks the Open/Closed Principle).

**Step 7: Main flow as a sequence (2 min).** Walk one use case through the objects: `Gate → ParkingService → AllocationStrategy → Spot → Ticket`. This catches missing methods before you code.

**Step 8: Code (20–25 min).** Write in this order: enums and value objects → entities with their invariants → interfaces → one or two implementations → the service orchestrating the main flow → a tiny `main` or test showing it works. Use in-memory maps as repositories. Throw meaningful exceptions for invalid operations. Prefer a working happy path first, then add validation.

**Step 9: Concurrency, edge cases, extensibility (5–10 min).** Point to the shared mutable state (two gates claiming the same spot, two users booking the same seat) and how you protect it: `synchronized`, a lock per resource, an atomic compare-and-set, or optimistic versioning in a database. List edge cases (lot full, lost ticket, payment fails). Finally show how a new requirement (EV charging spots) fits with **new classes rather than edits** to existing ones.

### Framework checklist
| Step | Output on the board | Time |
|---|---|---|
| 1. Requirements | Functional, non-functional, non-goals | 3–5 min |
| 2. Use cases | Actor → action list | 2 min |
| 3. Entities | Table of class → responsibility | 5 min |
| 4. Relationships | is-a / composition / aggregation / association with reasons | 2–3 min |
| 5. Class diagram | Boxes, key methods, multiplicities, interfaces | 5 min |
| 6. Patterns | Pattern → where → why | 2–3 min |
| 7. Sequence | Main use case through the objects | 2 min |
| 8. Code | Enums, entities, interfaces, service, demo | 20–25 min |
| 9. Wrap-up | Concurrency, edge cases, extensions, tests | 5–10 min |

### Example
For "Design a parking lot" the first five minutes sound like this:

> "Before I design, a few questions. Is it one building with several floors? Which vehicle types: bike, car, truck? Do we need payment integration or just fee calculation? Can several entry gates work at the same time? Okay, so functional requirements: park a vehicle and get a ticket, exit and pay a fee based on duration and type, see free spots per floor. Non-functional: concurrent gates must never assign the same spot twice, and new vehicle types or pricing rules should be easy to add. Out of scope: real payment processing and reservations."

Then: entities (`ParkingLot`, `Floor`, `Spot`, `Vehicle`, `Ticket`), relationships (lot *composed of* floors, floors *composed of* spots, ticket *associated with* one spot), patterns (Strategy for pricing and allocation), sequence, code.

### How to say it in the interview
"I'll start by pinning down requirements and what's out of scope, then identify the main entities and how they relate, sketch a class diagram, and only introduce patterns where something genuinely varies. I'll write the core flow first so we have working code, and then talk about thread safety, edge cases and how this extends."

### Key points
- Requirements and non-goals before any class
- Entities hold rules, services run workflows, strategies hold what varies
- Every relationship has a reason (is-a, owns, shares, uses)
- Patterns are justified by a change axis, never listed up front
- Working core flow first, then validation, then polish
- Finish with concurrency, edge cases and extensibility

### Mistakes
- Opening with "I'll use Singleton, Factory and Observer" before understanding the problem.
- Spending 20 minutes on getters, setters and constructors instead of behaviour.
- A single `Manager` class that does everything (a "god class").
- Using inheritance for code reuse where there is no real is-a relationship.
- Ignoring concurrency when the problem obviously has shared resources (seats, spots, money).

### Follow-ups
- How do you decide between an enum and a class hierarchy? Use an enum for a closed set with little behaviour; use polymorphism when behaviour differs per type and new types will appear.
- What if the interviewer wants persistence? Introduce repository interfaces (`TicketRepository`) with an in-memory implementation now; a JPA implementation can be added later without touching the service.
- How would you test this? Unit-test each strategy in isolation, then the service with in-memory repositories and a fixed `Clock` for time-based logic.

## The four OOP pillars: encapsulation, abstraction, inheritance, polymorphism
id: oop-pillars
level: Easy
time: 10
tags: oop, encapsulation, abstraction, inheritance, polymorphism
compile: yes
related: composition-vs-inheritance, interfaces-vs-abstract-classes

### Quick
**Encapsulation** hides an object's data behind methods that keep it valid. **Abstraction** exposes *what* an object does and hides *how*. **Inheritance** lets a class reuse and specialise another ("a `SavingsAccount` is an `Account`"). **Polymorphism** lets one call behave differently depending on the actual object: overriding is decided at runtime, overloading at compile time.

### Explanation
Object-oriented programming groups **data and the behaviour that works on it** into objects. The four pillars are the tools that make such code safe to change.

**Encapsulation** means the object is the only one allowed to change its own state. Fields are `private`; the outside world calls methods like `withdraw(amount)` that check the rules first ("balance can't go negative"). Without encapsulation, any code anywhere could set `balance = -500`, and the bug would be impossible to trace.

**Abstraction** means callers depend on a simple contract instead of the details. A `PaymentProcessor` interface with `pay(amount)` hides whether the money moves through a card network, UPI or a wallet. You can change the details without touching the callers.

**Inheritance** creates an is-a relationship: a subclass gets the parent's fields and methods and can add or override behaviour. It is powerful but couples the child tightly to the parent, so prefer it only for true is-a relationships (and prefer interfaces plus composition otherwise).

**Polymorphism** ("many forms") means code written against a parent type works with any subtype. `List<Shape>` can hold circles and rectangles, and `shape.area()` calls the right version for each object. Java chooses the overridden method **at runtime** based on the actual object (dynamic dispatch). Overloading (same method name, different parameters) is chosen **at compile time** from the declared argument types.

### Code
```java
interface Shape { double area(); }                       // abstraction: callers only know "area()"
final class Circle implements Shape {
    private final double r;                                // encapsulation: private, validated, immutable
    Circle(double r) { if (r <= 0) throw new IllegalArgumentException("radius must be positive"); this.r = r; }
    public double area() { return Math.PI * r * r; }
}
final class Rect implements Shape {
    private final double w, h;
    Rect(double w, double h) { this.w = w; this.h = h; }
    public double area() { return w * h; }
}
abstract class Account {                                 // inheritance: common state and rules
    private long balance;
    void deposit(long amt) { if (amt <= 0) throw new IllegalArgumentException("amount"); balance += amt; }
    void withdraw(long amt) { if (amt > balance + overdraftLimit()) throw new IllegalStateException("insufficient funds"); balance -= amt; }
    long balance() { return balance; }
    abstract long overdraftLimit();                       // subclasses specialise one rule
}
final class SavingsAccount extends Account { long overdraftLimit() { return 0; } }
final class CurrentAccount extends Account { long overdraftLimit() { return 10_000; } }
class Geometry {
    static double total(List<Shape> shapes) {            // polymorphism: one loop, many shapes
        double sum = 0;
        for (Shape s : shapes) sum += s.area();          // runtime dispatch picks Circle.area or Rect.area
        return sum;
    }
    static String describe(Object o) { return "object"; } // overloading: chosen at compile time
    static String describe(Shape s) { return "shape"; }
}
```

### Real-world example
Spring is built on these ideas: your service depends on the `JpaRepository` abstraction, Spring injects a generated implementation (polymorphism), and your entity classes keep their invariants inside methods instead of exposing setters for every field (encapsulation).

### How to say it in the interview
"Encapsulation protects invariants by keeping state private and changing it only through methods. Abstraction lets callers depend on a contract, not an implementation. Inheritance models is-a relationships and lets subclasses specialise behaviour, though I prefer composition when there's no true is-a. Polymorphism means code written against an interface works with any implementation: overriding is resolved at runtime, overloading at compile time."

### Key points
- Encapsulation = private state + methods that enforce rules
- Abstraction = depend on what, not how (interfaces)
- Inheritance = is-a, strong coupling, use sparingly
- Polymorphism = runtime dispatch for overriding, compile-time for overloading

### Mistakes
- Calling getters and setters for every field "encapsulation": if any caller can set any value, nothing is protected.
- Using inheritance only to reuse a few methods (`Stack extends Vector` is the classic JDK mistake).
- Confusing overloading with overriding.

### Follow-ups
- Can you override a static method? No; a static method with the same signature in a subclass *hides* the parent's, and the call is resolved by the declared type.
- What is covariant return type? An override may return a subtype of the parent method's return type.

## SOLID principles with examples
id: solid-principles
level: Medium
time: 14
tags: solid, srp, ocp, lsp, isp, dip, clean code
compile: yes
related: oop-pillars, dependency-injection-coupling, strategy-pattern

### Quick
**S**ingle Responsibility: a class has one reason to change. **O**pen/Closed: add behaviour by adding code, not editing working code. **L**iskov Substitution: a subclass must work anywhere its parent is expected. **I**nterface Segregation: many small, focused interfaces beat one fat one. **D**ependency Inversion: depend on abstractions; let the caller inject the concrete implementation.

### Explanation
SOLID is five guidelines that keep object-oriented code easy to change. Interviewers rarely want definitions alone: they want a bad example, why it hurts, and the fix.

**S: Single Responsibility Principle.** "One reason to change" means one *actor* or concern drives changes to the class. An `InvoiceService` that calculates totals, renders PDFs and sends emails changes whenever finance, design or the email provider changes. Split it into `InvoiceCalculator`, `InvoicePdfRenderer` and `InvoiceMailer`; each is smaller, testable and changes for one reason.

**O: Open/Closed Principle.** Code should be open for extension and closed for modification. A `switch (paymentType)` that you edit for every new payment method violates it: every edit risks breaking existing cases. Instead define `PaymentMethod` with `pay()` and add `UpiPayment` as a new class. Existing, tested code stays untouched.

**L: Liskov Substitution Principle.** If `B extends A`, every place that works with `A` must still work with `B`, without surprises. The textbook violation: `Square extends Rectangle`. Code that calls `setWidth(5); setHeight(4)` expects area 20, but a square forces both sides equal and returns 16. A subclass that throws `UnsupportedOperationException` for an inherited method is another warning sign. Fix it by modelling with separate types or a common interface.

**I: Interface Segregation Principle.** Clients shouldn't depend on methods they don't use. A `Machine` interface with `print()`, `scan()` and `fax()` forces a simple printer to implement fax with an exception. Split it into `Printer`, `Scanner`, `Fax`; a multifunction device implements all three.

**D: Dependency Inversion Principle.** High-level policy (`OrderService`) should depend on an abstraction (`PaymentGateway` interface), not on a low-level detail (`RazorpayClient`). The concrete class is passed in (dependency injection). Now you can swap providers or use a fake in tests without editing `OrderService`. Spring's constructor injection is DIP in daily practice.

### Code
```java
// OCP + DIP: OrderService depends on an abstraction; new gateways are new classes.
interface PaymentGateway { String charge(String orderId, long paise); }
final class RazorpayGateway implements PaymentGateway { public String charge(String id, long p) { return "rzp_" + id; } }
final class FakeGateway implements PaymentGateway { public String charge(String id, long p) { return "fake_" + id; } }
final class OrderService {
    private final PaymentGateway gateway;                  // injected, not created with "new"
    OrderService(PaymentGateway gateway) { this.gateway = gateway; }
    String checkout(String orderId, long paise) { return gateway.charge(orderId, paise); }
}
// ISP: small interfaces, a device implements only what it supports.
interface Printer { void print(String doc); }
interface Scanner2 { String scan(); }
final class SimplePrinter implements Printer { public void print(String d) { } }
final class OfficeMachine implements Printer, Scanner2 { public void print(String d) { } public String scan() { return "scan"; } }
// LSP: model shapes as siblings instead of Square extends Rectangle.
interface Shape2 { int area(); }
record Rectangle2(int w, int h) implements Shape2 { public int area() { return w * h; } }
record Square2(int side) implements Shape2 { public int area() { return side * side; } }
```

### Real-world example
In a Spring Boot microservice, `NotificationService` depends on a `NotificationChannel` interface; `EmailChannel`, `SmsChannel` and `PushChannel` are separate beans. Adding WhatsApp means adding one class (OCP), the service never imports a vendor SDK (DIP), and each channel class has one responsibility (SRP).

### How to say it in the interview
"I use SOLID as a design check. SRP keeps each class focused on one concern. OCP means new behaviour arrives as new classes, usually behind an interface, instead of editing a switch. LSP means subclasses honour the parent's contract: Square extending Rectangle is the classic violation. ISP keeps interfaces small so implementers aren't forced into dummy methods. DIP means my services depend on interfaces and get implementations injected, which is exactly what Spring constructor injection gives us and what makes unit testing easy."

### Key points
- SRP: one reason (actor) to change
- OCP: extend with new classes, don't edit tested code
- LSP: subtypes must honour the parent's contract (Square/Rectangle)
- ISP: small role interfaces, no dummy implementations
- DIP: depend on abstractions, inject implementations

### Mistakes
- Treating SRP as "one method per class": it is about reasons to change, not size.
- Creating an interface for every class "for DIP" even when only one implementation will ever exist.
- Saying OCP means never editing code: bug fixes are edits; OCP is about adding *features*.

### Follow-ups
- Which principle does the Strategy pattern support? OCP (new strategies without editing the context) and DIP (the context depends on the strategy interface).
- How does Spring help with DIP? The container creates beans and injects them by interface type, so classes never call `new` on their dependencies.

## Composition vs inheritance
id: composition-vs-inheritance
level: Easy
time: 8
tags: composition, inheritance, has-a, is-a, decorator
compile: yes
related: oop-pillars, decorator-pattern, strategy-pattern

### Quick
**Inheritance** (is-a) reuses a parent's code by extending it, but couples the child to the parent's internals and fixes the relationship at compile time. **Composition** (has-a) builds behaviour by holding other objects and delegating to them; parts can be swapped at runtime and changes in one part don't ripple. "Favour composition over inheritance" unless there is a true, stable is-a relationship.

### Explanation
Suppose you need a `Car` that can be petrol, diesel or electric, and manual or automatic. With inheritance you'd write `PetrolManualCar`, `PetrolAutomaticCar`, `ElectricAutomaticCar`… the classes multiply (3 × 2 = 6, and every new option multiplies again). With composition the car **has** an `Engine` and **has** a `Gearbox`; you combine any engine with any gearbox, and adding hydrogen engines is one new class.

Inheritance problems:
- **Fragile base class**: a change inside the parent can silently break children that depended on its internal behaviour.
- **Fixed at compile time**: an object can't change its parent while running.
- **Leaky reuse**: `class Stack extends Vector` exposes `add(index, e)`, so callers can break stack order.

Inheritance is still right for genuine is-a hierarchies that are stable (`IOException extends Exception`) and for template-method style frameworks where the parent defines the skeleton.

### Code
```java
interface Engine { String start(); }
final class PetrolEngine implements Engine { public String start() { return "petrol vroom"; } }
final class ElectricEngine implements Engine { public String start() { return "silent hum"; } }
interface Gearbox { String shift(int gear); }
final class ManualGearbox implements Gearbox { public String shift(int g) { return "clutch + gear " + g; } }
final class AutoGearbox implements Gearbox { public String shift(int g) { return "auto gear " + g; } }
final class Car {                                         // has-a engine and gearbox: any combination works
    private Engine engine; private final Gearbox gearbox;
    Car(Engine engine, Gearbox gearbox) { this.engine = engine; this.gearbox = gearbox; }
    String drive() { return engine.start() + ", " + gearbox.shift(1); }
    void swapEngine(Engine e) { this.engine = e; }       // behaviour changes at runtime
}
```

### How to say it in the interview
"I default to composition: the class holds collaborators behind interfaces and delegates to them, so I can combine and swap behaviours without a class explosion, and changes stay local. I use inheritance only for stable is-a relationships or when a framework expects a base class. Strategy and Decorator are both composition-based patterns."

### Key points
- Inheritance = is-a, compile-time, tight coupling
- Composition = has-a, runtime flexibility, loose coupling
- Class explosion is the classic symptom of inheritance misuse
- Strategy and Decorator are composition in action

### Mistakes
- Extending a class just to reuse two methods.
- Deep hierarchies (four or five levels) that nobody can reason about.

### Follow-ups
- Give a JDK example of bad inheritance: `Stack extends Vector`, `Properties extends Hashtable`.
- How does Decorator use composition? A decorator implements the same interface and wraps another instance, adding behaviour before or after delegating.

## Association, aggregation and composition
id: association-aggregation-composition
level: Easy
time: 8
tags: association, aggregation, composition, uml, relationships, multiplicity
related: uml-diagrams, composition-vs-inheritance

### Quick
All three are "has a relationship with". **Association**: two objects know each other, with independent lifetimes (a `Doctor` treats a `Patient`). **Aggregation**: a whole holds parts that can exist without it (a `Team` has `Player`s; delete the team, players remain). **Composition**: a whole owns its parts' lifetime (a `House` has `Room`s; delete the house, rooms are gone). In UML: plain line, hollow diamond, filled diamond.

### Explanation
These relationships matter in LLD because they decide **who creates, owns and deletes objects**, and therefore which class is responsible for what.

- **Association** is the general "uses or knows". A `Driver` is associated with a `Ride`. Neither creates nor destroys the other. Usually you store a reference or an id.
- **Aggregation** is a whole–part relationship where parts are shared or independent. A `Playlist` aggregates `Song`s: the same song sits in many playlists and survives when a playlist is deleted.
- **Composition** is a strong whole–part relationship. An `Order` is composed of `OrderLine`s: lines are created by the order, belong to exactly one order and have no meaning without it. In code, the whole creates the parts and never hands out the only reference for others to keep.
- **Dependency** (dashed arrow) is the weakest: a class uses another temporarily, for example as a method parameter.
- **Inheritance / realisation**: a hollow triangle arrow for extends (solid line) and implements (dashed line).

**Multiplicity** goes on the ends of the line: `1`, `0..1`, `*` (many), `1..*`.

| Relationship | Lifetime | UML | Example |
|---|---|---|---|
| Dependency | Temporary use | Dashed arrow | `ReportService` uses a `Formatter` parameter |
| Association | Independent | Solid line/arrow | `Doctor` – `Patient` |
| Aggregation | Part can outlive whole | Hollow diamond at whole | `Team` ◇– `Player` |
| Composition | Part dies with whole | Filled diamond at whole | `House` ◆– `Room` |
| Inheritance | is-a | Hollow triangle | `Car` ▷ `Vehicle` |

```mermaid
classDiagram
    House "1" *-- "1..*" Room : composition
    Team "1" o-- "*" Player : aggregation
    Doctor "*" -- "*" Patient : association
    ReportService ..> Formatter : dependency
    Vehicle <|-- Car : inheritance
```

### How to say it in the interview
"Association means two objects are related but have independent lifetimes. Aggregation is a whole–part relationship where parts can exist on their own, like players in a team. Composition is ownership: the parts are created and destroyed with the whole, like order lines in an order. I mark which one applies because it tells us who's responsible for creating and deleting objects."

### Key points
- Association: knows / uses, independent lifetimes
- Aggregation: whole–part, parts shared or independent (hollow diamond)
- Composition: whole owns part lifetime (filled diamond)
- Multiplicity on both ends

### Mistakes
- Putting the diamond at the part's end; it always sits at the whole.
- Treating every has-a as composition.

### Follow-ups
- How does composition show up in JPA? `@OneToMany(cascade = ALL, orphanRemoval = true)` on the parent: removing a line from the order deletes it.

## Interfaces vs abstract classes
id: interfaces-vs-abstract-classes
level: Easy
time: 8
tags: interface, abstract class, default methods, multiple inheritance
compile: yes
related: oop-pillars, template-method-pattern

### Quick
An **interface** is a contract of capabilities: a class can implement many, it holds no instance state, and since Java 8 it can have `default` and `static` methods (Java 9: `private` methods). An **abstract class** is a partial implementation: it can hold state and constructors, enforce a skeleton, but a class can extend only one. Use interfaces for roles ("can be compared", "can pay"); use an abstract class to share state and code among closely related classes.

### Explanation
Think of an interface as **"what it can do"** and an abstract class as **"what it is, partly built"**.

| | Interface | Abstract class |
|---|---|---|
| Multiple inheritance | A class implements many | A class extends one |
| State | Only `static final` constants | Instance fields allowed |
| Constructors | No | Yes |
| Methods | abstract, `default`, `static`, `private` | Any, with any access modifier |
| Typical use | Capability / role / API contract | Shared base with common state and a fixed skeleton |

`default` methods were added so library authors could add methods to interfaces (like `Collection.stream()`) without breaking every implementer. If a class inherits the same default method from two interfaces, it must override it and choose (`A.super.method()`).

Choose an abstract class when subclasses share **fields and lifecycle logic**, for example a `BaseNotifier` that holds a retry policy and implements `send()` as a template that calls an abstract `doSend()`. Choose an interface for everything that callers depend on, so implementations stay swappable.

### Code
```java
interface Payable { long amountDue(); default boolean isZero() { return amountDue() == 0; } }
interface Trackable { String trackingId(); }
abstract class BaseNotifier {                               // shared state + fixed skeleton
    private final int maxRetries;
    protected BaseNotifier(int maxRetries) { this.maxRetries = maxRetries; }
    final boolean send(String msg) {                        // template method: subclasses can't change the flow
        for (int i = 0; i <= maxRetries; i++) if (doSend(msg)) return true;
        return false;
    }
    protected abstract boolean doSend(String msg);
}
final class EmailNotifier extends BaseNotifier {
    EmailNotifier() { super(2); }
    protected boolean doSend(String msg) { return true; }
}
final class Invoice implements Payable, Trackable {        // many roles at once
    public long amountDue() { return 500; }
    public String trackingId() { return "INV-1"; }
}
```

### How to say it in the interview
"An interface defines a capability that many unrelated classes can implement, and callers should depend on interfaces. An abstract class is a partial implementation for closely related classes that share state or a fixed algorithm skeleton. Since Java 8 interfaces can have default methods, but they still can't hold instance state, so when I need shared fields or constructors I use an abstract class, often implementing an interface."

### Key points
- Interface: role, many per class, no instance state
- Abstract class: shared state + skeleton, single inheritance
- Default methods enabled API evolution
- Diamond conflict between defaults must be resolved explicitly

### Mistakes
- Saying interfaces can't have method bodies (outdated since Java 8).
- Using an abstract class where an interface would keep implementations swappable.

### Follow-ups
- What is a functional interface? An interface with exactly one abstract method, usable as a lambda target (`@FunctionalInterface` makes the compiler check it).

## Dependency injection, loose coupling and high cohesion
id: dependency-injection-coupling
level: Medium
time: 9
tags: dependency injection, coupling, cohesion, testability, ioc
compile: yes
related: solid-principles, spring-ioc-di

### Quick
**Coupling** is how much one class depends on another's details; aim low. **Cohesion** is how closely related the things inside one class are; aim high. **Dependency injection** lowers coupling: a class receives its collaborators (usually interfaces) through its constructor instead of creating them, so they can be swapped in production and faked in tests.

### Explanation
A class that writes `new SmtpEmailSender("smtp.gmail.com")` inside its method is **tightly coupled**: it knows the concrete class, its configuration and how to build it. To test the class you'd send real emails; to switch providers you'd edit it.

With **dependency injection** the class declares what it needs, `EmailSender sender`, and someone else (your `main`, a factory or the Spring container) supplies it. This is also called **Inversion of Control**: the class no longer controls how its dependencies are created.

**High cohesion** means a class's fields and methods all serve one purpose. A `UserService` that also formats dates and parses CSV files has low cohesion; move those utilities out. High cohesion and low coupling go together: focused classes with narrow interfaces between them.

Types of injection:
- **Constructor injection** (preferred): dependencies are required, can be `final`, the object is never half-built, and tests just call the constructor.
- **Setter injection**: for genuinely optional dependencies.
- **Field injection** (`@Autowired` on a field): hides dependencies and needs reflection to test; avoid it.

### Code
```java
interface EmailSender { void send(String to, String body); }
interface UserRepo { Optional<String> emailOf(long userId); }
final class WelcomeService {
    private final EmailSender sender; private final UserRepo users;   // depends on abstractions
    WelcomeService(EmailSender sender, UserRepo users) { this.sender = sender; this.users = users; }
    void welcome(long userId) {
        String email = users.emailOf(userId).orElseThrow(() -> new NoSuchElementException("user " + userId));
        sender.send(email, "Welcome aboard!");
    }
}
final class RecordingSender implements EmailSender {              // test double, no real email sent
    final List<String> sent = new ArrayList<>();
    public void send(String to, String body) { sent.add(to + ":" + body); }
}
```

### How to say it in the interview
"I keep coupling low by having classes depend on interfaces and receive implementations through the constructor. That's dependency injection, and in Spring the container does the wiring. It makes classes easy to test with fakes and lets me switch implementations without editing callers. Alongside that I keep cohesion high: each class does one focused job."

### Key points
- Low coupling, high cohesion
- DI = receive dependencies, don't construct them
- Constructor injection: required, immutable, testable
- Avoid field injection

### Mistakes
- Creating collaborators with `new` inside business methods.
- A "utils" class that everything depends on, which gives low cohesion and high coupling at once.

### Follow-ups
- Service locator vs DI? A service locator makes the class *ask* a registry for dependencies, which hides them; DI makes dependencies explicit in the constructor.

## UML class, sequence and state diagrams
id: uml-diagrams
level: Easy
time: 9
tags: uml, class diagram, sequence diagram, state diagram, notation
related: association-aggregation-composition, lld-framework

### Quick
In LLD rounds you need three diagrams. **Class diagram**: classes with key fields and methods, plus relationships (inheritance, composition, aggregation, association) and multiplicities. **Sequence diagram**: how objects call each other over time for one use case. **State diagram**: the states an object moves through and the events that move it (order: CREATED → PAID → SHIPPED).

### Explanation
**Class diagram.** Each box has three parts: name, fields, methods. Visibility markers: `+` public, `-` private, `#` protected. Mark interfaces with `<<interface>>` and abstract classes in italics or `<<abstract>>`. Draw only what explains the design; skip trivial getters.

```mermaid
classDiagram
    class PaymentMethod { <<interface>> +pay(amount) Receipt }
    class CardPayment { -cardToken +pay(amount) Receipt }
    class UpiPayment { -vpa +pay(amount) Receipt }
    class Order { -id -status +checkout(PaymentMethod) }
    class OrderLine { -sku -qty -price }
    PaymentMethod <|.. CardPayment
    PaymentMethod <|.. UpiPayment
    Order "1" *-- "1..*" OrderLine
    Order ..> PaymentMethod : uses
```

**Sequence diagram.** Participants across the top, time flowing down, arrows for calls and returns. Use it to walk the main use case and check that every method you need exists.

```mermaid
sequenceDiagram
    participant C as Customer
    participant O as OrderService
    participant P as PaymentMethod
    participant I as Inventory
    C->>O: checkout(cart)
    O->>I: reserve(items)
    I-->>O: reserved
    O->>P: pay(total)
    P-->>O: receipt
    O-->>C: order confirmed
```

**State diagram.** Draw it whenever an entity has a lifecycle with rules about which actions are allowed in which state. It usually becomes an enum plus transition checks, or the State pattern.

```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> PAID : payment success
    CREATED --> CANCELLED : cancel
    PAID --> SHIPPED : dispatch
    SHIPPED --> DELIVERED : deliver
    PAID --> REFUNDED : cancel
```

### How to say it in the interview
"I'll sketch a class diagram with the main classes, their relationships and multiplicities, then walk the main use case as a sequence diagram to make sure the responsibilities line up. Where an entity has a lifecycle, like an order or a booking, I'll draw its state diagram, because that tells me which transitions the code must allow or reject."

### Key points
- Class diagram: structure, relationships, multiplicity
- Sequence diagram: one use case over time
- State diagram: lifecycle and allowed transitions
- Draw only what explains the design

### Mistakes
- Drawing every getter and setter.
- Forgetting multiplicities, which are often the interesting decision.

### Follow-ups
- When would you use an activity diagram? For a workflow with branches and parallel steps (order fulfilment), though a sequence diagram usually suffices in interviews.

## Extensibility and maintainability in LLD answers
id: lld-extensibility
level: Medium
time: 9
tags: extensibility, maintainability, open closed, change axis, testability
compile: yes
related: solid-principles, lld-framework, strategy-pattern

### Quick
A design is extensible when new requirements arrive as **new classes plugged into existing interfaces**, not as edits scattered across working code. Find the **change axes** (pricing rules, payment methods, notification channels, allocation policies), put an interface at each one, inject implementations, keep entities small and focused, and make time and randomness injectable so the design is testable.

### Explanation
Interviewers almost always end an LLD round with "now add X". If X forces you to edit five classes, the design was rigid. If X is "one new class and one line of wiring", the design was extensible.

How to get there:
1. **Ask which things are likely to change.** In a parking lot: vehicle types, pricing, allocation. In a food app: payment methods, delivery partner assignment, discounts.
2. **Put an interface at each change axis**, and keep the orchestrating service ignorant of concrete classes. This is Strategy plus Dependency Inversion.
3. **Replace type switches with polymorphism.** A `switch (vehicleType)` repeated in three places becomes one method on a type-specific object or a map from type to strategy.
4. **Use composition for optional features.** "Add GST and a convenience fee" becomes decorators around a base price calculator.
5. **Keep state transitions explicit** with an enum and an allowed-transitions table, or the State pattern, so new states don't break old checks.
6. **Make dependencies injectable**, including `Clock` and ID generators, so behaviour is testable and deterministic.

Maintainability is the human side: clear names, small classes, immutable value objects (records), meaningful exceptions, and no hidden global state (avoid hand-rolled singletons; let DI manage single instances).

### Code
```java
interface PriceRule { long apply(long price); }
final class Gst implements PriceRule { public long apply(long p) { return Math.round(p * 1.18); } }
final class ConvenienceFee implements PriceRule { public long apply(long p) { return p + 30; } }
final class Pricer {
    private final List<PriceRule> rules;                     // add a rule = add a class, no edits here
    Pricer(List<PriceRule> rules) { this.rules = List.copyOf(rules); }
    long finalPrice(long base) { long p = base; for (PriceRule r : rules) p = r.apply(p); return p; }
}
final class ExpiryChecker {
    private final Clock clock;                               // injected clock: tests control "now"
    ExpiryChecker(Clock clock) { this.clock = clock; }
    boolean expired(Instant deadline) { return Instant.now(clock).isAfter(deadline); }
}
```

### How to say it in the interview
"I look for the axes most likely to change and put an interface there, so a new requirement means adding an implementation rather than editing tested code. For example, if we add EV charging, I'd add an EV spot type and a charging fee rule; the parking service doesn't change. I also inject the clock and ID generator so the logic is unit-testable."

### Key points
- Identify change axes from the requirements
- Interface + injection at each axis (Strategy + DIP)
- Polymorphism instead of repeated type switches
- Decorators for optional add-ons
- Inject `Clock` and ID generators for testability

### Mistakes
- Abstracting everything "just in case" (speculative generality makes code harder to read).
- Hard-coding `Instant.now()` and `UUID.randomUUID()` deep inside logic.

### Follow-ups
- How do you avoid over-engineering? Add an interface only where there are already two implementations or the interviewer has said the behaviour will vary.
