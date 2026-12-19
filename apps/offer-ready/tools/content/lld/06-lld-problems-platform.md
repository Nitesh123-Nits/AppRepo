title: LLD Problems: Platform, Infrastructure and Games
blurb: Vending machine, notifications, rate limiter, logging, chess, snake and ladder, URL shortener, file storage, task scheduler, pub/sub, meeting rooms, inventory and wallet.
group: LLD Interview Problems

## Design a Vending Machine
id: lld-vending-machine
level: Medium
time: 35
type: design
tags: lld, vending machine, state pattern, inventory
compile: yes
related: state-pattern, lld-atm-machine

### Quick
A state machine (IDLE → HAS_MONEY → DISPENSING → IDLE, plus SOLD_OUT/MAINTENANCE) over an `Inventory` of slots and a `CoinBox`. Inserting money, selecting a product, dispensing and returning change are state-dependent; change is computed greedily from available coins/notes and the sale is refused if exact change can't be made.

### Requirements
- **Functional**: load products into slots with prices, accept coins/notes, select product, dispense, return change, cancel and refund, admin restock.
- **Non-functional**: never lose money (refund on any failure), clear invalid-action handling.

### Entities and relationships
`VendingMachine` (context), `State` implementations, `Slot` (product, price, count), `CoinBox` (denomination counts), `Product`.

### Class diagram
```mermaid
classDiagram
    class VendingMachine { +insert(int) +select(String slot) +cancel() }
    class State { <<interface>> +insert() +select() +cancel() }
    class Inventory { +Map~String,Slot~ slots }
    class CoinBox { +change(int amount) Map }
    VendingMachine --> State
    VendingMachine --> Inventory
    VendingMachine --> CoinBox
```

### Design patterns
State (core), Strategy (change-making), Singleton per machine via DI, Observer (low-stock alerts).

### Code
```java
final class VendingMachine {
    enum Mode { IDLE, HAS_MONEY }
    private Mode mode = Mode.IDLE; private int balance;
    private final Map<String, Integer> price = new HashMap<>(), stock = new HashMap<>();
    void load(String slot, int p, int qty) { price.put(slot, p); stock.merge(slot, qty, Integer::sum); }
    void insert(int amount) {
        if (amount <= 0) throw new IllegalArgumentException("Invalid coin");
        balance += amount; mode = Mode.HAS_MONEY;
    }
    int select(String slot) {                                   // returns change
        if (mode != Mode.HAS_MONEY) throw new IllegalStateException("Insert money first");
        Integer p = price.get(slot);
        if (p == null || stock.getOrDefault(slot, 0) == 0) throw new IllegalStateException("Sold out");
        if (balance < p) throw new IllegalStateException("Insert " + (p - balance) + " more");
        stock.merge(slot, -1, Integer::sum);
        int change = balance - p; balance = 0; mode = Mode.IDLE;
        return change;
    }
    int cancel() { int refund = balance; balance = 0; mode = Mode.IDLE; return refund; }
}
```
(The full State-pattern version with one class per state is shown in [[state-pattern]].)

### Extensibility
Card/UPI payments as new payment inputs, combo offers, remote telemetry for stock levels.

### Concurrency
Single user at a time physically; guard with a lock if the API is exposed remotely (e.g. app-based purchase).

### Follow-ups
- Exact change not available: refuse the sale before dispensing.
- How would you test all state transitions? (Table-driven tests over (state, event) pairs.)

### Improvements
Persist state for power loss recovery, audit log of transactions, dynamic pricing by time of day.

## Design a Notification Service
id: lld-notification-service
level: Medium
time: 40
type: design
tags: lld, notification, strategy, template, retry, observer
compile: yes
related: bridge-pattern, observer-pattern, hld-notification-system

### Quick
Callers submit a `NotificationRequest` (user, template id, data, channels, priority). The service resolves user preferences, renders templates, and sends through `ChannelSender` strategies (email, SMS, push, WhatsApp) with retry/backoff, rate limits per user, deduplication by idempotency key, and a delivery log.

### Requirements
- **Functional**: multiple channels, templates with variables, user preferences/opt-outs, scheduling, priority, delivery status.
- **Non-functional**: at-least-once delivery with dedupe, provider failover, per-user throttling (no spam).

### Entities and relationships
`NotificationRequest`, `Template`, `UserPreference`, `ChannelSender` (interface), `NotificationService`, `DeliveryAttempt`, `RetryPolicy`.

### Class diagram
```mermaid
classDiagram
    class NotificationService { +send(NotificationRequest) }
    class ChannelSender { <<interface>> +channel() Channel +send(String to, String body) }
    class TemplateEngine { +render(String templateId, Map data) String }
    class PreferenceStore { +allowed(user, Channel) boolean }
    NotificationService --> ChannelSender
    NotificationService --> TemplateEngine
    NotificationService --> PreferenceStore
```

### Design patterns
Strategy (channel senders), Template Method/Builder (messages), Bridge (notification type × channel), Chain of Responsibility (filters: preference, quiet hours, rate limit, dedupe).

### Code
```java
enum Channel { EMAIL, SMS, PUSH }
record NotificationRequest(String id, String userId, String template, Map<String, String> data, List<Channel> channels) {}
interface ChannelSender { Channel channel(); void send(String userId, String body); }
final class NotificationService {
    private final Map<Channel, ChannelSender> senders = new EnumMap<>(Channel.class);
    private final Set<String> sent = ConcurrentHashMap.newKeySet();                   // dedupe by request id + channel
    private final BiPredicate<String, Channel> allowed;
    private final Map<String, String> templates;
    NotificationService(List<ChannelSender> s, BiPredicate<String, Channel> allowed, Map<String, String> templates) {
        s.forEach(x -> senders.put(x.channel(), x)); this.allowed = allowed; this.templates = templates;
    }
    void send(NotificationRequest r) {
        String body = render(templates.get(r.template()), r.data());
        for (Channel c : r.channels()) {
            if (!allowed.test(r.userId(), c) || !sent.add(r.id() + ":" + c)) continue;
            sendWithRetry(senders.get(c), r.userId(), body, 3);
        }
    }
    private void sendWithRetry(ChannelSender s, String user, String body, int attempts) {
        for (int i = 1; ; i++) {
            try { s.send(user, body); return; }
            catch (RuntimeException e) { if (i == attempts) throw e; sleep(100L << i); }
        }
    }
    private static String render(String tpl, Map<String, String> data) {
        String out = tpl;
        for (var e : data.entrySet()) out = out.replace("{{" + e.getKey() + "}}", e.getValue());
        return out;
    }
    private static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }
}
```

### Extensibility
New channel = new `ChannelSender`; provider failover by wrapping senders in a composite that tries providers in order; localisation via templates per locale.

### Concurrency
Async sending with per-channel worker pools/queues; priority queues so OTPs aren't stuck behind marketing; idempotency set persisted (DB/Redis) in production.

### Follow-ups
- Prevent sending 50 notifications to one user in a minute (per-user rate limiter + digesting).
- How do you track delivery and read receipts? (Provider callbacks update `DeliveryAttempt` status.)

### Improvements
Queue-based architecture with retries and DLQs (see [[hld-notification-system]]), quiet hours, A/B-tested templates.

## Design a Rate Limiter (LLD)
id: lld-rate-limiter
level: Medium
time: 40
type: design
tags: lld, rate limiter, token bucket, sliding window, strategy
compile: yes
run: yes
related: rate-limiting, hld-rate-limiter, strategy-pattern

### Quick
A `RateLimiter` interface with pluggable algorithms (token bucket, sliding window log/counter, fixed window) and a `RateLimiterRegistry` keyed by client/API with per-key configuration. Token bucket: refill lazily on each request based on elapsed time; allow if at least one token remains. Make per-key state thread-safe.

### Requirements
- **Functional**: `allow(key)` → boolean; different limits per client/plan/endpoint; configurable algorithms.
- **Non-functional**: `O(1)` per check, thread-safe, low memory per key, eviction of idle keys.

### Entities and relationships
`RateLimiter` (interface), `TokenBucket`, `SlidingWindowLog`, `RateLimitConfig`, `RateLimiterRegistry`, `Clock` (injectable for tests).

### Class diagram
```mermaid
classDiagram
    class RateLimiter { <<interface>> +allow() boolean }
    class TokenBucket { -double tokens -long lastRefillNanos +allow() boolean }
    class SlidingWindowLog { -Deque~Long~ times +allow() boolean }
    class RateLimiterRegistry { +allow(String key) boolean }
    RateLimiter <|.. TokenBucket
    RateLimiter <|.. SlidingWindowLog
    RateLimiterRegistry --> RateLimiter
```

### Design patterns
Strategy (algorithm), Factory (create limiter from config), Registry/Flyweight (per-key instances), Decorator (wrap a service with limiting).

### Code
```java
interface RateLimiter { boolean allow(); }
final class TokenBucket implements RateLimiter {
    private final long capacity; private final double refillPerNano; private final LongSupplier clock;
    private double tokens; private long last;
    TokenBucket(long capacity, double perSecond, LongSupplier nanoClock) {
        this.capacity = capacity; this.refillPerNano = perSecond / 1e9; this.clock = nanoClock;
        this.tokens = capacity; this.last = nanoClock.getAsLong();
    }
    public synchronized boolean allow() {
        long now = clock.getAsLong();
        tokens = Math.min(capacity, tokens + (now - last) * refillPerNano);
        last = now;
        if (tokens >= 1) { tokens -= 1; return true; }
        return false;
    }
}
final class SlidingWindowLog implements RateLimiter {
    private final int limit; private final long windowNanos; private final LongSupplier clock;
    private final Deque<Long> times = new ArrayDeque<>();
    SlidingWindowLog(int limit, Duration window, LongSupplier clock) { this.limit = limit; this.windowNanos = window.toNanos(); this.clock = clock; }
    public synchronized boolean allow() {
        long now = clock.getAsLong();
        while (!times.isEmpty() && now - times.peekFirst() >= windowNanos) times.pollFirst();
        if (times.size() < limit) { times.addLast(now); return true; }
        return false;
    }
}
final class RateLimiterRegistry {
    private final Map<String, RateLimiter> limiters = new ConcurrentHashMap<>();
    private final Function<String, RateLimiter> factory;
    RateLimiterRegistry(Function<String, RateLimiter> factory) { this.factory = factory; }
    boolean allow(String key) { return limiters.computeIfAbsent(key, factory).allow(); }
}
class Main {
    public static void main(String[] args) {
        long[] now = {0};
        TokenBucket b = new TokenBucket(2, 1.0, () -> now[0]);
        if (!b.allow() || !b.allow() || b.allow()) throw new AssertionError("burst of 2 then deny");
        now[0] += 1_000_000_000L;                                   // 1 second later: one token refilled
        if (!b.allow() || b.allow()) throw new AssertionError("refill 1/s");
    }
}
```

### Extensibility
Hierarchical limits (per user and per tenant), cost-weighted requests (tokens per call), distributed backend (Redis Lua) behind the same interface.

### Concurrency
Per-key `synchronized` is fine at moderate scale; for very hot keys use CAS on packed state or striped limiters. Evict idle keys with an expiring cache (Caffeine).

### Follow-ups
- Make it distributed: [[hld-rate-limiter]].
- Why does a fixed window allow 2× bursts at boundaries?

### Improvements
Return remaining tokens and reset time for headers, metrics per key, dynamic config reload.

## Design a Logging Framework
id: lld-logging-framework
level: Medium
time: 35
type: design
tags: lld, logging, chain of responsibility, appenders, async
compile: yes
related: chain-of-responsibility-pattern, observer-pattern

### Quick
`Logger`s (hierarchical by name) check a level threshold, create a `LogEvent`, and pass it to `Appender`s (console, file, remote) each with a `Formatter` and optional filters. Asynchronous appenders buffer events in a bounded queue processed by a background thread so logging never blocks request threads for I/O.

### Requirements
- **Functional**: levels (TRACE…ERROR), named loggers with inherited config, multiple appenders, formats (text/JSON), MDC context (request/trace ids).
- **Non-functional**: very low overhead when disabled, thread-safe, non-blocking under load, no lost errors on shutdown (flush).

### Entities and relationships
`LoggerFactory`, `Logger`, `Level`, `LogEvent`, `Appender` (interface), `Formatter`, `AsyncAppender` (decorator), `Filter`.

### Class diagram
```mermaid
classDiagram
    class Logger { +String name +Level level +info(String) +error(String, Throwable) }
    class Appender { <<interface>> +append(LogEvent) }
    class AsyncAppender { -BlockingQueue~LogEvent~ queue }
    class Formatter { <<interface>> +format(LogEvent) String }
    Logger --> Appender
    Appender <|.. ConsoleAppender
    Appender <|.. AsyncAppender
    AsyncAppender --> Appender : delegates
    ConsoleAppender --> Formatter
```

### Design patterns
Chain of Responsibility (logger hierarchy, filters), Decorator (async appender), Strategy (formatters), Singleton/Factory (logger registry), Observer (appenders).

### Code
```java
enum Level { TRACE, DEBUG, INFO, WARN, ERROR }
record LogEvent(Instant time, Level level, String logger, String thread, String message) {}
interface Appender { void append(LogEvent e); }
final class ConsoleAppender implements Appender {
    public void append(LogEvent e) { System.out.println(e.time() + " " + e.level() + " [" + e.thread() + "] " + e.logger() + " - " + e.message()); }
}
final class AsyncAppender implements Appender, AutoCloseable {
    private final BlockingQueue<LogEvent> queue = new ArrayBlockingQueue<>(10_000);
    private final Thread worker;
    AsyncAppender(Appender delegate) {
        worker = new Thread(() -> {
            try { while (true) delegate.append(queue.take()); }
            catch (InterruptedException ie) { LogEvent e; while ((e = queue.poll()) != null) delegate.append(e); }   // flush on shutdown
        }, "async-logger");
        worker.setDaemon(true); worker.start();
    }
    public void append(LogEvent e) {
        if (!queue.offer(e) && e.level() == Level.ERROR) {            // drop low-priority when full, never errors
            try { queue.put(e); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
        }
    }
    public void close() { worker.interrupt(); }
}
final class SimpleLogger {
    private final String name; private volatile Level level; private final List<Appender> appenders;
    SimpleLogger(String name, Level level, List<Appender> appenders) { this.name = name; this.level = level; this.appenders = appenders; }
    void log(Level l, Supplier<String> msg) {                          // supplier: no string building when disabled
        if (l.ordinal() < level.ordinal()) return;
        LogEvent e = new LogEvent(Instant.now(), l, name, Thread.currentThread().getName(), msg.get());
        appenders.forEach(a -> a.append(e));
    }
}
```

### Extensibility
JSON formatter for log shipping, rolling file appender (size/time), sampling filters, dynamic level changes at runtime.

### Concurrency
Appenders must be thread-safe (synchronize file writes or single writer thread); async queues bounded with an overflow policy; flush on JVM shutdown hook.

### Follow-ups
- Why pass a `Supplier` or use parameterised messages (`log.debug("x={}", x)`)? (Avoid building strings for disabled levels.)
- How does MDC work with thread pools and virtual threads?

### Improvements
Structured logging (key-value fields), trace ID injection, backpressure metrics (dropped event counts).

## Design a Chess Game
id: lld-chess
level: Medium
time: 45
type: design
tags: lld, chess, polymorphism, game, move validation
compile: yes
related: oop-pillars, command-pattern

### Quick
`Game` holds a `Board` (8×8 `Cell`s), two `Player`s, turn and status; each `Piece` subclass implements `canMove(board, from, to)` (polymorphism); the game validates moves (piece rules, path blocking, own king not left in check), applies them as `Move` commands (enabling undo/history), and detects check, checkmate and stalemate.

### Requirements
- **Functional**: standard setup, alternating turns, legal-move validation, capture, check/checkmate/stalemate, special moves (castling, en passant, promotion), move history, resign/draw.
- **Non-functional**: easy to add variants; testable rules.

### Entities and relationships
`Game`, `Board`, `Position`, `Piece` (abstract: King, Queen, Rook, Bishop, Knight, Pawn), `Color`, `Move`, `Player`, `GameStatus`.

### Class diagram
```mermaid
classDiagram
    class Piece { <<abstract>> +Color color +canMove(Board, Position, Position) boolean }
    class Board { +Piece at(Position) +move(Move) }
    class Game { +play(Position from, Position to) +status() GameStatus }
    class Move { +Position from +Position to +Piece captured }
    Piece <|-- King
    Piece <|-- Rook
    Piece <|-- Knight
    Piece <|-- Bishop
    Game --> Board
    Game --> Move
```

### Design patterns
Polymorphism/Strategy per piece, Command (moves with undo), Factory (initial setup), State (game status), Observer (UI updates).

### Code
```java
enum Color { WHITE, BLACK }
record Pos(int r, int c) { boolean valid() { return r >= 0 && r < 8 && c >= 0 && c < 8; } }
abstract class Piece {
    final Color color;
    Piece(Color color) { this.color = color; }
    abstract boolean canMove(Board b, Pos from, Pos to);
    protected static boolean pathClear(Board b, Pos from, Pos to) {
        int dr = Integer.signum(to.r() - from.r()), dc = Integer.signum(to.c() - from.c());
        for (int r = from.r() + dr, c = from.c() + dc; r != to.r() || c != to.c(); r += dr, c += dc)
            if (b.at(new Pos(r, c)) != null) return false;
        return true;
    }
}
final class Rook extends Piece {
    Rook(Color c) { super(c); }
    boolean canMove(Board b, Pos f, Pos t) { return (f.r() == t.r() || f.c() == t.c()) && pathClear(b, f, t); }
}
final class Bishop extends Piece {
    Bishop(Color c) { super(c); }
    boolean canMove(Board b, Pos f, Pos t) { return Math.abs(f.r() - t.r()) == Math.abs(f.c() - t.c()) && pathClear(b, f, t); }
}
final class Knight extends Piece {
    Knight(Color c) { super(c); }
    boolean canMove(Board b, Pos f, Pos t) { int dr = Math.abs(f.r() - t.r()), dc = Math.abs(f.c() - t.c()); return dr * dc == 2; }
}
final class Board {
    private final Piece[][] grid = new Piece[8][8];
    Piece at(Pos p) { return grid[p.r()][p.c()]; }
    void put(Pos p, Piece x) { grid[p.r()][p.c()] = x; }
    Piece move(Pos f, Pos t) {
        Piece moving = at(f), target = at(t);
        if (moving == null) throw new IllegalArgumentException("No piece at " + f);
        if (!t.valid() || (target != null && target.color == moving.color) || !moving.canMove(this, f, t))
            throw new IllegalArgumentException("Illegal move");
        put(t, moving); put(f, null);
        return target;                                              // captured piece (for undo/history)
    }
}
```

### Extensibility
New variants (Chess960 setup factory), timers (clock per player), AI player via strategy, PGN import/export.

### Concurrency
Turn-based: one move at a time per game; in an online service, serialise moves per game (actor/queue) and validate turn ownership.

### Follow-ups
- How do you detect checkmate? (King in check and no legal move for any piece removes the check: generate moves, apply, test, undo.)
- How would you implement undo? (Move command storing captured piece and special-move metadata.)

### Improvements
Bitboards for performance, move generation caching, full rule set (castling rights, en passant, threefold repetition).

## Design Snake and Ladder
id: lld-snake-and-ladder
level: Easy
time: 30
type: design
tags: lld, snake and ladder, game, dice, strategy
compile: yes
run: yes
related: strategy-pattern

### Quick
`Board` (size, map of jumps: snakes go down, ladders go up), `Dice` (strategy: normal, crooked, multiple dice), `Player`s in a turn queue; each turn roll → move if within bounds → apply jump → check win. Validate the board (no cycles, no jump starting at 100).

### Requirements
- **Functional**: configurable board size, snakes and ladders, 2+ players, dice rules (six gives an extra turn, exact roll to finish), winner detection.
- **Non-functional**: deterministic tests (inject the dice).

### Entities and relationships
`Game`, `Board` (jumps), `Dice` (interface), `Player` (name, position), turn queue.

### Class diagram
```mermaid
classDiagram
    class Game { +playTurn() +winner() }
    class Board { +int size +Map~Integer,Integer~ jumps +next(int pos, int roll) int }
    class Dice { <<interface>> +roll() int }
    Game --> Board
    Game --> Dice
    Game --> Player
```

### Design patterns
Strategy (dice, finishing rule), Factory/Builder (board setup), Observer (move events for UI).

### Code
```java
interface Dice { int roll(); }
final class Board {
    final int size; private final Map<Integer, Integer> jumps;
    Board(int size, Map<Integer, Integer> jumps) {
        if (jumps.containsKey(size)) throw new IllegalArgumentException("No jump on the last cell");
        this.size = size; this.jumps = Map.copyOf(jumps);
    }
    int next(int pos, int roll) {
        int target = pos + roll;
        if (target > size) return pos;                       // exact roll needed to finish
        return jumps.getOrDefault(target, target);
    }
}
final class Game {
    private final Board board; private final Dice dice; private final Deque<String> turns; private final Map<String, Integer> pos = new HashMap<>();
    Game(Board board, Dice dice, List<String> players) { this.board = board; this.dice = dice; this.turns = new ArrayDeque<>(players); players.forEach(p -> pos.put(p, 0)); }
    Optional<String> playTurn() {
        String p = turns.poll();
        int np = board.next(pos.get(p), dice.roll());
        pos.put(p, np);
        if (np == board.size) return Optional.of(p);
        turns.offer(p);
        return Optional.empty();
    }
}
class Main {
    public static void main(String[] args) {
        Iterator<Integer> rolls = List.of(4, 1, 6, 2, 3, 2, 6, 3).iterator();
        Game g = new Game(new Board(20, Map.of(4, 14, 17, 7)), rolls::next, List.of("A", "B"));
        Optional<String> w = Optional.empty();
        while (w.isEmpty() && rolls.hasNext()) w = g.playTurn();
        if (!w.equals(Optional.of("A"))) throw new AssertionError(w);
    }
}
```

### Extensibility
Multiple dice, power-ups, different finishing rules, board themes; all as strategies or board configuration.

### Concurrency
Turn-based; an online version serialises turns per game.

### Follow-ups
- How would you test with randomness? (Inject a deterministic dice, as in `main`.)
- Detect loops in jump configuration (follow jumps from each cell; a revisit means a cycle).

### Improvements
Event log for replay, multiplayer over WebSockets, leaderboard.

## Design a URL Shortener (LLD)
id: lld-url-shortener
level: Medium
time: 35
type: design
tags: lld, url shortener, base62, id generation, repository
compile: yes
run: yes
related: hld-url-shortener

### Quick
`ShortenerService` validates the long URL, gets a unique numeric ID from an `IdGenerator` (counter/Snowflake), encodes it in **Base62** (7 chars ≈ 3.5 trillion codes), stores code → URL in a `UrlRepository`, and resolves codes with an optional expiry and custom alias support.

### Requirements
- **Functional**: shorten, resolve (redirect), custom alias, expiry, click counting.
- **Non-functional**: unique, short, non-guessable-enough codes; fast reads.

### Entities and relationships
`ShortUrl` (code, longUrl, createdAt, expiresAt), `IdGenerator`, `Base62`, `UrlRepository`, `ShortenerService`, `ClickCounter`.

### Class diagram
```mermaid
classDiagram
    class ShortenerService { +shorten(String url, Optional alias) String +resolve(String code) String }
    class IdGenerator { <<interface>> +nextId() long }
    class UrlRepository { <<interface>> +save(ShortUrl) +find(String) Optional }
    ShortenerService --> IdGenerator
    ShortenerService --> UrlRepository
```

### Design patterns
Strategy (ID generation: counter, Snowflake, hash), Repository, Decorator (caching repository).

### Code
```java
final class Base62 {
    private static final String A = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    static String encode(long n) {
        if (n == 0) return "0";
        StringBuilder sb = new StringBuilder();
        while (n > 0) { sb.append(A.charAt((int) (n % 62))); n /= 62; }
        return sb.reverse().toString();
    }
    static long decode(String s) { long n = 0; for (char c : s.toCharArray()) n = n * 62 + A.indexOf(c); return n; }
}
record ShortUrl(String code, String longUrl, Instant expiresAt) {}
final class ShortenerService {
    private final Map<String, ShortUrl> store = new ConcurrentHashMap<>();
    private final AtomicLong ids = new AtomicLong(100_000_000L);       // offset so codes aren't tiny/guessable
    String shorten(String url, String alias, Duration ttl) {
        java.net.URI.create(url);                                     // validates syntax
        String code = alias != null ? alias : Base62.encode(ids.incrementAndGet());
        ShortUrl s = new ShortUrl(code, url, ttl == null ? null : Instant.now().plus(ttl));
        if (store.putIfAbsent(code, s) != null) throw new IllegalStateException("Alias taken");
        return code;
    }
    Optional<String> resolve(String code) {
        ShortUrl s = store.get(code);
        if (s == null || (s.expiresAt() != null && s.expiresAt().isBefore(Instant.now()))) return Optional.empty();
        return Optional.of(s.longUrl());
    }
}
class Main {
    public static void main(String[] args) {
        if (Base62.decode(Base62.encode(123456789L)) != 123456789L) throw new AssertionError();
        ShortenerService svc = new ShortenerService();
        String code = svc.shorten("https://example.com/a/very/long/path", null, null);
        if (!svc.resolve(code).orElseThrow().endsWith("long/path")) throw new AssertionError();
    }
}
```

### Extensibility
Analytics (click events to a queue), link previews, per-user dashboards, abuse/malware checks before shortening.

### Concurrency
Atomic ID generation; `putIfAbsent` for aliases. Distributed: ID ranges handed out per instance, or Snowflake IDs.

### Follow-ups
- Sequential codes are guessable: how do you make them unpredictable? (Shuffle the ID space with a bijective permutation/Feistel cipher before Base62.)
- 301 vs 302 redirects? (301 is cached by browsers, which reduces load but loses click analytics.)

### Improvements
See the full distributed design: [[hld-url-shortener]].

## Design a File Storage System (Dropbox-style LLD)
id: lld-file-storage
level: Hard
time: 45
type: design
tags: lld, file storage, composite, chunking, versioning, permissions
compile: yes
related: composite-pattern, hld-dropbox

### Quick
Model the namespace with the Composite pattern (`Folder` contains `FsNode`s, `File` is a leaf). Files are split into fixed-size **chunks** addressed by content hash (deduplication), each `FileVersion` lists its chunk hashes, and `Permission`s (owner/editor/viewer) are checked on every operation. Uploads write chunks first, then commit a new version atomically.

### Requirements
- **Functional**: create folders, upload/download files, versions and restore, move/rename/delete (trash), share with permissions, quotas.
- **Non-functional**: large files, resumable uploads, deduplication, consistency of metadata.

### Entities and relationships
`FsNode` (abstract), `Folder`, `File`, `FileVersion` (chunk hashes, size, author), `ChunkStore`, `Permission`, `User`, `StorageService`.

### Class diagram
```mermaid
classDiagram
    class FsNode { <<abstract>> +String name +Folder parent }
    class Folder { +List~FsNode~ children }
    class File { +List~FileVersion~ versions }
    class FileVersion { +int number +List~String~ chunkHashes +long size }
    class ChunkStore { +put(byte[]) String +get(String hash) byte[] }
    FsNode <|-- Folder
    FsNode <|-- File
    Folder "1" o-- "many" FsNode
    File "1" *-- "many" FileVersion
    File --> ChunkStore
```

### Design patterns
Composite (tree), Strategy (chunking: fixed vs content-defined), Proxy (permission-checking access), Command (operations for undo/trash), Observer (sync clients).

### Code
```java
final class ChunkStore {
    private final Map<String, byte[]> chunks = new ConcurrentHashMap<>();
    String put(byte[] data) {
        String hash = sha256(data);
        chunks.putIfAbsent(hash, data.clone());                       // dedupe identical chunks
        return hash;
    }
    byte[] get(String hash) { return chunks.get(hash); }
    private static String sha256(byte[] d) {
        try { return HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(d)); }
        catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
}
record FileVersion(int number, List<String> chunks, long size, Instant at) {}
final class StoredFile {
    final String name; private final List<FileVersion> versions = new ArrayList<>();
    StoredFile(String name) { this.name = name; }
    synchronized FileVersion commit(List<String> chunkHashes, long size) {          // new version becomes visible atomically
        FileVersion v = new FileVersion(versions.size() + 1, List.copyOf(chunkHashes), size, Instant.now());
        versions.add(v);
        return v;
    }
    synchronized FileVersion latest() { return versions.get(versions.size() - 1); }
}
final class Uploader {
    static final int CHUNK = 4 * 1024 * 1024;
    static List<String> upload(byte[] content, ChunkStore store) {
        List<String> hashes = new ArrayList<>();
        for (int off = 0; off < content.length; off += CHUNK)
            hashes.add(store.put(Arrays.copyOfRange(content, off, Math.min(content.length, off + CHUNK))));
        return hashes;
    }
}
```

### Extensibility
Content-defined chunking (better dedupe on inserts), encryption per chunk, retention policies, shared links with expiry.

### Concurrency
Concurrent edits: optimistic concurrency on the parent version (client sends base version; mismatch → conflict copy). Chunk writes are idempotent by hash.

### Follow-ups
- How do sync clients find what changed? (Per-user change journal/cursor; see [[hld-dropbox]].)
- When can a chunk be garbage-collected? (Reference counting across versions, with a grace period.)

### Improvements
Resumable uploads with upload sessions, quotas per user, background virus scanning.

## Design a Task Scheduler
id: lld-task-scheduler
level: Hard
time: 45
type: design
tags: lld, task scheduler, delay queue, priority queue, cron, concurrency
compile: yes
related: scheduled-executor, hld-distributed-job-scheduler, command-pattern

### Quick
Store tasks in a priority queue ordered by next run time; a dispatcher thread waits until the earliest task is due (or a new earlier task arrives), then hands it to a worker pool. Recurring tasks reschedule themselves after each run (fixed rate vs fixed delay); failures follow a retry policy; tasks can be cancelled.

### Requirements
- **Functional**: one-off delayed tasks, recurring (interval/cron), cancel, priorities, retries, task status.
- **Non-functional**: precise timing (ms), bounded workers, no busy waiting, survives task exceptions.

### Entities and relationships
`ScheduledTask` (id, runnable, nextRun, interval, status), `TaskScheduler`, worker `ExecutorService`, `RetryPolicy`, `Trigger` (cron/interval).

### Class diagram
```mermaid
classDiagram
    class TaskScheduler { +schedule(Runnable, Duration delay) String +scheduleAtFixedRate(...) +cancel(String id) }
    class ScheduledTask { +String id +long nextRunMillis +Duration period +boolean cancelled }
    class Trigger { <<interface>> +next(Instant last) Instant }
    TaskScheduler --> ScheduledTask
    ScheduledTask --> Trigger
```

### Design patterns
Command (tasks), Strategy (trigger/retry policy), Producer-consumer (dispatcher → workers), Observer (task events).

### Code
```java
final class TaskScheduler implements AutoCloseable {
    private static final class Task {
        final String id = UUID.randomUUID().toString(); final Runnable job; final long periodMs; volatile long nextRun; volatile boolean cancelled;
        Task(Runnable job, long nextRun, long periodMs) { this.job = job; this.nextRun = nextRun; this.periodMs = periodMs; }
    }
    private final PriorityQueue<Task> queue = new PriorityQueue<>(Comparator.comparingLong(t -> t.nextRun));
    private final Map<String, Task> byId = new ConcurrentHashMap<>();
    private final ExecutorService workers;
    private final Thread dispatcher;
    private volatile boolean running = true;

    TaskScheduler(int threads) {
        workers = Executors.newFixedThreadPool(threads);
        dispatcher = new Thread(this::loop, "scheduler");
        dispatcher.start();
    }
    String schedule(Runnable job, long delayMs, long periodMs) {
        Task t = new Task(job, System.currentTimeMillis() + delayMs, periodMs);
        byId.put(t.id, t);
        synchronized (queue) { queue.add(t); queue.notifyAll(); }      // wake dispatcher: maybe earlier than current head
        return t.id;
    }
    void cancel(String id) { Task t = byId.remove(id); if (t != null) t.cancelled = true; }
    private void loop() {
        while (running) {
            Task t;
            synchronized (queue) {
                try {
                    while (running && (queue.isEmpty() || queue.peek().nextRun > System.currentTimeMillis())) {
                        if (queue.isEmpty()) queue.wait();
                        else queue.wait(Math.max(1, queue.peek().nextRun - System.currentTimeMillis()));
                    }
                } catch (InterruptedException e) { return; }
                if (!running) return;
                t = queue.poll();
            }
            if (t.cancelled) continue;
            workers.execute(() -> {
                try { t.job.run(); } catch (RuntimeException e) { System.err.println("task " + t.id + " failed: " + e); }
                if (t.periodMs > 0 && !t.cancelled) {                    // fixed-delay rescheduling
                    t.nextRun = System.currentTimeMillis() + t.periodMs;
                    synchronized (queue) { queue.add(t); queue.notifyAll(); }
                }
            });
        }
    }
    public void close() { running = false; synchronized (queue) { queue.notifyAll(); } workers.shutdown(); }
}
```

### Extensibility
Cron triggers, priorities as a secondary sort key, persistence (tasks survive restarts), distributed workers with leases.

### Concurrency
One dispatcher owns the queue under a monitor; workers run tasks in parallel; a recurring task never overlaps itself because it's re-queued only after it finishes. `DelayQueue` is the JDK building block for the same idea.

### Follow-ups
- Make it distributed across machines: [[hld-distributed-job-scheduler]].
- How do you handle a task that runs longer than its period? (Fixed-delay avoids overlap; fixed-rate needs a skip or overlap policy.)

### Improvements
Metrics (lag between due time and start), jitter for thundering herds, misfire policies after downtime.

## Design an in-memory Pub/Sub system
id: lld-pub-sub-system
level: Medium
time: 40
type: design
tags: lld, pub sub, observer, topics, consumer groups, offsets
compile: yes
related: observer-pattern, kafka-fundamentals

### Quick
`Broker` manages `Topic`s; each topic is an append-only list of messages; subscribers belong to **consumer groups** that track offsets so each group gets every message once and members share the work. Publishing appends and signals waiting consumers; consumers poll from their committed offset (Kafka-like semantics, in memory).

### Requirements
- **Functional**: create topics, publish, subscribe (push or pull), consumer groups, offset reset/replay.
- **Non-functional**: thread-safe, ordering per topic, slow consumers don't block publishers.

### Entities and relationships
`Broker`, `Topic` (messages, group offsets), `Message`, `Subscriber`/`ConsumerGroup`, `Offset`.

### Class diagram
```mermaid
classDiagram
    class Broker { +createTopic(String) +publish(String topic, String msg) +poll(String topic, String group, int max) List }
    class Topic { -List~Message~ log -Map~String,Integer~ groupOffsets }
    class Message { +long offset +String payload +Instant at }
    Broker "1" *-- "many" Topic
    Topic "1" *-- "many" Message
```

### Design patterns
Observer (push delivery), Mediator (broker between producers and consumers), Iterator (offset-based reading).

### Code
```java
record Message(long offset, String payload) {}
final class Topic {
    private final List<Message> log = new ArrayList<>();
    private final Map<String, Long> groupOffsets = new HashMap<>();
    synchronized long publish(String payload) {
        long off = log.size();
        log.add(new Message(off, payload));
        notifyAll();
        return off;
    }
    synchronized List<Message> poll(String group, int max, long waitMs) throws InterruptedException {
        long from = groupOffsets.getOrDefault(group, 0L);
        if (from >= log.size() && waitMs > 0) wait(waitMs);                  // long polling
        int end = (int) Math.min(log.size(), from + max);
        List<Message> batch = new ArrayList<>(log.subList((int) from, end));
        groupOffsets.put(group, (long) end);                                  // auto-commit after read (at-most-once for this demo)
        return batch;
    }
    synchronized void seek(String group, long offset) { groupOffsets.put(group, offset); }   // replay
}
final class Broker {
    private final Map<String, Topic> topics = new ConcurrentHashMap<>();
    void create(String name) { topics.putIfAbsent(name, new Topic()); }
    long publish(String topic, String msg) { return get(topic).publish(msg); }
    List<Message> poll(String topic, String group, int max) throws InterruptedException { return get(topic).poll(group, max, 100); }
    private Topic get(String t) { Topic x = topics.get(t); if (x == null) throw new IllegalArgumentException("No topic " + t); return x; }
}
```

### Extensibility
Partitions for parallelism (key hash), retention policies, explicit commits for at-least-once, filtering subscriptions, persistence to disk segments.

### Concurrency
Per-topic monitor; long polling with `wait/notifyAll`; for throughput use partitions with independent locks and a lock-free ring buffer.

### Follow-ups
- How do you provide at-least-once delivery? (Commit offsets only after the consumer acknowledges.)
- How would partitions change ordering guarantees? (Ordered per partition only.)

### Improvements
Dead-letter topics, backpressure, metrics (lag per group = log end − committed offset).

## Design a Meeting Room Booking system
id: lld-meeting-room-booking
level: Medium
time: 40
type: design
tags: lld, meeting rooms, interval scheduling, treemap, concurrency
compile: yes
run: yes
related: meeting-rooms-ii, lld-hotel-booking

### Quick
Each `Room` keeps its bookings in a `TreeMap<start, Booking>`; a new booking `[s, e)` is free if the previous booking (floorEntry) ends ≤ s and the next one (ceilingEntry) starts ≥ e: `O(log n)`. A `RoomSelectionStrategy` picks a room meeting capacity/equipment needs; booking is atomic per room.

### Requirements
- **Functional**: rooms with capacity and amenities, book/cancel, find available rooms for a slot, recurring meetings, invite attendees.
- **Non-functional**: no overlaps, fast availability checks, concurrent bookings.

### Entities and relationships
`Room`, `Booking` (room, organiser, interval, attendees), `RoomCalendar` (TreeMap), `RoomSelectionStrategy`, `BookingService`, `NotificationService`.

### Class diagram
```mermaid
classDiagram
    class BookingService { +book(RoomRequest) Booking +cancel(String id) +freeRooms(start, end, capacity) List }
    class RoomCalendar { -TreeMap~Instant,Booking~ bookings +tryBook(Booking) boolean }
    class RoomSelectionStrategy { <<interface>> +pick(List~Room~, RoomRequest) Optional~Room~ }
    BookingService --> RoomCalendar
    BookingService --> RoomSelectionStrategy
```

### Design patterns
Strategy (room selection: smallest fitting room first), Observer (invites), Command (recurring booking expansion), Repository.

### Code
```java
record Booking(String id, String room, long start, long end, String organiser) {}
final class RoomCalendar {
    private final TreeMap<Long, Booking> byStart = new TreeMap<>();
    synchronized boolean tryBook(Booking b) {
        if (b.start() >= b.end()) throw new IllegalArgumentException("empty interval");
        Map.Entry<Long, Booking> prev = byStart.floorEntry(b.start());
        if (prev != null && prev.getValue().end() > b.start()) return false;
        Map.Entry<Long, Booking> next = byStart.ceilingEntry(b.start());
        if (next != null && next.getKey() < b.end()) return false;
        byStart.put(b.start(), b);
        return true;
    }
    synchronized boolean isFree(long s, long e) {
        Map.Entry<Long, Booking> prev = byStart.floorEntry(s), next = byStart.ceilingEntry(s);
        return (prev == null || prev.getValue().end() <= s) && (next == null || next.getKey() >= e);
    }
    synchronized void cancel(Booking b) { byStart.remove(b.start(), b); }
}
class Main {
    public static void main(String[] args) {
        RoomCalendar c = new RoomCalendar();
        if (!c.tryBook(new Booking("1", "R1", 10, 20, "a"))) throw new AssertionError();
        if (c.tryBook(new Booking("2", "R1", 15, 25, "b"))) throw new AssertionError("overlap allowed");
        if (!c.tryBook(new Booking("3", "R1", 20, 30, "c"))) throw new AssertionError("back-to-back rejected");
    }
}
```

### Extensibility
Recurring meetings (expand occurrences, book all-or-nothing), buffer times between meetings, room features filters, external calendar sync.

### Concurrency
Lock per room calendar; database version: exclusion constraint on `tstzrange` per room (PostgreSQL `EXCLUDE USING gist (room_id WITH =, slot WITH &&)`), which makes overlaps impossible even across instances.

### Follow-ups
- Find the minimum number of rooms needed for a day's meetings ([[meeting-rooms-ii]]).
- How would you suggest the earliest common free slot for 5 attendees? (Merge busy intervals, scan gaps.)

### Improvements
Auto-release rooms when nobody checks in, utilisation analytics, waitlists.

## Design an Inventory Management System
id: lld-inventory-management
level: Medium
time: 40
type: design
tags: lld, inventory, reservations, warehouses, concurrency, observer
compile: yes
related: lld-shopping-cart, db-schema-design-question, jpa-optimistic-pessimistic-locking

### Quick
Track stock per `(SKU, warehouse)` with **on-hand**, **reserved** and **available = on-hand − reserved**. Orders create `Reservation`s with expiry (released if unpaid), confirmed reservations deduct on-hand at shipment; every change is an immutable `StockMovement` (audit, reconciliation). Low-stock observers trigger reorders.

### Requirements
- **Functional**: add products/warehouses, receive stock, reserve, release, fulfil, transfer between warehouses, low-stock alerts, stock history.
- **Non-functional**: no overselling under concurrency, auditable, multi-warehouse allocation.

### Entities and relationships
`Product`/`SKU`, `Warehouse`, `StockLevel` (onHand, reserved), `Reservation` (sku, warehouse, qty, expiresAt, status), `StockMovement`, `AllocationStrategy`, `InventoryService`.

### Class diagram
```mermaid
classDiagram
    class InventoryService { +receive(sku, wh, qty) +reserve(sku, qty) Reservation +release(id) +fulfil(id) }
    class StockLevel { +int onHand +int reserved +available() int }
    class AllocationStrategy { <<interface>> +choose(sku, qty, List~Warehouse~) Warehouse }
    class StockMovement { +String sku +int delta +String reason +Instant at }
    InventoryService --> StockLevel
    InventoryService --> AllocationStrategy
    InventoryService --> StockMovement
```

### Design patterns
Strategy (warehouse allocation: nearest, most stock, cost), Observer (low stock), Command/event log (movements), State (reservation lifecycle).

### Code
```java
final class StockLevel {
    private int onHand, reserved;
    synchronized boolean reserve(int qty) { if (onHand - reserved < qty) return false; reserved += qty; return true; }
    synchronized void release(int qty) { reserved -= qty; }
    synchronized void fulfil(int qty) { reserved -= qty; onHand -= qty; }
    synchronized void receive(int qty) { onHand += qty; }
    synchronized int available() { return onHand - reserved; }
}
record Movement(String sku, String warehouse, int delta, String reason, Instant at) {}
final class InventoryService {
    private final Map<String, StockLevel> levels = new ConcurrentHashMap<>();     // key: sku@warehouse
    private final List<Movement> journal = Collections.synchronizedList(new ArrayList<>());
    private final int lowStockThreshold; private final Consumer<String> lowStockAlert;
    InventoryService(int threshold, Consumer<String> alert) { this.lowStockThreshold = threshold; this.lowStockAlert = alert; }
    private StockLevel level(String sku, String wh) { return levels.computeIfAbsent(sku + "@" + wh, k -> new StockLevel()); }
    void receive(String sku, String wh, int qty) { level(sku, wh).receive(qty); journal.add(new Movement(sku, wh, qty, "RECEIVE", Instant.now())); }
    boolean reserve(String sku, String wh, int qty) {
        StockLevel l = level(sku, wh);
        boolean ok = l.reserve(qty);
        if (ok && l.available() <= lowStockThreshold) lowStockAlert.accept(sku + "@" + wh);
        return ok;
    }
    void fulfil(String sku, String wh, int qty) { level(sku, wh).fulfil(qty); journal.add(new Movement(sku, wh, -qty, "SHIP", Instant.now())); }
}
```

### Extensibility
Batch/lot and expiry tracking (FEFO), serial numbers, cycle counts and adjustments, multi-tenant inventory.

### Concurrency
Per-SKU-warehouse locking in memory; in SQL use `UPDATE stock SET reserved = reserved + :q WHERE sku = :s AND wh = :w AND on_hand - reserved >= :q` and check the row count; hot SKUs (flash sales) may need sharded counters or a queue.

### Follow-ups
- How do expired reservations get released? (Scheduled sweeper or TTL events.)
- How do you reconcile with physical counts? (Adjustment movements with reasons.)

### Improvements
Event-sourced stock ledger, forecasting-driven reorder points, integration with order and shipping services via events.

## Design a Digital Wallet
id: lld-digital-wallet
level: Hard
time: 45
type: design
tags: lld, wallet, ledger, double entry, idempotency, concurrency
compile: yes
run: yes
related: lld-payment-gateway, idempotency, java-deadlock

### Quick
Each user has a `Wallet` (balance in minor units, currency). Every money movement is recorded as a **double-entry** `LedgerEntry` pair (debit one account, credit another) so balances are always explainable; transfers are idempotent (client transaction ID) and atomic, and lock wallets in a consistent order to avoid deadlocks. Balance never goes negative.

### Requirements
- **Functional**: create wallet, top-up (from bank/card), pay merchant, P2P transfer, withdraw, transaction history, refunds.
- **Non-functional**: no lost or duplicated money, exactly-once effects, auditability, concurrency safety, KYC/limits.

### Entities and relationships
`Wallet`, `Transaction` (id, type, amount, status), `LedgerEntry` (txn, wallet, direction, amount), `WalletService`, `LimitPolicy`, external `PaymentGateway`.

### Class diagram
```mermaid
classDiagram
    class WalletService { +transfer(txnId, from, to, amount) +topUp(...) +history(walletId) }
    class Wallet { +String id +long balance +String currency }
    class LedgerEntry { +String txnId +String walletId +long amount +Direction dir }
    class LimitPolicy { <<interface>> +check(Wallet, long amount) }
    WalletService --> Wallet
    WalletService --> LedgerEntry
    WalletService --> LimitPolicy
```

### Design patterns
Command (transactions), Strategy (limits/fees), Observer (notifications), Template Method (common transaction flow).

### Code
```java
final class Wallet {
    final String id; private long balance;
    Wallet(String id, long balance) { this.id = id; this.balance = balance; }
    long balance() { return balance; }
    void debit(long amt) { if (amt <= 0 || balance < amt) throw new IllegalStateException("Insufficient funds"); balance -= amt; }
    void credit(long amt) { if (amt <= 0) throw new IllegalArgumentException("amount"); balance += amt; }
}
record LedgerEntry(String txnId, String walletId, long signedAmount, Instant at) {}
final class WalletService {
    private final Map<String, Wallet> wallets = new ConcurrentHashMap<>();
    private final Set<String> processed = ConcurrentHashMap.newKeySet();
    private final List<LedgerEntry> ledger = Collections.synchronizedList(new ArrayList<>());
    void open(String id, long initial) { wallets.put(id, new Wallet(id, initial)); }
    boolean transfer(String txnId, String fromId, String toId, long amount) {
        if (fromId.equals(toId)) throw new IllegalArgumentException("same wallet");
        Wallet a = wallets.get(fromId), b = wallets.get(toId);
        Wallet first = fromId.compareTo(toId) < 0 ? a : b, second = first == a ? b : a;   // global lock order
        synchronized (first) {
            synchronized (second) {
                if (!processed.add(txnId)) return false;                // idempotent replay: already applied
                a.debit(amount);
                b.credit(amount);
                Instant now = Instant.now();
                ledger.add(new LedgerEntry(txnId, fromId, -amount, now));   // double entry: sums to zero
                ledger.add(new LedgerEntry(txnId, toId, amount, now));
                return true;
            }
        }
    }
    long ledgerTotal() { synchronized (ledger) { return ledger.stream().mapToLong(LedgerEntry::signedAmount).sum(); } }
}
class Main {
    public static void main(String[] args) throws Exception {
        WalletService s = new WalletService();
        s.open("A", 10_000); s.open("B", 10_000);
        Thread t1 = new Thread(() -> { for (int i = 0; i < 1000; i++) s.transfer("a" + i, "A", "B", 5); });
        Thread t2 = new Thread(() -> { for (int i = 0; i < 1000; i++) s.transfer("b" + i, "B", "A", 5); });
        t1.start(); t2.start(); t1.join(); t2.join();                    // opposite directions: no deadlock thanks to ordering
        if (s.ledgerTotal() != 0 || s.transfer("a1", "A", "B", 5)) throw new AssertionError();
    }
}
```

### Extensibility
Multi-currency wallets with FX entries, holds/authorisations (reserve then capture), cashback as ledger entries from a promotions account, limits per KYC tier.

### Concurrency
Ordered locking in memory; in a database, a single transaction updating both balances with `WHERE balance >= :amt` plus inserting ledger rows and the idempotency record; or a ledger-only design where balance is derived (with snapshots).

### Follow-ups
- Why double-entry? (Every movement balances to zero; any drift is detectable by reconciliation.)
- Top-up succeeded at the bank but our service crashed before crediting: how is it fixed? (Webhook/status polling with idempotent credit + daily reconciliation.)

### Improvements
Separate ledger service, event sourcing of transactions, fraud checks in the transfer pipeline, statements generation.
