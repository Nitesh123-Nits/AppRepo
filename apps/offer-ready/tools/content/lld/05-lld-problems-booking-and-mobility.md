title: LLD Problems: Booking, Mobility and Commerce
blurb: Parking lot, elevator, BookMyShow, Splitwise, library, cart, food delivery, cab booking, payment gateway, ATM, hotel and movie tickets.
group: LLD Interview Problems

> [!NOTE] Every solution here is interview-sized: requirements, model, diagram, the core classes in compiling Java 21, and the follow-ups interviewers push on. For longer, fully runnable versions of several of these, see the Design Codex app.

## Design a Parking Lot
id: lld-parking-lot
level: Medium
time: 45
type: design
tags: lld, parking lot, strategy, factory, concurrency
compile: yes
related: strategy-pattern, singleton-pattern, lld-framework

### Quick
Model `ParkingLot` → `Floor`s → `Spot`s typed by size; `Vehicle` types map to compatible spot types; an `AllocationStrategy` (nearest, per-floor) picks a spot; entry issues a `Ticket`, exit computes the fee with a `FeeStrategy` and frees the spot. Allocation must be atomic so two cars can't take the same spot.

### Requirements
- **Functional**: multiple floors; spot types (bike, compact, large, EV); park → ticket; unpark → fee by duration and vehicle type; show free spots per floor/type.
- **Non-functional**: concurrent entry/exit gates; easy to add vehicle types and pricing rules.

### Entities and relationships
`ParkingLot` (composition of `Floor`), `Floor` (composition of `Spot`), `Spot` (type, occupied vehicle), `Vehicle` (plate, type), `Ticket` (id, spot, entry time), `AllocationStrategy`, `FeeStrategy`, `Gate`.

### Class diagram
```mermaid
classDiagram
    class ParkingLot { +park(Vehicle) Ticket +unpark(String ticketId) long }
    class Floor { +int number }
    class Spot { +String id +SpotType type +boolean free }
    class Ticket { +String id +Instant entry }
    class AllocationStrategy { <<interface>> +find(List~Floor~, VehicleType) Spot }
    class FeeStrategy { <<interface>> +fee(Ticket, Instant) long }
    ParkingLot "1" *-- "many" Floor
    Floor "1" *-- "many" Spot
    ParkingLot --> AllocationStrategy
    ParkingLot --> FeeStrategy
    Ticket --> Spot
```

### Design patterns
Strategy (allocation, fees), Factory (vehicle/spot creation), Singleton-like single lot instance via DI, Observer (display boards update on changes).

### Code
```java
enum VehicleType { BIKE, CAR, TRUCK }
enum SpotType { SMALL, MEDIUM, LARGE;
    static SpotType forVehicle(VehicleType v) { return switch (v) { case BIKE -> SMALL; case CAR -> MEDIUM; case TRUCK -> LARGE; }; } }
record Vehicle(String plate, VehicleType type) {}
final class Spot {
    final String id; final SpotType type; private final AtomicReference<Vehicle> parked = new AtomicReference<>();
    Spot(String id, SpotType type) { this.id = id; this.type = type; }
    boolean tryOccupy(Vehicle v) { return parked.compareAndSet(null, v); }   // atomic claim: no double allocation
    void release() { parked.set(null); }
    boolean isFree() { return parked.get() == null; }
}
record Ticket(String id, Vehicle vehicle, Spot spot, Instant entry) {}
interface FeeStrategy { long fee(Ticket t, Instant exit); }
final class HourlyFee implements FeeStrategy {
    private final Map<VehicleType, Long> perHour;
    HourlyFee(Map<VehicleType, Long> perHour) { this.perHour = perHour; }
    public long fee(Ticket t, Instant exit) {
        long hours = Math.max(1, (Duration.between(t.entry(), exit).toMinutes() + 59) / 60);
        return hours * perHour.get(t.vehicle().type());
    }
}
final class ParkingLot {
    private final List<Spot> spots; private final FeeStrategy fees;
    private final Map<String, Ticket> active = new ConcurrentHashMap<>();
    ParkingLot(List<Spot> spots, FeeStrategy fees) { this.spots = spots; this.fees = fees; }
    Ticket park(Vehicle v) {
        SpotType need = SpotType.forVehicle(v.type());
        for (Spot s : spots)                                        // nearest-first allocation strategy (simplified)
            if (s.type == need && s.isFree() && s.tryOccupy(v)) {
                Ticket t = new Ticket(UUID.randomUUID().toString(), v, s, Instant.now());
                active.put(t.id(), t);
                return t;
            }
        throw new IllegalStateException("Lot full for " + v.type());
    }
    long unpark(String ticketId, Instant exit) {
        Ticket t = active.remove(ticketId);
        if (t == null) throw new IllegalArgumentException("Unknown ticket");
        t.spot().release();
        return fees.fee(t, exit);
    }
}
```

### Extensibility
- New vehicle type (EV) → enum value + spot mapping + pricing entry; EV charging as a decorator on the fee.
- Allocation per gate proximity → new `AllocationStrategy`.
- Reservations → `Reservation` entity holding a spot for a window.

### Concurrency
Multiple gates may pick the same free spot: the CAS on `parked` makes the claim atomic; losers continue scanning. Per-type free-spot queues (`ConcurrentLinkedQueue<Spot>`) give `O(1)` allocation at scale.

### Follow-ups
- How do you show live free counts per floor? (Observer updates counters, or `LongAdder` per floor/type.)
- Lost ticket handling? (Max daily fee, lookup by plate.)
- How would this become a multi-lot service? (Spot inventory in a DB with conditional updates; see the HLD view.)

### Improvements
Free-spot indexes per type and floor, payment integration, persistence with optimistic locking, pricing rules engine.

## Design an Elevator System
id: lld-elevator-system
level: Hard
time: 45
type: design
tags: lld, elevator, state, strategy, scheduling
compile: yes
related: state-pattern, strategy-pattern, mediator-pattern

### Quick
`ElevatorController` (mediator) receives hall calls and assigns them to an `Elevator` using a `DispatchStrategy` (nearest car moving in the right direction, then idle car). Each elevator keeps up and down stop sets and runs a SCAN/LOOK policy: serve stops in the current direction, then reverse. States: IDLE, MOVING_UP, MOVING_DOWN, DOORS_OPEN, MAINTENANCE.

### Requirements
- **Functional**: N elevators, M floors; hall calls (floor + direction); car calls (destination); capacity limit; display current floor/direction; emergency/maintenance mode.
- **Non-functional**: minimise wait time; avoid starvation; thread-safe request handling.

### Entities and relationships
`ElevatorController` 1→* `Elevator`; `Elevator` has `State`, `Direction`, stop sets; `Request` (floor, direction, type); `DispatchStrategy`.

### Class diagram
```mermaid
classDiagram
    class ElevatorController { +call(int floor, Direction d) +step() }
    class Elevator { +int floor +Direction dir +addStop(int) +step() }
    class DispatchStrategy { <<interface>> +choose(List~Elevator~, int floor, Direction d) Elevator }
    ElevatorController "1" *-- "many" Elevator
    ElevatorController --> DispatchStrategy
```

### Design patterns
State (elevator modes), Strategy (dispatch algorithm), Mediator (controller coordinates cars and buttons), Observer (displays).

### Code
```java
enum Direction { UP, DOWN, IDLE }
final class Elevator {
    final int id; int floor; Direction dir = Direction.IDLE;
    private final TreeSet<Integer> up = new TreeSet<>(), down = new TreeSet<>();
    Elevator(int id) { this.id = id; }
    synchronized void addStop(int f) { if (f > floor) up.add(f); else if (f < floor) down.add(f); }
    synchronized boolean idle() { return up.isEmpty() && down.isEmpty(); }
    synchronized void step() {                                   // LOOK: continue in direction while stops remain
        if (dir != Direction.DOWN && !up.isEmpty()) { dir = Direction.UP; floor++; if (up.remove(floor)) openDoors(); }
        else if (!down.isEmpty()) { dir = Direction.DOWN; floor--; if (down.remove(floor)) openDoors(); }
        else if (!up.isEmpty()) { dir = Direction.UP; }
        else dir = Direction.IDLE;
    }
    private void openDoors() { System.out.println("Elevator " + id + " stops at " + floor); }
}
interface DispatchStrategy { Elevator choose(List<Elevator> cars, int floor, Direction d); }
final class NearestSuitable implements DispatchStrategy {
    public Elevator choose(List<Elevator> cars, int floor, Direction d) {
        return cars.stream().min(Comparator.comparingInt(e -> cost(e, floor, d))).orElseThrow();
    }
    private int cost(Elevator e, int floor, Direction d) {
        int dist = Math.abs(e.floor - floor);
        boolean onTheWay = (e.dir == Direction.UP && d == Direction.UP && e.floor <= floor)
                        || (e.dir == Direction.DOWN && d == Direction.DOWN && e.floor >= floor);
        return e.dir == Direction.IDLE || onTheWay ? dist : dist + 100;   // penalise cars moving away
    }
}
final class ElevatorController {
    private final List<Elevator> cars; private final DispatchStrategy strategy;
    ElevatorController(List<Elevator> cars, DispatchStrategy strategy) { this.cars = cars; this.strategy = strategy; }
    void call(int floor, Direction d) { strategy.choose(cars, floor, d).addStop(floor); }
    void tick() { cars.forEach(Elevator::step); }
}
```

### Extensibility
Peak-hour strategies (zone-based dispatch, destination dispatch), VIP/service modes as states, weight sensors rejecting stops when full.

### Concurrency
Hall calls arrive from many threads; per-elevator synchronized stop sets and a single-threaded simulation tick (or one thread per car) keep state consistent.

### Follow-ups
- How do you avoid starvation of a far floor? (LOOK guarantees eventual service; add aging to the cost.)
- How would destination dispatch (passengers enter destination in the lobby) change the design?

### Improvements
Time-based simulation clock, metrics for average wait, fault handling (car out of service → reassign its hall calls).

## Design BookMyShow (movie ticketing platform)
id: lld-bookmyshow
level: Hard
time: 50
type: design
tags: lld, bookmyshow, seat locking, booking, concurrency
compile: yes
related: lld-movie-ticket-booking, hld-ticket-booking-system, jpa-optimistic-pessimistic-locking

### Quick
Hierarchy: `City` → `Theatre` → `Screen` → `Seat`; `Movie` + `Show` (screen, start time, price by seat category). Booking flow: user selects seats → **temporary hold** with expiry (seat lock) → payment → confirm booking or release on failure/timeout. The core challenge is preventing double booking under concurrency.

### Requirements
- **Functional**: search movies by city; list shows; view seat map; hold seats for N minutes; pay; confirm; cancel/refund.
- **Non-functional**: no double booking; holds expire automatically; high read traffic on seat maps.

### Entities and relationships
`Movie`, `Theatre` 1→* `Screen` 1→* `Seat`, `Show` (movie, screen, time), `ShowSeat` (show-specific status: AVAILABLE/HELD/BOOKED, holder, holdExpiry), `Booking` (user, show, seats, status, amount), `Payment`, `SeatLockService`.

### Class diagram
```mermaid
classDiagram
    class Show { +String id +Movie movie +Screen screen +LocalDateTime start }
    class ShowSeat { +String seatId +SeatStatus status +String heldBy +Instant holdUntil }
    class Booking { +String id +BookingStatus status +long amount }
    class SeatLockService { +hold(showId, seats, user) +release(...) +confirm(...) }
    Show "1" *-- "many" ShowSeat
    Booking "1" --> "many" ShowSeat
    SeatLockService --> ShowSeat
```

### Design patterns
State (booking/seat status), Strategy (pricing: weekday/weekend, seat category), Observer (notifications), Facade (`BookingService` orchestrating hold → pay → confirm).

### Code
```java
enum SeatStatus { AVAILABLE, HELD, BOOKED }
final class ShowSeat {
    final String seatId; SeatStatus status = SeatStatus.AVAILABLE; String heldBy; Instant holdUntil;
    ShowSeat(String seatId) { this.seatId = seatId; }
}
final class ShowSeatMap {
    private final Map<String, ShowSeat> seats = new HashMap<>();
    ShowSeatMap(List<String> ids) { ids.forEach(id -> seats.put(id, new ShowSeat(id))); }

    synchronized boolean hold(List<String> ids, String user, Duration ttl, Instant now) {   // all-or-nothing
        for (String id : ids) {
            ShowSeat s = seats.get(id);
            boolean expiredHold = s.status == SeatStatus.HELD && s.holdUntil.isBefore(now);
            if (s.status == SeatStatus.BOOKED || (s.status == SeatStatus.HELD && !expiredHold)) return false;
        }
        for (String id : ids) { ShowSeat s = seats.get(id); s.status = SeatStatus.HELD; s.heldBy = user; s.holdUntil = now.plus(ttl); }
        return true;
    }
    synchronized void confirm(List<String> ids, String user, Instant now) {
        for (String id : ids) {
            ShowSeat s = seats.get(id);
            if (s.status != SeatStatus.HELD || !user.equals(s.heldBy) || s.holdUntil.isBefore(now))
                throw new IllegalStateException("Hold expired for " + id);
        }
        ids.forEach(id -> seats.get(id).status = SeatStatus.BOOKED);
    }
    synchronized void release(List<String> ids, String user) {
        for (String id : ids) { ShowSeat s = seats.get(id); if (s.status == SeatStatus.HELD && user.equals(s.heldBy)) s.status = SeatStatus.AVAILABLE; }
    }
}
```

### Extensibility
Coupons/offers via pricing strategies, food add-ons as booking line items, multiple payment providers behind an interface, waitlists.

### Concurrency
In-memory: lock per show (shown) so holds on different shows don't contend. In production: a DB row per show-seat with conditional updates (`UPDATE show_seat SET status='HELD', held_by=?, hold_until=? WHERE show_id=? AND seat_id IN (...) AND (status='AVAILABLE' OR hold_until < now())` and check the row count), or Redis `SET NX PX` per seat; a sweeper or TTL releases expired holds.

### Follow-ups
- Payment succeeds after the hold expired: what now? (Refund automatically or re-hold if still free; idempotent confirm.)
- How do you scale seat-map reads for a blockbuster release? (Cache seat maps with short TTL, push updates via WebSocket.)

### Improvements
Persisted state machine for bookings, idempotency keys on confirm, audit trail, partial refunds.

## Design Splitwise
id: lld-splitwise
level: Medium
time: 45
type: design
tags: lld, splitwise, expense sharing, strategy, balances
compile: yes
related: strategy-pattern, lld-digital-wallet

### Quick
Users create groups and add expenses; a `SplitStrategy` (equal, exact, percentage, shares) turns an expense into per-user owed amounts; a `BalanceSheet` keeps net balances per pair (or per user) and a simplification step minimises the number of settlements (greedy max-creditor/max-debtor matching).

### Requirements
- **Functional**: users, groups, add expense (payer, participants, split type), view balances (per user, per group), settle up, simplify debts.
- **Non-functional**: money accuracy (minor units, rounding remainder rules), auditability.

### Entities and relationships
`User`, `Group` (members, expenses), `Expense` (payer, amount, splits), `Split` (user, amount), `SplitStrategy`, `BalanceSheet` (net per user), `Settlement`.

### Class diagram
```mermaid
classDiagram
    class Expense { +String payer +long amount +List~Split~ splits }
    class SplitStrategy { <<interface>> +split(long amount, List~String~ users, List~Long~ params) List~Split~ }
    class BalanceSheet { +apply(Expense) +simplify() List~Settlement~ }
    Expense "1" *-- "many" Split
    BalanceSheet --> Expense
    SplitStrategy <|.. EqualSplit
    SplitStrategy <|.. PercentSplit
```

### Design patterns
Strategy (split types), Factory (create strategy from type), Observer (notify members of new expenses).

### Code
```java
record Split(String user, long amount) {}
interface SplitStrategy { List<Split> split(long amount, List<String> users, List<Long> params); }
final class EqualSplit implements SplitStrategy {
    public List<Split> split(long amount, List<String> users, List<Long> p) {
        long base = amount / users.size(), rem = amount % users.size();
        List<Split> out = new ArrayList<>();
        for (int i = 0; i < users.size(); i++) out.add(new Split(users.get(i), base + (i < rem ? 1 : 0)));  // distribute paise remainder
        return out;
    }
}
final class PercentSplit implements SplitStrategy {
    public List<Split> split(long amount, List<String> users, List<Long> pct) {
        if (pct.stream().mapToLong(Long::longValue).sum() != 100) throw new IllegalArgumentException("must total 100%");
        List<Split> out = new ArrayList<>(); long used = 0;
        for (int i = 0; i < users.size(); i++) {
            long share = i == users.size() - 1 ? amount - used : amount * pct.get(i) / 100;
            used += share; out.add(new Split(users.get(i), share));
        }
        return out;
    }
}
final class BalanceSheet {
    private final Map<String, Long> net = new HashMap<>();          // + is owed money, - owes money
    void apply(String payer, long amount, List<Split> splits) {
        net.merge(payer, amount, Long::sum);
        for (Split s : splits) net.merge(s.user(), -s.amount(), Long::sum);
    }
    List<String> simplify() {                                        // greedy: biggest debtor pays biggest creditor
        PriorityQueue<Map.Entry<String, Long>> cred = new PriorityQueue<>((a, b) -> Long.compare(b.getValue(), a.getValue()));
        PriorityQueue<Map.Entry<String, Long>> debt = new PriorityQueue<>(Comparator.comparingLong(Map.Entry::getValue));
        net.forEach((u, v) -> { if (v > 0) cred.add(new AbstractMap.SimpleEntry<>(u, v)); else if (v < 0) debt.add(new AbstractMap.SimpleEntry<>(u, v)); });
        List<String> tx = new ArrayList<>();
        while (!cred.isEmpty() && !debt.isEmpty()) {
            var c = cred.poll(); var d = debt.poll();
            long amt = Math.min(c.getValue(), -d.getValue());
            tx.add(d.getKey() + " pays " + c.getKey() + " " + amt);
            if (c.getValue() - amt > 0) cred.add(new AbstractMap.SimpleEntry<>(c.getKey(), c.getValue() - amt));
            if (d.getValue() + amt < 0) debt.add(new AbstractMap.SimpleEntry<>(d.getKey(), d.getValue() + amt));
        }
        return tx;
    }
}
```

### Extensibility
New split types are new strategies; multi-currency via `Money` with currency and FX snapshot per expense; recurring expenses as scheduled commands.

### Concurrency
Expenses within a group modify shared balances: serialise per group (single-writer per group, or DB transaction updating balance rows with optimistic locking).

### Follow-ups
- Is the greedy simplification optimal? (It's at most n−1 transactions; the true minimum is NP-hard in general.)
- How do you handle edits/deletes of past expenses? (Reverse the old effect, apply the new one; keep an audit log.)

### Improvements
Event-sourced ledger of expenses, per-pair balances for "who owes whom" views, settlement via payment integration.

## Design a Library Management System
id: lld-library-management
level: Easy
time: 40
type: design
tags: lld, library, reservations, fines, observer
compile: yes
related: observer-pattern, strategy-pattern

### Quick
Separate the catalogue `Book` (title, ISBN) from physical `BookCopy` items (barcode, status). `Member`s borrow copies (`Loan` with due date) subject to a borrowing limit; returns compute fines via a `FinePolicy`; reservations queue members for a title and notify the next one when a copy returns.

### Requirements
- **Functional**: add books/copies, search by title/author/ISBN, issue, return, renew, reserve, fines, member limits.
- **Non-functional**: consistent copy status; simple rule changes (limits, fine rates).

### Entities and relationships
`Book` 1→* `BookCopy`, `Member` 1→* `Loan`, `Reservation` queue per `Book`, `FinePolicy`, `Librarian`/`LibraryService`.

### Class diagram
```mermaid
classDiagram
    class Book { +String isbn +String title }
    class BookCopy { +String barcode +CopyStatus status }
    class Loan { +BookCopy copy +Member member +LocalDate due }
    class LibraryService { +issue(memberId, barcode) Loan +returnCopy(barcode) long }
    Book "1" *-- "many" BookCopy
    Member "1" --> "many" Loan
    LibraryService --> FinePolicy
```

### Design patterns
Strategy (fine policy, loan duration by member type), Observer (reservation notifications), Repository for storage.

### Code
```java
enum CopyStatus { AVAILABLE, LOANED, RESERVED, LOST }
record Book(String isbn, String title, String author) {}
final class BookCopy { final String barcode; final Book book; CopyStatus status = CopyStatus.AVAILABLE;
    BookCopy(String barcode, Book book) { this.barcode = barcode; this.book = book; } }
record Loan(BookCopy copy, String memberId, LocalDate due) {}
interface FinePolicy { long fine(LocalDate due, LocalDate returned); }
final class PerDayFine implements FinePolicy {
    public long fine(LocalDate due, LocalDate ret) { long late = ChronoUnit.DAYS.between(due, ret); return Math.max(0, late) * 1000; }
}
final class LibraryService {
    private final Map<String, BookCopy> copies = new HashMap<>();
    private final Map<String, Loan> loans = new HashMap<>();
    private final Map<String, Integer> activeLoans = new HashMap<>();
    private final Map<String, Deque<String>> reservations = new HashMap<>();   // isbn -> member queue
    private final FinePolicy fines; private final int maxLoans;
    LibraryService(FinePolicy fines, int maxLoans) { this.fines = fines; this.maxLoans = maxLoans; }
    void addCopy(BookCopy c) { copies.put(c.barcode, c); }
    synchronized Loan issue(String memberId, String barcode, LocalDate today) {
        BookCopy c = copies.get(barcode);
        if (c == null || c.status != CopyStatus.AVAILABLE) throw new IllegalStateException("Not available");
        if (activeLoans.getOrDefault(memberId, 0) >= maxLoans) throw new IllegalStateException("Limit reached");
        c.status = CopyStatus.LOANED;
        Loan l = new Loan(c, memberId, today.plusDays(14));
        loans.put(barcode, l); activeLoans.merge(memberId, 1, Integer::sum);
        return l;
    }
    synchronized long returnCopy(String barcode, LocalDate today) {
        Loan l = loans.remove(barcode);
        if (l == null) throw new IllegalStateException("Not on loan");
        activeLoans.merge(l.memberId(), -1, Integer::sum);
        Deque<String> q = reservations.getOrDefault(l.copy().book.isbn(), new ArrayDeque<>());
        l.copy().status = q.isEmpty() ? CopyStatus.AVAILABLE : CopyStatus.RESERVED;   // notify q.peek() in real code
        return fines.fine(l.due(), today);
    }
    synchronized void reserve(String isbn, String memberId) { reservations.computeIfAbsent(isbn, k -> new ArrayDeque<>()).add(memberId); }
}
```

### Extensibility
Member tiers with different limits/durations (strategy), e-books with licence counts, inter-branch transfers.

### Concurrency
Issue/return on the same copy must be atomic: synchronized service here; DB conditional update on copy status in production.

### Follow-ups
- How do reservations expire if the member doesn't collect the book?
- How would search scale? (Full-text index on title/author.)

### Improvements
Notifications service, overdue reminders job, barcode scanning integration.

## Design an Amazon-style Shopping Cart
id: lld-shopping-cart
level: Medium
time: 40
type: design
tags: lld, shopping cart, pricing, promotions, checkout
compile: yes
related: strategy-pattern, decorator-pattern, lld-inventory-management

### Quick
`Cart` holds `CartItem`s (product snapshot, quantity); a `PricingEngine` applies an ordered chain of `Promotion` rules (item discounts, buy-X-get-Y, cart-level coupons) to produce a `PriceBreakdown`; checkout reserves inventory, takes payment and turns the cart into an `Order` with price snapshots.

### Requirements
- **Functional**: add/remove/update items, apply coupons, compute totals with taxes and promotions, save for later, checkout.
- **Non-functional**: price correctness, explainable breakdown, inventory checked at checkout, carts survive sessions.

### Entities and relationships
`Cart` 1→* `CartItem`, `Product`, `Promotion` (interface), `PricingEngine`, `Coupon`, `Order`, `InventoryService`, `PaymentService`.

### Class diagram
```mermaid
classDiagram
    class Cart { +add(Product, int) +remove(String sku) +items() }
    class CartItem { +String sku +long unitPrice +int qty }
    class Promotion { <<interface>> +apply(PriceContext) }
    class PricingEngine { +price(Cart, List~Promotion~) PriceBreakdown }
    Cart "1" *-- "many" CartItem
    PricingEngine --> Promotion
```

### Design patterns
Strategy/Chain (promotions), Builder (order creation), Facade (checkout), Observer (price-drop alerts).

### Code
```java
record CartItem(String sku, long unitPriceMinor, int qty) { long lineTotal() { return unitPriceMinor * qty; } }
final class Cart {
    private final Map<String, CartItem> items = new LinkedHashMap<>();
    void add(String sku, long price, int qty) {
        if (qty <= 0) throw new IllegalArgumentException("qty");
        items.merge(sku, new CartItem(sku, price, qty), (a, b) -> new CartItem(sku, a.unitPriceMinor(), a.qty() + b.qty()));
    }
    void remove(String sku) { items.remove(sku); }
    Collection<CartItem> items() { return items.values(); }
}
final class PriceContext {
    final List<CartItem> items; long discount; final List<String> applied = new ArrayList<>();
    PriceContext(Collection<CartItem> items) { this.items = List.copyOf(items); }
    long subtotal() { return items.stream().mapToLong(CartItem::lineTotal).sum(); }
}
interface Promotion { void apply(PriceContext ctx); }
final class BuyXGetYFree implements Promotion {
    private final String sku; private final int x, y;
    BuyXGetYFree(String sku, int x, int y) { this.sku = sku; this.x = x; this.y = y; }
    public void apply(PriceContext c) {
        for (CartItem i : c.items) if (i.sku().equals(sku)) {
            long free = (long) (i.qty() / (x + y)) * y;
            if (free > 0) { c.discount += free * i.unitPriceMinor(); c.applied.add("B" + x + "G" + y + " " + sku); }
        }
    }
}
final class PercentCoupon implements Promotion {
    private final int pct; private final long minSpend;
    PercentCoupon(int pct, long minSpend) { this.pct = pct; this.minSpend = minSpend; }
    public void apply(PriceContext c) {
        long base = c.subtotal() - c.discount;
        if (base >= minSpend) { c.discount += base * pct / 100; c.applied.add(pct + "% coupon"); }
    }
}
final class PricingEngine {
    long total(Cart cart, List<Promotion> promos) {
        PriceContext ctx = new PriceContext(cart.items());
        promos.forEach(p -> p.apply(ctx));                // order matters: item-level before cart-level
        return Math.max(0, ctx.subtotal() - ctx.discount);
    }
}
```

### Extensibility
New promotion = new class; promotion eligibility rules (user segment, dates) as composable predicates; tax strategies per region.

### Concurrency
Carts are per user (low contention); checkout must atomically reserve inventory (conditional decrement) and use an idempotency key for payment.

### Follow-ups
- Price changed between add-to-cart and checkout: what does the user pay? (Re-price at checkout and show the change.)
- How do you prevent stacking incompatible coupons? (Promotion groups with exclusivity rules.)

### Improvements
Persist carts (Redis/DB), guest-to-user cart merge, promotion rules engine with priorities.

## Design a Food Delivery System (Swiggy/Zomato LLD)
id: lld-food-delivery
level: Hard
time: 50
type: design
tags: lld, food delivery, order state, assignment strategy, observer
compile: yes
related: state-pattern, strategy-pattern, hld-swiggy-zomato

### Quick
`Restaurant` with `Menu`; `Customer` places an `Order` (items, address, payment); the order moves through a state machine (PLACED → ACCEPTED → PREPARING → READY → PICKED_UP → DELIVERED, or CANCELLED); a `DeliveryAssignmentStrategy` picks a `DeliveryPartner` (nearest available, load-balanced); observers notify customer, restaurant and partner on every transition.

### Requirements
- **Functional**: browse restaurants/menus, cart and order, restaurant accept/reject, partner assignment, live status, cancellation rules, ratings.
- **Non-functional**: valid transitions only; assignment fairness; extensible notification channels.

### Entities and relationships
`Restaurant` 1→* `MenuItem`, `Order` 1→* `OrderItem`, `DeliveryPartner` (location, availability), `OrderStatus`, `AssignmentStrategy`, `NotificationService`.

### Class diagram
```mermaid
classDiagram
    class Order { +String id +OrderStatus status +transition(OrderStatus) }
    class DeliveryPartner { +String id +double lat +double lng +boolean available }
    class AssignmentStrategy { <<interface>> +assign(Order, List~DeliveryPartner~) DeliveryPartner }
    class OrderListener { <<interface>> +onStatus(Order) }
    Order --> DeliveryPartner
    OrderService --> AssignmentStrategy
    OrderService --> OrderListener
```

### Design patterns
State (order lifecycle via a transition table), Strategy (assignment, ETA), Observer (notifications), Factory (payment method).

### Code
```java
enum OrderStatus { PLACED, ACCEPTED, PREPARING, READY, PICKED_UP, DELIVERED, CANCELLED;
    private static final Map<OrderStatus, Set<OrderStatus>> NEXT = Map.of(
        PLACED, EnumSet.of(ACCEPTED, CANCELLED), ACCEPTED, EnumSet.of(PREPARING, CANCELLED),
        PREPARING, EnumSet.of(READY), READY, EnumSet.of(PICKED_UP), PICKED_UP, EnumSet.of(DELIVERED),
        DELIVERED, EnumSet.noneOf(OrderStatus.class), CANCELLED, EnumSet.noneOf(OrderStatus.class));
    boolean canMoveTo(OrderStatus n) { return NEXT.get(this).contains(n); } }
final class FoodOrder {
    final String id; private OrderStatus status = OrderStatus.PLACED; String partnerId;
    FoodOrder(String id) { this.id = id; }
    synchronized void moveTo(OrderStatus next) {
        if (!status.canMoveTo(next)) throw new IllegalStateException(status + " -> " + next);
        status = next;
    }
    OrderStatus status() { return status; }
}
record Partner(String id, double lat, double lng, int activeOrders) {}
interface AssignmentStrategy { Optional<Partner> assign(double lat, double lng, List<Partner> free); }
final class NearestLeastLoaded implements AssignmentStrategy {
    public Optional<Partner> assign(double lat, double lng, List<Partner> free) {
        return free.stream().min(Comparator.comparingDouble((Partner p) -> Math.hypot(p.lat() - lat, p.lng() - lng))
                                       .thenComparingInt(Partner::activeOrders));
    }
}
interface OrderListener { void onStatus(FoodOrder o); }
final class OrderService {
    private final List<OrderListener> listeners = new CopyOnWriteArrayList<>();
    void subscribe(OrderListener l) { listeners.add(l); }
    void update(FoodOrder o, OrderStatus next) { o.moveTo(next); listeners.forEach(l -> l.onStatus(o)); }
}
```

### Extensibility
Batched deliveries (one partner, multiple orders) as a new assignment strategy; surge delivery fees; scheduled orders.

### Concurrency
Two dispatch threads must not assign the same partner: claim partners atomically (CAS on availability or DB conditional update); order transitions are synchronized per order.

### Follow-ups
- What if the restaurant doesn't accept within 3 minutes? (Timer → auto-cancel + refund; scheduled command.)
- How do you compute ETA? (Prep time estimate + travel time from a routing service.)

### Improvements
Event-sourced order timeline, geo-index of partners, retry/backoff for assignment.

## Design a Cab Booking System (Uber LLD)
id: lld-cab-booking
level: Hard
time: 50
type: design
tags: lld, cab booking, matching, pricing, state
compile: yes
related: strategy-pattern, state-pattern, hld-uber

### Quick
Riders request trips (pickup, drop, vehicle type); a `MatchingStrategy` finds nearby available drivers (via a spatial index such as a grid/geohash) and offers the ride; on accept the `Trip` moves REQUESTED → ACCEPTED → STARTED → COMPLETED (or CANCELLED); a `FareStrategy` computes the fare (base + distance + time, × surge). Drivers must be claimed atomically.

### Requirements
- **Functional**: register riders/drivers, driver location updates and availability, request/cancel ride, match, start/end trip, fare, rating, payment.
- **Non-functional**: fast nearest-driver lookup, no double assignment, extensible pricing.

### Entities and relationships
`Rider`, `Driver` (vehicle, location, status), `Trip` (rider, driver, route, status, fare), `Location`, `MatchingStrategy`, `FareStrategy`, `LocationIndex`.

### Class diagram
```mermaid
classDiagram
    class Trip { +String id +TripStatus status +Driver driver +Rider rider }
    class Driver { +String id +Location loc +DriverStatus status }
    class LocationIndex { +update(Driver) +nearby(Location, double km) List~Driver~ }
    class MatchingStrategy { <<interface>> +match(TripRequest) Optional~Driver~ }
    Trip --> Driver
    Trip --> Rider
    MatchingStrategy --> LocationIndex
```

### Design patterns
Strategy (matching, fares, surge), State (trip lifecycle), Observer (status push to rider app), Singleton-ish location index service.

### Code
```java
record Location(double lat, double lng) { double distanceTo(Location o) { return Math.hypot(lat - o.lat, lng - o.lng) * 111; } }
final class Driver {
    final String id; volatile Location loc; final AtomicBoolean available = new AtomicBoolean(true);
    Driver(String id, Location loc) { this.id = id; this.loc = loc; }
}
final class GridIndex {                                    // cell ≈ 1 km; real systems use geohash/H3/S2
    private final Map<Long, Set<Driver>> cells = new ConcurrentHashMap<>();
    private static long cell(Location l) { return ((long) Math.floor(l.lat() * 100) << 32) ^ (long) Math.floor(l.lng() * 100); }
    void put(Driver d) { cells.computeIfAbsent(cell(d.loc), k -> ConcurrentHashMap.newKeySet()).add(d); }
    void move(Driver d, Location to) { cells.getOrDefault(cell(d.loc), Set.of()).remove(d); d.loc = to; put(d); }
    List<Driver> near(Location l) {
        List<Driver> out = new ArrayList<>();
        for (int dx = -1; dx <= 1; dx++) for (int dy = -1; dy <= 1; dy++)
            out.addAll(cells.getOrDefault(cell(new Location(l.lat() + dx / 100.0, l.lng() + dy / 100.0)), Set.of()));
        return out;
    }
}
final class Matcher {
    private final GridIndex index;
    Matcher(GridIndex index) { this.index = index; }
    Optional<Driver> match(Location pickup) {
        List<Driver> c = index.near(pickup);
        c.sort(Comparator.comparingDouble(d -> d.loc.distanceTo(pickup)));
        for (Driver d : c) if (d.available.compareAndSet(true, false)) return Optional.of(d);   // atomic claim
        return Optional.empty();
    }
}
interface FareStrategy { long fare(double km, long minutes); }
record SurgeFare(long base, long perKm, long perMin, double surge) implements FareStrategy {
    public long fare(double km, long min) { return Math.round((base + km * perKm + min * perMin) * surge); }
}
```

### Extensibility
Pool rides (multiple riders per trip), scheduled rides, new vehicle classes, driver incentives; ETA/routing provider behind an interface.

### Concurrency
Location updates every few seconds per driver (concurrent index), atomic driver claim, trip transitions synchronized; offer timeouts return the driver to the pool.

### Follow-ups
- Driver declines or times out: re-offer to the next candidate; cap attempts.
- How does surge pricing get computed? (Demand/supply ratio per geo cell over a sliding window.)

### Improvements
Geohash/H3 index, ranking by ETA not straight-line distance, persistence of trips and an event log for disputes.

## Design a Payment Gateway (LLD)
id: lld-payment-gateway
level: Hard
time: 50
type: design
tags: lld, payment gateway, idempotency, state machine, adapter
compile: yes
related: idempotency, adapter-pattern, hld-payment-system

### Quick
Merchants create a `PaymentIntent` (amount, currency, idempotency key); a `PaymentMethod` (card, UPI, wallet, netbanking) is routed through a `ProcessorRouter` to a provider `Adapter`; the payment moves CREATED → AUTHORIZED → CAPTURED (or FAILED/REFUNDED) with every transition persisted; webhooks notify merchants; retries are idempotent.

### Requirements
- **Functional**: create payment, authorize/capture, refunds (full/partial), webhooks, payment status queries, multiple providers.
- **Non-functional**: exactly-once effects (idempotency), auditability, provider failover, PCI scope minimisation.

### Entities and relationships
`Merchant`, `PaymentIntent`, `PaymentAttempt` (per provider try), `Refund`, `ProcessorAdapter` (interface), `ProcessorRouter`, `IdempotencyStore`, `WebhookDispatcher`.

### Class diagram
```mermaid
classDiagram
    class PaymentService { +create(req, idemKey) Payment +capture(id) +refund(id, amount) }
    class Payment { +String id +PaymentStatus status +long amount +String currency }
    class ProcessorAdapter { <<interface>> +authorize(Payment) ProviderResult }
    class ProcessorRouter { +route(Payment) ProcessorAdapter }
    PaymentService --> ProcessorRouter
    ProcessorRouter --> ProcessorAdapter
    ProcessorAdapter <|.. CardProcessor
    ProcessorAdapter <|.. UpiProcessor
```

### Design patterns
Adapter (provider SDKs), Strategy (routing by method/cost/success rate), State (payment lifecycle), Observer (webhooks), Chain of Responsibility (fraud/risk checks).

### Code
```java
enum PaymentStatus { CREATED, AUTHORIZED, CAPTURED, FAILED, REFUNDED }
final class Payment {
    final String id; final long amount; final String currency; PaymentStatus status = PaymentStatus.CREATED; long refunded;
    Payment(String id, long amount, String currency) { this.id = id; this.amount = amount; this.currency = currency; }
}
record ProviderResult(boolean ok, String providerRef, String error) {}
interface ProcessorAdapter { ProviderResult authorize(Payment p); ProviderResult capture(Payment p); }
final class PaymentService {
    private final Map<String, Payment> byIdemKey = new ConcurrentHashMap<>();
    private final Function<Payment, ProcessorAdapter> router;
    PaymentService(Function<Payment, ProcessorAdapter> router) { this.router = router; }

    Payment pay(String idemKey, long amount, String currency) {
        Payment p = byIdemKey.computeIfAbsent(idemKey, k -> new Payment(UUID.randomUUID().toString(), amount, currency));
        if (p.amount != amount) throw new IllegalArgumentException("Idempotency key reused with a different amount");
        synchronized (p) {
            if (p.status != PaymentStatus.CREATED) return p;                  // replay: return existing result
            ProviderResult r = router.apply(p).authorize(p);
            p.status = r.ok() ? PaymentStatus.AUTHORIZED : PaymentStatus.FAILED;
            return p;
        }
    }
    void refund(Payment p, long amount) {
        synchronized (p) {
            if (p.status != PaymentStatus.CAPTURED) throw new IllegalStateException("Only captured payments can be refunded");
            if (p.refunded + amount > p.amount) throw new IllegalArgumentException("Refund exceeds captured amount");
            p.refunded += amount;
            if (p.refunded == p.amount) p.status = PaymentStatus.REFUNDED;
        }
    }
}
```

### Extensibility
New provider = new adapter + routing rule; smart routing by success rate; 3-D Secure / OTP step as an extra state (REQUIRES_ACTION).

### Concurrency
Idempotency key map (unique constraint in the DB) prevents duplicate charges; per-payment locking (or optimistic version) for transitions; provider timeouts lead to a PENDING state resolved by status polling/webhooks, never blind retries.

### Follow-ups
- Provider times out: did the charge happen? (Mark PENDING, reconcile via status API/webhook; retry only with the provider's idempotency key.)
- How do you avoid storing card numbers? (Tokenisation via a vault/provider; keep PCI scope minimal.)

### Improvements
Double-entry ledger for money movements, reconciliation jobs against provider settlement files, outbox for webhooks.

## Design an ATM Machine
id: lld-atm-machine
level: Medium
time: 40
type: design
tags: lld, atm, state, chain of responsibility, cash dispenser
compile: yes
related: state-pattern, chain-of-responsibility-pattern

### Quick
The ATM is a state machine: IDLE → CARD_INSERTED → AUTHENTICATED → TRANSACTION → (dispense/print) → IDLE, with PIN retry limits and card capture. Cash withdrawal uses a **chain of denomination dispensers** (₹2000 → ₹500 → ₹200 → ₹100) that each take as many notes as possible; the bank call debits the account atomically and the ATM reverses on dispense failure.

### Requirements
- **Functional**: card insert/eject, PIN validation (3 attempts), balance enquiry, withdrawal, deposit, mini statement, receipts.
- **Non-functional**: never dispense without debit (or debit without dispense: reverse), handle network failures, audit trail.

### Entities and relationships
`ATM` (state, cash inventory), `Card`, `Account`, `BankService` (interface), `CashDispenser` chain, `Transaction`, `ATMState` implementations.

### Class diagram
```mermaid
classDiagram
    class ATM { +insertCard(Card) +enterPin(String) +withdraw(long) }
    class ATMState { <<interface>> }
    class NoteDispenser { +int denom +int count +NoteDispenser next +dispense(long, Map) }
    class BankService { <<interface>> +debit(String acct, long amt) String }
    ATM --> ATMState
    ATM --> NoteDispenser
    ATM --> BankService
```

### Design patterns
State (ATM flow), Chain of Responsibility (denominations), Facade (bank integration), Command (transactions for logging/reversal).

### Code
```java
final class NoteDispenser {
    final int denom; int count; final NoteDispenser next;
    NoteDispenser(int denom, int count, NoteDispenser next) { this.denom = denom; this.count = count; this.next = next; }
    boolean canDispense(long amount) {                         // dry run so we never half-dispense
        long use = Math.min(amount / denom, count), rest = amount - use * denom;
        return rest == 0 || (next != null && next.canDispense(rest));
    }
    void dispense(long amount, Map<Integer, Long> out) {
        long use = Math.min(amount / denom, count);
        if (use > 0) { out.put(denom, use); count -= use; }
        long rest = amount - use * denom;
        if (rest > 0) next.dispense(rest, out);
    }
}
interface BankService { String debit(String account, long amount); void reverse(String txnId); }
final class Atm {
    private final NoteDispenser cash; private final BankService bank; private int pinAttempts; private boolean authenticated;
    Atm(NoteDispenser cash, BankService bank) { this.cash = cash; this.bank = bank; }
    void enterPin(boolean pinOk) {
        if (pinOk) { authenticated = true; pinAttempts = 0; return; }
        if (++pinAttempts >= 3) throw new IllegalStateException("Card retained");
    }
    Map<Integer, Long> withdraw(String account, long amount) {
        if (!authenticated) throw new IllegalStateException("Authenticate first");
        if (amount % 100 != 0 || !cash.canDispense(amount)) throw new IllegalArgumentException("Cannot dispense " + amount);
        String txn = bank.debit(account, amount);
        try {
            Map<Integer, Long> notes = new TreeMap<>(Comparator.reverseOrder());
            cash.dispense(amount, notes);
            return notes;
        } catch (RuntimeException e) { bank.reverse(txn); throw e; }    // compensate if hardware fails
    }
}
```

### Extensibility
Cardless (UPI QR) withdrawal as another auth state; new denominations = new chain link; deposit module.

### Concurrency
One user at a time per ATM; the bank side handles concurrent debits on the same account (DB transaction). Network failures after debit trigger reversal or reconciliation.

### Follow-ups
- Why the dry-run check? (Greedy dispensing can fail midway, e.g. ₹600 with only 500s and 200s needs 3×200.)
- What if the ATM loses power after the debit? (Journal + reconciliation → automatic reversal.)

### Improvements
Optimal note mix with DP when greedy fails, cash-level alerts to replenishment teams, encrypted PIN handling via HSM.

## Design a Hotel Booking System
id: lld-hotel-booking
level: Medium
time: 45
type: design
tags: lld, hotel booking, availability, date ranges, concurrency
compile: yes
related: lld-meeting-room-booking, sql-isolation-levels

### Quick
`Hotel` → `Room`s with `RoomType`s; availability is per room per **night**. Search finds room types with free rooms for every night in `[checkIn, checkOut)`; booking holds then confirms rooms; cancellation follows a `CancellationPolicy`. Prevent overbooking by claiming each night atomically.

### Requirements
- **Functional**: search by city/dates/guests, room types and prices, book, pay, cancel with policy, view bookings.
- **Non-functional**: no double booking, fast availability search, dynamic pricing.

### Entities and relationships
`Hotel` 1→* `Room`, `RoomType` (capacity, base rate), `Booking` (rooms, dates, status), `Guest`, `PricingStrategy`, `CancellationPolicy`, `AvailabilityService`.

### Class diagram
```mermaid
classDiagram
    class Room { +String number +RoomType type }
    class Booking { +String id +LocalDate checkIn +LocalDate checkOut +BookingStatus status }
    class AvailabilityService { +book(roomId, in, out) boolean +release(...) }
    class PricingStrategy { <<interface>> +price(RoomType, LocalDate night) long }
    Hotel "1" *-- "many" Room
    Booking --> Room
```

### Design patterns
Strategy (pricing, cancellation), State (booking lifecycle), Repository, Observer (confirmation emails).

### Code
```java
final class AvailabilityService {
    private final Map<String, Set<LocalDate>> bookedNights = new ConcurrentHashMap<>();   // roomId -> nights
    boolean book(String roomId, LocalDate in, LocalDate out) {
        if (!in.isBefore(out)) throw new IllegalArgumentException("checkOut must be after checkIn");
        Set<LocalDate> nights = bookedNights.computeIfAbsent(roomId, k -> new HashSet<>());
        synchronized (nights) {                                  // lock per room
            for (LocalDate d = in; d.isBefore(out); d = d.plusDays(1)) if (nights.contains(d)) return false;
            for (LocalDate d = in; d.isBefore(out); d = d.plusDays(1)) nights.add(d);
            return true;
        }
    }
    void release(String roomId, LocalDate in, LocalDate out) {
        Set<LocalDate> nights = bookedNights.get(roomId);
        if (nights == null) return;
        synchronized (nights) { for (LocalDate d = in; d.isBefore(out); d = d.plusDays(1)) nights.remove(d); }
    }
}
interface PricingStrategy { long nightly(LocalDate night, long baseRate); }
final class WeekendPricing implements PricingStrategy {
    public long nightly(LocalDate n, long base) {
        DayOfWeek d = n.getDayOfWeek();
        return d == DayOfWeek.FRIDAY || d == DayOfWeek.SATURDAY ? base * 12 / 10 : base;
    }
}
```

### Extensibility
Inventory by room type instead of specific rooms (assign at check-in), channel managers (OTAs) via adapters, loyalty pricing.

### Concurrency
DB design: `room_night(room_id, night)` table with a unique constraint; booking inserts all nights in one transaction; a unique violation means someone else won. Or decrement per-type inventory counters with `WHERE available > 0`.

### Follow-ups
- How do you search availability quickly across many hotels? (Precomputed per-type-per-night inventory counts, cached.)
- Overbooking on purpose (like airlines)? (Allow inventory below zero within a configured margin.)

### Improvements
Hold with expiry during payment, rate plans (refundable vs non-refundable), multi-room bookings.

## Design a Movie Ticket Booking system for one theatre (seat holds)
id: lld-movie-ticket-booking
level: Medium
time: 40
type: design
tags: lld, seat booking, seat hold, expiry, concurrency
compile: yes
related: lld-bookmyshow, distributed-locks

### Quick
Focus on a single theatre's booking engine: a `SeatHoldService` that holds seats for a user with a TTL, a scheduled sweeper that releases expired holds, and an idempotent `confirm(holdId)` that converts a hold into a booking. This is the concurrency core of BookMyShow, isolated.

### Requirements
- **Functional**: view seat availability, hold up to N seats, confirm hold after payment, cancel hold, auto-release on expiry.
- **Non-functional**: no double booking, holds expire reliably, confirm is idempotent.

### Entities and relationships
`Seat` (row, number, category), `SeatHold` (id, seats, user, expiresAt), `Booking`, `SeatHoldService`, `HoldSweeper`.

### Class diagram
```mermaid
classDiagram
    class SeatHoldService { +hold(user, seats) SeatHold +confirm(holdId) Booking +release(holdId) }
    class SeatHold { +String id +Set~String~ seats +Instant expiresAt }
    class Booking { +String id +Set~String~ seats }
    SeatHoldService --> SeatHold
    SeatHoldService --> Booking
```

### Design patterns
State (seat: free/held/booked), Command (hold/confirm/release operations), Scheduler for expiry.

### Code
```java
record SeatHold(String id, String user, Set<String> seats, Instant expiresAt) {}
final class SeatHoldService {
    private final Map<String, String> seatOwner = new HashMap<>();      // seat -> holdId or "BOOKED:<bookingId>"
    private final Map<String, SeatHold> holds = new HashMap<>();
    private final Duration ttl; private final int maxSeats;
    SeatHoldService(Duration ttl, int maxSeats) { this.ttl = ttl; this.maxSeats = maxSeats; }

    synchronized Optional<SeatHold> hold(String user, Set<String> seats, Instant now) {
        if (seats.size() > maxSeats) throw new IllegalArgumentException("Too many seats");
        expire(now);
        if (seats.stream().anyMatch(seatOwner::containsKey)) return Optional.empty();
        SeatHold h = new SeatHold(UUID.randomUUID().toString(), user, Set.copyOf(seats), now.plus(ttl));
        seats.forEach(s -> seatOwner.put(s, h.id()));
        holds.put(h.id(), h);
        return Optional.of(h);
    }
    synchronized String confirm(String holdId, Instant now) {
        expire(now);
        SeatHold h = holds.remove(holdId);
        if (h == null) {                                                  // idempotent replay or expired
            return seatOwner.values().stream().filter(v -> v.equals("BOOKED:" + holdId)).findFirst()
                .map(v -> holdId).orElseThrow(() -> new IllegalStateException("Hold expired"));
        }
        h.seats().forEach(s -> seatOwner.put(s, "BOOKED:" + holdId));
        return holdId;
    }
    synchronized void expire(Instant now) {
        holds.values().removeIf(h -> {
            if (h.expiresAt().isAfter(now)) return false;
            h.seats().forEach(seatOwner::remove);
            return true;
        });
    }
}
```

### Extensibility
Seat categories with prices, accessibility seats, best-available auto-selection strategy (contiguous seats near centre).

### Concurrency
One lock per show here; across instances, store holds in Redis (`SET seat:<show>:<id> <holdId> NX PX ttl` per seat, all-or-nothing with a Lua script) or in a DB with conditional updates, plus a sweeper.

### Follow-ups
- Partial availability: return the best alternative seats?
- What happens when payment confirmation arrives after expiry but seats are still free? (Re-validate and confirm, or refund.)

### Improvements
Event log of seat changes for real-time seat maps, per-user hold limits against scalping, metrics on hold→confirm conversion.
