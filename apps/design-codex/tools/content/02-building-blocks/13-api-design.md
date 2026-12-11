---
id: api-design
title: API Design — REST, gRPC, GraphQL, Pagination, Idempotency, Versioning
summary: Designing clean, evolvable APIs for public clients and internal services.
---
The API is the contract your system lives by. Good API design shows up in interviews in step 3 of the framework and in every deep dive about retries and clients.

## REST vs gRPC vs GraphQL

| | REST (JSON over HTTP) | gRPC (Protobuf over HTTP/2) | GraphQL |
|---|---|---|---|
| Best for | Public APIs, CRUD resources, browsers | Internal service-to-service, low latency, streaming | Client-driven aggregation (mobile/web BFF) |
| Contract | OpenAPI (optional) | `.proto` (strict, codegen) | Schema (strict) |
| Payload | Text JSON | Compact binary | JSON |
| Streaming | SSE / WebSocket separately | Built-in (client, server, bidi) | Subscriptions |
| Caching | HTTP caching works naturally | Custom | Harder (POST, per-query) |
| Pitfalls | Over/under-fetching | Browser support needs a proxy | N+1 resolvers, query cost limits |

## REST conventions

- Resources are nouns, plural: `/users/{id}/orders`.
- Methods: `GET` (safe, idempotent), `PUT` (idempotent replace), `PATCH` (partial), `DELETE` (idempotent), `POST` (create / actions — **not** idempotent).
- Status codes: `200/201/204`, `400` validation, `401` unauthenticated, `403` forbidden, `404`, `409` conflict, `412` precondition failed, `422`, `429` rate limited, `5xx` server.
- Errors as a consistent body (RFC 9457 Problem Details: `type`, `title`, `status`, `detail`).
- **Optimistic concurrency** with `ETag` + `If-Match` → `412` on conflict.

## Pagination

| Style | Request | Pros | Cons |
|---|---|---|---|
| Offset | `?offset=40&limit=20` | Simple, jump to page | Slow on deep pages (`OFFSET 1e6` scans), duplicates/skips when data changes |
| **Cursor / keyset** | `?cursor=eyJpZCI6MTIzfQ&limit=20` | Fast (`WHERE (created_at, id) < (?, ?)`), stable under inserts | No random page jumps |

```sql
-- keyset pagination for a feed, newest first
SELECT * FROM posts
WHERE (created_at, id) < (:lastCreatedAt, :lastId)
ORDER BY created_at DESC, id DESC
LIMIT 20;
```

## Idempotency

Networks fail *after* the server did the work, so clients retry. Every non-idempotent operation that matters (payments, orders, bookings, sends) should accept an **`Idempotency-Key`** header:

1. Client generates a UUID per logical operation and reuses it on retries.
2. Server stores `(key, user) → status, response hash` with a TTL (24 h+).
3. Same key again: return the stored response; key in progress: `409`; same key, different payload: `422`.

Details and code in [[idempotency]].

## Versioning and evolution

- Version in the path (`/v1/…`) for public APIs, or in a header/media type.
- **Additive changes are safe** (new optional fields, new endpoints). Removing/renaming fields or changing semantics needs a new version.
- Clients must ignore unknown fields (tolerant reader). In Protobuf, never reuse field numbers; mark removed ones `reserved`.
- Deprecate with headers (`Deprecation`, `Sunset`) and metrics on old-version usage.

## Other essentials

- **Authentication** at the edge (OAuth2/OIDC access tokens, API keys for server clients); derive user id from the token.
- **Rate limiting** with `429` and `Retry-After`; per user / key / IP.
- **Timeouts and deadlines** propagated across service hops (gRPC deadlines).
- **Bulk endpoints** to avoid chatty clients; **compression** (gzip/br).
- **Long-running operations:** return `202 Accepted` + operation id; client polls `/operations/{id}` or gets a webhook.
