title: Spring Security
blurb: Authentication vs authorization, the filter chain, JWT, OAuth2/OIDC, method security, CSRF, CORS and sessions.
group: Spring

## Authentication vs authorization
id: authn-vs-authz
level: Easy
time: 4
tags: authentication, authorization, 401, 403
related: spring-security-filter-chain, rbac-method-security

### Quick
**Authentication** answers "who are you?" (credentials, tokens) and failure is **401 Unauthorized**. **Authorization** answers "what may you do?" (roles, scopes, ownership) and failure is **403 Forbidden**. In Spring Security, authentication produces an `Authentication` stored in the `SecurityContext`; authorization checks it per request or per method.

### Answer
- Coarse checks (URL patterns, scopes) in the filter chain; fine-grained checks (does this user own order 42?) in the service layer.
- Never rely on hiding UI elements: authorise on the server for every request.
- Broken object-level authorization (IDOR) is the most common API vulnerability (OWASP API Top 10 #1).

### Key points
- 401 vs 403
- SecurityContext
- Coarse vs object-level authorization

### Mistakes
- Checking only that the user is logged in, not that they own the resource.

### Follow-ups
- How would you enforce "users can only read their own orders" cleanly?

## The Spring Security filter chain
id: spring-security-filter-chain
level: Medium
time: 10
tags: securityfilterchain, filterchainproxy, delegatingfilterproxy, securitycontext
compile: no
related: spring-mvc-request-lifecycle, jwt, spring-filters-interceptors

### Quick
A servlet filter `DelegatingFilterProxy` hands requests to `FilterChainProxy`, which picks the first matching `SecurityFilterChain` bean and runs its ordered filters: e.g. CORS → CSRF → authentication (form login, basic, bearer token) → session/context persistence → exception translation → authorization. Configure it with a `SecurityFilterChain` `@Bean` (the old `WebSecurityConfigurerAdapter` was removed in Spring Security 6).

### Answer
```java
@Configuration
@EnableMethodSecurity
class SecurityConfig {
    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        return http
            .securityMatcher("/api/**")
            .csrf(csrf -> csrf.disable())                         // stateless bearer-token API
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/api/public/**").permitAll()
                .requestMatchers(HttpMethod.DELETE, "/api/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))
            .build();
    }
}
```
- `ExceptionTranslationFilter` turns `AuthenticationException` into 401 (via `AuthenticationEntryPoint`) and `AccessDeniedException` into 403 (`AccessDeniedHandler`).
- Rules are evaluated in order: put specific matchers before `anyRequest()`.
- Debug with `logging.level.org.springframework.security=TRACE`.

### Key points
- DelegatingFilterProxy → FilterChainProxy → SecurityFilterChain
- Filter order and responsibilities
- Lambda DSL configuration (Security 6)
- Exception translation to 401/403

### Mistakes
- Disabling CSRF for a cookie/session-based browser app.

### Follow-ups
- How would you add a custom API-key filter? (A filter that builds an `Authentication`, placed before `AuthorizationFilter`.)

## JWT: structure, validation and trade-offs
id: jwt
level: Medium
time: 10
tags: jwt, token, signature, expiry, refresh token, revocation
related: oauth2-oidc, spring-security-filter-chain, session-management

### Quick
A JWT is `header.payload.signature` (base64url). The server validates the **signature** (prefer asymmetric RS256/ES256 with keys from a JWKS endpoint), the `exp`/`nbf`, `iss` and `aud`, then trusts the claims without a DB lookup: stateless and scalable. The cost: tokens can't be revoked before expiry, so keep access tokens short-lived (5–15 min) and use rotating refresh tokens.

### Answer
- Payload is **encoded, not encrypted**: never put secrets or sensitive PII in it.
- Reject `alg: none` and algorithm confusion (HS256 with a public key); pin expected algorithms.
- Revocation options: short expiry, refresh-token rotation with reuse detection, a deny-list of `jti`s in Redis for emergencies.
- Store browser tokens carefully: `HttpOnly`, `Secure`, `SameSite` cookies (then you need CSRF protection) vs `localStorage` (exposed to XSS). Many teams use a backend-for-frontend that keeps tokens server-side.
- Spring: `spring.security.oauth2.resourceserver.jwt.issuer-uri` auto-configures validation and key rotation.

### Key points
- Structure and what's validated
- Asymmetric keys and JWKS rotation
- Not encrypted
- Revocation strategies
- Browser storage trade-offs

### Mistakes
- Long-lived (days) access tokens; validating only the signature and not `aud`/`iss`.

### Follow-ups
- JWT vs opaque tokens with introspection: when is each better?

## OAuth2 and OpenID Connect
id: oauth2-oidc
level: Medium
time: 10
tags: oauth2, openid connect, authorization code, pkce, client credentials, scopes
related: jwt, authn-vs-authz

### Quick
**OAuth2** is delegated **authorization**: a client gets an access token to call an API on a user's behalf (scopes) without seeing the password. **OIDC** adds **authentication** on top: an ID token (JWT) describing who logged in, plus a userinfo endpoint. Flows to know: **Authorization Code + PKCE** (web/mobile/SPA users), **Client Credentials** (service-to-service), Refresh Token. The Implicit and Password grants are deprecated.

### Answer
Roles: resource owner (user), client (app), authorization server (Keycloak, Okta, Cognito, Auth0), resource server (your API).

Authorization Code + PKCE in short:
1. Client redirects the user to the auth server with `code_challenge`.
2. User logs in and consents; auth server redirects back with a short-lived `code`.
3. Client exchanges `code` + `code_verifier` for tokens at the token endpoint.
4. Client calls the API with `Authorization: Bearer <access_token>`; the API validates it.

- Spring roles: `spring-boot-starter-oauth2-client` (login, token relay) and `-oauth2-resource-server` (validate tokens).
- Scopes describe what the client may do; roles/permissions describe what the user may do: check both.

### Key points
- Authorization vs authentication (OIDC)
- Main grants and which are deprecated
- Code + PKCE flow steps
- Client credentials for services

### Mistakes
- Using an ID token to call APIs (use the access token).

### Follow-ups
- How do microservices propagate user identity downstream? (Token relay or token exchange; mTLS + client credentials for pure service calls.)

## Role-based access control and method-level security
id: rbac-method-security
level: Medium
time: 7
tags: rbac, preauthorize, method security, roles, authorities
compile: no
related: authn-vs-authz, spring-proxies-aop

### Quick
Enable `@EnableMethodSecurity` and annotate service methods with `@PreAuthorize("hasRole('ADMIN')")` or SpEL that checks ownership (`@PreAuthorize("@orderAuth.canRead(#orderId, authentication)")`). Roles are authorities prefixed `ROLE_`; scopes from JWTs become `SCOPE_x` authorities. It's proxy-based AOP, so self-invocation isn't checked.

### Answer
```java
@Service
class OrderQueries {
    @PreAuthorize("hasAuthority('SCOPE_orders:read') and @orderAuth.isOwner(#orderId, authentication.name)")
    public OrderView get(long orderId) { /* ... */ return null; }
}
```
- Map IdP groups/claims to authorities with a `JwtAuthenticationConverter`.
- `@PostFilter`/`@PostAuthorize` filter results after the call (be careful with large collections).
- For complex policies consider ABAC or an external policy engine (OPA).

### Key points
- @EnableMethodSecurity + @PreAuthorize
- ROLE_ vs SCOPE_ authorities
- Ownership checks via beans in SpEL
- Proxy limitations

### Mistakes
- Using `hasRole('ROLE_ADMIN')` (double prefix).

### Follow-ups
- How do you unit test method security? (`@WithMockUser`, `@WithMockJwt` style helpers, slice tests.)

## Password encoding
id: password-encoding
level: Easy
time: 4
tags: password, bcrypt, argon2, hashing, delegatingpasswordencoder
related: authn-vs-authz

### Quick
Never store passwords reversibly. Hash with a slow, salted, adaptive algorithm: **bcrypt**, **scrypt** or **Argon2** (or PBKDF2 for FIPS). Spring's `DelegatingPasswordEncoder` stores the algorithm id (`{bcrypt}$2a$...`) so you can upgrade algorithms over time.

### Answer
- Salt defeats rainbow tables; work factor slows brute force (tune to ~100 ms per hash on your hardware).
- Fast hashes (SHA-256, MD5) are wrong for passwords even with a salt.
- Add rate limiting/lockout and breached-password checks; prefer SSO/passkeys where possible.

### Key points
- Slow, salted, adaptive hashing
- DelegatingPasswordEncoder for migration
- Rate limiting complements hashing

### Mistakes
- Encrypting passwords "so support can read them".

### Follow-ups
- How would you migrate existing SHA-1 hashes without forcing a reset? (Upgrade on next successful login.)

## CSRF and CORS
id: csrf-cors
level: Medium
time: 8
tags: csrf, cors, samesite, preflight, browser security
related: spring-security-filter-chain, jwt

### Quick
**CSRF**: a malicious site makes the victim's browser send an authenticated request using its **cookies**. Defend with CSRF tokens (Spring's default for session apps) and `SameSite` cookies; stateless APIs using `Authorization: Bearer` headers aren't vulnerable because browsers don't attach those automatically. **CORS** is a browser rule controlling which **origins** may read cross-origin responses; it's not an authentication mechanism and doesn't protect your API from non-browser clients.

### Answer
- CORS preflight: browsers send `OPTIONS` with `Origin`/`Access-Control-Request-Method` for non-simple requests; the server answers with allowed origins/methods/headers.
- Never combine `Access-Control-Allow-Origin: *` with credentials; whitelist exact origins.
- In Spring Security configure CORS in the security chain (`http.cors(...)`) so preflight requests aren't rejected as unauthenticated.

### Key points
- CSRF exploits ambient cookies
- Bearer-token APIs and CSRF
- CORS is browser-enforced read permission
- Preflight handling in the security chain

### Mistakes
- "Fixing" a CORS error by allowing all origins with credentials.

### Follow-ups
- Why does disabling CSRF become dangerous if you later switch to cookie-based tokens?

## Session management
id: session-management
level: Medium
time: 6
tags: session, stateless, spring session, redis, session fixation
related: jwt, csrf-cors

### Quick
Server-side sessions (JSESSIONID cookie) are simple and revocable but need sticky sessions or a shared store (Spring Session + Redis) when scaled out. Stateless tokens avoid shared state but complicate revocation. Spring Security protects against **session fixation** by changing the session ID at login and can limit concurrent sessions.

### Answer
- `SessionCreationPolicy.STATELESS` for token APIs: no `HttpSession`, no `SecurityContext` saved between requests.
- Cookie flags: `HttpOnly`, `Secure`, `SameSite=Lax/Strict`; absolute and idle timeouts.
- Spring Session stores sessions in Redis/JDBC so any instance can serve any request.

### Key points
- Stateful vs stateless trade-off
- Shared session store for horizontal scaling
- Session fixation protection
- Cookie hardening

### Mistakes
- Sticky sessions as the only scaling plan (uneven load, lost sessions on pod restart).

### Follow-ups
- How would you force-logout a user everywhere? (Delete their sessions in the store, or revoke refresh tokens.)
