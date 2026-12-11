---
id: library-management
title: Design a Library Management System
level: Easy
companies: Amazon, Microsoft, Oracle, Adobe, Infosys, TCS, Atlassian
summary: Books vs book copies, members, borrowing limits, due dates, fines, reservations and search — clean modelling with repositories and strategies.
---
## 1. Requirements

- Catalogue of **books** (title, author, ISBN, subject); each book has multiple physical **copies** (barcode).
- Members borrow copies (max 5 at a time, 14 days); return; renew once if no reservation.
- Fines for late returns (₹10/day, configurable).
- Reserve a book when all copies are out; notify the first reserver when a copy is returned.
- Search by title, author, subject.

## 2. Model

```mermaid
classDiagram
  class Book { <<record>> isbn title author subject }
  class BookCopy { barcode book status }
  class Member { id name List~Loan~ activeLoans }
  class Loan { copy member borrowedOn dueOn returnedOn }
  class LibraryService {
    +borrow(memberId, isbn) Loan
    +returnCopy(barcode) long fine
    +reserve(memberId, isbn)
    +search(String q) List~Book~
  }
  class FinePolicy { <<interface>> +fine(Loan l, LocalDate returned) long }
  class NotificationSender { <<interface>> +notify(Member m, String msg) }
  Book "1" *-- "1..*" BookCopy
  Member "1" o-- "0..5" Loan
  Loan --> BookCopy
  LibraryService --> FinePolicy
  LibraryService --> NotificationSender
```

The key modelling insight: **Book (catalogue entry) ≠ BookCopy (physical item)**. Loans reference copies; reservations reference books.

## 3. Code

```java
public record Book(String isbn, String title, String author, String subject) {}
public enum CopyStatus { AVAILABLE, LOANED, ON_HOLD }

public final class BookCopy {
    private final String barcode; private final Book book; private CopyStatus status = CopyStatus.AVAILABLE;
    public BookCopy(String barcode, Book book) { this.barcode = barcode; this.book = book; }
    public String barcode() { return barcode; } public Book book() { return book; }
    public CopyStatus status() { return status; } void setStatus(CopyStatus s) { status = s; }
}

public final class Member {
    private final String id, name; private final List<Loan> loans = new ArrayList<>();
    public Member(String id, String name) { this.id = id; this.name = name; }
    public String id() { return id; } public String name() { return name; } public List<Loan> loans() { return loans; }
}

public final class Loan {
    private final BookCopy copy; private final Member member; private final LocalDate borrowedOn;
    private LocalDate dueOn; private boolean renewed;
    Loan(BookCopy c, Member m, LocalDate on, int days) { copy = c; member = m; borrowedOn = on; dueOn = on.plusDays(days); }
    public BookCopy copy() { return copy; } public Member member() { return member; } public LocalDate dueOn() { return dueOn; }
    void renew(int days) { if (renewed) throw new IllegalStateException("Already renewed once"); dueOn = dueOn.plusDays(days); renewed = true; }
}

public interface FinePolicy { long fine(Loan loan, LocalDate returnedOn); }
public final class PerDayFine implements FinePolicy {
    private final long perDay, cap;
    public PerDayFine(long perDay, long cap) { this.perDay = perDay; this.cap = cap; }
    public long fine(Loan l, LocalDate returned) {
        long late = Math.max(0, java.time.temporal.ChronoUnit.DAYS.between(l.dueOn(), returned));
        return Math.min(cap, late * perDay);
    }
}

public interface NotificationSender { void notify(Member m, String message); }

public final class LibraryService {
    private static final int MAX_LOANS = 5, LOAN_DAYS = 14;
    private final Map<String, Book> books = new HashMap<>();
    private final Map<String, List<BookCopy>> copiesByIsbn = new HashMap<>();
    private final Map<String, BookCopy> copiesByBarcode = new HashMap<>();
    private final Map<String, Member> members = new HashMap<>();
    private final Map<String, Loan> activeLoans = new HashMap<>();                 // barcode → loan
    private final Map<String, Deque<Member>> reservations = new HashMap<>();       // isbn → FIFO queue
    private final Map<String, Member> holdFor = new HashMap<>();                   // barcode → member it's held for
    private final FinePolicy finePolicy; private final NotificationSender notifier; private final Clock clock;

    public LibraryService(FinePolicy f, NotificationSender n, Clock clock) { finePolicy = f; notifier = n; this.clock = clock; }

    public void addCopy(Book b, String barcode) {
        books.putIfAbsent(b.isbn(), b);
        BookCopy c = new BookCopy(barcode, b);
        copiesByIsbn.computeIfAbsent(b.isbn(), k -> new ArrayList<>()).add(c);
        copiesByBarcode.put(barcode, c);
    }
    public void addMember(Member m) { members.put(m.id(), m); }

    public synchronized Loan borrow(String memberId, String isbn) {
        Member m = member(memberId);
        if (m.loans().size() >= MAX_LOANS) throw new IllegalStateException("Loan limit reached");
        BookCopy copy = copiesByIsbn.getOrDefault(isbn, List.of()).stream()
            .filter(c -> c.status() == CopyStatus.AVAILABLE
                      || (c.status() == CopyStatus.ON_HOLD && m.equals(holdFor.get(c.barcode()))))
            .findFirst()
            .orElseThrow(() -> new IllegalStateException("No copy available — reserve it instead"));
        holdFor.remove(copy.barcode());
        copy.setStatus(CopyStatus.LOANED);
        Loan loan = new Loan(copy, m, LocalDate.now(clock), LOAN_DAYS);
        m.loans().add(loan); activeLoans.put(copy.barcode(), loan);
        return loan;
    }

    public synchronized long returnCopy(String barcode) {
        Loan loan = activeLoans.remove(barcode);
        if (loan == null) throw new IllegalArgumentException("Copy " + barcode + " is not on loan");
        loan.member().loans().remove(loan);
        long fine = finePolicy.fine(loan, LocalDate.now(clock));
        BookCopy copy = loan.copy();
        Deque<Member> queue = reservations.getOrDefault(copy.book().isbn(), new ArrayDeque<>());
        Member next = queue.poll();
        if (next != null) {                                                // hold for the first reserver
            copy.setStatus(CopyStatus.ON_HOLD); holdFor.put(barcode, next);
            notifier.notify(next, "'" + copy.book().title() + "' is ready for pickup");
        } else copy.setStatus(CopyStatus.AVAILABLE);
        return fine;
    }

    public synchronized void renew(String barcode) {
        Loan loan = Optional.ofNullable(activeLoans.get(barcode)).orElseThrow();
        if (!reservations.getOrDefault(loan.copy().book().isbn(), new ArrayDeque<>()).isEmpty())
            throw new IllegalStateException("Cannot renew: others are waiting");
        loan.renew(LOAN_DAYS);
    }

    public synchronized void reserve(String memberId, String isbn) {
        if (!books.containsKey(isbn)) throw new IllegalArgumentException("Unknown book");
        reservations.computeIfAbsent(isbn, k -> new ArrayDeque<>()).add(member(memberId));
    }

    public List<Book> search(String q) {
        String s = q.toLowerCase();
        return books.values().stream().filter(b -> b.title().toLowerCase().contains(s)
            || b.author().toLowerCase().contains(s) || b.subject().toLowerCase().contains(s)).toList();
    }
    private Member member(String id) { return Optional.ofNullable(members.get(id)).orElseThrow(() -> new IllegalArgumentException("No member " + id)); }
}

public class Main {
    public static void main(String[] args) {
        LibraryService lib = new LibraryService(new PerDayFine(10, 500),
            (m, msg) -> System.out.println("Notify " + m.name() + ": " + msg), Clock.systemDefaultZone());
        Book ddia = new Book("978-1449373320", "Designing Data-Intensive Applications", "Martin Kleppmann", "Distributed Systems");
        lib.addCopy(ddia, "C1");
        lib.addMember(new Member("m1", "Nisha")); lib.addMember(new Member("m2", "Ravi"));
        Loan l = lib.borrow("m1", ddia.isbn());
        System.out.println("Nisha due " + l.dueOn());
        lib.reserve("m2", ddia.isbn());
        System.out.println("Fine ₹" + lib.returnCopy("C1"));
        System.out.println("Ravi borrows: " + lib.borrow("m2", ddia.isbn()).copy().barcode());
        System.out.println(lib.search("kleppmann"));
    }
}
```

## 4. Discussion

- `Book` vs `BookCopy` vs `Loan` vs `Reservation` — the core modelling question.
- **Strategies:** `FinePolicy` (per-day, capped, waived for staff), `NotificationSender` (email/SMS) — injected, swappable.
- **Holds:** a returned copy goes ON_HOLD for the first reserver, who alone can borrow it (add a hold expiry in a real system).
- **Thread-safety:** service methods are synchronised (simple and correct for a single library); finer locks per book if contention matters.
- **Extensions:** membership tiers with different limits (Strategy), e-books, barcode scanning, search via an index (inverted index by token).
