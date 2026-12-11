---
id: answering-pattern-questions
title: Framework to Answer Design Pattern Questions
summary: A 6-step answer structure for "explain pattern X", "which pattern would you use?", and "refactor this code" questions.
---
Pattern questions come in three shapes. Each has a reliable answer structure.

## Shape 1 — "Explain the X pattern"

Use **I-P-S-C-W-R**:

1. **Intent** — one sentence. *"Strategy defines a family of interchangeable algorithms behind a common interface so the client can switch them at runtime."*
2. **Problem** — a concrete pain without it. *"Payment code full of `if (type == UPI) … else if (CARD) …` that grows with every new method."*
3. **Structure** — roles and a quick diagram (Context, Strategy interface, ConcreteStrategies).
4. **Code** — 10–20 lines of realistic Java.
5. **When (and when not)** — fit, trade-offs, alternatives. *"Overkill for two fixed branches; with Java 8 a lambda can be the strategy."*
6. **Real-world** — JDK/Spring examples. *"`Comparator`, Spring's `PlatformTransactionManager` implementations."*

## Shape 2 — "Which pattern would you use for…?"

1. **Restate the force** — what varies or what's painful: "the *algorithm* varies", "behaviour depends on *state*", "many objects must *react* to one change", "object *creation* is complex".
2. **Name 1–2 candidate patterns** and pick one with a reason.
3. **Sketch** the structure on the problem's own nouns.
4. **Trade-off** — what it costs and when you'd reconsider.

| If the question says… | Think |
|---|---|
| "different ways to calculate / sort / route / price" | Strategy |
| "behaves differently depending on its status" | State |
| "notify / subscribe / update all X when Y changes" | Observer |
| "add features like logging, caching, compression without changing the class" | Decorator (or Proxy) |
| "integrate a third-party / legacy API with a different interface" | Adapter |
| "too many constructor parameters / optional fields" | Builder |
| "create objects without specifying exact classes" | Factory Method / Abstract Factory |
| "undo / redo / queue / schedule actions" | Command (+ Memento) |
| "series of checks / handlers / approvals" | Chain of Responsibility |
| "tree of parts and wholes" | Composite |
| "simplify a complicated subsystem" | Facade |
| "control access / lazy-load / remote object" | Proxy |
| "same algorithm skeleton, different steps" | Template Method |
| "many objects talk to each other in tangled ways" | Mediator |
| "millions of similar small objects" | Flyweight |
| "new operations on a stable class hierarchy" | Visitor |

## Shape 3 — "Refactor this code"

1. **Identify the smell:** long `if/switch` on type, duplicated code across subclasses, God class, constructor with 9 parameters, tight coupling to a concrete class.
2. **Map smell → pattern:** type switch → Strategy/State/polymorphism; duplication of skeleton → Template Method; many params → Builder; `new ConcreteThing()` everywhere → Factory + DI.
3. **Refactor incrementally** and keep behaviour the same (mention tests).
4. **Show the extension payoff:** "adding NetBanking now means one new class."

## Comparison questions (very common)

| Pair | Key difference |
|---|---|
| Strategy vs State | Strategy: client chooses algorithm; strategies don't know each other. State: object switches its own state; states trigger transitions |
| Decorator vs Proxy | Decorator adds behaviour (stackable, client-composed); Proxy controls access to the same interface (lazy, security, remote), usually one level, created by framework |
| Adapter vs Facade | Adapter makes one interface fit another; Facade simplifies many interfaces into one |
| Adapter vs Bridge | Adapter retrofits existing incompatible classes; Bridge is designed up front to vary abstraction and implementation independently |
| Factory Method vs Abstract Factory | One product via an overridable method vs a family of related products via a factory object |
| Builder vs Factory | Builder: step-by-step construction of one complex object; Factory: which class to create, in one call |
| Template Method vs Strategy | Inheritance (fixed skeleton, override steps) vs composition (swap the whole algorithm) |
| Observer vs Mediator | Observer: one-to-many broadcast, subjects don't know concrete observers; Mediator: central hub coordinating many-to-many interactions |
| Composite vs Decorator | Both recursive; Composite aggregates many children (tree), Decorator wraps exactly one to add behaviour |
| Command vs Strategy | Command encapsulates *a request* (what to do, can be queued/undone); Strategy encapsulates *how* to do something |

## A model answer (Observer, 60 seconds)

> *"Observer defines a one-to-many dependency so when one object changes, its dependents are notified automatically. Example: when an order ships, we must email the customer, update analytics and notify the warehouse — without OrderService knowing all of them. OrderService (subject) keeps a list of `OrderListener`s and calls `onShipped(order)`; new listeners register without changing OrderService — open/closed. In Spring I'd publish an `OrderShippedEvent` and use `@EventListener`, or Kafka across services. Trade-offs: notification order isn't guaranteed, a slow listener blocks the subject unless async, and debugging event chains is harder."*

That's intent, problem, structure, code idea, Spring mapping, and trade-offs — the full score.
