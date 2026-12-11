---
id: visitor
title: Visitor
summary: Add new operations to a stable object structure without modifying its classes — double dispatch, and the modern sealed-types alternative.
---
**Category:** Behavioral · **Intent:** represent an operation to be performed on the elements of an object structure; Visitor lets you define a new operation without changing the classes of the elements on which it operates.

## Problem

A shopping cart contains `Book`, `Electronics` and `Grocery` items. You need tax calculation, shipping cost, export to JSON, and gift-eligibility checks — each depending on the item type. Adding each operation as a method on every item class bloats them and mixes concerns; `instanceof` chains in services are fragile.

```mermaid
classDiagram
  class Item {
    <<interface>>
    +accept(ItemVisitor v) R
  }
  Item <|.. Book
  Item <|.. Electronics
  Item <|.. Grocery
  class ItemVisitor~R~ {
    <<interface>>
    +visit(Book b) R
    +visit(Electronics e) R
    +visit(Grocery g) R
  }
  ItemVisitor <|.. TaxVisitor
  ItemVisitor <|.. ShippingCostVisitor
```

## Code — classic double dispatch

```java
public interface ItemVisitor<R> { R visit(Book b); R visit(Electronics e); R visit(Grocery g); }

public interface Item { <R> R accept(ItemVisitor<R> v); }
public record Book(String title, Money price) implements Item {
    public <R> R accept(ItemVisitor<R> v) { return v.visit(this); }          // 2nd dispatch picks visit(Book)
}
public record Electronics(String name, Money price, double weightKg) implements Item {
    public <R> R accept(ItemVisitor<R> v) { return v.visit(this); }
}
public record Grocery(String name, Money price, boolean perishable) implements Item {
    public <R> R accept(ItemVisitor<R> v) { return v.visit(this); }
}

public final class TaxVisitor implements ItemVisitor<Money> {               // new operation = new class
    public Money visit(Book b)        { return Money.ZERO; }                // books exempt
    public Money visit(Electronics e) { return e.price().percent(18); }
    public Money visit(Grocery g)     { return g.perishable() ? Money.ZERO : g.price().percent(5); }
}

Money tax = cart.items().stream().map(i -> i.accept(new TaxVisitor())).reduce(Money.ZERO, Money::plus);
```

Why `accept`? Java picks overloads at **compile time** by static type (`Item`), so `visitor.visit(item)` wouldn't compile/dispatch correctly. `item.accept(visitor)` first dispatches on the item's runtime type, then `visit(this)` resolves the right overload — **double dispatch**.

## Modern Java alternative: sealed types + pattern matching (Java 21)

```java
sealed interface Item permits Book, Electronics, Grocery {}
Money tax(Item item) {
    return switch (item) {                       // compiler checks exhaustiveness for sealed types
        case Book b        -> Money.ZERO;
        case Electronics e -> e.price().percent(18);
        case Grocery g     -> g.perishable() ? Money.ZERO : g.price().percent(5);
    };
}
```

Same benefit (new operations without touching item classes, exhaustiveness when a new type is added) with far less ceremony. Mention both in interviews.

## Trade-off: the expression problem

- Visitor makes **adding operations** easy (new visitor) but **adding element types** hard (every visitor must change).
- Plain polymorphism is the opposite: adding types is easy, adding operations touches every class.
- Choose Visitor when the element hierarchy is **stable** and operations keep growing (compilers, document models, reporting over a fixed domain).

## Real-world

`java.nio.file.FileVisitor` with `Files.walkFileTree`, `javax.lang.model.element.ElementVisitor` (annotation processors), ASM bytecode visitors, compiler AST visitors (javac, ANTLR-generated visitors), Hibernate/JPA criteria builders internally.
