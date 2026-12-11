---
id: microservices-security
title: Security in Distributed Systems — OAuth2, OIDC, JWT, mTLS
summary: Authentication and authorisation across services, token design, service-to-service identity, secrets and common attacks.
---
## Authentication vs authorisation

- **Authentication (AuthN):** who are you? (login, tokens, certificates)
- **Authorisation (AuthZ):** what may you do? (roles, scopes, ownership checks, policies)

## OAuth 2.0 and OpenID Connect

- **OAuth 2.0** delegates *authorisation*: a client gets an **access token** to call an API on behalf of a user (or itself).
- **OIDC** adds *authentication* on top: an **ID token** (JWT) describing the user.
- Flows: **Authorization Code + PKCE** for web/mobile apps; **Client Credentials** for service-to-service; avoid the implicit and password grants.
- Identity providers: Keycloak, Auth0/Okta, Cognito, Azure AD/Entra ID.

```mermaid
sequenceDiagram
  participant U as User / App
  participant IdP as Identity provider
  participant GW as API gateway
  participant S as Order service
  U->>IdP: login (auth code + PKCE)
  IdP-->>U: access token (JWT, 15 min) + refresh token
  U->>GW: GET /orders (Bearer token)
  GW->>GW: verify signature (JWKS), expiry, audience, scopes
  GW->>S: forward with token (or internal claims header)
  S->>S: authorise: order.userId == token.sub
  S-->>U: orders
```

## JWT essentials

- Header.payload.signature, Base64URL; signed (RS256/ES256 — asymmetric so services verify with the public key from the IdP's JWKS endpoint).
- Claims: `sub`, `iss`, `aud`, `exp`, `iat`, `scope`/roles.
- ✔ Stateless verification at every service — no session lookup.
- ✘ Hard to revoke before expiry → keep access tokens **short-lived** (5–15 min) with refresh tokens; for instant revocation keep a denylist of token ids or use opaque tokens with introspection.
- Never put secrets or sensitive PII in a JWT (it's readable). Always validate `alg`, `iss`, `aud`, `exp`.

```java
@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    return http
        .authorizeHttpRequests(a -> a
            .requestMatchers("/actuator/health/**").permitAll()
            .requestMatchers(HttpMethod.POST, "/orders/**").hasAuthority("SCOPE_orders:write")
            .anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))   // issuer-uri in application.yml
        .csrf(AbstractHttpConfigurer::disable)                         // stateless API with bearer tokens
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .build();
}
```

## Object-level authorisation

The most common API vulnerability (OWASP API #1, BOLA/IDOR): `GET /orders/123` returns someone else's order because the code checks *authentication* but not *ownership*. Always check that the resource belongs to (or is shared with) the caller, ideally in the query: `WHERE id = ? AND user_id = ?`.

## Service-to-service security

- **mTLS** between services (via service mesh or SPIFFE/SPIRE identities): both sides present certificates — encryption + workload identity.
- **Client credentials** tokens with narrow scopes for calls between services; or **token exchange** to carry the end-user context downstream.
- **Zero trust:** don't trust the network; authenticate and authorise every call, including inside the cluster.

## Other must-mention controls

| Area | Controls |
|---|---|
| Transport | TLS 1.2+ everywhere, HSTS |
| Data at rest | Encryption (KMS-managed keys), field-level encryption/tokenisation for card numbers and PII |
| Secrets | Vault / cloud secret manager, rotation, no secrets in code or images |
| Input | Validation, parameterised queries (SQL injection), output encoding (XSS), size limits |
| Abuse | Rate limiting, bot detection, CAPTCHA on sensitive flows, account lockout |
| Audit | Immutable audit logs for admin and money actions |
| Compliance | PCI DSS for cards (minimise scope by using a PSP's vault), GDPR / India DPDP Act for personal data, data residency |
| Supply chain | Dependency scanning, image signing, SBOM |
