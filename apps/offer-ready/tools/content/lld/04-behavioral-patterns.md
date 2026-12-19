title: Behavioral Patterns
blurb: Strategy, Observer, Chain of Responsibility, Command, State, Template Method, Iterator and Mediator: how objects share work and communicate.
group: Design Patterns

Behavioral patterns are about **who does what and how objects talk to each other**. These eight show up constantly in LLD answers: Strategy (pricing, allocation), Observer (notifications), State (orders, vending machines), Chain of Responsibility (validation pipelines), Command (undo, queues), Template Method (fixed workflows), Iterator (traversal) and Mediator (coordinating many peers).

## Strategy
id: strategy-pattern
level: Easy
time: 10
tags: strategy, polymorphism, algorithm selection, open closed
compile: yes
related: solid-principles, factory-method-pattern, state-pattern

### Quick
Strategy puts each variant of an algorithm in its own class behind a common interface, and the context object **uses whichever strategy it's given**. It replaces growing `if/else` or `switch` blocks: new pricing, discount, routing or allocation rules become new classes, and the context never changes. It's the most used pattern in LLD rounds.

### Explanation
**The problem.** A cab app computes fares differently for normal rides, surge hours, airport trips and subscriptions:

```text
if (type == NORMAL) fare = base + km * 12;
else if (type == SURGE) fare = (base + km * 12) * surge;
else if (type == AIRPORT) fare = flat + km * 15;
```

Every new rule edits this method, it grows forever, and testing one rule means running through the others.

**The idea.** Define `FareStrategy.fare(trip)`. Each rule is a class. The `FareCalculator` holds a `FareStrategy` (injected, or picked from a map) and calls it. The context is closed for modification and open for extension.

**Choosing the strategy at runtime.** Usually a small factory or a `Map<RideType, FareStrategy>` populated by DI. In Spring you can inject `Map<String, FareStrategy>` and every implementing bean is added automatically, keyed by bean name.

**Strategy vs State.** Both swap behaviour through an interface. With Strategy the **client chooses** the behaviour and it rarely changes during the object's life. With State the **object changes its own behaviour** as it moves between states.

### Structure
```mermaid
classDiagram
    class FareStrategy { <<interface>> +fare(double km, int minutes) long }
    class StandardFare
    class SurgeFare
    class AirportFare
    class FareCalculator { -Map~RideType,FareStrategy~ strategies +quote(RideType, km, minutes) long }
    FareStrategy <|.. StandardFare
    FareStrategy <|.. SurgeFare
    FareStrategy <|.. AirportFare
    FareCalculator o-- FareStrategy
```

### Code
```java
enum RideType { STANDARD, SURGE, AIRPORT }
interface FareStrategy { long fare(double km, int minutes); }
final class StandardFare implements FareStrategy { public long fare(double km, int min) { return Math.round(50 + km * 12 + min * 1.5); } }
final class SurgeFare implements FareStrategy {
    private final FareStrategy base; private final double multiplier;
    SurgeFare(FareStrategy base, double multiplier) { this.base = base; this.multiplier = multiplier; }
    public long fare(double km, int min) { return Math.round(base.fare(km, min) * multiplier); }
}
final class AirportFare implements FareStrategy { public long fare(double km, int min) { return Math.round(250 + km * 15); } }
final class FareCalculator {
    private final Map<RideType, FareStrategy> strategies;
    FareCalculator(Map<RideType, FareStrategy> strategies) { this.strategies = new EnumMap<>(strategies); }
    long quote(RideType type, double km, int minutes) {
        FareStrategy s = strategies.get(type);
        if (s == null) throw new IllegalArgumentException("no fare rule for " + type);
        return s.fare(km, minutes);
    }
}
```

### Real-world example
`Comparator` passed to `Collections.sort`, `ThreadPoolExecutor`'s `RejectedExecutionHandler`, Spring Security's `PasswordEncoder`, Spring's `ResourceLoader`, and Resilience4j retry/backoff policies.

### When to use / when not to
- **Use** when there are several interchangeable ways to do one task, or rules will be added over time.
- **Avoid** when there's a single algorithm, or the variation is just a parameter value.

### How to say it in the interview
"Strategy encapsulates each algorithm variant behind one interface so the context can use any of them without conditionals. New rules are new classes, which keeps the context closed for modification. I typically pick the strategy from a map keyed by type, populated by Spring. The difference from State is who switches: with Strategy the client chooses; with State the object transitions itself."

### Key points
- One interface, one class per algorithm
- Context delegates, never switches on type
- Strategy selection via map/factory/DI
- Strategy vs State: client-chosen vs self-transitioning

### Mistakes
- Moving the `switch` into the factory and calling it done, without making the factory map-based.
- Creating strategies for behaviour that never varies.

### Follow-ups
- How do you combine strategies? Wrap them (a surge strategy decorating a base strategy) or apply a list of rules in sequence.

## Observer
id: observer-pattern
level: Easy
time: 10
tags: observer, publish subscribe, events, listeners, spring events
compile: yes
related: mediator-pattern, event-driven-architecture, lld-pub-sub-system

### Quick
Observer lets one object (the **subject**) notify many dependent objects (**observers**) automatically when something happens, without knowing who they are. Observers subscribe and unsubscribe at runtime. Example: when an order is placed, the email, inventory and analytics listeners all react, and adding a new listener doesn't touch the order code.

### Explanation
**The problem.** After an order is placed you must send an email, update inventory, award loyalty points and log analytics. If `OrderService` calls each one directly, it depends on all of them, and every new reaction means editing `OrderService`.

**The idea.** `OrderService` keeps a list of `OrderListener`s and calls `onOrderPlaced(order)` on each. It knows only the interface. New behaviour = new listener registered at startup.

Design questions interviewers ask:
- **Push vs pull**: pass the event data to observers (push, common) or let them query the subject (pull).
- **Sync vs async**: calling listeners on the same thread means one slow or failing listener slows or breaks the publisher. Use an executor, or a message broker between services.
- **Failure isolation**: catch exceptions per listener so one failure doesn't stop the rest.
- **Memory leaks**: observers that never unsubscribe keep objects alive.
- **Thread safety**: use `CopyOnWriteArrayList` for listener lists that change while notifying.

Across services, the same idea becomes **publish/subscribe with Kafka or RabbitMQ**: durable, async, and the publisher doesn't even know observers exist.

### Structure
```mermaid
classDiagram
    class OrderEvents { -List~OrderListener~ listeners +subscribe(OrderListener) +publish(Order) }
    class OrderListener { <<interface>> +onOrderPlaced(Order) }
    class EmailListener
    class InventoryListener
    class LoyaltyListener
    OrderEvents o-- "*" OrderListener
    OrderListener <|.. EmailListener
    OrderListener <|.. InventoryListener
    OrderListener <|.. LoyaltyListener
```

### Code
```java
record Order(String id, String customerEmail, long totalPaise) {}
interface OrderListener { void onOrderPlaced(Order o); }
final class OrderEvents {
    private final List<OrderListener> listeners = new CopyOnWriteArrayList<>();     // safe to modify while iterating
    void subscribe(OrderListener l) { listeners.add(l); }
    void unsubscribe(OrderListener l) { listeners.remove(l); }
    void publish(Order o) {
        for (OrderListener l : listeners) {
            try { l.onOrderPlaced(o); }
            catch (RuntimeException e) { System.err.println("listener failed: " + e.getMessage()); }   // isolate failures
        }
    }
}
final class EmailListener implements OrderListener { public void onOrderPlaced(Order o) { /* send confirmation */ } }
final class LoyaltyListener implements OrderListener {
    final Map<String, Long> points = new ConcurrentHashMap<>();
    public void onOrderPlaced(Order o) { points.merge(o.customerEmail(), o.totalPaise() / 10_000, Long::sum); }
}
```

### Real-world example
Spring's `ApplicationEventPublisher` with `@EventListener` (and `@TransactionalEventListener` to react only after commit), Swing/JavaFX listeners, `PropertyChangeListener`, and Kafka topics between microservices.

### When to use / when not to
- **Use** when several independent parts must react to an event and the publisher shouldn't know them.
- **Avoid** when there's exactly one consumer and an ordered sequence matters: a direct call is clearer and easier to debug.

### How to say it in the interview
"Observer decouples the event source from its reactions: the subject keeps a list of listeners behind an interface and notifies them all. I'd isolate failures per listener, use a CopyOnWriteArrayList for the listener list, and consider async delivery so a slow listener doesn't block the publisher. In Spring I'd use application events, and across services the same idea becomes Kafka pub/sub."

### Key points
- Subject notifies many observers via an interface
- Subscribe/unsubscribe at runtime
- Sync vs async, failure isolation, leaks
- Spring events, Kafka pub/sub

### Mistakes
- Letting one listener's exception stop the others.
- Forgetting that synchronous listeners run inside the publisher's transaction and thread.

### Follow-ups
- Observer vs Pub/Sub? In Observer the subject holds direct references to observers; in pub/sub a broker sits between publishers and subscribers, so neither knows the other.

## Chain of Responsibility
id: chain-of-responsibility-pattern
level: Medium
time: 9
tags: chain of responsibility, pipeline, handlers, filters, middleware
compile: yes
related: spring-security-filter-chain, command-pattern

### Quick
Chain of Responsibility passes a request along a **chain of handlers**; each handler either processes it, passes it on, or stops the chain. It's how servlet filters, Spring Security's filter chain and validation pipelines work. Adding a step means inserting a handler, not editing the others.

### Explanation
**The problem.** A loan application must pass KYC check → credit score check → fraud check → limit check. Writing all checks in one method makes it long and rigid; changing the order or adding a check means editing it, and each check can't be tested alone.

**The idea.** Each check is a handler with a reference to the next. `handle(request)` does its job and either rejects (stops the chain) or calls `next.handle(request)`. The chain is assembled from configuration, so order and membership are easy to change.

Two styles:
- **Classic GoF**: the first handler that can handle the request handles it and stops (like support escalation: L1 → L2 → manager).
- **Pipeline/filter**: every handler runs, and any can short-circuit (like servlet filters and validators). This is the version you'll use most.

### Structure
```mermaid
classDiagram
    class Handler { <<abstract>> -Handler next +linkWith(Handler) Handler +handle(LoanRequest) Decision }
    class KycCheck
    class CreditScoreCheck
    class FraudCheck
    Handler <|-- KycCheck
    Handler <|-- CreditScoreCheck
    Handler <|-- FraudCheck
    Handler --> Handler : next
```

### Code
```java
record LoanRequest(String applicant, boolean kycDone, int creditScore, long amount) {}
record Decision(boolean approved, String reason) {}
abstract class Check {
    private Check next;
    Check linkWith(Check next) { this.next = next; return next; }
    final Decision handle(LoanRequest r) {
        Decision d = check(r);
        if (!d.approved()) return d;                                   // short-circuit on rejection
        return next == null ? new Decision(true, "approved") : next.handle(r);
    }
    protected abstract Decision check(LoanRequest r);
}
final class KycCheck extends Check { protected Decision check(LoanRequest r) { return new Decision(r.kycDone(), "KYC incomplete"); } }
final class CreditScoreCheck extends Check { protected Decision check(LoanRequest r) { return new Decision(r.creditScore() >= 700, "credit score below 700"); } }
final class LimitCheck extends Check { protected Decision check(LoanRequest r) { return new Decision(r.amount() <= 2_000_000, "amount above limit"); } }
final class LoanPipeline {
    static Check build() { Check head = new KycCheck(); head.linkWith(new CreditScoreCheck()).linkWith(new LimitCheck()); return head; }
}
```

### Real-world example
Servlet `Filter` chains, Spring Security's `SecurityFilterChain` (authentication, CSRF, authorization filters in order), Spring MVC `HandlerInterceptor`s, Netty's `ChannelPipeline`, and logging frameworks passing events to appenders.

### When to use / when not to
- **Use** for ordered processing steps that may stop early: validation, authentication, middleware, approvals.
- **Avoid** when every request must go through a fixed, never-changing sequence that's simpler as straight-line code.

### How to say it in the interview
"Chain of Responsibility links handlers so each one can process the request, pass it on or stop. I'd model each validation as a handler so I can reorder, add or test them independently. Servlet filters and Spring Security's filter chain are the real-world version of this."

### Key points
- Handlers linked in a chain, each can stop or forward
- Classic (first match handles) vs pipeline (all run)
- Easy to reorder and extend
- Servlet filters, Spring Security

### Mistakes
- No terminal behaviour when the request falls off the end of the chain.
- Handlers that depend on each other's internal state.

### Follow-ups
- How does Spring Security use it? `FilterChainProxy` picks a `SecurityFilterChain` by request matcher and runs its filters in order; any filter can reject the request.

## Command
id: command-pattern
level: Medium
time: 9
tags: command, undo, redo, queue, action object, job
compile: yes
related: chain-of-responsibility-pattern, state-pattern

### Quick
Command turns a request into an **object** with an `execute()` method (and often `undo()`). Because the action is now data, you can queue it, log it, retry it, schedule it or undo it. Text editor undo/redo, job queues, macro recording and remote-control buttons are classic uses.

### Explanation
**The problem.** A text editor's "bold", "insert text" and "delete" actions are triggered from menus, shortcuts and toolbar buttons. You also need undo/redo. If each button calls editor methods directly, there's nothing to remember, so you can't undo.

**The idea.** Wrap each action in a class implementing `Command { execute(); undo(); }` that stores everything needed to perform and reverse it. An **invoker** (the button, a queue, a history manager) just calls `execute()` and keeps executed commands on a stack. Undo pops the stack and calls `undo()`.

Roles:
- **Command**: the action object.
- **Receiver**: the object that actually does the work (the document).
- **Invoker**: triggers commands and may store history.
- **Client**: creates commands and wires receivers.

Commands are also the foundation of task queues: a `Runnable` submitted to an `ExecutorService` is a command.

### Structure
```mermaid
classDiagram
    class Command { <<interface>> +execute() +undo() }
    class InsertText { -Document doc -int pos -String text }
    class DeleteText
    class Document { +insert(pos, text) +delete(pos, len) }
    class History { -Deque~Command~ undo -Deque~Command~ redo +run(Command) +undo() +redo() }
    Command <|.. InsertText
    Command <|.. DeleteText
    InsertText --> Document
    DeleteText --> Document
    History o-- Command
```

### Code
```java
final class Document {
    private final StringBuilder text = new StringBuilder();
    void insert(int pos, String s) { text.insert(pos, s); }
    String delete(int pos, int len) { String removed = text.substring(pos, pos + len); text.delete(pos, pos + len); return removed; }
    String text() { return text.toString(); }
}
interface Command { void execute(); void undo(); }
final class InsertText implements Command {
    private final Document doc; private final int pos; private final String s;
    InsertText(Document doc, int pos, String s) { this.doc = doc; this.pos = pos; this.s = s; }
    public void execute() { doc.insert(pos, s); }
    public void undo() { doc.delete(pos, s.length()); }
}
final class DeleteText implements Command {
    private final Document doc; private final int pos, len; private String removed;
    DeleteText(Document doc, int pos, int len) { this.doc = doc; this.pos = pos; this.len = len; }
    public void execute() { removed = doc.delete(pos, len); }          // remember what we need to undo
    public void undo() { doc.insert(pos, removed); }
}
final class History {
    private final Deque<Command> undo = new ArrayDeque<>(), redo = new ArrayDeque<>();
    void run(Command c) { c.execute(); undo.push(c); redo.clear(); }
    void undo() { if (!undo.isEmpty()) { Command c = undo.pop(); c.undo(); redo.push(c); } }
    void redo() { if (!redo.isEmpty()) { Command c = redo.pop(); c.execute(); undo.push(c); } }
}
```

### Real-world example
`Runnable`/`Callable` submitted to executors, Spring Batch steps, Swing `Action`, database migration scripts (each with up/down), and CQRS command objects (`PlaceOrderCommand`) handled by command handlers.

### When to use / when not to
- **Use** for undo/redo, queuing, scheduling, retrying, auditing or macro-recording actions.
- **Avoid** for simple direct calls with no need to store, delay or reverse them.

### How to say it in the interview
"Command wraps an action and its parameters in an object with execute and undo. Because actions become data, an invoker can keep a history stack for undo and redo, queue them, retry them or log them. Runnable in an executor is the everyday Java example, and CQRS commands follow the same idea."

### Key points
- Request as an object: execute (+ undo)
- Command, receiver, invoker, client
- Enables undo/redo, queues, retries, audit logs
- `Runnable`, CQRS commands

### Mistakes
- Undo that doesn't store enough state to reverse the action.
- Forgetting to clear the redo stack after a new command.

### Follow-ups
- Command vs Strategy? A command represents *what* to do (an action, often with its data); a strategy represents *how* to do something the context already decided to do.

## State
id: state-pattern
level: Medium
time: 10
tags: state, state machine, transitions, vending machine, lifecycle
compile: yes
related: strategy-pattern, uml-diagrams, lld-vending-machine

### Quick
State lets an object **change its behaviour when its internal state changes**, by delegating to a state object. Each state is a class that knows which actions are allowed and which state comes next. A vending machine in `NoCoin` state rejects "dispense"; after a coin it moves to `HasCoin`. It replaces large `switch (state)` blocks repeated in every method.

### Explanation
**The problem.** A vending machine has states (idle, has money, dispensing, out of stock) and actions (insert coin, select item, dispense, refund). Without the pattern, every action method contains `switch (state)` with a case for every state: 4 actions × 4 states = 16 branches spread across methods. Adding a state means editing every method.

**The idea.** Create a `MachineState` interface with one method per action. Each concrete state implements the actions: performs what's allowed, rejects what isn't, and tells the context which state comes next. The context (`VendingMachine`) holds the current state object and forwards every action to it.

**Enum alternative.** For small, stable machines, an enum with an allowed-transitions map (`CREATED → {PAID, CANCELLED}`) is simpler and very common in domain entities like `Order` or `Booking`. Use full State classes when each state has substantial, different behaviour.

### Structure
```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> HasMoney : insertCoin
    HasMoney --> HasMoney : insertCoin
    HasMoney --> Idle : refund
    HasMoney --> Idle : select [enough money] / dispense
    Idle --> SoldOut : stock = 0
    SoldOut --> Idle : restock
```

### Code
```java
interface MachineState {
    MachineState insert(VendingCtx ctx, int coin);
    MachineState select(VendingCtx ctx, String item);
    MachineState refund(VendingCtx ctx);
}
final class VendingCtx {
    int balance; final Map<String, Integer> prices = new HashMap<>(); final Map<String, Integer> stock = new HashMap<>();
    final List<String> dispensed = new ArrayList<>();
    private MachineState state = new Idle();
    void insert(int coin) { state = state.insert(this, coin); }
    void select(String item) { state = state.select(this, item); }
    void refund() { state = state.refund(this); }
    String stateName() { return state.getClass().getSimpleName(); }
}
final class Idle implements MachineState {
    public MachineState insert(VendingCtx c, int coin) { c.balance += coin; return new HasMoney(); }
    public MachineState select(VendingCtx c, String item) { throw new IllegalStateException("insert money first"); }
    public MachineState refund(VendingCtx c) { return this; }
}
final class HasMoney implements MachineState {
    public MachineState insert(VendingCtx c, int coin) { c.balance += coin; return this; }
    public MachineState select(VendingCtx c, String item) {
        Integer price = c.prices.get(item);
        if (price == null || c.stock.getOrDefault(item, 0) == 0) throw new IllegalArgumentException("unavailable: " + item);
        if (c.balance < price) throw new IllegalStateException("insert " + (price - c.balance) + " more");
        c.balance -= price; c.stock.merge(item, -1, Integer::sum); c.dispensed.add(item);
        return c.balance > 0 ? this : new Idle();
    }
    public MachineState refund(VendingCtx c) { c.balance = 0; return new Idle(); }
}
enum OrderStatus {                                                  // enum alternative for simple lifecycles
    CREATED, PAID, SHIPPED, DELIVERED, CANCELLED;
    private static final Map<OrderStatus, Set<OrderStatus>> NEXT = Map.of(
        CREATED, Set.of(PAID, CANCELLED), PAID, Set.of(SHIPPED, CANCELLED), SHIPPED, Set.of(DELIVERED),
        DELIVERED, Set.of(), CANCELLED, Set.of());
    OrderStatus moveTo(OrderStatus to) {
        if (!NEXT.get(this).contains(to)) throw new IllegalStateException(this + " -> " + to + " not allowed");
        return to;
    }
}
```

### Real-world example
Order, payment and booking lifecycles in every commerce system; TCP connection states; Spring Statemachine; workflow engines like Camunda and Temporal model the same idea at a larger scale.

### When to use / when not to
- **Use** when behaviour depends heavily on state and you see the same `switch (state)` in many methods.
- **Avoid** for two or three states with trivial behaviour: an enum with a transition check is enough.

### How to say it in the interview
"State moves state-specific behaviour into one class per state. The context delegates each action to its current state object, which performs or rejects it and returns the next state. That removes repeated switches and makes adding a state a new class. For simple lifecycles like order status I'd use an enum with an allowed-transitions map instead."

### Key points
- One class per state, context delegates
- States decide allowed actions and next state
- Replaces repeated `switch (state)`
- Enum + transition map for simple lifecycles

### Mistakes
- Letting the context change state from outside the state classes, so transitions are scattered again.
- Using full State classes for a trivial two-state flag.

### Follow-ups
- How do you persist a state machine? Store the state name (an enum column) and rebuild the state object on load; use optimistic locking so concurrent transitions don't overwrite each other.

## Template Method
id: template-method-pattern
level: Easy
time: 8
tags: template method, inheritance, hook methods, framework, algorithm skeleton
compile: yes
related: interfaces-vs-abstract-classes, strategy-pattern

### Quick
Template Method defines the **skeleton of an algorithm in a base class** (a `final` method calling steps in a fixed order) and lets subclasses fill in specific steps. Example: every data import does read → validate → transform → save; CSV and JSON importers only differ in "read". Spring's `JdbcTemplate` and `AbstractController` use the idea.

### Explanation
**The problem.** Several workflows share the same sequence with small differences. Copy-pasting the sequence into each class duplicates logic, and the copies drift apart: one importer forgets validation.

**The idea.** The base class owns the workflow in a `final` method so subclasses can't reorder or skip steps. Steps that vary are `abstract`; optional steps are **hooks** with a default (often empty) implementation that subclasses may override.

**Template Method vs Strategy.** Template Method uses **inheritance**: the subclass is the variation, fixed at compile time. Strategy uses **composition**: the variation is an injected object, swappable at runtime. Modern Java code often prefers Strategy (or passing lambdas, as `JdbcTemplate` does with `RowMapper`), but Template Method is still natural for framework base classes.

### Structure
```mermaid
classDiagram
    class DataImporter { <<abstract>> +importFile(String path) int #read(String path)* #isValid(row) bool #transform(row) #save(rows)* #afterImport(int count) }
    class CsvImporter { #read(String path) #save(rows) }
    class JsonImporter { #read(String path) #save(rows) }
    DataImporter <|-- CsvImporter
    DataImporter <|-- JsonImporter
```

### Code
```java
abstract class DataImporter {
    final int importFile(String path) {                            // the template: fixed order, can't be overridden
        List<Map<String, String>> rows = read(path);
        List<Map<String, String>> valid = new ArrayList<>();
        for (Map<String, String> r : rows) if (isValid(r)) valid.add(transform(r));
        save(valid);
        afterImport(valid.size());                                 // hook
        return valid.size();
    }
    protected abstract List<Map<String, String>> read(String path); // varies per format
    protected abstract void save(List<Map<String, String>> rows);
    protected boolean isValid(Map<String, String> row) { return row.containsKey("id"); }          // default step
    protected Map<String, String> transform(Map<String, String> row) { return row; }
    protected void afterImport(int count) { }                       // optional hook
}
final class CsvImporter extends DataImporter {
    final List<Map<String, String>> saved = new ArrayList<>();
    protected List<Map<String, String>> read(String path) { return List.of(Map.of("id", "1", "name", "a"), Map.of("name", "no-id")); }
    protected void save(List<Map<String, String>> rows) { saved.addAll(rows); }
}
```

### Real-world example
`java.io.InputStream.read(byte[])` is implemented on top of the abstract `read()`; `AbstractList` implements most of `List` on top of `get` and `size`; JUnit's lifecycle (`@BeforeEach`, test, `@AfterEach`) and Spring's `AbstractRoutingDataSource` follow the template idea.

### When to use / when not to
- **Use** when several classes share a fixed algorithm and differ in a few steps.
- **Avoid** when steps vary independently in many combinations (use Strategy), or when you'd need deep inheritance.

### How to say it in the interview
"Template Method fixes the algorithm's skeleton in a final method of an abstract class and lets subclasses implement the steps that vary, plus optional hook methods. It removes duplicated workflow code and guarantees steps aren't skipped. If I need to swap steps at runtime, I'd use Strategy instead, since Template Method is inheritance-based."

### Key points
- Final template method fixes the order
- Abstract steps vary, hooks are optional
- Inheritance-based (vs Strategy's composition)
- `AbstractList`, `InputStream`, JUnit lifecycle

### Mistakes
- Not making the template method `final`, so subclasses can break the sequence.
- Too many abstract steps, forcing subclasses to implement things they don't care about.

### Follow-ups
- Is `JdbcTemplate` a Template Method? It's named after the idea (fixed workflow: get connection, execute, map, close), but it varies the steps with callbacks (`RowMapper`), which is the composition flavour.

## Iterator
id: iterator-pattern
level: Easy
time: 7
tags: iterator, traversal, iterable, fail fast, encapsulation
compile: yes
related: composite-pattern, iterator-vs-listiterator

### Quick
Iterator gives a standard way to **walk through a collection without exposing how it's stored**. Java builds it in: implement `Iterable<T>` with an `iterator()` returning an `Iterator<T>` (`hasNext()`, `next()`), and your class works with the enhanced `for` loop and streams. Different iterators can offer different traversals (in-order, level-order) over the same structure.

### Explanation
**The problem.** A playlist might be stored in an array, a linked list or fetched page by page from a server. Callers that loop over it shouldn't need to know, and shouldn't be able to reach the internal array and corrupt it.

**The idea.** The collection hands out an iterator object that tracks the current position. The caller only uses `hasNext()` and `next()`. Several iterators can traverse the same collection independently.

Things to know in Java:
- **Fail-fast** iterators (`ArrayList`, `HashMap`) throw `ConcurrentModificationException` if the collection is structurally modified during iteration (except through the iterator's own `remove()`), detected via a `modCount` check.
- **Fail-safe / weakly consistent** iterators (`CopyOnWriteArrayList`, `ConcurrentHashMap`) don't throw; they iterate over a snapshot or tolerate concurrent changes.
- **Lazy iteration**: an iterator can produce elements on demand, for example paging through a database or API without loading everything.

### Structure
```mermaid
classDiagram
    class Iterable~T~ { <<interface>> +iterator() Iterator~T~ }
    class Iterator~T~ { <<interface>> +hasNext() boolean +next() T }
    class Playlist { -Song[] songs +iterator() Iterator~Song~ }
    class PlaylistIterator { -int index }
    Iterable <|.. Playlist
    Iterator <|.. PlaylistIterator
    Playlist ..> PlaylistIterator : creates
```

### Code
```java
final class Playlist implements Iterable<String> {
    private final String[] songs; private int size;
    Playlist(int capacity) { songs = new String[capacity]; }
    void add(String s) { if (size == songs.length) throw new IllegalStateException("full"); songs[size++] = s; }
    public Iterator<String> iterator() {
        return new Iterator<>() {
            private int i = 0;
            public boolean hasNext() { return i < size; }
            public String next() { if (!hasNext()) throw new NoSuchElementException(); return songs[i++]; }
        };
    }
}
final class PagedIterator<T> implements Iterator<T> {             // lazy: fetches the next page only when needed
    private final java.util.function.IntFunction<List<T>> fetchPage; private int page = 0; private Iterator<T> current = Collections.emptyIterator(); private boolean done;
    PagedIterator(java.util.function.IntFunction<List<T>> fetchPage) { this.fetchPage = fetchPage; }
    public boolean hasNext() {
        while (!current.hasNext() && !done) { List<T> p = fetchPage.apply(page++); if (p.isEmpty()) done = true; else current = p.iterator(); }
        return current.hasNext();
    }
    public T next() { if (!hasNext()) throw new NoSuchElementException(); return current.next(); }
}
```

### Real-world example
Every Java collection, `Scanner`, `ResultSet` (cursor-style), Spring Data's `Slice`/`Page` and streaming repository methods, and Kafka consumers polling batches.

### When to use / when not to
- **Use** when callers need to traverse your structure without seeing its internals, or when elements should be produced lazily.
- **Avoid** writing custom iterators when an existing collection or `Stream` already does the job.

### How to say it in the interview
"Iterator separates traversal from storage: the collection returns an iterator with hasNext and next, so callers loop without knowing the structure. In Java I'd implement Iterable to get for-each support. I'd also mention fail-fast iterators throwing ConcurrentModificationException versus the weakly consistent iterators of concurrent collections."

### Key points
- Traverse without exposing internals
- `Iterable` + `Iterator` = for-each support
- Fail-fast vs weakly consistent iterators
- Lazy iteration for paging

### Mistakes
- Removing elements from a list inside a for-each loop instead of using `iterator.remove()` or `removeIf`.
- `next()` that doesn't throw `NoSuchElementException` at the end.

### Follow-ups
- How does `ConcurrentModificationException` get detected? The iterator saves the collection's `modCount` and compares it on each `next()`.

## Mediator
id: mediator-pattern
level: Medium
time: 8
tags: mediator, coordination, decoupling, colleagues, chat room, air traffic control
compile: yes
related: observer-pattern, facade-pattern

### Quick
Mediator centralises communication between many objects so they **talk to the mediator instead of to each other**. Without it, N objects can have up to N×(N−1) direct links; with it, each object knows only the mediator. Examples: a chat room relaying messages between users, an air-traffic controller coordinating planes, a form whose fields enable or disable each other.

### Explanation
**The problem.** In a booking form, choosing a country changes the list of states, which enables a pincode field, which updates the delivery estimate, which toggles the "express" checkbox. If each widget calls the others directly, every widget depends on several others and the logic is spread out, so changes break things in surprising places.

**The idea.** Widgets (colleagues) notify the mediator: "country changed". The mediator holds the coordination rules and tells the right colleagues what to do. Colleagues become simple and reusable; the interaction logic lives in one place.

**Risk.** The mediator can grow into a god object. Keep one mediator per interaction context (one per form or room), not one for the whole app.

**Mediator vs Observer.** Observer is one-to-many broadcasting where the subject doesn't care who listens. Mediator is many-to-many coordination where the mediator knows the colleagues and decides who should react.

### Structure
```mermaid
classDiagram
    class ChatRoom { <<interface>> +join(User) +send(String from, String msg) }
    class GroupChat { -Map~String,User~ members }
    class User { -String name -ChatRoom room +say(String msg) +receive(String from, String msg) }
    ChatRoom <|.. GroupChat
    GroupChat o-- "*" User
    User --> ChatRoom : talks only to
```

### Code
```java
interface ChatRoom { void join(User u); void send(String from, String msg); }
final class User {
    private final String name; private final ChatRoom room; final List<String> inbox = new ArrayList<>();
    User(String name, ChatRoom room) { this.name = name; this.room = room; room.join(this); }
    String name() { return name; }
    void say(String msg) { room.send(name, msg); }                 // users never reference each other
    void receive(String from, String msg) { inbox.add(from + ": " + msg); }
}
final class GroupChat implements ChatRoom {
    private final Map<String, User> members = new LinkedHashMap<>(); private final Set<String> muted = new HashSet<>();
    public void join(User u) { members.put(u.name(), u); }
    void mute(String name) { muted.add(name); }
    public void send(String from, String msg) {
        if (muted.contains(from)) return;                           // coordination rules live in the mediator
        for (User u : members.values()) if (!u.name().equals(from)) u.receive(from, msg);
    }
}
```

### Real-world example
Spring MVC's `DispatcherServlet` mediates between handler mappings, controllers, view resolvers and exception resolvers. Message brokers and orchestration services (a saga orchestrator) play the mediator role between microservices.

### When to use / when not to
- **Use** when many objects interact in complex ways and direct references create a tangled web.
- **Avoid** when only two or three objects interact simply, or when the mediator would absorb all business logic.

### How to say it in the interview
"Mediator replaces many-to-many references with a hub: colleagues only talk to the mediator, and the coordination rules live in one place. A chat room or air traffic control is the classic example; DispatcherServlet and saga orchestrators are real ones. The risk is the mediator turning into a god class, so I keep one per interaction context."

### Key points
- Colleagues talk only to the mediator
- N×N links become N links
- Coordination rules centralised
- Watch for god-object mediators

### Mistakes
- One application-wide mediator that knows everything.
- Confusing it with Facade (one-way simplification) or Observer (broadcast).

### Follow-ups
- Saga orchestration vs choreography? Orchestration is a mediator (one coordinator tells each service what to do); choreography is closer to Observer (services react to each other's events).
