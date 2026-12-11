---
id: factory-method
title: Factory Method (and Simple Factory)
summary: Decouple clients from concrete classes by delegating object creation to a factory method — with a notification-channel example.
---
**Category:** Creational · **Intent:** define an interface for creating an object, but let subclasses (or a dedicated method) decide which class to instantiate.

## Problem

Client code that does `new EmailSender()`, `new SmsSender()`, `new PushSender()` behind `if/else` is coupled to every concrete class, and must change whenever a channel is added.

```mermaid
classDiagram
  class Notifier {
    <<interface>>
    +send(Message m)
  }
  Notifier <|.. EmailNotifier
  Notifier <|.. SmsNotifier
  Notifier <|.. PushNotifier
  class NotifierFactory {
    +create(Channel c) Notifier
  }
  NotifierFactory ..> Notifier : creates
  NotificationService --> NotifierFactory
```

## Simple factory (static or instance method)

Not a GoF pattern strictly, but the most common form in real code:

```java
public interface Notifier { void send(Message m); }

public final class NotifierFactory {
    private final Map<Channel, Supplier<Notifier>> registry = new EnumMap<>(Channel.class);

    public NotifierFactory(EmailClient email, SmsClient sms, PushClient push) {
        registry.put(Channel.EMAIL, () -> new EmailNotifier(email));
        registry.put(Channel.SMS,   () -> new SmsNotifier(sms));
        registry.put(Channel.PUSH,  () -> new PushNotifier(push));
    }
    public Notifier create(Channel channel) {
        Supplier<Notifier> s = registry.get(channel);
        if (s == null) throw new IllegalArgumentException("Unsupported channel " + channel);
        return s.get();
    }
}
```

A registry map avoids a growing `switch` — adding a channel is one line (or self-registration via Spring).

## GoF Factory Method (subclass decides)

```java
public abstract class ReportExporter {
    // template operation uses the factory method
    public final byte[] export(Report r) {
        Formatter f = createFormatter();          // factory method
        return f.format(r.rows());
    }
    protected abstract Formatter createFormatter();
}
public class PdfExporter extends ReportExporter { protected Formatter createFormatter() { return new PdfFormatter(); } }
public class CsvExporter extends ReportExporter { protected Formatter createFormatter() { return new CsvFormatter(); } }
```

## In Spring: let the container be the factory

```java
public interface PaymentProcessor { PaymentMethod method(); PaymentResult pay(PaymentRequest r); }

@Component
public class PaymentProcessorFactory {
    private final Map<PaymentMethod, PaymentProcessor> processors;
    public PaymentProcessorFactory(List<PaymentProcessor> all) {          // Spring injects every implementation
        this.processors = all.stream().collect(Collectors.toMap(PaymentProcessor::method, p -> p));
    }
    public PaymentProcessor get(PaymentMethod m) {
        return Optional.ofNullable(processors.get(m)).orElseThrow(() -> new UnsupportedPaymentMethodException(m));
    }
}
```

New method = new `@Component`. No factory edits — open/closed.

## When to use

- The exact class depends on runtime input/config (channel, file type, payment method, environment).
- You want to centralise creation logic (validation, caching, pooling, wiring dependencies).
- Frameworks: let users extend by overriding a creation hook.

**Avoid** when there's only one implementation and no expected variation — a constructor call is clearer.

## Real-world

`List.of()`, `EnumSet.of()`, `Calendar.getInstance()`, `NumberFormat.getInstance()`, `LoggerFactory.getLogger()`, Spring `FactoryBean`, `BeanFactory.getBean()`.

> [!TIP] Static factory methods also give nicer names than constructors: `Money.ofRupees(10)`, `Duration.ofMinutes(5)`, and can return cached instances or subtypes.
