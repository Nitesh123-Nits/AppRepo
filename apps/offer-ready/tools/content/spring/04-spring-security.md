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

### Explanation
- **Authentication (authn)** answers "**who are you?**": verifying identity with a password, OTP, certificate, or by validating a token issued by a trusted identity provider. The result is a *principal* (user id) and its *authorities* (roles/scopes).
- **Authorization (authz)** answers "**what are you allowed to do?**": deciding whether that principal can perform this action on this resource.

Authentication always comes first; authorization uses its result.

**HTTP status codes**: failed or missing authentication → **401 Unauthorized** (the name is historical; it means "unauthenticated"). Authenticated but not permitted → **403 Forbidden**. Some APIs return 404 instead of 403 to avoid revealing that a resource exists.

**In Spring Security**
- Authentication: filters such as the bearer-token filter (JWT) or form login build an `Authentication` object, store it in the `SecurityContext` (thread-local per request).
- Authorization: URL rules in `SecurityFilterChain` (`.requestMatchers("/admin/**").hasRole("ADMIN")`) and method security (`@PreAuthorize("hasRole('ADMIN') or #id == authentication.name")`).

**Types of authorization**: role-based (RBAC: ADMIN, SUPPORT), permission/scope-based (`orders:write`), and attribute/ownership-based (a user may view only *their own* orders), which is where most real bugs (IDOR) happen and must be checked in code.

### Answer
- Coarse checks (URL patterns, scopes) in the filter chain; fine-grained checks (does this user own order 42?) in the service layer.
- Never rely on hiding UI elements: authorise on the server for every request.
- Broken object-level authorization (IDOR) is the most common API vulnerability (OWASP API Top 10 #1).

### How to say it in the interview
"Authentication establishes who the caller is; authorization decides what they may do, and it always comes second. A missing or invalid identity gets 401, an authenticated caller without permission gets 403. In Spring Security, filters authenticate and store the result in the SecurityContext, then URL rules and method security authorize, including ownership checks so users can only access their own data."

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

### Explanation
Spring Security is implemented as a chain of **servlet filters** that every request passes through before reaching your controllers.

![Filters run in order before your controller is reached](illus:security-chain)

**How it's wired**
1. The servlet container calls `DelegatingFilterProxy` (a normal filter registered by Boot).
2. It delegates to Spring's `FilterChainProxy` bean.
3. `FilterChainProxy` picks the first matching **`SecurityFilterChain`** for the request (you can define several, e.g. one for `/api/**` with JWT and one for `/admin/**` with form login), ordered by `@Order`.
4. That chain's filters run in a fixed order. Important ones: CORS → CSRF → authentication filters (e.g. `BearerTokenAuthenticationFilter`, `UsernamePasswordAuthenticationFilter`) → `SecurityContextHolderFilter` → `ExceptionTranslationFilter` → `AuthorizationFilter`.

**What happens on a JWT-protected request**
- The bearer token filter extracts the token and asks an `AuthenticationManager` (with a `JwtAuthenticationProvider`) to validate it (signature, expiry, issuer, audience) and convert claims to authorities.
- On success, the `Authentication` goes into the `SecurityContext`.
- `AuthorizationFilter` checks the rules for the URL.
- If authentication is missing → `ExceptionTranslationFilter` triggers the `AuthenticationEntryPoint` (401); if access is denied → `AccessDeniedHandler` (403).

**Configuration (Spring Security 6)**: a `@Bean SecurityFilterChain` using the lambda DSL, e.g. stateless session, `csrf` disabled for pure token APIs, `oauth2ResourceServer(jwt())`, and `authorizeHttpRequests` rules. Adding your own filter: `http.addFilterBefore(myFilter, BearerTokenAuthenticationFilter.class)`.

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

### How to say it in the interview
"Spring Security is a chain of servlet filters: DelegatingFilterProxy hands requests to FilterChainProxy, which selects the matching SecurityFilterChain. Its filters handle CORS, CSRF, authentication, storing the result in the SecurityContext, and finally the AuthorizationFilter checks access rules, while ExceptionTranslationFilter turns failures into 401 or 403. I configure it with SecurityFilterChain beans and can insert custom filters at specific positions."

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

### Explanation
A **JWT (JSON Web Token)** is a compact, signed token that carries claims about a user. It has three Base64URL parts separated by dots: `header.payload.signature`.
- **Header**: algorithm and key id (`alg: RS256`, `kid`).
- **Payload (claims)**: `sub` (user id), `iss` (issuer), `aud` (intended audience), `exp` (expiry), `iat`, plus custom claims like `roles` or `scope`.
- **Signature**: the header and payload signed with the issuer's key, so anyone with the public key can verify that nobody altered the token.

**Important**: a standard JWT (JWS) is **signed, not encrypted**. Anyone can decode and read the payload. Never put secrets or sensitive personal data in it.

**Validating a JWT (what a resource server must check)**
1. Signature with the issuer's public key (fetched from the JWKS endpoint, cached, rotated by `kid`).
2. Algorithm is the expected one (reject `alg: none` and algorithm confusion).
3. `exp` not passed (with small clock skew), `nbf` if present.
4. `iss` is the trusted issuer and `aud` includes this API.
5. Then map scopes/roles to authorities.

**Trade-offs**
- **Pros**: stateless verification (no session lookup), works well across microservices and the gateway.
- **Cons**: **hard to revoke** before expiry. Mitigate with **short lifetimes** (5–15 min) plus **refresh tokens** (longer-lived, stored securely, rotated, revocable server-side), and a deny-list for emergencies. Tokens grow with claims (sent on every request).
- **Storage in browsers**: avoid `localStorage` (readable by XSS); prefer the BFF pattern with an `HttpOnly`, `Secure`, `SameSite` cookie holding a session, with tokens kept server-side.

**Symmetric vs asymmetric**: HS256 uses one shared secret (every verifier could also mint tokens); RS256/ES256 use a private key to sign and a public key to verify, which is preferred when many services verify.

### Answer
- Payload is **encoded, not encrypted**: never put secrets or sensitive PII in it.
- Reject `alg: none` and algorithm confusion (HS256 with a public key); pin expected algorithms.
- Revocation options: short expiry, refresh-token rotation with reuse detection, a deny-list of `jti`s in Redis for emergencies.
- Store browser tokens carefully: `HttpOnly`, `Secure`, `SameSite` cookies (then you need CSRF protection) vs `localStorage` (exposed to XSS). Many teams use a backend-for-frontend that keeps tokens server-side.
- Spring: `spring.security.oauth2.resourceserver.jwt.issuer-uri` auto-configures validation and key rotation.

### How to say it in the interview
"A JWT is header, claims and a signature; it's signed, not encrypted, so it must not contain secrets. A resource server verifies the signature with the issuer's JWKS public key and checks the algorithm, expiry, issuer and audience before mapping scopes to authorities. JWTs allow stateless verification across services, but they're hard to revoke, so I keep access tokens short-lived with rotating refresh tokens, prefer asymmetric signing, and avoid storing tokens in localStorage."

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

### Explanation
**OAuth 2.0** is an **authorization delegation** protocol: it lets an application obtain an **access token** to call an API on a user's behalf (or on its own behalf) **without handling the user's password**. Example: "Allow this app to read your Google Calendar."

Roles:
- **Resource owner**: the user.
- **Client**: the app wanting access.
- **Authorization server**: issues tokens after authenticating the user and getting consent (Keycloak, Okta, Auth0, Cognito, Google).
- **Resource server**: the API that accepts tokens (your Spring Boot service).

**Main grant types (flows)**
| Flow | Used by | Notes |
|---|---|---|
| **Authorization Code + PKCE** | Web apps, SPAs, mobile apps | User logs in at the auth server, client gets a code and exchanges it for tokens; PKCE prevents code interception. The recommended flow for users |
| **Client Credentials** | Service-to-service | No user; the service authenticates with its own credentials to get a token with its scopes |
| Refresh token | Any client | Get new access tokens without re-login |
| Device code | TVs, CLIs | User approves on another device |
| ~~Implicit~~, ~~Password~~ | — | Deprecated (OAuth 2.1) |

**OpenID Connect (OIDC)** is a thin **identity layer on top of OAuth 2.0**. OAuth alone tells an API "this token may read calendars" but not reliably *who* the user is. OIDC adds the **ID token** (a JWT with `sub`, `email`, `name`, intended for the client), the `openid` scope, the `/userinfo` endpoint and discovery (`/.well-known/openid-configuration`). Use OIDC for **login**, OAuth access tokens for **API access**.

**In Spring Boot**: `spring-boot-starter-oauth2-resource-server` validates JWT access tokens (`issuer-uri` config); `spring-boot-starter-oauth2-client` handles login and token management for clients.

### Answer
Roles: resource owner (user), client (app), authorization server (Keycloak, Okta, Cognito, Auth0), resource server (your API).

Authorization Code + PKCE in short:
1. Client redirects the user to the auth server with `code_challenge`.
2. User logs in and consents; auth server redirects back with a short-lived `code`.
3. Client exchanges `code` + `code_verifier` for tokens at the token endpoint.
4. Client calls the API with `Authorization: Bearer <access_token>`; the API validates it.

- Spring roles: `spring-boot-starter-oauth2-client` (login, token relay) and `-oauth2-resource-server` (validate tokens).
- Scopes describe what the client may do; roles/permissions describe what the user may do: check both.

### How to say it in the interview
"OAuth 2 delegates authorization: a client obtains an access token from an authorization server to call a resource server without seeing the user's password. Users go through the authorization code flow with PKCE, services use client credentials, and refresh tokens renew access; implicit and password flows are deprecated. OpenID Connect adds authentication on top with an ID token and userinfo, so OIDC is for login and access tokens are for APIs. In Spring, my APIs are resource servers that validate JWTs from the issuer."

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

### Explanation
**Role-based access control (RBAC)** assigns permissions to roles (ADMIN, SUPPORT, CUSTOMER) and roles to users. Checks then ask "does this user have role X?" instead of listing users. For finer control, use **permissions/scopes** (`orders:read`, `refunds:approve`) mapped from roles or token scopes.

**Two places to enforce it in Spring Security**
1. **URL-level rules** in the `SecurityFilterChain`: `.requestMatchers(HttpMethod.POST, "/api/refunds/**").hasAuthority("SCOPE_refunds:approve")`. Good for coarse rules.
2. **Method security** (`@EnableMethodSecurity`):
   - `@PreAuthorize("hasRole('ADMIN')")` before the method runs,
   - `@PreAuthorize("#customerId == authentication.name or hasRole('SUPPORT')")` using method arguments,
   - `@PostAuthorize("returnObject.ownerId == authentication.name")` to check the result,
   - custom beans in expressions: `@PreAuthorize("@orderSecurity.canView(#orderId, authentication)")` for complex ownership logic.

**Roles vs authorities**: `hasRole('ADMIN')` checks the authority `ROLE_ADMIN`; `hasAuthority('SCOPE_orders:read')` checks exactly. JWT scopes map to `SCOPE_*` authorities by default; configure a `JwtAuthenticationConverter` to map a `roles` claim.

**The most common real bug: missing ownership checks (IDOR)**. A customer calls `GET /orders/123` that belongs to someone else. Role checks pass ("they're a customer") but the data isn't theirs. Always verify ownership, either in method security or by scoping the query (`findByIdAndCustomerId`). Method security is proxy-based, so self-invocation isn't protected.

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

### How to say it in the interview
"RBAC maps users to roles and roles to permissions. I enforce coarse rules on URLs in the SecurityFilterChain and fine-grained ones with method security: @PreAuthorize using roles, scopes, method arguments or a custom bean, and @PostAuthorize to check returned data. The critical part is ownership: a user with the right role must still only access their own resources, so I check ownership or scope the query by the authenticated user."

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

### Explanation
Passwords must never be stored in plain text or with reversible encryption, and not with fast hashes like MD5/SHA-256 either: attackers can try billions of guesses per second on GPUs against a leaked database.

**Use a slow, salted, adaptive password hashing function**:
- **bcrypt** (Spring's default `BCryptPasswordEncoder`, cost factor e.g. 10–12),
- **Argon2id** (memory-hard, recommended by OWASP for new systems),
- **scrypt** or **PBKDF2** (FIPS environments).

**How they help**
- **Salt**: a random value per password stored with the hash, so identical passwords produce different hashes and precomputed rainbow tables are useless.
- **Work factor**: makes each hash deliberately expensive (tens to hundreds of ms), slowing brute force massively; increase it as hardware improves.
- **Memory hardness** (Argon2, scrypt): makes GPU/ASIC attacks expensive.

**In Spring**: use `PasswordEncoderFactories.createDelegatingPasswordEncoder()`. It stores the algorithm id with the hash (`{bcrypt}$2a$10$…`), so you can upgrade algorithms over time and re-hash on next successful login (`upgradeEncoding`). Verify with `encoder.matches(raw, stored)`, which also uses constant-time comparison.

**Related practices**: rate-limit and lock out repeated failed logins, check new passwords against breached-password lists, support MFA, and don't log passwords (even in failed-login logs).

### Answer
- Salt defeats rainbow tables; work factor slows brute force (tune to ~100 ms per hash on your hardware).
- Fast hashes (SHA-256, MD5) are wrong for passwords even with a salt.
- Add rate limiting/lockout and breached-password checks; prefer SSO/passkeys where possible.

### How to say it in the interview
"Passwords are stored only as slow, salted, adaptive hashes: bcrypt by default in Spring, or Argon2id for new systems, never MD5, SHA or reversible encryption. The per-password salt defeats rainbow tables and the work factor slows brute force. I use Spring's DelegatingPasswordEncoder so the algorithm is recorded with the hash and can be upgraded on login, and add rate limiting, breached-password checks and MFA."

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

### Explanation
They're often confused, but they solve opposite problems.

**CSRF (Cross-Site Request Forgery)** is an **attack**. You're logged in to `bank.com` (session cookie in the browser). You visit `evil.com`, which contains a hidden form that POSTs to `bank.com/transfer`. The browser **automatically attaches your bank cookie**, so the bank sees a legitimate-looking authenticated request.
- **Defences**: CSRF tokens (a random value the server puts in the page and requires in each state-changing request, which `evil.com` can't read), **`SameSite=Lax/Strict` cookies** (browser doesn't send the cookie on cross-site requests), checking `Origin`/`Referer`.
- **Spring Security** enables CSRF protection by default for browser/session apps. For **stateless APIs authenticated with bearer tokens in the `Authorization` header**, CSRF isn't applicable (the browser doesn't attach those automatically), so it's commonly disabled there. If you use cookies for auth, keep it.

**CORS (Cross-Origin Resource Sharing)** is a **relaxation mechanism**. Browsers enforce the **same-origin policy**: JavaScript on `app.example.com` can't read responses from `api.example.com` unless that API says it's allowed. CORS headers tell the browser which origins, methods and headers are permitted.
- For non-simple requests (e.g. `PUT`, JSON content type, custom headers), the browser first sends an **OPTIONS preflight**; the server answers with `Access-Control-Allow-Origin`, `-Methods`, `-Headers`, and optionally `-Allow-Credentials` and `-Max-Age`.
- **Spring**: configure a `CorsConfigurationSource` and `http.cors(...)` so preflights are handled before authentication. List explicit origins; never use `*` together with credentials.
- CORS is **not a security boundary for your API**: non-browser clients (curl, servers) ignore it. It only protects users' browsers.

### Answer
- CORS preflight: browsers send `OPTIONS` with `Origin`/`Access-Control-Request-Method` for non-simple requests; the server answers with allowed origins/methods/headers.
- Never combine `Access-Control-Allow-Origin: *` with credentials; whitelist exact origins.
- In Spring Security configure CORS in the security chain (`http.cors(...)`) so preflight requests aren't rejected as unauthenticated.

### How to say it in the interview
"CSRF is an attack where another site makes the victim's browser send an authenticated request using their cookies; it's prevented with CSRF tokens, SameSite cookies and origin checks, and Spring enables it by default for session-based apps, while stateless bearer-token APIs usually disable it. CORS is the browser mechanism that lets a page from one origin read responses from another; the server declares allowed origins, methods and headers, answering OPTIONS preflights. I configure explicit origins and remember CORS doesn't protect the API from non-browser clients."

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

### Explanation
After login, the server must recognise the user on later requests. Two broad approaches:

**Server-side sessions (stateful)**
- The server stores session data (user id, roles) and gives the browser a random **session id** in a cookie (`JSESSIONID`).
- **Pros**: easy revocation (delete the session), small cookie, sensitive data stays on the server.
- **Cons**: with multiple instances you need **sticky sessions** or a **shared session store**: **Spring Session** with Redis or JDBC solves this transparently.

**Stateless tokens**
- The client sends a signed token (JWT) on each request; the server verifies it without storing anything.
- **Pros**: scales easily, good for APIs and service-to-service.
- **Cons**: revocation is hard, tokens can be large, and storing them in browsers safely is tricky.
- In Spring Security: `sessionCreationPolicy(STATELESS)` for pure APIs.

**Security practices for sessions**
- Cookies: `HttpOnly` (not readable by JavaScript), `Secure` (HTTPS only), `SameSite=Lax/Strict`.
- **Session fixation protection**: issue a **new session id after login** (Spring does this by default) so an attacker can't pre-plant an id.
- Idle and absolute timeouts; logout invalidates the session server-side.
- **Concurrent session control** (limit sessions per user), and the ability to revoke all sessions after a password change.

**Common modern pattern for web apps**: the **BFF (Backend for Frontend)**. The browser holds only an `HttpOnly` session cookie with the BFF; the BFF holds OAuth tokens server-side and calls APIs with them. That combines the security of sessions with token-based APIs.

### Answer
- `SessionCreationPolicy.STATELESS` for token APIs: no `HttpSession`, no `SecurityContext` saved between requests.
- Cookie flags: `HttpOnly`, `Secure`, `SameSite=Lax/Strict`; absolute and idle timeouts.
- Spring Session stores sessions in Redis/JDBC so any instance can serve any request.

### How to say it in the interview
"Server-side sessions keep state on the server with a session-id cookie, which makes revocation easy; across instances I'd use Spring Session with Redis rather than sticky sessions. Stateless JWTs scale easily for APIs but are hard to revoke. Either way I use HttpOnly, Secure and SameSite cookies, regenerate the session id after login to prevent fixation, enforce timeouts and server-side logout. For browser apps I like the BFF pattern: a session cookie to the BFF, tokens kept server-side."

### Key points
- Stateful vs stateless trade-off
- Shared session store for horizontal scaling
- Session fixation protection
- Cookie hardening

### Mistakes
- Sticky sessions as the only scaling plan (uneven load, lost sessions on pod restart).

### Follow-ups
- How would you force-logout a user everywhere? (Delete their sessions in the store, or revoke refresh tokens.)
