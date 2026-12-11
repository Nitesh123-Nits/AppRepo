---
id: parking-lot
title: Design a Parking Lot
level: Medium
companies: Amazon, Google, Microsoft, Flipkart, Uber, Walmart, Goldman Sachs, Swiggy
summary: Multi-floor parking with vehicle types, spot assignment, tickets, pricing strategies and concurrent entry gates.
---
## 1. Requirements

- Multiple floors; each floor has spots of sizes **SMALL** (bike), **MEDIUM** (car), **LARGE** (truck/bus).
- Vehicle enters through any of several gates → system assigns the nearest suitable free spot → issues a ticket.
- On exit: compute the fee by duration and vehicle type, accept payment, free the spot.
- Display free spots per floor and type.
- Pricing rules can change (hourly, flat first hour, weekend) — must be pluggable.
- Concurrent gates must never assign the same spot twice.
- Out of scope: reservations, EV charging, real payment integration.

## 2. Entities and relationships

```mermaid
classDiagram
  class ParkingLot {
    -List~Floor~ floors
    +findSpot(VehicleType t) Optional~Spot~
  }
  class Floor {
    -int number
    -List~Spot~ spots
    +freeCount(SpotSize s) long
  }
  class Spot {
    -String id
    -SpotSize size
    -Vehicle vehicle
    +assignIfFree(Vehicle v) boolean
    +release()
  }
  class Vehicle {
    <<record>>
    plate
    type
  }
  class Ticket {
    -String id
    -Vehicle vehicle
    -Spot spot
    -Instant entry
    -TicketStatus status
  }
  class ParkingService {
    +park(Vehicle v) Ticket
    +exit(String ticketId) Receipt
  }
  class PricingStrategy {
    <<interface>>
    +fee(Ticket t, Instant exit) Money
  }
  class SpotAssignmentStrategy {
    <<interface>>
    +assign(ParkingLot lot, Vehicle v) Optional~Spot~
  }
  ParkingLot "1" *-- "1..*" Floor
  Floor "1" *-- "1..*" Spot
  Ticket --> Spot
  Ticket --> Vehicle
  ParkingService --> ParkingLot
  ParkingService --> PricingStrategy
  ParkingService --> SpotAssignmentStrategy
  PricingStrategy <|.. HourlyPricing
  SpotAssignmentStrategy <|.. NearestFirstStrategy
```

**Patterns:** Strategy (pricing, spot assignment), Repository (tickets), Factory (optional for vehicles), Observer (display boards — extension).

## 3. Code

```java
// ---------- model ----------
public enum SpotSize { SMALL, MEDIUM, LARGE }

public enum VehicleType {
    BIKE(SpotSize.SMALL), CAR(SpotSize.MEDIUM), TRUCK(SpotSize.LARGE);
    private final SpotSize size;
    VehicleType(SpotSize size) { this.size = size; }
    public SpotSize requiredSize() { return size; }
}

public record Vehicle(String plate, VehicleType type) {}

public final class Spot {
    private final String id; private final int floor; private final SpotSize size;
    private Vehicle vehicle;                                       // guarded by this

    public Spot(String id, int floor, SpotSize size) { this.id = id; this.floor = floor; this.size = size; }
    public synchronized boolean assignIfFree(Vehicle v) {          // atomic check-then-act
        if (vehicle != null) return false;
        vehicle = v; return true;
    }
    public synchronized void release() { vehicle = null; }
    public synchronized boolean isFree() { return vehicle == null; }
    public String id() { return id; } public int floor() { return floor; } public SpotSize size() { return size; }
}

public final class Floor {
    private final int number; private final List<Spot> spots;
    public Floor(int number, List<Spot> spots) { this.number = number; this.spots = List.copyOf(spots); }
    public List<Spot> spots() { return spots; }
    public long freeCount(SpotSize s) { return spots.stream().filter(sp -> sp.size() == s && sp.isFree()).count(); }
    public int number() { return number; }
}

public final class ParkingLot {
    private final List<Floor> floors;
    public ParkingLot(List<Floor> floors) { this.floors = List.copyOf(floors); }
    public List<Floor> floors() { return floors; }
}

public enum TicketStatus { ACTIVE, PAID }

public final class Ticket {
    private final String id; private final Vehicle vehicle; private final Spot spot; private final Instant entry;
    private TicketStatus status = TicketStatus.ACTIVE;
    public Ticket(String id, Vehicle v, Spot s, Instant entry) { this.id = id; this.vehicle = v; this.spot = s; this.entry = entry; }
    public synchronized boolean close() { if (status == TicketStatus.PAID) return false; status = TicketStatus.PAID; return true; }
    public String id() { return id; } public Vehicle vehicle() { return vehicle; } public Spot spot() { return spot; } public Instant entry() { return entry; }
}

public record Receipt(String ticketId, String plate, Duration parked, long feeRupees) {}

// ---------- strategies ----------
public interface SpotAssignmentStrategy { Optional<Spot> assign(ParkingLot lot, Vehicle v); }

/** Lowest floor first, then first free spot of the exact size. Try-assign makes it race-safe. */
public final class NearestFirstStrategy implements SpotAssignmentStrategy {
    public Optional<Spot> assign(ParkingLot lot, Vehicle v) {
        for (Floor f : lot.floors())
            for (Spot s : f.spots())
                if (s.size() == v.type().requiredSize() && s.assignIfFree(v)) return Optional.of(s);
        return Optional.empty();
    }
}

public interface PricingStrategy { long fee(Ticket t, Instant exit); }

/** First hour flat, then per started hour, rate by vehicle type. */
public final class HourlyPricing implements PricingStrategy {
    private final Map<VehicleType, Long> firstHour = Map.of(VehicleType.BIKE, 20L, VehicleType.CAR, 50L, VehicleType.TRUCK, 100L);
    private final Map<VehicleType, Long> perHour   = Map.of(VehicleType.BIKE, 10L, VehicleType.CAR, 30L, VehicleType.TRUCK, 80L);
    public long fee(Ticket t, Instant exit) {
        long minutes = Math.max(1, Duration.between(t.entry(), exit).toMinutes());
        long hours = (minutes + 59) / 60;                          // round up started hours
        VehicleType type = t.vehicle().type();
        return firstHour.get(type) + Math.max(0, hours - 1) * perHour.get(type);
    }
}

// ---------- service ----------
public class SpotNotAvailableException extends RuntimeException { public SpotNotAvailableException(String m) { super(m); } }
public class InvalidTicketException extends RuntimeException { public InvalidTicketException(String m) { super(m); } }

public final class ParkingService {
    private final ParkingLot lot;
    private final SpotAssignmentStrategy assignment;
    private final PricingStrategy pricing;
    private final Clock clock;
    private final Map<String, Ticket> activeTickets = new ConcurrentHashMap<>();
    private final Set<String> parkedPlates = ConcurrentHashMap.newKeySet();
    private final AtomicLong seq = new AtomicLong();

    public ParkingService(ParkingLot lot, SpotAssignmentStrategy a, PricingStrategy p, Clock clock) {
        this.lot = lot; this.assignment = a; this.pricing = p; this.clock = clock;
    }

    public Ticket park(Vehicle v) {
        if (!parkedPlates.add(v.plate())) throw new IllegalStateException(v.plate() + " is already parked");
        try {
            Spot spot = assignment.assign(lot, v)
                .orElseThrow(() -> new SpotNotAvailableException("No " + v.type().requiredSize() + " spot free"));
            Ticket t = new Ticket("T" + seq.incrementAndGet(), v, spot, clock.instant());
            activeTickets.put(t.id(), t);
            return t;
        } catch (RuntimeException e) {
            parkedPlates.remove(v.plate());
            throw e;
        }
    }

    public Receipt exit(String ticketId) {
        Ticket t = activeTickets.get(ticketId);
        if (t == null || !t.close()) throw new InvalidTicketException("Unknown or already used ticket " + ticketId);
        Instant now = clock.instant();
        long fee = pricing.fee(t, now);
        t.spot().release();
        activeTickets.remove(ticketId);
        parkedPlates.remove(t.vehicle().plate());
        return new Receipt(t.id(), t.vehicle().plate(), Duration.between(t.entry(), now), fee);
    }

    public Map<Integer, Map<SpotSize, Long>> availability() {
        Map<Integer, Map<SpotSize, Long>> out = new TreeMap<>();
        for (Floor f : lot.floors()) {
            Map<SpotSize, Long> m = new EnumMap<>(SpotSize.class);
            for (SpotSize s : SpotSize.values()) m.put(s, f.freeCount(s));
            out.put(f.number(), m);
        }
        return out;
    }
}

// ---------- demo ----------
public class Main {
    public static void main(String[] args) {
        List<Floor> floors = new ArrayList<>();
        for (int f = 0; f < 2; f++) {
            List<Spot> spots = new ArrayList<>();
            for (int i = 0; i < 2; i++) spots.add(new Spot(f + "-S" + i, f, SpotSize.SMALL));
            for (int i = 0; i < 3; i++) spots.add(new Spot(f + "-M" + i, f, SpotSize.MEDIUM));
            spots.add(new Spot(f + "-L0", f, SpotSize.LARGE));
            floors.add(new Floor(f, spots));
        }
        ParkingService svc = new ParkingService(new ParkingLot(floors), new NearestFirstStrategy(), new HourlyPricing(), Clock.systemUTC());
        Ticket t = svc.park(new Vehicle("MH01AB1234", VehicleType.CAR));
        System.out.println("Parked at " + t.spot().id() + ", availability " + svc.availability());
        System.out.println(svc.exit(t.id()));
    }
}
```

## 4. Concurrency

- Two gates racing for the same spot: `Spot.assignIfFree` is `synchronized` — only one wins; the loser continues scanning. Locking is per spot, so gates contend only on the same spot.
- `ConcurrentHashMap` for tickets; `Ticket.close()` prevents double exit; `parkedPlates` prevents the same vehicle parking twice.
- For very large lots, keep per-floor/per-size **free-spot queues** (`ConcurrentLinkedDeque<Spot>`) instead of scanning: O(1) assignment.

## 5. Extensions interviewers ask

| New requirement | Change |
|---|---|
| Weekend / night pricing | New `PricingStrategy` (or a composite that picks by time) |
| EV charging spots | `SpotSize`/`SpotFeature` + assignment rule; charging fee strategy |
| Bike can park in a car spot if bikes are full | Assignment strategy with fallback sizes |
| Display boards per floor | Observer: spots publish free/occupied events to boards |
| Reservations | `Reservation` entity with time window; assignment skips reserved spots |
| Multiple payment modes | `PaymentProcessor` strategy per mode |

> [!INTERVIEW] Show the **per-spot atomic assignment**, the **Strategy** seams (pricing, assignment), an injected **Clock** for testable fees, and how new requirements become new classes.
