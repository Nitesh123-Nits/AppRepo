---
id: uml-class-diagrams
title: UML Class & Sequence Diagrams for Interviews
summary: The relationships (association, aggregation, composition, dependency, inheritance, realization), multiplicity, and sequence diagrams — just enough to communicate a design.
---
You don't need full UML in interviews — you need to communicate **classes, responsibilities and relationships** quickly and unambiguously.

## A class box

```mermaid
classDiagram
  class ParkingSpot {
    -String id
    -SpotSize size
    -Vehicle vehicle
    +boolean isFree()
    +void assign(Vehicle v)
    +Vehicle release()
  }
```

`-` private, `+` public, `#` protected, `~` package. Write only the important fields and methods.

## Relationships

```mermaid
classDiagram
  Vehicle <|-- Car : inheritance
  PricingStrategy <|.. HourlyPricing : realization
  ParkingLot "1" *-- "1..*" Floor : composition
  Floor "1" o-- "0..*" DisplayBoard : aggregation
  Ticket "1" --> "1" ParkingSpot : association
  ParkingService ..> PaymentGateway : dependency
```

| Relationship | Meaning | Lifecycle | Java shape |
|---|---|---|---|
| **Inheritance** (`<|--`) | is-a | — | `class Car extends Vehicle` |
| **Realization** (`<|..`) | implements a contract | — | `class HourlyPricing implements PricingStrategy` |
| **Composition** (`*--`) | whole owns parts; parts die with the whole | Bound | Floor created and held only by ParkingLot |
| **Aggregation** (`o--`) | whole has parts that can exist independently | Independent | Team has Players; players exist without the team |
| **Association** (`-->`) | uses/knows a long-lived reference | Independent | `Ticket` holds a `ParkingSpot` |
| **Dependency** (`..>`) | uses temporarily (parameter, local) | — | `pay(PaymentGateway g)` |

**Multiplicity:** `1`, `0..1`, `0..*` (or `*`), `1..*`.

> [!TIP] When unsure between aggregation and composition, ask: "if the whole is deleted, should the part be deleted too?" Yes → composition.

## Sequence diagrams

Show **how objects collaborate over time** for a use case. Great for the main flow of your design.

```mermaid
sequenceDiagram
  actor U as Driver
  participant G as EntryGate
  participant S as ParkingService
  participant A as SpotAssignmentStrategy
  participant R as SpotRepository
  U->>G: arrive(vehicle)
  G->>S: park(vehicle)
  S->>A: findSpot(vehicle.type)
  A->>R: freeSpots(size)
  R-->>A: spots
  A-->>S: spot
  S->>S: spot.assign(vehicle), create Ticket
  S-->>G: ticket
  G-->>U: print ticket
```

## Interview workflow

1. Draw **entities with key fields** first.
2. Add **relationships + multiplicities**.
3. Add **interfaces** at variation points (strategies, repositories, gateways).
4. Draw **one sequence diagram** for the most important flow.
5. Keep it updated as the design evolves; refer to it while coding.
