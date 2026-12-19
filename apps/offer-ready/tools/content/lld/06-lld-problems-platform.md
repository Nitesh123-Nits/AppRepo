title: LLD Problems: Platforms, Games and Infrastructure
blurb: Vending machine, notification service, rate limiter, logger, chess, snake and ladder, URL shortener, file storage, task scheduler, pub/sub, meeting rooms, inventory and wallet, each answered with the full LLD framework.
group: Machine Coding Problems

> [!NOTE] Same structure as every LLD answer in this app: clarify → requirements → use cases → entities → relationships → class diagram → patterns with reasons → main flow → code → concurrency → edge cases → extensibility → how to present it. See [[lld-framework]].

## Design a Vending Machine
id: lld-vending-machine
level: Medium
time: 40
type: design
tags: lld, vending machine, state pattern, inventory, change, coins
compile: yes
related: state-pattern, lld-atm-machine

### Quick
The vending machine is the textbook **State pattern** problem. The machine (context) delegates every action (insert coin, select product, cancel, dispense) to its current **state object**: `Idle`, `HasMoney`, `Dispensing`, `SoldOut`. Each state allows some actions and rejects others, and decides the next state. An `Inventory` tracks products per slot, and a change calculator returns coins greedily from the coins available.

### Problem
Design a vending machine that sells snacks from slots. Users insert coins/notes, select a slot, receive the product and change, or cancel for a refund. An operator restocks products and coins.

### Clarifying questions
- Payment types? *Coins and notes of fixed denominations; card later.*
- Does it give change? *Yes, from the coins inside; if exact change isn't possible, refund.*
- One product per transaction? *Yes.*
- Admin operations? *Restock products, collect cash.*

### Requirements
**Functional**
- Insert money (accumulates balance); select product; dispense product and change.
- Cancel and refund at any time before dispensing.
- Reject selection when sold out or balance insufficient.
- Operator restocks.

**Non-functional**
- Illegal actions in a state are rejected clearly (no dispensing without payment).
- Adding a payment method or state shouldn't require rewriting the others.

### Use cases
| Actor | Use case |
|---|---|
| Customer | Insert coin, select item, cancel |
| Operator | Restock products and coins, collect cash |

### Entities
| Class | Responsibility |
|---|---|
| `VendingMachine` | Context: balance, current state, inventory, coin box |
| `MachineState` | Interface: insert, select, cancel |
| `IdleState`, `HasMoneyState`, `SoldOutState` | Allowed behaviour per state |
| `Inventory` | Slot → product (price, quantity) |
| `Coin` | Enum of denominations |
| `ChangeMaker` | Computes change from available coins |

### Relationships
- `VendingMachine` **has a** current `MachineState` (association, swapped at runtime).
- Concrete states **implement** `MachineState`.
- `VendingMachine` **is composed of** its `Inventory` and coin box.

### Class diagram
```mermaid
classDiagram
    class VendingMachine { -MachineState state -int balance -Inventory inventory -Map~Coin,Integer~ coins +insert(Coin) +select(String slot) Result +cancel() List~Coin~ }
    class MachineState { <<interface>> +insert(VendingMachine, Coin) +select(VendingMachine, String) Result +cancel(VendingMachine) List~Coin~ }
    class IdleState
    class HasMoneyState
    class SoldOutState
    class Inventory { -Map~String,Slot~ slots +price(slot) int +available(slot) boolean +take(slot) +isEmpty() boolean }
    class Coin { <<enumeration>> ONE FIVE TEN TWENTY }
    VendingMachine --> MachineState
    MachineState <|.. IdleState
    MachineState <|.. HasMoneyState
    MachineState <|.. SoldOutState
    VendingMachine *-- Inventory
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **State** | `MachineState` implementations | Every action's behaviour depends on the state. Without it, each method has a `switch (state)` covering every state, and adding a state (maintenance) means editing all of them. |
| **Strategy** (extension) | Change-making / payment | Different change algorithms or payment methods (card, UPI) plug in. |
| **Singleton per machine** (via construction) | One context per physical machine | Not a global singleton; one object per device. |

### Main flow
```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> HasMoney : insert coin
    HasMoney --> HasMoney : insert coin
    HasMoney --> Idle : select (dispense + change)
    HasMoney --> Idle : cancel (refund)
    Idle --> SoldOut : inventory empty
    SoldOut --> Idle : restock
```

### Code
```java
enum Coin { ONE(1), FIVE(5), TEN(10), TWENTY(20); final int value; Coin(int v) { value = v; } }
record Result(String product, List<Coin> change) {}
final class Inventory {
    private final Map<String, int[]> slots = new HashMap<>();             // slot -> {price, qty}
    void load(String slot, int price, int qty) { slots.merge(slot, new int[]{price, qty}, (a, b) -> new int[]{b[0], a[1] + b[1]}); }
    int price(String slot) { int[] s = slots.get(slot); if (s == null) throw new IllegalArgumentException("no slot " + slot); return s[0]; }
    boolean available(String slot) { int[] s = slots.get(slot); return s != null && s[1] > 0; }
    void take(String slot) { slots.get(slot)[1]--; }
    boolean isEmpty() { return slots.values().stream().allMatch(s -> s[1] == 0); }
}
interface MachineState {
    void insert(VendingMachine m, Coin c);
    Result select(VendingMachine m, String slot);
    List<Coin> cancel(VendingMachine m);
}
final class IdleState implements MachineState {
    public void insert(VendingMachine m, Coin c) { m.addBalance(c); m.setState(new HasMoneyState()); }
    public Result select(VendingMachine m, String s) { throw new IllegalStateException("insert money first"); }
    public List<Coin> cancel(VendingMachine m) { return List.of(); }
}
final class HasMoneyState implements MachineState {
    public void insert(VendingMachine m, Coin c) { m.addBalance(c); }
    public Result select(VendingMachine m, String slot) {
        if (!m.inventory().available(slot)) throw new IllegalStateException("sold out: " + slot);
        int price = m.inventory().price(slot);
        if (m.balance() < price) throw new IllegalStateException("insert " + (price - m.balance()) + " more");
        List<Coin> change = m.makeChange(m.balance() - price);             // throws if exact change impossible
        m.inventory().take(slot); m.resetBalance();
        m.setState(m.inventory().isEmpty() ? new SoldOutState() : new IdleState());
        return new Result(slot, change);
    }
    public List<Coin> cancel(VendingMachine m) { List<Coin> refund = m.makeChange(m.balance()); m.resetBalance(); m.setState(new IdleState()); return refund; }
}
final class SoldOutState implements MachineState {
    public void insert(VendingMachine m, Coin c) { throw new IllegalStateException("sold out, coin returned"); }
    public Result select(VendingMachine m, String s) { throw new IllegalStateException("sold out"); }
    public List<Coin> cancel(VendingMachine m) { return List.of(); }
}
final class VendingMachine {
    private MachineState state = new IdleState(); private int balance;
    private final Inventory inventory = new Inventory(); private final EnumMap<Coin, Integer> coins = new EnumMap<>(Coin.class);
    synchronized void insert(Coin c) { state.insert(this, c); }
    synchronized Result select(String slot) { return state.select(this, slot); }
    synchronized List<Coin> cancel() { return state.cancel(this); }
    synchronized void restock(String slot, int price, int qty) { inventory.load(slot, price, qty); if (state instanceof SoldOutState) state = new IdleState(); }
    synchronized void addCoins(Coin c, int n) { coins.merge(c, n, Integer::sum); }
    void setState(MachineState s) { state = s; }
    Inventory inventory() { return inventory; }
    int balance() { return balance; }
    void addBalance(Coin c) { balance += c.value; coins.merge(c, 1, Integer::sum); }
    void resetBalance() { balance = 0; }
    List<Coin> makeChange(int amount) {                                   // greedy over available coins, largest first
        List<Coin> out = new ArrayList<>(); EnumMap<Coin, Integer> left = new EnumMap<>(coins);
        Coin[] desc = Coin.values(); Arrays.sort(desc, Comparator.comparingInt((Coin c) -> c.value).reversed());
        for (Coin c : desc) while (amount >= c.value && left.getOrDefault(c, 0) > 0) { amount -= c.value; left.merge(c, -1, Integer::sum); out.add(c); }
        if (amount != 0) throw new IllegalStateException("cannot make exact change");
        coins.clear(); coins.putAll(left);
        return out;
    }
}
```

### Concurrency
A physical machine has one user at a time, but the keypad, coin acceptor and dispenser raise events on different threads. All public methods are `synchronized` on the machine, so state transitions never interleave.

### Edge cases
- Exact change impossible → reject the selection and keep the balance (user can pick another item or cancel).
- Product jams in the dispenser → refund and mark the slot faulty.
- Coin inserted while SoldOut → returned immediately.
- Selecting an unknown slot → clear error, balance kept.

### Extensibility
- **Card/UPI payment** → a payment strategy; the HasMoney state is reached when payment is authorised.
- **Maintenance state** → a new `MaintenanceState` class; other states unchanged.
- **Telemetry** (low stock alerts) → an observer on `take`.

### How to present it in the interview
1. Draw the state diagram first; it's the answer's backbone.
2. Show the State interface and one or two concrete states in code.
3. Discuss change-making and when to refuse a sale.
4. Show how adding a maintenance state touches no existing state classes.

### Follow-ups
- State vs enum + switch? With 3 states and trivial logic an enum is fine; State classes win when each state has real behaviour and more states will come.
- Is greedy change always optimal? For standard coin systems yes; for arbitrary denominations with limited counts use DP to find any valid combination.

## Design a Notification Service
id: lld-notification-service
level: Medium
time: 45
type: design
tags: lld, notification, strategy, template, retry, observer, idempotency, preferences
compile: yes
related: hld-notification-system, strategy-pattern, observer-pattern

### Quick
Callers send a `NotificationRequest` (user, template, data, channels, idempotency id). The service **renders the template**, checks **user preferences** (opt-outs, quiet hours), and hands the message to a **`ChannelSender` strategy** per channel (email, SMS, push), each wrapped with **retry with backoff**. A dedupe set keyed by request id + channel makes retries from callers safe. Failed deliveries after all retries are recorded for a dead-letter queue.

### Problem
Many services need to notify users (OTP, order updates, marketing). Build a reusable library/service that sends across channels, respects preferences, retries failures and never spams duplicates.

### Clarifying questions
- Channels? *Email, SMS, push; WhatsApp later.*
- Sync or async? *Callers shouldn't wait; but LLD can show the core synchronous path plus a queue.*
- Priorities? *OTPs are urgent; marketing can wait.*
- Preferences? *Users can opt out per channel and category.*

### Requirements
**Functional**
- Send a templated notification to a user over one or more channels.
- Respect opt-outs; dedupe repeated requests; retry transient failures.
- Track delivery status per channel.

**Non-functional**
- New channels and providers without changing the core.
- At-least-once delivery attempts, but no duplicate sends for the same request.
- Urgent messages shouldn't queue behind bulk marketing.

### Use cases
| Actor | Use case |
|---|---|
| Internal service | Send notification |
| User | Set channel preferences |
| Ops | View failures, replay dead letters |

### Entities
| Class | Responsibility |
|---|---|
| `NotificationRequest` | id, user, template, data, channels, priority |
| `TemplateEngine` | Renders `{{name}}` placeholders |
| `PreferenceService` | Is this user/channel/category allowed? |
| `ChannelSender` | Strategy per channel (email, SMS, push) |
| `RetryPolicy` | Attempts and backoff |
| `NotificationService` | Orchestrates render → filter → dedupe → send → record |
| `DeliveryRecord` | Status per request + channel |

### Relationships
- `NotificationService` **depends on** `ChannelSender`s (registered by channel), `PreferenceService`, `TemplateEngine`, `RetryPolicy`.
- `EmailSender`, `SmsSender` **implement** `ChannelSender` and **wrap** provider SDKs (adapters).

### Class diagram
```mermaid
classDiagram
    class NotificationRequest { <<record>> +String id +String userId +String template +Map data +List~Channel~ channels +Priority priority }
    class NotificationService { -Map~Channel,ChannelSender~ senders -Set~String~ sent +send(NotificationRequest) Map~Channel,Status~ }
    class ChannelSender { <<interface>> +channel() Channel +send(userId, body) }
    class EmailSender
    class SmsSender
    class PushSender
    class PreferenceService { <<interface>> +allowed(userId, Channel) boolean }
    class TemplateEngine { +render(template, data) String }
    class RetryPolicy { +int maxAttempts +long baseDelayMs }
    NotificationService --> ChannelSender
    NotificationService --> PreferenceService
    NotificationService --> TemplateEngine
    NotificationService --> RetryPolicy
    ChannelSender <|.. EmailSender
    ChannelSender <|.. SmsSender
    ChannelSender <|.. PushSender
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `ChannelSender` per channel | Each channel sends differently; adding WhatsApp is one new class registered in the map. |
| **Adapter** | Provider SDK wrappers | Twilio, SES, FCM have different APIs and errors; adapters give one interface. |
| **Template Method** (optional) | Base sender with retry skeleton | Common retry/metrics flow, channel-specific `doSend`. |
| **Observer** | Delivery status listeners | Analytics and audit react to sent/failed events. |
| **Chain of Responsibility** (extension) | Filters: preferences → quiet hours → rate limit | Each rule can drop or delay a message. |

### Main flow
```mermaid
sequenceDiagram
    participant C as Caller
    participant N as NotificationService
    participant P as PreferenceService
    participant T as TemplateEngine
    participant S as SmsSender
    C->>N: send(id=r1, user=42, "otp", {code: 829301}, [SMS])
    N->>T: render("Your OTP is {{code}}")
    N->>P: allowed(42, SMS)?
    P-->>N: yes
    N->>N: dedupe r1:SMS (first time)
    N->>S: send (retry 3× with backoff)
    S-->>N: ok
    N-->>C: {SMS: SENT}
```

### Code
```java
enum Channel { EMAIL, SMS, PUSH }
enum Status { SENT, SKIPPED_OPT_OUT, DUPLICATE, FAILED }
record NotificationRequest(String id, String userId, String template, Map<String, String> data, List<Channel> channels) {}
interface ChannelSender { Channel channel(); void send(String userId, String body); }
interface PreferenceService { boolean allowed(String userId, Channel c); }
record RetryPolicy(int maxAttempts, long baseDelayMs) {}
final class TemplateEngine {
    private final Map<String, String> templates;
    TemplateEngine(Map<String, String> templates) { this.templates = Map.copyOf(templates); }
    String render(String name, Map<String, String> data) {
        String out = Optional.ofNullable(templates.get(name)).orElseThrow(() -> new IllegalArgumentException("unknown template " + name));
        for (var e : data.entrySet()) out = out.replace("{{" + e.getKey() + "}}", e.getValue());
        if (out.contains("{{")) throw new IllegalArgumentException("missing template data in " + name);
        return out;
    }
}
final class NotificationService {
    private final Map<Channel, ChannelSender> senders = new EnumMap<>(Channel.class);
    private final Set<String> sent = ConcurrentHashMap.newKeySet();            // dedupe: requestId:channel
    private final PreferenceService prefs; private final TemplateEngine templates; private final RetryPolicy retry;
    final List<String> deadLetters = new CopyOnWriteArrayList<>();
    NotificationService(List<ChannelSender> s, PreferenceService prefs, TemplateEngine templates, RetryPolicy retry) {
        s.forEach(x -> senders.put(x.channel(), x)); this.prefs = prefs; this.templates = templates; this.retry = retry;
    }
    Map<Channel, Status> send(NotificationRequest r) {
        String body = templates.render(r.template(), r.data());
        Map<Channel, Status> result = new EnumMap<>(Channel.class);
        for (Channel c : r.channels()) {
            if (!prefs.allowed(r.userId(), c)) { result.put(c, Status.SKIPPED_OPT_OUT); continue; }
            if (!sent.add(r.id() + ":" + c)) { result.put(c, Status.DUPLICATE); continue; }
            ChannelSender sender = Optional.ofNullable(senders.get(c)).orElseThrow(() -> new IllegalStateException("no sender for " + c));
            boolean ok = sendWithRetry(sender, r.userId(), body);
            if (!ok) { sent.remove(r.id() + ":" + c); deadLetters.add(r.id() + ":" + c); }   // allow a later replay
            result.put(c, ok ? Status.SENT : Status.FAILED);
        }
        return result;
    }
    private boolean sendWithRetry(ChannelSender s, String user, String body) {
        for (int attempt = 1; attempt <= retry.maxAttempts(); attempt++) {
            try { s.send(user, body); return true; }
            catch (RuntimeException e) {
                if (attempt == retry.maxAttempts()) return false;
                sleep(retry.baseDelayMs() << (attempt - 1));                         // exponential backoff
            }
        }
        return false;
    }
    private static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }
}
```

### Concurrency
- The service is called from many request threads. `senders` is read-only after construction; the dedupe set is a concurrent set, and `sent.add()` is atomic, so two identical requests racing in can't both send.
- Retries with `Thread.sleep` block the caller's thread. In production, `send` only enqueues (Kafka/SQS) and worker pools per priority do the sending and retries, so OTPs never wait behind marketing batches.

### Edge cases
- Provider down for minutes → retries exhausted → dead letter, replay later; or fail over to a second SMS provider (another strategy).
- Template variable missing → fail fast with a clear error, never send `{{name}}` to a user.
- User opted out → skipped, recorded as such (needed for compliance).
- Quiet hours for marketing → delay, not drop (a scheduling filter).
- Dedupe memory grows → store keys with TTL (Redis `SET NX EX`) instead of an unbounded set.

### Extensibility
- **WhatsApp channel** → `WhatsAppSender` + enum value.
- **Provider failover** → a `FailoverSender` decorator wrapping primary and secondary.
- **Rate limits per user** → a filter before sending.
- **Localisation** → templates keyed by (name, locale).

### How to present it in the interview
1. Requirements: channels, preferences, retries, dedupe, priority.
2. Entities and the Strategy-per-channel registry.
3. Code the send pipeline: render → allowed → dedupe → send with retry → record.
4. Explain why production makes it async with priority queues.
5. Edge cases: provider outages, missing data, opt-outs.

### Follow-ups
- How do you guarantee "exactly once" to the user? You can't fully (a provider may deliver and then time out); you get at-least-once attempts plus dedupe by idempotency id, which makes duplicates rare.
- How would you send 10 million marketing emails? Batch in the queue, provider bulk APIs, rate limiting per provider, and progress tracking (see the notification HLD).

## Design a Rate Limiter (LLD)
id: lld-rate-limiter
level: Medium
time: 40
type: design
tags: lld, rate limiter, token bucket, sliding window, strategy, concurrency
compile: yes
run: yes
related: hld-rate-limiter, rate-limiting, strategy-pattern

### Quick
Define a `RateLimiter` interface (`allow()`), implement algorithms as **strategies** (token bucket, sliding window log, fixed window), and keep one limiter **per key** (user, API key, IP) in a registry created on demand. The token bucket refills `rate` tokens per second up to `capacity`, so it allows short bursts but enforces an average rate. Time comes from an injected clock so the logic is testable.

### Problem
Protect an API from overload by limiting how many requests each client can make, e.g. 100 requests per minute per API key, with small bursts allowed.

### Clarifying questions
- Limit per what? *Per API key; also per IP for anonymous calls.*
- Algorithm? *Allow bursts → token bucket; strict per-window counting may be needed for some endpoints.*
- Single process or distributed? *Single process for the LLD; discuss Redis for distributed.*
- What happens when limited? *Reject (HTTP 429) with retry-after.*

### Requirements
**Functional**
- `allow(key)` returns true/false; configurable limit and window per rule.
- Different algorithms selectable per endpoint.

**Non-functional**
- Thread-safe and fast (microseconds), memory-bounded for millions of keys.
- Testable without waiting real time.

### Use cases
| Actor | Use case |
|---|---|
| API gateway / filter | Ask "allow this request for key K?" |
| Admin | Configure limits per endpoint/plan |

### Entities
| Class | Responsibility |
|---|---|
| `RateLimiter` | Interface: `allow()` |
| `TokenBucket` | Capacity, refill rate, current tokens, last refill time |
| `SlidingWindowLog` | Timestamps of recent requests within the window |
| `FixedWindowCounter` | Count per window start |
| `RateLimiterRegistry` | key → limiter, created by a factory |
| `LimitRule` | limit, window, algorithm per endpoint/plan |

### Relationships
- `TokenBucket`, `SlidingWindowLog`, `FixedWindowCounter` **implement** `RateLimiter`.
- `RateLimiterRegistry` **aggregates** limiters and **uses** a factory function to create one per key.

### Class diagram
```mermaid
classDiagram
    class RateLimiter { <<interface>> +allow() boolean }
    class TokenBucket { -long capacity -double refillPerNano -double tokens -long lastRefill +allow() boolean }
    class SlidingWindowLog { -int limit -long windowNanos -Deque~Long~ times +allow() boolean }
    class FixedWindowCounter { -int limit -long windowNanos -long windowStart -int count +allow() boolean }
    class RateLimiterRegistry { -Map~String,RateLimiter~ limiters -Function~String,RateLimiter~ factory +allow(String key) boolean }
    RateLimiter <|.. TokenBucket
    RateLimiter <|.. SlidingWindowLog
    RateLimiter <|.. FixedWindowCounter
    RateLimiterRegistry o-- RateLimiter
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | Algorithms behind `RateLimiter` | Endpoints need different behaviour (bursty vs strict). The caller never changes when the algorithm does. |
| **Factory** | `RateLimiterRegistry` factory function | Creates the right limiter for a key on first use from its rule. |
| **Decorator / filter** | Gateway filter calling the limiter | Rate limiting is a cross-cutting concern wrapped around handlers. |

### Main flow
```mermaid
sequenceDiagram
    participant F as API filter
    participant R as Registry
    participant B as TokenBucket(key)
    F->>R: allow("api-key-7")
    R->>B: computeIfAbsent → allow()
    B->>B: refill = elapsed × rate (cap at capacity)
    alt tokens ≥ 1
        B-->>F: true (tokens − 1)
    else
        B-->>F: false → 429 Too Many Requests
    end
```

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
        tokens = Math.min(capacity, tokens + (now - last) * refillPerNano);   // lazy refill: no timer thread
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
final class FixedWindowCounter implements RateLimiter {
    private final int limit; private final long windowNanos; private final LongSupplier clock; private long windowStart; private int count;
    FixedWindowCounter(int limit, Duration window, LongSupplier clock) { this.limit = limit; this.windowNanos = window.toNanos(); this.clock = clock; this.windowStart = clock.getAsLong(); }
    public synchronized boolean allow() {
        long now = clock.getAsLong();
        if (now - windowStart >= windowNanos) { windowStart = now; count = 0; }
        return ++count <= limit;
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
        if (!b.allow() || !b.allow() || b.allow()) throw new AssertionError("burst of 2, then deny");
        now[0] += 1_000_000_000L;                                          // one second later: one token back
        if (!b.allow() || b.allow()) throw new AssertionError("refills 1 per second");
        RateLimiterRegistry reg = new RateLimiterRegistry(k -> new SlidingWindowLog(1, Duration.ofSeconds(1), () -> now[0]));
        if (!reg.allow("a") || reg.allow("a") || !reg.allow("b")) throw new AssertionError("limits are per key");
    }
}
```

### Algorithm comparison
| Algorithm | Memory per key | Bursts | Accuracy | Notes |
|---|---|---|---|---|
| Fixed window counter | 1 counter | Up to 2× at window edges | Low at boundaries | Simplest |
| Sliding window log | One timestamp per request | No | Exact | Memory heavy at high limits |
| Sliding window counter | 2 counters | Smoothed | Approximate | Good default in Redis |
| Token bucket | tokens + timestamp | Yes, up to capacity | Average rate exact | Most common for APIs |
| Leaky bucket | Queue | No, smooths output | Exact output rate | For shaping traffic |

### Concurrency
- Each limiter's `allow()` is `synchronized`: the refill-check-decrement sequence must be atomic per key. Different keys never contend.
- `computeIfAbsent` on `ConcurrentHashMap` creates exactly one limiter per key even under concurrent first requests.
- Memory: evict idle keys (Caffeine cache with expire-after-access) so millions of one-time IPs don't leak.
- Distributed: the same token-bucket maths runs in a Redis Lua script so check-and-update is atomic across gateway instances.

### Edge cases
- Clock going backwards → use `System.nanoTime()` (monotonic), not wall-clock time.
- Burst at window boundary (fixed window) → use sliding window or token bucket.
- Very high limits with sliding log → memory per key explodes; switch to counters.
- Unknown key type → default conservative rule.

### Extensibility
- Different limits per plan → rule lookup in the factory.
- Cost-based limiting (expensive endpoints cost 5 tokens) → `allow(int cost)`.
- Distributed → `RedisTokenBucket` implementing the same interface.

### How to present it in the interview
1. Clarify key, limits, burst behaviour, single node vs distributed.
2. Interface + strategies; draw the class diagram.
3. Code the token bucket with lazy refill and an injected clock; show the test.
4. Compare algorithms in a table.
5. Concurrency, memory eviction and the Redis Lua version.

### Follow-ups
- Why lazy refill instead of a timer that adds tokens? A timer per key doesn't scale; computing tokens from elapsed time on each call is O(1) with no background work.
- How do you return `Retry-After`? For a token bucket, `(1 - tokens) / ratePerSecond` seconds.

## Design a Logging Framework
id: lld-logging-framework
level: Medium
time: 40
type: design
tags: lld, logging, chain of responsibility, observer, async, singleton, appenders
compile: yes
related: chain-of-responsibility-pattern, observer-pattern, hld-logging-monitoring

### Quick
A `Logger` (one per name, cached by a `LoggerFactory`) checks the **level** first (cheap exit), builds a `LogEvent`, and passes it to its **appenders** (console, file, async). Appenders use a **formatter** (layout) to turn events into text. An **async appender** puts events on a bounded queue drained by a background thread so the request thread never blocks on disk I/O; under pressure it drops low-severity events but never errors. Messages are passed as suppliers so disabled logs cost nothing.

### Problem
Design a logging library like SLF4J/Logback: applications log messages at levels; logs go to configurable destinations with configurable formats, efficiently and safely from many threads.

### Clarifying questions
- Levels? *TRACE, DEBUG, INFO, WARN, ERROR.*
- Destinations? *Console, file (with rotation), maybe remote.*
- Configurable per logger name? *Yes: `com.app.payment` at DEBUG, everything else INFO.*
- Performance? *Logging must not slow requests; async allowed.*

### Requirements
**Functional**
- Log at a level with a message and optional exception.
- Per-logger level; multiple appenders; formatters.
- Async appender option.

**Non-functional**
- Thread-safe; cheap when a level is disabled; bounded memory.
- New appenders/formatters pluggable.

### Use cases
| Actor | Use case |
|---|---|
| Developer | `log.info(...)`, `log.error(..., ex)` |
| Ops | Change levels at runtime, add appenders via config |

### Entities
| Class | Responsibility |
|---|---|
| `Level` | Enum with ordering |
| `LogEvent` | time, level, logger, thread, message, throwable (immutable) |
| `Logger` | Name, level, appenders; filtering and dispatch |
| `LoggerFactory` | Caches one `Logger` per name, applies config |
| `Appender` | Destination (console, file, async) |
| `Formatter` | Layout: event → string |

### Relationships
- `LoggerFactory` **aggregates** `Logger`s (one per name).
- `Logger` **aggregates** `Appender`s; an appender can be shared by many loggers.
- `AsyncAppender` **wraps** another appender (decorator).
- Appenders **use** a `Formatter`.

### Class diagram
```mermaid
classDiagram
    class Level { <<enumeration>> TRACE DEBUG INFO WARN ERROR }
    class LogEvent { <<record>> +Instant time +Level level +String logger +String thread +String message }
    class Logger { -String name -Level level -List~Appender~ appenders +log(Level, Supplier~String~) +info(String) +error(String, Throwable) }
    class LoggerFactory { -Map~String,Logger~ cache +getLogger(String) Logger }
    class Appender { <<interface>> +append(LogEvent) }
    class ConsoleAppender
    class AsyncAppender { -BlockingQueue~LogEvent~ queue -Appender delegate }
    class Formatter { <<interface>> +format(LogEvent) String }
    LoggerFactory o-- Logger
    Logger o-- Appender
    Appender <|.. ConsoleAppender
    Appender <|.. AsyncAppender
    AsyncAppender --> Appender : wraps
    ConsoleAppender --> Formatter
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Observer / fan-out** | Logger → appenders | One event goes to every configured destination. |
| **Decorator** | `AsyncAppender` wrapping a real appender | Adds async behaviour to any appender without changing it. |
| **Strategy** | `Formatter` | JSON vs plain text vs pattern layouts are interchangeable. |
| **Factory + flyweight cache** | `LoggerFactory` | One logger instance per name, shared everywhere. |
| **Chain of Responsibility** (variant) | Level filter → logger hierarchy → appenders | Events pass filters and parent loggers (Logback's additivity). |

### Main flow
```mermaid
sequenceDiagram
    participant A as App thread
    participant L as Logger("payment")
    participant Q as AsyncAppender queue
    participant W as Worker thread
    participant F as FileAppender
    A->>L: debug(() -> "charging " + id)
    L->>L: level check (DEBUG enabled?) – cheap exit if not
    L->>Q: offer(LogEvent)
    L-->>A: return immediately
    W->>Q: take()
    W->>F: append(format(event))
```

### Code
```java
enum Level { TRACE, DEBUG, INFO, WARN, ERROR }
record LogEvent(Instant time, Level level, String logger, String thread, String message, Throwable error) {}
interface Formatter { String format(LogEvent e); }
final class PatternFormatter implements Formatter {
    public String format(LogEvent e) { return e.time() + " " + e.level() + " [" + e.thread() + "] " + e.logger() + " - " + e.message() + (e.error() == null ? "" : " : " + e.error()); }
}
interface Appender { void append(LogEvent e); }
final class ConsoleAppender implements Appender {
    private final Formatter formatter;
    ConsoleAppender(Formatter formatter) { this.formatter = formatter; }
    public void append(LogEvent e) { System.out.println(formatter.format(e)); }
}
final class MemoryAppender implements Appender {                       // handy for tests
    final List<String> lines = new CopyOnWriteArrayList<>(); private final Formatter f;
    MemoryAppender(Formatter f) { this.f = f; }
    public void append(LogEvent e) { lines.add(f.format(e)); }
}
final class AsyncAppender implements Appender, AutoCloseable {
    private final BlockingQueue<LogEvent> queue = new ArrayBlockingQueue<>(10_000);
    private final Thread worker; final AtomicLong dropped = new AtomicLong();
    AsyncAppender(Appender delegate) {
        worker = new Thread(() -> {
            try { while (true) delegate.append(queue.take()); }
            catch (InterruptedException ie) { LogEvent e; while ((e = queue.poll()) != null) delegate.append(e); }   // flush on shutdown
        }, "async-logger");
        worker.setDaemon(true); worker.start();
    }
    public void append(LogEvent e) {
        if (queue.offer(e)) return;
        if (e.level().compareTo(Level.WARN) >= 0) {                        // never drop WARN/ERROR: wait for space
            try { queue.put(e); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
        } else dropped.incrementAndGet();                                  // shed DEBUG/INFO under pressure
    }
    public void close() { worker.interrupt(); }
}
final class Logger {
    private final String name; private volatile Level level; private final List<Appender> appenders;
    Logger(String name, Level level, List<Appender> appenders) { this.name = name; this.level = level; this.appenders = new CopyOnWriteArrayList<>(appenders); }
    boolean isEnabled(Level l) { return l.compareTo(level) >= 0; }
    void setLevel(Level l) { level = l; }                                  // runtime change, visible via volatile
    void log(Level l, Supplier<String> msg, Throwable error) {
        if (!isEnabled(l)) return;                                          // supplier never evaluated when disabled
        LogEvent e = new LogEvent(Instant.now(), l, name, Thread.currentThread().getName(), msg.get(), error);
        for (Appender a : appenders) {
            try { a.append(e); } catch (RuntimeException ignored) { }      // a broken appender must not break the app
        }
    }
    void debug(Supplier<String> msg) { log(Level.DEBUG, msg, null); }
    void info(String msg) { log(Level.INFO, () -> msg, null); }
    void error(String msg, Throwable t) { log(Level.ERROR, () -> msg, t); }
}
final class LoggerFactory {
    private final Map<String, Logger> cache = new ConcurrentHashMap<>();
    private final Map<String, Level> configuredLevels; private final List<Appender> defaultAppenders; private final Level rootLevel;
    LoggerFactory(Level rootLevel, Map<String, Level> configuredLevels, List<Appender> defaultAppenders) { this.rootLevel = rootLevel; this.configuredLevels = configuredLevels; this.defaultAppenders = defaultAppenders; }
    Logger getLogger(String name) { return cache.computeIfAbsent(name, n -> new Logger(n, levelFor(n), defaultAppenders)); }
    private Level levelFor(String name) {                                   // most specific package prefix wins
        String best = ""; Level lvl = rootLevel;
        for (var e : configuredLevels.entrySet()) if (name.startsWith(e.getKey()) && e.getKey().length() > best.length()) { best = e.getKey(); lvl = e.getValue(); }
        return lvl;
    }
}
```

### Concurrency
- Many threads log at once: `LogEvent` is immutable, the appender list is a `CopyOnWriteArrayList`, and the level is `volatile` so runtime changes are visible immediately.
- The async appender's bounded queue decouples request threads from slow I/O; only the single worker thread writes to the file, so file writes need no locking.
- Backpressure: when the queue is full, DEBUG/INFO are dropped (counted) and WARN/ERROR wait. Unbounded queues would turn a slow disk into an `OutOfMemoryError`.

### Edge cases
- Logging inside a `toString()` that itself logs → guard against recursion.
- App shutdown with events in the queue → flush on close (shutdown hook).
- Expensive message building when disabled → suppliers or `{}` placeholders avoid string concatenation.
- Sensitive data (card numbers, tokens) → a masking formatter/filter.
- Disk full → appender errors are swallowed and reported once; the app keeps running.

### Extensibility
- **JSON layout** for log aggregation (ELK/Loki) → new `Formatter`.
- **Rolling file appender** (size/time-based rotation) → new appender.
- **MDC** (request id, user id in every line) → a `ThreadLocal` map copied into each event.
- **Remote appender** (Kafka/HTTP) → wrapped in `AsyncAppender`.

### How to present it in the interview
1. Requirements: levels, per-logger config, multiple appenders, performance.
2. Class diagram: Logger, Appender, Formatter, Factory, Async decorator.
3. Code: level check with suppliers, fan-out to appenders, async queue with drop policy.
4. Concurrency and backpressure discussion.
5. Extensions: MDC, JSON, rotation.

### Follow-ups
- Why does SLF4J use `log.debug("x = {}", x)` instead of string concatenation? The message is only formatted if DEBUG is enabled, avoiding wasted work.
- What's Logback additivity? Events also flow to parent loggers' appenders unless additivity is false, which can cause duplicate lines.

## Design a Chess Game
id: lld-chess
level: Hard
time: 50
type: design
tags: lld, chess, polymorphism, board game, command, move validation
compile: yes
related: lld-snake-and-ladder, command-pattern, template-method-pattern

### Quick
A `Game` has a `Board` (8×8 grid of `Piece`s), two `Player`s, whose turn it is, and a move history. Each piece type **overrides `canMove(board, from, to)`** with its movement rule (polymorphism); shared helpers check that sliding paths are clear. The game validates a move (right player's piece, legal by the piece, doesn't capture own piece, doesn't leave own king in check), applies it, records it as a **`Move` command** (enabling undo), switches turns and updates the status (check, checkmate, stalemate).

### Problem
Design a two-player chess game: set up the board, accept moves, validate them, detect check/checkmate, and support undo.

### Clarifying questions
- Two humans on one device, or online? *Two humans; the core engine is the same either way.*
- Special moves (castling, en passant, promotion)? *Mention and design for them; implement the basics.*
- Timers? *Out of scope; extension.*

### Requirements
**Functional**
- Initial setup; players alternate turns; validate and apply moves; captures.
- Detect check, checkmate, stalemate; resign; undo last move.

**Non-functional**
- Adding a new piece rule or variant (e.g. Chess960 setup) shouldn't change the game loop.
- Move history kept for replay.

### Use cases
| Actor | Use case |
|---|---|
| Player | Make a move, undo, resign, offer draw |
| System | Validate, detect check/mate, record history |

### Entities
| Class | Responsibility |
|---|---|
| `Game` | Players, board, current turn, status, history |
| `Board` | 8×8 grid; piece at a position; apply/undo moves |
| `Piece` (abstract) | Colour; `canMove` rule; subclasses King, Queen, Rook, Bishop, Knight, Pawn |
| `Position` | Row/column value object |
| `Move` | From, to, moved piece, captured piece (command for undo) |
| `GameStatus` | ACTIVE, CHECK, CHECKMATE, STALEMATE, RESIGNED |

### Relationships
- `Game` **composed of** a `Board` and its move history.
- `Board` **aggregates** `Piece`s placed on cells.
- `King`, `Queen`, `Rook`, … **inherit from** `Piece` (true is-a: every piece shares colour and the `canMove` contract).
- `Move` **references** the pieces involved.

### Class diagram
```mermaid
classDiagram
    class Game { -Board board -Color turn -GameStatus status -Deque~Move~ history +move(Position from, Position to) +undo() }
    class Board { -Piece[][] grid +at(Position) Piece +apply(Move) +revert(Move) +kingOf(Color) Position +isAttacked(Position, Color by) boolean }
    class Piece { <<abstract>> #Color color +canMove(Board, Position, Position) boolean }
    class King
    class Queen
    class Rook
    class Bishop
    class Knight
    class Pawn
    class Move { <<record>> +Position from +Position to +Piece moved +Piece captured }
    class Position { <<record>> +int r +int c }
    Game *-- Board
    Game o-- Move
    Board o-- Piece
    Piece <|-- King
    Piece <|-- Queen
    Piece <|-- Rook
    Piece <|-- Bishop
    Piece <|-- Knight
    Piece <|-- Pawn
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Polymorphism / Template Method** | `Piece.canMove` overridden per piece; shared `pathClear` helper | Movement rules live with each piece instead of a giant `switch (pieceType)` in the game. |
| **Command** | `Move` with apply/revert | History, undo, replay and PGN export become easy. |
| **Factory** | Initial board setup | Creates the standard (or Chess960) arrangement in one place. |
| **State** (light) | `GameStatus` | Moves are rejected once the game is over. |

### Main flow
```mermaid
sequenceDiagram
    participant P as Player (WHITE)
    participant G as Game
    participant B as Board
    participant Pc as Piece
    P->>G: move(e2, e4)
    G->>B: at(e2)
    B-->>G: Pawn(WHITE)
    G->>Pc: canMove(board, e2, e4)
    Pc-->>G: true
    G->>B: apply(Move)
    G->>B: is my king attacked?
    B-->>G: no
    G->>G: push history, turn = BLACK, update status
    G-->>P: ok
```

### Code
```java
enum Color { WHITE, BLACK; Color other() { return this == WHITE ? BLACK : WHITE; } }
enum GameStatus { ACTIVE, CHECK, CHECKMATE, RESIGNED }
record Position(int r, int c) { boolean valid() { return r >= 0 && r < 8 && c >= 0 && c < 8; } }
abstract class Piece {
    final Color color;
    Piece(Color color) { this.color = color; }
    abstract boolean canMove(Board b, Position from, Position to);
    protected static boolean pathClear(Board b, Position from, Position to) {     // shared by sliding pieces
        int dr = Integer.signum(to.r() - from.r()), dc = Integer.signum(to.c() - from.c());
        for (int r = from.r() + dr, c = from.c() + dc; r != to.r() || c != to.c(); r += dr, c += dc)
            if (b.at(new Position(r, c)) != null) return false;
        return true;
    }
}
final class Rook extends Piece { Rook(Color c) { super(c); }
    boolean canMove(Board b, Position f, Position t) { return (f.r() == t.r() || f.c() == t.c()) && pathClear(b, f, t); } }
final class Bishop extends Piece { Bishop(Color c) { super(c); }
    boolean canMove(Board b, Position f, Position t) { return Math.abs(f.r() - t.r()) == Math.abs(f.c() - t.c()) && pathClear(b, f, t); } }
final class Queen extends Piece { Queen(Color c) { super(c); }
    boolean canMove(Board b, Position f, Position t) { return new Rook(color).canMove(b, f, t) || new Bishop(color).canMove(b, f, t); } }
final class Knight extends Piece { Knight(Color c) { super(c); }
    boolean canMove(Board b, Position f, Position t) { int dr = Math.abs(f.r() - t.r()), dc = Math.abs(f.c() - t.c()); return dr * dc == 2; } }
final class King extends Piece { King(Color c) { super(c); }
    boolean canMove(Board b, Position f, Position t) { return Math.max(Math.abs(f.r() - t.r()), Math.abs(f.c() - t.c())) == 1; } }
final class Pawn extends Piece { Pawn(Color c) { super(c); }
    boolean canMove(Board b, Position f, Position t) {
        int dir = color == Color.WHITE ? 1 : -1, start = color == Color.WHITE ? 1 : 6;
        Piece target = b.at(t);
        if (t.c() == f.c() && target == null) {
            if (t.r() - f.r() == dir) return true;
            return f.r() == start && t.r() - f.r() == 2 * dir && b.at(new Position(f.r() + dir, f.c())) == null;
        }
        return Math.abs(t.c() - f.c()) == 1 && t.r() - f.r() == dir && target != null;   // diagonal capture
    }
}
record Move(Position from, Position to, Piece moved, Piece captured) {}
final class Board {
    private final Piece[][] grid = new Piece[8][8];
    Piece at(Position p) { return grid[p.r()][p.c()]; }
    void put(Position p, Piece x) { grid[p.r()][p.c()] = x; }
    void apply(Move m) { put(m.to(), m.moved()); put(m.from(), null); }
    void revert(Move m) { put(m.from(), m.moved()); put(m.to(), m.captured()); }
    Position kingOf(Color c) {
        for (int r = 0; r < 8; r++) for (int col = 0; col < 8; col++) { Piece p = grid[r][col]; if (p instanceof King && p.color == c) return new Position(r, col); }
        throw new IllegalStateException("no king for " + c);
    }
    boolean isAttacked(Position target, Color by) {
        for (int r = 0; r < 8; r++) for (int c = 0; c < 8; c++) {
            Piece p = grid[r][c];
            if (p != null && p.color == by && p.canMove(this, new Position(r, c), target)) return true;
        }
        return false;
    }
}
final class Game {
    final Board board = new Board(); private Color turn = Color.WHITE; private GameStatus status = GameStatus.ACTIVE;
    private final Deque<Move> history = new ArrayDeque<>();
    synchronized void move(Position from, Position to) {
        if (status == GameStatus.CHECKMATE || status == GameStatus.RESIGNED) throw new IllegalStateException("game over");
        if (!from.valid() || !to.valid()) throw new IllegalArgumentException("off the board");
        Piece p = board.at(from);
        if (p == null || p.color != turn) throw new IllegalArgumentException("no " + turn + " piece at " + from);
        Piece target = board.at(to);
        if (target != null && target.color == turn) throw new IllegalArgumentException("cannot capture your own piece");
        if (!p.canMove(board, from, to)) throw new IllegalArgumentException("illegal move for " + p.getClass().getSimpleName());
        Move m = new Move(from, to, p, target);
        board.apply(m);
        if (board.isAttacked(board.kingOf(turn), turn.other())) { board.revert(m); throw new IllegalArgumentException("move leaves your king in check"); }
        history.push(m);
        turn = turn.other();
        status = board.isAttacked(board.kingOf(turn), turn.other()) ? GameStatus.CHECK : GameStatus.ACTIVE;   // mate detection: try all replies
    }
    synchronized void undo() { if (history.isEmpty()) return; board.revert(history.pop()); turn = turn.other(); status = GameStatus.ACTIVE; }
    synchronized void resign() { status = GameStatus.RESIGNED; }
    Color turn() { return turn; }
}
```

### Concurrency
Local chess is single-threaded per game; `synchronized` methods protect against a UI thread and a network/timer thread acting at once. Online chess adds a server-side game per match with moves applied in order (sequence numbers) and rejected if they arrive out of turn.

### Edge cases
- Moving into check, or not resolving check → rejected by the king-safety check after applying.
- Checkmate → in CHECK, try every legal move for the side to move; if none is legal, CHECKMATE. If none is legal and not in check, STALEMATE.
- Castling (king and rook not moved, squares not attacked), en passant (depends on the previous move) and promotion (pawn reaches last rank) → special-case logic in `Game`, using history.
- Threefold repetition / 50-move rule → draw detection from history.

### Extensibility
- **Special moves** → `Move` subclasses or a move-type enum handled in `apply/revert`.
- **AI opponent** → a `Player` strategy that computes a move (minimax).
- **Timers** → `Clock` per player decorated onto `move`.
- **Variants** → board setup factory and rule overrides.

### How to present it in the interview
1. Requirements and scope (which special moves).
2. Class diagram with the Piece hierarchy; justify inheritance here (true is-a, shared contract).
3. Code `Piece.canMove` for a few pieces and `Game.move` validation order.
4. Explain check detection by applying, testing, reverting.
5. Mention checkmate search, special moves and undo via Command.

### Follow-ups
- Why inheritance for pieces when we usually prefer composition? Pieces are a stable, closed is-a hierarchy sharing a contract; it's the textbook good case. Movement rules could still be strategies if variants mix them.
- How do you make `isAttacked` faster? Track piece positions in lists per colour instead of scanning 64 cells, or use bitboards.

## Design Snake and Ladder
id: lld-snake-and-ladder
level: Easy
time: 35
type: design
tags: lld, snake and ladder, game, strategy, dice, queue
compile: yes
run: yes
related: lld-chess, strategy-pattern

### Quick
A `Board` of N cells with **jumps** (a snake maps a higher cell to a lower one, a ladder a lower one to a higher one, both in one map), players taking turns from a **queue**, and a **`Dice` strategy** (random in production, scripted in tests). Each turn: roll, move (an overshoot past the last cell means stay, if exact finish is required), apply a jump, and check for a winner. Winners leave the queue; the game ends when one (or all but one) finishes.

### Problem
Design the classic board game for 2+ players with configurable board size, snakes, ladders and dice.

### Clarifying questions
- Board size and positions of snakes/ladders? *Configurable.*
- Exact roll needed to finish? *Yes.*
- Multiple dice? *Support N dice.*
- Extra turn on 6? *Optional rule.*

### Requirements
**Functional**
- Configure board, snakes, ladders, players, dice.
- Players roll in turn, move, apply jumps; declare the winner(s).

**Non-functional**
- Testable (deterministic dice in tests).
- Rules (exact finish, extra turn on 6) easy to change.

### Use cases
| Actor | Use case |
|---|---|
| Player | Roll dice, move |
| Admin | Configure board |

### Entities
| Class | Responsibility |
|---|---|
| `Board` | Size, jumps (snakes and ladders), next position |
| `Dice` | Strategy returning a roll |
| `Player` | Name, position |
| `Game` | Turn queue, rules, winner |

### Relationships
- `Game` **composed of** a `Board` and **aggregates** `Player`s.
- `Game` **depends on** the `Dice` interface.

### Class diagram
```mermaid
classDiagram
    class Board { -int size -Map~Integer,Integer~ jumps +next(int pos, int roll) int }
    class Dice { <<interface>> +roll() int }
    class RandomDice { -int count }
    class Game { -Board board -Dice dice -Deque~String~ turns -Map~String,Integer~ positions +playTurn() Optional~String~ }
    Game *-- Board
    Game --> Dice
    Dice <|.. RandomDice
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `Dice` | Random dice for play, scripted dice for tests, loaded dice for demos. |
| **Single map for snakes and ladders** | `jumps` | Both are "land on X, go to Y"; one structure avoids duplicate logic. |
| **Queue for turns** | `Deque<String>` | Natural round-robin; removing winners is trivial. |

### Main flow
```mermaid
sequenceDiagram
    participant G as Game
    participant D as Dice
    participant B as Board
    G->>G: player = turns.poll()
    G->>D: roll()
    D-->>G: 4
    G->>B: next(pos=10, 4)
    B-->>G: 14 is a ladder → 31
    alt reached last cell
        G-->>G: winner
    else
        G->>G: turns.offer(player)
    end
```

### Code
```java
interface Dice { int roll(); }
final class RandomDice implements Dice {
    private final int count; private final Random rnd;
    RandomDice(int count, Random rnd) { this.count = count; this.rnd = rnd; }
    public int roll() { int s = 0; for (int i = 0; i < count; i++) s += 1 + rnd.nextInt(6); return s; }
}
final class Board {
    final int size; private final Map<Integer, Integer> jumps;
    Board(int size, Map<Integer, Integer> jumps) {
        if (jumps.containsKey(size)) throw new IllegalArgumentException("no jump on the last cell");
        for (var e : jumps.entrySet()) if (e.getKey() < 1 || e.getKey() > size || e.getValue() < 1 || e.getValue() > size) throw new IllegalArgumentException("jump off the board");
        this.size = size; this.jumps = Map.copyOf(jumps);
    }
    int next(int pos, int roll) {
        int target = pos + roll;
        if (target > size) return pos;                                  // exact roll needed to finish
        return jumps.getOrDefault(target, target);
    }
}
final class Game {
    private final Board board; private final Dice dice; private final Deque<String> turns; private final Map<String, Integer> pos = new HashMap<>();
    Game(Board board, Dice dice, List<String> players) {
        if (players.size() < 2) throw new IllegalArgumentException("need at least 2 players");
        this.board = board; this.dice = dice; this.turns = new ArrayDeque<>(players); players.forEach(p -> pos.put(p, 0));
    }
    Optional<String> playTurn() {
        String p = turns.poll();
        int np = board.next(pos.get(p), dice.roll());
        pos.put(p, np);
        if (np == board.size) return Optional.of(p);                    // winner leaves the queue
        turns.offer(p);
        return Optional.empty();
    }
    int position(String p) { return pos.get(p); }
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

### Concurrency
A local game is single-threaded. An online version keeps one game object per room on the server and processes moves sequentially per room (an actor or a single-threaded executor per game).

### Edge cases
- Snake head on the last cell → rejected at board creation.
- Chains (a ladder ending on a snake head) → decide: apply once (classic) or repeatedly; document it.
- Overshoot → stay in place.
- Cycles in jumps → validate at configuration time.

### Extensibility
- Extra turn on 6, three 6s lose the turn → rule objects consulted in `playTurn`.
- Multiple dice → `RandomDice(count)`.
- Continue until all but one finish → keep playing after the first winner, collecting ranks.

### How to present it in the interview
1. Clarify rules (exact finish, multiple dice).
2. Model board jumps as one map; turn order as a queue.
3. Dice as a strategy; show the deterministic test.
4. Mention validation and optional rules.

### Follow-ups
- How do you test randomness? Inject the dice; a scripted sequence makes outcomes deterministic.
- What's the minimum number of rolls to win? BFS over cells with edges for rolls 1–6 (LeetCode 909 "Snakes and Ladders").

## Design a URL Shortener (LLD)
id: lld-url-shortener
level: Medium
time: 40
type: design
tags: lld, url shortener, base62, id generation, strategy, expiry
compile: yes
run: yes
related: hld-url-shortener, strategy-pattern

### Quick
`shorten(longUrl, alias?, ttl?)` validates the URL, gets a code from a **`CodeGenerator` strategy** (Base62 of a unique counter, or a random/hash code with collision retry), stores `code → ShortUrl` with **`putIfAbsent`** so a custom alias can't be taken twice, and returns the code. `resolve(code)` returns the long URL unless missing or expired. Click counting is a separate concern (an observer/async counter).

### Problem
Design the core classes of a URL shortener service (the LLD view of TinyURL): create short codes, resolve them, support custom aliases and expiry.

### Clarifying questions
- Code length and alphabet? *7 Base62 characters.*
- Custom aliases? *Yes, if not taken.*
- Expiry? *Optional TTL.*
- Same long URL twice → same code? *Not required; each request gets a new code.*

### Requirements
**Functional**
- Shorten (with optional alias and TTL); resolve; delete; click count.

**Non-functional**
- Codes unique; hard to guess sequential neighbours (optional); thread-safe; resolve is very fast.

### Use cases
| Actor | Use case |
|---|---|
| User | Shorten URL, choose alias, set expiry |
| Visitor | Open short link (redirect) |
| Owner | See click count, delete link |

### Entities
| Class | Responsibility |
|---|---|
| `ShortUrl` | code, longUrl, owner, createdAt, expiresAt |
| `CodeGenerator` | Strategy producing new codes |
| `Base62` | Encode/decode numbers |
| `UrlRepository` | Stores and loads by code (in-memory now) |
| `ShortenerService` | Validation, alias handling, expiry, resolve |
| `ClickCounter` | Counts redirects per code |

### Relationships
- `ShortenerService` **depends on** `CodeGenerator`, `UrlRepository`, `ClickCounter`.
- `CounterCodeGenerator`, `RandomCodeGenerator` **implement** `CodeGenerator`.

### Class diagram
```mermaid
classDiagram
    class ShortUrl { <<record>> +String code +String longUrl +Instant expiresAt }
    class CodeGenerator { <<interface>> +next() String }
    class CounterCodeGenerator { -AtomicLong counter }
    class RandomCodeGenerator { -int length }
    class UrlRepository { <<interface>> +putIfAbsent(ShortUrl) boolean +find(String code) Optional~ShortUrl~ }
    class ShortenerService { +shorten(url, alias, ttl) String +resolve(code) Optional~String~ }
    class ClickCounter { -Map~String,LongAdder~ clicks +hit(code) +count(code) long }
    CodeGenerator <|.. CounterCodeGenerator
    CodeGenerator <|.. RandomCodeGenerator
    ShortenerService --> CodeGenerator
    ShortenerService --> UrlRepository
    ShortenerService --> ClickCounter
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `CodeGenerator` | Counter + Base62 (short, unique) vs random (unguessable) vs hash (deterministic); switchable without touching the service. |
| **Repository** | `UrlRepository` | In-memory today, DynamoDB/PostgreSQL tomorrow. |
| **Observer / async** | `ClickCounter` | Counting clicks must not slow redirects. |

### Main flow
```mermaid
sequenceDiagram
    participant U as User
    participant S as ShortenerService
    participant G as CodeGenerator
    participant R as UrlRepository
    U->>S: shorten("https://…/long", alias=null)
    S->>S: validate URL (scheme, length)
    S->>G: next()
    G-->>S: "aZ3kP9q"
    S->>R: putIfAbsent(code → url)
    R-->>S: stored
    S-->>U: https://sho.rt/aZ3kP9q
    U->>S: resolve("aZ3kP9q")
    S->>R: find
    S-->>U: long URL (302)
```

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
interface CodeGenerator { String next(); }
final class CounterCodeGenerator implements CodeGenerator {
    private final AtomicLong ids = new AtomicLong(56_800_235_584L);        // 62^6: every code is 7 characters long
    public String next() { return Base62.encode(ids.incrementAndGet()); }
}
interface UrlRepository { boolean putIfAbsent(ShortUrl s); Optional<ShortUrl> find(String code); }
final class InMemoryUrlRepository implements UrlRepository {
    private final Map<String, ShortUrl> store = new ConcurrentHashMap<>();
    public boolean putIfAbsent(ShortUrl s) { return store.putIfAbsent(s.code(), s) == null; }
    public Optional<ShortUrl> find(String code) { return Optional.ofNullable(store.get(code)); }
}
final class ClickCounter {
    private final Map<String, LongAdder> clicks = new ConcurrentHashMap<>();
    void hit(String code) { clicks.computeIfAbsent(code, k -> new LongAdder()).increment(); }
    long count(String code) { LongAdder a = clicks.get(code); return a == null ? 0 : a.sum(); }
}
final class ShortenerService {
    private final CodeGenerator codes; private final UrlRepository repo; private final ClickCounter clicks; private final Clock clock;
    ShortenerService(CodeGenerator codes, UrlRepository repo, ClickCounter clicks, Clock clock) { this.codes = codes; this.repo = repo; this.clicks = clicks; this.clock = clock; }
    String shorten(String url, String alias, Duration ttl) {
        java.net.URI uri = java.net.URI.create(url);                       // throws on malformed input
        if (!"http".equals(uri.getScheme()) && !"https".equals(uri.getScheme())) throw new IllegalArgumentException("only http(s) URLs");
        if (url.length() > 2048) throw new IllegalArgumentException("URL too long");
        Instant expires = ttl == null ? null : clock.instant().plus(ttl);
        if (alias != null) {
            if (!alias.matches("[A-Za-z0-9_-]{4,30}")) throw new IllegalArgumentException("invalid alias");
            if (!repo.putIfAbsent(new ShortUrl(alias, url, expires))) throw new IllegalStateException("alias already taken");
            return alias;
        }
        for (int i = 0; i < 3; i++) {                                      // retry covers random generators' collisions
            String code = codes.next();
            if (repo.putIfAbsent(new ShortUrl(code, url, expires))) return code;
        }
        throw new IllegalStateException("could not allocate a code");
    }
    Optional<String> resolve(String code) {
        Optional<ShortUrl> s = repo.find(code).filter(u -> u.expiresAt() == null || u.expiresAt().isAfter(clock.instant()));
        s.ifPresent(u -> clicks.hit(code));                                // async in production
        return s.map(ShortUrl::longUrl);
    }
}
class Main {
    public static void main(String[] args) {
        if (Base62.decode(Base62.encode(123456789L)) != 123456789L) throw new AssertionError();
        ClickCounter clicks = new ClickCounter();
        ShortenerService svc = new ShortenerService(new CounterCodeGenerator(), new InMemoryUrlRepository(), clicks, Clock.systemUTC());
        String code = svc.shorten("https://example.com/a/very/long/path", null, null);
        if (!svc.resolve(code).orElseThrow().endsWith("long/path") || clicks.count(code) != 1) throw new AssertionError();
        svc.shorten("https://example.com/x", "my-link", null);
        try { svc.shorten("https://example.com/y", "my-link", null); throw new AssertionError("alias reuse"); } catch (IllegalStateException expected) { }
    }
}
```

### Concurrency
- `AtomicLong.incrementAndGet()` gives unique ids across threads without locks.
- `putIfAbsent` on a `ConcurrentHashMap` makes alias claims atomic: two users asking for the same alias, only one wins.
- `LongAdder` for click counts scales under heavy concurrent increments better than `AtomicLong`.
- Across many servers, a single counter becomes a bottleneck: each server leases a range of ids (e.g. 10,000 at a time) from a database sequence or ZooKeeper (see the HLD version).

### Edge cases
- Malicious or non-http URLs (`javascript:`) → rejected.
- Expired link → 404/410, not a redirect.
- Sequential codes are guessable → permute ids (Feistel cipher) or use random codes if privacy matters.
- Alias that collides with a future generated code → keep aliases in a separate namespace or reserve the alphabet pattern.

### Extensibility
- Analytics (country, referrer) → events to a queue instead of a counter.
- Custom domains per customer → code unique per domain.
- Link deletion/disable → status field checked in `resolve`.

### How to present it in the interview
1. Requirements: shorten, resolve, alias, expiry.
2. Code generation options and trade-offs (counter vs random vs hash).
3. Class diagram with Strategy and Repository.
4. Code `Base62`, `shorten` with `putIfAbsent`, `resolve` with expiry.
5. Concurrency and the multi-server id-range idea.

### Follow-ups
- Why Base62 and 7 characters? 62⁷ ≈ 3.5 trillion codes, URL-safe characters, short enough to type.
- 301 or 302? 301 is cached by browsers (fewer hits, but you lose analytics); 302 sends every click through you.

## Design a File Storage System (Dropbox-style LLD)
id: lld-file-storage
level: Hard
time: 45
type: design
tags: lld, file storage, dropbox, chunking, deduplication, versioning, composite
compile: yes
related: hld-dropbox, hld-google-drive, composite-pattern

### Quick
Files and folders form a tree (**Composite**: a `Folder` contains `Node`s, which are files or folders). File content is split into fixed-size **chunks** (e.g. 4 MB) addressed by their **SHA-256 hash**, so identical chunks are stored once (deduplication) and only changed chunks are uploaded. Each save creates a new immutable **`FileVersion`** (an ordered list of chunk hashes); the latest version pointer is swapped atomically. Sharing is a permission entry on a node.

### Problem
Design the core model of a cloud file storage service: folders and files, upload and download, versions, deduplication and sharing.

### Clarifying questions
- Large files? *Yes, GBs; upload must resume after network failure.*
- Versioning? *Keep previous versions; restore one.*
- Sharing? *Share a file or folder with read or write permission.*
- Sync conflicts? *Mention; if two devices edit the same version, keep both (conflict copy).*

### Requirements
**Functional**
- Create folders; upload, download, rename, move, delete files.
- Keep and restore versions; share with permissions.

**Non-functional**
- Upload only changed chunks; store identical chunks once.
- A half-finished upload is never visible; readers see either the old or the new version.

### Use cases
| Actor | Use case |
|---|---|
| User | Upload, download, create folder, move, delete, restore version |
| Owner | Share with users (read/write) |
| Sync client | Upload changed chunks, fetch new versions |

### Entities
| Class | Responsibility |
|---|---|
| `Node` | Common interface: name, parent, size |
| `Folder` | Children by name (composite) |
| `StoredFile` | Versions list, latest pointer |
| `FileVersion` | Version number, chunk hashes, size, time (immutable) |
| `ChunkStore` | Content-addressed storage: hash → bytes |
| `Uploader` | Splits content into chunks, uploads missing ones, commits a version |
| `Permission` | User, node, READ/WRITE |

### Relationships
- `Folder` **aggregates** `Node`s; `StoredFile` and `Folder` **implement** `Node` (Composite).
- `StoredFile` **composed of** `FileVersion`s; versions **reference** chunks in the `ChunkStore` by hash (shared across files).

### Class diagram
```mermaid
classDiagram
    class Node { <<interface>> +name() String +size() long }
    class Folder { -Map~String,Node~ children +add(Node) +find(String path) Node }
    class StoredFile { -List~FileVersion~ versions +commit(List~String~ chunks, long size) FileVersion +latest() FileVersion +restore(int version) }
    class FileVersion { <<record>> +int number +List~String~ chunkHashes +long size +Instant at }
    class ChunkStore { -Map~String,byte[]~ chunks +put(byte[]) String +has(String) boolean +get(String) byte[] }
    class Uploader { +upload(StoredFile, byte[] content) FileVersion }
    Node <|.. Folder
    Node <|.. StoredFile
    Folder o-- Node
    StoredFile *-- FileVersion
    FileVersion ..> ChunkStore : chunk hashes
    Uploader --> ChunkStore
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Composite** | `Node`, `Folder`, `StoredFile` | Size, move, delete and permission checks work recursively on folders and files through one interface. |
| **Content addressing** (value object) | Chunk hash as id | Same content ⇒ same id ⇒ automatic dedupe and integrity checks. |
| **Immutable versions / copy-on-write** | `FileVersion` | A new version is built fully, then published by one pointer swap; readers never see a mix. |
| **Proxy** (extension) | Lazy chunk download | Large files open as proxies that fetch chunks on demand. |

### Main flow
```mermaid
sequenceDiagram
    participant C as Client
    participant U as Uploader
    participant S as ChunkStore
    participant F as StoredFile
    C->>U: upload(file, 10 MB)
    U->>U: split into 4 MB chunks, hash each
    loop each chunk
        U->>S: has(hash)?
        alt missing
            U->>S: put(bytes)
        end
    end
    U->>F: commit([h1, h2, h3], size)
    F-->>C: version 4 (atomically visible)
```

### Code
```java
final class ChunkStore {
    private final Map<String, byte[]> chunks = new ConcurrentHashMap<>();
    String put(byte[] data) { String h = sha256(data); chunks.putIfAbsent(h, data.clone()); return h; }   // dedupe identical chunks
    boolean has(String hash) { return chunks.containsKey(hash); }
    byte[] get(String hash) { byte[] d = chunks.get(hash); if (d == null) throw new NoSuchElementException(hash); return d.clone(); }
    int count() { return chunks.size(); }
    static String sha256(byte[] d) {
        try { return HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(d)); }
        catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
}
interface Node { String name(); long size(); }
record FileVersion(int number, List<String> chunkHashes, long size, Instant at) {}
final class StoredFile implements Node {
    private final String name; private final List<FileVersion> versions = new ArrayList<>();
    StoredFile(String name) { this.name = name; }
    public String name() { return name; }
    public synchronized long size() { return versions.isEmpty() ? 0 : latest().size(); }
    synchronized FileVersion commit(List<String> chunkHashes, long size, int expectedBase) {
        if (expectedBase != versions.size()) throw new IllegalStateException("conflict: file changed since version " + expectedBase);   // optimistic check
        FileVersion v = new FileVersion(versions.size() + 1, List.copyOf(chunkHashes), size, Instant.now());
        versions.add(v);                                                     // publish atomically
        return v;
    }
    synchronized FileVersion latest() { if (versions.isEmpty()) throw new IllegalStateException("empty file"); return versions.get(versions.size() - 1); }
    synchronized FileVersion restore(int number) { FileVersion old = versions.get(number - 1); return commit(old.chunkHashes(), old.size(), versions.size()); }
}
final class Folder implements Node {
    private final String name; private final Map<String, Node> children = new ConcurrentHashMap<>();
    Folder(String name) { this.name = name; }
    public String name() { return name; }
    public long size() { return children.values().stream().mapToLong(Node::size).sum(); }   // recursive through the composite
    Folder add(Node n) { if (children.putIfAbsent(n.name(), n) != null) throw new IllegalStateException(n.name() + " already exists"); return this; }
    Optional<Node> child(String n) { return Optional.ofNullable(children.get(n)); }
}
final class Uploader {
    static final int CHUNK = 4 * 1024 * 1024;
    private final ChunkStore store;
    Uploader(ChunkStore store) { this.store = store; }
    FileVersion upload(StoredFile file, byte[] content, int baseVersion) {
        List<String> hashes = new ArrayList<>();
        for (int off = 0; off < content.length; off += CHUNK) {
            byte[] chunk = Arrays.copyOfRange(content, off, Math.min(content.length, off + CHUNK));
            String h = ChunkStore.sha256(chunk);
            if (!store.has(h)) store.put(chunk);                            // only new chunks travel over the network
            hashes.add(h);
        }
        return file.commit(hashes, content.length, baseVersion);
    }
    byte[] download(FileVersion v) {
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        for (String h : v.chunkHashes()) out.writeBytes(store.get(h));
        return out.toByteArray();
    }
}
```

### Concurrency
- Chunk uploads are idempotent (`putIfAbsent` by hash), so parallel and retried uploads are safe.
- Committing a version is the only critical section. `commit` takes the version the client started from (`expectedBase`): if another device committed in between, the commit fails and the client saves a "conflicted copy" instead of silently overwriting (optimistic concurrency).
- Readers always get a complete `FileVersion` because it's immutable and published in one step.

### Edge cases
- Upload interrupted → chunks already stored are reused on resume; nothing is committed until all chunks exist.
- Garbage collection → chunks no longer referenced by any version are deleted by a background job (reference counting or mark-and-sweep).
- Very small edits in the middle of a file shift all fixed-size chunks → content-defined chunking (rolling hash) keeps unchanged regions aligned.
- Name clash in a folder → reject or auto-rename.

### Extensibility
- **Sharing** → `Permission(user, node, level)` checked by walking up the folder tree.
- **Trash / soft delete** → deleted flag with retention period.
- **Encryption at rest** → encrypt chunks; dedupe per user (convergent encryption is an option).
- **Real storage** → `ChunkStore` backed by S3; metadata in a database.

### How to present it in the interview
1. Separate metadata (tree, versions) from content (chunks).
2. Composite for folders/files; content-addressed chunks for dedupe.
3. Immutable versions with optimistic commit for conflicts.
4. Code chunking, dedupe and commit.
5. Discuss GC, resumable uploads and content-defined chunking.

### Follow-ups
- Why 4 MB chunks? Small enough to retry cheaply and parallelise, large enough to keep metadata and request overhead low.
- How does the client know what changed? It keeps the chunk hashes of the last synced version and compares.

## Design a Task Scheduler
id: lld-task-scheduler
level: Hard
time: 45
type: design
tags: lld, task scheduler, priority queue, delay queue, thread pool, cron, command
compile: yes
related: hld-distributed-job-scheduler, command-pattern, thread-pool-executor

### Quick
Store tasks in a **min-heap ordered by next run time**. A single **dispatcher thread** waits until the earliest task is due (`wait(timeout)`, woken early if an earlier task is added), pops it and hands it to a **worker pool** so slow jobs don't delay others. Recurring tasks are rescheduled after they run (fixed delay) or from their planned time (fixed rate). Tasks are **Command** objects (`Runnable`) with ids so they can be cancelled.

### Problem
Design an in-process job scheduler like `ScheduledExecutorService`: schedule one-off jobs after a delay, recurring jobs at an interval, and cancel jobs.

### Clarifying questions
- One-off and recurring? *Both.*
- How many jobs and how long do they run? *Thousands; some take seconds.*
- Fixed-rate or fixed-delay for recurring jobs? *Support fixed delay; mention fixed rate.*
- Persistence across restarts? *Not needed in-process; that's the distributed version.*

### Requirements
**Functional**
- `schedule(job, delay)`, `scheduleRecurring(job, delay, period)`, `cancel(id)`, `shutdown()`.

**Non-functional**
- Jobs run close to their due time; long jobs don't block others.
- A failing job doesn't kill the scheduler; no busy-waiting (no CPU spin).

### Use cases
| Actor | Use case |
|---|---|
| Application code | Schedule, schedule recurring, cancel |
| Ops | Shutdown gracefully |

### Entities
| Class | Responsibility |
|---|---|
| `ScheduledTask` | id, job (Runnable), next run time, period, cancelled flag |
| `TaskScheduler` | Heap of tasks, dispatcher thread, worker pool |
| Worker pool | `ExecutorService` running jobs |

### Relationships
- `TaskScheduler` **composed of** its queue, dispatcher thread and worker pool.
- `ScheduledTask` **wraps** a `Runnable` (Command).

### Class diagram
```mermaid
classDiagram
    class TaskScheduler { -PriorityQueue~ScheduledTask~ queue -Map~String,ScheduledTask~ byId -ExecutorService workers -Thread dispatcher +schedule(Runnable, long delayMs) String +scheduleRecurring(Runnable, long delayMs, long periodMs) String +cancel(String id) +close() }
    class ScheduledTask { -String id -Runnable job -long nextRun -long periodMs -boolean cancelled }
    class Runnable { <<interface>> +run() }
    TaskScheduler *-- ScheduledTask
    ScheduledTask --> Runnable : command
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Command** | `Runnable` job inside `ScheduledTask` | Jobs are objects that can be stored, ordered, cancelled and retried. |
| **Producer–consumer** | Dispatcher → worker pool | Separates "when to run" from "running"; slow jobs don't delay the clock. |
| **Strategy** (extension) | Recurrence (fixed delay, fixed rate, cron) | Different rules compute the next run time. |

### Main flow
```mermaid
sequenceDiagram
    participant A as App
    participant S as TaskScheduler
    participant D as Dispatcher thread
    participant W as Worker pool
    A->>S: scheduleRecurring(job, 0, 5000)
    S->>S: push to heap, notify dispatcher
    D->>D: wait until heap.peek().nextRun
    D->>S: poll due task
    D->>W: execute(job)
    W->>W: run job
    W->>S: reschedule (nextRun = now + period)
```

### Code
```java
final class TaskScheduler implements AutoCloseable {
    private static final class ScheduledTask {
        final String id = UUID.randomUUID().toString(); final Runnable job; final long periodMs; volatile long nextRun; volatile boolean cancelled;
        ScheduledTask(Runnable job, long nextRun, long periodMs) { this.job = job; this.nextRun = nextRun; this.periodMs = periodMs; }
    }
    private final PriorityQueue<ScheduledTask> queue = new PriorityQueue<>(Comparator.comparingLong(t -> t.nextRun));
    private final Map<String, ScheduledTask> byId = new ConcurrentHashMap<>();
    private final ExecutorService workers; private final Thread dispatcher; private volatile boolean running = true;
    TaskScheduler(int threads) {
        workers = Executors.newFixedThreadPool(threads);
        dispatcher = new Thread(this::loop, "scheduler-dispatcher");
        dispatcher.setDaemon(true); dispatcher.start();
    }
    String schedule(Runnable job, long delayMs) { return add(new ScheduledTask(job, System.currentTimeMillis() + delayMs, 0)); }
    String scheduleRecurring(Runnable job, long delayMs, long periodMs) {
        if (periodMs <= 0) throw new IllegalArgumentException("period must be positive");
        return add(new ScheduledTask(job, System.currentTimeMillis() + delayMs, periodMs));
    }
    private String add(ScheduledTask t) {
        byId.put(t.id, t);
        synchronized (queue) { queue.add(t); queue.notifyAll(); }             // wake dispatcher: new task may be earliest
        return t.id;
    }
    boolean cancel(String id) { ScheduledTask t = byId.remove(id); if (t == null) return false; t.cancelled = true; return true; }   // lazy removal
    private void loop() {
        while (running) {
            ScheduledTask t;
            synchronized (queue) {
                try {
                    while (running && (queue.isEmpty() || queue.peek().nextRun > System.currentTimeMillis())) {
                        if (queue.isEmpty()) queue.wait();
                        else queue.wait(Math.max(1, queue.peek().nextRun - System.currentTimeMillis()));   // sleep until due, no spinning
                    }
                } catch (InterruptedException e) { return; }
                if (!running) return;
                t = queue.poll();
            }
            if (t.cancelled) continue;
            workers.execute(() -> {
                try { t.job.run(); } catch (RuntimeException e) { System.err.println("task " + t.id + " failed: " + e); }   // isolate failures
                if (t.periodMs > 0 && !t.cancelled) {                           // fixed delay: next run counted from completion
                    t.nextRun = System.currentTimeMillis() + t.periodMs;
                    synchronized (queue) { queue.add(t); queue.notifyAll(); }
                } else byId.remove(t.id);
            });
        }
    }
    public void close() { running = false; synchronized (queue) { queue.notifyAll(); } workers.shutdown(); }
}
```

### Concurrency
- The heap is not thread-safe, so every access is inside `synchronized (queue)`. Producers (`schedule`) and the dispatcher coordinate with `wait/notifyAll`: the dispatcher sleeps exactly until the earliest due time and is woken if an earlier task arrives.
- Jobs run on the worker pool, never on the dispatcher, so a 30-second job doesn't delay other tasks.
- Cancellation is lazy: the flag is set and the task is skipped when popped (removing from the middle of a heap is O(n)).
- Fixed-delay rescheduling happens after the job finishes, so a recurring job never overlaps itself.

### Edge cases
- Job throws → logged; recurring job still rescheduled (or stopped after N failures, a policy choice).
- System clock jumps → use `System.nanoTime()` for delays in production code.
- Worker pool saturated → due jobs wait in the executor queue; monitor lag (actual − planned start).
- Shutdown → stop accepting new tasks, let running jobs finish (or interrupt after a timeout).

### Extensibility
- **Cron expressions** → a `Recurrence` strategy computing the next time.
- **Fixed rate** → next = previous planned time + period (may overlap; guard with a running flag).
- **Priorities** → tie-break the heap by priority.
- **Persistence / distribution** → tasks in a database with leases (see the distributed job scheduler HLD).

### How to present it in the interview
1. Clarify one-off vs recurring, fixed delay vs rate.
2. Data structure choice: min-heap by next run time.
3. Dispatcher + worker pool separation; draw it.
4. Code the dispatcher loop with timed wait and wake-up on earlier tasks.
5. Cancellation, failures, shutdown.

### Follow-ups
- Why not one thread per task with `sleep`? Thousands of threads waste memory and context switches; one dispatcher plus a small pool scales.
- How does `ScheduledThreadPoolExecutor` do it? A `DelayedWorkQueue` (a heap) where worker threads themselves wait for the head's delay, with a leader-follower optimisation.

## Design an in-memory Pub/Sub system
id: lld-pub-sub-system
level: Hard
time: 45
type: design
tags: lld, pub sub, kafka, topics, offsets, consumer groups, observer
compile: yes
related: kafka-fundamentals, observer-pattern, hld-message-queues

### Quick
A `Broker` holds named `Topic`s. Each topic is an **append-only log** of messages with offsets (like a single Kafka partition). Publishers append; **consumer groups** each keep their own **committed offset**, so every group gets every message once, and consumers in different groups don't affect each other. Consumers **poll** (with long-polling) and **commit** after processing, which gives at-least-once delivery and allows replay by seeking to an older offset.

### Problem
Design a simple in-memory message broker: create topics, publish messages, and let multiple independent subscribers consume them in order, with the ability to replay.

### Clarifying questions
- Push or pull? *Pull (poll) like Kafka; push can be added.*
- Ordering? *Per topic, in publish order.*
- Multiple subscribers per topic? *Yes, independent groups.*
- Delivery guarantee? *At least once: commit after processing.*
- Retention? *Keep all in memory for now; mention retention limits.*

### Requirements
**Functional**
- Create topic; publish; subscribe as a consumer group; poll a batch; commit offset; seek/replay.

**Non-functional**
- Ordered per topic; groups isolated; thread-safe for concurrent publishers and consumers.
- Consumers can wait for new messages without busy-polling.

### Use cases
| Actor | Use case |
|---|---|
| Publisher | Publish to topic |
| Consumer | Poll, process, commit; replay from an offset |
| Admin | Create/delete topics, set retention |

### Entities
| Class | Responsibility |
|---|---|
| `Broker` | Topic registry; routes calls |
| `Topic` | Append-only message log; committed offsets per group |
| `Message` | offset, key, payload, timestamp (immutable) |
| `Consumer` | Group id; poll → process → commit loop |

### Relationships
- `Broker` **composed of** `Topic`s.
- `Topic` **composed of** `Message`s and group offsets.
- `Consumer` **uses** the `Broker` with a group id.

### Class diagram
```mermaid
classDiagram
    class Broker { -Map~String,Topic~ topics +create(String) +publish(topic, payload) long +poll(topic, group, max, waitMs) List~Message~ +commit(topic, group, offset) +seek(topic, group, offset) }
    class Topic { -List~Message~ log -Map~String,Long~ committed +append(payload) long +read(group, max, waitMs) List~Message~ +commit(group, offset) }
    class Message { <<record>> +long offset +String payload +Instant at }
    class Consumer { -String group -Broker broker +runOnce(Consumer~Message~ handler) }
    Broker *-- Topic
    Topic *-- Message
    Consumer --> Broker
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Publish–subscribe** (Observer via a broker) | Broker between publishers and groups | Publishers don't know subscribers; adding a consumer group needs no publisher change. |
| **Log + offsets** | `Topic` | Consumers track position themselves; replay is just moving an offset. Much simpler than per-subscriber queues. |
| **Guarded suspension** | `wait/notifyAll` in `read` | Consumers block until data arrives instead of spinning. |

### Main flow
```mermaid
sequenceDiagram
    participant P as Publisher
    participant T as Topic "orders"
    participant G1 as Group "billing"
    participant G2 as Group "analytics"
    P->>T: append(order-1) → offset 0
    P->>T: append(order-2) → offset 1
    G1->>T: read(from committed=0, max 10)
    T-->>G1: [0, 1]
    G1->>G1: process
    G1->>T: commit(2)
    G2->>T: read(from committed=0)
    T-->>G2: [0, 1] (independent position)
```

### Code
```java
record Message(long offset, String payload, Instant at) {}
final class Topic {
    private final List<Message> log = new ArrayList<>();
    private final Map<String, Long> committed = new HashMap<>();
    synchronized long append(String payload) {
        long off = log.size();
        log.add(new Message(off, payload, Instant.now()));
        notifyAll();                                                        // wake long-polling consumers
        return off;
    }
    synchronized List<Message> read(String group, int max, long waitMs) throws InterruptedException {
        long from = committed.getOrDefault(group, 0L);
        long deadline = System.currentTimeMillis() + waitMs;
        while (from >= log.size()) {                                       // long polling, robust to spurious wake-ups
            long left = deadline - System.currentTimeMillis();
            if (left <= 0) return List.of();
            wait(left);
        }
        int end = (int) Math.min(log.size(), from + max);
        return List.copyOf(log.subList((int) from, end));                  // reading does NOT advance the offset
    }
    synchronized void commit(String group, long nextOffset) {
        if (nextOffset > log.size()) throw new IllegalArgumentException("offset beyond end of log");
        committed.merge(group, nextOffset, Math::max);                     // commits never move backwards...
    }
    synchronized void seek(String group, long offset) { committed.put(group, offset); }   // ...except explicit replay
}
final class Broker {
    private final Map<String, Topic> topics = new ConcurrentHashMap<>();
    void create(String name) { topics.putIfAbsent(name, new Topic()); }
    long publish(String topic, String msg) { return get(topic).append(msg); }
    List<Message> poll(String topic, String group, int max, long waitMs) throws InterruptedException { return get(topic).read(group, max, waitMs); }
    void commit(String topic, String group, long nextOffset) { get(topic).commit(group, nextOffset); }
    void seek(String topic, String group, long offset) { get(topic).seek(group, offset); }
    private Topic get(String t) { Topic x = topics.get(t); if (x == null) throw new IllegalArgumentException("no topic " + t); return x; }
}
final class GroupConsumer {
    private final Broker broker; private final String topic, group;
    GroupConsumer(Broker broker, String topic, String group) { this.broker = broker; this.topic = topic; this.group = group; }
    int runOnce(java.util.function.Consumer<Message> handler) throws InterruptedException {
        List<Message> batch = broker.poll(topic, group, 100, 200);
        for (Message m : batch) handler.accept(m);                         // if this throws, nothing is committed → redelivery
        if (!batch.isEmpty()) broker.commit(topic, group, batch.get(batch.size() - 1).offset() + 1);
        return batch.size();
    }
}
```

### Concurrency
- All topic operations are `synchronized` on the topic, so appends get sequential offsets and reads see a consistent log. Different topics don't contend.
- Long polling uses `wait(timeout)` in a loop (spurious wake-ups are re-checked) and `notifyAll()` on append.
- Two consumers in the same group would read the same batch from the same committed offset. Real systems split a topic into **partitions** and assign each partition to one consumer in a group; that's the extension.

### Edge cases
- Consumer crashes after processing but before commit → messages redelivered (at-least-once), so handlers must be idempotent.
- Commit with an older offset → ignored (`Math::max`), except via explicit `seek`.
- Unbounded memory → retention by time/size: drop old segments and track a log start offset.
- Slow consumer → its lag grows; others are unaffected.

### Extensibility
- **Partitions** with key-based routing (`hash(key) % n`) for ordering per key and parallelism.
- **Push delivery** → a dispatcher thread per subscription calling a callback.
- **Dead-letter topic** for messages that fail N times.
- **Persistence** → append to segment files and memory-map them (Kafka's design).

### How to present it in the interview
1. Clarify pull vs push, ordering and delivery guarantee.
2. Explain the log + offsets model and why it beats per-subscriber queues.
3. Diagram Broker/Topic/Message/Consumer.
4. Code append/read/commit with long polling.
5. Discuss at-least-once, partitions and retention.

### Follow-ups
- How do you get exactly-once processing? Idempotent consumers (dedupe by message id) or committing offsets in the same transaction as the side effect.
- Why does Kafka scale so well? Sequential disk writes, page cache, zero-copy sends, partitioning, and consumers tracking their own offsets.

## Design a Meeting Room Booking system
id: lld-meeting-room-booking
level: Medium
time: 40
type: design
tags: lld, meeting room, calendar, interval overlap, treemap, strategy
compile: yes
run: yes
related: meeting-rooms-ii, lld-hotel-booking, merge-intervals

### Quick
Each `Room` has a calendar of bookings stored in a **`TreeMap` keyed by start time**. A new booking [s, e) fits if the booking that starts at or before `s` ends by `s`, and the next booking starts at or after `e`: two O(log n) lookups. Booking is check-and-insert under a **per-room lock**. A **`RoomSelectionStrategy`** finds a room by capacity and equipment (smallest suitable room first). Times are half-open intervals so back-to-back meetings are allowed.

### Problem
Employees book meeting rooms for time slots. The system finds a free room that fits the attendees and equipment, prevents double booking, and supports cancellation and recurring meetings.

### Clarifying questions
- Find any free room or book a specific room? *Both.*
- Room attributes? *Capacity, video conferencing, whiteboard.*
- Recurring meetings? *Weekly; book all occurrences or none.*
- Time granularity? *Minutes; meetings within one day.*

### Requirements
**Functional**
- Book a specific room or the best available room for [start, end) with N people and features.
- Cancel; list a room's schedule; recurring bookings.

**Non-functional**
- No overlapping bookings per room, even with concurrent requests.
- Availability checks fast (log n per room).

### Use cases
| Actor | Use case |
|---|---|
| Employee | Search free rooms, book, cancel, book recurring |
| Admin | Add rooms with capacity and features |

### Entities
| Class | Responsibility |
|---|---|
| `Room` | id, capacity, features, `RoomCalendar` |
| `RoomCalendar` | TreeMap of bookings by start; overlap checks |
| `Booking` | id, room, start, end, organiser |
| `RoomSelectionStrategy` | Picks a room for a request |
| `BookingService` | Book/cancel, recurring all-or-nothing |

### Relationships
- `Room` **composed of** its `RoomCalendar`; the calendar **composed of** `Booking`s.
- `BookingService` **aggregates** rooms and **depends on** `RoomSelectionStrategy`.

### Class diagram
```mermaid
classDiagram
    class Room { <<record>> +String id +int capacity +Set~String~ features +RoomCalendar calendar }
    class RoomCalendar { -TreeMap~Long,Booking~ byStart +isFree(start, end) boolean +tryBook(Booking) boolean +cancel(Booking) }
    class Booking { <<record>> +String id +String room +long start +long end +String organiser }
    class RoomSelectionStrategy { <<interface>> +candidates(List~Room~, int people, Set~String~ features) List~Room~ }
    class SmallestFitFirst
    class BookingService { +bookAny(start, end, people, features, organiser) Booking +bookRecurring(...) List~Booking~ +cancel(Booking) }
    Room *-- RoomCalendar
    RoomCalendar *-- Booking
    BookingService o-- Room
    BookingService --> RoomSelectionStrategy
    RoomSelectionStrategy <|.. SmallestFitFirst
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `RoomSelectionStrategy` | "Smallest room that fits" vs "nearest to my floor" vs "prefer rooms with VC" are policies that change. |
| **Sorted map interval index** | `RoomCalendar` | Overlap check in O(log n) without scanning all bookings. |
| **All-or-nothing with compensation** | Recurring bookings | Book each occurrence; on the first conflict cancel the ones already made. |

### Main flow
```mermaid
sequenceDiagram
    participant E as Employee
    participant S as BookingService
    participant St as RoomSelectionStrategy
    participant C as RoomCalendar(R2)
    E->>S: bookAny(10:00–11:00, 6 people, {VC})
    S->>St: candidates(rooms, 6, {VC})
    St-->>S: [R2 (cap 6), R5 (cap 10)]
    S->>C: tryBook(10:00–11:00) [lock per room]
    C->>C: floorEntry(10:00).end ≤ 10:00 and ceilingEntry(10:00).start ≥ 11:00
    C-->>S: true
    S-->>E: Booking in R2
```

### Code
```java
record Booking(String id, String room, long start, long end, String organiser) {}
final class RoomCalendar {
    private final TreeMap<Long, Booking> byStart = new TreeMap<>();
    synchronized boolean isFree(long s, long e) {
        Map.Entry<Long, Booking> prev = byStart.floorEntry(s), next = byStart.ceilingEntry(s);
        return (prev == null || prev.getValue().end() <= s) && (next == null || next.getKey() >= e);
    }
    synchronized boolean tryBook(Booking b) {
        if (b.start() >= b.end()) throw new IllegalArgumentException("end must be after start");
        if (!isFree(b.start(), b.end())) return false;                       // check + insert under one lock
        byStart.put(b.start(), b);
        return true;
    }
    synchronized void cancel(Booking b) { byStart.remove(b.start(), b); }
    synchronized List<Booking> schedule() { return List.copyOf(byStart.values()); }
}
record Room(String id, int capacity, Set<String> features, RoomCalendar calendar) {}
interface RoomSelectionStrategy { List<Room> candidates(List<Room> rooms, int people, Set<String> features); }
final class SmallestFitFirst implements RoomSelectionStrategy {
    public List<Room> candidates(List<Room> rooms, int people, Set<String> features) {
        return rooms.stream().filter(r -> r.capacity() >= people && r.features().containsAll(features))
                .sorted(Comparator.comparingInt(Room::capacity)).toList();   // don't waste big rooms on small meetings
    }
}
final class BookingService {
    private final List<Room> rooms; private final RoomSelectionStrategy strategy;
    BookingService(List<Room> rooms, RoomSelectionStrategy strategy) { this.rooms = List.copyOf(rooms); this.strategy = strategy; }
    Optional<Booking> bookAny(long start, long end, int people, Set<String> features, String organiser) {
        for (Room r : strategy.candidates(rooms, people, features)) {
            Booking b = new Booking(UUID.randomUUID().toString(), r.id(), start, end, organiser);
            if (r.calendar().tryBook(b)) return Optional.of(b);              // a racing booking may take it: try the next room
        }
        return Optional.empty();
    }
    List<Booking> bookRecurring(Room room, long start, long end, long everyMs, int times, String organiser) {
        List<Booking> made = new ArrayList<>();
        for (int i = 0; i < times; i++) {
            Booking b = new Booking(UUID.randomUUID().toString(), room.id(), start + i * everyMs, end + i * everyMs, organiser);
            if (!room.calendar().tryBook(b)) { made.forEach(room.calendar()::cancel); throw new IllegalStateException("conflict on occurrence " + (i + 1)); }
            made.add(b);
        }
        return made;
    }
}
class Main {
    public static void main(String[] args) {
        RoomCalendar c = new RoomCalendar();
        if (!c.tryBook(new Booking("1", "R1", 10, 20, "a"))) throw new AssertionError();
        if (c.tryBook(new Booking("2", "R1", 15, 25, "b"))) throw new AssertionError("overlap allowed");
        if (!c.tryBook(new Booking("3", "R1", 20, 30, "c"))) throw new AssertionError("back-to-back rejected");
        Room small = new Room("S", 4, Set.of("VC"), new RoomCalendar()), big = new Room("B", 12, Set.of("VC"), new RoomCalendar());
        BookingService svc = new BookingService(List.of(big, small), new SmallestFitFirst());
        if (!svc.bookAny(0, 60, 3, Set.of("VC"), "x").orElseThrow().room().equals("S")) throw new AssertionError("smallest fit first");
        if (!svc.bookAny(0, 60, 3, Set.of("VC"), "y").orElseThrow().room().equals("B")) throw new AssertionError("falls back to next room");
    }
}
```

### Concurrency
- Each `RoomCalendar` is locked independently, so bookings for different rooms run in parallel.
- `tryBook` does the overlap check and the insert under the same lock: no gap for a second request to slip in.
- In a database, use an exclusion constraint (PostgreSQL `EXCLUDE USING gist (room WITH =, tstzrange(start, end) WITH &&)`) or `SELECT ... FOR UPDATE` on the room row before inserting.

### Edge cases
- Back-to-back meetings (10–11 and 11–12) → allowed because intervals are half-open [start, end).
- Zero-length or reversed interval → rejected.
- Recurring series with one conflict → all-or-nothing, with already-made bookings cancelled.
- Time zones → store instants (UTC); convert only for display.

### Extensibility
- "Find me a time when these 5 people and a room are free" → merge attendees' busy intervals, then scan free gaps.
- Auto-release if nobody checks in within 10 minutes → scheduled job.
- Buildings/floors → room attributes and a proximity strategy.

### How to present it in the interview
1. Clarify specific vs any room, recurring, intervals.
2. Explain the TreeMap overlap check (floor/ceiling); it's the key algorithm.
3. Strategy for room selection.
4. Code `tryBook` and `bookAny`, then recurring all-or-nothing.
5. Concurrency and the database constraint alternative.

### Follow-ups
- Minimum rooms needed for a set of meetings? Sort starts and ends (or a min-heap of end times): LeetCode 253 "Meeting Rooms II".
- Why `TreeMap` and not a list? A list needs O(n) scan per check; the TreeMap gives O(log n) lookups.

## Design an Inventory Management System
id: lld-inventory-management
level: Medium
time: 40
type: design
tags: lld, inventory, reservation, warehouse, observer, ledger, concurrency
compile: yes
related: hld-amazon, observer-pattern, lld-shopping-cart

### Quick
Track stock per **SKU per warehouse** as `onHand` and `reserved`; **available = onHand − reserved**. Orders **reserve** stock at checkout (atomically, only if available), **fulfil** at shipping (reduce both) or **release** on cancel/timeout. Every change is written to an append-only **movement journal** for audit and reconciliation. Low-stock alerts are **observers**; warehouse choice for an order is a **strategy**.

### Problem
Design the inventory component of an e-commerce company with several warehouses: receive stock, reserve it for orders, ship, handle returns, and alert when stock runs low.

### Clarifying questions
- Multiple warehouses? *Yes; an order line ships from one warehouse.*
- When is stock taken: add to cart, checkout, or payment? *Reserved at checkout, deducted at shipping.*
- Reservation timeout? *15 minutes if payment doesn't complete.*
- Backorders? *Out of scope.*

### Requirements
**Functional**
- Receive stock; reserve; release; fulfil; return; query availability per SKU (total and per warehouse).
- Low-stock alerts; movement history.

**Non-functional**
- Never oversell under concurrent orders.
- Every change auditable; numbers can be reconciled with physical counts.

### Use cases
| Actor | Use case |
|---|---|
| Warehouse staff | Receive stock, record damaged items |
| Order service | Reserve, release, fulfil |
| Customer service | Process returns |
| Purchasing | Low-stock alerts |

### Entities
| Class | Responsibility |
|---|---|
| `StockLevel` | onHand, reserved for one SKU in one warehouse; atomic operations |
| `Movement` | sku, warehouse, delta, reason, time (journal entry) |
| `InventoryService` | Facade: receive, reserve, release, fulfil, return |
| `WarehouseSelector` | Strategy: which warehouse serves an order |
| `StockListener` | Observer for low-stock events |

### Relationships
- `InventoryService` **composed of** `StockLevel`s keyed by (sku, warehouse) and the movement journal.
- `InventoryService` **depends on** `WarehouseSelector` and `StockListener`s.

### Class diagram
```mermaid
classDiagram
    class StockLevel { -int onHand -int reserved +reserve(int) boolean +release(int) +fulfil(int) +receive(int) +available() int }
    class Movement { <<record>> +String sku +String warehouse +int delta +String reason +Instant at }
    class InventoryService { -Map~String,StockLevel~ levels -List~Movement~ journal +receive(sku, wh, qty) +reserve(sku, qty) Optional~String~ +release(sku, wh, qty) +fulfil(sku, wh, qty) +available(sku) int }
    class WarehouseSelector { <<interface>> +order(String sku, List~String~ warehouses) List~String~ }
    class StockListener { <<interface>> +lowStock(String sku, String wh, int available) }
    InventoryService *-- StockLevel
    InventoryService *-- Movement
    InventoryService --> WarehouseSelector
    InventoryService o-- StockListener
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Observer** | `StockListener` | Purchasing, dashboards and "back in stock" emails react to stock events without the service knowing them. |
| **Strategy** | `WarehouseSelector` | Nearest warehouse, cheapest shipping or most stock: business rules change. |
| **Event sourcing (light)** | Movement journal | The journal is the audit trail; levels can be rebuilt from it to reconcile. |
| **Facade** | `InventoryService` | Callers use business operations, not raw counters. |

### Main flow
```mermaid
sequenceDiagram
    participant O as OrderService
    participant I as InventoryService
    participant W as WarehouseSelector
    participant L as StockLevel(sku@BLR)
    O->>I: reserve(sku, 2)
    I->>W: order(sku, warehouses)
    W-->>I: [BLR, MUM]
    I->>L: reserve(2) (available ≥ 2?)
    L-->>I: true
    I-->>O: reserved at BLR
    Note over O,I: payment OK → fulfil(sku, BLR, 2); timeout → release(sku, BLR, 2)
```

### Code
```java
final class StockLevel {
    private int onHand, reserved;
    synchronized boolean reserve(int qty) { if (onHand - reserved < qty) return false; reserved += qty; return true; }
    synchronized void release(int qty) { if (qty > reserved) throw new IllegalStateException("releasing more than reserved"); reserved -= qty; }
    synchronized void fulfil(int qty) { if (qty > reserved) throw new IllegalStateException("fulfilling unreserved stock"); reserved -= qty; onHand -= qty; }
    synchronized void receive(int qty) { if (qty <= 0) throw new IllegalArgumentException("qty"); onHand += qty; }
    synchronized int available() { return onHand - reserved; }
}
record Movement(String sku, String warehouse, int delta, String reason, Instant at) {}
interface WarehouseSelector { List<String> order(String sku, List<String> warehouses); }
interface StockListener { void lowStock(String sku, String wh, int available); }
final class InventoryService {
    private final Map<String, StockLevel> levels = new ConcurrentHashMap<>();       // key: sku@warehouse
    private final List<Movement> journal = new CopyOnWriteArrayList<>();
    private final List<String> warehouses; private final WarehouseSelector selector;
    private final List<StockListener> listeners = new CopyOnWriteArrayList<>(); private final int lowStockThreshold;
    InventoryService(List<String> warehouses, WarehouseSelector selector, int lowStockThreshold) { this.warehouses = List.copyOf(warehouses); this.selector = selector; this.lowStockThreshold = lowStockThreshold; }
    void subscribe(StockListener l) { listeners.add(l); }
    private StockLevel level(String sku, String wh) { return levels.computeIfAbsent(sku + "@" + wh, k -> new StockLevel()); }
    void receive(String sku, String wh, int qty) { level(sku, wh).receive(qty); journal.add(new Movement(sku, wh, qty, "RECEIVE", Instant.now())); }
    Optional<String> reserve(String sku, int qty) {
        for (String wh : selector.order(sku, warehouses)) {
            StockLevel l = level(sku, wh);
            if (l.reserve(qty)) {                                              // atomic check-and-reserve
                int left = l.available();
                if (left <= lowStockThreshold) listeners.forEach(x -> x.lowStock(sku, wh, left));
                return Optional.of(wh);
            }
        }
        return Optional.empty();                                               // out of stock everywhere
    }
    void release(String sku, String wh, int qty) { level(sku, wh).release(qty); }
    void fulfil(String sku, String wh, int qty) { level(sku, wh).fulfil(qty); journal.add(new Movement(sku, wh, -qty, "SHIP", Instant.now())); }
    void returned(String sku, String wh, int qty, boolean resellable) {
        if (resellable) receive(sku, wh, qty); else journal.add(new Movement(sku, wh, 0, "RETURN_DAMAGED", Instant.now()));
    }
    int available(String sku) { return warehouses.stream().mapToInt(wh -> level(sku, wh).available()).sum(); }
    int journalTotal(String sku, String wh) { return journal.stream().filter(m -> m.sku().equals(sku) && m.warehouse().equals(wh)).mapToInt(Movement::delta).sum(); }   // reconciliation
}
```

### Concurrency
- The oversell race: 100 buyers for the last 5 units. `StockLevel.reserve` checks and increments `reserved` inside one `synchronized` method per SKU-warehouse, so the 6th reservation fails. Different SKUs never contend.
- In a database: `UPDATE stock SET reserved = reserved + :q WHERE sku = :s AND wh = :w AND on_hand - reserved >= :q` and check that one row was updated. For flash sales, pre-load counts into Redis and decrement with a Lua script.

### Edge cases
- Reservation never paid → a timeout job releases it (store reservation id + expiry).
- Physical count differs from the system → an adjustment movement with a reason; never edit counts silently.
- Return of a damaged item → doesn't go back to sellable stock.
- Splitting an order line across warehouses → extension of the selector (partial reservations with compensation).

### Extensibility
- Batches/expiry dates (FEFO for groceries) → `StockLevel` per batch and a selector that picks the earliest expiry.
- Transfers between warehouses → paired movements (−X at source, +X at destination).
- Back-in-stock notifications → a listener on `receive`.

### How to present it in the interview
1. Clarify when stock is reserved vs deducted.
2. Introduce onHand / reserved / available; it answers most follow-ups.
3. Patterns: Observer for alerts, Strategy for warehouse choice, journal for audit.
4. Code `StockLevel` and `reserve` across warehouses.
5. Oversell race and its database/Redis versions.

### Follow-ups
- Why keep a journal if we have counts? Counts say *what*, the journal says *why*; it enables audits, debugging and rebuilding counts.
- How do you handle millions of flash-sale requests? Queue them, reserve in Redis atomically, and process orders asynchronously.

## Design a Digital Wallet
id: lld-digital-wallet
level: Hard
time: 45
type: design
tags: lld, wallet, ledger, double entry, idempotency, deadlock, lock ordering
compile: yes
run: yes
related: hld-payment-system, lld-payment-gateway, java-deadlock

### Quick
Each user has a `Wallet` with a balance in minor units. A **transfer** debits one wallet and credits another atomically, guarded by an **idempotency key** (the same transfer request is applied once), and writes **two ledger entries** that sum to zero (double-entry bookkeeping). Both wallets are locked in a **global order** (by id) so two opposite transfers can't deadlock. Balances can always be rebuilt from the ledger.

### Problem
Design a wallet like Paytm/PhonePe: users add money, pay merchants, transfer to friends, and see history. Money must never be created or lost.

### Clarifying questions
- Operations? *Add money (top-up), transfer P2P, pay merchant, withdraw to bank.*
- Limits? *Daily limits and KYC tiers; mention.*
- Currency? *Single currency, integer paise.*
- Retries from the app? *Yes; must not double-debit.*

### Requirements
**Functional**
- Create wallet; top-up; transfer; pay; view balance and transaction history.

**Non-functional**
- Atomic transfers; no negative balances; idempotent requests; full audit trail.
- High concurrency without deadlocks.

### Use cases
| Actor | Use case |
|---|---|
| User | Top up, send money, pay, view history |
| Merchant | Receive payments |
| System | Reconcile ledger with balances |

### Entities
| Class | Responsibility |
|---|---|
| `Wallet` | id, owner, balance; debit/credit with invariants |
| `LedgerEntry` | txn id, wallet id, signed amount, time (immutable) |
| `Transaction` | id (idempotency key), type, from, to, amount, status |
| `WalletService` | Transfer with locking, idempotency, ledger writes |
| `LimitPolicy` | Daily/KYC limits (strategy) |

### Relationships
- `WalletService` **aggregates** `Wallet`s and **is composed of** the ledger.
- Each `Transaction` **produces** two `LedgerEntry`s.
- `WalletService` **depends on** `LimitPolicy`.

### Class diagram
```mermaid
classDiagram
    class Wallet { -String id -long balance +debit(long) +credit(long) +balance() long }
    class LedgerEntry { <<record>> +String txnId +String walletId +long signedAmount +Instant at }
    class WalletService { -Map~String,Wallet~ wallets -Set~String~ processed -List~LedgerEntry~ ledger +topUp(txnId, walletId, amount) +transfer(txnId, from, to, amount) boolean +history(walletId) List~LedgerEntry~ }
    class LimitPolicy { <<interface>> +check(walletId, amount) }
    WalletService o-- Wallet
    WalletService *-- LedgerEntry
    WalletService --> LimitPolicy
```

### Design patterns
| Pattern | Where | Why |
|---|---|---|
| **Double-entry ledger** | `LedgerEntry` pairs | Every transfer is −X and +X; the ledger always sums to zero, so lost or created money is detectable. |
| **Idempotent command** | Transaction id | App retries after timeouts must not move money twice. |
| **Ordered locking** | Lock wallets by id order | Prevents deadlock when A→B and B→A run at once. |
| **Strategy** | `LimitPolicy` | KYC tiers and regulatory limits change. |

### Main flow
```mermaid
sequenceDiagram
    participant U as User app
    participant S as WalletService
    participant A as Wallet A
    participant B as Wallet B
    U->>S: transfer(txn=t1, A→B, ₹500)
    S->>S: lock min(A,B) then max(A,B)
    S->>S: t1 already processed? no
    S->>A: debit(50000)
    S->>B: credit(50000)
    S->>S: ledger += (t1, A, −50000), (t1, B, +50000); mark t1 processed
    S-->>U: success
    U->>S: transfer(t1, …) retry
    S-->>U: already applied (no double debit)
```

### Code
```java
final class Wallet {
    final String id; private long balance;
    Wallet(String id, long balance) { if (balance < 0) throw new IllegalArgumentException("negative"); this.id = id; this.balance = balance; }
    long balance() { return balance; }
    void debit(long amt) { if (amt <= 0) throw new IllegalArgumentException("amount must be positive"); if (balance < amt) throw new IllegalStateException("insufficient balance"); balance -= amt; }
    void credit(long amt) { if (amt <= 0) throw new IllegalArgumentException("amount must be positive"); balance += amt; }
}
record LedgerEntry(String txnId, String walletId, long signedAmount, Instant at) {}
interface LimitPolicy { void check(String walletId, long amount); }
final class WalletService {
    private final Map<String, Wallet> wallets = new ConcurrentHashMap<>();
    private final Set<String> processed = ConcurrentHashMap.newKeySet();
    private final List<LedgerEntry> ledger = new CopyOnWriteArrayList<>();
    private final LimitPolicy limits;
    WalletService(LimitPolicy limits) { this.limits = limits; }
    void open(String id, long initial) { if (wallets.putIfAbsent(id, new Wallet(id, initial)) != null) throw new IllegalStateException("exists"); }
    boolean transfer(String txnId, String fromId, String toId, long amount) {
        if (fromId.equals(toId)) throw new IllegalArgumentException("same wallet");
        Wallet a = get(fromId), b = get(toId);
        limits.check(fromId, amount);
        Wallet first = fromId.compareTo(toId) < 0 ? a : b, second = first == a ? b : a;   // global lock order → no deadlock
        synchronized (first) {
            synchronized (second) {
                if (processed.contains(txnId)) return false;                     // idempotent replay: already applied
                a.debit(amount);                                                 // throws before any change if funds are short
                b.credit(amount);
                Instant now = Instant.now();
                ledger.add(new LedgerEntry(txnId, fromId, -amount, now));        // double entry: the pair sums to zero
                ledger.add(new LedgerEntry(txnId, toId, amount, now));
                processed.add(txnId);                                            // marked only after success
                return true;
            }
        }
    }
    long balance(String id) { Wallet w = get(id); synchronized (w) { return w.balance(); } }
    List<LedgerEntry> history(String id) { return ledger.stream().filter(e -> e.walletId().equals(id)).toList(); }
    long ledgerTotal() { return ledger.stream().mapToLong(LedgerEntry::signedAmount).sum(); }
    private Wallet get(String id) { return Optional.ofNullable(wallets.get(id)).orElseThrow(() -> new NoSuchElementException("wallet " + id)); }
}
class Main {
    public static void main(String[] args) throws Exception {
        WalletService s = new WalletService((w, amt) -> { if (amt > 1_000_000) throw new IllegalStateException("limit"); });
        s.open("A", 10_000); s.open("B", 10_000);
        Thread t1 = new Thread(() -> { for (int i = 0; i < 1000; i++) s.transfer("a" + i, "A", "B", 5); });
        Thread t2 = new Thread(() -> { for (int i = 0; i < 1000; i++) s.transfer("b" + i, "B", "A", 5); });
        t1.start(); t2.start(); t1.join(); t2.join();                         // opposite directions: no deadlock thanks to ordering
        if (s.ledgerTotal() != 0 || s.balance("A") + s.balance("B") != 20_000) throw new AssertionError("money created or lost");
        if (s.transfer("a1", "A", "B", 5)) throw new AssertionError("replay must not apply twice");
    }
}
```

### Concurrency
- **Deadlock**: thread 1 locks A then waits for B; thread 2 locks B then waits for A. Locking both wallets in id order means both threads lock A first, so one simply waits. The demo runs 2,000 opposite transfers to prove it.
- **Idempotency** is checked inside the locks and recorded only after a successful transfer, so a failed attempt (insufficient funds) can be retried.
- **Database version**: one transaction with `SELECT ... FOR UPDATE` on both wallet rows in id order, a unique constraint on `transaction.id`, ledger inserts and balance updates together. Or keep balances only in the ledger and compute them with a materialised running balance.

### Edge cases
- Insufficient balance → nothing changes, transaction marked failed.
- Same request retried after a timeout → returns "already applied".
- Transfer to self → rejected.
- Top-up from a bank succeeded but our credit failed → reconciliation job compares bank statements with ledger entries.
- Very hot merchant wallet (thousands of payments a second) → shard the merchant balance into sub-accounts or credit asynchronously from a queue.

### Extensibility
- **Holds** (authorise now, capture later) → `held` amount like inventory reservations.
- **Cashback / rewards** → separate reward wallet and ledger account type.
- **Multi-currency** → wallet per currency, FX transactions with four ledger entries.
- **Limits by KYC tier** → `LimitPolicy` implementations.

### How to present it in the interview
1. State the invariants: no negative balance, money conserved, no double processing.
2. Ledger + balances; explain double entry.
3. Code `transfer` with ordered locks and idempotency.
4. Walk through the deadlock scenario and why ordering fixes it.
5. Database transaction version and reconciliation.

### Follow-ups
- Why not one global lock? Correct but serialises every transfer in the system; per-wallet locks allow parallel unrelated transfers.
- Optimistic or pessimistic locking for wallets? Hot wallets have high contention, so pessimistic row locks (or a single-writer queue per wallet) behave better than repeated optimistic retries.
