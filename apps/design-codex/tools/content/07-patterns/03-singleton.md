---
id: singleton
title: Singleton
summary: Ensure a class has exactly one instance with a global access point — thread-safe implementations, pitfalls, and why DI usually replaces it.
---
**Category:** Creational · **Intent:** ensure a class has only one instance and provide a global point of access to it.

## Problem

Some resources should exist once per process: a configuration registry, an ID generator, a connection pool, a metrics registry. Creating many would waste resources or produce inconsistent state.

```mermaid
classDiagram
  class IdGenerator {
    -IdGenerator INSTANCE$
    -AtomicLong counter
    -IdGenerator()
    +getInstance()$ IdGenerator
    +nextId() long
  }
```

## Implementations

### 1. Eager initialisation (simple, thread-safe)
```java
public final class IdGenerator {
    private static final IdGenerator INSTANCE = new IdGenerator();
    private final AtomicLong counter = new AtomicLong();
    private IdGenerator() {}
    public static IdGenerator getInstance() { return INSTANCE; }
    public long nextId() { return counter.incrementAndGet(); }
}
```

### 2. Lazy, thread-safe: initialisation-on-demand holder (recommended)
```java
public final class ConfigRegistry {
    private ConfigRegistry() { /* load config */ }
    private static class Holder { static final ConfigRegistry INSTANCE = new ConfigRegistry(); }
    public static ConfigRegistry getInstance() { return Holder.INSTANCE; }   // class init is lazy & thread-safe by JLS
}
```

### 3. Double-checked locking (know it, explain `volatile`)
```java
public final class ConnectionPool {
    private static volatile ConnectionPool instance;      // volatile prevents seeing a half-constructed object
    private ConnectionPool() {}
    public static ConnectionPool getInstance() {
        ConnectionPool local = instance;
        if (local == null) {
            synchronized (ConnectionPool.class) {
                local = instance;
                if (local == null) instance = local = new ConnectionPool();
            }
        }
        return local;
    }
}
```

### 4. Enum singleton (Effective Java's choice)
```java
public enum MetricsRegistry {
    INSTANCE;
    private final Map<String, LongAdder> counters = new ConcurrentHashMap<>();
    public void increment(String name) { counters.computeIfAbsent(name, k -> new LongAdder()).increment(); }
}
```
Serialization-safe and reflection-safe for free.

## Breaking singletons (interview favourites)

| Attack | Defence |
|---|---|
| Reflection calls the private constructor | Throw if instance already exists; or use enum |
| Serialization creates a new instance on deserialize | Implement `readResolve()` returning the instance; or enum |
| Cloning | Don't implement `Cloneable` / throw in `clone()` |
| Multiple class loaders | Each loader gets its own "singleton" — be aware in app servers |

## When to use / avoid

- ✔ Truly process-wide, stateless or thread-safe services (registry, logger factory).
- ✘ As a convenient global variable for mutable state — hidden coupling, hard to test (can't substitute a fake), concurrency bugs.
- **Prefer dependency injection:** in Spring, beans are singletons by default **per container** — you get one instance without static access, and tests can inject mocks.

## Real-world

`Runtime.getRuntime()`, `Desktop.getDesktop()`, Spring singleton beans (container-managed, not the GoF static form), logger factories.

> [!INTERVIEW] Expect: "make it thread-safe", "why volatile in DCL?", "how can it break?", "Singleton vs Spring bean scope?" — the holder idiom + enum + DI answer covers all four.
