---
id: meeting-scheduler
title: Design a Meeting Room Scheduler / Calendar
level: Medium
companies: Microsoft, Google, Amazon, Atlassian, Salesforce, Uber, Zoho
summary: Book rooms for time intervals without overlaps, invite participants, find free slots across calendars, and handle concurrent bookings.
---
## 1. Requirements

- Rooms with capacity; book a room for `[start, end)`; no overlapping bookings per room.
- Invite participants; a participant can't be double-booked (optional strict mode) and gets notified.
- Find an available room for an interval and attendee count (smallest that fits).
- Find **common free slots** for a set of users within a day.
- Cancel meetings; concurrent booking requests must not overlap.

## 2. Model

```mermaid
classDiagram
  class Room { id name capacity -TreeMap~LocalDateTime,Meeting~ bookings +isFree(Interval) +book(Meeting) }
  class Interval { <<record>> start end +overlaps(Interval o) }
  class Meeting { id title interval room organizer participants }
  class User { id name }
  class Calendar { -TreeMap~LocalDateTime,Meeting~ events }
  class SchedulerService { +book(...) Meeting +cancel(id) +findRoom(...) +freeSlots(users, day) }
  class RoomSelectionStrategy { <<interface>> +choose(List~Room~ candidates, int size) Optional~Room~ }
  Room o-- Meeting
  Meeting --> Interval
  SchedulerService --> RoomSelectionStrategy
  User --> Calendar
```

**Key data structure:** per room, a `TreeMap<start, Meeting>` → overlap check in O(log n) by looking at the floor entry (meeting starting before) and the ceiling entry (meeting starting at/after).

## 3. Code

```java
public record Interval(LocalDateTime start, LocalDateTime end) {
    public Interval { if (!end.isAfter(start)) throw new IllegalArgumentException("end must be after start"); }
    public boolean overlaps(Interval o) { return start.isBefore(o.end) && o.start.isBefore(end); }   // half-open [start, end)
}
public record User(String id, String name) {}
public record Meeting(String id, String title, Interval interval, Room room, User organizer, Set<User> participants) {}

public final class Room {
    private final String id; private final int capacity;
    private final TreeMap<LocalDateTime, Meeting> bookings = new TreeMap<>();
    public Room(String id, int capacity) { this.id = id; this.capacity = capacity; }

    public synchronized boolean isFree(Interval i) {
        var before = bookings.floorEntry(i.start());                    // latest meeting starting at/before our start
        if (before != null && before.getValue().interval().overlaps(i)) return false;
        var after = bookings.ceilingEntry(i.start());                   // earliest meeting starting at/after our start
        return after == null || !after.getValue().interval().overlaps(i);
    }
    /** Atomic check-and-book. */
    synchronized boolean tryBook(Meeting m) { if (!isFree(m.interval())) return false; bookings.put(m.interval().start(), m); return true; }
    synchronized void cancel(Meeting m) { bookings.remove(m.interval().start(), m); }
    public String id() { return id; } public int capacity() { return capacity; }
}

public interface RoomSelectionStrategy { Optional<Room> choose(List<Room> freeRooms, int attendees); }
public final class SmallestFitStrategy implements RoomSelectionStrategy {
    public Optional<Room> choose(List<Room> rooms, int n) {
        return rooms.stream().filter(r -> r.capacity() >= n).min(Comparator.comparingInt(Room::capacity));
    }
}

public interface Notifier { void invited(User u, Meeting m); void cancelled(User u, Meeting m); }

public final class SchedulerService {
    private final List<Room> rooms; private final RoomSelectionStrategy selector; private final Notifier notifier;
    private final Map<String, Meeting> meetings = new ConcurrentHashMap<>();
    private final Map<User, TreeMap<LocalDateTime, Meeting>> calendars = new ConcurrentHashMap<>();
    private final AtomicLong seq = new AtomicLong();

    public SchedulerService(List<Room> rooms, RoomSelectionStrategy s, Notifier n) { this.rooms = rooms; this.selector = s; this.notifier = n; }

    public Meeting book(String title, User organizer, Set<User> invitees, Interval when) {
        Set<User> people = new HashSet<>(invitees); people.add(organizer);
        for (User u : people) {                                          // strict mode: nobody double-booked
            TreeMap<LocalDateTime, Meeting> cal = calendars.get(u);
            if (cal == null) continue;
            synchronized (cal) {
                if (cal.values().stream().anyMatch(m -> m.interval().overlaps(when)))
                    throw new IllegalStateException(u.name() + " is busy during " + when.start().toLocalTime() + "–" + when.end().toLocalTime());
            }
        }
        // Try candidate rooms in strategy order; tryBook is atomic so concurrent requests can't overlap.
        List<Room> candidates = new ArrayList<>(rooms.stream().filter(r -> r.isFree(when)).toList());
        while (true) {
            Room room = selector.choose(candidates, people.size())
                .orElseThrow(() -> new IllegalStateException("No room for " + people.size() + " people at " + when));
            Meeting m = new Meeting("M" + seq.incrementAndGet(), title, when, room, organizer, Set.copyOf(people));
            if (room.tryBook(m)) {
                meetings.put(m.id(), m);
                for (User u : people) {
                    calendars.computeIfAbsent(u, k -> new TreeMap<>());
                    synchronized (calendars.get(u)) { calendars.get(u).put(when.start(), m); }
                    if (!u.equals(organizer)) notifier.invited(u, m);
                }
                return m;
            }
            candidates.remove(room);                                    // lost a race for this room; try the next
        }
    }

    public void cancel(String meetingId) {
        Meeting m = Optional.ofNullable(meetings.remove(meetingId)).orElseThrow();
        m.room().cancel(m);
        for (User u : m.participants()) {
            TreeMap<LocalDateTime, Meeting> cal = calendars.get(u);
            synchronized (cal) { cal.remove(m.interval().start(), m); }
            notifier.cancelled(u, m);
        }
    }

    /** Common free slots of at least `minLength` between dayStart and dayEnd: merge busy intervals, take the gaps. */
    public List<Interval> freeSlots(Set<User> users, LocalDateTime dayStart, LocalDateTime dayEnd, Duration minLength) {
        List<Interval> busy = new ArrayList<>();
        for (User u : users) {
            TreeMap<LocalDateTime, Meeting> cal = calendars.getOrDefault(u, new TreeMap<>());
            synchronized (cal) { cal.values().forEach(m -> busy.add(m.interval())); }
        }
        busy.sort(Comparator.comparing(Interval::start));
        List<Interval> free = new ArrayList<>();
        LocalDateTime cursor = dayStart;
        for (Interval b : busy) {
            if (!b.end().isAfter(dayStart) || !b.start().isBefore(dayEnd)) continue;
            if (Duration.between(cursor, b.start()).compareTo(minLength) >= 0) free.add(new Interval(cursor, b.start()));
            if (b.end().isAfter(cursor)) cursor = b.end();
        }
        if (Duration.between(cursor, dayEnd).compareTo(minLength) >= 0) free.add(new Interval(cursor, dayEnd));
        return free;
    }
}

public class Main {
    public static void main(String[] args) {
        Room small = new Room("Huddle-1", 4), big = new Room("Board", 12);
        SchedulerService svc = new SchedulerService(List.of(big, small), new SmallestFitStrategy(), new Notifier() {
            public void invited(User u, Meeting m) { System.out.println("Invite → " + u.name() + ": " + m.title() + " in " + m.room().id()); }
            public void cancelled(User u, Meeting m) { }
        });
        User a = new User("1", "Ana"), b = new User("2", "Ben"), c = new User("3", "Cyd");
        LocalDateTime day = LocalDate.of(2026, 12, 14).atTime(9, 0);
        svc.book("Design review", a, Set.of(b), new Interval(day.plusHours(1), day.plusHours(2)));
        svc.book("1:1", b, Set.of(c), new Interval(day.plusHours(3), day.plusHours(3).plusMinutes(30)));
        try { svc.book("Clash", c, Set.of(a, b), new Interval(day.plusMinutes(90), day.plusHours(3))); }
        catch (IllegalStateException e) { System.out.println(e.getMessage()); }
        System.out.println("Free for all: " + svc.freeSlots(Set.of(a, b, c), day, day.plusHours(9), Duration.ofMinutes(30)));
    }
}
```

## 4. Discussion

- **Half-open intervals** `[start, end)` make back-to-back meetings legal (10:00–11:00 and 11:00–12:00).
- **TreeMap neighbour checks** give O(log n) overlap detection per room; an **interval tree** handles arbitrary overlap queries (e.g. "all meetings overlapping 2–4 pm").
- **Concurrency:** `tryBook` is the atomic check-and-insert per room; losing a race moves on to the next candidate room. The participant busy-check is not atomic with the booking — for strict guarantees lock the participants' calendars in a global order (as in [[digital-wallet]]) or book in a DB transaction.
- **Free slots across users:** merge all busy intervals (sort + sweep) and emit gaps — O(m log m).
- **Extensions:** recurring meetings (RRULE expansion, exceptions), time zones (store `Instant`/`ZonedDateTime`), participant double-booking checks (strict mode), waitlists, reminders (scheduler), room features (projector, VC) as filters in the selection strategy.
