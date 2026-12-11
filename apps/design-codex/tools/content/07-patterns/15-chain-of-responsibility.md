---
id: chain-of-responsibility
title: Chain of Responsibility
summary: Pass a request along a chain of handlers until one handles it (or all process it) — validation pipelines, approvals, ATM cash dispensing, filters.
---
**Category:** Behavioral · **Intent:** avoid coupling the sender of a request to its receiver by giving more than one object a chance to handle it; chain the handlers and pass the request along.

## Problem

An order must pass several checks before checkout: stock available, fraud score acceptable, coupon valid, address serviceable, payment method allowed. Hard-coding them in one method makes it long and rigid; different flows need different subsets and orders.

```mermaid
classDiagram
  class OrderHandler {
    <<abstract>>
    -OrderHandler next
    +linkWith(OrderHandler n) OrderHandler
    +handle(Order o)
    #check(Order o)*
  }
  OrderHandler <|-- StockCheck
  OrderHandler <|-- FraudCheck
  OrderHandler <|-- CouponCheck
  OrderHandler <|-- ServiceabilityCheck
  OrderHandler --> OrderHandler : next
```

## Code — validation chain (every handler runs, any can stop)

```java
public abstract class OrderHandler {
    private OrderHandler next;
    public OrderHandler linkWith(OrderHandler next) { this.next = next; return next; }
    public final void handle(Order order) {
        check(order);                                   // throws to stop the chain
        if (next != null) next.handle(order);
    }
    protected abstract void check(Order order);
}

public final class StockCheck extends OrderHandler {
    private final InventoryService inventory;
    public StockCheck(InventoryService i) { this.inventory = i; }
    protected void check(Order o) { if (!inventory.available(o.items())) throw new ValidationException("Out of stock"); }
}
public final class FraudCheck extends OrderHandler {
    private final FraudService fraud;
    public FraudCheck(FraudService f) { this.fraud = f; }
    protected void check(Order o) { if (fraud.score(o) > 0.8) throw new ValidationException("Flagged for review"); }
}

OrderHandler chain = new StockCheck(inventory);
chain.linkWith(new FraudCheck(fraud)).linkWith(new CouponCheck(coupons)).linkWith(new ServiceabilityCheck(geo));
chain.handle(order);
```

## Code — classic "first handler that can handle it": ATM cash dispenser

```java
public abstract class NoteDispenser {
    private final int denomination; private NoteDispenser next;
    protected NoteDispenser(int denomination) { this.denomination = denomination; }
    public NoteDispenser setNext(NoteDispenser n) { this.next = n; return n; }
    public void dispense(int amount, Map<Integer, Integer> out) {
        int notes = amount / denomination, rest = amount % denomination;
        if (notes > 0) out.merge(denomination, notes, Integer::sum);
        if (rest > 0) {
            if (next == null) throw new IllegalArgumentException("Cannot dispense remainder " + rest);
            next.dispense(rest, out);
        }
    }
}
// 2000 → 500 → 200 → 100: dispense(3800) → {2000=1, 500=3, 200=1, 100=1}
```

(A real ATM also checks how many notes of each denomination are in the cassette — see [[atm]].)

## Modern alternative: a list of handlers

In Spring, inject a `List<OrderValidator>` (ordered with `@Order`) and loop — same idea without manual linking:

```java
@Service
public class OrderValidationService {
    private final List<OrderValidator> validators;           // Spring injects in @Order order
    public OrderValidationService(List<OrderValidator> v) { this.validators = v; }
    public void validate(Order o) { validators.forEach(v -> v.validate(o)); }
}
```

## When to use

- Multiple handlers may process a request and the set/order varies by configuration.
- Middleware pipelines: auth → rate limit → logging → handler.
- Approval workflows (manager → director → CFO by amount), support escalation, event processing.

**Costs:** a request may go unhandled (define a default/terminal handler); harder to trace; long chains add latency.

## Real-world

Servlet `FilterChain`, Spring Security `SecurityFilterChain`, Spring MVC `HandlerInterceptor`s, Netty `ChannelPipeline`, logging framework appender hierarchies, `java.util.logging.Logger` parent delegation, exception handler chains.
