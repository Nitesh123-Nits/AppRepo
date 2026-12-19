title: Structural Patterns
blurb: Adapter, Decorator, Facade, Proxy, Composite, Bridge and Flyweight: composing objects into larger structures.
group: Design Patterns

## Adapter
id: adapter-pattern
level: Easy
time: 6
tags: adapter, wrapper, integration, structural
compile: yes
related: facade-pattern

### Quick
Converts one interface into another that clients expect, so incompatible classes work together. Typical for integrating third-party SDKs or legacy code behind your own domain interface.

### When to use
You own the client-facing interface and must plug in an external/legacy implementation with a different API.

### When not to use
You control both sides; just change the interface.

### Real world
`Arrays.asList`, `InputStreamReader` (bytes → chars), Spring MVC `HandlerAdapter`, anti-corruption layers in DDD.

### Code
```java
interface PaymentProcessor { String charge(long amountMinor, String currency); }
final class LegacyPayClient { String makePayment(double rupees) { return "LP-" + rupees; } }   // can't change

final class LegacyPayAdapter implements PaymentProcessor {
    private final LegacyPayClient client;
    LegacyPayAdapter(LegacyPayClient client) { this.client = client; }
    public String charge(long amountMinor, String currency) {
        if (!"INR".equals(currency)) throw new IllegalArgumentException("LegacyPay supports INR only");
        return client.makePayment(amountMinor / 100.0);
    }
}
```

### Key points
- Interface translation
- Isolates vendor APIs from the domain
- Object adapter (composition) preferred

### Follow-ups
- Adapter vs Facade vs Decorator: translate an interface vs simplify a subsystem vs add behaviour with the same interface.

## Decorator
id: decorator-pattern
level: Medium
time: 7
tags: decorator, wrapper, composition, cross-cutting
compile: yes
related: proxy-pattern, composition-vs-inheritance

### Quick
Adds responsibilities to an object dynamically by wrapping it in objects with the **same interface**, stacking behaviours (logging, caching, retries, compression) without subclass explosion.

### When to use
Optional, combinable features on a core component; you want to add/remove them at runtime or per configuration.

### When not to use
Order-sensitive stacks become hard to reason about; deep stacks complicate debugging. For framework-wide concerns, AOP may be simpler.

### Real world
`java.io` streams (`new BufferedInputStream(new GZIPInputStream(in))`), `Collections.unmodifiableList`, Spring's `TransactionAwareDataSourceProxy`, Resilience4j decorators.

### Code
```java
interface PriceService { long price(String sku); }
final class DbPriceService implements PriceService { public long price(String sku) { return 999; } }

final class CachingPriceService implements PriceService {
    private final PriceService inner; private final Map<String, Long> cache = new ConcurrentHashMap<>();
    CachingPriceService(PriceService inner) { this.inner = inner; }
    public long price(String sku) { return cache.computeIfAbsent(sku, inner::price); }
}
final class LoggingPriceService implements PriceService {
    private final PriceService inner;
    LoggingPriceService(PriceService inner) { this.inner = inner; }
    public long price(String sku) { long p = inner.price(sku); System.out.println(sku + " -> " + p); return p; }
}
// new LoggingPriceService(new CachingPriceService(new DbPriceService()))
```

### Key points
- Same interface, wraps another instance
- Stackable, runtime-composable
- Avoids subclass explosion

### Follow-ups
- Decorator vs Proxy? (Structurally identical; decorator adds features, proxy controls access/lifecycle.)

## Facade
id: facade-pattern
level: Easy
time: 5
tags: facade, simplify, subsystem
compile: yes
related: adapter-pattern

### Quick
Provides one simple interface over a complex subsystem so clients don't orchestrate many classes themselves.

### When to use
A use case touches several components in a fixed sequence (checkout = inventory + pricing + payment + notification), or you want to hide a messy library.

### When not to use
The facade grows into a god class; clients genuinely need fine-grained control.

### Real world
`SLF4J` over logging backends, Spring's `JdbcTemplate` over JDBC boilerplate, application services in layered architecture.

### Code
```java
final class CheckoutFacade {
    private final Inventory inventory; private final Payments payments; private final Mailer mailer;
    CheckoutFacade(Inventory i, Payments p, Mailer m) { inventory = i; payments = p; mailer = m; }
    String checkout(String user, String sku, long amount) {
        inventory.reserve(sku);
        String txn = payments.charge(user, amount);
        mailer.send(user, "Order confirmed " + txn);
        return txn;
    }
}
interface Inventory { void reserve(String sku); }
interface Payments { String charge(String user, long amount); }
interface Mailer { void send(String to, String body); }
```

### Key points
- Simplified entry point
- Clients decoupled from subsystem details
- Doesn't prevent direct access when needed

### Follow-ups
- How is a facade different from an API gateway? (Same idea at the code level vs network edge.)

## Proxy
id: proxy-pattern
level: Medium
time: 7
tags: proxy, lazy loading, access control, remote proxy, aop
compile: yes
related: spring-proxies-aop, decorator-pattern

### Quick
A stand-in object with the same interface that **controls access** to the real one: lazy initialisation (virtual proxy), permission checks (protection proxy), remote calls (remote proxy), caching, or instrumentation.

### When to use
Expensive objects should be created on demand, access must be checked, or calls need interception transparently.

### When not to use
The indirection adds latency or confusion without a real need (e.g. hiding remote calls so well that callers forget they're slow and can fail).

### Real world
Spring AOP proxies (`@Transactional`), Hibernate lazy-loading proxies, gRPC/Feign client stubs, `java.lang.reflect.Proxy`.

### Code
```java
interface ImageStore { byte[] load(String id); }
final class S3ImageStore implements ImageStore { public byte[] load(String id) { return new byte[1024]; } }

final class AuthorizedImageStore implements ImageStore {          // protection proxy
    private final ImageStore real; private final Predicate<String> canRead;
    AuthorizedImageStore(ImageStore real, Predicate<String> canRead) { this.real = real; this.canRead = canRead; }
    public byte[] load(String id) {
        if (!canRead.test(id)) throw new SecurityException("forbidden " + id);
        return real.load(id);
    }
}
```

### Key points
- Same interface, controls access
- Virtual, protection, remote, caching proxies
- Basis of Spring AOP

### Follow-ups
- Why does `@Transactional` not work on self-invocation? (Call bypasses the proxy.)

## Composite
id: composite-pattern
level: Medium
time: 6
tags: composite, tree, recursive structure
compile: yes
related: iterator-pattern

### Quick
Composes objects into tree structures and lets clients treat individual objects (leaves) and groups (composites) uniformly through one interface.

### When to use
Part-whole hierarchies: file systems, UI component trees, org charts, nested menus, pricing bundles, expression trees.

### When not to use
The hierarchy is flat or leaves and groups need very different APIs.

### Real world
`java.awt.Container`, JSON tree nodes (Jackson `JsonNode`), Spring Security's composite `AuthorizationManager`s.

### Code
```java
sealed interface FsNode permits FileNode, DirNode { long size(); }
record FileNode(String name, long bytes) implements FsNode { public long size() { return bytes; } }
record DirNode(String name, List<FsNode> children) implements FsNode {
    public long size() { return children.stream().mapToLong(FsNode::size).sum(); }   // recursion over the tree
}
```

### Key points
- Uniform interface for leaves and groups
- Recursive operations
- Natural fit for trees

### Follow-ups
- Where do you put `add/remove`: on the component interface (transparency) or only on composites (safety)?

## Bridge
id: bridge-pattern
level: Hard
time: 6
tags: bridge, abstraction implementation, two dimensions
compile: yes
related: strategy-pattern, abstract-factory-pattern

### Quick
Splits a class that varies in **two independent dimensions** into two hierarchies, an abstraction and an implementation, connected by composition, so you don't need a subclass for every combination (n × m → n + m).

### When to use
E.g. notification *type* (alert, reminder, marketing) × *channel* (email, SMS, push); shapes × renderers; remote controls × devices.

### When not to use
Only one dimension varies (just use strategy/polymorphism).

### Real world
JDBC (`DriverManager`/API as abstraction, vendor drivers as implementation), SLF4J API vs bindings.

### Code
```java
interface Channel { void deliver(String to, String text); }                    // implementation side
final class Sms implements Channel { public void deliver(String to, String t) { System.out.println("SMS " + to + ": " + t); } }
final class Email implements Channel { public void deliver(String to, String t) { System.out.println("EMAIL " + to + ": " + t); } }

abstract class Notification {                                                   // abstraction side
    protected final Channel channel;
    Notification(Channel channel) { this.channel = channel; }
    abstract void send(String to);
}
final class OtpNotification extends Notification {
    private final String otp;
    OtpNotification(Channel c, String otp) { super(c); this.otp = otp; }
    void send(String to) { channel.deliver(to, "Your OTP is " + otp); }
}
```

### Key points
- Two orthogonal dimensions
- Composition between hierarchies
- n + m classes instead of n × m

### Follow-ups
- Bridge vs Strategy? (Structurally similar; bridge is about decoupling a whole hierarchy from its implementation, designed up front.)

## Flyweight
id: flyweight-pattern
level: Medium
time: 5
tags: flyweight, memory, intrinsic state, sharing
compile: yes

### Quick
Shares common, immutable (**intrinsic**) state among many fine-grained objects to save memory, passing the varying (**extrinsic**) state in from outside.

### When to use
Huge numbers of similar objects: characters in an editor, map tiles, game particles, chess pieces on many boards, repeated currency/metadata objects.

### When not to use
Few objects, or the shared state isn't truly immutable.

### Real world
`Integer.valueOf` cache (-128..127), `String` interning, `Boolean.TRUE`, enum constants.

### Code
```java
record Glyph(char ch, String font, int size) {}                    // intrinsic, shared

final class GlyphFactory {
    private final Map<Glyph, Glyph> pool = new HashMap<>();
    Glyph get(char ch, String font, int size) { return pool.computeIfAbsent(new Glyph(ch, font, size), g -> g); }
    int distinct() { return pool.size(); }
}
record PlacedGlyph(Glyph glyph, int row, int col) {}               // extrinsic position kept per use
```

### Key points
- Intrinsic vs extrinsic state
- Factory/pool to share instances
- Immutability required

### Follow-ups
- How does the Integer cache affect `==` comparisons? ([[java-pass-by-value]])
