---
id: pattern-picker
title: When to Use Which Pattern — The Pattern Picker
summary: A problem-first decision guide mapping design forces to patterns, with LLD-problem examples and the patterns each classic question uses.
---
Start from the **force** in the problem, not from the pattern catalogue.

## Decision guide

```mermaid
flowchart TB
  Q{What is the problem about?}
  Q -->|Creating objects| C{Which creation pain?}
  C -->|One instance only| S1[Singleton / DI singleton bean]
  C -->|Class chosen at runtime| S2[Factory Method / registry factory]
  C -->|Families that must match| S3[Abstract Factory]
  C -->|Many optional params / immutability| S4[Builder]
  C -->|Copy a configured template| S5[Prototype]
  Q -->|Structuring objects| ST{Which structural need?}
  ST -->|Incompatible interface| T1[Adapter]
  ST -->|Simplify a subsystem| T2[Facade]
  ST -->|Add behaviour by wrapping| T3[Decorator]
  ST -->|Control access / lazy / remote| T4[Proxy]
  ST -->|Tree of part-whole| T5[Composite]
  ST -->|Two dimensions of variation| T6[Bridge]
  ST -->|Millions of similar objects| T7[Flyweight]
  Q -->|Behaviour & communication| B{Which behavioural need?}
  B -->|Swap algorithm| U1[Strategy]
  B -->|Behaviour depends on state| U2[State]
  B -->|Notify many on change| U3[Observer]
  B -->|Request through handlers| U4[Chain of Responsibility]
  B -->|Action as object: undo, queue| U5[Command]
  B -->|Save and restore state| U6[Memento]
  B -->|Fixed skeleton, varying steps| U7[Template Method]
  B -->|Tangled many-to-many| U8[Mediator]
  B -->|Traverse without exposing| U9[Iterator]
  B -->|New ops on stable types| U10[Visitor]
  B -->|Evaluate a small language| U11[Interpreter]
```

## Smell → pattern

| Smell in code | Pattern |
|---|---|
| `switch (type)` deciding *how* to compute | Strategy (or polymorphism) |
| `switch (status)` in many methods | State |
| `new ConcreteX()` scattered around based on config | Factory (+ DI) |
| Constructor with 7+ parameters / many nulls | Builder |
| Same method body duplicated in subclasses with small differences | Template Method |
| A class calls 5 subsystems in a fixed order from many places | Facade |
| Third-party types leaking into business code | Adapter (anti-corruption layer) |
| Subclass explosion from combining features | Decorator (or Bridge for two dimensions) |
| Long `if` chain of validations / approvals | Chain of Responsibility |
| Service directly calls every interested party after a change | Observer / domain events |
| Need undo/redo | Command (+ Memento) |
| `instanceof` chains to apply operations to a closed set of types | Visitor or sealed types + pattern matching |

## Patterns used in classic LLD questions

| LLD problem | Patterns that fit (and why) |
|---|---|
| [[parking-lot]] | Strategy (pricing, spot assignment), Factory (vehicles/spots), Singleton/DI (lot), Observer (display boards) |
| [[splitwise]] | Strategy (equal/exact/percent split), Factory (split creation), Observer (notifications) |
| [[elevator-system]] | State (elevator states), Strategy (scheduling: SCAN/LOOK/nearest), Command (requests), Observer (displays) |
| [[movie-booking]] | Strategy (pricing), State/CAS (seat states), Observer (notifications), Facade (booking flow) |
| [[vending-machine]] | State (idle/has-money/dispensing), Strategy (change-making) |
| [[atm]] | State (card inserted, PIN verified…), Chain of Responsibility (cash dispensing) |
| [[library-management]] | Repository, Strategy (fine calculation), Observer (reservation available) |
| [[snake-ladder]] / [[tic-tac-toe]] / [[chess]] | Strategy (players/winning rules/move validation), Factory (pieces), Command (moves, undo) |
| [[lru-cache]] | Strategy (eviction policy), Decorator (thread-safety/metrics) |
| [[rate-limiter-lld]] | Strategy (token bucket/sliding window), Factory |
| [[logger-framework]] | Chain of Responsibility (log levels/appenders), Singleton/factory, Strategy (formatters), Observer (sinks) |
| [[pub-sub-system]] | Observer, Mediator (broker), Strategy (delivery/retry) |
| [[shopping-cart]] | Strategy (discounts, payments), Builder (orders), State (order lifecycle), Observer |
| [[file-system]] | Composite (files/dirs), Visitor (operations), Iterator |
| [[task-scheduler-lld]] | Command (tasks), Strategy (scheduling policy), Producer–Consumer |

## Golden rules

1. **Name the force first:** "the pricing rule varies" → Strategy. Never "let me use a Strategy" without the reason.
2. **Prefer composition** (Strategy, Decorator, State) over inheritance-heavy patterns unless a framework hook is the goal.
3. **Count the cost:** each pattern adds classes and indirection; justify it by expected change.
4. **Lambdas and enums** are lightweight implementations of Strategy, Command and State in modern Java.
5. **Spring already implements many** (Singleton beans, Proxy via AOP, Template via `JdbcTemplate`, Observer via events, Factory via `BeanFactory`) — mention it.
