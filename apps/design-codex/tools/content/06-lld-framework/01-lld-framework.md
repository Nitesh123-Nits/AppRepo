---
id: lld-framework
title: The LLD / Machine-Coding Interview Framework
summary: A step-by-step method for object-oriented design rounds — from requirements to class diagram to working, extensible Java code.
---
Low-level design (LLD) rounds come in two flavours:

- **Object-oriented design discussion (45–60 min):** design classes, relationships and key methods on a whiteboard; write code for the core flows.
- **Machine coding (60–120 min, common at Flipkart, Swiggy, PhonePe, Uber, Razorpay, Atlassian):** write a **working, runnable** solution with clean structure, demoed from a `main` or tests. No DB or UI — in-memory storage.

Both reward the same thing: **clean modelling, correct behaviour, extensibility, and readable code**.

## The framework

```mermaid
flowchart TB
  A[1. Clarify requirements & scope] --> B[2. Identify actors & use cases]
  B --> C[3. Find entities, attributes, relationships]
  C --> D[4. Define interfaces & class diagram]
  D --> E[5. Apply patterns where they solve a real problem]
  E --> F[6. Write code: models → services → main flow]
  F --> G[7. Handle edge cases, concurrency, errors]
  G --> H[8. Demo, test, discuss extensions]
```

| Step | 45-min round | 90-min machine coding |
|---|---|---|
| Requirements & use cases | 5 min | 5–10 min |
| Entities + class diagram | 10 min | 10 min |
| Code | 20–25 min | 50–60 min |
| Edge cases, concurrency, extensions | 5–10 min | 10–15 min (incl. demo) |

## Step 1 — Clarify requirements

Turn "design a parking lot" into a precise list:
- **Core features** (must have): park, unpark, compute fee, show availability.
- **Variations** that change the model: multiple floors? vehicle types and spot sizes? pricing rules? payments? multiple entry gates (concurrency)?
- **Out of scope:** UI, persistence, authentication (unless asked).
- Write the agreed list down; it's your acceptance checklist.

## Step 2 — Actors and use cases

- **Actors:** who uses it (Customer, Admin, Attendant, System/scheduler).
- **Use cases** as verbs: `parkVehicle`, `exitVehicle`, `addFloor`, `payTicket`. These become service methods.

## Step 3 — Entities and relationships

Noun extraction from the requirements gives candidate classes; keep those with **state or behaviour**.

- Entities (have identity): `ParkingLot`, `Floor`, `Spot`, `Vehicle`, `Ticket`.
- Value objects (immutable, compared by value): `Money`, `TimeRange`, `Location`.
- Enums for fixed sets: `VehicleType`, `SpotSize`, `TicketStatus`.
- Relationships: composition (Lot ◆— Floor ◆— Spot), association (Ticket → Spot, Vehicle), inheritance only for genuine "is-a" with substitutable behaviour.

## Step 4 — Interfaces and the class diagram

Define behaviour behind **interfaces** where variation is likely (pricing, spot assignment, payment, notification). Draw the diagram with multiplicities. See [[uml-class-diagrams]].

## Step 5 — Patterns (only where they earn their place)

| Variation point | Pattern |
|---|---|
| Interchangeable algorithms (pricing, splitting, assignment) | Strategy |
| Object behaviour depends on its state (vending machine, elevator, order) | State |
| Notify many listeners (display boards, subscribers) | Observer |
| Creating families/variants of objects | Factory / Abstract factory |
| Complex construction with many optional fields | Builder |
| Undo/redo, queued operations | Command |
| Processing pipeline / approval chain (ATM dispenser, middleware) | Chain of responsibility |
| One shared instance (config, ID generator) | Singleton (prefer DI) |

Saying *"I'll use Strategy for pricing so we can add weekend pricing without touching the parking flow"* scores far better than naming patterns for their own sake. Full guide in [[pattern-picker]].

## Step 6 — Write the code

Recommended package layout (mirrors layered Spring code, just in-memory):

```text
com.example.parking
├── model/        Vehicle, Spot, Ticket, enums (data + invariants)
├── strategy/     PricingStrategy, SpotAssignmentStrategy (+ impls)
├── repository/   InMemorySpotRepository (ConcurrentHashMap)
├── service/      ParkingService (use cases orchestrating models + strategies)
├── exception/    SpotNotAvailableException, InvalidTicketException
└── Main / tests  demo of the flows
```

Coding rules that interviewers check:
- **Model first, then services, then the demo.** Get one end-to-end flow working early, then extend.
- Meaningful names, small methods, no God class.
- Encapsulation: private fields, behaviour on the object that owns the data (`spot.assign(vehicle)` rather than setting fields from outside).
- Program to interfaces; inject dependencies through constructors.
- Immutable value objects (`record`), `enum`s with behaviour where useful.
- Custom exceptions for business errors; validate inputs.
- In-memory repositories behind interfaces (easy to swap for a DB later).

## Step 7 — Edge cases and concurrency

- Invalid input, not found, duplicates, capacity full, double operations (exit twice).
- **Concurrency:** two gates assigning the same spot, two users booking the same seat, concurrent balance updates. Use `ConcurrentHashMap`, atomic operations, fine-grained locks, or `synchronized` on the contended object — and explain the choice. See [[lld-concurrency]].
- Time: inject a `Clock` so fee logic is testable.

## Step 8 — Demo and extensions

Show a `main` with the scenarios (or JUnit tests), then discuss how the design absorbs new requirements: "add EV charging spots → new `SpotType` + assignment rule, no change to `ParkingService`." That demonstrates **Open/Closed** in practice.

## What interviewers evaluate

| Area | Looks for |
|---|---|
| Requirements | Asked the right questions; scoped sensibly |
| Modelling | Right entities and relationships; responsibilities in the right classes |
| Code quality | Readable, cohesive, no duplication, proper naming, SOLID |
| Extensibility | New features need new classes, not edits everywhere |
| Correctness | Working code, edge cases handled, concurrency considered |
| Communication | Explains trade-offs; takes hints |

> [!WARN] Common failures: jumping into code without a model; one giant class with all logic; inheritance hierarchies that should be strategies/composition; ignoring concurrency when the problem obviously has it (bookings, parking gates); unfinished code because time went into over-engineering. **Working + clean beats clever + incomplete.**
