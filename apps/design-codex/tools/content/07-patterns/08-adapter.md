---
id: adapter
title: Adapter
summary: Make an existing class with an incompatible interface work with the interface your code expects — wrapping third-party SDKs and legacy APIs.
---
**Category:** Structural · **Intent:** convert the interface of a class into another interface clients expect, letting classes work together that couldn't otherwise.

## Problem

Your checkout depends on `PaymentGateway.charge(Money, String idempotencyKey)`. A new provider's SDK exposes `createTransaction(TxnRequest)` with amounts in a different unit and its own exception types. You don't want SDK types leaking through your domain, and you can't change the SDK.

```mermaid
classDiagram
  class PaymentGateway {
    <<interface>>
    +charge(Money amount, String key) PaymentResult
  }
  class AcmePayAdapter {
    -AcmePaySdk sdk
    +charge(Money amount, String key) PaymentResult
  }
  class AcmePaySdk {
    +createTransaction(TxnRequest r) TxnResponse
  }
  PaymentGateway <|.. AcmePayAdapter
  AcmePayAdapter --> AcmePaySdk : delegates
  CheckoutService --> PaymentGateway
```

## Code (object adapter — composition)

```java
public interface PaymentGateway { PaymentResult charge(Money amount, String idempotencyKey); }

public final class AcmePayAdapter implements PaymentGateway {
    private final AcmePaySdk sdk;
    public AcmePayAdapter(AcmePaySdk sdk) { this.sdk = sdk; }

    @Override
    public PaymentResult charge(Money amount, String idempotencyKey) {
        TxnRequest req = TxnRequest.newBuilder()
            .amountInMinorUnits(amount.paise())          // translate units
            .currency(amount.currency())
            .referenceId(idempotencyKey)                  // map our idempotency key to their reference
            .build();
        try {
            TxnResponse resp = sdk.createTransaction(req);
            return switch (resp.getState()) {             // translate their statuses to our domain
                case "SUCCESS" -> PaymentResult.success(resp.getTxnId());
                case "PENDING" -> PaymentResult.pending(resp.getTxnId());
                default        -> PaymentResult.failed(resp.getErrorCode());
            };
        } catch (AcmeTimeoutException e) {
            return PaymentResult.unknown(idempotencyKey);  // translate their exceptions
        }
    }
}
```

**Class adapter** (inheritance: `class Adapter extends Adaptee implements Target`) exists too, but Java's single inheritance and tighter coupling make the object adapter the usual choice.

## When to use

- Integrating third-party SDKs, legacy systems, or another team's API behind **your** interface (this is the "anti-corruption layer" in DDD and the "adapter" in hexagonal architecture).
- Reusing an existing class whose interface doesn't match.
- Supporting multiple vendors behind one interface (each vendor gets an adapter).

**Costs:** one more class per adaptee; mapping code must be maintained when either side changes.

## Adapter vs related patterns

- **Facade** simplifies a complex subsystem into a new, smaller interface; **Adapter** converts to an *existing* expected interface.
- **Decorator** keeps the same interface and adds behaviour; **Adapter** changes the interface.
- **Proxy** keeps the same interface and controls access.

## Real-world

`Arrays.asList()` (array → List), `InputStreamReader` (byte stream → char reader), `Collections.enumeration()`, Spring MVC `HandlerAdapter` (lets `DispatcherServlet` invoke different handler types uniformly), Spring Integration/Batch adapters, SLF4J bridges (`jul-to-slf4j`).
