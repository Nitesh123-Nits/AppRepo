---
id: shopping-cart
title: Design an E-commerce Cart & Checkout (Amazon / Flipkart LLD)
level: Medium
companies: Amazon, Flipkart, Walmart, Myntra, Meesho, Swiggy, Zepto
summary: Catalog, inventory, cart, composable discount rules, order state machine and payment strategies — with stock reservation that never oversells.
---
## 1. Requirements

- Products with price and stock; users add/remove items in a cart (quantity validation).
- Apply discounts: percentage off category, flat off above a cart value, buy-X-get-Y; best/combined rules.
- Checkout: reserve stock atomically → create order → pay (UPI/card/COD) → confirm; release stock on failure.
- Order lifecycle: CREATED → PAID → SHIPPED → DELIVERED, or CANCELLED.

## 2. Model

```mermaid
classDiagram
  class Product { <<record>> sku name category pricePaise }
  class Inventory { +reserve(Map items) boolean +release(Map items) }
  class Cart { -Map~String,Integer~ items +add(sku, qty) +remove(sku) }
  class DiscountRule { <<interface>> +discount(CartView c) long }
  DiscountRule <|.. CategoryPercentOff
  DiscountRule <|.. FlatOffAbove
  DiscountRule <|.. BuyXGetY
  class Order { id items total status +transition(OrderStatus to) }
  class PaymentMethod { <<interface>> +pay(Order o) boolean }
  PaymentMethod <|.. UpiPayment
  PaymentMethod <|.. CashOnDelivery
  class CheckoutService { +checkout(userId, PaymentMethod pm) Order }
  CheckoutService --> Inventory
  CheckoutService --> DiscountRule
  CheckoutService --> PaymentMethod
  CheckoutService ..> Order
```

## 3. Code

```java
public record Product(String sku, String name, String category, long pricePaise) {}
public record Line(Product product, int qty) { long amount() { return product.pricePaise() * qty; } }

public final class Catalog {
    private final Map<String, Product> products = new ConcurrentHashMap<>();
    public void add(Product p) { products.put(p.sku(), p); }
    public Product get(String sku) { return Optional.ofNullable(products.get(sku)).orElseThrow(() -> new IllegalArgumentException("No SKU " + sku)); }
}

public final class Inventory {
    private final Map<String, Integer> available = new HashMap<>();
    public synchronized void stock(String sku, int qty) { available.merge(sku, qty, Integer::sum); }
    /** All-or-nothing reservation of every line. */
    public synchronized boolean reserve(Map<String, Integer> items) {
        for (var e : items.entrySet()) if (available.getOrDefault(e.getKey(), 0) < e.getValue()) return false;
        items.forEach((sku, q) -> available.merge(sku, -q, Integer::sum));
        return true;
    }
    public synchronized void release(Map<String, Integer> items) { items.forEach((sku, q) -> available.merge(sku, q, Integer::sum)); }
    public synchronized int available(String sku) { return available.getOrDefault(sku, 0); }
}

public final class Cart {
    private final Map<String, Integer> items = new LinkedHashMap<>();
    public synchronized void add(String sku, int qty) { if (qty <= 0) throw new IllegalArgumentException("qty > 0"); items.merge(sku, qty, Integer::sum); }
    public synchronized void remove(String sku) { items.remove(sku); }
    public synchronized Map<String, Integer> snapshot() { return Map.copyOf(items); }
    public synchronized void clear() { items.clear(); }
}

// ---------- discounts (Strategy, composable) ----------
public interface DiscountRule { long discount(List<Line> lines); String name(); }

public record CategoryPercentOff(String category, int percent) implements DiscountRule {
    public long discount(List<Line> lines) { return lines.stream().filter(l -> l.product().category().equals(category)).mapToLong(Line::amount).sum() * percent / 100; }
    public String name() { return percent + "% off " + category; }
}
public record FlatOffAbove(long thresholdPaise, long offPaise) implements DiscountRule {
    public long discount(List<Line> lines) { return lines.stream().mapToLong(Line::amount).sum() >= thresholdPaise ? offPaise : 0; }
    public String name() { return "₹" + offPaise / 100 + " off above ₹" + thresholdPaise / 100; }
}
public record BuyXGetY(String sku, int buy, int free) implements DiscountRule {
    public long discount(List<Line> lines) {
        return lines.stream().filter(l -> l.product().sku().equals(sku))
            .mapToLong(l -> (long) (l.qty() / (buy + free)) * free * l.product().pricePaise()).sum();
    }
    public String name() { return "Buy " + buy + " get " + free + " on " + sku; }
}
/** Policy: apply the single best rule (another policy could stack them). */
public final class BestDiscountPolicy {
    private final List<DiscountRule> rules;
    public BestDiscountPolicy(List<DiscountRule> rules) { this.rules = List.copyOf(rules); }
    public Optional<Map.Entry<DiscountRule, Long>> best(List<Line> lines) {
        return rules.stream().map(r -> Map.entry(r, r.discount(lines))).filter(e -> e.getValue() > 0).max(Map.Entry.comparingByValue());
    }
}

// ---------- order state machine ----------
public enum OrderStatus {
    CREATED, PAID, SHIPPED, DELIVERED, CANCELLED;
    boolean canMoveTo(OrderStatus next) {
        return switch (this) {
            case CREATED -> next == PAID || next == CANCELLED;
            case PAID -> next == SHIPPED || next == CANCELLED;
            case SHIPPED -> next == DELIVERED;
            case DELIVERED, CANCELLED -> false;
        };
    }
}
public final class Order {
    private final String id, userId; private final List<Line> lines; private final long total, discount;
    private OrderStatus status = OrderStatus.CREATED;
    Order(String id, String userId, List<Line> lines, long total, long discount) { this.id = id; this.userId = userId; this.lines = lines; this.total = total; this.discount = discount; }
    public synchronized void transition(OrderStatus next) {
        if (!status.canMoveTo(next)) throw new IllegalStateException(status + " → " + next + " not allowed");
        status = next;
    }
    public String id() { return id; } public long total() { return total; } public synchronized OrderStatus status() { return status; }
    public List<Line> lines() { return lines; }
    @Override public String toString() { return id + " total ₹" + total / 100.0 + " (discount ₹" + discount / 100.0 + ") " + status(); }
}

// ---------- payments (Strategy) ----------
public interface PaymentMethod { boolean pay(Order o); }
public record UpiPayment(String vpa) implements PaymentMethod { public boolean pay(Order o) { return vpa.endsWith("@okbank"); } }   // fake gateway
public record CashOnDelivery() implements PaymentMethod { public boolean pay(Order o) { return true; } }

public final class CheckoutService {
    private final Catalog catalog; private final Inventory inventory; private final BestDiscountPolicy discounts;
    private final Map<String, Cart> carts = new ConcurrentHashMap<>(); private final AtomicLong seq = new AtomicLong();
    public CheckoutService(Catalog c, Inventory i, BestDiscountPolicy d) { catalog = c; inventory = i; discounts = d; }

    public Cart cart(String userId) { return carts.computeIfAbsent(userId, u -> new Cart()); }

    public Order checkout(String userId, PaymentMethod method) {
        Map<String, Integer> items = cart(userId).snapshot();
        if (items.isEmpty()) throw new IllegalStateException("Cart is empty");
        List<Line> lines = items.entrySet().stream().map(e -> new Line(catalog.get(e.getKey()), e.getValue())).toList();
        if (!inventory.reserve(items)) throw new IllegalStateException("Some items went out of stock");
        long subtotal = lines.stream().mapToLong(Line::amount).sum();
        long discount = discounts.best(lines).map(Map.Entry::getValue).orElse(0L);
        Order order = new Order("O" + seq.incrementAndGet(), userId, lines, subtotal - discount, discount);
        try {
            if (!method.pay(order)) throw new IllegalStateException("Payment failed");
            order.transition(OrderStatus.PAID);
            cart(userId).clear();
            return order;
        } catch (RuntimeException e) {
            inventory.release(items);                                    // compensation
            order.transition(OrderStatus.CANCELLED);
            throw e;
        }
    }
}

public class Main {
    public static void main(String[] args) {
        Catalog catalog = new Catalog(); Inventory inv = new Inventory();
        catalog.add(new Product("P1", "Earbuds", "electronics", 1_999_00)); inv.stock("P1", 3);
        catalog.add(new Product("P2", "Notebook", "stationery", 99_00));    inv.stock("P2", 50);
        CheckoutService svc = new CheckoutService(catalog, inv, new BestDiscountPolicy(List.of(
            new CategoryPercentOff("electronics", 10), new FlatOffAbove(2_000_00, 150_00), new BuyXGetY("P2", 2, 1))));
        svc.cart("u1").add("P1", 1); svc.cart("u1").add("P2", 3);
        Order o = svc.checkout("u1", new UpiPayment("asha@okbank"));
        System.out.println(o + ", stock left P1=" + inv.available("P1"));
        svc.cart("u2").add("P1", 2);
        try { svc.checkout("u2", new UpiPayment("ravi@other")); } catch (IllegalStateException e) { System.out.println(e.getMessage() + ", stock back P1=" + inv.available("P1")); }
    }
}
```

## 4. Discussion

- **Cart ≠ reservation:** adding to cart doesn't hold stock; checkout reserves atomically (all-or-nothing) and compensates on payment failure.
- **Discount rules** are Strategies; a **policy** decides how they combine (best single rule, stackable with caps, exclusivity groups). Adding a festive rule = new class.
- **Order state machine** guards illegal transitions (no shipping a cancelled order).
- **Payment** is a Strategy; real gateways are async (pending state + webhook) — see [[payment-system]].
- **Money** in paise; prices captured into order lines at checkout time (later price changes don't alter past orders).
- **Scale version:** [[ecommerce-flash-sale]].
