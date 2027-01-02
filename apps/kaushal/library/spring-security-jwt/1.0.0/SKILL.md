---
name: spring-security-jwt
description: "Secures Spring Boot APIs with Spring Security 6 and 7 as an OAuth 2 resource server - JWT validation, roles and scopes, method security, CORS, CSRF, password storage and token lifetime. Use when adding login, JWT, OAuth2, roles or permissions to a Spring application or reviewing its security configuration."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Spring Security with JWT and OAuth 2

## Purpose

Make sure that every request is authenticated correctly and is allowed to touch the exact object it asks for.

## Scope

Covers APIs that accept bearer tokens, and browser sessions in outline. It does not cover running your own identity provider.

## When to use

- Protecting a Spring Boot API.
- Reviewing a `SecurityFilterChain`, JWT code or role checks.

## When not to use

- Server-rendered apps with one backend. Session cookies are simpler and can be revoked at once.

## Prerequisites

- An identity provider that publishes its keys (JWKS), or a strong secret that only your server knows.

## Core principles

- Use the framework. Do not parse tokens by hand.
- Authentication says who. Authorisation says which object. Most breaches are in the second.
- Deny by default and open paths one by one.

## Mandatory engineering rules

1. Use `spring-boot-starter-oauth2-resource-server` and its decoder. Do not write a custom JWT filter.
2. Validate signature, expiry, issuer **and audience**. Spring checks the issuer when you configure it. Add the audience yourself.
3. Fix the accepted algorithm on the server. Never take it from the token header on trust.
4. End the rule list with `anyRequest().authenticated()` or `denyAll()`.
5. Check ownership of the object in the query or with `@PreAuthorize`, not only the role.
6. Keep access tokens short (5 to 15 minutes), and rotate refresh tokens on every use. A reused refresh token revokes the whole family.
7. Decide how you revoke: a short lifetime, a token version on the user, or introspection. Write the choice down.
8. Do not put personal data or secrets in a JWT. It is signed, not encrypted.
9. In browsers, keep tokens out of `localStorage`. Prefer a backend-for-frontend with an `HttpOnly`, `Secure`, `SameSite` cookie.
10. Disable CSRF protection only for an API that never authenticates with cookies. Keep it for anything that does.
11. List exact CORS origins. Never combine credentials with a wildcard.
12. Hash passwords with `DelegatingPasswordEncoder` (bcrypt or Argon2), and limit attempts per account and per address.
13. Use the authorization code flow with PKCE for user login. The password and implicit grants are obsolete.

## Recommended implementation patterns

- Map the provider's claim to authorities in one `JwtAuthenticationConverter`.
- Give permissions to the code (`orders:refund`) and group them into roles in configuration.
- Separate filter chains, with `securityMatcher` and `@Order`, for the API and for Actuator.

## Project structure

```
security/
├── SecurityConfig.java
├── AudienceValidator.java
└── OrderAccess.java        # bean for @PreAuthorize("@orderAccess.canRead(…)")
```

## Naming conventions

- Scopes are `resource:action`. Roles are nouns: `SUPPORT_AGENT`.
- Spring adds `ROLE_` for `hasRole`. Use `hasAuthority` for scopes, to avoid confusion.

## Security requirements

- Keep clock skew small (60 seconds is Spring's default).
- Return 401 when the caller is not authenticated and 403 when it is but may not. Use 404 where existence is private.
- Log failed logins and denied access without the token.
- Plan key rotation: accept the old and the new key for one token lifetime.

## Performance considerations

- The decoder caches keys from the JWKS endpoint. Make sure that an unreachable provider does not stall every request.
- bcrypt is slow on purpose. Size the login path for it, and rate limit it.

## Testing requirements

- Without a token 401, with a wrong role 403, and with another user's object 404.
- Expired, wrong issuer, wrong audience, and a token signed with another key are all refused.
- A test lists every route and fails if a new one is public by accident.

## Anti-patterns

- `permitAll()` on `/api/**` with checks left to controllers.
- A JWT with a lifetime of weeks and no way to revoke it.
- Calling `Jwts.parser()` in a handwritten filter that swallows exceptions.
- Checking roles only in the user interface.

## Code examples

- [`examples/SecurityConfig.java`](examples/SecurityConfig.java): Resource server that denies by default and checks issuer and audience.

## Implementation checklist

- [ ] The chain ends in `authenticated()` or `denyAll()`.
- [ ] Issuer, audience, expiry and algorithm are all checked.
- [ ] Every read and write of an object checks its owner or tenant.
- [ ] Tokens are short-lived, and the revocation choice is written down.
- [ ] The negative tests (401, 403, 404, bad tokens) exist.

## Definition of Done

- A valid token for one user cannot read or change another user's data, shown by tests.
- A stolen access token stops working within the documented time.

## References

- [Spring Security: OAuth 2 resource server](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/index.html)
- [JWT best current practices (RFC 8725)](https://www.rfc-editor.org/rfc/rfc8725)
- [OAuth 2.0 security best current practice (RFC 9700)](https://www.rfc-editor.org/rfc/rfc9700)
