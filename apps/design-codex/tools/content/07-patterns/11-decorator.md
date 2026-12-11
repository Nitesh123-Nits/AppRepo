---
id: decorator
title: Decorator
summary: Add responsibilities to an object dynamically by wrapping it in objects with the same interface — stackable logging, caching, retries, toppings.
---
**Category:** Structural · **Intent:** attach additional responsibilities to an object dynamically; a flexible alternative to subclassing for extending functionality.

## Problem

A `DataSource` reads/writes data. Some callers need compression, some encryption, some both, some also caching and metrics. Subclasses for every combination (`CompressedEncryptedCachedFileDataSource`) explode. You want to **compose** features at runtime.

```mermaid
classDiagram
  class DataStore {
    <<interface>>
    +read(String key) byte[]
    +write(String key, byte[] data)
  }
  DataStore <|.. S3DataStore
  DataStore <|.. DataStoreDecorator
  DataStoreDecorator o-- DataStore : wraps
  DataStoreDecorator <|-- CompressionDecorator
  DataStoreDecorator <|-- EncryptionDecorator
  DataStoreDecorator <|-- MetricsDecorator
```

## Code

```java
public interface DataStore { byte[] read(String key); void write(String key, byte[] data); }

public final class S3DataStore implements DataStore { /* real storage */ 
    public byte[] read(String key) { /* … */ return new byte[0]; }
    public void write(String key, byte[] data) { /* … */ }
}

public abstract class DataStoreDecorator implements DataStore {
    protected final DataStore inner;
    protected DataStoreDecorator(DataStore inner) { this.inner = inner; }
    public byte[] read(String key) { return inner.read(key); }
    public void write(String key, byte[] data) { inner.write(key, data); }
}

public final class CompressionDecorator extends DataStoreDecorator {
    public CompressionDecorator(DataStore inner) { super(inner); }
    @Override public void write(String key, byte[] data) { inner.write(key, Gzip.compress(data)); }
    @Override public byte[] read(String key) { return Gzip.decompress(inner.read(key)); }
}

public final class EncryptionDecorator extends DataStoreDecorator {
    private final Cipher cipher;
    public EncryptionDecorator(DataStore inner, Cipher cipher) { super(inner); this.cipher = cipher; }
    @Override public void write(String key, byte[] data) { inner.write(key, cipher.encrypt(data)); }
    @Override public byte[] read(String key) { return cipher.decrypt(inner.read(key)); }
}

public final class MetricsDecorator extends DataStoreDecorator {
    private final MeterRegistry meters;
    public MetricsDecorator(DataStore inner, MeterRegistry m) { super(inner); this.meters = m; }
    @Override public byte[] read(String key) { return meters.timer("store.read").record(() -> inner.read(key)); }
}

// Order matters: compress BEFORE encrypting (encrypted bytes look random and don't compress)
DataStore store = new MetricsDecorator(
                     new CompressionDecorator(
                        new EncryptionDecorator(new S3DataStore(), cipher)), meterRegistry);
```

On write the call flows Metrics → Compression → Encryption → S3: data is compressed first, then the compressed bytes are encrypted; reads unwind in reverse (decrypt, then decompress). Swap the two wrappers and you'd be compressing ciphertext, which gains nothing. **Wrapping order is semantics** — interviewers love this detail.

## When to use

- Add cross-cutting behaviour (logging, metrics, caching, retries, validation, rate limiting) to objects without changing them.
- Combinations of optional features chosen at runtime (pizza toppings, beverage add-ons, text formatting).

**Costs:** many small objects; debugging stacked wrappers; identity checks (`==`) break; order sensitivity.

## Decorator vs Proxy vs inheritance

- **Proxy:** same interface, *controls access* (lazy init, security, remote), usually created by framework, one layer.
- **Decorator:** same interface, *adds behaviour*, client composes, stackable.
- **Inheritance:** fixed at compile time and per class, not per object.

## Real-world

`java.io`: `new BufferedReader(new InputStreamReader(new FileInputStream(f)))`; `Collections.unmodifiableList/synchronizedList`; Spring `TransactionAwareDataSourceProxy`, `ContentCachingRequestWrapper`; Servlet `HttpServletRequestWrapper`; Resilience4j `Decorators.ofSupplier(...).withRetry(...).withCircuitBreaker(...)`.
