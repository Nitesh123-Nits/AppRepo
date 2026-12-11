---
id: solid-principles
title: SOLID Principles with Java Examples
summary: Single responsibility, open/closed, Liskov substitution, interface segregation and dependency inversion — violations and fixes.
---
SOLID is a set of five principles that keep object-oriented code **easy to change**. In interviews, use them to justify design decisions, not as a recital.

## S — Single Responsibility Principle

> A class should have one, and only one, reason to change (one actor it serves).

```java
// ✘ Three reasons to change: pricing rules, persistence, email formatting
class InvoiceService {
    BigDecimal calculateTotal(Order o) { … }
    void saveToDatabase(Invoice i) { … }
    void emailInvoice(Invoice i) { … }
}

// ✔ Each class changes for one reason
class InvoiceCalculator { Invoice calculate(Order o) { … } }
interface InvoiceRepository { void save(Invoice i); }
class InvoiceMailer { void send(Invoice i, Customer c) { … } }
class InvoiceService {              // orchestrates the use case only
    private final InvoiceCalculator calc; private final InvoiceRepository repo; private final InvoiceMailer mailer;
    InvoiceService(InvoiceCalculator c, InvoiceRepository r, InvoiceMailer m) { calc = c; repo = r; mailer = m; }
    void bill(Order o, Customer c) { Invoice i = calc.calculate(o); repo.save(i); mailer.send(i, c); }
}
```

This is exactly why Spring code splits controller / service / repository.

## O — Open/Closed Principle

> Open for extension, closed for modification: add behaviour by adding code, not by editing working code.

```java
// ✘ Every new vehicle type edits this method
double fee(Vehicle v, long hours) {
    switch (v.type()) {
        case CAR: return hours * 40;
        case BIKE: return hours * 20;
        case TRUCK: return hours * 100;
        default: throw new IllegalArgumentException();
    }
}

// ✔ New pricing = new class; ParkingService untouched
interface PricingStrategy { Money fee(Ticket t, Instant exit); }
class HourlyPricing implements PricingStrategy { … }
class WeekendPricing implements PricingStrategy { … }
class EvChargingPricing implements PricingStrategy { … }
```

> [!NOTE] A `switch` over a **closed, stable** set (sealed types with pattern matching) is fine. OCP matters where variation is expected.

## L — Liskov Substitution Principle

> Subtypes must be usable wherever the base type is expected, without breaking correctness.

Classic violation: `Square extends Rectangle`. Setting width on a square also changes height, so code that sets width=5, height=4 and expects area 20 breaks.

```java
// ✘ Bird has fly(); Penguin extends Bird and throws UnsupportedOperationException → LSP violation
// ✔ Model capabilities separately
interface Bird { void eat(); }
interface Flyer { void fly(); }
class Sparrow implements Bird, Flyer { … }
class Penguin implements Bird { … }
```

Signs of LSP violations: subclasses throwing `UnsupportedOperationException`, strengthening preconditions (accepting less), weakening postconditions (guaranteeing less), `instanceof` checks in client code.

## I — Interface Segregation Principle

> Clients shouldn't depend on methods they don't use. Prefer small, role-specific interfaces.

```java
// ✘ Fat interface: a basic printer must implement scan() and fax()
interface Machine { void print(Doc d); void scan(Doc d); void fax(Doc d); }

// ✔ Role interfaces
interface Printer { void print(Doc d); }
interface Scanner { void scan(Doc d); }
interface Fax { void fax(Doc d); }
class BasicPrinter implements Printer { … }
class OfficeMachine implements Printer, Scanner, Fax { … }
```

## D — Dependency Inversion Principle

> High-level modules shouldn't depend on low-level modules; both depend on abstractions. Abstractions shouldn't depend on details.

```java
// ✘ Business logic hard-wired to a concrete provider
class OrderService { private final RazorpayClient razorpay = new RazorpayClient(); }

// ✔ Depend on an abstraction owned by the business layer; inject the implementation
interface PaymentGateway { PaymentResult charge(Money amount, String idempotencyKey); }
class OrderService {
    private final PaymentGateway gateway;
    OrderService(PaymentGateway gateway) { this.gateway = gateway; }   // Spring injects RazorpayGateway / StripeGateway / FakeGateway in tests
}
```

DIP is what makes **unit testing** (inject fakes), **swapping vendors**, and **hexagonal/clean architecture** possible. Dependency *injection* is the technique; dependency *inversion* is the principle.

## SOLID at a glance

| Principle | Smell it fixes | Typical tool |
|---|---|---|
| SRP | God classes, unrelated changes colliding | Split by responsibility/actor |
| OCP | Growing `if/switch` on types | Strategy, polymorphism, plugins |
| LSP | Subclasses that throw or special-case | Capability interfaces, composition |
| ISP | Fat interfaces, empty implementations | Role interfaces |
| DIP | Hard-coded `new` of infrastructure in business code | Interfaces + constructor injection |

> [!INTERVIEW] Tie each principle to a decision in your design: *"PricingStrategy keeps ParkingService closed for modification (OCP); ParkingService depends on SpotRepository, an interface, so I can swap in-memory for a DB (DIP)."*
