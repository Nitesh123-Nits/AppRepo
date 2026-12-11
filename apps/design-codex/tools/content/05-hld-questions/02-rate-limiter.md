---
id: rate-limiter
title: Design a Distributed Rate Limiter
level: Medium
companies: Google, Amazon, Microsoft, Stripe, Uber, Atlassian, Razorpay, PhonePe
summary: Limit requests per user/API key/IP across a fleet of servers, with the main algorithms compared and a Redis implementation.
---
## 1. Requirements

**Functional**
- Limit the number of requests a client (user id, API key, IP) can make in a time window, per rule (e.g. 100 req/min on `/search`, 10 req/s burst).
- Return `429 Too Many Requests` with `Retry-After` and `X-RateLimit-*` headers when exceeded.
- Rules configurable without redeploy.

**Non-functional**
- Adds very little latency (< 1–2 ms p99).
- Works across many gateway instances (a **global** limit, not per server).
- Highly available: if the limiter fails, **fail open** (allow) for most APIs; fail closed for sensitive ones (login, OTP).
- Accuracy can be approximate (a few % over the limit is acceptable).

## 2. Where to put it

- **API gateway / edge** (most common): one place, protects all services. Spring Cloud Gateway, Envoy, Kong, NGINX.
- **Service middleware:** for service-specific business limits (e.g. 5 password resets/hour).
- **Client side:** cooperative throttling to respect a partner's quota.

## 3. Algorithms

| Algorithm | Idea | Memory | Bursts | Accuracy |
|---|---|---|---|---|
| **Token bucket** | Bucket of capacity *b* refilled at *r* tokens/s; each request takes a token | 2 numbers/key | Allows bursts up to *b* | Good |
| Leaky bucket | Requests enter a queue drained at a constant rate | Queue/key | Smooths to constant rate | Good; adds delay |
| Fixed window counter | Count per calendar window (`12:01`) | 1 counter/key | 2× burst at window edges | Edge problem |
| Sliding window log | Store timestamp of each request; count those in last *w* | O(requests) | Exact | Exact, memory heavy |
| **Sliding window counter** | Weighted current + previous fixed windows | 2 counters/key | Smooth | ~Approximate, very good in practice |

**Sliding window counter estimate:** `count = current + previous × (1 − elapsed/window)`. E.g. limit 100/min, previous minute 80, current 30, 25% into current minute → 30 + 80 × 0.75 = 90 → allowed.

**Token bucket** is the usual choice (AWS API Gateway, Stripe, Envoy): it expresses both a sustained rate and a burst size.

## 4. High-level design

```mermaid
flowchart TB
  C[Clients] --> GW[API gateway instances]
  GW -->|check + consume atomically| R[(Redis cluster: counters / buckets)]
  GW --> S[Backend services]
  CFG[(Rules store)] --> RS[Rules service] -.push/poll.-> GW
  GW -.metrics.-> M[Monitoring: 429 rate per rule]
```

1. Request arrives → gateway derives the key: `rl:{ruleId}:{apiKey}`.
2. Atomically check-and-update the bucket in Redis (Lua script).
3. Allowed → forward; denied → 429 with headers.
4. Rules are cached in memory in each gateway and refreshed from the rules service.

## 5. Token bucket in Redis (atomic Lua)

```lua
-- KEYS[1] = bucket key; ARGV = capacity, refill_per_sec, now_ms, cost
local cap, rate, now, cost = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3]), tonumber(ARGV[4])
local b = redis.call("HMGET", KEYS[1], "tokens", "ts")
local tokens = tonumber(b[1]) or cap
local ts = tonumber(b[2]) or now
tokens = math.min(cap, tokens + (now - ts) / 1000 * rate)      -- refill since last request
local allowed = tokens >= cost
if allowed then tokens = tokens - cost end
redis.call("HSET", KEYS[1], "tokens", tokens, "ts", now)
redis.call("PEXPIRE", KEYS[1], math.ceil(cap / rate * 1000) * 2) -- idle buckets expire
return { allowed and 1 or 0, math.floor(tokens) }
```

```java
@Component
public class RedisTokenBucketLimiter {
    private final StringRedisTemplate redis;
    private final RedisScript<List> script = RedisScript.of(new ClassPathResource("token_bucket.lua"), List.class);

    public Decision tryAcquire(String key, int capacity, double refillPerSec) {
        List<Long> r = redis.execute(script, List.of(key),
            String.valueOf(capacity), String.valueOf(refillPerSec), String.valueOf(System.currentTimeMillis()), "1");
        return new Decision(r.get(0) == 1L, r.get(1));
    }
}
```

Lua runs atomically on the shard holding the key, so concurrent gateways can't race. Using the gateway's clock is fine if NTP-synced; or use Redis `TIME` inside the script for one clock.

## 6. Deep dives

### Scaling Redis
- Shard by key with Redis Cluster; a single key lives on one shard, so even a hot API key is one shard's problem → for very hot keys, split the limit across N sub-keys or use local pre-allocation.
- **Local batching:** each gateway takes tokens in batches of, say, 10 from Redis and serves them locally — cuts Redis calls ~10× at the cost of small over-admission.

### Latency and failure
- Redis call ~0.5 ms in-region. Set a tight timeout (e.g. 5 ms); on timeout or Redis outage, **fail open** with a local in-memory fallback limiter (per-instance limit ≈ global limit / instance count).
- Multi-region: limits per region (simplest) or async replication of counters (approximate global limits).

### Rules and response
```yaml
rules:
  - id: search-per-user
    match: { path: /api/search/**, key: user_id }
    limit: { capacity: 20, refillPerSecond: 5 }
  - id: login-per-ip
    match: { path: /api/login, key: ip }
    limit: { capacity: 5, refillPerSecond: 0.0167 }   # ~1/min
    failMode: closed
```
Return `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`.

## 7. Follow-ups

- *Fixed window edge burst?* Explain the 2× problem and why sliding window/token bucket fix it.
- *Per-user vs per-IP?* Authenticated → user/API key (IPs are shared behind NAT/carrier-grade NAT); anonymous → IP + device fingerprint.
- *Distributed without Redis?* Gossip-based counters or a sidecar like Envoy's global rate limit service; or approximate per-node limits.
- *Throttle vs reject?* Queue (leaky bucket) for background jobs; reject with 429 for interactive APIs.

> [!INTERVIEW] Name the algorithm (token bucket), show the atomic Redis script, and say **fail-open with a local fallback**. That's the senior answer.
