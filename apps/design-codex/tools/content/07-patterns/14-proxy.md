---
id: proxy
title: Proxy
summary: A stand-in that controls access to a real object — virtual (lazy), protection, remote, caching proxies, and how Spring AOP uses them.
---
**Category:** Structural · **Intent:** provide a surrogate or placeholder for another object to control access to it.

## Kinds of proxy

| Kind | Controls | Example |
|---|---|---|
| Virtual | Expensive creation — create lazily on first use | Hibernate lazy-loaded associations, image placeholders |
| Protection | Who may call what | Authorisation checks before delegating |
| Remote | Location — local object represents a remote one | gRPC/RMI stubs, Feign clients |
| Caching | Repeated expensive calls | Cache results of a slow service |
| Smart reference / logging | Extra bookkeeping around calls | Ref counting, auditing, metrics |

```mermaid
classDiagram
  class ReportService {
    <<interface>>
    +generate(String reportId) Report
  }
  ReportService <|.. RealReportService
  ReportService <|.. SecuredCachingReportProxy
  SecuredCachingReportProxy --> RealReportService : delegates
  Client --> ReportService
```

## Code — protection + caching proxy

```java
public interface ReportService { Report generate(String reportId); }

public final class RealReportService implements ReportService {
    public Report generate(String reportId) { /* heavy SQL + aggregation, seconds */ return new Report(reportId); }
}

public final class SecuredCachingReportProxy implements ReportService {
    private final ReportService real;
    private final AccessPolicy policy;
    private final Map<String, Report> cache = new ConcurrentHashMap<>();

    public SecuredCachingReportProxy(ReportService real, AccessPolicy policy) { this.real = real; this.policy = policy; }

    @Override
    public Report generate(String reportId) {
        User u = SecurityContext.currentUser();
        if (!policy.canView(u, reportId)) throw new AccessDeniedException(reportId);   // protection
        return cache.computeIfAbsent(reportId, real::generate);                         // caching (add TTL in real code)
    }
}
```

## Virtual proxy (lazy loading)

```java
public final class LazyImage implements Image {
    private final String path;
    private volatile Image real;                     // created on first display
    public LazyImage(String path) { this.path = path; }
    public void display() {
        Image r = real;
        if (r == null) synchronized (this) { if ((r = real) == null) real = r = new HighResImage(path); }
        r.display();
    }
}
```

## Dynamic proxies — how Spring does it

Spring wraps beans in proxies to apply `@Transactional`, `@Cacheable`, `@Async`, `@PreAuthorize`, `@Retry`:
- **JDK dynamic proxy** (`java.lang.reflect.Proxy`) when the bean implements interfaces.
- **CGLIB subclass proxy** otherwise (Spring Boot's default is `proxyTargetClass=true`).

```java
ReportService proxy = (ReportService) Proxy.newProxyInstance(
    ReportService.class.getClassLoader(), new Class<?>[]{ReportService.class},
    (p, method, args) -> {
        long t = System.nanoTime();
        try { return method.invoke(real, args); }
        finally { log.info("{} took {} µs", method.getName(), (System.nanoTime() - t) / 1000); }
    });
```

> [!WARN] **Self-invocation pitfall:** calling a `@Transactional` method from another method *in the same class* bypasses the proxy (`this.method()` isn't intercepted) → no transaction. Fix: move the method to another bean, inject self, or use AspectJ weaving. This is one of the most-asked Spring interview questions.

## When to use

- You need to add access control, laziness, caching, remoting or instrumentation **transparently**, keeping the same interface.

## Proxy vs Decorator

Same structure; different intent. Proxy *controls access* to its subject and often manages its lifecycle; Decorator *adds behaviour* and is composed by the client, often stacked.

## Real-world

Spring AOP proxies, Hibernate entity proxies (`LazyInitializationException` when accessed outside a session), Feign/gRPC client stubs, `Collections.unmodifiableList` (protection), CDN/reverse proxies at the system level.
