---
id: strategy
title: Strategy
summary: Define a family of interchangeable algorithms behind one interface and choose at runtime — pricing, splitting, routing, sorting.
---
**Category:** Behavioral · **Intent:** define a family of algorithms, encapsulate each one, and make them interchangeable. Strategy lets the algorithm vary independently from the clients that use it.

The single most used pattern in LLD interviews: parking fees, Splitwise splits, delivery assignment, payment methods, discounts, rate-limiting algorithms.

## Problem

```java
// ✘ Grows with every rule, hard to test, violates open/closed
Money discount(Cart cart, String type) {
    if (type.equals("FLAT")) return Money.ofRupees(100);
    else if (type.equals("PERCENT")) return cart.total().percent(10);
    else if (type.equals("BOGO")) { /* … */ }
    else if (type.equals("FESTIVE")) { /* … */ }
    throw new IllegalArgumentException();
}
```

```mermaid
classDiagram
  class DiscountStrategy {
    <<interface>>
    +discount(Cart cart) Money
  }
  DiscountStrategy <|.. FlatDiscount
  DiscountStrategy <|.. PercentageDiscount
  DiscountStrategy <|.. BuyOneGetOne
  class CheckoutService {
    -DiscountStrategy strategy
    +total(Cart cart) Money
  }
  CheckoutService --> DiscountStrategy
```

## Code

```java
public interface DiscountStrategy { Money discount(Cart cart); }

public record FlatDiscount(Money amount) implements DiscountStrategy {
    public Money discount(Cart cart) { return Money.min(amount, cart.total()); }
}
public record PercentageDiscount(int percent, Money cap) implements DiscountStrategy {
    public Money discount(Cart cart) { return Money.min(cart.total().percent(percent), cap); }
}
public final class BuyOneGetOne implements DiscountStrategy {
    public Money discount(Cart cart) {
        return cart.lines().stream()
            .filter(l -> l.quantity() >= 2)
            .map(l -> l.unitPrice().times(l.quantity() / 2))
            .reduce(Money.ZERO, Money::plus);
    }
}

public final class CheckoutService {
    public Money total(Cart cart, DiscountStrategy strategy) {
        return cart.total().minus(strategy.discount(cart));
    }
}

// Choose at runtime (from coupon config, A/B test, user segment…)
DiscountStrategy s = new PercentageDiscount(10, Money.ofRupees(200));
Money payable = checkout.total(cart, s);
```

## Selecting strategies

- **Map registry** keyed by type: `Map<CouponType, DiscountStrategy>` — injected by Spring from all `DiscountStrategy` beans.
- **Factory** that builds a strategy from configuration.
- **Lambdas:** for one-method strategies with no state, `DiscountStrategy s = cart -> Money.ofRupees(50);` — `Comparator` is the canonical lambda strategy.

```java
@Component
public class DiscountResolver {
    private final Map<CouponType, DiscountStrategy> byType;
    public DiscountResolver(List<CouponStrategy> strategies) {
        this.byType = strategies.stream().collect(Collectors.toMap(CouponStrategy::type, s -> s));
    }
    public DiscountStrategy forCoupon(Coupon c) { return byType.getOrDefault(c.type(), cart -> Money.ZERO); }  // null-object default
}
```

## When to use

- Several variants of an algorithm; choose at runtime; want to add variants without touching the client.
- Replace conditionals on "type" or "mode".
- Isolate algorithm-specific data and logic for testing.

**Avoid** when there are two stable branches that will never grow — an `if` is simpler.

## Strategy vs related

- **State:** strategies don't transition between each other; states do.
- **Template Method:** varies *steps* via inheritance; Strategy varies the *whole algorithm* via composition.
- **Command:** encapsulates an action to execute later; Strategy encapsulates how a context computes something now.

## Real-world

`Comparator` for `Collections.sort`, `java.util.concurrent.RejectedExecutionHandler` policies, `ThreadPoolExecutor` queues, Spring `PlatformTransactionManager` implementations, `PasswordEncoder` (BCrypt/Argon2), `ResourceLoader`, Spring Security `AuthenticationProvider`s, Resilience4j backoff `IntervalFunction`s.
