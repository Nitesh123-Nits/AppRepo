---
name: typescript-standards
description: "Sets TypeScript standards - strict compiler options, discriminated unions, narrowing, runtime validation at boundaries, generics and module structure. Use when writing or reviewing TypeScript, configuring tsconfig, removing any, or migrating from JavaScript."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# TypeScript Standards

## Purpose

Use types to make wrong states impossible to write, not to decorate JavaScript.

## Scope

Covers TypeScript in browsers and Node. React specifics are in react-architecture.

## When to use

- Writing or reviewing TypeScript.
- Converting JavaScript.

## When not to use

- A ten-line script.

## Prerequisites

- TypeScript 5.x or later, and a linter with type information (`typescript-eslint`).

## Core principles

- Types disappear at runtime. Data from outside needs a real check.
- Model what can happen, and nothing else.
- Let inference work, and annotate at boundaries.

## Mandatory engineering rules

1. Turn on `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride` and `verbatimModuleSyntax`.
2. Ban `any`. Use `unknown` and narrow it.
3. Parse everything from outside (HTTP, storage, environment, messages) with a schema, and derive the type from the schema.
4. Model alternatives as discriminated unions, not as one object with many optional fields.
5. Check exhaustiveness with `satisfies never` or an `assertNever` function.
6. Avoid `as`. Allowed are `as const` and a commented cast at a tested boundary. `!` needs the same justification.
7. Annotate parameters and return types of exported functions.
8. Prefer string literal unions to `enum`.
9. Use `readonly` arrays and properties for data that you hand out.
10. Brand ids that must not be mixed (`type UserId = string & { readonly __brand: "UserId" }`).
11. Handle every promise (`no-floating-promises`), and treat a caught error as `unknown`.
12. Import types with `import type`, so that no runtime import is left behind.

## Recommended implementation patterns

- `satisfies` checks an object without widening it.
- Derive types from values with `typeof` and `keyof`, so that there is one source.
- Generics only when the type appears at least twice in the signature.
- A `Result` union for expected failures.

## Project structure

```
tsconfig.json        # shared strict base
src/lib/env.ts       # parsed once at startup
src/api/schemas.ts   # schemas and derived types
```

## Naming conventions

- Types in `PascalCase` without an `I` or `T` prefix. Schemas end in `Schema`.

## Security requirements

- Validate on the server as well. Client types protect nobody.
- Beware of `__proto__` and `constructor` when merging untrusted objects.

## Performance considerations

- Use project references and `skipLibCheck` in large repositories.
- Avoid deep recursive types in hot files. The editor slows down first.

## Testing requirements

- Run `tsc --noEmit` in CI on every change.
- Test schemas with malformed data.
- Use `expectTypeOf` or `@ts-expect-error` for library types.

## Anti-patterns

- `JSON.parse(text) as User`.
- `// @ts-ignore` without a reason.
- `{ loading: boolean; error?: Error; data?: T }`, which allows eight states where three exist.
- Type puzzles that save four lines and cost every reader ten minutes.

## Code examples

- [`examples/order.ts`](examples/order.ts): Parse at the edge, derive the type, and let the compiler find a missing case.

## Implementation checklist

- [ ] Strict options are on, and nothing is excluded from them.
- [ ] No new `any`, `!`, `as` or `@ts-ignore` without a comment.
- [ ] All outside data is parsed.
- [ ] Alternatives are unions, and switches are exhaustive.
- [ ] No promise is left unhandled.

## Definition of Done

- `tsc` and the linter pass without new suppressions.
- A changed API response shows up as a clear error at the edge, not as `undefined` deep in the page.

## References

- [TypeScript handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
- [TSConfig reference](https://www.typescriptlang.org/tsconfig/)
