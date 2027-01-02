---
name: secure-api
description: "Applies secure coding to APIs based on the OWASP Top 10 and API Security Top 10 - object-level authorization, injection, SSRF, mass assignment, file upload, headers and dependencies. Use when writing or reviewing endpoints, handling untrusted input, or asked for a security review."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Secure API Development (OWASP)

## Purpose

Close the holes that attackers use most, while the code is being written.

## Scope

Covers application code and its configuration. Login and tokens are in spring-security-jwt. Finding design flaws is in threat-modeling.

## When to use

- Any endpoint that accepts input from outside the process.
- A security review of a change.

## When not to use

- As a replacement for a penetration test or a compliance audit.

## Prerequisites

- A list of roles and of who owns which data.

## Core principles

- All input is hostile, including headers, file names, webhooks and your own database's old rows.
- Allow what is known to be good. Never list what is bad.
- Fail closed: an error in a check means no access.

## Mandatory engineering rules

1. Check on every request that the caller may touch this object, inside the query. Broken object-level authorisation is first in the OWASP API list.
2. Bind requests to records with only the fields a client may set. Never bind to entities.
3. Use bind parameters for SQL, and never pass user input to a shell, a template engine, an expression parser or a JNDI lookup.
4. Validate type, length, range and format at the edge, and reject instead of repairing.
5. Encode output for its context. JSON APIs send `Content-Type: application/json` and `X-Content-Type-Options: nosniff`.
6. For URLs supplied by users, allow only known hosts, resolve and check the address against private ranges, refuse redirects, and restrict outgoing traffic at the network.
7. For uploads, limit size, detect the type from content, create your own file name, store outside the web root, and serve from another domain as an attachment.
8. When unpacking archives, check each path stays inside the target, and cap the number and total size of files.
9. Turn off external entities in every XML parser.
10. Never use Java native deserialisation or polymorphic JSON typing on untrusted data.
11. Limit everything: body size, page size, rate, query depth, execution time.
12. Return generic errors, and log details with an id.
13. Scan dependencies and container images in CI, and agree on how fast critical findings are fixed.
14. Use `SecureRandom` for tokens, and compare secrets with `MessageDigest.isEqual`.

## Recommended implementation patterns

- Put authorisation into repository methods: `findByIdAndOwner(id, owner)`.
- One wrapper client for outgoing requests to user-supplied URLs.
- Security headers at the gateway: HSTS, a content security policy for pages, `Referrer-Policy`.

## Project structure

```
security/
├── OutboundUrlPolicy.java
├── UploadPolicy.java
└── RouteAccessTest.java    # fails when a new route has no rule
```

## Naming conventions

- Name checks for what they permit: `canRefund(order, user)`.
- Untrusted values keep `raw` or `untrusted` in their name until they are validated.

## Security requirements

- Keep secrets in a secret manager, and rotate them when someone leaves or a log leaked.
- Separate production access from development, and log administrative actions.

## Performance considerations

- Check cheap limits first (size, rate), then authenticate, then do expensive work.
- Beware of regular expressions with nested repetition on user input. They can take exponential time.

## Testing requirements

- For every object endpoint, try another user's id.
- Send unknown and forbidden fields (`role`, `price`), and check that nothing changes.
- Try `../`, a private address, a redirect to a private address, an oversized body and a wrong content type.

## Anti-patterns

- Security through a hidden button.
- A random id as the only protection.
- Checking an extension or the client's `Content-Type` for uploads.
- Blocking the word `localhost` as SSRF protection.

## Code examples

- [`examples/OutboundUrlPolicy.java`](examples/OutboundUrlPolicy.java): Only known hosts over HTTPS, and no address inside the private network.

## Implementation checklist

- [ ] Every object access checks the owner in the query.
- [ ] No user input reaches SQL, a shell, a template or a file path unchecked.
- [ ] Requests cannot set fields they should not.
- [ ] Size, rate and time limits exist.
- [ ] The dependency scan has no open critical finding.

## Definition of Done

- The abuse tests (other user's id, extra fields, traversal, internal URL) pass in CI.
- A new route without an access rule fails the build.

## References

- [OWASP API Security Top 10](https://owasp.org/API-Security/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/)
