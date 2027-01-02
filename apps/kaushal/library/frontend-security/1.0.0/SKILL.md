---
name: frontend-security
description: "Secures browser code - XSS prevention, Content Security Policy, token and cookie handling, CSRF, CORS, postMessage, third-party scripts and dependencies. Use when rendering user content, handling login in a browser, setting security headers, or reviewing frontend code for security."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Frontend Security

## Purpose

Keep an attacker's code out of your pages, and limit what it could do if it got in.

## Scope

Covers code that runs in browsers and the headers that protect it. Server checks are in secure-api.

## When to use

- Rendering content from users, a CMS or a model.
- Handling sign-in, payments or embedded third parties.

## When not to use

- As a substitute for checks on the server.

## Prerequisites

- Control over response headers, or a hosting platform that lets you set them.

## Core principles

- Everything in the browser can be read and changed by its user.
- One XSS gives the attacker everything the page can do.
- Prevent first, then contain.

## Mandatory engineering rules

1. Let the framework escape. Use `textContent`, never `innerHTML`, for plain text.
2. When you must render HTML, sanitise it with DOMPurify right before inserting it, with a short list of allowed tags.
3. Check the protocol of links from users. `javascript:` and `data:` must not pass.
4. Send a Content Security Policy with nonces or hashes, `object-src 'none'`, `base-uri 'none'` and `frame-ancestors`. Start in report-only mode.
5. Keep session tokens in `HttpOnly`, `Secure`, `SameSite` cookies. Anything in `localStorage` can be read by any script on the page.
6. With cookies, protect changes with `SameSite` plus a token or a check of the `Origin` header.
7. Put no secret into the bundle. Variables with a public prefix (`NEXT_PUBLIC_`, `VITE_`) are published.
8. Check `event.origin` and the shape of data in each `message` handler, and name the target origin when sending.
9. Load third-party scripts only with a reason, with Subresource Integrity when the file is fixed, and never on payment or login pages.
10. Accept only relative paths or known hosts as redirect targets.
11. Commit the lock file, install with `npm ci`, and review new dependencies and their install scripts.
12. Turn off source maps in public, or make sure they reveal nothing you mind.

## Recommended implementation patterns

- A backend for frontend that holds tokens and gives the browser only a session cookie.
- A sandboxed `iframe` on another origin for untrusted HTML.
- Trusted Types to block unsafe DOM writes.

## Project structure

```
src/lib/security/
├── sanitizeHtml.ts     # the only use of innerHTML
├── safeUrl.ts
└── headers.ts          # CSP and friends
```

## Naming conventions

- Mark checked HTML with its own type (`SafeHtml`), so that plain strings do not fit.

## Security requirements

- Headers: CSP, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Clear storage, caches and service worker data on logout.

## Performance considerations

- A strict policy with nonces makes pages dynamic. Use hashes for static pages.

## Testing requirements

- Insert `<img src=x onerror=alert(1)>` and `javascript:alert(1)` in every field that is shown again.
- Collect CSP reports, and check that an inline script is blocked.
- Search the built bundle for keys.

## Anti-patterns

- Filtering `<script>` with a regular expression.
- `unsafe-inline` in `script-src` without a nonce.
- `postMessage(data, "*")`.
- Checking admin rights only in the client.

## Code examples

- [`examples/safe-url.ts`](examples/safe-url.ts): One function for links from users and one for redirect targets.

## Implementation checklist

- [ ] Every `innerHTML` or `dangerouslySetInnerHTML` goes through the sanitiser.
- [ ] The policy is enforced and has no `unsafe-inline` for scripts.
- [ ] No token is readable by JavaScript.
- [ ] No secret is in the bundle.
- [ ] Third-party scripts are listed with an owner and a reason.

## Definition of Done

- The injection tests show text, not behaviour.
- Security headers are checked automatically on the deployed site.

## References

- [MDN: Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
- [OWASP XSS prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
