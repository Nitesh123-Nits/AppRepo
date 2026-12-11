---
id: builder
title: Builder
summary: Construct complex, immutable objects step by step with readable code and validation — the cure for telescoping constructors.
---
**Category:** Creational · **Intent:** separate the construction of a complex object from its representation, so the same construction process can create different representations — in practice: build objects with many optional parts readably and safely.

## Problem

```java
new HttpRequestSpec("POST", "https://api…", headers, body, 5000, 3, true, null, "application/json");  // which arg is which?
```

Telescoping constructors (one per combination of optional params) explode; JavaBeans setters leave the object mutable and possibly half-initialised.

```mermaid
classDiagram
  class Order {
    -String id
    -List~OrderLine~ lines
    -Address shippingAddress
    -String couponCode
    +builder()$ Builder
  }
  class Builder {
    +id(String) Builder
    +line(OrderLine) Builder
    +shipTo(Address) Builder
    +coupon(String) Builder
    +build() Order
  }
  Builder ..> Order : builds (static nested class)
```

## Code — immutable object with a static nested builder

```java
public final class Order {
    private final String id;
    private final String customerId;
    private final List<OrderLine> lines;
    private final Address shippingAddress;
    private final String couponCode;          // optional
    private final boolean giftWrap;           // optional

    private Order(Builder b) {
        this.id = b.id; this.customerId = b.customerId; this.lines = List.copyOf(b.lines);
        this.shippingAddress = b.shippingAddress; this.couponCode = b.couponCode; this.giftWrap = b.giftWrap;
    }
    public static Builder builder(String id, String customerId) { return new Builder(id, customerId); }  // required params up front

    public static final class Builder {
        private final String id, customerId;
        private final List<OrderLine> lines = new ArrayList<>();
        private Address shippingAddress; private String couponCode; private boolean giftWrap;

        private Builder(String id, String customerId) { this.id = Objects.requireNonNull(id); this.customerId = Objects.requireNonNull(customerId); }
        public Builder line(String sku, int qty, Money price) { lines.add(new OrderLine(sku, qty, price)); return this; }
        public Builder shipTo(Address a) { this.shippingAddress = a; return this; }
        public Builder coupon(String code) { this.couponCode = code; return this; }
        public Builder giftWrap(boolean v) { this.giftWrap = v; return this; }

        public Order build() {                                   // validate invariants once, at the end
            if (lines.isEmpty()) throw new IllegalStateException("order needs at least one line");
            if (shippingAddress == null) throw new IllegalStateException("shipping address required");
            return new Order(this);
        }
    }
}

Order order = Order.builder("o-1", "c-42")
    .line("SKU-1", 2, Money.ofRupees(499))
    .line("SKU-9", 1, Money.ofRupees(1299))
    .shipTo(address)
    .coupon("DIWALI10")
    .build();
```

## Variants

- **Lombok `@Builder`** generates this boilerplate (add validation in a custom `build()` or the constructor).
- **Records + builder:** records are great for small immutable types; add a builder when there are many optional components.
- **Step builder:** interfaces force required steps in order at compile time (`from().to().subject().build()`).
- **GoF director:** a `Director` drives a builder through steps to produce different representations (e.g. same report built as PDF or HTML builder). Less common in modern Java.

## When to use

- 4+ parameters, especially optional ones; immutable objects; objects needing validation across fields.
- Test data builders (`anOrder().withLines(3).build()`).

**Avoid** for small objects with 2–3 required fields — a constructor or record is clearer.

## Real-world

`StringBuilder`, `java.net.http.HttpRequest.newBuilder()`, `Stream.Builder`, `Locale.Builder`, Spring `UriComponentsBuilder`, `ResponseEntity.ok().header(...).body(...)`, `WebClient.builder()`, `MockMvcRequestBuilders`.
