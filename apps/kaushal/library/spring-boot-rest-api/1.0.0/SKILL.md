---
name: spring-boot-rest-api
description: "Designs and implements production-ready REST APIs in Spring Boot - resources, HTTP methods and status codes, DTOs, validation, pagination, versioning, error responses, OpenAPI and tests. Use when creating or reviewing REST endpoints or controllers in Java."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Production-Ready Spring Boot REST API

## Purpose

Build HTTP APIs that clients can use correctly from the documentation alone, and that you can change without breaking them.

## Scope

Covers JSON over HTTP with Spring MVC. Authentication is in spring-security-jwt, and safe retries are in idempotent-apis.

## When to use

- Adding or reviewing REST endpoints.
- Defining an API contract before other teams build on it.

## When not to use

- Streaming or high-volume internal calls where gRPC or messaging fits better.

## Prerequisites

- Java 17 or later, Spring Boot 3.5 or 4.x, and the Bean Validation starter.

## Core principles

- The contract is the product. The Java code behind it may change, the contract may not.
- Use HTTP as specified before inventing conventions.
- Be strict in what you accept in requests, and only ever add to responses.

## Mandatory engineering rules

1. Name resources with plural nouns and nest at most one level: `/orders/{id}/items`. Model an action as a resource (`POST /orders/{id}/cancellation`) when no method fits.
2. GET never changes state. PUT and DELETE can be repeated with the same result. POST that creates or charges accepts an idempotency key.
3. Return 201 with `Location` for a created resource, 202 for accepted work that finishes later, 204 for success without a body.
4. Use separate request and response records. Never bind a request to an entity, because a client could then set fields such as `role` or `price`.
5. Validate with Bean Validation on the request record plus `@Valid`. Put a maximum size on every string and collection.
6. Return errors as `application/problem+json` with a stable code, and list all invalid fields at once.
7. Page every collection. Cap the page size on the server, and use a cursor instead of an offset for large or changing data.
8. Allow sorting and filtering only on a fixed list of fields that have indexes.
9. Send times as ISO 8601 in UTC, money as integer minor units or a decimal string with a currency, and ids as strings.
10. Only add optional fields within a version. Removing, renaming, or changing the meaning of a field needs a new version.
11. Support `ETag` with `If-Match` on resources that people edit at the same time, and answer 412 on a mismatch.
12. Publish an OpenAPI document and fail the build when it changes in a breaking way.

## Recommended implementation patterns

- Put the version in the path (`/v1/…`) unless your organisation has another rule. Spring Framework 7 also supports versioning natively in request mappings.
- Long work: 202 with a status resource that the client can poll.
- Announce the end of a version with the `Deprecation` and `Sunset` headers and a date.
- Cursor: encode the last sort value and the id, and treat the result as opaque.

## Project structure

```
order/
├── OrderController.java
├── OrderService.java
└── dto/
    ├── PlaceOrderRequest.java
    ├── OrderResponse.java
    └── PageResponse.java
openapi/orders-v1.yaml
```

## Naming conventions

- Paths use kebab-case, JSON uses camelCase, and both stay the same across the whole API.
- Requests end in `Request`, responses in `Response`.
- Booleans in JSON read as facts: `paid`, `giftWrapped`.

## Security requirements

- Check ownership in the query (`WHERE id = ? AND customer_id = ?`), not only that the caller is signed in.
- Limit body size, and rate limit by account and by address.
- Return only the fields a caller may see. Do not rely on the client to hide them.
- Never put tokens or personal data in URLs. They end up in logs.

## Performance considerations

- Avoid N+1 queries when mapping lists. Count the queries in a test.
- Compress large JSON, and use `ETag` or `Cache-Control` for data that changes rarely.
- Set a time budget for each endpoint and give every dependency less than that.

## Testing requirements

- `@WebMvcTest` for each endpoint: success, each validation error, 404, 403 and the body shape.
- One integration test per use case against a real database.
- A contract test compares the running API with the OpenAPI file.
- Another user's id must return 404.

## Anti-patterns

- Verbs in paths: `/getOrders`, `/createOrder`.
- 200 with an error inside.
- Returning `Page<Entity>`, which leaks both the entity and Spring's internal paging format.
- An unlimited `GET /orders`.

## Code examples

- [`examples/OrderController.java`](examples/OrderController.java): Thin controller: validation, status codes, Location header, capped cursor paging.

## Implementation checklist

- [ ] Every string, list and page size has a maximum.
- [ ] No endpoint accepts or returns an entity.
- [ ] Each endpoint documents its error codes.
- [ ] Queries filter by owner.
- [ ] The OpenAPI file matches the implementation and changed only by additions.

## Definition of Done

- A client can be written from the OpenAPI document without asking a question.
- An old client keeps working against the new deployment.

## References

- [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110)
- [Spring MVC reference](https://docs.spring.io/spring-framework/reference/web/webmvc.html)
- [OpenAPI Specification](https://spec.openapis.org/oas/latest.html)
