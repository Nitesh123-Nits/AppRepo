---
id: mediator
title: Mediator
summary: Centralise complex many-to-many communication in one object so components don't reference each other — chat rooms, air traffic control, UI forms.
---
**Category:** Behavioral · **Intent:** define an object that encapsulates how a set of objects interact, promoting loose coupling by keeping objects from referring to each other explicitly.

## Problem

In a chat room, every user would need references to every other user to send messages — N² connections. In a checkout form, changing the country updates the state dropdown, shipping options, tax and the "Pay" button state; if every widget talks to every other, the form becomes a tangle.

```mermaid
classDiagram
  class ChatMediator {
    <<interface>>
    +join(Participant p)
    +send(String from, String msg)
    +sendPrivate(String from, String to, String msg)
  }
  ChatMediator <|.. ChatRoom
  class Participant {
    -String name
    -ChatMediator room
    +send(String msg)
    +receive(String from, String msg)
  }
  Participant --> ChatMediator
  ChatRoom o-- "0..*" Participant
```

## Code — chat room

```java
public interface ChatMediator {
    void join(Participant p);
    void send(String from, String message);
    void sendPrivate(String from, String to, String message);
}

public final class ChatRoom implements ChatMediator {
    private final Map<String, Participant> members = new ConcurrentHashMap<>();
    private final Set<String> muted = ConcurrentHashMap.newKeySet();

    public void join(Participant p) { members.put(p.name(), p); send("system", p.name() + " joined"); }
    public void mute(String name) { muted.add(name); }

    public void send(String from, String message) {
        if (muted.contains(from)) return;                               // policy lives in one place
        members.values().stream().filter(m -> !m.name().equals(from)).forEach(m -> m.receive(from, message));
    }
    public void sendPrivate(String from, String to, String message) {
        Participant target = members.get(to);
        if (target == null) throw new IllegalArgumentException(to + " not in room");
        target.receive(from, message);
    }
}

public final class Participant {
    private final String name; private final ChatMediator room;
    public Participant(String name, ChatMediator room) { this.name = name; this.room = room; }
    public String name() { return name; }
    public void send(String msg) { room.send(name, msg); }               // knows only the mediator
    public void receive(String from, String msg) { System.out.printf("[%s] %s: %s%n", name, from, msg); }
}
```

Participants know only the mediator; rules (muting, moderation, private messages, rate limits) are centralised.

## When to use

- Many objects communicate in complex but well-defined ways and direct references create spaghetti.
- You want to change interaction rules without touching the components (UI dialogs, workflow coordinators, air-traffic control: planes talk to the tower, not to each other).

**Costs:** the mediator can become a God object — split by use case if it grows.

## Mediator vs Observer vs Facade

- **Observer:** one-to-many broadcast; subject doesn't know what observers do; decentralised.
- **Mediator:** many-to-many coordination through a hub that contains the interaction logic; often *implemented* with observer-style notifications.
- **Facade:** one-way simplification; the subsystem doesn't know the facade exists.

## Real-world

`java.util.concurrent.Executor` coordinating tasks and threads, `java.util.Timer`, Spring MVC `DispatcherServlet` (mediates handlers, resolvers, views), an in-process event bus, message brokers at the system level, MediatR-style command buses.
