title: LLD Problems: Booking, Commerce and Mobility
blurb: Parking lot, elevator, BookMyShow, Splitwise, library, shopping cart, food delivery, cab booking, payment gateway, ATM, hotel and movie booking, each answered with the full LLD framework.
group: Machine Coding Problems

> [!NOTE] Every problem follows the [[lld-framework|LLD framework]]: clarify → requirements → use cases → entities → relationships → class diagram → patterns (with why) → main flow → code → concurrency → edge cases → extensibility → how to present it. Read one end to end, then practise saying the first ten minutes out loud.

## Design a Parking Lot
id: lld-parking-lot
level: Medium
time: 45
type: design
tags: lld, parking lot, strategy, factory, concurrency, observer
compile: yes
related: strategy-pattern, singleton-pattern, lld-framework, hld-ticket-booking-system

### Quick
A `ParkingLot` is **composed of** `Floor`s, each composed of `Spot`s of different sizes. A `Vehicle`'s type maps to a compatible spot type. At the entry gate an **`AllocationStrategy`** picks a free spot and the lot issues a `Ticket`; at exit a **`FeeStrategy`** prices the stay and the spot is freed. The critical correctness rule is that two gates must never assign the same spot, so claiming a spot is an atomic compare-and-set.

### Problem
Design the software for a multi-storey parking lot: cars, bikes and trucks enter through several gates, get a ticket for a suitable spot, and pay when they leave based on how long they stayed. The attendant display shows how many spots of each type are free on each floor.

### Clarifying questions
- How many floors and entry/exit gates? *Several of each, operating at the same time.*
- Which vehicle types, and can a small vehicle use a bigger spot? *Bike, car, truck. Let's say exact fit first, larger spot as fallback.*
- How is the fee calculated? *Hourly rate per vehicle type, first hour charged in full.*
- Do we integrate a payment gateway? *No, just calculate the amount.*
- Reservations, EV charging, monthly passes? *Out of scope now, but keep the design open for them.*

### Requirements
**Functional**
- Park a vehicle: find a compatible free spot and issue a ticket with entry time.
- Unpark: compute the fee from the ticket, free the spot.
- Show free spot counts per floor and spot type.
- Admin can add floors and spots.

**Non-functional**
- Several gates work concurrently; a spot must never be double-assigned.
- Easy to add vehicle types, pricing rules and allocation rules.
- Allocation should be fast even with thousands of spots.

**Out of scope**: payment processing, reservations, licence-plate cameras.

### Use cases
| Actor | Use case |
|---|---|
| Driver | Enter, receive ticket |
| Driver | Exit, pay fee |
| Attendant | View free spots per floor/type |
| Admin | Add floor / spots, change rates |

### Entities
| Class | Responsibility |
|---|---|
| `ParkingLot` | Entry point (facade): park, unpark, availability |
| `Floor` | Holds spots of one level, keeps free-spot indexes |
| `Spot` | One space with a `SpotType`; atomically occupied or free |
| `Vehicle` | Plate and `VehicleType` (value object) |
| `Ticket` | Issued on entry: vehicle, spot, entry time |
| `AllocationStrategy` | Chooses a spot for a vehicle (nearest, lowest floor…) |
| `FeeStrategy` | Computes the fee for a ticket and exit time |
| `VehicleType`, `SpotType` | Enums; mapping from vehicle to compatible spot sizes |

### Relationships
- `ParkingLot` **is composed of** `Floor`s, and each `Floor` **is composed of** `Spot`s: spots don't exist outside their floor (filled diamond).
- `Ticket` **is associated with** one `Spot` and one `Vehicle`: it references them but doesn't own them.
- `ParkingLot` **depends on** the `AllocationStrategy` and `FeeStrategy` interfaces (injected), not on concrete classes.
- `HourlyFee` and `NearestFirstAllocation` **realise** (implement) those interfaces.

### Class diagram
```mermaid
classDiagram
    class ParkingLot { -List~Floor~ floors -Map~String,Ticket~ active +park(Vehicle) Ticket +unpark(String ticketId, Instant exit) long +freeCount(SpotType) int }
    class Floor { -int number -Map~SpotType,Queue~Spot~~ free +claim(SpotType) Optional~Spot~ +release(Spot) }
    class Spot { -String id -SpotType type -AtomicReference~Vehicle~ parked +tryOccupy(Vehicle) boolean +release() }
    class Vehicle { <<record>> +String plate +VehicleType type }
    class Ticket { <<record>> +String id +Vehicle vehicle +Spot spot +Floor floor +Instant entry }
    class AllocationStrategy { <<interface>> +allocate(List~Floor~, VehicleType) Optional~Allocation~ }
    class FeeStrategy { <<interface>> +fee(Ticket, Instant exit) long }
    class NearestFirstAllocation
    class HourlyFee
    ParkingLot "1" *-- "1..*" Floor
    Floor "1" *-- "*" Spot
    ParkingLot --> AllocationStrategy
    ParkingLot --> FeeStrategy
    AllocationStrategy <|.. NearestFirstAllocation
    FeeStrategy <|.. HourlyFee
    Ticket --> Spot
    Ticket --> Vehicle
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `AllocationStrategy`, `FeeStrategy` | Pricing and allocation are the two things most likely to change (weekend rates, EV pricing, "fill lower floors first"). New rules become new classes; `ParkingLot` never changes. Without it, `park()` and `unpark()` grow `if/else` blocks per rule. |
| **Facade** | `ParkingLot` | Gates call one simple API (`park`, `unpark`) instead of coordinating floors, spots, strategies and tickets themselves. |
| **Factory** (simple) | Creating spots/vehicles from admin input | Keeps the mapping from input type to class in one place. |
| **Observer** (extension) | Display boards | Boards subscribe to spot-freed/occupied events and update counts without the lot knowing about displays. |
| **Singleton** (via DI, not hand-written) | One `ParkingLot` per building | One instance managed by the container keeps it testable; a static singleton would hide dependencies. |

### Main flow
```mermaid
sequenceDiagram
    participant G as EntryGate
    participant L as ParkingLot
    participant A as AllocationStrategy
    participant F as Floor
    participant S as Spot
    G->>L: park(vehicle)
    L->>A: allocate(floors, vehicle.type)
    A->>F: claim(compatible spot type)
    F->>S: tryOccupy(vehicle) [CAS]
    S-->>F: true
    F-->>A: spot
    A-->>L: allocation(floor, spot)
    L-->>G: Ticket(id, spot, entryTime)
    Note over G,L: At exit: unpark(ticketId) → FeeStrategy.fee() → floor.release(spot)
```

### Code
```java
enum VehicleType { BIKE, CAR, TRUCK }
enum SpotType {
    SMALL, MEDIUM, LARGE;
    static List<SpotType> compatible(VehicleType v) {               // exact fit first, then bigger spots
        return switch (v) { case BIKE -> List.of(SMALL, MEDIUM, LARGE); case CAR -> List.of(MEDIUM, LARGE); case TRUCK -> List.of(LARGE); };
    }
}
record Vehicle(String plate, VehicleType type) {}
final class Spot {
    final String id; final SpotType type;
    private final AtomicReference<Vehicle> parked = new AtomicReference<>();
    Spot(String id, SpotType type) { this.id = id; this.type = type; }
    boolean tryOccupy(Vehicle v) { return parked.compareAndSet(null, v); }   // atomic: only one gate can win
    void release() { parked.set(null); }
    boolean isFree() { return parked.get() == null; }
}
final class Floor {
    final int number;
    private final Map<SpotType, ConcurrentLinkedQueue<Spot>> free = new EnumMap<>(SpotType.class);
    Floor(int number, List<Spot> spots) {
        this.number = number;
        for (SpotType t : SpotType.values()) free.put(t, new ConcurrentLinkedQueue<>());
        spots.forEach(s -> free.get(s.type).add(s));
    }
    Optional<Spot> claim(SpotType type, Vehicle v) {
        Spot s;
        while ((s = free.get(type).poll()) != null) if (s.tryOccupy(v)) return Optional.of(s);   // O(1) per attempt
        return Optional.empty();
    }
    void release(Spot s) { s.release(); free.get(s.type).add(s); }
    int freeCount(SpotType t) { return free.get(t).size(); }
}
record Ticket(String id, Vehicle vehicle, Floor floor, Spot spot, Instant entry) {}
record Allocation(Floor floor, Spot spot) {}
interface AllocationStrategy { Optional<Allocation> allocate(List<Floor> floors, Vehicle v); }
final class NearestFirstAllocation implements AllocationStrategy {   // lowest floor, smallest compatible spot
    public Optional<Allocation> allocate(List<Floor> floors, Vehicle v) {
        for (SpotType t : SpotType.compatible(v.type()))
            for (Floor f : floors) {
                Optional<Spot> s = f.claim(t, v);
                if (s.isPresent()) return Optional.of(new Allocation(f, s.get()));
            }
        return Optional.empty();
    }
}
interface FeeStrategy { long fee(Ticket t, Instant exit); }
final class HourlyFee implements FeeStrategy {
    private final Map<VehicleType, Long> perHourPaise;
    HourlyFee(Map<VehicleType, Long> perHourPaise) { this.perHourPaise = Map.copyOf(perHourPaise); }
    public long fee(Ticket t, Instant exit) {
        long minutes = Duration.between(t.entry(), exit).toMinutes();
        long hours = Math.max(1, (minutes + 59) / 60);                // round up, minimum one hour
        return hours * perHourPaise.get(t.vehicle().type());
    }
}
class LotFullException extends RuntimeException { LotFullException(String m) { super(m); } }
final class ParkingLot {
    private final List<Floor> floors; private final AllocationStrategy allocation; private final FeeStrategy fees; private final Clock clock;
    private final Map<String, Ticket> active = new ConcurrentHashMap<>();
    ParkingLot(List<Floor> floors, AllocationStrategy allocation, FeeStrategy fees, Clock clock) {
        this.floors = List.copyOf(floors); this.allocation = allocation; this.fees = fees; this.clock = clock;
    }
    Ticket park(Vehicle v) {
        Allocation a = allocation.allocate(floors, v).orElseThrow(() -> new LotFullException("no spot for " + v.type()));
        Ticket t = new Ticket(UUID.randomUUID().toString(), v, a.floor(), a.spot(), clock.instant());
        active.put(t.id(), t);
        return t;
    }
    long unpark(String ticketId) {
        Ticket t = active.remove(ticketId);                          // remove first: a ticket can't be used twice
        if (t == null) throw new IllegalArgumentException("unknown or already used ticket " + ticketId);
        t.floor().release(t.spot());
        return fees.fee(t, clock.instant());
    }
    int freeCount(SpotType type) { return floors.stream().mapToInt(f -> f.freeCount(type)).sum(); }
}
```

### Concurrency
- **Shared state**: spots (claimed by several gates), the free-spot queues, and the active-ticket map.
- A spot is claimed with `AtomicReference.compareAndSet(null, vehicle)`: if two gates race for the same spot, exactly one CAS succeeds; the other keeps polling for the next spot. No global lock, so gates don't block each other.
- Free spots live in a `ConcurrentLinkedQueue` per type per floor, so allocation is `O(1)` instead of scanning thousands of spots.
- `active.remove(ticketId)` is atomic, so the same ticket can't be used at two exits.
- If this became a distributed system with a database, the same idea becomes a conditional update: `UPDATE spot SET vehicle = ? WHERE id = ? AND vehicle IS NULL`.

### Edge cases
- Lot full for that vehicle type → `LotFullException` (gate shows "Full").
- Lost ticket → look up by plate, charge the daily maximum.
- Exit within a few minutes → still the minimum one-hour charge (or a grace period rule as a new `FeeStrategy`).
- Truck arrives when only small spots are free → rejected; bikes can fall back to bigger spots.
- Clock changes → inject `Clock` and use `Instant`, never local wall-clock time.

### Extensibility
- **EV charging**: add `SpotType.EV` with a charger, and a `ChargingFee` decorator that adds energy cost on top of the parking fee.
- **Weekend or peak pricing**: a new `FeeStrategy` (or a rule list applied in order).
- **Reservations**: a `Reservation` entity that claims a spot for a time window; allocation skips reserved spots.
- **Display boards**: an `Observer` notified on claim/release.
- **Multiple lots**: spot inventory moves to a database; the same classes sit behind repository interfaces.

### How to present it in the interview
1. **0–5 min**: ask the clarifying questions above and write requirements and non-goals.
2. **5–12 min**: list entities, draw the class diagram with composition (lot → floors → spots) and the two strategy interfaces. Explain why pricing and allocation are strategies.
3. **12–35 min**: code enums and `Vehicle`, `Spot` with the CAS claim, `Floor` with free queues, the two strategies, then `ParkingLot.park/unpark`.
4. **35–45 min**: explain the race on spots and how CAS solves it, list edge cases, and show how EV charging plugs in without editing existing classes.

### Follow-ups
- How do you show live free counts per floor? Keep counters per floor and type (`LongAdder`) updated on claim/release, or have display boards observe events.
- How would you support multiple buildings? Spot inventory in a database with conditional updates, a lot-level service per building, and the HLD becomes a booking system.
- How do you test the fee logic? A fixed `Clock` and tickets with known entry times; each `FeeStrategy` is unit-tested alone.

## Design an Elevator System
id: lld-elevator-system
level: Hard
time: 45
type: design
tags: lld, elevator, scheduling, strategy, state, look algorithm
compile: yes
related: strategy-pattern, state-pattern, lld-framework

### Quick
An `ElevatorController` receives **hall calls** (floor + direction) and assigns each to an `Elevator` using a **`DispatchStrategy`** (nearest car that's idle or already moving towards the caller). Each elevator keeps two sorted sets of stops (above and below its current floor) and moves using the **LOOK algorithm**: keep going in one direction while stops remain, then reverse. Car calls (buttons inside the car) go straight to that car's stop sets.

### Problem
Design the control software for a building with N floors and M elevators. People press up/down buttons on a floor (hall calls) or a floor number inside the car (car calls). The system should serve requests efficiently and safely.

### Clarifying questions
- How many elevators and floors? *Say 4 elevators, 20 floors; the design should not depend on it.*
- Do we simulate time? *Yes, a `tick()` moves each car one floor; doors open at stops.*
- Capacity, emergency stop, maintenance mode? *Mention maintenance and emergency; capacity is optional.*
- What does "efficient" mean? *Minimise waiting time; don't send a car that's moving away from the caller.*

### Requirements
**Functional**
- Accept hall calls (floor, direction) and car calls (car, floor).
- Assign hall calls to the best car; serve stops in an efficient order.
- Open doors at stops; report each car's floor and direction.
- Support maintenance mode (car takes no new calls).

**Non-functional**
- Pluggable dispatch algorithm (nearest car, zoning, energy saving).
- Thread-safe: buttons are pressed while cars move.
- No starvation: every request is eventually served.

### Use cases
| Actor | Use case |
|---|---|
| Passenger | Press hall button (up/down) |
| Passenger | Press floor button inside car |
| System | Move cars, open doors at stops |
| Technician | Put a car into maintenance |

### Entities
| Class | Responsibility |
|---|---|
| `ElevatorController` | Receives hall calls, picks a car through the strategy, drives `tick()` |
| `Elevator` | Current floor, direction, state, pending stops; moves one floor per tick |
| `DispatchStrategy` | Scores cars for a hall call and picks one |
| `Direction` | UP, DOWN, IDLE |
| `ElevatorState` | MOVING, DOORS_OPEN, IDLE, MAINTENANCE |
| `HallCall` | Floor + requested direction (value object) |

### Relationships
- `ElevatorController` **aggregates** `Elevator`s (cars exist physically; the controller coordinates them).
- `ElevatorController` **depends on** `DispatchStrategy`; concrete strategies **implement** it.
- `Elevator` **has** its stop sets (composition: internal data).

### Class diagram
```mermaid
classDiagram
    class ElevatorController { -List~Elevator~ cars -DispatchStrategy strategy +hallCall(int floor, Direction d) +carCall(int carId, int floor) +tick() }
    class Elevator { -int id -int floor -Direction dir -ElevatorState state -TreeSet~Integer~ up -TreeSet~Integer~ down +addStop(int) +step() +canServe() boolean }
    class DispatchStrategy { <<interface>> +choose(List~Elevator~, int floor, Direction d) Elevator }
    class NearestSuitableCar
    class Direction { <<enumeration>> UP DOWN IDLE }
    class ElevatorState { <<enumeration>> IDLE MOVING DOORS_OPEN MAINTENANCE }
    ElevatorController o-- "1..*" Elevator
    ElevatorController --> DispatchStrategy
    DispatchStrategy <|.. NearestSuitableCar
    Elevator --> Direction
    Elevator --> ElevatorState
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `DispatchStrategy` | Buildings use different policies (nearest car, zone-based, peak-hour lobby priority). Swapping the algorithm must not touch the controller or cars. |
| **State** (or enum states) | `ElevatorState` | What a car may do depends on its state: a car in MAINTENANCE refuses calls; with DOORS_OPEN it must not move. Explicit states make these rules checkable. |
| **Observer** (extension) | Floor displays, logging | Displays subscribe to floor-change events. |
| **Command** (optional) | Requests as objects | Hall/car calls can be queued, logged and replayed for testing. |

### Main flow
```mermaid
sequenceDiagram
    participant P as Passenger (floor 7, UP)
    participant C as ElevatorController
    participant S as DispatchStrategy
    participant E as Elevator 2
    P->>C: hallCall(7, UP)
    C->>S: choose(cars, 7, UP)
    S-->>C: elevator 2 (idle at floor 4)
    C->>E: addStop(7)
    loop every tick
        C->>E: step()
        E-->>C: floor 5, 6, 7 (doors open)
    end
    P->>E: carCall(15)
    E->>E: addStop(15), continue UP
```

### Code
```java
enum Direction { UP, DOWN, IDLE }
enum ElevatorState { IDLE, MOVING, DOORS_OPEN, MAINTENANCE }
final class Elevator {
    final int id; private int floor; private Direction dir = Direction.IDLE; private ElevatorState state = ElevatorState.IDLE;
    private final TreeSet<Integer> up = new TreeSet<>(), down = new TreeSet<>();
    final List<String> log = new ArrayList<>();
    Elevator(int id, int startFloor) { this.id = id; this.floor = startFloor; }
    synchronized int floor() { return floor; }
    synchronized Direction direction() { return dir; }
    synchronized boolean canServe() { return state != ElevatorState.MAINTENANCE; }
    synchronized void setMaintenance(boolean on) { state = on ? ElevatorState.MAINTENANCE : ElevatorState.IDLE; }
    synchronized void addStop(int f) {
        if (!canServe()) throw new IllegalStateException("elevator " + id + " is in maintenance");
        if (f > floor) up.add(f); else if (f < floor) down.add(f); else openDoors();
    }
    synchronized void step() {                                     // LOOK: keep direction while stops remain
        if (state == ElevatorState.MAINTENANCE) return;
        if (state == ElevatorState.DOORS_OPEN) state = ElevatorState.IDLE;    // doors close on the next tick
        if (dir != Direction.DOWN && !up.isEmpty()) move(Direction.UP, up);
        else if (!down.isEmpty()) move(Direction.DOWN, down);
        else if (!up.isEmpty()) move(Direction.UP, up);
        else { dir = Direction.IDLE; state = ElevatorState.IDLE; }
    }
    private void move(Direction d, TreeSet<Integer> stops) {
        dir = d; state = ElevatorState.MOVING;
        floor += d == Direction.UP ? 1 : -1;
        if (stops.remove(floor)) openDoors();
    }
    private void openDoors() { state = ElevatorState.DOORS_OPEN; log.add("car " + id + " opens at " + floor); }
}
interface DispatchStrategy { Elevator choose(List<Elevator> cars, int floor, Direction d); }
final class NearestSuitableCar implements DispatchStrategy {
    public Elevator choose(List<Elevator> cars, int floor, Direction d) {
        return cars.stream().filter(Elevator::canServe)
                .min(Comparator.comparingInt(e -> cost(e, floor, d)))
                .orElseThrow(() -> new IllegalStateException("no elevator available"));
    }
    private int cost(Elevator e, int floor, Direction d) {
        int dist = Math.abs(e.floor() - floor);
        Direction cur = e.direction();
        boolean onTheWay = (cur == Direction.UP && d == Direction.UP && e.floor() <= floor)
                        || (cur == Direction.DOWN && d == Direction.DOWN && e.floor() >= floor);
        return cur == Direction.IDLE || onTheWay ? dist : dist + 100;    // penalise cars moving away
    }
}
final class ElevatorController {
    private final List<Elevator> cars; private final DispatchStrategy strategy;
    ElevatorController(List<Elevator> cars, DispatchStrategy strategy) { this.cars = List.copyOf(cars); this.strategy = strategy; }
    Elevator hallCall(int floor, Direction d) { Elevator e = strategy.choose(cars, floor, d); e.addStop(floor); return e; }
    void carCall(int carId, int floor) { cars.get(carId).addStop(floor); }
    void tick() { cars.forEach(Elevator::step); }
}
```

### Concurrency
- Button presses arrive on many threads while a scheduler thread calls `tick()`. Each `Elevator`'s methods are `synchronized`, so stop sets and floor are always consistent for that car; different cars don't block each other.
- The dispatch decision reads several cars without a global lock, so it may pick a slightly stale "best" car. That's acceptable (worst case a slightly longer wait) and avoids freezing the whole system on every call.
- In a real building, controller logic runs on one event loop thread per controller, which removes most locking.

### Edge cases
- Call on the floor where an idle car already is → open doors immediately.
- All cars in maintenance → reject or queue the call and alert.
- Car call for the current floor while moving away → becomes a stop on the return trip.
- Starvation: LOOK guarantees each direction is eventually served because the car reverses only when no stops remain ahead.
- Emergency (fire) mode → all cars go to the ground floor and ignore calls (a special state).

### Extensibility
- **Zoning** (cars 1–2 serve floors 1–10): a new `DispatchStrategy`.
- **Capacity / weight sensor**: add load to `Elevator`; a full car skips hall calls.
- **Destination dispatch** (passenger enters destination in the lobby): requests carry source and destination; a new strategy groups passengers.
- **VIP / service elevator**: a flag that the strategy respects.

### How to present it in the interview
1. **Requirements**: hall vs car calls, number of cars, time simulation, maintenance.
2. **Entities and diagram**: controller, elevator, strategy, enums. Explain why dispatch is a strategy.
3. **Algorithm**: explain LOOK with two sorted sets; it's the heart of the question.
4. **Code**: `Elevator.step()`, the cost function, `hallCall()`.
5. **Wrap-up**: concurrency per car, starvation, maintenance and emergency modes.

### Follow-ups
- Why two `TreeSet`s instead of one queue? A FIFO queue makes the car zig-zag between floors in request order; sorted sets let it sweep efficiently in one direction.
- How would you minimise energy use? A strategy that prefers already-moving cars and parks idle cars at predicted demand floors (lobby in the morning).
- How do you test it? Deterministic ticks: create cars, issue calls, call `tick()` N times, assert floors and door-open logs.

## Design BookMyShow (movie ticketing platform)
id: lld-bookmyshow
level: Hard
time: 50
type: design
tags: lld, bookmyshow, seat booking, concurrency, seat hold, state, strategy
compile: yes
related: hld-ticket-booking-system, lld-movie-ticket-booking, state-pattern

### Quick
Model `City → Theatre → Screen → Seat`, a `Movie`, and a `Show` (movie + screen + time) that owns a `ShowSeat` per physical seat with status **AVAILABLE → HELD → BOOKED**. Booking is two-phase: **hold** the chosen seats atomically for a few minutes (all or nothing), take payment, then **confirm**; expired holds are released. The hard part is concurrency: two users must never book the same seat, which is solved by locking per show (or conditional updates in a database).

### Problem
Users browse movies playing in their city, pick a show, select seats on a seat map, pay, and receive a booking. Many users try to book popular shows at the same moment.

### Clarifying questions
- Scope: browsing, booking, payment, cancellation? *Browse shows, select seats, book with payment, cancel.*
- Seat categories and pricing? *Yes: silver, gold, recliner with different prices; weekend pricing may differ.*
- How long can a user hold seats while paying? *Say 10 minutes.*
- Can a booking be partially confirmed? *No: all selected seats or none.*

### Requirements
**Functional**
- List cities, theatres, movies and shows; show the seat map with availability.
- Hold selected seats for a limited time; confirm after successful payment.
- Calculate price by seat category (and show-level rules).
- Cancel a booking and release seats.

**Non-functional**
- No double booking under heavy concurrency.
- Holds expire automatically so abandoned carts free seats.
- Pricing and payment methods are pluggable.

### Use cases
| Actor | Use case |
|---|---|
| Customer | Search shows by city/movie/date |
| Customer | Select seats → hold → pay → booking confirmed |
| Customer | Cancel booking |
| Theatre admin | Add screens, seat layouts, shows |

### Entities
| Class | Responsibility |
|---|---|
| `Movie` | Title, duration, language |
| `Theatre`, `Screen`, `Seat` | Physical layout: a screen has seats with a `SeatCategory` |
| `Show` | One screening: movie, screen, start time; owns the `ShowSeat`s |
| `ShowSeat` | Seat state for one show: AVAILABLE / HELD / BOOKED, holder, hold expiry |
| `Booking` | User, show, seats, amount, status (PENDING, CONFIRMED, CANCELLED) |
| `PricingStrategy` | Price per seat for a show |
| `PaymentGateway` | Charges the user (interface) |
| `BookingService` | Orchestrates hold → pay → confirm, cancellation |

### Relationships
- `Theatre` **composed of** `Screen`s; `Screen` **composed of** `Seat`s (physical layout).
- `Show` **associated with** one `Movie` and one `Screen`; it **is composed of** `ShowSeat`s (state per seat exists only for that show).
- `Booking` **associated with** one `Show` and several `ShowSeat`s.
- `BookingService` **depends on** `PricingStrategy` and `PaymentGateway` interfaces.

### Class diagram
```mermaid
classDiagram
    class Theatre { -String id -String city +screens() List~Screen~ }
    class Screen { -String id -List~Seat~ seats }
    class Seat { <<record>> +String id +SeatCategory category }
    class Movie { <<record>> +String id +String title +int minutes }
    class Show { -String id -Movie movie -Screen screen -Instant start -Map~String,ShowSeat~ seats +hold(ids, user, until) +confirm(ids, user) +release(ids, user) }
    class ShowSeat { -Seat seat -SeatStatus status -String heldBy -Instant holdUntil }
    class Booking { -String id -String user -Show show -List~String~ seatIds -long amount -BookingStatus status }
    class BookingService { +hold(showId, seatIds, user) Booking +pay(bookingId) Booking +cancel(bookingId) }
    class PricingStrategy { <<interface>> +price(Show, Seat) long }
    class PaymentGateway { <<interface>> +charge(user, amount) boolean }
    Theatre "1" *-- "*" Screen
    Screen "1" *-- "*" Seat
    Show --> Movie
    Show --> Screen
    Show "1" *-- "*" ShowSeat
    ShowSeat --> Seat
    Booking --> Show
    BookingService --> PricingStrategy
    BookingService --> PaymentGateway
    BookingService ..> Booking
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **State** (enum with transitions) | `SeatStatus`, `BookingStatus` | Seats move AVAILABLE → HELD → BOOKED and back on expiry/cancel; bookings PENDING → CONFIRMED/CANCELLED. Explicit transitions prevent illegal moves like BOOKED → HELD. |
| **Strategy** | `PricingStrategy` | Prices vary by category, weekday/weekend, offers. New rules shouldn't touch booking logic. |
| **Adapter** | `PaymentGateway` implementations | Each payment provider's SDK is wrapped behind one interface. |
| **Facade** | `BookingService` | The app calls `hold`, `pay`, `cancel`; it hides shows, seats, pricing and payment. |
| **Observer** (extension) | Notifications | Booking confirmed → email/SMS/ticket generation listeners. |

### Main flow
```mermaid
sequenceDiagram
    participant U as User
    participant B as BookingService
    participant S as Show
    participant P as PricingStrategy
    participant G as PaymentGateway
    U->>B: hold(showId, [A1, A2])
    B->>S: hold(seats, user, now + 10 min) [locked per show]
    S-->>B: ok (all seats HELD)
    B->>P: price each seat
    B-->>U: Booking PENDING, amount
    U->>B: pay(bookingId)
    B->>G: charge(user, amount)
    G-->>B: success
    B->>S: confirm(seats, user)
    S-->>B: seats BOOKED
    B-->>U: Booking CONFIRMED
```

### Code
```java
enum SeatCategory { SILVER, GOLD, RECLINER }
enum SeatStatus { AVAILABLE, HELD, BOOKED }
enum BookingStatus { PENDING, CONFIRMED, CANCELLED }
record Seat(String id, SeatCategory category) {}
record Movie(String id, String title, int minutes) {}
final class ShowSeat {
    final Seat seat; SeatStatus status = SeatStatus.AVAILABLE; String heldBy; Instant holdUntil;
    ShowSeat(Seat seat) { this.seat = seat; }
    boolean isFreeAt(Instant now) { return status == SeatStatus.AVAILABLE || (status == SeatStatus.HELD && holdUntil.isBefore(now)); }
}
final class Show {
    final String id; final Movie movie; final Instant start;
    private final Map<String, ShowSeat> seats = new LinkedHashMap<>();
    Show(String id, Movie movie, Instant start, List<Seat> layout) { this.id = id; this.movie = movie; this.start = start; layout.forEach(s -> seats.put(s.id(), new ShowSeat(s))); }
    synchronized boolean hold(List<String> ids, String user, Instant now, Duration ttl) {     // all or nothing, one lock per show
        for (String id : ids) { ShowSeat s = seats.get(id); if (s == null || !s.isFreeAt(now)) return false; }
        for (String id : ids) { ShowSeat s = seats.get(id); s.status = SeatStatus.HELD; s.heldBy = user; s.holdUntil = now.plus(ttl); }
        return true;
    }
    synchronized void confirm(List<String> ids, String user, Instant now) {
        for (String id : ids) {
            ShowSeat s = seats.get(id);
            if (s.status != SeatStatus.HELD || !user.equals(s.heldBy) || s.holdUntil.isBefore(now)) throw new IllegalStateException("hold expired for seat " + id);
        }
        ids.forEach(id -> seats.get(id).status = SeatStatus.BOOKED);
    }
    synchronized void release(List<String> ids, String user) {
        for (String id : ids) { ShowSeat s = seats.get(id); if (user.equals(s.heldBy) && s.status != SeatStatus.AVAILABLE) { s.status = SeatStatus.AVAILABLE; s.heldBy = null; } }
    }
    Seat seat(String id) { return seats.get(id).seat; }
}
interface PricingStrategy { long price(Show show, Seat seat); }
final class CategoryPricing implements PricingStrategy {
    private final Map<SeatCategory, Long> base;
    CategoryPricing(Map<SeatCategory, Long> base) { this.base = Map.copyOf(base); }
    public long price(Show show, Seat seat) { return base.get(seat.category()); }
}
interface PaymentGateway { boolean charge(String user, long amountPaise); }
final class Booking {
    final String id; final String user; final Show show; final List<String> seatIds; final long amount; BookingStatus status = BookingStatus.PENDING;
    Booking(String id, String user, Show show, List<String> seatIds, long amount) { this.id = id; this.user = user; this.show = show; this.seatIds = List.copyOf(seatIds); this.amount = amount; }
}
final class BookingService {
    private static final Duration HOLD = Duration.ofMinutes(10);
    private final Map<String, Show> shows = new ConcurrentHashMap<>(); private final Map<String, Booking> bookings = new ConcurrentHashMap<>();
    private final PricingStrategy pricing; private final PaymentGateway payments; private final Clock clock;
    BookingService(PricingStrategy pricing, PaymentGateway payments, Clock clock) { this.pricing = pricing; this.payments = payments; this.clock = clock; }
    void addShow(Show s) { shows.put(s.id, s); }
    Booking hold(String showId, List<String> seatIds, String user) {
        Show show = Optional.ofNullable(shows.get(showId)).orElseThrow(() -> new NoSuchElementException("show " + showId));
        if (seatIds.isEmpty() || seatIds.size() > 10) throw new IllegalArgumentException("select 1-10 seats");
        if (!show.hold(seatIds, user, clock.instant(), HOLD)) throw new IllegalStateException("one or more seats are no longer available");
        long amount = seatIds.stream().mapToLong(id -> pricing.price(show, show.seat(id))).sum();
        Booking b = new Booking(UUID.randomUUID().toString(), user, show, seatIds, amount);
        bookings.put(b.id, b);
        return b;
    }
    Booking pay(String bookingId) {
        Booking b = bookings.get(bookingId);
        if (b == null || b.status != BookingStatus.PENDING) throw new IllegalStateException("booking not payable");
        if (!payments.charge(b.user, b.amount)) { b.show.release(b.seatIds, b.user); b.status = BookingStatus.CANCELLED; throw new IllegalStateException("payment failed"); }
        b.show.confirm(b.seatIds, b.user, clock.instant());           // throws if the hold expired: refund in real code
        b.status = BookingStatus.CONFIRMED;
        return b;
    }
    void cancel(String bookingId) {
        Booking b = bookings.get(bookingId);
        if (b == null || b.status == BookingStatus.CANCELLED) return;
        b.show.release(b.seatIds, b.user);
        b.status = BookingStatus.CANCELLED;                            // refund via payment gateway in real code
    }
}
```

### Concurrency
- **The race**: two users select A5 at the same second. `Show.hold()` is `synchronized` on the show, so checks and updates for that show happen one user at a time; the second user sees A5 as HELD and gets "no longer available". Different shows don't block each other.
- **All or nothing**: the method first checks every seat and only then marks them, so a user never ends up with half the seats held.
- **Expiry without a background job**: a HELD seat whose `holdUntil` has passed counts as free (`isFreeAt`), so abandoned holds release themselves lazily. A periodic sweeper can also reset them.
- **Payment vs expiry race**: `confirm()` re-checks the hold; if payment finished after expiry, refund and fail the booking.
- **In a database**: `UPDATE show_seat SET status='HELD', held_by=?, hold_until=? WHERE show_id=? AND seat_id IN (...) AND (status='AVAILABLE' OR hold_until < now())` and check the updated row count equals the seat count, inside one transaction (or Redis `SET NX` with TTL per seat).

### Edge cases
- User selects seats and closes the app → hold expires after 10 minutes.
- Payment succeeds but the confirm fails (hold expired) → automatic refund.
- Same user double-clicks "pay" → booking status check makes `pay` idempotent.
- Show cancelled by the theatre → bulk-cancel bookings and refund.
- Gaps rule (no single empty seat between bookings) → a `SeatSelectionValidator` chain.

### Extensibility
- Dynamic or weekend pricing → new `PricingStrategy`; offers and coupons → decorators on the price.
- New payment methods → new `PaymentGateway` adapters.
- Food add-ons → `BookingItem` lines on the booking.
- Notifications → observers on booking confirmed/cancelled.

### How to present it in the interview
1. **Requirements**: browse, hold, pay, confirm, cancel; hold timeout; no double booking.
2. **Entities**: separate the *physical* layout (Theatre/Screen/Seat) from *per-show* state (Show/ShowSeat). Interviewers look for this split.
3. **Diagram + patterns**: State for seat/booking status, Strategy for pricing, Adapter for payments.
4. **Code**: `Show.hold/confirm/release` first (the core), then `BookingService`.
5. **Concurrency deep dive**: lock per show, all-or-nothing hold, lazy expiry, DB conditional update.

### Follow-ups
- Why not lock per seat? Holding several seats needs all-or-nothing; per-seat locks need ordered acquisition to avoid deadlock. A per-show lock is simpler, and shows are independent.
- How does this scale to millions of users? Seat state in Redis or the database with conditional updates, sharded by show; a virtual waiting room for blockbuster releases (see the HLD version).
- How do you prevent bots from holding all seats? Limit seats per booking and concurrent holds per user, plus CAPTCHA at checkout.

## Design Splitwise
id: lld-splitwise
level: Medium
time: 45
type: design
tags: lld, splitwise, expense sharing, strategy, balance simplification, greedy
compile: yes
related: strategy-pattern, top-k-frequent-elements

### Quick
Users add **expenses** (who paid, how much, who shares it) to a group. A **`SplitStrategy`** turns the amount into each person's share: equal, exact amounts or percentages. A **balance sheet** keeps each user's net balance (positive = is owed, negative = owes). "Settle up" runs a **greedy simplification**: repeatedly match the biggest debtor with the biggest creditor, which keeps the number of payments small. Store money as integers (paise), never `double`.

### Problem
Friends share costs (trips, rent, dinners). The app records who paid what, shows who owes whom, and suggests the fewest payments to settle everything.

### Clarifying questions
- Split types? *Equal, exact amounts, percentage. Shares possibly later.*
- Groups and non-group expenses? *Both; balances can be per group.*
- Multiple currencies? *No, one currency.*
- Need minimal transactions? *Suggest a small set; exact minimum is NP-hard, so greedy is fine.*

### Requirements
**Functional**
- Create users and groups; add expenses with a split type.
- Show each user's balances and who owes whom.
- Simplify debts into a list of suggested payments; record a settlement.

**Non-functional**
- Exact money arithmetic (no floating point errors); shares must add up to the total.
- New split types easy to add.
- Expense history kept for audit (balances derive from it).

### Use cases
| Actor | Use case |
|---|---|
| User | Add expense (equal / exact / percent) |
| User | View balances in a group |
| User | Settle up (record a payment) |
| User | See simplified "who pays whom" |

### Entities
| Class | Responsibility |
|---|---|
| `User` | Id, name |
| `Group` | Members, expenses, its own balance sheet |
| `Expense` | Payer, amount, split type, list of `Split`s, description |
| `Split` | One user's share of an expense (value object) |
| `SplitStrategy` | Computes splits for an amount and participants |
| `BalanceSheet` | Net balance per user; simplification algorithm |
| `ExpenseService` | Validates and records expenses and settlements |

### Relationships
- `Group` **aggregates** `User`s (users exist outside the group) and **is composed of** `Expense`s.
- `Expense` **is composed of** `Split`s.
- `ExpenseService` **depends on** `SplitStrategy` implementations selected by `SplitType`.
- `Group` **has one** `BalanceSheet`.

### Class diagram
```mermaid
classDiagram
    class User { <<record>> +String id +String name }
    class Group { -String id -Set~User~ members -List~Expense~ expenses -BalanceSheet balances }
    class Expense { <<record>> +String id +String paidBy +long amount +SplitType type +List~Split~ splits }
    class Split { <<record>> +String user +long amount }
    class SplitStrategy { <<interface>> +split(long amount, List~String~ users, List~Long~ params) List~Split~ }
    class EqualSplit
    class ExactSplit
    class PercentSplit
    class BalanceSheet { -Map~String,Long~ net +apply(Expense) +settle(from, to, amount) +simplify() List~Payment~ }
    class ExpenseService { -Map~SplitType,SplitStrategy~ strategies +addExpense(...) Expense }
    Group o-- "*" User
    Group "1" *-- "*" Expense
    Group "1" *-- "1" BalanceSheet
    Expense "1" *-- "*" Split
    SplitStrategy <|.. EqualSplit
    SplitStrategy <|.. ExactSplit
    SplitStrategy <|.. PercentSplit
    ExpenseService --> SplitStrategy
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `SplitStrategy` per `SplitType` | Each split type has its own validation and maths. Adding "by shares" or "by item" is one new class; `ExpenseService` stays unchanged. |
| **Factory / registry** | `Map<SplitType, SplitStrategy>` | Selects the strategy without a switch. |
| **Observer** (extension) | Notifications | "Rahul added ₹1,200 for dinner" pushed to group members. |
| **Immutable value objects** | `Split`, `Expense` (records) | Expenses are history; immutability makes balances reproducible and auditing easy. |

### Main flow
```mermaid
sequenceDiagram
    participant U as User
    participant S as ExpenseService
    participant St as SplitStrategy
    participant G as Group
    participant B as BalanceSheet
    U->>S: addExpense(group, paidBy=A, 900, EQUAL, [A,B,C])
    S->>St: split(90000 paise, [A,B,C])
    St-->>S: [A:30000, B:30000, C:30000]
    S->>S: validate sum == amount
    S->>G: add(expense)
    G->>B: apply(expense)
    B-->>U: A +60000, B -30000, C -30000
    U->>B: simplify()
    B-->>U: B pays A 300, C pays A 300
```

### Code
```java
enum SplitType { EQUAL, EXACT, PERCENT }
record Split(String user, long amount) {}
record Expense(String id, String paidBy, long amount, SplitType type, List<Split> splits, String description) {}
record Payment(String from, String to, long amount) {}
interface SplitStrategy { List<Split> split(long amount, List<String> users, List<Long> params); }
final class EqualSplit implements SplitStrategy {
    public List<Split> split(long amount, List<String> users, List<Long> p) {
        long base = amount / users.size(), rem = amount % users.size();
        List<Split> out = new ArrayList<>();
        for (int i = 0; i < users.size(); i++) out.add(new Split(users.get(i), base + (i < rem ? 1 : 0)));   // spread leftover paise
        return out;
    }
}
final class ExactSplit implements SplitStrategy {
    public List<Split> split(long amount, List<String> users, List<Long> exact) {
        if (exact.size() != users.size()) throw new IllegalArgumentException("one amount per user");
        List<Split> out = new ArrayList<>();
        for (int i = 0; i < users.size(); i++) out.add(new Split(users.get(i), exact.get(i)));
        return out;
    }
}
final class PercentSplit implements SplitStrategy {
    public List<Split> split(long amount, List<String> users, List<Long> pct) {
        if (pct.stream().mapToLong(Long::longValue).sum() != 100) throw new IllegalArgumentException("percentages must total 100");
        List<Split> out = new ArrayList<>(); long used = 0;
        for (int i = 0; i < users.size(); i++) {
            long share = i == users.size() - 1 ? amount - used : amount * pct.get(i) / 100;   // last person absorbs rounding
            used += share; out.add(new Split(users.get(i), share));
        }
        return out;
    }
}
final class BalanceSheet {
    private final Map<String, Long> net = new HashMap<>();             // + is owed money, - owes money
    synchronized void apply(Expense e) {
        net.merge(e.paidBy(), e.amount(), Long::sum);
        for (Split s : e.splits()) net.merge(s.user(), -s.amount(), Long::sum);
    }
    synchronized void settle(String from, String to, long amount) { net.merge(from, amount, Long::sum); net.merge(to, -amount, Long::sum); }
    synchronized long balance(String user) { return net.getOrDefault(user, 0L); }
    synchronized List<Payment> simplify() {                            // greedy: biggest debtor pays biggest creditor
        PriorityQueue<long[]> cred = new PriorityQueue<>((a, b) -> Long.compare(b[1], a[1]));
        PriorityQueue<long[]> debt = new PriorityQueue<>((a, b) -> Long.compare(a[1], b[1]));
        List<String> names = new ArrayList<>(net.keySet());
        for (int i = 0; i < names.size(); i++) { long v = net.get(names.get(i)); if (v > 0) cred.add(new long[]{i, v}); else if (v < 0) debt.add(new long[]{i, v}); }
        List<Payment> out = new ArrayList<>();
        while (!cred.isEmpty() && !debt.isEmpty()) {
            long[] c = cred.poll(), d = debt.poll();
            long amt = Math.min(c[1], -d[1]);
            out.add(new Payment(names.get((int) d[0]), names.get((int) c[0]), amt));
            if (c[1] - amt > 0) cred.add(new long[]{c[0], c[1] - amt});
            if (d[1] + amt < 0) debt.add(new long[]{d[0], d[1] + amt});
        }
        return out;
    }
}
final class ExpenseService {
    private final Map<SplitType, SplitStrategy> strategies = new EnumMap<>(Map.of(SplitType.EQUAL, new EqualSplit(), SplitType.EXACT, new ExactSplit(), SplitType.PERCENT, new PercentSplit()));
    private final Map<String, List<Expense>> expensesByGroup = new ConcurrentHashMap<>();
    private final Map<String, BalanceSheet> sheets = new ConcurrentHashMap<>();
    Expense addExpense(String groupId, String paidBy, long amount, SplitType type, List<String> users, List<Long> params, String desc) {
        if (amount <= 0) throw new IllegalArgumentException("amount must be positive");
        List<Split> splits = strategies.get(type).split(amount, users, params);
        long total = splits.stream().mapToLong(Split::amount).sum();
        if (total != amount) throw new IllegalArgumentException("splits add up to " + total + ", expected " + amount);
        Expense e = new Expense(UUID.randomUUID().toString(), paidBy, amount, type, splits, desc);
        expensesByGroup.computeIfAbsent(groupId, k -> new CopyOnWriteArrayList<>()).add(e);
        sheets.computeIfAbsent(groupId, k -> new BalanceSheet()).apply(e);
        return e;
    }
    BalanceSheet sheet(String groupId) { return sheets.computeIfAbsent(groupId, k -> new BalanceSheet()); }
}
```

### Concurrency
- Two members add expenses to the same group at once: `BalanceSheet` methods are `synchronized`, so `apply` and `simplify` see a consistent map.
- The expense list per group is a `CopyOnWriteArrayList` (reads are frequent, writes rare).
- In a database, store expenses as the source of truth and balances as a derived table updated in the same transaction (or recomputed), with optimistic locking on the group row.

### Edge cases
- ₹100 split three ways → 3334 + 3333 + 3333 paise: remainders are distributed so the total is exact.
- Percentages not adding to 100, or exact amounts not adding to the total → reject.
- Payer not among participants (paid for others) → allowed; payer's net goes fully positive.
- User leaves a group with a non-zero balance → block until settled.
- Deleting or editing an expense → apply a reversing entry rather than mutating history.

### Extensibility
- **Split by shares** (2:1:1) → `ShareSplit` strategy.
- **Multi-currency** → `Money(amount, currency)` value object and conversion at settlement time.
- **Recurring expenses** (rent) → a scheduler creating expenses monthly.
- **Exact minimum transactions** → the greedy result is usually small; mention that the true minimum is NP-hard (subset-sum style).

### How to present it in the interview
1. **Requirements**: split types, groups, balances, simplification, integer money.
2. **Entities**: Expense with Splits, BalanceSheet with net balances; explain "net balance per user" instead of a pairwise matrix.
3. **Patterns**: Strategy per split type with a registry; explain why.
4. **Code**: split strategies with rounding, `addExpense` validation, `simplify` with two heaps.
5. **Wrap-up**: rounding, concurrency, editing history, why the minimum is NP-hard.

### Follow-ups
- Why store net balances instead of who-owes-whom pairs? Net balances are O(users) and make simplification straightforward; pairwise data can be derived from expenses if the UI needs it.
- What's the complexity of `simplify`? O(n log n) for n users with non-zero balances; each payment settles at least one person.
- Why not `double`? `0.1 + 0.2 != 0.3` in binary floating point; money uses integer minor units or `BigDecimal`.

## Design a Library Management System
id: lld-library-management
level: Medium
time: 40
type: design
tags: lld, library, book copy, reservation, fines, strategy, observer
compile: yes
related: strategy-pattern, observer-pattern, lld-framework

### Quick
Separate the **`Book`** (title, author, ISBN: the catalogue entry) from the **`BookCopy`** (a physical item with a barcode and status). Members borrow copies through **`Loan`s** with due dates; a **`FinePolicy`** strategy calculates late fees; when a copy is returned and someone has reserved that title, the copy is set aside and the member is notified (Observer). Limits (max books per member) and status transitions are enforced in the service.

### Problem
A library lends physical books. Librarians add books and copies; members search the catalogue, borrow, return, renew and reserve books; late returns are fined.

### Clarifying questions
- Book vs copy: can a title have many copies? *Yes.*
- Borrow limits and loan period? *Max 5 books, 14 days, one renewal if nobody reserved it.*
- Fine rules? *₹10 per day late; may change.*
- Reservations? *Yes, a queue per title; notify when available.*

### Requirements
**Functional**
- Search books by title, author, ISBN.
- Issue a copy to a member; return; renew.
- Reserve a title when no copy is available; notify the next member on return.
- Calculate fines on return.

**Non-functional**
- Two librarians must not issue the same copy at once.
- Fine and loan rules configurable.

### Use cases
| Actor | Use case |
|---|---|
| Member | Search, reserve, renew |
| Librarian | Issue copy, accept return, collect fine |
| Admin | Add books and copies, manage members |
| System | Notify member when reserved book is available |

### Entities
| Class | Responsibility |
|---|---|
| `Book` | Catalogue entry: ISBN, title, author |
| `BookCopy` | Physical item: barcode, status (AVAILABLE, LOANED, RESERVED, LOST) |
| `Member` | Id, name, active loans count |
| `Loan` | Copy, member, issue date, due date, renewals |
| `FinePolicy` | Computes fine from due and return dates |
| `ReservationQueue` | FIFO of member ids per ISBN |
| `LibraryService` | Issue, return, renew, reserve; enforces rules |
| `Notifier` | Sends "your book is available" messages |

### Relationships
- `Book` **has many** `BookCopy`s (aggregation in the catalogue; copies reference their book).
- `Loan` **associates** one `Member` with one `BookCopy`.
- `LibraryService` **depends on** `FinePolicy` and `Notifier` interfaces.

### Class diagram
```mermaid
classDiagram
    class Book { <<record>> +String isbn +String title +String author }
    class BookCopy { -String barcode -Book book -CopyStatus status }
    class Member { <<record>> +String id +String name }
    class Loan { -BookCopy copy -String memberId -LocalDate due -int renewals }
    class FinePolicy { <<interface>> +fine(LocalDate due, LocalDate returned) long }
    class PerDayFine
    class Notifier { <<interface>> +bookAvailable(String memberId, Book book) }
    class LibraryService { +issue(memberId, barcode) Loan +returnCopy(barcode) long +renew(barcode) Loan +reserve(isbn, memberId) }
    Book "1" o-- "*" BookCopy
    Loan --> BookCopy
    Loan --> Member
    LibraryService --> FinePolicy
    LibraryService --> Notifier
    FinePolicy <|.. PerDayFine
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `FinePolicy` | Fine rules change (per day, capped, student discount). New rule = new class. |
| **Observer** | `Notifier` on return | Members waiting for a title are notified without `LibraryService` knowing email/SMS details. |
| **State** (enum) | `CopyStatus` | A LOST copy can't be issued; a RESERVED copy can only go to the member at the head of the queue. |
| **Repository** | Maps behind the service | Replace in-memory maps with a database later without changing business logic. |

### Main flow
```mermaid
sequenceDiagram
    participant L as Librarian
    participant S as LibraryService
    participant C as BookCopy
    participant F as FinePolicy
    participant N as Notifier
    L->>S: returnCopy(barcode, today)
    S->>S: find loan, decrement member's active loans
    S->>F: fine(due, today)
    F-->>S: ₹30
    alt reservation queue not empty
        S->>C: status = RESERVED for next member
        S->>N: bookAvailable(nextMember, book)
    else
        S->>C: status = AVAILABLE
    end
    S-->>L: fine ₹30
```

### Code
```java
enum CopyStatus { AVAILABLE, LOANED, RESERVED, LOST }
record Book(String isbn, String title, String author) {}
final class BookCopy {
    final String barcode; final Book book; CopyStatus status = CopyStatus.AVAILABLE; String reservedFor;
    BookCopy(String barcode, Book book) { this.barcode = barcode; this.book = book; }
}
final class Loan {
    final BookCopy copy; final String memberId; LocalDate due; int renewals;
    Loan(BookCopy copy, String memberId, LocalDate due) { this.copy = copy; this.memberId = memberId; this.due = due; }
}
interface FinePolicy { long fine(LocalDate due, LocalDate returned); }
final class PerDayFine implements FinePolicy {
    private final long perDayPaise, capPaise;
    PerDayFine(long perDayPaise, long capPaise) { this.perDayPaise = perDayPaise; this.capPaise = capPaise; }
    public long fine(LocalDate due, LocalDate ret) { long late = Math.max(0, ChronoUnit.DAYS.between(due, ret)); return Math.min(capPaise, late * perDayPaise); }
}
interface Notifier { void bookAvailable(String memberId, Book book); }
final class LibraryService {
    private static final int LOAN_DAYS = 14, MAX_LOANS = 5, MAX_RENEWALS = 1;
    private final Map<String, BookCopy> copies = new HashMap<>();
    private final Map<String, Loan> loans = new HashMap<>();                    // barcode -> active loan
    private final Map<String, Integer> activeLoans = new HashMap<>();
    private final Map<String, Deque<String>> reservations = new HashMap<>();   // isbn -> member queue
    private final FinePolicy fines; private final Notifier notifier;
    LibraryService(FinePolicy fines, Notifier notifier) { this.fines = fines; this.notifier = notifier; }
    synchronized void addCopy(BookCopy c) { copies.put(c.barcode, c); }
    synchronized List<Book> search(String text) {
        String t = text.toLowerCase();
        return copies.values().stream().map(c -> c.book).distinct()
                .filter(b -> b.title().toLowerCase().contains(t) || b.author().toLowerCase().contains(t) || b.isbn().equals(text)).toList();
    }
    synchronized Loan issue(String memberId, String barcode, LocalDate today) {
        BookCopy c = copies.get(barcode);
        if (c == null) throw new NoSuchElementException("copy " + barcode);
        boolean reservedForMe = c.status == CopyStatus.RESERVED && memberId.equals(c.reservedFor);
        if (c.status != CopyStatus.AVAILABLE && !reservedForMe) throw new IllegalStateException("copy not available");
        if (activeLoans.getOrDefault(memberId, 0) >= MAX_LOANS) throw new IllegalStateException("loan limit reached");
        c.status = CopyStatus.LOANED; c.reservedFor = null;
        if (reservedForMe) reservations.get(c.book.isbn()).poll();
        Loan l = new Loan(c, memberId, today.plusDays(LOAN_DAYS));
        loans.put(barcode, l); activeLoans.merge(memberId, 1, Integer::sum);
        return l;
    }
    synchronized long returnCopy(String barcode, LocalDate today) {
        Loan l = loans.remove(barcode);
        if (l == null) throw new IllegalStateException("copy is not on loan");
        activeLoans.merge(l.memberId, -1, Integer::sum);
        Deque<String> q = reservations.getOrDefault(l.copy.book.isbn(), new ArrayDeque<>());
        if (q.isEmpty()) l.copy.status = CopyStatus.AVAILABLE;
        else { l.copy.status = CopyStatus.RESERVED; l.copy.reservedFor = q.peek(); notifier.bookAvailable(q.peek(), l.copy.book); }
        return fines.fine(l.due, today);
    }
    synchronized Loan renew(String barcode) {
        Loan l = loans.get(barcode);
        if (l == null) throw new IllegalStateException("not on loan");
        if (l.renewals >= MAX_RENEWALS) throw new IllegalStateException("renewal limit reached");
        if (!reservations.getOrDefault(l.copy.book.isbn(), new ArrayDeque<>()).isEmpty()) throw new IllegalStateException("reserved by another member");
        l.renewals++; l.due = l.due.plusDays(LOAN_DAYS);
        return l;
    }
    synchronized void reserve(String isbn, String memberId) {
        Deque<String> q = reservations.computeIfAbsent(isbn, k -> new ArrayDeque<>());
        if (!q.contains(memberId)) q.add(memberId);
    }
}
```

### Concurrency
- All state-changing methods are `synchronized` on the service: simple and correct for one library branch. Issue and return are rare operations, so contention is negligible.
- With a database: optimistic locking (`@Version`) on `BookCopy`, or `UPDATE book_copy SET status='LOANED' WHERE barcode=? AND status='AVAILABLE'` and check one row updated.

### Edge cases
- Member at the loan limit → reject.
- Copy marked LOST → can't be issued; member is charged replacement cost.
- Reserved copy not collected within 3 days → pass it to the next member in the queue.
- Renewal when someone has reserved the title → reject.
- Same member reserving twice → ignored.

### Extensibility
- Digital loans (e-books) → `DigitalCopy` with a licence count instead of a physical status.
- Membership tiers with different limits → a `MembershipPolicy` strategy.
- Multiple branches and inter-branch transfers → `Branch` entity owning copies.

### How to present it in the interview
1. Clarify Book vs BookCopy first; it's the key modelling insight.
2. Draw entities, loans and the reservation queue.
3. Explain Strategy for fines and Observer for notifications.
4. Code issue/return/renew with rule checks.
5. Close with concurrency on copies and the reservation expiry edge case.

### Follow-ups
- How do you find overdue loans every night? Index loans by due date (or a scheduled query) and send reminders.
- How do you search efficiently for millions of books? A search index (Elasticsearch) on title/author, not a scan.

## Design an Amazon-style Shopping Cart
id: lld-shopping-cart
level: Medium
time: 40
type: design
tags: lld, shopping cart, promotions, strategy, chain, pricing engine, checkout
compile: yes
related: strategy-pattern, decorator-pattern, hld-amazon

### Quick
A `Cart` holds `CartItem`s (SKU, unit price, quantity). Pricing is done by a **`PricingEngine`** that runs an ordered list of **`Promotion`** strategies (item-level offers like "buy 2 get 1" first, then cart-level coupons) on a `PriceContext`, then adds tax and delivery. Checkout **re-validates prices and stock**, reserves inventory and creates an immutable `Order`. Money is integer paise.

### Problem
Customers add products to a cart, change quantities, apply coupons, see the price breakdown and check out. The business keeps adding new kinds of offers.

### Clarifying questions
- Offer types? *Buy X get Y free, percentage coupon with minimum spend, flat discount on a category.*
- Can offers stack? *Item offers stack with one coupon.*
- Guest carts and merge on login? *Mention; core is a logged-in cart.*
- Stock reservation at add-to-cart or checkout? *At checkout.*

### Requirements
**Functional**
- Add, update, remove items; view cart with a price breakdown.
- Apply/remove a coupon; show which offers were applied.
- Checkout: validate stock and prices, reserve stock, create an order.

**Non-functional**
- New promotion types without touching the engine.
- Exact money arithmetic; deterministic offer order.
- Cart operations are fast and safe if the user has two tabs open.

### Use cases
| Actor | Use case |
|---|---|
| Customer | Add/update/remove item |
| Customer | Apply coupon, view breakdown |
| Customer | Checkout |
| Marketing admin | Create promotions |

### Entities
| Class | Responsibility |
|---|---|
| `Cart` | Items keyed by SKU, applied coupon code |
| `CartItem` | SKU, unit price at add time, quantity (value object) |
| `Promotion` | Modifies the `PriceContext` (strategy) |
| `PriceContext` | Items, running discount, list of applied offer labels |
| `PricingEngine` | Runs promotions in order, adds tax/delivery, returns `PriceBreakdown` |
| `Inventory` | Stock check and reservation |
| `CheckoutService` | Re-prices, reserves stock, creates `Order` |
| `Order` | Immutable snapshot of items and amounts |

### Relationships
- `Cart` **is composed of** `CartItem`s.
- `PricingEngine` **aggregates** an ordered list of `Promotion`s.
- `CheckoutService` **depends on** `PricingEngine`, `Inventory` and a `ProductCatalog` (current prices).
- `Order` **is created from** a cart snapshot (no reference back to the mutable cart).

### Class diagram
```mermaid
classDiagram
    class Cart { -Map~String,CartItem~ items -String coupon +add(sku, price, qty) +update(sku, qty) +remove(sku) }
    class CartItem { <<record>> +String sku +long unitPrice +int qty +lineTotal() long }
    class Promotion { <<interface>> +apply(PriceContext) }
    class BuyXGetYFree
    class PercentCoupon
    class PriceContext { -List~CartItem~ items -long discount -List~String~ applied }
    class PricingEngine { -List~Promotion~ promotions +price(Cart) PriceBreakdown }
    class PriceBreakdown { <<record>> +long subtotal +long discount +long tax +long delivery +long total }
    class CheckoutService { +checkout(Cart) Order }
    Cart "1" *-- "*" CartItem
    Promotion <|.. BuyXGetYFree
    Promotion <|.. PercentCoupon
    PricingEngine o-- Promotion
    PricingEngine ..> PriceContext
    PricingEngine ..> PriceBreakdown
    CheckoutService --> PricingEngine
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | Each `Promotion` | Marketing invents new offer types constantly; each is a class with its own rule. |
| **Chain / pipeline** | Ordered list of promotions | Order matters (item offers before cart coupons; discounts before tax). A list keeps the order explicit and configurable. |
| **Builder** (optional) | `PriceBreakdown` / `Order` | Immutable result with many fields. |
| **Facade** | `CheckoutService` | One call hides repricing, stock reservation, order creation. |

### Main flow
```mermaid
sequenceDiagram
    participant C as Customer
    participant K as CheckoutService
    participant P as PricingEngine
    participant I as Inventory
    C->>K: checkout(cart)
    K->>K: refresh unit prices from catalog
    K->>P: price(cart)
    P->>P: BuyXGetYFree → PercentCoupon → tax → delivery
    P-->>K: breakdown(total ₹1,842)
    K->>I: reserve(all skus) (all-or-nothing)
    I-->>K: reserved
    K-->>C: Order CREATED (awaiting payment)
```

### Code
```java
record CartItem(String sku, long unitPrice, int qty) { long lineTotal() { return unitPrice * qty; } }
final class Cart {
    private final Map<String, CartItem> items = new LinkedHashMap<>(); private String coupon;
    synchronized void add(String sku, long price, int qty) {
        if (qty <= 0) throw new IllegalArgumentException("quantity must be positive");
        items.merge(sku, new CartItem(sku, price, qty), (a, b) -> new CartItem(sku, a.unitPrice(), Math.min(10, a.qty() + b.qty())));   // max 10 per sku
    }
    synchronized void update(String sku, int qty) { if (qty <= 0) items.remove(sku); else items.computeIfPresent(sku, (k, v) -> new CartItem(k, v.unitPrice(), qty)); }
    synchronized void remove(String sku) { items.remove(sku); }
    synchronized void applyCoupon(String code) { this.coupon = code; }
    synchronized List<CartItem> snapshot() { return List.copyOf(items.values()); }
    synchronized String coupon() { return coupon; }
}
final class PriceContext {
    final List<CartItem> items; final String coupon; long discount; final List<String> applied = new ArrayList<>();
    PriceContext(List<CartItem> items, String coupon) { this.items = items; this.coupon = coupon; }
    long subtotal() { return items.stream().mapToLong(CartItem::lineTotal).sum(); }
}
interface Promotion { void apply(PriceContext ctx); }
final class BuyXGetYFree implements Promotion {
    private final String sku; private final int x, y;
    BuyXGetYFree(String sku, int x, int y) { this.sku = sku; this.x = x; this.y = y; }
    public void apply(PriceContext c) {
        for (CartItem i : c.items) if (i.sku().equals(sku)) {
            long free = (long) (i.qty() / (x + y)) * y;
            if (free > 0) { c.discount += free * i.unitPrice(); c.applied.add("Buy " + x + " get " + y + " free on " + sku); }
        }
    }
}
final class PercentCoupon implements Promotion {
    private final String code; private final int pct; private final long minSpend, maxDiscount;
    PercentCoupon(String code, int pct, long minSpend, long maxDiscount) { this.code = code; this.pct = pct; this.minSpend = minSpend; this.maxDiscount = maxDiscount; }
    public void apply(PriceContext c) {
        if (!code.equals(c.coupon)) return;
        long base = c.subtotal() - c.discount;
        if (base >= minSpend) { long d = Math.min(maxDiscount, base * pct / 100); c.discount += d; c.applied.add(code + " (" + pct + "% off)"); }
    }
}
record PriceBreakdown(long subtotal, long discount, long tax, long delivery, long total, List<String> applied) {}
final class PricingEngine {
    private final List<Promotion> promotions;                     // ordered: item offers, then coupons
    PricingEngine(List<Promotion> promotions) { this.promotions = List.copyOf(promotions); }
    PriceBreakdown price(List<CartItem> items, String coupon) {
        PriceContext ctx = new PriceContext(items, coupon);
        promotions.forEach(p -> p.apply(ctx));
        long afterDiscount = Math.max(0, ctx.subtotal() - ctx.discount);
        long tax = Math.round(afterDiscount * 0.18);
        long delivery = afterDiscount >= 49_900 ? 0 : 4_000;          // free delivery above ₹499
        return new PriceBreakdown(ctx.subtotal(), ctx.discount, tax, delivery, afterDiscount + tax + delivery, List.copyOf(ctx.applied));
    }
}
interface Inventory { boolean reserveAll(Map<String, Integer> qtyBySku); }
interface Catalog { long currentPrice(String sku); }
record Order(String id, List<CartItem> items, PriceBreakdown price) {}
final class CheckoutService {
    private final PricingEngine pricing; private final Inventory inventory; private final Catalog catalog;
    CheckoutService(PricingEngine pricing, Inventory inventory, Catalog catalog) { this.pricing = pricing; this.inventory = inventory; this.catalog = catalog; }
    Order checkout(Cart cart) {
        List<CartItem> fresh = cart.snapshot().stream().map(i -> new CartItem(i.sku(), catalog.currentPrice(i.sku()), i.qty())).toList();   // never trust stale prices
        if (fresh.isEmpty()) throw new IllegalStateException("cart is empty");
        PriceBreakdown price = pricing.price(fresh, cart.coupon());
        Map<String, Integer> qty = new HashMap<>(); fresh.forEach(i -> qty.put(i.sku(), i.qty()));
        if (!inventory.reserveAll(qty)) throw new IllegalStateException("some items went out of stock");
        return new Order(UUID.randomUUID().toString(), fresh, price);
    }
}
```

### Concurrency
- Cart methods are `synchronized` because the same user may update from two tabs or devices.
- Checkout uses a **snapshot** of the cart, so concurrent edits after checkout starts don't change the order.
- Stock reservation is the real race (many users, last unit). Inventory must reserve atomically: `UPDATE stock SET available = available - ? WHERE sku = ? AND available >= ?` for each SKU in one transaction, or a Redis Lua script.

### Edge cases
- Price changed since the item was added → checkout uses the current price and shows the change.
- Coupon expired or minimum spend not met after removing items → coupon silently not applied, with a message.
- Quantity above the per-order limit → capped.
- Item goes out of stock between viewing and checkout → fail checkout for that item, keep the cart.
- Rounding: tax calculated once on the discounted total, not per line, to avoid paise drift (or per line consistently, but pick one).

### Extensibility
- New offer ("20% off electronics") → new `Promotion`; ordering via a priority field.
- Promotion eligibility rules (first order, Prime member) → pass a customer context into `apply`.
- Guest cart → stored by device id, merged into the user's cart on login (sum quantities, cap limits).
- Saved for later, wishlist → separate collections with the same item type.

### How to present it in the interview
1. Requirements with focus on promotions and checkout validation.
2. Separate cart (state) from pricing (rules engine) from checkout (orchestration).
3. Promotions as strategies run in a defined order; explain why order matters.
4. Code cart, two promotions, the engine and checkout.
5. Wrap up with stale prices, stock reservation races and guest-cart merge.

### Follow-ups
- How do you prevent coupon abuse? Usage limits per user stored server-side and checked inside the order transaction.
- Where does the cart live in production? Redis (fast, TTL for abandoned carts) or a database for logged-in users; see the Amazon HLD.

## Design a Food Delivery System (Swiggy/Zomato LLD)
id: lld-food-delivery
level: Hard
time: 50
type: design
tags: lld, food delivery, swiggy, zomato, state, strategy, observer, order lifecycle
compile: yes
related: hld-swiggy-zomato, state-pattern, observer-pattern

### Quick
Customers order from a `Restaurant`'s `Menu`; the `Order` moves through an explicit **state machine** (PLACED → ACCEPTED → PREPARING → READY → PICKED_UP → DELIVERED, or CANCELLED early). When the restaurant accepts, an **`AssignmentStrategy`** picks a delivery partner (nearest, least loaded), claimed atomically so one partner can't get two orders at once. Every status change is published to **observers** (customer app, restaurant dashboard, partner app). Pricing (item total + delivery fee + taxes − offers) is its own component.

### Problem
Design the core of a food delivery app: browse restaurants and menus, place an order, restaurant accepts and prepares it, a delivery partner is assigned, picks it up and delivers it, and everyone sees live status.

### Clarifying questions
- Scope: browsing, ordering, assignment, tracking, payments, ratings? *Ordering, assignment and status tracking; payment is an interface.*
- One restaurant per order? *Yes.*
- How is a partner chosen? *Nearest available partner; may change.*
- Cancellation rules? *Customer can cancel until the restaurant starts preparing.*

### Requirements
**Functional**
- Search restaurants, view menu, place an order with items from one restaurant.
- Restaurant accepts/rejects, marks preparing and ready.
- Assign a delivery partner; partner picks up and delivers.
- Customer cancels before preparation; notifications on each status change.

**Non-functional**
- Illegal transitions are impossible (no DELIVERED before PICKED_UP).
- A partner is never assigned two orders at the same moment by two threads.
- Assignment and pricing rules are pluggable.

### Use cases
| Actor | Use case |
|---|---|
| Customer | Browse, place order, track, cancel |
| Restaurant | Accept/reject, preparing, ready |
| Delivery partner | Go online/offline, accept, pick up, deliver |
| System | Assign partner, notify everyone |

### Entities
| Class | Responsibility |
|---|---|
| `Restaurant`, `Menu`, `MenuItem` | Catalogue: items, prices, availability |
| `Order` | Customer, restaurant, lines, amount, status with guarded transitions |
| `OrderLine` | Item, quantity, price snapshot |
| `OrderStatus` | Enum with allowed transitions |
| `DeliveryPartner` | Location, availability (atomic) |
| `AssignmentStrategy` | Picks a partner for an order |
| `OrderService` | Place, transition, cancel; publishes events |
| `OrderListener` | Observer for status changes |

### Relationships
- `Restaurant` **composed of** a `Menu` with `MenuItem`s.
- `Order` **composed of** `OrderLine`s and **associated with** one `Restaurant`, one customer and at most one `DeliveryPartner`.
- `OrderService` **depends on** `AssignmentStrategy`, `PaymentGateway` and a list of `OrderListener`s.

### Class diagram
```mermaid
classDiagram
    class Restaurant { -String id -Location location -Map~String,MenuItem~ menu }
    class MenuItem { <<record>> +String id +String name +long price +boolean available }
    class Order { -String id -String customerId -String restaurantId -List~OrderLine~ lines -OrderStatus status -DeliveryPartner partner +moveTo(OrderStatus) }
    class OrderLine { <<record>> +String itemId +int qty +long unitPrice }
    class OrderStatus { <<enumeration>> PLACED ACCEPTED PREPARING READY PICKED_UP DELIVERED CANCELLED }
    class DeliveryPartner { -String id -Location location -AtomicBoolean available +tryClaim() boolean +release() }
    class AssignmentStrategy { <<interface>> +assign(Order, Location, List~DeliveryPartner~) Optional~DeliveryPartner~ }
    class NearestAvailablePartner
    class OrderListener { <<interface>> +onStatusChange(Order) }
    class OrderService { +place(...) Order +accept(orderId) +markReady(orderId) +pickUp(orderId) +deliver(orderId) +cancel(orderId) }
    Restaurant "1" *-- "*" MenuItem
    Order "1" *-- "*" OrderLine
    Order --> OrderStatus
    Order --> DeliveryPartner
    AssignmentStrategy <|.. NearestAvailablePartner
    OrderService --> AssignmentStrategy
    OrderService o-- OrderListener
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **State** (enum + transition table) | `OrderStatus` | The order lifecycle has strict rules; centralising allowed transitions prevents bugs like delivering a cancelled order. |
| **Strategy** | `AssignmentStrategy` | Assignment logic evolves (nearest, batching two orders, partner ratings). Swap without touching `OrderService`. |
| **Observer** | `OrderListener` | Customer app, restaurant dashboard, partner app and analytics all react to status changes; the service doesn't know them. |
| **Facade** | `OrderService` | Apps call simple methods; the service coordinates order, partner, payment and notifications. |

### Main flow
```mermaid
sequenceDiagram
    participant C as Customer
    participant S as OrderService
    participant R as Restaurant app
    participant A as AssignmentStrategy
    participant P as DeliveryPartner
    C->>S: place(items)
    S-->>R: notify PLACED
    R->>S: accept(orderId)
    S->>A: assign(order, restaurant location, partners)
    A->>P: tryClaim() [CAS]
    A-->>S: partner
    S-->>C: ACCEPTED, partner assigned
    R->>S: markPreparing / markReady
    P->>S: pickUp(orderId)
    P->>S: deliver(orderId)
    S-->>C: DELIVERED
```

### Code
```java
record Location(double lat, double lng) { double km(Location o) { return Math.hypot(lat - o.lat, lng - o.lng) * 111; } }
record MenuItem(String id, String name, long price, boolean available) {}
record OrderLine(String itemId, int qty, long unitPrice) { long total() { return qty * unitPrice; } }
enum OrderStatus {
    PLACED, ACCEPTED, PREPARING, READY, PICKED_UP, DELIVERED, CANCELLED;
    private static final Map<OrderStatus, Set<OrderStatus>> NEXT = Map.of(
        PLACED, EnumSet.of(ACCEPTED, CANCELLED), ACCEPTED, EnumSet.of(PREPARING, CANCELLED),
        PREPARING, EnumSet.of(READY), READY, EnumSet.of(PICKED_UP), PICKED_UP, EnumSet.of(DELIVERED),
        DELIVERED, EnumSet.noneOf(OrderStatus.class), CANCELLED, EnumSet.noneOf(OrderStatus.class));
    boolean canMoveTo(OrderStatus n) { return NEXT.get(this).contains(n); }
}
final class DeliveryPartner {
    final String id; volatile Location location; private final AtomicBoolean available = new AtomicBoolean(true);
    DeliveryPartner(String id, Location location) { this.id = id; this.location = location; }
    boolean isAvailable() { return available.get(); }
    boolean tryClaim() { return available.compareAndSet(true, false); }      // atomic: one order per partner
    void release() { available.set(true); }
}
final class Restaurant {
    final String id; final Location location; final Map<String, MenuItem> menu = new HashMap<>();
    Restaurant(String id, Location location) { this.id = id; this.location = location; }
}
final class Order {
    final String id; final String customerId; final Restaurant restaurant; final List<OrderLine> lines; final long amount;
    private OrderStatus status = OrderStatus.PLACED; DeliveryPartner partner;
    Order(String id, String customerId, Restaurant r, List<OrderLine> lines) {
        this.id = id; this.customerId = customerId; this.restaurant = r; this.lines = List.copyOf(lines);
        this.amount = lines.stream().mapToLong(OrderLine::total).sum();
    }
    synchronized void moveTo(OrderStatus next) {
        if (!status.canMoveTo(next)) throw new IllegalStateException(status + " -> " + next + " is not allowed");
        status = next;
    }
    synchronized OrderStatus status() { return status; }
}
interface AssignmentStrategy { Optional<DeliveryPartner> assign(Order o, List<DeliveryPartner> partners); }
final class NearestAvailablePartner implements AssignmentStrategy {
    private final double maxKm;
    NearestAvailablePartner(double maxKm) { this.maxKm = maxKm; }
    public Optional<DeliveryPartner> assign(Order o, List<DeliveryPartner> partners) {
        Location from = o.restaurant.location;
        List<DeliveryPartner> candidates = partners.stream().filter(DeliveryPartner::isAvailable)
                .filter(p -> p.location.km(from) <= maxKm)
                .sorted(Comparator.comparingDouble(p -> p.location.km(from))).toList();
        for (DeliveryPartner p : candidates) if (p.tryClaim()) return Optional.of(p);   // losers of a race try the next one
        return Optional.empty();
    }
}
interface OrderListener { void onStatusChange(Order o); }
final class OrderService {
    private final Map<String, Order> orders = new ConcurrentHashMap<>();
    private final List<DeliveryPartner> partners; private final AssignmentStrategy assignment;
    private final List<OrderListener> listeners = new CopyOnWriteArrayList<>();
    OrderService(List<DeliveryPartner> partners, AssignmentStrategy assignment) { this.partners = partners; this.assignment = assignment; }
    void subscribe(OrderListener l) { listeners.add(l); }
    Order place(String customerId, Restaurant r, Map<String, Integer> qtyByItem) {
        List<OrderLine> lines = new ArrayList<>();
        qtyByItem.forEach((itemId, qty) -> {
            MenuItem m = r.menu.get(itemId);
            if (m == null || !m.available()) throw new IllegalArgumentException("item unavailable: " + itemId);
            lines.add(new OrderLine(itemId, qty, m.price()));                     // price snapshot at order time
        });
        Order o = new Order(UUID.randomUUID().toString(), customerId, r, lines);
        orders.put(o.id, o); publish(o);
        return o;
    }
    void accept(String orderId) {
        Order o = get(orderId);
        o.moveTo(OrderStatus.ACCEPTED);
        o.partner = assignment.assign(o, partners).orElse(null);               // null = retry assignment later
        publish(o);
    }
    void transition(String orderId, OrderStatus next) {
        Order o = get(orderId);
        o.moveTo(next);
        if ((next == OrderStatus.DELIVERED || next == OrderStatus.CANCELLED) && o.partner != null) o.partner.release();
        publish(o);
    }
    private Order get(String id) { return Optional.ofNullable(orders.get(id)).orElseThrow(() -> new NoSuchElementException("order " + id)); }
    private void publish(Order o) { for (OrderListener l : listeners) { try { l.onStatusChange(o); } catch (RuntimeException ignored) { } } }
}
```

### Concurrency
- **Partner claim race**: two orders assigned at the same time may pick the same nearest partner. `tryClaim()` uses `compareAndSet(true, false)`, so only one wins; the other moves to the next candidate.
- **Order transitions**: the restaurant marks READY while the customer taps cancel. `moveTo` is `synchronized` and validates the transition, so exactly one succeeds (READY can't go to CANCELLED).
- **Listeners** use a `CopyOnWriteArrayList` and per-listener try/catch, so a failing notification never blocks the order flow. In production, events go to Kafka and are delivered asynchronously.

### Edge cases
- No partner available → order stays ACCEPTED with `partner = null`; a retry job re-runs assignment and widens the radius.
- Restaurant rejects → CANCELLED and refund.
- Item became unavailable after the customer opened the menu → `place` fails for that item.
- Partner goes offline mid-delivery → reassign; the order keeps its status.
- Duplicate "place order" taps → idempotency key per checkout attempt.

### Extensibility
- **Order batching** (one partner, two nearby orders) → new `AssignmentStrategy` and partner capacity > 1.
- **Scheduled orders** → a `scheduledFor` time and a job that places them.
- **Surge delivery fee, offers** → a pricing component with strategies, like the shopping cart.
- **Ratings** → listener on DELIVERED prompts ratings.

### How to present it in the interview
1. Requirements and actors (customer, restaurant, partner).
2. The order state machine first: draw it, then code the transition table.
3. Assignment strategy and the atomic partner claim.
4. Observer for notifications.
5. Edge cases: no partner, cancellation races, partner offline.

### Follow-ups
- How do you find nearby partners fast at city scale? A geo index (geohash/H3 cells) in Redis; see the Swiggy HLD.
- How do you compute ETA? Prep time estimate + partner travel time to restaurant + travel time to customer from a routing service.

## Design a Cab Booking System (Uber LLD)
id: lld-cab-booking
level: Hard
time: 50
type: design
tags: lld, uber, cab booking, matching, geo index, strategy, state
compile: yes
related: hld-uber, strategy-pattern, state-pattern

### Quick
A rider requests a `Ride` from pickup to drop. A **`Matcher`** finds nearby available drivers through a **grid/geohash index** and claims the closest one atomically (CAS on availability). The ride moves through **REQUESTED → ACCEPTED → STARTED → COMPLETED** (or CANCELLED) with guarded transitions. A **`FareStrategy`** (base + per km + per minute, × surge) prices the trip at the end. Driver locations update every few seconds, so the index must handle frequent moves.

### Problem
Riders book cabs; the system matches them to a nearby driver, tracks the trip, and charges a fare based on distance, time and demand.

### Clarifying questions
- Vehicle categories (mini, sedan, auto)? *Yes, matching respects category.*
- Matching rule? *Nearest available driver of that category; the driver accepts.*
- Pricing? *Base + distance + time, with a surge multiplier.*
- Pooling/shared rides? *Out of scope.*

### Requirements
**Functional**
- Driver goes online/offline and sends location updates.
- Rider requests a ride; system matches a nearby driver; driver accepts.
- Start, complete or cancel a ride; compute fare.

**Non-functional**
- A driver must never be matched to two rides at once.
- Nearby search must be fast with thousands of drivers moving.
- Fare and matching rules pluggable.

### Use cases
| Actor | Use case |
|---|---|
| Rider | Request ride, cancel, pay, rate |
| Driver | Go online, update location, accept, start, complete |
| System | Match driver, compute fare, apply surge |

### Entities
| Class | Responsibility |
|---|---|
| `Rider`, `Driver` | People; driver has category, location, availability |
| `Location` | lat/lng value object with distance |
| `Ride` | Rider, driver, pickup, drop, status, timestamps, fare |
| `RideStatus` | Enum with allowed transitions |
| `GeoIndex` | Buckets drivers by grid cell for fast nearby queries |
| `Matcher` | Finds and atomically claims a driver |
| `FareStrategy` | Computes fare from distance, duration and surge |
| `RideService` | Facade: request, accept, start, complete, cancel |

### Relationships
- `Ride` **associated with** one `Rider` and at most one `Driver`.
- `GeoIndex` **aggregates** `Driver`s (drivers exist independently).
- `RideService` **depends on** `Matcher` and `FareStrategy`; `Matcher` **uses** `GeoIndex`.

### Class diagram
```mermaid
classDiagram
    class Driver { -String id -VehicleCategory category -Location location -AtomicBoolean available +tryClaim() boolean +release() }
    class Location { <<record>> +double lat +double lng +km(Location) double }
    class Ride { -String id -String riderId -Driver driver -Location pickup -Location drop -RideStatus status -Instant startedAt -long fare +moveTo(RideStatus) }
    class RideStatus { <<enumeration>> REQUESTED ACCEPTED STARTED COMPLETED CANCELLED }
    class GeoIndex { -Map~Long,Set~Driver~~ cells +put(Driver) +move(Driver, Location) +near(Location) List~Driver~ }
    class Matcher { +match(Location, VehicleCategory) Optional~Driver~ }
    class FareStrategy { <<interface>> +fare(double km, long minutes) long }
    class SurgeFare
    class RideService { +request(...) Ride +start(rideId) +complete(rideId, Location drop) Ride +cancel(rideId) }
    Ride --> Driver
    Ride --> RideStatus
    GeoIndex o-- Driver
    Matcher --> GeoIndex
    RideService --> Matcher
    RideService --> FareStrategy
    FareStrategy <|.. SurgeFare
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `FareStrategy`, matching policy | Pricing differs by city, category and demand; matching may weigh rating or ETA. New rules plug in. |
| **State** (enum transitions) | `RideStatus` | Prevents completing a ride that never started or starting a cancelled one. |
| **Observer** (extension) | Rider/driver apps | Location and status updates pushed to both apps. |
| **Facade** | `RideService` | Apps call request/start/complete; it coordinates index, matcher, fare and state. |

### Main flow
```mermaid
sequenceDiagram
    participant R as Rider
    participant S as RideService
    participant M as Matcher
    participant G as GeoIndex
    participant D as Driver
    R->>S: request(pickup, drop, SEDAN)
    S->>M: match(pickup, SEDAN)
    M->>G: near(pickup)
    G-->>M: candidate drivers (sorted by distance)
    M->>D: tryClaim() [CAS available true→false]
    M-->>S: driver
    S-->>R: Ride ACCEPTED, driver details
    D->>S: start(rideId)
    D->>S: complete(rideId, drop)
    S->>S: fare = FareStrategy.fare(km, minutes)
    S-->>R: COMPLETED, fare ₹245
```

### Code
```java
enum VehicleCategory { AUTO, MINI, SEDAN }
record Location(double lat, double lng) { double km(Location o) { return Math.hypot(lat - o.lat, lng - o.lng) * 111; } }
final class Driver {
    final String id; final VehicleCategory category; volatile Location location;
    private final AtomicBoolean available = new AtomicBoolean(true);
    Driver(String id, VehicleCategory category, Location location) { this.id = id; this.category = category; this.location = location; }
    boolean isAvailable() { return available.get(); }
    boolean tryClaim() { return available.compareAndSet(true, false); }
    void release() { available.set(true); }
}
final class GeoIndex {                                         // ~1 km cells; production uses geohash / H3 / S2
    private final Map<Long, Set<Driver>> cells = new ConcurrentHashMap<>();
    private static long cell(Location l) { return ((long) Math.floor(l.lat() * 100) << 32) ^ (long) Math.floor(l.lng() * 100); }
    void put(Driver d) { cells.computeIfAbsent(cell(d.location), k -> ConcurrentHashMap.newKeySet()).add(d); }
    void move(Driver d, Location to) {
        long from = cell(d.location), next = cell(to);
        d.location = to;
        if (from != next) { cells.getOrDefault(from, Set.of()).remove(d); put(d); }   // only re-bucket when the cell changes
    }
    List<Driver> near(Location l) {
        List<Driver> out = new ArrayList<>();
        for (int dx = -1; dx <= 1; dx++) for (int dy = -1; dy <= 1; dy++)
            out.addAll(cells.getOrDefault(cell(new Location(l.lat() + dx / 100.0, l.lng() + dy / 100.0)), Set.of()));
        return out;
    }
}
final class Matcher {
    private final GeoIndex index;
    Matcher(GeoIndex index) { this.index = index; }
    Optional<Driver> match(Location pickup, VehicleCategory cat) {
        List<Driver> c = new ArrayList<>(index.near(pickup));
        c.removeIf(d -> d.category != cat || !d.isAvailable());
        c.sort(Comparator.comparingDouble(d -> d.location.km(pickup)));
        for (Driver d : c) if (d.tryClaim()) return Optional.of(d);                 // atomic claim; race losers try the next
        return Optional.empty();
    }
}
enum RideStatus {
    REQUESTED, ACCEPTED, STARTED, COMPLETED, CANCELLED;
    boolean canMoveTo(RideStatus n) {
        return switch (this) {
            case REQUESTED -> n == ACCEPTED || n == CANCELLED;
            case ACCEPTED -> n == STARTED || n == CANCELLED;
            case STARTED -> n == COMPLETED;
            case COMPLETED, CANCELLED -> false;
        };
    }
}
interface FareStrategy { long fare(double km, long minutes); }
record SurgeFare(long base, long perKm, long perMin, double surge) implements FareStrategy {
    public long fare(double km, long min) { return Math.round((base + km * perKm + min * perMin) * surge); }
}
final class Ride {
    final String id; final String riderId; final Location pickup; Driver driver; Location drop; Instant startedAt; long fare;
    private RideStatus status = RideStatus.REQUESTED;
    Ride(String id, String riderId, Location pickup, Location drop) { this.id = id; this.riderId = riderId; this.pickup = pickup; this.drop = drop; }
    synchronized void moveTo(RideStatus next) { if (!status.canMoveTo(next)) throw new IllegalStateException(status + " -> " + next); status = next; }
    synchronized RideStatus status() { return status; }
}
final class RideService {
    private final Matcher matcher; private final FareStrategy fares; private final Clock clock;
    private final Map<String, Ride> rides = new ConcurrentHashMap<>();
    RideService(Matcher matcher, FareStrategy fares, Clock clock) { this.matcher = matcher; this.fares = fares; this.clock = clock; }
    Ride request(String riderId, Location pickup, Location drop, VehicleCategory cat) {
        Ride r = new Ride(UUID.randomUUID().toString(), riderId, pickup, drop);
        Driver d = matcher.match(pickup, cat).orElseThrow(() -> new IllegalStateException("no drivers nearby"));
        r.driver = d; r.moveTo(RideStatus.ACCEPTED);
        rides.put(r.id, r);
        return r;
    }
    void start(String rideId) { Ride r = rides.get(rideId); r.moveTo(RideStatus.STARTED); r.startedAt = clock.instant(); }
    Ride complete(String rideId, Location actualDrop) {
        Ride r = rides.get(rideId);
        r.moveTo(RideStatus.COMPLETED);
        long minutes = Duration.between(r.startedAt, clock.instant()).toMinutes();
        r.drop = actualDrop; r.fare = fares.fare(r.pickup.km(actualDrop), minutes);
        r.driver.release();
        return r;
    }
    void cancel(String rideId) { Ride r = rides.get(rideId); r.moveTo(RideStatus.CANCELLED); if (r.driver != null) r.driver.release(); }
}
```

### Concurrency
- **Double matching**: two riders near each other may both see driver D as closest. `tryClaim()` (CAS) guarantees only one ride gets D.
- **Location updates** arrive every 3–5 seconds per driver; `GeoIndex` uses concurrent sets and only re-buckets when the cell changes, so most updates are a single volatile write.
- **Ride transitions** are `synchronized` per ride: a driver tapping "start" while the rider taps "cancel" results in exactly one winner.

### Edge cases
- No drivers nearby → widen the search ring, or return "no cabs available".
- Driver doesn't respond to the offer in 15 seconds → release and offer to the next driver.
- Rider cancels after the driver arrives → cancellation fee via a policy.
- GPS jumps (bad signal) → ignore implausible speed between updates.
- Trip distance should come from the recorded GPS route, not straight-line distance; straight-line is only for the demo.

### Extensibility
- **Surge pricing** per area and time → a `SurgeProvider` feeding the multiplier.
- **Ride pooling** → driver capacity and a pooling matcher.
- **Scheduled rides** → a scheduler triggers matching shortly before pickup time.
- **ETA-based matching** → replace distance with routing-service ETA in the strategy.

### How to present it in the interview
1. Requirements; call out "one driver, one ride" as the key invariant.
2. Entities, ride state machine, geo index idea.
3. Matching with atomic claim; fare strategy.
4. Code `GeoIndex`, `Matcher`, `RideService`.
5. Close with offer timeouts, location update volume, and how this scales (Uber HLD).

### Follow-ups
- Why a grid/geohash instead of scanning all drivers? Scanning is O(drivers) per request; a grid lookup checks only neighbouring cells.
- What happens at cell boundaries? Search the neighbouring cells too (the 3×3 block in the code).

## Design a Payment Gateway (LLD)
id: lld-payment-gateway
level: Hard
time: 50
type: design
tags: lld, payments, idempotency, state machine, adapter, strategy, refunds
compile: yes
related: hld-payment-system, adapter-pattern, idempotency

### Quick
A merchant creates a `Payment` with an **idempotency key**; the gateway **routes** it (Strategy) to a payment processor through an **Adapter** (card network, UPI, wallet) and moves it through a strict state machine: **CREATED → AUTHORIZED → CAPTURED → (PARTIALLY_)REFUNDED**, or FAILED. The same idempotency key always returns the same payment, so client retries never charge twice. Refunds can't exceed the captured amount. Every state change is recorded for audit.

### Problem
Design the core of a payment gateway (like Razorpay or Stripe) that merchants call to charge customers by card, UPI or wallet, capture authorised payments, and issue refunds.

### Clarifying questions
- Auth and capture separately, or one step? *Both: authorise first, capture later (or auto-capture).*
- Which payment methods? *Card, UPI, wallet; more later.*
- Partial refunds? *Yes, multiple partial refunds up to the captured amount.*
- Multiple processors per method? *Yes: route by method, and fail over if one is down.*

### Requirements
**Functional**
- Create a payment (amount, currency, method, idempotency key).
- Authorise via a processor; capture; refund (full or partial).
- Query payment status; webhooks to merchants on changes.

**Non-functional**
- **Exactly-once effect**: retries with the same key never create a second charge.
- Illegal transitions impossible; money arithmetic exact.
- Add processors and routing rules without changing core logic; full audit trail.

### Use cases
| Actor | Use case |
|---|---|
| Merchant | Create payment, capture, refund, check status |
| Customer | Completes authentication (OTP, UPI approval) |
| Processor | Responds with success/failure; sends callbacks |
| System | Route, retry, notify merchant via webhook |

### Entities
| Class | Responsibility |
|---|---|
| `Payment` | Id, merchant, amount, currency, method, status, captured/refunded amounts |
| `PaymentStatus` | Enum with allowed transitions |
| `Refund` | Amount, status, linked payment |
| `PaymentProcessor` | Adapter interface: authorise, capture, refund |
| `RoutingStrategy` | Picks a processor for a payment (method, health, cost) |
| `IdempotencyStore` | Maps (merchant, key) → payment |
| `PaymentService` | Facade orchestrating the flows |
| `PaymentEvent` | Audit log / webhook event |

### Relationships
- `Payment` **composed of** its `Refund`s and audit events.
- `PaymentService` **depends on** `RoutingStrategy`, `IdempotencyStore` and the `PaymentProcessor` interface.
- `CardProcessorAdapter`, `UpiProcessorAdapter` **implement** `PaymentProcessor`, each **wrapping** a vendor client.

### Class diagram
```mermaid
classDiagram
    class Payment { -String id -String merchantId -long amount -String currency -Method method -PaymentStatus status -long captured -long refunded +transition(PaymentStatus) }
    class PaymentStatus { <<enumeration>> CREATED AUTHORIZED CAPTURED PARTIALLY_REFUNDED REFUNDED FAILED }
    class PaymentProcessor { <<interface>> +authorize(Payment) Result +capture(Payment, long) Result +refund(Payment, long) Result }
    class CardProcessorAdapter
    class UpiProcessorAdapter
    class RoutingStrategy { <<interface>> +route(Payment) PaymentProcessor }
    class MethodBasedRouting
    class PaymentService { +create(merchant, idemKey, amount, currency, method) Payment +authorize(id) +capture(id, amount) +refund(id, amount) }
    class IdempotencyStore { +getOrCreate(merchant, key, Supplier) Payment }
    PaymentProcessor <|.. CardProcessorAdapter
    PaymentProcessor <|.. UpiProcessorAdapter
    RoutingStrategy <|.. MethodBasedRouting
    PaymentService --> RoutingStrategy
    PaymentService --> IdempotencyStore
    PaymentService ..> Payment
    Payment --> PaymentStatus
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Adapter** | `CardProcessorAdapter`, `UpiProcessorAdapter` | Each processor has its own API, error codes and units; adapters translate them into one interface so the core never sees vendor specifics. |
| **Strategy** | `RoutingStrategy` | Routing rules change (cheapest processor, success rate, failover when one is degraded). |
| **State** (enum transitions) | `PaymentStatus` | Money flows must follow strict rules: you can't capture a failed payment or refund more than captured. |
| **Facade** | `PaymentService` | Merchants call create/capture/refund; the service handles idempotency, routing, state and events. |
| **Observer** | Webhooks / audit | Merchant webhooks, ledger entries and analytics consume payment events. |

### Main flow
```mermaid
sequenceDiagram
    participant M as Merchant
    participant S as PaymentService
    participant I as IdempotencyStore
    participant R as RoutingStrategy
    participant P as ProcessorAdapter
    M->>S: create(idemKey=K1, ₹499, UPI)
    S->>I: getOrCreate(merchant, K1)
    I-->>S: Payment CREATED
    S->>R: route(payment)
    R-->>S: UpiProcessorAdapter
    S->>P: authorize(payment)
    P-->>S: success(ref)
    S->>S: CREATED → AUTHORIZED, record event
    M->>S: capture(paymentId, ₹499)
    S->>P: capture
    S-->>M: CAPTURED
    Note over M,S: Retry of create(K1) returns the same payment, never a second charge
```

### Code
```java
enum Method { CARD, UPI, WALLET }
enum PaymentStatus {
    CREATED, AUTHORIZED, CAPTURED, PARTIALLY_REFUNDED, REFUNDED, FAILED;
    private static final Map<PaymentStatus, Set<PaymentStatus>> NEXT = Map.of(
        CREATED, EnumSet.of(AUTHORIZED, FAILED), AUTHORIZED, EnumSet.of(CAPTURED, FAILED),
        CAPTURED, EnumSet.of(PARTIALLY_REFUNDED, REFUNDED), PARTIALLY_REFUNDED, EnumSet.of(PARTIALLY_REFUNDED, REFUNDED),
        REFUNDED, EnumSet.noneOf(PaymentStatus.class), FAILED, EnumSet.noneOf(PaymentStatus.class));
    boolean canMoveTo(PaymentStatus n) { return NEXT.get(this).contains(n); }
}
final class Payment {
    final String id, merchantId, currency; final long amount; final Method method;
    PaymentStatus status = PaymentStatus.CREATED; long captured, refunded; String processorRef;
    final List<String> events = new ArrayList<>();
    Payment(String id, String merchantId, long amount, String currency, Method method) {
        if (amount <= 0) throw new IllegalArgumentException("amount must be positive");
        this.id = id; this.merchantId = merchantId; this.amount = amount; this.currency = currency; this.method = method;
    }
    void transition(PaymentStatus next) {
        if (!status.canMoveTo(next)) throw new IllegalStateException(status + " -> " + next);
        events.add(status + "->" + next); status = next;
    }
}
record Result(boolean ok, String ref, String error) {}
interface PaymentProcessor { Result authorize(Payment p); Result capture(Payment p, long amount); Result refund(Payment p, long amount); }
final class UpiProcessorAdapter implements PaymentProcessor {        // would wrap a vendor UPI SDK
    public Result authorize(Payment p) { return new Result(true, "upi_" + p.id, null); }
    public Result capture(Payment p, long a) { return new Result(true, p.processorRef, null); }
    public Result refund(Payment p, long a) { return new Result(true, "rfnd_" + p.id, null); }
}
interface RoutingStrategy { PaymentProcessor route(Payment p); }
final class MethodBasedRouting implements RoutingStrategy {
    private final Map<Method, PaymentProcessor> byMethod;
    MethodBasedRouting(Map<Method, PaymentProcessor> byMethod) { this.byMethod = new EnumMap<>(byMethod); }
    public PaymentProcessor route(Payment p) { return Optional.ofNullable(byMethod.get(p.method)).orElseThrow(() -> new IllegalStateException("no processor for " + p.method)); }
}
final class PaymentService {
    private final Map<String, Payment> byIdemKey = new ConcurrentHashMap<>(), byId = new ConcurrentHashMap<>();
    private final RoutingStrategy routing;
    PaymentService(RoutingStrategy routing) { this.routing = routing; }
    Payment create(String merchantId, String idemKey, long amount, String currency, Method method) {
        Payment p = byIdemKey.computeIfAbsent(merchantId + ":" + idemKey, k -> {
            Payment np = new Payment(UUID.randomUUID().toString(), merchantId, amount, currency, method);
            byId.put(np.id, np);
            return np;
        });
        if (p.amount != amount || !p.currency.equals(currency)) throw new IllegalArgumentException("idempotency key reused with different parameters");
        return p;                                                          // same key → same payment, always
    }
    Payment authorize(String paymentId) {
        Payment p = get(paymentId);
        synchronized (p) {
            if (p.status != PaymentStatus.CREATED) return p;               // replay-safe
            Result r = routing.route(p).authorize(p);
            p.processorRef = r.ref();
            p.transition(r.ok() ? PaymentStatus.AUTHORIZED : PaymentStatus.FAILED);
            return p;
        }
    }
    Payment capture(String paymentId, long amount) {
        Payment p = get(paymentId);
        synchronized (p) {
            if (p.status == PaymentStatus.CAPTURED) return p;
            if (amount <= 0 || amount > p.amount) throw new IllegalArgumentException("invalid capture amount");
            Result r = routing.route(p).capture(p, amount);
            if (!r.ok()) throw new IllegalStateException("capture failed: " + r.error());
            p.captured = amount; p.transition(PaymentStatus.CAPTURED);
            return p;
        }
    }
    Payment refund(String paymentId, long amount) {
        Payment p = get(paymentId);
        synchronized (p) {
            if (p.refunded + amount > p.captured) throw new IllegalArgumentException("refund exceeds captured amount");
            Result r = routing.route(p).refund(p, amount);
            if (!r.ok()) throw new IllegalStateException("refund failed: " + r.error());
            p.refunded += amount;
            p.transition(p.refunded == p.captured ? PaymentStatus.REFUNDED : PaymentStatus.PARTIALLY_REFUNDED);
            return p;
        }
    }
    private Payment get(String id) { return Optional.ofNullable(byId.get(id)).orElseThrow(() -> new NoSuchElementException("payment " + id)); }
}
```

### Concurrency
- **Retries**: networks time out, merchants retry. `computeIfAbsent` on the idempotency key returns the same `Payment` for the same key, even for concurrent duplicate requests.
- **Per-payment lock**: `synchronized (p)` serialises authorise/capture/refund for one payment (two refund requests can't both pass the "≤ captured" check). Different payments run in parallel.
- **In a database**: a unique constraint on `(merchant_id, idempotency_key)`, status updates with `WHERE status = :expected` (optimistic), and an outbox table for webhook events written in the same transaction.

### Edge cases
- Processor times out → status unknown: mark PENDING, query the processor later (reconciliation), never blindly retry the charge.
- Same idempotency key with a different amount → reject.
- Refund requested on an authorised-but-not-captured payment → void the authorisation instead.
- Authorisation expires (cards: ~7 days) → auto-void and mark FAILED/EXPIRED.
- Currency precision: JPY has no minor unit, INR has 2 decimals; store minor units with currency.

### Extensibility
- New method (BNPL, net banking) → new adapter + routing entry.
- Smart routing (success rate, cost) → new `RoutingStrategy` using processor health metrics.
- Fraud checks → a chain of responsibility before authorisation.
- Ledger → double-entry entries on each capture/refund (observer).

### How to present it in the interview
1. Requirements; emphasise idempotency and auth/capture/refund.
2. State machine diagram for payments.
3. Patterns: Adapter (processors), Strategy (routing), State, Facade.
4. Code idempotent `create` and guarded transitions.
5. Wrap up with timeouts/unknown outcomes and reconciliation; interviewers love this.

### Follow-ups
- Why auth and capture separately? Merchants authorise at order time and capture at shipping, so cancelled orders release the hold without a refund.
- How do you avoid double charging when the response is lost? Idempotency keys plus status queries; the gateway stores the outcome and replays it.

## Design an ATM Machine
id: lld-atm-machine
level: Medium
time: 40
type: design
tags: lld, atm, state, chain of responsibility, cash dispenser, compensation
compile: yes
related: state-pattern, chain-of-responsibility-pattern

### Quick
The ATM is a **state machine**: IDLE → CARD_INSERTED → AUTHENTICATED → (transaction) → back to IDLE, with card retention after 3 wrong PINs. Cash is dispensed through a **Chain of Responsibility** of note dispensers (₹2000 → ₹500 → ₹100), each taking as many notes as it can and passing the rest on, after a dry run checks the amount is possible. The bank account is **debited first**, and if the hardware fails to dispense the debit is **reversed** (compensation).

### Problem
Design the software of an ATM: a customer inserts a card, enters a PIN, chooses withdraw/balance/deposit, and gets cash with the right notes.

### Clarifying questions
- Transactions? *Withdraw and balance enquiry; deposit as an extension.*
- Note denominations? *₹2000, ₹500, ₹100, limited counts per cassette.*
- PIN verification? *Done by the bank; 3 wrong attempts retain the card.*
- What if cash can't be dispensed after debiting? *Reverse the debit.*

### Requirements
**Functional**
- Insert card, enter PIN, select transaction, withdraw cash, check balance, eject card.
- Dispense the requested amount with available notes, or refuse.
- Retain the card after 3 wrong PINs.

**Non-functional**
- Never dispense without a successful debit; never debit without dispensing (reverse on failure).
- One customer session at a time per machine; clear state transitions.
- Easy to add denominations and transaction types.

### Use cases
| Actor | Use case |
|---|---|
| Customer | Insert card, enter PIN, withdraw, balance, eject |
| Bank | Verify PIN, debit, reverse debit |
| Operator | Refill cash, maintenance mode |

### Entities
| Class | Responsibility |
|---|---|
| `Atm` | Context holding the current `AtmState`, card, cash dispenser |
| `AtmState` | IDLE, CARD_INSERTED, AUTHENTICATED, OUT_OF_SERVICE (enum or State classes) |
| `NoteDispenser` | One cassette (denomination, count) linked to the next in the chain |
| `BankService` | Verify PIN, debit, reverse, balance (interface) |
| `Card` | Card number, linked account |
| `Transaction` | Withdraw/balance request and result |

### Relationships
- `Atm` **composed of** the dispenser chain (cassettes are part of the machine).
- `NoteDispenser` **associated with** the next `NoteDispenser` (chain).
- `Atm` **depends on** `BankService` (interface; the bank network adapter implements it).

### Class diagram
```mermaid
classDiagram
    class Atm { -AtmState state -String cardAccount -int pinAttempts -NoteDispenser cash +insertCard(Card) +enterPin(String) +withdraw(long) Map +balance() long +eject() }
    class AtmState { <<enumeration>> IDLE CARD_INSERTED AUTHENTICATED OUT_OF_SERVICE }
    class NoteDispenser { -int denomination -int count -NoteDispenser next +canDispense(long) boolean +dispense(long, Map) }
    class BankService { <<interface>> +verifyPin(account, pin) boolean +debit(account, amount) String +reverse(txnId) +balance(account) long }
    class Card { <<record>> +String number +String account }
    Atm --> AtmState
    Atm *-- NoteDispenser
    NoteDispenser --> NoteDispenser : next
    Atm --> BankService
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **State** | `AtmState` | Which buttons work depends on the state: you can't withdraw before entering a PIN or insert a second card. Explicit states make invalid actions fail cleanly. |
| **Chain of Responsibility** | `NoteDispenser` cassettes | Each cassette handles what it can and passes the remainder; adding a ₹200 cassette means inserting a link, not rewriting the algorithm. |
| **Adapter** | `BankService` implementation | Wraps the bank network protocol (ISO 8583 messages) behind a simple interface. |
| **Command** (extension) | Transactions | Withdraw/balance/deposit as command objects, easy to log and extend. |

### Main flow
```mermaid
sequenceDiagram
    participant C as Customer
    participant A as Atm
    participant B as BankService
    participant D as NoteDispenser chain
    C->>A: insertCard(card)
    C->>A: enterPin(****)
    A->>B: verifyPin
    B-->>A: ok → AUTHENTICATED
    C->>A: withdraw(₹2,600)
    A->>D: canDispense(2600)? (dry run)
    D-->>A: yes (1×2000, 1×500, 1×100)
    A->>B: debit(account, 2600)
    B-->>A: txnId
    A->>D: dispense(2600)
    alt hardware failure
        A->>B: reverse(txnId)
    end
    A-->>C: cash + receipt, eject card
```

### Code
```java
enum AtmState { IDLE, CARD_INSERTED, AUTHENTICATED, OUT_OF_SERVICE }
record Card(String number, String account) {}
final class NoteDispenser {
    final int denomination; private int count; private final NoteDispenser next;
    NoteDispenser(int denomination, int count, NoteDispenser next) { this.denomination = denomination; this.count = count; this.next = next; }
    boolean canDispense(long amount) {                                  // dry run so we never half-dispense
        long use = Math.min(amount / denomination, count), rest = amount - use * denomination;
        return rest == 0 || (next != null && next.canDispense(rest));
    }
    void dispense(long amount, Map<Integer, Long> out) {
        long use = Math.min(amount / denomination, count);
        if (use > 0) { out.put(denomination, use); count -= use; }
        long rest = amount - use * denomination;
        if (rest > 0) next.dispense(rest, out);
    }
    long total() { return (long) denomination * count + (next == null ? 0 : next.total()); }
}
interface BankService { boolean verifyPin(String account, String pin); String debit(String account, long amount); void reverse(String txnId); long balance(String account); }
final class Atm {
    private AtmState state = AtmState.IDLE; private Card card; private int pinAttempts;
    private final NoteDispenser cash; private final BankService bank; private final long maxPerWithdrawal;
    Atm(NoteDispenser cash, BankService bank, long maxPerWithdrawal) { this.cash = cash; this.bank = bank; this.maxPerWithdrawal = maxPerWithdrawal; }
    synchronized void insertCard(Card c) { require(AtmState.IDLE); card = c; pinAttempts = 0; state = AtmState.CARD_INSERTED; }
    synchronized void enterPin(String pin) {
        require(AtmState.CARD_INSERTED);
        if (bank.verifyPin(card.account(), pin)) { state = AtmState.AUTHENTICATED; return; }
        if (++pinAttempts >= 3) { card = null; state = AtmState.IDLE; throw new IllegalStateException("card retained after 3 wrong PINs"); }
        throw new IllegalArgumentException("wrong PIN, " + (3 - pinAttempts) + " attempts left");
    }
    synchronized long balance() { require(AtmState.AUTHENTICATED); return bank.balance(card.account()); }
    synchronized Map<Integer, Long> withdraw(long amount) {
        require(AtmState.AUTHENTICATED);
        if (amount <= 0 || amount % 100 != 0 || amount > maxPerWithdrawal) throw new IllegalArgumentException("enter a multiple of 100 up to " + maxPerWithdrawal);
        if (!cash.canDispense(amount)) throw new IllegalStateException("cannot dispense " + amount + " with available notes");
        String txn = bank.debit(card.account(), amount);                // throws if insufficient balance
        try {
            Map<Integer, Long> notes = new TreeMap<>(Comparator.reverseOrder());
            cash.dispense(amount, notes);
            return notes;
        } catch (RuntimeException hardwareFailure) {
            bank.reverse(txn);                                           // compensation: give the money back
            throw hardwareFailure;
        }
    }
    synchronized void eject() { card = null; state = AtmState.IDLE; }
    private void require(AtmState s) { if (state != s) throw new IllegalStateException("action not allowed in state " + state); }
}
```

### Concurrency
- One physical session at a time; methods are `synchronized` so the UI thread and hardware callbacks can't interleave state changes.
- Account-level concurrency (the same account used at two ATMs) is the bank's job: debits are atomic on the bank side with balance checks.

### Edge cases
- ₹300 requested but only ₹2000 and ₹500 notes left → dry run fails, nothing debited.
- Network drops after debit but before the response → the ATM doesn't know the outcome; it sends a reversal (banks match it to the original), never dispenses on uncertainty.
- Cash jammed during dispense → reverse the debit, go OUT_OF_SERVICE.
- Customer doesn't take the cash in 30 seconds → retract it and reverse.
- Daily withdrawal limit → enforced by the bank on debit.

### Extensibility
- **Deposit** → a cash-acceptor component and a `deposit` transaction (Command).
- **Cardless (UPI QR) withdrawal** → a different authentication state path.
- **Different dispensing preference** (fewest notes vs. preserving large notes) → order of the chain or a strategy.

### How to present it in the interview
1. Requirements and the session state machine.
2. Diagram with Atm, states, dispenser chain and BankService.
3. Explain Chain of Responsibility for notes with the dry run.
4. Code `withdraw` with debit-then-dispense-or-reverse.
5. Edge cases around network uncertainty and hardware failure.

### Follow-ups
- Why debit before dispensing and not after? Dispensing is irreversible; a debit can be reversed. Always do the reversible step first.
- Is the greedy note algorithm always correct? With limited counts it can fail when another combination exists (e.g. ₹600 with no ₹100 notes but ₹200s); the dry run detects it. A DP over denominations finds any valid combination.

## Design a Hotel Booking System
id: lld-hotel-booking
level: Medium
time: 45
type: design
tags: lld, hotel, reservation, date ranges, strategy, concurrency, overbooking
compile: yes
related: lld-meeting-room-booking, strategy-pattern

### Quick
Guests search a `Hotel`'s `Room`s by type and **date range** (check-in inclusive, check-out exclusive). A room is available if none of its booked **nights** overlap. Booking locks **per room**, checks every night and marks them atomically; a **`PricingStrategy`** prices each night (weekend, season), and cancellation follows a **`CancellationPolicy`**. Reservations go PENDING → CONFIRMED → CHECKED_IN → CHECKED_OUT or CANCELLED.

### Problem
Design a hotel reservation system: guests search for rooms for dates, book and pay, modify or cancel, and the front desk checks them in and out.

### Clarifying questions
- One hotel or many? *Start with one; the design should extend.*
- Book a specific room or a room type? *Room type; a specific room is assigned.*
- Pricing rules? *Base rate per type, weekend uplift, seasonal rates.*
- Cancellation? *Free up to 48 hours before check-in, then first night charged.*

### Requirements
**Functional**
- Search available rooms by type and dates; book; cancel; modify dates.
- Price per night with rules; cancellation fees.
- Check-in, check-out.

**Non-functional**
- No double booking of a room for the same night.
- Pricing and cancellation rules configurable.
- Searches should be quick for a hotel with hundreds of rooms.

### Use cases
| Actor | Use case |
|---|---|
| Guest | Search, book, cancel, modify |
| Front desk | Check in, check out, assign room |
| Admin | Manage rooms, rates |

### Entities
| Class | Responsibility |
|---|---|
| `Hotel` | Rooms, policies |
| `Room` | Number, `RoomType`, booked nights |
| `RoomType` | SINGLE, DOUBLE, SUITE with base rate |
| `Reservation` | Guest, room, check-in, check-out, amount, status |
| `PricingStrategy` | Nightly price for a date and room type |
| `CancellationPolicy` | Fee for cancelling at a given time |
| `ReservationService` | Search, book, cancel, check-in/out |

### Relationships
- `Hotel` **composed of** `Room`s.
- `Reservation` **associated with** one `Room` and one guest.
- `ReservationService` **depends on** `PricingStrategy` and `CancellationPolicy`.

### Class diagram
```mermaid
classDiagram
    class Room { -String number -RoomType type -Set~LocalDate~ bookedNights +isFree(in, out) boolean +book(in, out) +release(in, out) }
    class RoomType { <<enumeration>> SINGLE DOUBLE SUITE }
    class Reservation { -String id -String guest -Room room -LocalDate checkIn -LocalDate checkOut -long amount -ReservationStatus status }
    class PricingStrategy { <<interface>> +nightly(LocalDate night, RoomType type) long }
    class WeekendPricing
    class CancellationPolicy { <<interface>> +fee(Reservation, LocalDateTime now) long }
    class FreeUntil48Hours
    class ReservationService { +search(type, in, out) List~Room~ +book(guest, type, in, out) Reservation +cancel(id) long +checkIn(id) +checkOut(id) }
    Reservation --> Room
    Room --> RoomType
    ReservationService --> PricingStrategy
    ReservationService --> CancellationPolicy
    PricingStrategy <|.. WeekendPricing
    CancellationPolicy <|.. FreeUntil48Hours
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `PricingStrategy`, `CancellationPolicy` | Hotels change pricing (seasons, events) and cancellation terms often; each rule is its own class. |
| **State** (enum) | `ReservationStatus` | You can't check out a reservation that was never checked in, or cancel after check-out. |
| **Facade** | `ReservationService` | Front-end and front desk call simple methods. |
| **Decorator** (extension) | Add-ons | Breakfast, airport pickup added on top of the room price. |

### Main flow
```mermaid
sequenceDiagram
    participant G as Guest
    participant S as ReservationService
    participant R as Room
    participant P as PricingStrategy
    G->>S: book(DOUBLE, 12 Mar, 15 Mar)
    S->>S: candidate rooms of type DOUBLE
    S->>R: book(12, 15) [lock per room]
    R-->>S: nights 12, 13, 14 marked
    S->>P: nightly price × 3 nights
    S-->>G: Reservation CONFIRMED, ₹13,200
```

### Code
```java
enum RoomType { SINGLE, DOUBLE, SUITE }
enum ReservationStatus { CONFIRMED, CHECKED_IN, CHECKED_OUT, CANCELLED }
final class Room {
    final String number; final RoomType type; private final Set<LocalDate> bookedNights = new HashSet<>();
    Room(String number, RoomType type) { this.number = number; this.type = type; }
    synchronized boolean isFree(LocalDate in, LocalDate out) {
        for (LocalDate d = in; d.isBefore(out); d = d.plusDays(1)) if (bookedNights.contains(d)) return false;
        return true;
    }
    synchronized boolean tryBook(LocalDate in, LocalDate out) {         // check + mark under one lock per room
        if (!isFree(in, out)) return false;
        for (LocalDate d = in; d.isBefore(out); d = d.plusDays(1)) bookedNights.add(d);
        return true;
    }
    synchronized void release(LocalDate in, LocalDate out) { for (LocalDate d = in; d.isBefore(out); d = d.plusDays(1)) bookedNights.remove(d); }
}
final class Reservation {
    final String id, guest; final Room room; final LocalDate checkIn, checkOut; final long amount; ReservationStatus status = ReservationStatus.CONFIRMED;
    Reservation(String id, String guest, Room room, LocalDate in, LocalDate out, long amount) { this.id = id; this.guest = guest; this.room = room; checkIn = in; checkOut = out; this.amount = amount; }
}
interface PricingStrategy { long nightly(LocalDate night, RoomType type); }
final class WeekendPricing implements PricingStrategy {
    private final Map<RoomType, Long> base;
    WeekendPricing(Map<RoomType, Long> base) { this.base = new EnumMap<>(base); }
    public long nightly(LocalDate n, RoomType t) {
        DayOfWeek d = n.getDayOfWeek();
        long b = base.get(t);
        return d == DayOfWeek.FRIDAY || d == DayOfWeek.SATURDAY ? b * 12 / 10 : b;
    }
}
interface CancellationPolicy { long fee(Reservation r, LocalDateTime now, long firstNight); }
final class FreeUntil48Hours implements CancellationPolicy {
    public long fee(Reservation r, LocalDateTime now, long firstNight) { return now.isBefore(r.checkIn.atTime(14, 0).minusHours(48)) ? 0 : firstNight; }
}
final class ReservationService {
    private final List<Room> rooms; private final PricingStrategy pricing; private final CancellationPolicy cancellation;
    private final Map<String, Reservation> reservations = new ConcurrentHashMap<>();
    ReservationService(List<Room> rooms, PricingStrategy pricing, CancellationPolicy cancellation) { this.rooms = List.copyOf(rooms); this.pricing = pricing; this.cancellation = cancellation; }
    List<Room> search(RoomType type, LocalDate in, LocalDate out) {
        validate(in, out);
        return rooms.stream().filter(r -> r.type == type && r.isFree(in, out)).toList();
    }
    Reservation book(String guest, RoomType type, LocalDate in, LocalDate out) {
        validate(in, out);
        for (Room r : rooms) {
            if (r.type != type || !r.tryBook(in, out)) continue;            // another guest may win a room: try the next
            long amount = 0;
            for (LocalDate d = in; d.isBefore(out); d = d.plusDays(1)) amount += pricing.nightly(d, type);
            Reservation res = new Reservation(UUID.randomUUID().toString(), guest, r, in, out, amount);
            reservations.put(res.id, res);
            return res;
        }
        throw new IllegalStateException("no " + type + " room free for those dates");
    }
    long cancel(String id, LocalDateTime now) {
        Reservation r = reservations.get(id);
        if (r == null || r.status != ReservationStatus.CONFIRMED) throw new IllegalStateException("cannot cancel");
        r.status = ReservationStatus.CANCELLED;
        r.room.release(r.checkIn, r.checkOut);
        return cancellation.fee(r, now, pricing.nightly(r.checkIn, r.room.type));
    }
    private static void validate(LocalDate in, LocalDate out) { if (!in.isBefore(out)) throw new IllegalArgumentException("check-out must be after check-in"); }
}
```

### Concurrency
- Two guests booking the last DOUBLE room for overlapping dates: `Room.tryBook` checks and marks all nights inside one `synchronized` block **per room**, so exactly one succeeds; the other moves to the next room or gets "sold out".
- Locking per room (not the whole hotel) lets bookings for different rooms proceed in parallel.
- In a database: a `room_night(room_id, night)` table with a **unique constraint**; inserting all nights in one transaction fails cleanly on any conflict. That's simpler and safer than range-overlap queries.

### Edge cases
- Check-out date equal to check-in → invalid (zero nights).
- Back-to-back bookings (one checks out on the 15th, another checks in on the 15th) → allowed, because check-out is exclusive.
- Modify dates → book the new range first, then release the old one (so a failure leaves the original booking intact).
- No-show → policy charges the first night, room released.
- Overbooking (hotels intentionally sell 105%) → a configurable limit per room type rather than per room.

### Extensibility
- Multiple hotels → `Hotel` entity, search by city; this becomes the hotel HLD with inventory per room type per night.
- Loyalty discounts → a pricing decorator.
- Room upgrades at check-in → an assignment strategy.

### How to present it in the interview
1. Clarify date semantics (check-out exclusive) and room type vs room.
2. Entities; per-night availability model.
3. Strategy for pricing and cancellation.
4. Code `tryBook` under a per-room lock and the booking loop.
5. Concurrency and the database unique-constraint alternative.

### Follow-ups
- Why store nights instead of ranges? Overlap checks become set membership, and in SQL a unique `(room_id, night)` constraint prevents double booking without complex range locks.
- How would you support "any room of this type" at scale? Keep a count of available rooms per type per night and decrement it atomically; assign the physical room at check-in.

## Design a Movie Ticket Booking system for one theatre (seat holds)
id: lld-movie-ticket-booking
level: Medium
time: 40
type: design
tags: lld, seat hold, ttl, idempotency, concurrency, movie booking
compile: yes
related: lld-bookmyshow, hld-ticket-booking-system

### Quick
This is the focused version of BookMyShow: one theatre, one screen, and the interviewer wants to see **seat holds done right**. A `SeatHoldService` holds a set of seats for a user for a **TTL** (all or nothing), confirms a hold into a booking (idempotently, so retrying "confirm" doesn't fail or double-book), and **expires** stale holds. A single lock per show keeps it simple and correct; the database version uses conditional updates.

### Problem
A single-screen theatre sells seats for each show online. Users pick seats, which are held while they pay, then confirmed. Abandoned holds must free up automatically.

### Clarifying questions
- Max seats per booking? *10.*
- Hold duration? *5 minutes.*
- What if confirm is retried after a network error? *Must return the same booking.*
- Do we need payment? *Assume payment happens between hold and confirm.*

### Requirements
**Functional**
- Hold seats for a user (all or nothing), confirm, release, and expire holds after the TTL.
- Show seat map with AVAILABLE / HELD / BOOKED.

**Non-functional**
- Never double-book; confirm is idempotent; holds expire on time.

### Use cases
| Actor | Use case |
|---|---|
| User | Select seats (hold), pay, confirm, cancel hold |
| System | Expire holds |

### Entities
| Class | Responsibility |
|---|---|
| `SeatHold` | Hold id, user, seats, expiry (value object) |
| `SeatHoldService` | Seat ownership map, holds, bookings; hold/confirm/release/expire |
| `Booking` | Confirmed seats for a user |

### Relationships
- `SeatHoldService` **composed of** its holds and bookings for one show.
- `Booking` **created from** exactly one `SeatHold`.

### Class diagram
```mermaid
classDiagram
    class SeatHold { <<record>> +String id +String user +Set~String~ seats +Instant expiresAt }
    class Booking { <<record>> +String id +String user +Set~String~ seats }
    class SeatHoldService { -Map~String,String~ seatOwner -Map~String,SeatHold~ holds -Map~String,Booking~ bookings +hold(user, seats, now) Optional~SeatHold~ +confirm(holdId, now) Booking +release(holdId) +expire(now) }
    SeatHoldService o-- SeatHold
    SeatHoldService o-- Booking
    Booking ..> SeatHold : created from
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **State** (implicit) | Seat ownership: free → held → booked | Each seat's owner string encodes its state; transitions only happen inside the service. |
| **Idempotent command** | `confirm(holdId)` | Clients retry on timeouts; confirming the same hold twice must return the same booking. |
| **Scheduler / lazy expiry** | `expire(now)` | Holds free themselves without a separate cleanup race. |

### Main flow
```mermaid
sequenceDiagram
    participant U as User
    participant S as SeatHoldService
    U->>S: hold([C4, C5], now)
    S->>S: expire stale holds, check both seats free
    S-->>U: SeatHold(h1, expires now+5m)
    U->>U: pays
    U->>S: confirm(h1)
    S-->>U: Booking(b1)
    U->>S: confirm(h1) again (retry)
    S-->>U: same Booking(b1)
```

### Code
```java
record SeatHold(String id, String user, Set<String> seats, Instant expiresAt) {}
record Booking(String id, String user, Set<String> seats) {}
final class SeatHoldService {
    private final Map<String, String> seatOwner = new HashMap<>();      // seat -> "HOLD:<id>" or "BOOKED:<id>"
    private final Map<String, SeatHold> holds = new HashMap<>();
    private final Map<String, Booking> bookingsByHold = new HashMap<>();
    private final Set<String> allSeats; private final Duration ttl; private final int maxSeats;
    SeatHoldService(Set<String> allSeats, Duration ttl, int maxSeats) { this.allSeats = Set.copyOf(allSeats); this.ttl = ttl; this.maxSeats = maxSeats; }
    synchronized Optional<SeatHold> hold(String user, Set<String> seats, Instant now) {
        if (seats.isEmpty() || seats.size() > maxSeats) throw new IllegalArgumentException("select 1-" + maxSeats + " seats");
        if (!allSeats.containsAll(seats)) throw new IllegalArgumentException("unknown seat");
        expire(now);
        if (seats.stream().anyMatch(seatOwner::containsKey)) return Optional.empty();   // all or nothing
        SeatHold h = new SeatHold(UUID.randomUUID().toString(), user, Set.copyOf(seats), now.plus(ttl));
        seats.forEach(s -> seatOwner.put(s, "HOLD:" + h.id()));
        holds.put(h.id(), h);
        return Optional.of(h);
    }
    synchronized Booking confirm(String holdId, Instant now) {
        Booking existing = bookingsByHold.get(holdId);
        if (existing != null) return existing;                           // idempotent replay
        expire(now);
        SeatHold h = holds.remove(holdId);
        if (h == null) throw new IllegalStateException("hold expired or unknown; select seats again");
        Booking b = new Booking(UUID.randomUUID().toString(), h.user(), h.seats());
        h.seats().forEach(s -> seatOwner.put(s, "BOOKED:" + b.id()));
        bookingsByHold.put(holdId, b);
        return b;
    }
    synchronized void release(String holdId) {
        SeatHold h = holds.remove(holdId);
        if (h != null) h.seats().forEach(seatOwner::remove);
    }
    synchronized void expire(Instant now) {
        holds.values().removeIf(h -> {
            if (h.expiresAt().isAfter(now)) return false;
            h.seats().forEach(seatOwner::remove);
            return true;
        });
    }
    synchronized String status(String seat) { String o = seatOwner.get(seat); return o == null ? "AVAILABLE" : o.startsWith("HOLD") ? "HELD" : "BOOKED"; }
}
```

### Concurrency
- One `synchronized` service per show: every hold, confirm and expire runs one at a time for that show, so check-then-act is safe. Shows are independent objects.
- Expiry runs inside `hold`/`confirm` (lazy) so there's no race between a cleanup thread and a confirm; a scheduled `expire()` can also run for accurate seat maps.
- Redis version: `SET seat:{show}:{seat} {holdId} NX PX 300000` per seat inside a Lua script for all-or-nothing; confirm rewrites the value without expiry. SQL version: conditional `UPDATE ... WHERE status='AVAILABLE' OR hold_expires < now()` and compare the row count.

### Edge cases
- Hold expires during payment → confirm fails; refund the payment.
- Confirm retried after success → same booking returned.
- User holds twice → the second hold is separate; limit active holds per user to stop seat hoarding.
- Clock skew across servers → use the database or Redis clock for expiry, not each app server's.

### Extensibility
- Multiple shows → a map of `showId → SeatHoldService`.
- Seat categories and pricing → pricing strategy on confirm.
- Waitlist when sold out → queue users and notify on release/expiry.

### How to present it in the interview
1. State that the interesting part is the seat lifecycle under concurrency.
2. Draw the three states and the hold/confirm/expire transitions.
3. Code `hold` (all or nothing), `confirm` (idempotent), `expire`.
4. Explain the distributed versions (Redis NX + TTL, SQL conditional update).

### Follow-ups
- Why not let the hold TTL live only in Redis? It can, but then the confirm must verify ownership atomically (Lua: check value equals holdId, then set BOOKED).
- How do you show a live seat map to thousands of viewers? Cache the map per show for a second or two and push changes over WebSocket.
