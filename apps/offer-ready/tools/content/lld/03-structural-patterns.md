title: Structural Patterns
blurb: Adapter, Decorator, Facade, Proxy, Composite, Bridge and Flyweight: composing objects into larger structures, with the problem each one solves.
group: Design Patterns

Structural patterns are about **how objects are wired together**: wrapping one object to change its interface (Adapter) or add behaviour (Decorator, Proxy), hiding a messy subsystem (Facade), treating trees uniformly (Composite), splitting two independent dimensions (Bridge) and sharing state to save memory (Flyweight). Most of them use composition: one object holds another and delegates to it.

## Adapter
id: adapter-pattern
level: Easy
time: 8
tags: adapter, wrapper, integration, structural, third party
compile: yes
related: facade-pattern

### Quick
Adapter converts the interface of an existing class into the interface your code expects, so two incompatible pieces work together without changing either. Typical use: wrapping a third-party SDK (`StripeClient.createCharge(...)`) behind your own `PaymentGateway.charge(...)` interface.

### Explanation
**The problem.** Your checkout code is written against `PaymentGateway.charge(orderId, amountInPaise)`. The vendor SDK you must use offers `PayPalApi.makePayment(PayPalRequest)` with amounts in dollars as `BigDecimal`. You can't change the SDK, and you don't want vendor types leaking into your business logic.

**The idea.** Write a class that implements *your* interface and internally calls the *other* one, translating parameters, units, exceptions and responses. Think of a travel plug adapter: neither the socket nor the plug changes.

Two forms:
- **Object adapter** (preferred): holds the adaptee as a field (composition).
- **Class adapter**: extends the adaptee and implements the target interface; less flexible, and Java's single inheritance limits it.

Adapters are also your **anti-corruption layer** in microservices: they stop another system's model from spreading through your domain.

### Structure
```mermaid
classDiagram
    class PaymentGateway { <<interface>> +charge(orderId, paise) String }
    class PayPalAdapter { -PayPalApi api +charge(orderId, paise) String }
    class PayPalApi { +makePayment(PayPalRequest) PayPalResponse }
    PaymentGateway <|.. PayPalAdapter
    PayPalAdapter o-- PayPalApi : adapts
    CheckoutService ..> PaymentGateway
```

### Code
```java
interface PaymentGateway { String charge(String orderId, long paise); }
record PayPalRequest(String reference, java.math.BigDecimal amountUsd) {}
record PayPalResponse(String txnId, boolean ok) {}
final class PayPalApi {                                         // third-party class we can't modify
    PayPalResponse makePayment(PayPalRequest r) { return new PayPalResponse("PP-" + r.reference(), true); }
}
final class PayPalAdapter implements PaymentGateway {
    private static final java.math.BigDecimal PAISE_PER_USD = new java.math.BigDecimal("8300");
    private final PayPalApi api;
    PayPalAdapter(PayPalApi api) { this.api = api; }
    public String charge(String orderId, long paise) {
        java.math.BigDecimal usd = java.math.BigDecimal.valueOf(paise).divide(PAISE_PER_USD, 2, java.math.RoundingMode.HALF_UP);
        PayPalResponse res = api.makePayment(new PayPalRequest(orderId, usd));   // translate request
        if (!res.ok()) throw new IllegalStateException("payment declined for " + orderId);   // translate errors
        return res.txnId();                                                        // translate response
    }
}
```

### Real-world example
`Arrays.asList()` adapts an array to `List`; `InputStreamReader` adapts a byte stream to a character `Reader`. Spring MVC's `HandlerAdapter` lets the dispatcher call very different handler types through one interface.

### When to use / when not to
- **Use** to integrate legacy code or third-party libraries behind your own interfaces.
- **Avoid** when you control both sides: just change one of them.

### How to say it in the interview
"Adapter makes an incompatible interface fit the one my code expects. I'd wrap each vendor SDK in an adapter implementing our PaymentGateway interface, translating units, errors and responses, so vendor types never leak into the domain and swapping vendors only touches the adapter."

### Key points
- Converts one interface to another
- Object adapter (composition) preferred
- Translates parameters, units, errors
- Anti-corruption layer for third-party models

### Mistakes
- Letting vendor exceptions or DTOs escape the adapter.
- Confusing Adapter (changes the interface) with Decorator (same interface, extra behaviour).

### Follow-ups
- Adapter vs Facade? An adapter makes one interface look like another existing interface; a facade defines a new, simpler interface over many classes.

## Decorator
id: decorator-pattern
level: Medium
time: 10
tags: decorator, wrapper, composition, cross-cutting, java io
compile: yes
related: proxy-pattern, composition-vs-inheritance

### Quick
Decorator **adds behaviour to an object by wrapping it** in another object that implements the same interface. Wrappers can be stacked in any order at runtime: `new GstPrice(new DiscountPrice(new BasePrice(500)))`. It avoids a subclass for every combination of features.

### Explanation
**The problem.** A coffee shop sells coffee with optional milk, sugar, caramel and extra shot. Subclassing gives `CoffeeWithMilk`, `CoffeeWithMilkAndSugar`, `CoffeeWithCaramelAndExtraShot`… a class explosion (2⁴ = 16 classes for 4 add-ons).

**The idea.** Every add-on is a class that implements `Beverage`, holds another `Beverage`, and adds to its result: `Milk.cost() = inner.cost() + 20`. You compose exactly the combination you need at runtime.

Rules of a decorator:
- Implements the **same interface** as the object it wraps, so callers can't tell the difference.
- Holds a reference to the wrapped object and **delegates**, adding behaviour before or after.
- Can be stacked; order may matter (discount before tax gives a different total than tax before discount).

It's also the standard way to add **cross-cutting concerns** like logging, caching, retries and metrics around a service without touching it.

### Structure
```mermaid
classDiagram
    class Beverage { <<interface>> +cost() long +description() String }
    class Espresso
    class AddOn { <<abstract>> #Beverage inner }
    class Milk
    class Caramel
    Beverage <|.. Espresso
    Beverage <|.. AddOn
    AddOn <|-- Milk
    AddOn <|-- Caramel
    AddOn o-- Beverage : wraps
```

### Code
```java
interface Beverage { long cost(); String description(); }
final class Espresso implements Beverage { public long cost() { return 120; } public String description() { return "Espresso"; } }
abstract class AddOn implements Beverage {
    protected final Beverage inner;
    AddOn(Beverage inner) { this.inner = Objects.requireNonNull(inner); }
}
final class Milk extends AddOn {
    Milk(Beverage b) { super(b); }
    public long cost() { return inner.cost() + 20; }
    public String description() { return inner.description() + ", milk"; }
}
final class Caramel extends AddOn {
    Caramel(Beverage b) { super(b); }
    public long cost() { return inner.cost() + 35; }
    public String description() { return inner.description() + ", caramel"; }
}
interface Repo { String find(String id); }
final class CachingRepo implements Repo {                         // cross-cutting decorator: caching
    private final Repo inner; private final Map<String, String> cache = new ConcurrentHashMap<>();
    CachingRepo(Repo inner) { this.inner = inner; }
    public String find(String id) { return cache.computeIfAbsent(id, inner::find); }
}
```

### Real-world example
Java I/O: `new BufferedReader(new InputStreamReader(new FileInputStream(f)))`; each layer adds buffering or decoding. `Collections.unmodifiableList(list)` and `synchronizedList(list)` decorate a list. Spring's `TransactionAwareDataSourceProxy` and Resilience4j's decorators (`Decorators.ofSupplier(...).withRetry(...)`) use the same idea.

### When to use / when not to
- **Use** for optional, combinable features or cross-cutting concerns added at runtime.
- **Avoid** when the layering would be confusingly deep, or when the behaviour isn't optional (just put it in the class).

### How to say it in the interview
"Decorator wraps an object in another object with the same interface and adds behaviour before or after delegating. It lets me combine features at runtime instead of creating a subclass per combination. Java I/O streams are the textbook example, and I use it for pricing add-ons or for caching and retry wrappers around a repository or client."

### Key points
- Same interface, wraps and delegates
- Stackable at runtime, order can matter
- Avoids subclass explosion
- Java I/O, `Collections.unmodifiableList`

### Mistakes
- A decorator that changes the interface (that's an adapter).
- Forgetting that wrapper order changes results.

### Follow-ups
- Decorator vs Proxy? Same structure. A decorator adds features the client asks for; a proxy controls access to the real object (lazy loading, security, remote calls) and often manages its lifecycle.

## Facade
id: facade-pattern
level: Easy
time: 7
tags: facade, simplify, subsystem, orchestration
compile: yes
related: adapter-pattern

### Quick
Facade gives a **simple, high-level interface over a complicated subsystem**. Instead of the caller coordinating inventory, payment, shipping and notification classes, it calls `orderFacade.placeOrder(cart)` and the facade runs the steps. The subsystem classes still exist and remain usable directly.

### Explanation
**The problem.** Placing an order requires: check stock, reserve items, calculate tax, charge the card, create a shipment, send an email. If every controller, batch job and API repeats that sequence, they all depend on six classes and their order of calls; a change in one step means editing every caller.

**The idea.** One class knows the sequence and exposes one method. Callers depend only on the facade. Think of a hotel concierge: you ask for a dinner reservation, and they deal with the restaurant, the taxi and the timing.

A facade **doesn't add new functionality**; it orchestrates existing pieces. In Spring applications, an application service (`OrderService`) that coordinates repositories and clients is effectively a facade.

### Structure
```mermaid
classDiagram
    class OrderFacade { +placeOrder(Cart) String }
    class Inventory { +reserve(items) }
    class PaymentService { +charge(amount) String }
    class Shipping { +createShipment(orderId) }
    class Notifier { +orderConfirmed(orderId) }
    OrderFacade --> Inventory
    OrderFacade --> PaymentService
    OrderFacade --> Shipping
    OrderFacade --> Notifier
    Controller ..> OrderFacade
```

### Code
```java
final class Inventory { void reserve(List<String> skus) { } void release(List<String> skus) { } }
final class PaymentService { String charge(long paise) { return "pay-1"; } }
final class Shipping { String createShipment(String orderId) { return "ship-" + orderId; } }
final class Notifier { void orderConfirmed(String orderId) { } }
final class OrderFacade {
    private final Inventory inventory; private final PaymentService payments; private final Shipping shipping; private final Notifier notifier;
    OrderFacade(Inventory i, PaymentService p, Shipping s, Notifier n) { inventory = i; payments = p; shipping = s; notifier = n; }
    String placeOrder(List<String> skus, long totalPaise) {
        String orderId = "ord-" + UUID.randomUUID();
        inventory.reserve(skus);
        try {
            payments.charge(totalPaise);
        } catch (RuntimeException e) {
            inventory.release(skus);                       // the facade owns the compensation logic too
            throw e;
        }
        shipping.createShipment(orderId);
        notifier.orderConfirmed(orderId);
        return orderId;
    }
}
```

### Real-world example
`javax.faces.context.FacesContext`, SLF4J (a facade over Logback, Log4j and others), and Spring's `JdbcTemplate`, which hides connection handling, statement creation, exception translation and cleanup behind one call.

### When to use / when not to
- **Use** to give clients a simple entry point into a complex set of classes.
- **Avoid** letting the facade grow into a god class with business rules that belong in the subsystem.

### How to say it in the interview
"Facade puts a simple interface in front of a complex subsystem. Callers call placeOrder and the facade sequences inventory, payment, shipping and notifications, including compensation if payment fails. It reduces coupling: clients depend on one class instead of six. JdbcTemplate and SLF4J are good real examples."

### Key points
- One simple entry point, orchestrates many classes
- No new functionality, just coordination
- Reduces client coupling
- SLF4J, `JdbcTemplate`

### Mistakes
- Hiding the subsystem completely so advanced callers can't reach it.
- Letting the facade accumulate business logic.

### Follow-ups
- Facade vs Mediator? A facade is a one-way simplified entry point; a mediator coordinates two-way communication between peers that would otherwise talk to each other.

## Proxy
id: proxy-pattern
level: Medium
time: 9
tags: proxy, lazy loading, access control, remote proxy, aop, dynamic proxy
compile: yes
related: spring-proxies-aop, decorator-pattern

### Quick
Proxy is a stand-in object with the **same interface as the real object** that controls access to it: creating it lazily (virtual proxy), checking permissions (protection proxy), calling it over the network (remote proxy), or caching and logging. Spring's `@Transactional`, `@Cacheable` and `@Async` all work through proxies.

### Explanation
**The problem.** Sometimes you shouldn't talk to the real object directly: it's expensive to create (a large image or a connection), it lives on another machine, or only some users may call it.

**The idea.** Give the client an object that looks exactly like the real one (same interface) but intercepts calls and decides when and whether to forward them.

Common kinds:
- **Virtual proxy**: creates the real object only on first use. Hibernate's lazy-loaded associations are proxies that fetch from the database when you first touch them (and throw `LazyInitializationException` if the session is closed).
- **Protection proxy**: checks permissions before forwarding.
- **Remote proxy**: hides network calls; a Feign client or gRPC stub looks like a local interface.
- **Smart proxy**: adds caching, counting, logging or transactions.

In Java, proxies can be hand-written, generated at runtime with **JDK dynamic proxies** (`java.lang.reflect.Proxy`, interface-based) or with **CGLIB/ByteBuddy** (subclass-based). Spring uses both.

### Structure
```mermaid
classDiagram
    class ReportService { <<interface>> +generate(String id) String }
    class RealReportService
    class SecuredReportProxy { -ReportService real -Set~String~ allowedUsers }
    ReportService <|.. RealReportService
    ReportService <|.. SecuredReportProxy
    SecuredReportProxy --> RealReportService : forwards
    Client ..> ReportService
```

### Code
```java
interface ReportService { String generate(String reportId, String user); }
final class RealReportService implements ReportService {
    RealReportService() { /* expensive: loads templates, opens connections */ }
    public String generate(String id, String user) { return "report " + id; }
}
final class LazySecuredReportProxy implements ReportService {
    private final Set<String> allowed; private volatile ReportService real;
    LazySecuredReportProxy(Set<String> allowed) { this.allowed = Set.copyOf(allowed); }
    public String generate(String id, String user) {
        if (!allowed.contains(user)) throw new SecurityException(user + " may not generate reports");   // protection
        ReportService r = real;
        if (r == null) { synchronized (this) { r = real; if (r == null) real = r = new RealReportService(); } }   // virtual
        return r.generate(id, user);
    }
}
final class TimingProxy {                                            // JDK dynamic proxy: one handler for any interface
    @SuppressWarnings("unchecked")
    static <T> T wrap(T target, Class<T> type) {
        return (T) java.lang.reflect.Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type}, (proxy, method, args) -> {
            long t0 = System.nanoTime();
            try { return method.invoke(target, args); }
            finally { System.out.println(method.getName() + " took " + (System.nanoTime() - t0) / 1000 + " µs"); }
        });
    }
}
```

### Real-world example
Spring AOP: when a bean has `@Transactional`, the container injects a proxy that opens a transaction, calls your method and commits or rolls back. That's why **self-invocation** (`this.otherTransactionalMethod()`) skips the transaction: the call never goes through the proxy. Hibernate lazy collections and Feign clients are proxies too.

### When to use / when not to
- **Use** for lazy creation, access control, remote access, or cross-cutting concerns around an object.
- **Avoid** stacking many proxies where debugging stack traces becomes painful.

### How to say it in the interview
"A proxy implements the same interface as the real object and controls access to it: lazy creation, permission checks, remote calls or transactions. Spring builds proxies for @Transactional and @Cacheable using JDK dynamic proxies or CGLIB, which is why calling a transactional method from inside the same class bypasses the transaction."

### Key points
- Same interface, controls access
- Virtual, protection, remote, smart proxies
- JDK dynamic proxy (interfaces) vs CGLIB (subclass)
- Spring AOP and self-invocation pitfall

### Mistakes
- Not knowing why self-invocation breaks `@Transactional`.
- Making the proxy and the real object have different interfaces.

### Follow-ups
- Why can't Spring proxy a `final` class with CGLIB? CGLIB works by subclassing, and final classes and methods can't be overridden.

## Composite
id: composite-pattern
level: Medium
time: 8
tags: composite, tree, recursive structure, part whole
compile: yes
related: iterator-pattern, lld-file-storage

### Quick
Composite lets you treat **individual objects and groups of objects the same way** through one interface. A `Folder` and a `File` both implement `FileSystemNode.size()`; a folder's size is the sum of its children's sizes, computed recursively. Use it for any tree: file systems, menus, org charts, UI components, nested product bundles.

### Explanation
**The problem.** A file system has files and folders; folders contain files and other folders. Code that computes total size or searches for a name would need `if (node instanceof Folder) … else …` everywhere, with manual recursion.

**The idea.** Define one interface for both. **Leaves** (files) implement it directly. **Composites** (folders) hold a list of children of the same interface type and implement operations by delegating to the children. The client calls `root.size()` and never checks types.

Design choices:
- Put `add/remove` only on the composite (safer: a file can't have children) or on the interface (more uniform: every node looks the same). Interviews usually prefer safety.
- Watch for cycles if nodes can be moved; a folder must not contain its own ancestor.

### Structure
```mermaid
classDiagram
    class Node { <<interface>> +name() String +size() long }
    class FileNode { -long bytes }
    class Folder { -List~Node~ children +add(Node) }
    Node <|.. FileNode
    Node <|.. Folder
    Folder o-- "*" Node : children
```

### Code
```java
interface FsNode { String name(); long size(); int count(); }
record FileNode(String name, long bytes) implements FsNode {
    public long size() { return bytes; }
    public int count() { return 1; }
}
final class Folder implements FsNode {
    private final String name; private final List<FsNode> children = new ArrayList<>();
    Folder(String name) { this.name = name; }
    Folder add(FsNode n) {
        if (n == this) throw new IllegalArgumentException("a folder cannot contain itself");
        children.add(n); return this;
    }
    public String name() { return name; }
    public long size() { long s = 0; for (FsNode c : children) s += c.size(); return s; }   // recursion through the interface
    public int count() { int n = 0; for (FsNode c : children) n += c.count(); return n; }
}
```

### Real-world example
Swing/AWT `Container` holds `Component`s and is itself a `Component`. JSON trees (`JsonNode` in Jackson), HTML DOM nodes and Spring Security's `CompositeFilter` follow the same shape.

### When to use / when not to
- **Use** for part–whole hierarchies where clients should treat leaves and groups uniformly.
- **Avoid** when the hierarchy is flat or leaves and groups need very different operations.

### How to say it in the interview
"Composite models a tree where leaves and groups share one interface. Operations on a group delegate recursively to its children, so the client calls size() on the root without caring what's inside. I'd use it for a file system, menus or nested product bundles, and I'd put add/remove on the composite only so leaves can't get children."

### Key points
- Uniform interface for leaf and composite
- Composite delegates recursively to children
- Part–whole trees: file systems, menus, DOM
- Safety vs transparency for child management

### Mistakes
- `instanceof` checks in client code, which defeats the pattern.
- Allowing cycles.

### Follow-ups
- How do you iterate a composite? A depth-first iterator using a stack, or a `Stream` built recursively.

## Bridge
id: bridge-pattern
level: Hard
time: 9
tags: bridge, abstraction implementation, two dimensions, decoupling
compile: yes
related: strategy-pattern, abstract-factory-pattern

### Quick
Bridge splits a class that varies along **two independent dimensions** into two hierarchies connected by composition: the *abstraction* (what you do) holds a reference to an *implementor* (how it's done). `Notification` types (alert, reminder) × channels (email, SMS) become 2 + 2 classes instead of 2 × 2 subclasses, and each side can grow independently.

### Explanation
**The problem.** You have shapes (circle, square) that can be drawn by different renderers (vector, raster). Inheritance gives `VectorCircle`, `RasterCircle`, `VectorSquare`, `RasterSquare`; adding triangles or a GPU renderer multiplies classes again. The two concerns are tangled in one hierarchy.

**The idea.** Keep two hierarchies:
- **Abstraction** (`Shape`, with subclasses `Circle`, `Square`): the high-level operations.
- **Implementor** (`Renderer`, with `VectorRenderer`, `RasterRenderer`): the low-level platform-specific operations.
The abstraction *has a* renderer and delegates to it. Any shape works with any renderer, chosen at runtime.

**Bridge vs Strategy.** Structurally similar. Strategy swaps one algorithm inside a single class; Bridge is a design decision to split a whole hierarchy into two so both can be extended independently. Mention this distinction; interviewers like it.

### Structure
```mermaid
classDiagram
    class Message { <<abstract>> #Sender sender +send(String to) }
    class AlertMessage
    class ReminderMessage
    class Sender { <<interface>> +deliver(String to, String text) }
    class EmailSender
    class SmsSender
    Message <|-- AlertMessage
    Message <|-- ReminderMessage
    Sender <|.. EmailSender
    Sender <|.. SmsSender
    Message o-- Sender : bridge
```

### Code
```java
interface Sender { String deliver(String to, String text); }           // implementor hierarchy: HOW
final class EmailSender implements Sender { public String deliver(String to, String t) { return "email " + to + ": " + t; } }
final class SmsSender implements Sender { public String deliver(String to, String t) { return "sms " + to + ": " + t; } }
abstract class Message {                                                // abstraction hierarchy: WHAT
    protected final Sender sender;
    protected Message(Sender sender) { this.sender = sender; }
    abstract String send(String to);
}
final class AlertMessage extends Message {
    private final String problem;
    AlertMessage(Sender s, String problem) { super(s); this.problem = problem; }
    String send(String to) { return sender.deliver(to, "ALERT: " + problem.toUpperCase()); }
}
final class ReminderMessage extends Message {
    private final String event;
    ReminderMessage(Sender s, String event) { super(s); this.event = event; }
    String send(String to) { return sender.deliver(to, "Reminder: " + event); }
}
```

### Real-world example
JDBC is a bridge: your code uses the `java.sql` abstraction (`Connection`, `Statement`), and each database vendor supplies the implementor (the driver). SLF4J's API with pluggable logging backends is similar.

### When to use / when not to
- **Use** when a class would otherwise need subclasses for every combination of two independent dimensions.
- **Avoid** when only one dimension varies: Strategy or plain polymorphism is simpler.

### How to say it in the interview
"Bridge separates an abstraction from its implementation so both hierarchies can vary independently. Instead of a subclass for every message type and channel combination, the message holds a sender and delegates delivery. It turns M × N classes into M + N. JDBC is a real example: the API is the abstraction and drivers are implementors."

### Key points
- Two independent dimensions → two hierarchies
- Abstraction has-a implementor
- M × N classes become M + N
- JDBC API and drivers

### Mistakes
- Using Bridge when only one dimension varies.
- Being unable to explain how it differs from Strategy.

### Follow-ups
- Bridge vs Adapter? Bridge is designed up front to let two sides vary; Adapter is applied afterwards to make existing incompatible classes work together.

## Flyweight
id: flyweight-pattern
level: Medium
time: 8
tags: flyweight, memory, intrinsic state, extrinsic state, sharing, cache
compile: yes
related: java-string-pool

### Quick
Flyweight saves memory when you have **huge numbers of similar objects** by sharing the parts that are identical. Split state into **intrinsic** (shared, immutable: a tree species' texture and colour) and **extrinsic** (unique per use: the tree's x/y position), keep one shared object per intrinsic combination in a factory/cache, and pass extrinsic state in when needed.

### Explanation
**The problem.** A map renders 1,000,000 trees. If each `Tree` object stores its species name, a 2 MB texture and colour, memory explodes, even though there are only 10 species.

**The idea.** Store each species once in a shared `TreeType` object (intrinsic state). Each tree on the map is a tiny object holding only its coordinates and a reference to its type, or even just coordinates in an array with the type passed in at draw time.

Requirements:
- Intrinsic state must be **immutable**, because many users share it.
- A **factory** returns the existing flyweight for a key or creates it once (`computeIfAbsent`).
- The saving only matters at scale; for a few hundred objects it adds complexity for nothing.

### Structure
```mermaid
classDiagram
    class TreeType { -String species -String color -byte[] texture +draw(x, y) }
    class TreeTypeFactory { -Map~String,TreeType~ cache +get(species, color) TreeType }
    class Tree { -int x -int y -TreeType type +draw() }
    TreeTypeFactory o-- TreeType : caches
    Tree --> TreeType : shares
    Forest o-- "*" Tree
```

### Code
```java
record TreeType(String species, String color) {                       // intrinsic, immutable, shared
    String draw(int x, int y) { return species + "@" + x + "," + y; }
}
final class TreeTypeFactory {
    private final Map<String, TreeType> cache = new ConcurrentHashMap<>();
    TreeType get(String species, String color) { return cache.computeIfAbsent(species + "|" + color, k -> new TreeType(species, color)); }
    int distinctTypes() { return cache.size(); }
}
record Tree(int x, int y, TreeType type) {                              // extrinsic state is tiny
    String draw() { return type.draw(x, y); }
}
final class Forest {
    private final List<Tree> trees = new ArrayList<>(); private final TreeTypeFactory types = new TreeTypeFactory();
    void plant(int x, int y, String species, String color) { trees.add(new Tree(x, y, types.get(species, color))); }
    int typesInMemory() { return types.distinctTypes(); }
}
```

### Real-world example
`Integer.valueOf(n)` caches values from -128 to 127; `Boolean.TRUE`, enum constants and the **String pool** (`"abc"` literals and `intern()`) are flyweights. Text editors share glyph objects per character and font.

### When to use / when not to
- **Use** when you have very many objects whose state is mostly shared and immutable.
- **Avoid** when object counts are small or shared state is mutable.

### How to say it in the interview
"Flyweight shares the immutable, common part of many objects. I split state into intrinsic, which is shared and cached by a factory, and extrinsic, which each use supplies. Integer.valueOf's cache and the String pool are JDK examples. It only pays off with very large numbers of objects."

### Key points
- Intrinsic (shared, immutable) vs extrinsic (per use) state
- Factory caches one flyweight per key
- `Integer.valueOf`, String pool, enums
- Worth it only at large scale

### Mistakes
- Sharing mutable state, so one user's change affects all.
- Applying it to small collections.

### Follow-ups
- Why does `Integer a = 127, b = 127; a == b` print true but 128 prints false? Values from -128 to 127 come from the `Integer` cache (same object); 128 creates new objects, and `==` compares references.
