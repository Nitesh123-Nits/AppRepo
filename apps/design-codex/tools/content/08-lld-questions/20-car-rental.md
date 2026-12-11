---
id: car-rental
title: Design a Car Rental System (Zoomcar / Hertz)
level: Medium
companies: Amazon, Microsoft, Uber, Ola, Zoomcar, Expedia, Goldman Sachs
summary: Branches, vehicles, availability by date range, reservations without double booking, pickup/return, pricing and late fees.
---
## 1. Requirements

- Branches (locations) with vehicles of types (HATCHBACK, SEDAN, SUV); each vehicle has a registration number and daily rate.
- Search available vehicles at a branch for a date range and type.
- Reserve → pick up → return (possibly late, with a late fee); cancel before pickup.
- A vehicle can't be reserved for overlapping periods.
- Pricing pluggable (weekday/weekend rates, long-rental discount); extras (insurance, GPS) — extension.

## 2. Model

```mermaid
classDiagram
  class Branch { id city List~Vehicle~ vehicles }
  class Vehicle { reg type dailyRate -List~Reservation~ reservations +isAvailable(DateRange r) }
  class DateRange { <<record>> from to +overlaps(o) +days() }
  class Reservation { id customer vehicle range status +pickup() +returnOn(date) }
  class PricingStrategy { <<interface>> +price(Vehicle v, DateRange r) long }
  class RentalService { +search() +reserve() +pickup() +returnVehicle() +cancel() }
  Branch o-- Vehicle
  Vehicle o-- Reservation
  Reservation --> DateRange
  RentalService --> PricingStrategy
```

```mermaid
stateDiagram-v2
  [*] --> RESERVED
  RESERVED --> PICKED_UP: pickup
  RESERVED --> CANCELLED: cancel
  PICKED_UP --> RETURNED: return (fee + late fee)
```

## 3. Code

```java
public enum VehicleType { HATCHBACK, SEDAN, SUV }
public enum ReservationStatus { RESERVED, PICKED_UP, RETURNED, CANCELLED }

public record DateRange(LocalDate from, LocalDate to) {                 // [from, to): returned on `to`
    public DateRange { if (!to.isAfter(from)) throw new IllegalArgumentException("to must be after from"); }
    public boolean overlaps(DateRange o) { return from.isBefore(o.to) && o.from.isBefore(to); }
    public long days() { return ChronoUnit.DAYS.between(from, to); }
}
public record Customer(String id, String name, String licence) {}

public final class Vehicle {
    private final String reg; private final VehicleType type; private final long dailyRate;
    private final List<Reservation> reservations = new ArrayList<>();
    public Vehicle(String reg, VehicleType type, long dailyRate) { this.reg = reg; this.type = type; this.dailyRate = dailyRate; }
    public synchronized boolean isAvailable(DateRange r) {
        return reservations.stream().filter(x -> x.status() == ReservationStatus.RESERVED || x.status() == ReservationStatus.PICKED_UP)
                           .noneMatch(x -> x.range().overlaps(r));
    }
    synchronized boolean tryReserve(Reservation res) { if (!isAvailable(res.range())) return false; reservations.add(res); return true; }
    public String reg() { return reg; } public VehicleType type() { return type; } public long dailyRate() { return dailyRate; }
}

public final class Reservation {
    private final String id; private final Customer customer; private final Vehicle vehicle; private final DateRange range; private final long quoted;
    private ReservationStatus status = ReservationStatus.RESERVED;
    Reservation(String id, Customer c, Vehicle v, DateRange r, long quoted) { this.id = id; customer = c; vehicle = v; range = r; this.quoted = quoted; }
    synchronized void moveTo(ReservationStatus expected, ReservationStatus next) {
        if (status != expected) throw new IllegalStateException("Reservation " + id + " is " + status + ", expected " + expected);
        status = next;
    }
    public synchronized ReservationStatus status() { return status; }
    public String id() { return id; } public Vehicle vehicle() { return vehicle; } public DateRange range() { return range; } public long quoted() { return quoted; }
}

public interface PricingStrategy { long price(Vehicle v, DateRange r); }
public final class WeekendAwarePricing implements PricingStrategy {
    public long price(Vehicle v, DateRange r) {
        long total = 0;
        for (LocalDate d = r.from(); d.isBefore(r.to()); d = d.plusDays(1)) {
            boolean weekend = d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY;
            total += weekend ? v.dailyRate() * 125 / 100 : v.dailyRate();
        }
        return r.days() >= 7 ? total * 90 / 100 : total;               // 10% off weekly rentals
    }
}

public record Branch(String id, String city, List<Vehicle> vehicles) {}

public final class RentalService {
    private static final long LATE_FEE_MULTIPLIER = 150;               // 1.5× daily rate per late day
    private final Map<String, Branch> branches = new HashMap<>();
    private final Map<String, Reservation> reservations = new ConcurrentHashMap<>();
    private final PricingStrategy pricing; private final AtomicLong seq = new AtomicLong();
    public RentalService(PricingStrategy pricing) { this.pricing = pricing; }
    public void addBranch(Branch b) { branches.put(b.id(), b); }

    public List<Vehicle> search(String branchId, VehicleType type, DateRange r) {
        return branches.get(branchId).vehicles().stream().filter(v -> v.type() == type && v.isAvailable(r))
            .sorted(Comparator.comparingLong(Vehicle::dailyRate)).toList();
    }
    public Reservation reserve(Customer c, String branchId, VehicleType type, DateRange r) {
        for (Vehicle v : search(branchId, type, r)) {
            Reservation res = new Reservation("R" + seq.incrementAndGet(), c, v, r, pricing.price(v, r));
            if (v.tryReserve(res)) { reservations.put(res.id(), res); return res; }   // atomic per vehicle
        }
        throw new IllegalStateException("No " + type + " available for " + r);
    }
    public void pickup(String id) { get(id).moveTo(ReservationStatus.RESERVED, ReservationStatus.PICKED_UP); }
    public void cancel(String id) { get(id).moveTo(ReservationStatus.RESERVED, ReservationStatus.CANCELLED); }
    /** Returns the final bill. */
    public long returnVehicle(String id, LocalDate returnedOn) {
        Reservation r = get(id);
        r.moveTo(ReservationStatus.PICKED_UP, ReservationStatus.RETURNED);
        long lateDays = Math.max(0, ChronoUnit.DAYS.between(r.range().to(), returnedOn));
        return r.quoted() + lateDays * r.vehicle().dailyRate() * LATE_FEE_MULTIPLIER / 100;
    }
    private Reservation get(String id) { return Optional.ofNullable(reservations.get(id)).orElseThrow(() -> new IllegalArgumentException("No reservation " + id)); }
}

public class Main {
    public static void main(String[] args) {
        RentalService svc = new RentalService(new WeekendAwarePricing());
        svc.addBranch(new Branch("BLR-1", "Bengaluru", List.of(
            new Vehicle("KA01AB1111", VehicleType.SUV, 3000), new Vehicle("KA01AB2222", VehicleType.SEDAN, 2000))));
        Customer cust = new Customer("c1", "Meera", "DL-0420");
        DateRange trip = new DateRange(LocalDate.of(2026, 12, 18), LocalDate.of(2026, 12, 21));   // Fri–Mon
        Reservation r = svc.reserve(cust, "BLR-1", VehicleType.SUV, trip);
        System.out.println(r.id() + " quoted ₹" + r.quoted());
        try { svc.reserve(new Customer("c2", "Ravi", "DL-1"), "BLR-1", VehicleType.SUV, new DateRange(LocalDate.of(2026, 12, 20), LocalDate.of(2026, 12, 22))); }
        catch (IllegalStateException e) { System.out.println(e.getMessage()); }
        svc.pickup(r.id());
        System.out.println("Final bill ₹" + svc.returnVehicle(r.id(), LocalDate.of(2026, 12, 22)));   // one day late
    }
}
```

## 4. Discussion

- **Availability = no overlapping active reservation** for the vehicle; the check-and-add is atomic per vehicle (`synchronized tryReserve`), so concurrent customers can't double-book.
- **Reservation state machine** with expected-state transitions blocks illegal flows (return before pickup, cancel after pickup).
- **Pricing Strategy** (weekend uplift, weekly discount); **late fee** policy could be its own strategy.
- **Extensions:** one-way rentals (return at a different branch → vehicle's branch changes), extras/insurance (Decorator on price), damage inspection at return, deposits/holds via payment service, vehicle maintenance blocks (a reservation-like blackout interval).
- For large fleets: availability index per (branch, type, day) counts — similar to [[hotel-reservation]].
