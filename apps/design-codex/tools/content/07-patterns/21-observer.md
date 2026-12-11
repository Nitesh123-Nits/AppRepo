---
id: observer
title: Observer
summary: Define a one-to-many dependency so dependents are notified automatically on change — listeners, Spring events, and the path to pub/sub.
---
**Category:** Behavioral · **Intent:** define a one-to-many dependency between objects so that when one object changes state, all its dependents are notified and updated automatically.

## Problem

When an order ships, the customer gets an email, the warehouse dashboard updates, analytics records the event, and loyalty points are credited. If `OrderService` calls all of these directly, it's coupled to every consumer and must change whenever a new one is added.

```mermaid
classDiagram
  class OrderEventPublisher {
    -List~OrderListener~ listeners
    +subscribe(OrderListener l)
    +unsubscribe(OrderListener l)
    +publish(OrderShipped e)
  }
  class OrderListener {
    <<interface>>
    +onShipped(OrderShipped e)
  }
  OrderListener <|.. EmailNotifier
  OrderListener <|.. AnalyticsRecorder
  OrderListener <|.. LoyaltyService
  OrderEventPublisher o-- OrderListener
  OrderService --> OrderEventPublisher
```

## Code — plain Java

```java
public record OrderShipped(String orderId, String customerId, Instant at) {}
public interface OrderListener { void onShipped(OrderShipped event); }

public final class OrderEventPublisher {
    private final List<OrderListener> listeners = new CopyOnWriteArrayList<>();   // safe concurrent subscribe/iterate
    public void subscribe(OrderListener l) { listeners.add(l); }
    public void unsubscribe(OrderListener l) { listeners.remove(l); }
    public void publish(OrderShipped e) {
        for (OrderListener l : listeners) {
            try { l.onShipped(e); }
            catch (RuntimeException ex) { log.warn("listener {} failed", l, ex); }      // one bad listener mustn't break others
        }
    }
}

public final class OrderService {
    private final OrderEventPublisher events;
    public OrderService(OrderEventPublisher events) { this.events = events; }
    public void ship(Order o) { o.markShipped(); events.publish(new OrderShipped(o.id(), o.customerId(), Instant.now())); }
}
```

## Code — Spring application events

```java
@Service
public class OrderService {
    private final ApplicationEventPublisher publisher;
    public OrderService(ApplicationEventPublisher p) { this.publisher = p; }
    @Transactional
    public void ship(Order o) { o.markShipped(); publisher.publishEvent(new OrderShipped(o.id(), o.customerId(), Instant.now())); }
}

@Component
class EmailNotifier {
    @Async                                                            // don't block the publisher
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT) // only if the shipping transaction committed
    public void on(OrderShipped e) { /* send email */ }
}
```

Across services, the same idea becomes **pub/sub over Kafka** (with the outbox pattern for reliability) — see [[message-queues]].

## Push vs pull

- **Push:** the subject sends the data in the event (above) — simple, decoupled.
- **Pull:** the subject only says "changed"; observers query what they need — avoids large payloads, but couples observers to the subject's API.

## Pitfalls

- **Memory leaks:** observers that never unsubscribe (lapsed listener problem) — use weak references or explicit lifecycle.
- **Ordering** of notifications isn't guaranteed unless designed (`@Order`).
- **Synchronous slow observers** block the subject → make them async (but then handle failures and retries).
- **Cascades:** observers triggering events that trigger events — hard to debug; keep event flows documented.
- **Transactional consistency:** notify after commit, not before.

## When to use

- A change in one object requires changing others, and you don't know (or want to know) how many or which.
- Event-driven UIs, domain events, cache invalidation, notification fan-out, reactive data flows.

## Real-world

Swing/AWT listeners, `java.beans.PropertyChangeListener`, Spring `ApplicationEventPublisher` + `@EventListener`, Reactor/RxJava (`Publisher`/`Subscriber`, `java.util.concurrent.Flow`), Guava `EventBus`, Kafka consumer groups (distributed pub/sub).
