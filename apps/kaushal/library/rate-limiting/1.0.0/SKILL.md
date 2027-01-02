---
name: rate-limiting
description: "Designs rate limits and quotas for APIs - token bucket and sliding window, limit keys, distributed counters in Redis, 429 responses and fail-open decisions. Use when protecting endpoints from abuse, bursts or noisy tenants, or when adding API quotas."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Rate Limiting

## Purpose

Keep one client, bug or attacker from using the capacity that everyone shares.

## Scope

Covers request limits and quotas at the gateway and in the application. Volumetric DDoS protection belongs to your network provider.

## When to use

- Public endpoints, login, search, exports, and anything that costs money per call.

## When not to use

- As the only protection for a slow query. Fix the query.

## Prerequisites

- Real traffic numbers per client, so that normal use is never limited.

## Core principles

- Limit by who pays or who attacks: account, API key, then address.
- A limit protects something specific. Name it.
- A good refusal tells the client when to try again.

## Mandatory engineering rules

1. Use a token bucket when short bursts are fine, and a sliding window when the limit is a promise. Avoid a fixed window, because it allows double the limit at the boundary.
2. Apply several limits: a generous one per address at the edge, a stricter one per account, and very strict ones for login, one-time codes and password reset.
3. Keep the counter in shared storage when there is more than one instance, and update it in one atomic step (a Lua script in Redis).
4. Use the clock of the store, not of each instance.
5. Answer 429 with `Retry-After` in seconds.
6. Weight expensive operations. An export may cost 50 tokens.
7. Decide per endpoint what happens when the store is down. Login fails closed or falls back to a local limit, and catalogue browsing fails open.
8. Take the client address only from the proxy header that your own proxy sets. Clients can forge `X-Forwarded-For`.
9. Log and count refusals by limit name.
10. Document the limits for API customers, and treat raising a limit as configuration, not a release.

## Recommended implementation patterns

- Concurrency limits protect slow endpoints better than request rates do.
- Run a new limit in report-only mode for a week.
- Separate short-term rate from monthly quota. The quota belongs in the billing data.

## Project structure

```
ratelimit/
├── RateLimiter.java        # decides
├── RateLimitFilter.java    # builds the key, writes the headers
└── token-bucket.lua
```

## Naming conventions

- Keys: `rl:<limit-name>:<subject>`. Limit names say what they protect: `login-per-account`.

## Security requirements

- Limit by account as well as by address, or a botnet walks past the address limit.
- Do not lock accounts for good after failures. An attacker could lock everyone out.

## Performance considerations

- One round trip per check. Put the strictest limits first and refuse early.
- Let keys expire after the bucket would be full again.

## Testing requirements

- Exceed the limit by one, in parallel, from two instances.
- Check `Retry-After`, and that waiting that long works.
- Stop Redis and check the chosen failure mode.

## Anti-patterns

- Counters in memory on ten instances, which gives ten times the limit.
- `GET` and then `SET` in separate commands.
- 429 without `Retry-After`, which invites immediate retries.

## Code examples

- [`examples/token-bucket.lua`](examples/token-bucket.lua): Atomic token bucket that uses the clock of Redis.

## Implementation checklist

- [ ] Each limit names what it protects and has a measured value.
- [ ] The check is one atomic operation in shared storage.
- [ ] 429 responses include `Retry-After`.
- [ ] Behaviour without the store is decided per endpoint.
- [ ] Refusals are visible on a dashboard.

## Definition of Done

- The limit holds with parallel requests over several instances.
- Normal users never see a 429 in a typical week.

## References

- [RFC 6585: status code 429](https://www.rfc-editor.org/rfc/rfc6585)
- [Redis scripting with Lua](https://redis.io/docs/latest/develop/programmability/eval-intro/)
