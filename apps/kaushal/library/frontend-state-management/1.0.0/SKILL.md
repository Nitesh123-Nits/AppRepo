---
name: frontend-state-management
description: "Chooses and implements state management in web frontends - server cache, URL, form, local and global state, optimistic updates and persistence. Use when picking between React Query, Redux, Zustand or context, or fixing stale data, duplicated state or lost filters."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Frontend State Management

## Purpose

Keep each piece of state in the one place that owns it, so that screens never disagree.

## Scope

Covers web clients. The ideas hold for mobile.

## When to use

- Choosing a state library.
- Data is stale, duplicated or lost on reload.

## When not to use

- A page with two inputs. `useState` is enough.

## Prerequisites

- A list of the state in the feature, and who owns each item.

## Core principles

- Server data in the browser is a cache. It needs freshness rules, not a store.
- If a link should reproduce the view, the state belongs in the URL.
- Global is the last choice, not the first.

## Mandatory engineering rules

1. Classify first: server data, URL, form, local interface, or truly global.
2. Use a query library (TanStack Query, SWR, RTK Query) for server data. Do not copy its results into a store.
3. Put every input that changes the result into the query key.
4. Set `staleTime` on purpose for each kind of data. The default of zero refetches often.
5. After a change, invalidate the affected queries, or write the server's answer into the cache.
6. Keep filters, sorting, page and selected tab in the URL, and read them through a parser that tolerates bad values.
7. Keep form state inside the form until it is submitted.
8. For optimistic updates: cancel running queries, save a snapshot, apply, restore on error, refetch at the end.
9. Derive, do not store: totals, filtered lists and "is valid" are calculated.
10. Select small slices from a global store, so that components update only when needed.
11. Clear caches and stores on logout and when the account changes.
12. Give persisted state a version and a migration.

## Recommended implementation patterns

- A state machine (a reducer with a union type) for flows such as checkout.
- Zustand for small global needs, Redux Toolkit where many people need strict conventions and tools.
- `BroadcastChannel` or refetch on focus to keep tabs in step.

## Project structure

```
features/orders/
├── orders.queries.ts     # keys, fetchers, options
├── useOrderFilters.ts    # URL state
└── OrdersPage.tsx
```

## Naming conventions

- Query keys go from general to specific: `["orders", "list", filters]`.
- Actions say what happened: `couponRejected`.

## Security requirements

- Do not keep tokens or personal data in persisted stores.
- Never trust a price or a role from client state on the server.

## Performance considerations

- Split contexts by how often they change.
- Keep large normalised data out of React state, and prefetch on intent.

## Testing requirements

- Reload, go back, and open the link in a new tab: the view is the same.
- Let a mutation fail and check that the screen is restored.
- Log out and in as another user: nothing old appears.

## Anti-patterns

- `isLoading`, `error` and `data` in Redux for each request, by hand.
- Syncing two stores with effects.
- A filter in `useState` that disappears on refresh.
- Optimistic updates for payments.

## Code examples

- [`examples/order-filters.ts`](examples/order-filters.ts): Filters live in the URL, tolerate bad input and produce a stable query key.

## Implementation checklist

- [ ] Each state item has one owner.
- [ ] Server data is not copied into a store.
- [ ] Shareable views are fully described by the URL.
- [ ] Optimistic updates roll back.
- [ ] Logout clears everything.

## Definition of Done

- No two places on screen can show different values for the same fact.
- Removing the global store entirely was considered.

## References

- [TanStack Query documentation](https://tanstack.com/query/latest)
- [React: managing state](https://react.dev/learn/managing-state)
