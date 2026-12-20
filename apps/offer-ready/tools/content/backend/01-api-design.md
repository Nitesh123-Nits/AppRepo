title: API Design
blurb: REST semantics, status codes, headers, idempotency, pagination, versioning and API security for production APIs.
group: APIs

<!-- roadmap:start -->
### Backend roadmap
Work down the core path in order. Finish the **must know** topics on the left of each step before moving on; the **go deeper** topics on the right are what separates a good answer from a senior one. Tap the roadmap to enlarge it.

![Backend roadmap: core path down the middle, must-know topics on the left, go-deeper topics on the right](illus:roadmap-backend)

1. **API design** · [[api-design|API Design]]: REST semantics, Status codes, Idempotency, Pagination & versioning. *Go deeper:* gRPC & GraphQL, API security.
2. **Microservices** · [[microservices|Microservices Architecture]]: Service boundaries, Service discovery, API gateway, Sync vs async. *Go deeper:* Bounded contexts, Service mesh.
3. **Messaging & consistency** · [[messaging-and-consistency|Messaging and Data Consistency]]: Kafka basics, Outbox pattern, Saga, Idempotent consumers. *Go deeper:* CQRS, Event sourcing.
4. **Resilience** · [[resilience|Resilience Patterns]]: Timeouts & retries, Circuit breaker, Bulkhead, Rate limiting. *Go deeper:* Load shedding, Fallback design.
5. **Caching & data** · [[caching-and-data|Caching, Redis and Database Access]]: Cache-aside, Redis, Cache invalidation, Connection pools. *Go deeper:* Distributed locks, Read replicas.
6. **Observability** · [[observability-and-debugging|Observability and Debugging Toolkit]]: Logs, metrics, traces, Correlation IDs. *Go deeper:* SLOs & alerting, OpenTelemetry.
<!-- roadmap:end -->

## What makes a good REST API design?
id: rest-api-design
level: Medium
time: 8
tags: rest, resources, api design, hateoas, naming
related: http-methods-status-codes, api-versioning, spring-rest-api

### Quick
Model **resources** as nouns (`/orders/{id}/items`), use HTTP methods for actions, return accurate status codes, keep representations consistent (casing, timestamps in ISO-8601 UTC, money as minor units + currency), paginate collections, version deliberately, make writes idempotent where retries happen, and return structured errors (`application/problem+json`).

### Explanation
REST is a style for designing HTTP APIs around **resources** (nouns like orders, users, payments) manipulated with standard **HTTP methods**. A good REST API is predictable: once a client learns one endpoint, the others behave the same way.

**Principles in practice**
- **Resources and URLs**: plural nouns and hierarchy for ownership: `/customers/42/orders`, `/orders/123`. Avoid verbs (`/getOrder`); for actions that aren't CRUD, use a sub-resource (`POST /orders/123/cancel`).
- **Methods with their meaning**: GET reads (safe, cacheable), POST creates or triggers, PUT replaces, PATCH partially updates, DELETE removes.
- **Status codes** that tell the client what happened: 200/201/204, 400/401/403/404/409/422/429, 500/503.
- **Statelessness**: each request carries everything needed (auth token, ids); the server keeps no client session between calls, which makes horizontal scaling easy.
- **Representations**: JSON with consistent naming (camelCase or snake_case, pick one), ISO-8601 timestamps in UTC, money as minor units or decimal strings with currency.
- **Collections**: pagination, filtering (`?status=PAID`), sorting (`?sort=-createdAt`), field selection when payloads are large.
- **Errors**: one consistent format (RFC 9457 Problem Details) with a machine-readable code.
- **Evolution**: additive changes are safe; breaking changes need a new version.
- **Safety and retries**: idempotency keys on POSTs that create money-moving or order-creating effects; ETags for caching and optimistic concurrency (`If-Match`).
- **Documentation**: OpenAPI spec, examples, and contract tests.

**Example**: `POST /v1/orders` with `Idempotency-Key` → `201 Created`, `Location: /v1/orders/987`; `GET /v1/orders?status=SHIPPED&limit=20&cursor=…` → `200` with `items` and `nextCursor`; cancelling a shipped order → `409` with `{"code": "ORDER_ALREADY_SHIPPED"}`.

### Answer
- Use plural nouns and hierarchy only for true containment; avoid verbs in paths except for genuine actions that aren't CRUD (`POST /payments/{id}/refunds` beats `POST /refundPayment`).
- Filtering/sorting via query params: `GET /orders?status=PAID&sort=-createdAt`.
- Partial updates: `PATCH` with JSON Merge Patch or JSON Patch.
- Long-running operations: `202 Accepted` + `Location: /operations/{id}` to poll, or a webhook.
- Backward compatibility rules: add optional fields freely, never rename/remove or change meaning without a new version; clients must ignore unknown fields.
- Document with OpenAPI; generate clients; contract-test.

### How to say it in the interview
"I model resources with plural nouns and hierarchy, use HTTP methods and status codes for their standard meaning, keep the API stateless, and return consistent JSON with ISO timestamps and ProblemDetail errors with stable codes. Collections get pagination, filtering and sorting; creates that clients may retry get idempotency keys; I evolve the API additively and version only for breaking changes, documented with OpenAPI."

### Key points
- Resources + methods + status codes
- Consistent representations
- Async operations with 202
- Compatibility rules

### Mistakes
- RPC-style endpoints for everything; returning 200 with `{"error": ...}`.

### Follow-ups
- When is REST the wrong choice? (Internal high-throughput RPC → gRPC; flexible client-driven queries → GraphQL; streaming → WebSockets/SSE.)

## HTTP methods and status codes you should know cold
id: http-methods-status-codes
level: Easy
time: 8
tags: http methods, status codes, safe, idempotent, 409, 422, 429
related: rest-api-design, idempotency

### Quick
**Safe** (no side effects): GET, HEAD, OPTIONS. **Idempotent** (same effect if repeated): GET, PUT, DELETE (plus the safe ones). **Neither**: POST; PATCH is not guaranteed idempotent. Status codes: 2xx success, 3xx redirect, 4xx client error, 5xx server error.

### Explanation
**Two properties of methods matter for retries and caching**
- **Safe**: doesn't change server state (GET, HEAD, OPTIONS). Can be called freely, prefetched, cached.
- **Idempotent**: calling it once or many times leaves the same server state (GET, PUT, DELETE, HEAD, OPTIONS). Clients and proxies can safely retry them after a timeout. **POST is neither**, and PATCH is not guaranteed idempotent (`{"op": "increment"}`), which is why creates need idempotency keys.

| Method | Purpose | Idempotent |
|---|---|---|
| GET | Read | Yes |
| POST | Create / trigger action | No |
| PUT | Replace the whole resource (or create at a known URI) | Yes |
| PATCH | Partial update | Not necessarily |
| DELETE | Remove | Yes (deleting twice: second returns 404 or 204, state is the same) |

**Status codes to know cold**
- **2xx**: 200 OK, 201 Created (+ `Location`), 202 Accepted (async processing started), 204 No Content.
- **3xx**: 301/308 permanent redirect, 302/307 temporary, 304 Not Modified (conditional GET with ETag).
- **4xx (client's fault)**: 400 Bad Request (malformed/invalid), 401 Unauthorized (not authenticated), 403 Forbidden (authenticated, not allowed), 404 Not Found, 405 Method Not Allowed, 409 Conflict (state conflict, duplicate, version mismatch), 412 Precondition Failed (`If-Match` failed), 415 Unsupported Media Type, 422 Unprocessable Entity (valid JSON, but business validation failed), 429 Too Many Requests (+ `Retry-After`).
- **5xx (server's fault)**: 500 Internal Server Error, 502 Bad Gateway (upstream returned garbage), 503 Service Unavailable (overloaded/maintenance, + `Retry-After`), 504 Gateway Timeout (upstream too slow).

**Why it matters**: clients, gateways and retry libraries decide behaviour from status codes; retrying a 400 is pointless, retrying a 503 with backoff is right, and returning 200 with `{"error": …}` breaks all of that.

### Answer
| Code | Use |
|---|---|
| 200 OK / 201 Created (+ Location) / 202 Accepted / 204 No Content | success variants |
| 301/308 permanent, 302/307 temporary, 304 Not Modified | redirects, caching |
| 400 Bad Request | malformed input |
| 401 Unauthorized / 403 Forbidden | not authenticated / not allowed |
| 404 Not Found / 405 Method Not Allowed | |
| 409 Conflict | state conflict, version mismatch, duplicate |
| 412 Precondition Failed | `If-Match` ETag mismatch |
| 422 Unprocessable Content | valid syntax, business rule violated |
| 429 Too Many Requests (+ Retry-After) | rate limited |
| 500 / 502 / 503 (+ Retry-After) / 504 | server error, bad gateway, unavailable, gateway timeout |

- 307/308 preserve the method and body; 301/302 may change POST to GET in clients.
- Retries: safe to retry idempotent methods; POST needs an idempotency key.

### How to say it in the interview
"GET, HEAD and OPTIONS are safe; GET, PUT and DELETE are also idempotent, so they can be retried, while POST isn't, which is why creates need idempotency keys. I use 201 with Location for creates, 202 for async work, 204 for no content, 400 versus 422 for malformed versus semantically invalid input, 401 versus 403 for unauthenticated versus forbidden, 409 for conflicts, 429 with Retry-After for rate limits, and 502, 503, 504 to distinguish upstream failures."

### Key points
- Safe vs idempotent definitions
- 401 vs 403, 409 vs 422, 502 vs 503 vs 504
- Retry-After usage

### Mistakes
- Returning 500 for validation errors; 403 for unauthenticated requests.

### Follow-ups
- Is DELETE of a missing resource 404 or 204? (Either is defensible; idempotency is about server state, not the response code.)

## Important HTTP headers for backend engineers
id: http-headers
level: Easy
time: 6
tags: http headers, caching, etag, cache-control, correlation id, content negotiation
related: http-methods-status-codes, caching-strategies

### Quick
Know the headers that drive behaviour: `Content-Type`/`Accept` (negotiation), `Authorization`, `Cache-Control`/`ETag`/`If-None-Match`/`If-Match` (caching and optimistic concurrency), `Idempotency-Key`, `Retry-After`, `Location`, `traceparent` (W3C trace context), `X-Forwarded-For`/`Forwarded` (client IP behind proxies), and security headers (`Strict-Transport-Security`, `Content-Security-Policy`).

### Explanation
Headers carry metadata that clients, proxies, CDNs and servers rely on. The ones backend engineers use most:

**Content and negotiation**
- `Content-Type` (what the body is: `application/json; charset=utf-8`), `Accept` (what the client wants back), `Content-Encoding`/`Accept-Encoding` (gzip, br compression), `Content-Length`.

**Auth and identity**
- `Authorization: Bearer <token>`, `Cookie`/`Set-Cookie` (with `HttpOnly; Secure; SameSite`), API keys in a custom header (never in query strings, which get logged).

**Caching and conditional requests**
- `Cache-Control` (`no-store`, `private`, `public, max-age=3600`, `immutable`), `ETag` + `If-None-Match` (return 304 Not Modified if unchanged, saving bandwidth), `Last-Modified` + `If-Modified-Since`, `Vary` (which request headers change the response, important for CDNs).
- `If-Match` with an ETag for **optimistic concurrency** on updates: 412 if someone changed the resource since you read it.

**Reliability and operations**
- `Idempotency-Key` (safe retries of POSTs), `Retry-After` (with 429/503), `X-Request-Id` / `traceparent` (W3C Trace Context for distributed tracing), `X-RateLimit-Limit/Remaining`.
- Proxies: `X-Forwarded-For`, `X-Forwarded-Proto` / standard `Forwarded` (client IP and original scheme behind load balancers; trust only from known proxies).

**Security headers** (for browser-facing responses): `Strict-Transport-Security` (HSTS), `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options`/`frame-ancestors`, CORS headers (`Access-Control-Allow-Origin`…).

### Answer
- **ETag + If-None-Match** → 304 saves bandwidth; **ETag + If-Match** on PUT/PATCH → 412 on concurrent edits (lost-update protection).
- `Cache-Control: private, max-age=60`, `no-store` for sensitive data, `s-maxage` for CDNs, `stale-while-revalidate`.
- Only trust `X-Forwarded-*` from your own proxies (Spring: `server.forward-headers-strategy`).
- Propagate correlation/trace headers to downstream calls and logs.

### How to say it in the interview
"The headers I use most are Content-Type and Accept for negotiation, Authorization for bearer tokens, Cache-Control, ETag and If-None-Match for caching, If-Match for optimistic concurrency, Idempotency-Key and Retry-After for safe retries, traceparent or a request id for tracing, X-Forwarded-For behind proxies, and security headers like HSTS and Content-Security-Policy on browser-facing responses."

### Key points
- Negotiation, caching and concurrency headers
- Trace context propagation
- Proxy header trust

### Mistakes
- Using a client-supplied `X-Forwarded-For` for rate limiting without validation (spoofable).

### Follow-ups
- How do you implement conditional GET in Spring? (`ShallowEtagHeaderFilter` or explicit ETags with `ResponseEntity.eTag`.)

## Idempotency: how do you make retries safe?
id: idempotency
level: Hard
time: 12
tags: idempotency, idempotency key, retries, deduplication, exactly once
compile: no
related: http-methods-status-codes, retry-backoff, kafka-delivery-semantics, hld-payment-system

### Quick
An operation is idempotent if repeating it has the same effect as doing it once. Networks force retries (timeouts don't tell you whether the server processed the request), so every state-changing endpoint and message consumer that can be retried needs it. For POST, require an **Idempotency-Key**: store key → (request hash, status, response) atomically with the business change; replays return the stored response; a different body with the same key is a 422/409.

### Explanation
An operation is **idempotent** if doing it many times has the same effect as doing it once. This matters because in distributed systems **retries are unavoidable**: a client times out and retries, a load balancer retries, a Kafka consumer reprocesses a message after a crash. If "create payment" isn't idempotent, a retry charges the customer twice.

![Same key, same result: the retry replays the stored response](illus:idempotency)

**Naturally idempotent operations**: `PUT /users/42 {email}` (setting a value), `DELETE /orders/7`, "set status to SHIPPED".
**Not idempotent**: `POST /payments`, "add ₹100 to balance", "send email".

**Making POSTs idempotent with an idempotency key**
1. The client generates a unique key per logical operation (UUID) and sends it in `Idempotency-Key`. Retries reuse the same key.
2. The server stores `(key, request fingerprint, status, response)` in a table with a **unique constraint on the key** (scoped per client/merchant).
3. On a request:
   - new key → insert as IN_PROGRESS (the unique constraint makes concurrent duplicates fail fast), process, store the response;
   - key exists and COMPLETED → return the stored response, don't re-execute;
   - key exists and IN_PROGRESS → return 409/"try again later";
   - same key with a different request body → 422 (misuse).
4. Keys expire after a retention window (e.g. 24 hours).

**For message consumers**: deduplicate by **event id** (a processed-messages table updated in the same transaction as the side effect), or design the effect itself to be idempotent (upserts, conditional updates like `UPDATE … WHERE status = 'PENDING'`).

**Downstream calls**: pass your own idempotency key to the next system too (payment providers support this), or a retry from you will still double-charge.

### Answer
1. Client generates a UUID per logical operation and reuses it on retries.
2. Server: `INSERT INTO idempotency_keys(key, request_hash, status='IN_PROGRESS')` with a unique constraint. Conflict → if completed, return the saved response; if in progress, return 409/425 (or wait).
3. Perform the business change and save the response **in the same DB transaction** as the key update.
4. Expire keys after a window (24 h–7 days).

```sql
CREATE TABLE idempotency_keys (
  key          VARCHAR(64) PRIMARY KEY,
  request_hash CHAR(64)    NOT NULL,
  status       VARCHAR(16) NOT NULL,
  response     JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
```
- Consumers: dedupe by event ID in a processed-messages table inside the same transaction, or make the effect naturally idempotent (upserts, `SET status = 'PAID' WHERE status = 'PENDING'`).
- "Exactly once" end-to-end = at-least-once delivery + idempotent processing.

### How to say it in the interview
"Because clients, proxies and consumers retry, every effectful operation must be safe to repeat. PUT and DELETE are naturally idempotent; for POSTs I require an Idempotency-Key, store it with a unique constraint alongside the request hash and response, return the saved response on replays, reject reuse with a different body, and pass keys downstream. Consumers deduplicate by event id in the same transaction as their side effect or use conditional updates."

### Key points
- Why retries need idempotency (ambiguous timeouts)
- Idempotency key lifecycle with a unique constraint
- Store response with the business change atomically
- Consumer-side dedupe
- Exactly-once = at-least-once + idempotent

### Mistakes
- Checking for the key and inserting it in separate steps without a unique constraint (race).
- Caching only successful responses in Redis with no link to the DB transaction.

### Follow-ups
- What should happen if the first request is still running when the retry arrives?
- How do Stripe-style APIs scope keys? (Per account and endpoint, with request fingerprint matching.)

## Pagination: offset vs cursor
id: api-pagination
level: Medium
time: 7
tags: pagination, offset, cursor, keyset, limit
related: rest-api-design, sql-indexes-composite

### Quick
**Offset** (`?page=5&size=20` → `LIMIT 20 OFFSET 100`) is simple and allows jumping to a page, but gets slower with depth (DB scans and discards rows) and shows duplicates or gaps when data changes. **Cursor/keyset** (`?after=<opaque cursor>` → `WHERE (created_at, id) < (:ts, :id) ORDER BY created_at DESC, id DESC LIMIT 20`) is stable and fast at any depth via an index, but only supports next/previous.

### Explanation
Returning a whole collection (`GET /orders` with 5 million rows) is slow and dangerous, so APIs return **pages**.

**Offset pagination**: `?page=3&size=20` → SQL `LIMIT 20 OFFSET 40`.
- Easy to implement; clients can jump to page N and show total pages.
- **Gets slow on deep pages**: the database still reads and discards all skipped rows (offset 1,000,000 reads a million rows).
- **Inconsistent under changes**: if new rows are inserted while a user pages, items shift and the user sees duplicates or misses items.

**Cursor (keyset) pagination**: `?limit=20&cursor=<opaque>` where the cursor encodes the last item's sort key (e.g. `createdAt` + `id` as a tie-breaker).
- SQL: `WHERE (created_at, id) < (:lastCreatedAt, :lastId) ORDER BY created_at DESC, id DESC LIMIT 20`, using an index on `(created_at, id)`.
- **Constant speed** at any depth and **stable** under inserts.
- No "jump to page 57", and total counts are separate (and expensive) operations.
- Make cursors **opaque** (Base64 of JSON, optionally signed) so clients don't build them.

**Response shape**: `{ "items": [...], "nextCursor": "eyJ0…", "hasMore": true }` (or `Link` headers).

**When to use which**: offset for small admin tables and UIs with page numbers; cursor for feeds, infinite scroll, large datasets, public APIs and sync/export. Avoid exact total counts on huge tables (`COUNT(*)` scans); return estimates or omit them.

### Answer
- The cursor encodes the last row's sort key + a unique tiebreaker (id), base64-encoded and opaque so you can change it later.
- Needs a composite index matching the sort order.
- Return `nextCursor` (and `hasMore`), not total counts: `COUNT(*)` on big tables is expensive; offer an estimate if needed.
- Feeds, timelines, logs and exports should use cursors.

### How to say it in the interview
"Offset pagination is simple and supports jumping to a page, but it gets slower with depth because skipped rows are still read, and it shifts when data changes. Cursor or keyset pagination filters on the last seen sort key plus an id tie-breaker with a matching index, so it's fast at any depth and stable under inserts, at the cost of random access. I use cursors for large or public APIs with an opaque nextCursor, and avoid exact counts on big tables."

### Key points
- Offset cost grows with depth; inconsistency under writes
- Keyset with tiebreaker and matching index
- Opaque cursors
- Avoid exact totals at scale

### Mistakes
- Cursor on a non-unique column (duplicates/skips at boundaries).

### Follow-ups
- How do you paginate a sorted search result from Elasticsearch? (`search_after` with a point-in-time.)

## API versioning strategies
id: api-versioning
level: Medium
time: 6
tags: api versioning, backward compatibility, deprecation
related: rest-api-design, business-error-rollouts

### Quick
Prefer evolving APIs compatibly (additive changes) and version only for breaking changes. Options: URI (`/v2/orders`, most common and visible), header (`Accept: application/vnd.acme.v2+json` or `API-Version`), query param, or date-based versions (Stripe-style, pinned per client). Run versions side by side, publish deprecation timelines (`Deprecation`/`Sunset` headers), and measure who still calls the old one.

### Explanation
APIs change, but clients (especially mobile apps that users don't update) can't change in lockstep. **Versioning** lets you make breaking changes without breaking existing clients.

**What's breaking vs not**
- **Non-breaking (additive)**: new endpoints, new optional request fields, new response fields (if clients ignore unknown fields), new enum values only if clients tolerate them.
- **Breaking**: removing or renaming fields, changing types or meaning, making optional fields required, changing status codes or error formats, changing auth.

**Strategies**
| Strategy | Example | Pros | Cons |
|---|---|---|---|
| URI path | `/v1/orders`, `/v2/orders` | Visible, easy routing and caching, most common | URL changes; whole-API versions |
| Header | `X-API-Version: 2` | Clean URLs | Less visible, harder to test in a browser |
| Media type | `Accept: application/vnd.shop.v2+json` | Per-resource versioning, purist REST | Complex for clients and tooling |
| Date-based | `Stripe-Version: 2024-06-01` | Fine-grained evolution | Requires a transformation layer per version |

**Good practice**
- Avoid versioning by **designing for evolution**: additive changes, tolerant readers that ignore unknown fields.
- When you do version: support old versions for a published **deprecation period**, announce with `Deprecation`/`Sunset` headers and docs, monitor usage of old versions, then retire.
- Internally, keep one domain model and map to version-specific DTOs at the edge.

### Answer
- Breaking changes: removing/renaming fields, changing types or semantics, new required inputs, changed error codes clients depend on.
- Implementation: route versions to separate controllers or adapt at the edge (translate v1 requests to the v2 domain).
- Gradual rollouts: enable new behaviour for a configured set of clients first (feature flags per client) before switching everyone.
- Internal services: consumer-driven contract tests (Pact) catch breaks before deploy.

### How to say it in the interview
"I try to avoid breaking changes by evolving additively and having clients ignore unknown fields. When a breaking change is unavoidable I version, usually in the URI path because it's explicit and easy to route, keep the old version for an announced deprecation window with Deprecation and Sunset headers, monitor its usage, and map one internal model to versioned DTOs at the edge."

### Key points
- Additive evolution first
- Versioning schemes and trade-offs
- Deprecation process and telemetry
- Contract tests

### Mistakes
- Versioning every endpoint for a minor additive change.

### Follow-ups
- How would you roll out new structured business error codes without breaking older mobile apps? ([[business-error-rollouts]])

## Rolling out a breaking change in API responses safely
id: business-error-rollouts
level: Medium
time: 7
type: scenario
tags: api versioning, rollout, feature flags, error codes, backward compatibility
related: api-versioning, spring-exception-handling

### Quick
Introduce the new behaviour behind a new version or an opt-in (header/version), centralise the change (error mapping in one `@ControllerAdvice` keyed by version), enable it for an allow-list of clients first, monitor error rates and client crashes, then widen the rollout and deprecate the old format with a sunset date.

### Explanation
**Scenario**: you need to change what an API returns for business errors, e.g. moving from generic `400 {"message": "..."}` to structured, portal-managed error codes (`{"code": "KYC_PENDING", "title": "...", "action": "..."}`), and some clients (old app versions, partner integrations) parse the old format. A big-bang switch breaks them.

**A safe rollout plan**
1. **Make the change additive first**: return the new fields alongside the old ones (`message` stays, `code`/`details` are added). Old clients keep working; new clients start using the new fields.
2. **Version or negotiate** when the shape must truly change: a new API version (`/v3/...`) or an opt-in header so clients choose when to switch.
3. **Feature flag with targeting**: enable the new behaviour for an internal user group, then a configured set of users/partners, then a percentage of traffic, then everyone. The flag lives in configuration so you can turn it off instantly without a deploy.
4. **Map once, centrally**: a single error-mapping layer (a `@RestControllerAdvice` plus an error catalogue, possibly managed in an admin portal and cached) so all endpoints change consistently.
5. **Observe**: dashboards for error code distribution, client error rates by app version, support tickets; compare the flagged group with the control group.
6. **Communicate and deprecate**: release notes, documentation with examples, a sunset date for the old format, and usage monitoring before removal.
7. **Roll back** by flipping the flag if metrics degrade.

**Example**: v3 endpoints return portal-managed error codes; the gateway routes a configured allowlist of users to the new behaviour first; mobile apps from version 5.2 opt in via header; after a month with no old-format consumers in logs, the legacy fields are removed.

### Answer
1. Define the new contract: stable `code`, human `message`, optional `details`, documented per endpoint.
2. Serve both: v2 endpoints (or `API-Version: 2`) get the new error model; v1 keeps the old shape.
3. Make messages manageable without deploys (config/portal table cached in the service) if business teams own wording.
4. Rollout: feature flag keyed by client ID/user cohort → 1% → 10% → 100%; dashboards per version.
5. Rollback: flip the flag; old responses never stopped working.

### How to say it in the interview
"I'd make the change additive first so old clients keep working, then gate the new behaviour behind a versioned endpoint or opt-in header plus a feature flag targeted at internal users, then a configured cohort, then a percentage, with a single central error mapping. I'd watch error and client-failure metrics per cohort, keep the flag as an instant rollback, and only remove the old format after announcing a sunset date and seeing no remaining usage."

### Key points
- Never change an existing contract in place
- Cohort-based rollout with a kill switch
- Observability per version
- Deprecation with dates

### Mistakes
- Changing HTTP status codes of an existing endpoint without telling clients.

### Follow-ups
- How do you cache configurable messages and invalidate them when edited?

## API security essentials
id: api-security
level: Medium
time: 8
tags: api security, owasp, authorization, rate limiting, input validation, mtls
related: authn-vs-authz, jwt, rate-limiting

### Quick
Authenticate every call (OAuth2/JWT, mTLS between services), authorise at object level (IDOR is the top API risk), validate and bound all input, rate-limit and set payload limits, never leak internals in errors, use TLS everywhere, keep secrets in a vault, log security events without logging secrets/PII, and keep dependencies patched.

### Explanation
API security is layered; each layer stops a different class of attack (OWASP API Security Top 10 is a good checklist).

1. **Transport**: HTTPS everywhere (TLS 1.2+), HSTS; mTLS between internal services where possible.
2. **Authentication**: standard protocols (OAuth2/OIDC, JWT validated properly: signature, expiry, issuer, audience); API keys only for server-to-server, hashed at rest and rotatable; no credentials in URLs.
3. **Authorization, especially object-level**: the #1 API vulnerability is **broken object level authorization (BOLA/IDOR)**: `GET /accounts/123` returning someone else's account because only authentication was checked. Always verify that the caller owns or may access the specific object; also check function-level permissions (admin endpoints).
4. **Input validation**: validate types, lengths, ranges, formats; reject unknown fields to prevent **mass assignment** (a client setting `"role": "ADMIN"` or `"price": 1`). Use DTOs, not entities.
5. **Injection prevention**: parameterised queries (JPA/JDBC binds), no string-built SQL, careful with user input in shell commands, LDAP, templates; validate URLs to prevent **SSRF** when the server fetches user-provided URLs.
6. **Rate limiting and quotas** per client to stop brute force, scraping and resource exhaustion; pagination limits; request size limits.
7. **Data exposure**: return only needed fields, mask sensitive data, don't leak stack traces or internal ids; encrypt sensitive data at rest.
8. **Secrets management**: Vault/Secrets Manager, rotation, never in code or images.
9. **Logging and monitoring**: audit logs for sensitive actions, alert on anomalies (many 401/403s, unusual volumes), never log tokens or passwords.
10. **Inventory**: know every exposed endpoint and version; retire old ones (zombie APIs).

### Answer
OWASP API Security Top 10 highlights: broken object-level authorization, broken authentication, broken object property-level authorization (mass assignment, over-exposure), unrestricted resource consumption, broken function-level authorization, SSRF, security misconfiguration.
- Mass assignment: bind requests to explicit DTOs, never to entities.
- SSRF: allow-list outbound hosts when fetching user-supplied URLs.
- Resource limits: max page size, request body size, timeouts, query complexity.

### How to say it in the interview
"I layer it: TLS everywhere, standard OAuth2 or JWT authentication validated properly, and object-level authorization on every request, since IDOR is the most common API flaw. I validate input against DTOs to block mass assignment, use parameterised queries and guard against SSRF, add rate limits and size limits, return only necessary data without internal errors, manage secrets in a vault, and log and alert on suspicious access, following the OWASP API Top 10."

### Key points
- Object-level authorization
- DTO binding against mass assignment
- Resource consumption limits
- Secrets and logging hygiene

### Mistakes
- Trusting the gateway alone; internal services still need authZ.

### Follow-ups
- How would you secure service-to-service traffic in Kubernetes? (mTLS via a mesh, plus scoped client-credential tokens.)
