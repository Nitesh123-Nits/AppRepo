---
name: nextjs-app-router
description: "Builds Next.js applications with the App Router - server and client components, data fetching, caching and revalidation, server actions, auth checks, streaming and metadata. Use when writing or reviewing Next.js 14 to 16 code, or fixing stale pages, hydration errors or leaked server data."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Next.js App Router

## Purpose

Use the server for data and secrets and the browser for interaction, with a clear line between them.

## Scope

Covers the App Router in Next.js 14 and later. Caching defaults changed between major versions, so check yours first.

## When to use

- Building or reviewing a Next.js application.
- Pages are stale, hydration fails, or bundles are large.

## When not to use

- Apps entirely behind a login without SEO needs. A single-page app with an API can be simpler.

## Prerequisites

- The exact Next.js version, and the caching page of its documentation.

## Core principles

- Components are server components until they need state, effects or browser APIs.
- Everything that crosses to a client component is public.
- Know for each page: static, cached for how long, or dynamic.

## Mandatory engineering rules

1. Put `"use client"` on the smallest leaf that needs it, and pass server-rendered children into it.
2. Mark modules with secrets or database access with `import "server-only"`.
3. Load data in server components, and start independent loads together with `Promise.all`.
4. Return only needed fields from a data access layer. Passing a whole user record to a client component publishes it.
5. State caching explicitly for each load. In Next.js 15 and later `fetch` is not cached by default, and in 14 it was.
6. Revalidate by tag after a change.
7. Treat each server action as a public endpoint: check the session, check permission on the object, validate the input.
8. Do not rely on middleware (called `proxy` from version 16) alone for authorisation. Check again where the data is read.
9. Await `params`, `searchParams`, `cookies()` and `headers()` from version 15.
10. Add `loading.tsx` or `Suspense` around slow parts, and `error.tsx` and `not-found.tsx` for each area.
11. Avoid hydration differences: no `Date.now()`, random values or `window` checks while rendering.
12. Export `metadata` or `generateMetadata`, a canonical URL, a sitemap and structured data for public pages.

## Recommended implementation patterns

- Filters in `searchParams`, so that server components can read them.
- `useActionState` and `useOptimistic` for forms that also work before JavaScript has loaded.
- Static export when no page needs a server.

## Project structure

```
src/
├── app/(shop)/products/[slug]/ page.tsx, loading.tsx, error.tsx
├── features/cart/ actions.ts, CartButton.tsx
└── server/        # import "server-only": db.ts, products.ts, session.ts
```

## Naming conventions

- Files with server actions are called `actions.ts`. Cache tags follow `product:42`.

## Security requirements

- Variables with `NEXT_PUBLIC_` end up in the browser.
- Values captured by an inline server action are sent to the client in encrypted form. Do not capture secrets.
- Keep Next.js patched. Framework flaws have allowed authorisation bypass and remote code execution.

## Performance considerations

- Look at the build output for page type and size.
- Use `next/image` and `next/font`, and mark the main image as high priority.

## Testing requirements

- Call server actions without a session, and with another user's id.
- Test against `next build && next start`. Development mode caches differently.

## Anti-patterns

- `"use client"` at the top of each page.
- Calling your own route handler from a server component. Call the function.
- Fetching in `useEffect` what the server could have sent.
- Assuming a cache behaviour from a blog post about another version.

## Code examples

- [`examples/actions.ts`](examples/actions.ts): A server action treated as the public endpoint it is.

## Implementation checklist

- [ ] Client components are small leaves.
- [ ] No secret or unneeded field crosses to the client.
- [ ] Each load has an explicit cache decision.
- [ ] Server actions check session, permission and input.
- [ ] Loading, error and not-found states exist.

## Definition of Done

- For each route you can say how fresh its data is and why.
- Calling any action by hand gives no access that the interface would not give.

## References

- [Next.js documentation](https://nextjs.org/docs/app)
- [Next.js: data security](https://nextjs.org/docs/app/guides/data-security)
