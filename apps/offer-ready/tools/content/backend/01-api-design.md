title: API Design
blurb: REST semantics, status codes, headers, idempotency, pagination, versioning and API security for production APIs.
group: APIs

## What makes a good REST API design?
id: rest-api-design
level: Medium
time: 8
tags: rest, resources, api design, hateoas, naming
related: http-methods-status-codes, api-versioning, spring-rest-api

### Quick
Model **resources** as nouns (`/orders/{id}/items`), use HTTP methods for actions, return accurate status codes, keep representations consistent (casing, timestamps in ISO-8601 UTC, money as minor units + currency), paginate collections, version deliberately, make writes idempotent where retries happen, and return structured errors (`application/problem+json`).

### Answer
- Use plural nouns and hierarchy only for true containment; avoid verbs in paths except for genuine actions that aren't CRUD (`POST /payments/{id}/refunds` beats `POST /refundPayment`).
- Filtering/sorting via query params: `GET /orders?status=PAID&sort=-createdAt`.
- Partial updates: `PATCH` with JSON Merge Patch or JSON Patch.
- Long-running operations: `202 Accepted` + `Location: /operations/{id}` to poll, or a webhook.
- Backward compatibility rules: add optional fields freely, never rename/remove or change meaning without a new version; clients must ignore unknown fields.
- Document with OpenAPI; generate clients; contract-test.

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

### Answer
- **ETag + If-None-Match** → 304 saves bandwidth; **ETag + If-Match** on PUT/PATCH → 412 on concurrent edits (lost-update protection).
- `Cache-Control: private, max-age=60`, `no-store` for sensitive data, `s-maxage` for CDNs, `stale-while-revalidate`.
- Only trust `X-Forwarded-*` from your own proxies (Spring: `server.forward-headers-strategy`).
- Propagate correlation/trace headers to downstream calls and logs.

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

### Answer
- The cursor encodes the last row's sort key + a unique tiebreaker (id), base64-encoded and opaque so you can change it later.
- Needs a composite index matching the sort order.
- Return `nextCursor` (and `hasMore`), not total counts: `COUNT(*)` on big tables is expensive; offer an estimate if needed.
- Feeds, timelines, logs and exports should use cursors.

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

### Answer
- Breaking changes: removing/renaming fields, changing types or semantics, new required inputs, changed error codes clients depend on.
- Implementation: route versions to separate controllers or adapt at the edge (translate v1 requests to the v2 domain).
- Gradual rollouts: enable new behaviour for a configured set of clients first (feature flags per client) before switching everyone.
- Internal services: consumer-driven contract tests (Pact) catch breaks before deploy.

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

### Answer
1. Define the new contract: stable `code`, human `message`, optional `details`, documented per endpoint.
2. Serve both: v2 endpoints (or `API-Version: 2`) get the new error model; v1 keeps the old shape.
3. Make messages manageable without deploys (config/portal table cached in the service) if business teams own wording.
4. Rollout: feature flag keyed by client ID/user cohort → 1% → 10% → 100%; dashboards per version.
5. Rollback: flip the flag; old responses never stopped working.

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

### Answer
OWASP API Security Top 10 highlights: broken object-level authorization, broken authentication, broken object property-level authorization (mass assignment, over-exposure), unrestricted resource consumption, broken function-level authorization, SSRF, security misconfiguration.
- Mass assignment: bind requests to explicit DTOs, never to entities.
- SSRF: allow-list outbound hosts when fetching user-supplied URLs.
- Resource limits: max page size, request body size, timeouts, query complexity.

### Key points
- Object-level authorization
- DTO binding against mass assignment
- Resource consumption limits
- Secrets and logging hygiene

### Mistakes
- Trusting the gateway alone; internal services still need authZ.

### Follow-ups
- How would you secure service-to-service traffic in Kubernetes? (mTLS via a mesh, plus scoped client-credential tokens.)
