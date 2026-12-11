---
id: facade
title: Facade
summary: Provide one simple entry point to a complex subsystem — order placement orchestrating inventory, payment, shipping and notifications.
---
**Category:** Structural · **Intent:** provide a unified, higher-level interface to a set of interfaces in a subsystem, making the subsystem easier to use.

## Problem

Placing an order touches inventory, pricing, payments, shipping and notifications, each with its own API and call order. If every controller/client orchestrates these directly, the sequencing logic is duplicated and clients are coupled to every subsystem.

```mermaid
classDiagram
  class OrderFacade {
    +placeOrder(PlaceOrderRequest r) OrderConfirmation
  }
  OrderFacade --> InventoryService
  OrderFacade --> PricingService
  OrderFacade --> PaymentService
  OrderFacade --> ShippingService
  OrderFacade --> NotificationService
  OrderController --> OrderFacade
  MobileBff --> OrderFacade
```

## Code

```java
@Service
public class OrderFacade {
    private final InventoryService inventory;
    private final PricingService pricing;
    private final PaymentService payments;
    private final ShippingService shipping;
    private final NotificationService notifications;

    public OrderFacade(InventoryService i, PricingService pr, PaymentService pa, ShippingService s, NotificationService n) {
        this.inventory = i; this.pricing = pr; this.payments = pa; this.shipping = s; this.notifications = n;
    }

    public OrderConfirmation placeOrder(PlaceOrderRequest req) {
        Quote quote = pricing.quote(req.cart(), req.couponCode());
        Reservation reservation = inventory.reserve(req.cart().items());
        try {
            PaymentResult payment = payments.charge(req.customerId(), quote.total(), req.idempotencyKey());
            if (!payment.succeeded()) throw new PaymentFailedException(payment.reason());
            Shipment shipment = shipping.schedule(req.customerId(), req.address(), reservation);
            inventory.commit(reservation);
            notifications.orderPlaced(req.customerId(), shipment);
            return new OrderConfirmation(shipment.orderId(), quote.total(), shipment.eta());
        } catch (RuntimeException e) {
            inventory.release(reservation);                  // keep subsystems consistent on failure
            throw e;
        }
    }
}
```

Clients call one method; the subsystems remain available for advanced use.

## When to use

- A subsystem is complex or has many steps and most clients need a simple, common path.
- Layering: a facade per layer/module defines its entry point (application services in Spring are facades over domain + infrastructure).
- Wrapping a legacy or third-party library with a clean API for your codebase.

**Watch out:** a facade can grow into a God object. Keep it thin (orchestration only); business rules belong in the subsystems. In microservices, a facade spanning network calls needs saga-style failure handling — see [[distributed-transactions]].

## Facade vs Adapter vs Mediator

- **Facade:** simplifies; new interface over many classes; subsystem doesn't know the facade.
- **Adapter:** converts one interface to another existing one.
- **Mediator:** colleagues know the mediator and communicate *through* it (two-way); a facade is one-way.

## Real-world

`JdbcTemplate` (hides connection, statement, result set, exception translation), `RestTemplate`/`RestClient`, SLF4J (facade over logging backends — "Simple Logging Facade"), `javax.faces.context.FacesContext`, Spring's `JavaMailSender`.
