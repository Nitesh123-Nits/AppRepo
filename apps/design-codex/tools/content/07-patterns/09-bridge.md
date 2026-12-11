---
id: bridge
title: Bridge
summary: Split a class into two independent hierarchies — abstraction and implementation — so both can vary without a subclass explosion.
---
**Category:** Structural · **Intent:** decouple an abstraction from its implementation so that the two can vary independently.

## Problem

Notifications have **types** (Alert, Reminder, Marketing — differing in formatting, priority, retry policy) and **channels** (Email, SMS, Push, Slack). Subclassing every combination gives `AlertEmail`, `AlertSms`, `ReminderEmail`… → types × channels classes. Adding one channel adds a class per type.

```mermaid
classDiagram
  class Notification {
    <<abstract>>
    #MessageSender sender
    +send(User u, String content)*
  }
  class MessageSender {
    <<interface>>
    +deliver(String to, String subject, String body)
  }
  Notification <|-- AlertNotification
  Notification <|-- ReminderNotification
  MessageSender <|.. EmailSender
  MessageSender <|.. SmsSender
  MessageSender <|.. SlackSender
  Notification o-- MessageSender : bridge
```

## Code

```java
// Implementation hierarchy
public interface MessageSender { void deliver(String to, String subject, String body); }
public final class EmailSender implements MessageSender { public void deliver(String to, String s, String b) { /* SMTP / SES */ } }
public final class SmsSender implements MessageSender { public void deliver(String to, String s, String b) { /* SMS gateway, ignores subject */ } }

// Abstraction hierarchy, holding a reference to the implementation (the "bridge")
public abstract class Notification {
    protected final MessageSender sender;
    protected Notification(MessageSender sender) { this.sender = sender; }
    public abstract void send(User user, String content);
}

public final class AlertNotification extends Notification {
    public AlertNotification(MessageSender s) { super(s); }
    public void send(User u, String content) {
        String body = "[ALERT] " + content.toUpperCase();
        for (int attempt = 1; attempt <= 3; attempt++) {            // alerts retry aggressively
            try { sender.deliver(u.contact(), "Action required", body); return; }
            catch (RuntimeException e) { if (attempt == 3) throw e; }
        }
    }
}

public final class ReminderNotification extends Notification {
    public ReminderNotification(MessageSender s) { super(s); }
    public void send(User u, String content) { sender.deliver(u.contact(), "Reminder", "Hi " + u.name() + ", " + content); }
}

// Any type × any channel, composed at runtime: 2 + 3 classes instead of 6
new AlertNotification(new SmsSender()).send(user, "Server CPU at 95%");
new ReminderNotification(new EmailSender()).send(user, "Your EMI is due tomorrow");
```

## When to use

- Two (or more) **orthogonal dimensions** of variation would otherwise multiply subclasses.
- You want to switch implementations at runtime or hide platform-specific details (drivers, rendering engines, persistence backends).

## Bridge vs Adapter vs Strategy

- **Adapter** is applied *after the fact* to make incompatible things fit; **Bridge** is designed *up front* to keep two hierarchies independent.
- Structurally Bridge resembles Strategy (composition of an interface); the difference is intent: Bridge separates an abstraction hierarchy from an implementation hierarchy, Strategy swaps an algorithm.

## Real-world

JDBC: `java.sql` API (abstraction) ↔ vendor drivers (implementation). SLF4J API ↔ Logback/Log4j2 backends. `java.util.logging.Handler` with `Formatter`. GUI toolkits: window abstraction ↔ OS-specific peers.
