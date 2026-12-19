title: Behavioral Patterns
blurb: Strategy, Observer, Chain of Responsibility, Command, State, Template Method, Iterator and Mediator.
group: Design Patterns

## Strategy
id: strategy-pattern
level: Easy
time: 7
tags: strategy, polymorphism, algorithm selection, open closed
compile: yes
related: solid-principles, factory-method-pattern, state-pattern

### Quick
Encapsulates interchangeable algorithms behind one interface and lets the client choose one at runtime, replacing growing `if/switch` blocks.

### When to use
Several ways to do one thing: pricing, discount, routing, parking-spot allocation, payment methods, retry policies.

### When not to use
Only one algorithm, or variations are tiny (a parameter is enough).

### Real world
`Comparator`, `java.util.concurrent.RejectedExecutionHandler`, Spring's `PasswordEncoder`, Resilience4j policies.

### Code
```java
interface FareStrategy { long fare(double km, int minutes); }
final class StandardFare implements FareStrategy { public long fare(double km, int min) { return Math.round(50 + km * 12 + min * 1.5); } }
final class SurgeFare implements FareStrategy {
    private final FareStrategy base; private final double multiplier;
    SurgeFare(FareStrategy base, double multiplier) { this.base = base; this.multiplier = multiplier; }
    public long fare(double km, int min) { return Math.round(base.fare(km, min) * multiplier); }
}
final class TripPricer {
    private final FareStrategy strategy;
    TripPricer(FareStrategy strategy) { this.strategy = strategy; }
    long price(double km, int minutes) { return strategy.fare(km, minutes); }
}
```

### Key points
- Family of interchangeable algorithms
- Selected at runtime, injected
- Removes conditionals (OCP)

### Follow-ups
- Strategy vs State: the client picks a strategy; a state object changes itself as the context transitions.

## Observer
id: observer-pattern
level: Easy
time: 7
tags: observer, publish subscribe, events, listeners
compile: yes
related: mediator-pattern, event-driven-architecture, lld-pub-sub-system

### Quick
A subject maintains a list of observers and notifies them of state changes, decoupling the source of events from the reactions.

### When to use
One change triggers several independent reactions (order placed → email, analytics, loyalty points); UI listeners; domain events inside a service.

### When not to use
Ordering, error handling and transactions across observers matter a lot; long chains of observers make flows hard to trace. Across services use a broker instead.

### Real world
Spring `ApplicationEventPublisher` + `@EventListener`, `java.beans.PropertyChangeListener`, reactive streams, Kafka at the system level.

### Code
```java
interface OrderListener { void onPlaced(String orderId); }
final class OrderEvents {
    private final List<OrderListener> listeners = new CopyOnWriteArrayList<>();   // safe iteration while (un)subscribing
    void subscribe(OrderListener l) { listeners.add(l); }
    void placed(String orderId) {
        for (OrderListener l : listeners) {
            try { l.onPlaced(orderId); } catch (RuntimeException e) { System.err.println("listener failed: " + e); }
        }
    }
}
```

### Key points
- Subject/observer decoupling
- Thread-safe listener list
- Isolate listener failures
- Sync vs async notification

### Follow-ups
- What happens if a listener is slow? (Blocks the publisher; use async executors or a queue.)

## Chain of Responsibility
id: chain-of-responsibility-pattern
level: Medium
time: 7
tags: chain of responsibility, pipeline, handlers, filters
compile: yes
related: spring-security-filter-chain, command-pattern

### Quick
Passes a request along a chain of handlers; each handler processes it, passes it on, or stops the chain. Senders don't know which handler will act.

### When to use
Request pipelines: validation steps, auth → rate limit → logging filters, approval workflows (manager → director → CFO by amount), ATM cash dispensing by denomination.

### When not to use
Every request must be processed by a specific known handler; long chains with silent drops are hard to debug.

### Real world
Servlet `FilterChain`, Spring Security filter chain, Netty `ChannelPipeline`, logging appenders.

### Code
```java
interface Approver { boolean approve(long amount); }
final class Limit implements Approver {
    private final String role; private final long max; private final Approver next;
    Limit(String role, long max, Approver next) { this.role = role; this.max = max; this.next = next; }
    public boolean approve(long amount) {
        if (amount <= max) { System.out.println(role + " approved " + amount); return true; }
        return next != null && next.approve(amount);
    }
}
// Approver chain = new Limit("manager", 10_000, new Limit("director", 100_000, new Limit("cfo", 1_000_000, null)));
```

### Key points
- Ordered handlers, each may stop or forward
- Sender decoupled from receiver
- Explicit end-of-chain behaviour

### Follow-ups
- Design the cash dispenser of an ATM with this pattern ([[lld-atm-machine]]).

## Command
id: command-pattern
level: Medium
time: 6
tags: command, undo, queue, action object
compile: yes
related: chain-of-responsibility-pattern

### Quick
Turns a request into an object containing everything needed to execute it, enabling queuing, logging, retrying, scheduling and **undo**.

### When to use
Undo/redo (editors), job queues, macro recording, transactional scripts, remote-control buttons, saga steps with compensations.

### When not to use
Simple direct method calls with no need to store or replay them.

### Real world
`Runnable`/`Callable` submitted to executors, Kafka messages as commands, CQRS command handlers, Git commits (conceptually).

### Code
```java
interface Command { void execute(); void undo(); }
final class TextEditor { final StringBuilder text = new StringBuilder(); }
final class Append implements Command {
    private final TextEditor ed; private final String s;
    Append(TextEditor ed, String s) { this.ed = ed; this.s = s; }
    public void execute() { ed.text.append(s); }
    public void undo() { ed.text.setLength(ed.text.length() - s.length()); }
}
final class History {
    private final Deque<Command> done = new ArrayDeque<>(), undone = new ArrayDeque<>();
    void run(Command c) { c.execute(); done.push(c); undone.clear(); }
    void undo() { if (!done.isEmpty()) { Command c = done.pop(); c.undo(); undone.push(c); } }
    void redo() { if (!undone.isEmpty()) { Command c = undone.pop(); c.execute(); done.push(c); } }
}
```

### Key points
- Request as an object
- Undo/redo stacks
- Queue, log, retry, schedule

### Follow-ups
- How would you persist commands for crash recovery? (Write-ahead log of serialised commands.)

## State
id: state-pattern
level: Medium
time: 8
tags: state, state machine, transitions, vending machine
compile: yes
related: strategy-pattern, uml-diagrams, lld-vending-machine

### Quick
Lets an object change its behaviour when its internal state changes by delegating to state objects; each state handles events and decides the next state. Replaces sprawling `switch (state)` logic.

### When to use
Clear lifecycle with state-dependent behaviour: vending machine, order, elevator, traffic light, document approval, TCP connection.

### When not to use
Few states with trivial transitions: an enum with a transition table is simpler.

### Real world
Order/payment status machines, Spring State Machine, workflow engines.

### Code
```java
final class Vending {
    interface State { State insertCoin(Vending v, int amount); State select(Vending v, int price); }
    int balance;
    private State state = new Idle();
    void insert(int amount) { state = state.insertCoin(this, amount); }
    void select(int price) { state = state.select(this, price); }

    static final class Idle implements State {
        public State insertCoin(Vending v, int a) { v.balance += a; return new HasMoney(); }
        public State select(Vending v, int p) { System.out.println("Insert coins first"); return this; }
    }
    static final class HasMoney implements State {
        public State insertCoin(Vending v, int a) { v.balance += a; return this; }
        public State select(Vending v, int p) {
            if (v.balance < p) { System.out.println("Need " + (p - v.balance) + " more"); return this; }
            v.balance -= p; System.out.println("Dispensed, change " + v.balance); v.balance = 0;
            return new Idle();
        }
    }
}
```

### Key points
- Behaviour per state object
- Transitions returned/owned by states
- Invalid actions handled explicitly per state

### Follow-ups
- How would you persist the state of an order and enforce valid transitions in the DB?

## Template Method
id: template-method-pattern
level: Easy
time: 5
tags: template method, inheritance, hook methods
compile: yes
related: interfaces-vs-abstract-classes, strategy-pattern

### Quick
An abstract class defines the skeleton of an algorithm in a `final` method and lets subclasses fill in specific steps (and optional hooks), keeping the overall order fixed.

### When to use
Several variants share the same workflow with different steps: data import (read → validate → transform → save), report generation, game turns.

### When not to use
Variation is better expressed by composition (pass strategies in); inheritance couples subclasses to the base.

### Real world
`AbstractList`, Spring `JdbcTemplate`/`RestTemplate` callbacks (a composition-flavoured variant), `HttpServlet.service()` dispatching to `doGet/doPost`.

### Code
```java
abstract class Importer {
    final int run(List<String> rows) {                   // the template
        int saved = 0;
        for (String r : rows) {
            if (!valid(r)) continue;
            save(transform(r));
            saved++;
        }
        afterImport(saved);
        return saved;
    }
    protected abstract boolean valid(String row);
    protected abstract String transform(String row);
    protected abstract void save(String record);
    protected void afterImport(int count) {}             // hook
}
```

### Key points
- Fixed skeleton, variable steps
- final template method
- Hooks for optional steps

### Follow-ups
- Rewrite it with composition (pass `Predicate`/`Function`/`Consumer`): which do you prefer and why?

## Iterator
id: iterator-pattern
level: Easy
time: 5
tags: iterator, traversal, iterable
compile: yes
related: composite-pattern, iterator-vs-listiterator

### Quick
Provides a way to traverse a collection without exposing its internal structure. Implement `Iterable<T>` so your type works with for-each and streams.

### When to use
Custom data structures, paginated remote results exposed as a lazy sequence, tree traversals.

### When not to use
Callers need random access or the structure is already a standard collection.

### Real world
`java.util.Iterator`, JDBC `ResultSet`, Spring Data `Stream`/`Slice`, Kafka consumer poll loops.

### Code
```java
final class Range implements Iterable<Integer> {
    private final int from, to;
    Range(int from, int to) { this.from = from; this.to = to; }
    public Iterator<Integer> iterator() {
        return new Iterator<>() {
            private int next = from;
            public boolean hasNext() { return next < to; }
            public Integer next() { if (!hasNext()) throw new NoSuchElementException(); return next++; }
        };
    }
}
```

### Key points
- Encapsulated traversal
- Iterable enables for-each
- Lazy iteration over remote/paged data

### Follow-ups
- Implement a BST iterator with `O(h)` memory (stack-based in-order).

## Mediator
id: mediator-pattern
level: Medium
time: 6
tags: mediator, coordination, decoupling, colleagues
compile: yes
related: observer-pattern

### Quick
Centralises complex communication between objects in a mediator, so colleagues don't reference each other directly (many-to-many becomes many-to-one).

### When to use
Several components interact in tangled ways: chat rooms, air-traffic control, UI dialogs where fields enable/disable each other, an elevator dispatcher coordinating cars.

### When not to use
The mediator turns into a god object holding all logic.

### Real world
Spring MVC `DispatcherServlet` (coordinates handlers, views, resolvers), message brokers at the system level, MediatR-style in-process command buses.

### Code
```java
interface ChatRoom { void post(String from, String msg); void join(Member m); }
final class Member {
    final String name; private final ChatRoom room;
    Member(String name, ChatRoom room) { this.name = name; this.room = room; room.join(this); }
    void say(String msg) { room.post(name, msg); }
    void receive(String from, String msg) { System.out.println(name + " <- " + from + ": " + msg); }
}
final class SimpleRoom implements ChatRoom {
    private final List<Member> members = new ArrayList<>();
    public void join(Member m) { members.add(m); }
    public void post(String from, String msg) { for (Member m : members) if (!m.name.equals(from)) m.receive(from, msg); }
}
```

### Key points
- Colleagues talk only to the mediator
- Reduces coupling between peers
- Watch for god-object growth

### Follow-ups
- Mediator vs Observer? (Mediator coordinates two-way interactions; observer broadcasts one-way notifications.)
