---
id: url-shortener
title: Design a URL Shortener (TinyURL / bit.ly)
level: Easy
companies: Google, Amazon, Microsoft, Meta, Uber, Flipkart, Paytm, Walmart
summary: Generate short aliases for long URLs and redirect at very high read QPS with low latency.
---
The classic warm-up. It tests key generation, read-heavy caching, and database choice. Do it crisply and leave time for the follow-ups (custom aliases, analytics, abuse).

## 1. Requirements

**Functional**
- Given a long URL, return a short URL (`https://sho.rt/aZ3kP9q`).
- Visiting the short URL redirects to the original.
- Optional: custom alias, expiry time, click analytics. Out of scope: user accounts UI, link editing.

**Non-functional**
- Very high availability for redirects (a dead short link is a broken page somewhere on the internet).
- Redirect latency p99 < 50 ms (server side).
- Short codes must be **unique** and **not guessable sequentially** (to avoid enumeration).
- Read-heavy: ~100:1 reads to writes.

## 2. Estimates

- 100M new URLs/month → ~40 writes/s (peak ~100/s).
- Reads 100× → ~4,000/s average, ~10k–20k/s peak.
- 5 years → 6B URLs; ~500 B per record → **3 TB**.
- Code length: base62 → 62⁶ ≈ 57B, 62⁷ ≈ 3.5T. **7 characters** gives ample headroom.
- Cache: 20% of daily hot URLs (~70M reads/day, far fewer unique) → a few GB of Redis.

## 3. API

```http
POST /api/v1/urls
  { "longUrl": "https://…", "customAlias": "summer-sale", "expiresAt": "2027-01-01T00:00:00Z" }
  → 201 { "shortUrl": "https://sho.rt/aZ3kP9q", "code": "aZ3kP9q" }

GET /{code}
  → 301/302 Location: https://…      (404 if unknown, 410 if expired)
```

**301 vs 302:** 301 (permanent) lets browsers cache the redirect → less load, but you lose click analytics after the first visit. **302** (temporary) hits your server every time → accurate analytics. bit.ly-style services use 301 for SEO-friendliness or 302 when analytics matter; state your choice.

## 4. Data model

```sql
urls(code VARCHAR(10) PK, long_url TEXT, user_id BIGINT NULL, created_at, expires_at NULL)
```

Access pattern is a pure key lookup by `code` → a **key-value or wide-column store** (DynamoDB, Cassandra) scales trivially; PostgreSQL sharded by `code` also works at 3 TB. Optional reverse index `hash(long_url) → code` if you want the same long URL to return the same code.

## 5. High-level design

```mermaid
flowchart TB
  C[Client] --> LB[Load balancer]
  LB --> W[Shorten service]
  LB --> R[Redirect service]
  W --> KGS[Key generation: counter ranges]
  W --> DB[(URL store: DynamoDB/Cassandra)]
  R --> CACHE[(Redis cache)]
  R -->|miss| DB
  R -.click event.-> K[[Kafka]]
  K --> AN[Analytics pipeline]
```

- **Write path:** validate URL (scheme, length, blocklist) → get a unique code → write `code → longUrl` → return.
- **Read path:** look up `code` in Redis → miss → DB → populate cache → 302 redirect; publish a click event asynchronously (never block the redirect on analytics).

## 6. Deep dive — generating unique short codes

| Approach | How | Pros | Cons |
|---|---|---|---|
| Hash + truncate | `base62(md5(longUrl))[0..7]` | Stateless; same URL → same code | Collisions → check DB and re-hash with salt; extra round trips |
| Random code | 7 random base62 chars, insert with "if not exists" | Simple, unguessable | Collision retries grow as space fills (negligible at 6B of 3.5T) |
| **Counter + base62** | Unique 64-bit number → base62 | No collisions, short codes | Sequential → guessable; needs a distributed counter |
| Pre-generated key DB (KGS) | Offline service generates unused codes; servers take batches | Fast, no collisions | Extra service; must not hand the same key twice |

**Recommended:** a counter-range approach. A small coordination service (or a DB row / ZooKeeper / etcd) hands each shorten server a **range of 10,000 ids**; servers encode ids locally. To avoid guessable sequences, **permute the id** before encoding (e.g. multiply by a large odd constant mod 2⁴², or apply a Feistel cipher / Hashids-style shuffle).

```java
public final class Base62 {
    private static final char[] ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ".toCharArray();
    public static String encode(long n) {
        if (n == 0) return "0";
        StringBuilder sb = new StringBuilder();
        while (n > 0) { sb.append(ALPHABET[(int) (n % 62)]); n /= 62; }
        return sb.reverse().toString();
    }
}

@Service
public class CodeAllocator {
    private final RangeLeaseRepository leases;          // UPDATE counter SET next = next + 10000 RETURNING next
    private long next = 0, end = 0;

    public synchronized String nextCode() {
        if (next >= end) { long start = leases.leaseRange(10_000); next = start; end = start + 10_000; }
        long id = next++;
        long scrambled = (id * 0x5DEECE66DL) & ((1L << 42) - 1);   // bijective permutation on 42 bits (odd multiplier)
        return Base62.encode(scrambled);                          // 42 bits → at most 8 base62 chars
    }
}
```

If a server crashes, the rest of its range is simply skipped — gaps are fine.

**Custom aliases:** insert with a conditional write (`attribute_not_exists(code)` / `INSERT … ON CONFLICT DO NOTHING`); reserve a namespace so custom codes can't collide with generated ones (e.g. generated codes never contain `-`).

## 7. Deep dive — scaling reads

- Redis cache-aside with TTL; hot links (viral tweets) stay hot. Add an **in-process cache** (Caffeine) on redirect servers for the top few thousand codes to absorb celebrity spikes.
- **Negative caching** for unknown codes (bots scanning random codes) + a Bloom filter of existing codes to avoid DB hits.
- CDN/edge can serve redirects for the hottest links (edge KV like Cloudflare Workers KV).
- Redirect servers are stateless → autoscale horizontally.

## 8. Analytics

Emit `{code, ts, ip-derived country, user agent, referrer}` to Kafka → stream job aggregates clicks per code per hour into a TSDB/ClickHouse; unique visitors via HyperLogLog. Keeps the redirect path fast.

## 9. Failure modes and abuse

- **Malicious URLs:** check against Safe Browsing-type blocklists at creation and asynchronously re-scan; show an interstitial for flagged links.
- **Rate-limit** creation per user/IP; require API keys for bulk.
- **Expiry:** lazily return 410 on read; a background job deletes expired rows (or DB TTL in Cassandra/DynamoDB).
- **DB down:** cache keeps hot links working; the multi-AZ replicated store handles node loss.

## 10. Follow-ups interviewers ask

- *Same long URL twice — same code?* Optional; needs a `hash(longUrl) → code` index; most services return a new code per request (per-user analytics).
- *How do you prevent enumeration?* Permuted ids or random codes; rate limits on 404s.
- *Multi-region?* Globally replicated KV (DynamoDB global tables); writes are rare, conflict-free because codes are unique.

> [!INTERVIEW] The three things to nail: **base62 + 7 chars math, collision-free generation (counter ranges), and a cache-heavy redirect path with async analytics.**
