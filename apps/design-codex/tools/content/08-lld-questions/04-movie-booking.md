---
id: movie-booking
title: Design a Movie Ticket Booking System (BookMyShow LLD)
level: Hard
companies: BookMyShow, Amazon, Microsoft, Flipkart, Paytm, Swiggy, Uber
summary: Cities, theatres, screens, shows and seats; concurrent seat holds with expiry; booking and payment confirmation.
---
The HLD version is in [[ticket-booking]]. Here the focus is the object model and **thread-safe seat locking** in code.

## 1. Requirements

- Browse movies by city → theatres → shows; view seat layout with status.
- Select seats → **hold** them for a few minutes (no one else can take them) → pay → confirm booking.
- Holds expire automatically; failed payment releases seats.
- Seat categories (SILVER, GOLD, RECLINER) with different prices.
- Concurrent users must never book the same seat.

## 2. Model

```mermaid
classDiagram
  class Movie { <<record>> id title durationMins }
  class Theatre { id name city List~Screen~ screens }
  class Screen { id name List~Seat~ seats }
  class Seat { <<record>> id row number category }
  class Show { id movie screen startTime }
  class ShowSeat {
    -Seat seat
    -SeatStatus status
    -String holdId
    -Instant holdExpiresAt
    +tryHold(String holdId, Instant until, Instant now) boolean
    +confirm(String holdId) boolean
    +release(String holdId)
  }
  class Booking { id user show seats amount status }
  class BookingService {
    +holdSeats(user, showId, seatIds) Hold
    +confirm(holdId, paymentRef) Booking
    +release(holdId)
  }
  class PricingStrategy { <<interface>> +price(Show s, Seat seat) long }
  Theatre "1" *-- "1..*" Screen
  Screen "1" *-- "1..*" Seat
  Show --> Movie
  Show --> Screen
  Show "1" *-- "1..*" ShowSeat
  Booking --> Show
  BookingService --> PricingStrategy
```

Key idea: **`ShowSeat`** = a seat's state *for one show*. Seats are physical; ShowSeats are per show and hold the status.

## 3. Code

```java
public enum SeatCategory { SILVER, GOLD, RECLINER }
public enum SeatStatus { AVAILABLE, HELD, BOOKED }
public enum BookingStatus { CONFIRMED, CANCELLED }

public record Movie(String id, String title, int durationMins) {}
public record Seat(String id, String row, int number, SeatCategory category) {}
public record Screen(String id, String name, List<Seat> seats) {}
public record User(String id, String name) {}

public final class ShowSeat {
    private final Seat seat;
    private SeatStatus status = SeatStatus.AVAILABLE;
    private String holdId; private Instant holdExpiresAt;
    public ShowSeat(Seat seat) { this.seat = seat; }

    synchronized boolean tryHold(String hold, Instant until, Instant now) {
        boolean expired = status == SeatStatus.HELD && holdExpiresAt.isBefore(now);
        if (status != SeatStatus.AVAILABLE && !expired) return false;
        status = SeatStatus.HELD; holdId = hold; holdExpiresAt = until; return true;
    }
    synchronized boolean confirm(String hold, Instant now) {
        if (status != SeatStatus.HELD || !hold.equals(holdId) || holdExpiresAt.isBefore(now)) return false;
        status = SeatStatus.BOOKED; return true;
    }
    synchronized void release(String hold) {
        if (status == SeatStatus.HELD && hold.equals(holdId)) { status = SeatStatus.AVAILABLE; holdId = null; holdExpiresAt = null; }
    }
    synchronized SeatStatus status(Instant now) {
        return (status == SeatStatus.HELD && holdExpiresAt.isBefore(now)) ? SeatStatus.AVAILABLE : status;
    }
    public Seat seat() { return seat; }
}

public final class Show {
    private final String id; private final Movie movie; private final Screen screen; private final LocalDateTime start;
    private final Map<String, ShowSeat> seats = new LinkedHashMap<>();
    public Show(String id, Movie m, Screen s, LocalDateTime start) {
        this.id = id; this.movie = m; this.screen = s; this.start = start;
        s.seats().forEach(seat -> seats.put(seat.id(), new ShowSeat(seat)));
    }
    public ShowSeat seat(String seatId) {
        ShowSeat s = seats.get(seatId);
        if (s == null) throw new IllegalArgumentException("No seat " + seatId);
        return s;
    }
    public Map<String, SeatStatus> layout(Instant now) {
        Map<String, SeatStatus> m = new LinkedHashMap<>(); seats.forEach((k, v) -> m.put(k, v.status(now))); return m;
    }
    public String id() { return id; } public Movie movie() { return movie; } public LocalDateTime start() { return start; }
}

public record Hold(String id, User user, Show show, List<String> seatIds, long amount, Instant expiresAt) {}
public record Booking(String id, User user, String showId, List<String> seatIds, long amount, String paymentRef, BookingStatus status) {}

public interface PricingStrategy { long price(Show show, Seat seat); }
public final class CategoryPricing implements PricingStrategy {
    private final Map<SeatCategory, Long> base = Map.of(SeatCategory.SILVER, 180L, SeatCategory.GOLD, 250L, SeatCategory.RECLINER, 450L);
    public long price(Show show, Seat seat) {
        long p = base.get(seat.category());
        DayOfWeek d = show.start().getDayOfWeek();
        return (d == DayOfWeek.SATURDAY || d == DayOfWeek.SUNDAY) ? p + 50 : p;   // weekend surcharge
    }
}

public class SeatUnavailableException extends RuntimeException { public SeatUnavailableException(String m) { super(m); } }

public final class BookingService {
    private static final Duration HOLD_TTL = Duration.ofMinutes(8);
    private final Map<String, Show> shows = new ConcurrentHashMap<>();
    private final Map<String, Hold> holds = new ConcurrentHashMap<>();
    private final Map<String, Booking> bookings = new ConcurrentHashMap<>();
    private final PricingStrategy pricing; private final Clock clock;
    private final AtomicLong seq = new AtomicLong();

    public BookingService(PricingStrategy pricing, Clock clock) { this.pricing = pricing; this.clock = clock; }
    public void addShow(Show s) { shows.put(s.id(), s); }

    /** All-or-nothing hold of several seats. Seats are locked in sorted order to avoid deadlocks. */
    public Hold holdSeats(User user, String showId, List<String> seatIds) {
        Show show = Optional.ofNullable(shows.get(showId)).orElseThrow(() -> new IllegalArgumentException("No show " + showId));
        String holdId = "H" + seq.incrementAndGet();
        Instant now = clock.instant(), until = now.plus(HOLD_TTL);
        List<String> sorted = seatIds.stream().distinct().sorted().toList();
        List<ShowSeat> held = new ArrayList<>();
        for (String id : sorted) {
            ShowSeat ss = show.seat(id);
            if (!ss.tryHold(holdId, until, now)) {
                held.forEach(h -> h.release(holdId));                      // roll back partial hold
                throw new SeatUnavailableException("Seat " + id + " is not available");
            }
            held.add(ss);
        }
        long amount = held.stream().mapToLong(s -> pricing.price(show, s.seat())).sum();
        Hold hold = new Hold(holdId, user, show, sorted, amount, until);
        holds.put(holdId, hold);
        return hold;
    }

    /** Called after payment success (idempotent on holdId). */
    public Booking confirm(String holdId, String paymentRef) {
        Booking existing = bookings.get(holdId);
        if (existing != null) return existing;                               // duplicate callback
        Hold h = Optional.ofNullable(holds.remove(holdId)).orElseThrow(() -> new IllegalStateException("Hold expired or unknown"));
        Instant now = clock.instant();
        List<ShowSeat> seats = h.seatIds().stream().map(h.show()::seat).toList();
        if (!seats.stream().allMatch(s -> s.confirm(holdId, now))) {
            seats.forEach(s -> s.release(holdId));
            throw new IllegalStateException("Hold expired before payment; refund " + paymentRef);
        }
        Booking b = new Booking("B" + seq.incrementAndGet(), h.user(), h.show().id(), h.seatIds(), h.amount(), paymentRef, BookingStatus.CONFIRMED);
        bookings.put(holdId, b);
        return b;
    }

    public void release(String holdId) {
        Hold h = holds.remove(holdId);
        if (h != null) h.seatIds().forEach(id -> h.show().seat(id).release(holdId));
    }
}

public class Main {
    public static void main(String[] args) throws Exception {
        List<Seat> seats = new ArrayList<>();
        for (char row = 'A'; row <= 'B'; row++) for (int n = 1; n <= 4; n++)
            seats.add(new Seat("" + row + n, "" + row, n, row == 'A' ? SeatCategory.SILVER : SeatCategory.GOLD));
        Show show = new Show("S1", new Movie("M1", "Interstellar", 169), new Screen("SC1", "Audi 1", seats), LocalDateTime.of(2026, 12, 12, 18, 30));
        BookingService svc = new BookingService(new CategoryPricing(), Clock.systemUTC());
        svc.addShow(show);

        // Two users race for B2 from different threads: exactly one wins
        ExecutorService pool = Executors.newFixedThreadPool(2);
        Callable<String> alice = () -> { try { return "Alice " + svc.holdSeats(new User("u1", "Alice"), "S1", List.of("B2", "B3")).id(); } catch (SeatUnavailableException e) { return "Alice: " + e.getMessage(); } };
        Callable<String> bob   = () -> { try { return "Bob " + svc.holdSeats(new User("u2", "Bob"), "S1", List.of("B1", "B2")).id(); } catch (SeatUnavailableException e) { return "Bob: " + e.getMessage(); } };
        for (Future<String> f : pool.invokeAll(List.of(alice, bob))) System.out.println(f.get());
        pool.shutdown();
        System.out.println(show.layout(Instant.now()));
    }
}
```

## 4. Why this is safe

- Each `ShowSeat` guards its own state with `synchronized` (fine-grained locking).
- Multi-seat holds acquire seats **in sorted order** and roll back on failure → all-or-nothing, no deadlocks (no locks are held across seats at once; each `tryHold` is atomic).
- Holds carry an **expiry**; an expired hold counts as available even before any cleanup runs. A scheduled sweeper can still release them to keep `holds` small.
- `confirm` is **idempotent** (duplicate payment callbacks) and refuses expired holds (→ refund).

## 5. Extensions

- Persisted version: the same logic becomes `UPDATE show_seats … WHERE status='AVAILABLE' OR hold_expires_at < now()` in one transaction — see the HLD chapter.
- Coupons and convenience fees → pricing decorators.
- Notifications on booking → Observer.
- Cancellation with refund policy (Strategy by hours before show).

> [!INTERVIEW] Interviewers specifically probe **"two users click the same seat at the same time"** — answer with per-seat atomic holds, sorted acquisition with rollback, TTL-based expiry and idempotent confirmation.
