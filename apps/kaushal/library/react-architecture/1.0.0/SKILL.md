---
name: react-architecture
description: "Structures React 18 and 19 applications - feature folders, component boundaries, hooks, effects, error boundaries, Suspense and data flow. Use when creating or reviewing React components, deciding where logic belongs, or fixing effect loops and tangled components."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# React Application Architecture

## Purpose

Build a React codebase in which a feature can be found, changed and removed without touching the rest.

## Scope

Covers client-side React with function components. Server components are in nextjs-app-router.

## When to use

- Starting or reviewing a React application.
- Components have grown, or effects trigger each other.

## When not to use

- Mostly static pages. Plain HTML or a static site generator is lighter.

## Prerequisites

- React 18 or later, TypeScript in strict mode, and the official hooks lint rules.

## Core principles

- The interface is a function of state. Find the smallest state, and derive the rest.
- Effects are for talking to something outside React.
- Components close together in use live close together in files.

## Mandatory engineering rules

1. Organise by feature, with a small public entry per feature. Shared parts move to `shared/` on their third use.
2. Separate fetching, decisions and display: a hook gets data, a component shows it.
3. Calculate derived values while rendering. Never copy props or other state into state with an effect.
4. Put reactions to a user action into the event handler, not into an effect.
5. Clean up in every effect that subscribes, sets a timer or fetches, and ignore answers that arrive too late.
6. Follow the hooks lint rules. Do not silence `exhaustive-deps`.
7. Use stable ids as keys, never the index of a list that can change.
8. Reset a component by changing its `key`, not by an effect that clears fields.
9. Place error boundaries around each independent area, and give a way to try again.
10. Show four states for every request: loading, empty, error, content.
11. Pass children or slots when props would travel through more than two levels. Use context for values that rarely change.
12. Extract a component when it has its own state or a name you would say aloud, not because of its length.

## Recommended implementation patterns

- A custom hook per use case: `useCheckout()` returns state and actions.
- Compound components for flexible widgets (`<Tabs><Tabs.List/></Tabs>`).
- `useSyncExternalStore` for browser APIs and outside stores.
- Load routes lazily.

## Project structure

```
src/
├── app/            # routes, providers
├── features/
│   └── checkout/
│       ├── index.ts          # public entry
│       ├── CheckoutPage.tsx
│       ├── useCheckout.ts
│       └── checkout.test.tsx
└── shared/ ui/, lib/
```

## Naming conventions

- Components use `PascalCase`, hooks start with `use`, handlers are `onSave` as a prop and `handleSave` inside.

## Security requirements

- Never pass unchecked content to `dangerouslySetInnerHTML` or a user's URL to `href`.
- Hiding a button is not access control.

## Performance considerations

- Move state down before you reach for `memo`.
- Let the React Compiler memoise where you use it. Otherwise memoise only what a profile shows.
- Show long lists with virtualisation.

## Testing requirements

- Test a feature through what the user sees and does.
- Test that a late answer does not replace a newer one.
- Run tests in Strict Mode to find effects without cleanup.

## Anti-patterns

- A chain of effects that set state for each other.
- A component with twenty props and six booleans.
- Defining a component inside another component, which remounts it on every render.
- One global store for everything.

## Code examples

- [`examples/useSearch.ts`](examples/useSearch.ts): An effect that talks to the network: cancels old requests and exposes one clear state.

## Implementation checklist

- [ ] No state can be calculated from other state.
- [ ] Each effect names the outside system it talks to, and cleans up.
- [ ] Loading, empty, error and content are all designed.
- [ ] Features import each other only through their entry file.
- [ ] The hooks lint rules pass without exceptions.

## Definition of Done

- Deleting a feature folder breaks only its route.
- An error in one area leaves the rest of the page usable.

## References

- [React: you might not need an effect](https://react.dev/learn/you-might-not-need-an-effect)
- [React: thinking in React](https://react.dev/learn/thinking-in-react)
