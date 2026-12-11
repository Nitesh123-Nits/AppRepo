---
id: abstract-factory
title: Abstract Factory
summary: Create families of related objects that must be used together, without depending on their concrete classes.
---
**Category:** Creational · **Intent:** provide an interface for creating **families** of related or dependent objects without specifying their concrete classes.

## Problem

A payment platform supports multiple providers. For each provider you need a matching **set** of objects — a payment client, a refund client, a webhook verifier. Mixing Razorpay's client with Stripe's webhook verifier would be a bug. You want to switch the whole family at once.

```mermaid
classDiagram
  class PaymentProviderFactory {
    <<interface>>
    +paymentClient() PaymentClient
    +refundClient() RefundClient
    +webhookVerifier() WebhookVerifier
  }
  PaymentProviderFactory <|.. RazorpayFactory
  PaymentProviderFactory <|.. StripeFactory
  RazorpayFactory ..> RazorpayPaymentClient
  RazorpayFactory ..> RazorpayWebhookVerifier
  StripeFactory ..> StripePaymentClient
  StripeFactory ..> StripeWebhookVerifier
```

## Code

```java
public interface PaymentClient   { String createPayment(Money amount, String idempotencyKey); }
public interface RefundClient    { String refund(String paymentId, Money amount); }
public interface WebhookVerifier { boolean verify(String payload, String signature); }

public interface PaymentProviderFactory {
    PaymentClient paymentClient();
    RefundClient refundClient();
    WebhookVerifier webhookVerifier();
}

public final class RazorpayFactory implements PaymentProviderFactory {
    private final RazorpayConfig cfg;
    public RazorpayFactory(RazorpayConfig cfg) { this.cfg = cfg; }
    public PaymentClient paymentClient()     { return new RazorpayPaymentClient(cfg); }
    public RefundClient refundClient()       { return new RazorpayRefundClient(cfg); }
    public WebhookVerifier webhookVerifier() { return new HmacSha256Verifier(cfg.webhookSecret()); }
}

public final class StripeFactory implements PaymentProviderFactory { /* Stripe family */ }

// Client code depends only on the abstract factory and abstract products
public class CheckoutService {
    private final PaymentClient payments;
    private final WebhookVerifier verifier;
    public CheckoutService(PaymentProviderFactory factory) {
        this.payments = factory.paymentClient();
        this.verifier = factory.webhookVerifier();
    }
}

// Composition root picks the family once (config-driven)
PaymentProviderFactory factory = switch (config.provider()) {
    case RAZORPAY -> new RazorpayFactory(config.razorpay());
    case STRIPE   -> new StripeFactory(config.stripe());
};
```

## When to use

- Products come in **families** that must be consistent (UI theme widgets, cloud provider SDK clients, DB dialect objects, test vs prod infrastructure).
- You want to swap the whole family via configuration.

**Costs:** adding a new *product type* (e.g. `PayoutClient`) means changing the interface and every factory. Adding a new *family* (a provider) is easy.

## Factory Method vs Abstract Factory

| Factory Method | Abstract Factory |
|---|---|
| Creates **one** product | Creates a **family** of products |
| Often via inheritance (subclass overrides a method) | Via composition (pass a factory object) |
| `ReportExporter.createFormatter()` | `PaymentProviderFactory.paymentClient()/refundClient()/…` |

## Real-world

`javax.xml.parsers.DocumentBuilderFactory`, `TransformerFactory`, JDBC `Connection` (creates `Statement`, `PreparedStatement` of the same driver family), Spring profiles selecting families of beans (`@Profile("aws")` vs `@Profile("gcp")`).
