---
id: logger-framework
title: Design a Logging Framework (like Log4j / SLF4J + Logback)
level: Medium
companies: Amazon, Microsoft, Google, Atlassian, Salesforce, Adobe, Flipkart
summary: Log levels, loggers by name, appenders (console/file), formatters, async non-blocking logging, and configuration.
---
## 1. Requirements

- `logger.info/debug/warn/error(message)` with levels DEBUG < INFO < WARN < ERROR; per-logger minimum level.
- Multiple **appenders** (console, file, remote) each with its own **formatter** and level threshold.
- Loggers obtained by name (`LoggerFactory.getLogger(OrderService.class)`), cached.
- **Thread-safe**; logging must not slow down request threads → asynchronous appender with a bounded queue.
- Configurable at startup.

## 2. Model

```mermaid
classDiagram
  class LoggerFactory { +getLogger(String name)$ Logger }
  class Logger {
    -String name
    -Level level
    -List~Appender~ appenders
    +log(Level l, String msg)
    +info(String msg)
  }
  class Appender { <<interface>> +append(LogEvent e) }
  Appender <|.. ConsoleAppender
  Appender <|.. FileAppender
  Appender <|.. AsyncAppender
  AsyncAppender o-- Appender : delegates
  class Formatter { <<interface>> +format(LogEvent e) String }
  Formatter <|.. PatternFormatter
  Formatter <|.. JsonFormatter
  LoggerFactory --> Logger : caches
  Logger o-- Appender
  ConsoleAppender --> Formatter
  FileAppender --> Formatter
```

**Patterns:** Factory + cache (flyweight-like) for loggers, Strategy (formatters), Observer-ish fan-out to appenders, Decorator (`AsyncAppender` wraps another appender), Producer–Consumer (async queue), Chain of Responsibility (optional level filters / logger hierarchy).

## 3. Code

```java
public enum Level { DEBUG, INFO, WARN, ERROR }
public record LogEvent(Instant time, Level level, String logger, String thread, String message) {}

public interface Formatter { String format(LogEvent e); }
public final class PatternFormatter implements Formatter {
    private static final DateTimeFormatter TS = DateTimeFormatter.ofPattern("HH:mm:ss.SSS").withZone(ZoneId.systemDefault());
    public String format(LogEvent e) { return String.format("%s %-5s [%s] %s - %s", TS.format(e.time()), e.level(), e.thread(), e.logger(), e.message()); }
}
public final class JsonFormatter implements Formatter {
    public String format(LogEvent e) {
        return String.format("{\"ts\":\"%s\",\"level\":\"%s\",\"logger\":\"%s\",\"msg\":\"%s\"}", e.time(), e.level(), e.logger(), e.message().replace("\"", "\\\""));
    }
}

public interface Appender extends AutoCloseable { void append(LogEvent e); default void close() {} }

public final class ConsoleAppender implements Appender {
    private final Formatter formatter; private final Level threshold;
    public ConsoleAppender(Formatter f, Level threshold) { this.formatter = f; this.threshold = threshold; }
    public synchronized void append(LogEvent e) {                     // keep lines from interleaving
        if (e.level().compareTo(threshold) >= 0) System.out.println(formatter.format(e));
    }
}

public final class InMemoryAppender implements Appender {             // stands in for a file appender in the demo
    private final Formatter formatter; private final List<String> lines = Collections.synchronizedList(new ArrayList<>());
    public InMemoryAppender(Formatter f) { formatter = f; }
    public void append(LogEvent e) { lines.add(formatter.format(e)); }
    public List<String> lines() { return lines; }
}

/** Decorator: hands events to a background thread so callers never block on I/O. */
public final class AsyncAppender implements Appender {
    private final Appender delegate;
    private final BlockingQueue<LogEvent> queue;
    private final Thread worker;
    private final AtomicLong dropped = new AtomicLong();
    private volatile boolean running = true;

    public AsyncAppender(Appender delegate, int capacity) {
        this.delegate = delegate; this.queue = new ArrayBlockingQueue<>(capacity);
        this.worker = Thread.ofPlatform().daemon().name("async-log").start(this::drain);
    }
    public void append(LogEvent e) {
        if (!queue.offer(e)) dropped.incrementAndGet();               // policy: drop instead of blocking callers
    }
    private void drain() {
        try {
            while (running || !queue.isEmpty()) {
                LogEvent e = queue.poll(50, TimeUnit.MILLISECONDS);
                if (e != null) delegate.append(e);
            }
        } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
    }
    @Override public void close() {
        running = false;
        try { worker.join(2000); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
    }
    public long dropped() { return dropped.get(); }
}

public final class Logger {
    private final String name; private volatile Level level; private final List<Appender> appenders;
    Logger(String name, Level level, List<Appender> appenders) { this.name = name; this.level = level; this.appenders = appenders; }
    public void setLevel(Level l) { level = l; }
    public boolean isEnabled(Level l) { return l.compareTo(level) >= 0; }
    public void log(Level l, String msg) {
        if (!isEnabled(l)) return;                                    // cheap early exit
        LogEvent e = new LogEvent(Instant.now(), l, name, Thread.currentThread().getName(), msg);
        for (Appender a : appenders) a.append(e);
    }
    public void debug(String m) { log(Level.DEBUG, m); }
    public void info(String m)  { log(Level.INFO, m); }
    public void warn(String m)  { log(Level.WARN, m); }
    public void error(String m) { log(Level.ERROR, m); }
    /** Lazy message construction: no string building when the level is off. */
    public void debug(Supplier<String> m) { if (isEnabled(Level.DEBUG)) log(Level.DEBUG, m.get()); }
}

public final class LoggerFactory {
    private static final Map<String, Logger> LOGGERS = new ConcurrentHashMap<>();
    private static volatile Level defaultLevel = Level.INFO;
    private static volatile List<Appender> appenders = List.of(new ConsoleAppender(new PatternFormatter(), Level.DEBUG));
    private LoggerFactory() {}
    public static void configure(Level level, List<Appender> as) { defaultLevel = level; appenders = List.copyOf(as); LOGGERS.clear(); }
    public static Logger getLogger(String name) { return LOGGERS.computeIfAbsent(name, n -> new Logger(n, defaultLevel, appenders)); }
    public static Logger getLogger(Class<?> c) { return getLogger(c.getName()); }
}

public class Main {
    public static void main(String[] args) throws Exception {
        InMemoryAppender json = new InMemoryAppender(new JsonFormatter());
        try (AsyncAppender async = new AsyncAppender(json, 1024)) {
            LoggerFactory.configure(Level.INFO, List.of(new ConsoleAppender(new PatternFormatter(), Level.WARN), async));
            Logger log = LoggerFactory.getLogger("com.shop.OrderService");
            log.debug(() -> "expensive debug " + 42);              // skipped: level is INFO
            log.info("Order placed id=101");
            log.warn("Payment retry id=101 attempt=2");
            log.error("Payment failed id=101");
        }
        System.out.println("JSON sink received " + json.lines().size() + " lines, first: " + json.lines().get(0));
    }
}
```

## 4. Discussion

- **Async logging:** a bounded queue decouples callers from slow I/O. Choose the **full-queue policy** deliberately: drop (count drops, as above), block (backpressure), or drop below WARN only. Flush on shutdown (`close`).
- **Performance:** early level check; lazy suppliers or parameterised messages (`log.info("id={}", id)`) avoid building strings for disabled levels.
- **Thread safety:** appenders synchronise their own output; loggers are immutable except a volatile level.
- **Hierarchy:** real frameworks resolve levels and appenders by dotted name (`com.shop` → `com.shop.OrderService`) — a chain up the logger tree with additivity.
- **MDC:** a `ThreadLocal<Map>` (trace id, user id) appended to each event — essential for distributed tracing correlation.
- **Rolling file appender:** roll by size/time, compress old files, retention — Strategy for the roll policy.
