---
name: component-design
description: "Designs reusable UI components and design systems - design tokens, component APIs, variants, theming, responsive layout and documentation. Use when building shared components, setting up tokens or dark mode, or fixing inconsistent or over-configured UI components."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Component and Design System Engineering

## Purpose

Make the consistent way to build a screen also the easiest way.

## Scope

Covers shared components and tokens. Keyboard and screen reader rules are in web-accessibility.

## When to use

- The same button exists in five versions.
- Adding theming or dark mode.

## When not to use

- A single landing page.

## Prerequisites

- An inventory of the styles in use, and someone who decides on design.

## Core principles

- Tokens carry decisions. Components carry behaviour.
- A component should be easy to use right and hard to use wrong.
- Consistency is not sameness. Leave room for composition.

## Mandatory engineering rules

1. Define tokens in two layers: raw values (`amber-500`) and meanings (`color-accent`, `color-text-muted`). Components use only meanings.
2. Use a spacing scale and a type scale. An off-scale value needs a reason.
3. Express variants as one named prop (`variant="danger"`), not as several booleans that can contradict each other.
4. Pass through native attributes, `className` and `ref`, and render the native element (`button`, `a`, `input`).
5. Support controlled and uncontrolled use for inputs, as the platform does.
6. Build on accessible primitives (Radix, React Aria, Base UI) for dialogs, menus and comboboxes.
7. Design every state: default, hover, focus, active, disabled, loading, error, empty and long text.
8. Write mobile first, use `rem`, `clamp()` and container queries, and make touch targets at least 24 by 24 CSS pixels, better 44.
9. Leave outer margins to the parent. A component does not know its surroundings.
10. Theme by changing token values under one attribute, and set `color-scheme`.
11. Respect `prefers-reduced-motion` and forced colours.
12. Version the library, and ship a codemod or a guide for breaking changes.

## Recommended implementation patterns

- Slots and children instead of props such as `leftIcon`, `rightIcon`, `footerText`.
- Logical properties (`margin-inline`) for right-to-left languages.
- Stories for each state, used for review and for visual tests.

## Project structure

```
packages/ui/
├── tokens.css
├── button/ Button.tsx, button.stories.tsx, button.test.tsx
└── dialog/
```

## Naming conventions

- Tokens: `--color-surface-raised`. Variants say the purpose (`danger`), not the look (`red`).

## Security requirements

- Do not accept HTML strings as props.

## Performance considerations

- Ship components so that unused ones can be removed from the bundle.
- Animate `transform` and `opacity` only.

## Testing requirements

- Visual regression for each story, in both themes and at a narrow width.
- Test with 200 percent zoom, with text twice as long, and with a right-to-left language.

## Anti-patterns

- A `Card` with thirty props.
- Building a select from `div` elements.
- Hard-coded colours in feature code.
- A wrapper that changes nothing around every native element.

## Code examples

- [`examples/Button.tsx`](examples/Button.tsx): Named variants, native behaviour kept, and a loading state that screen readers hear.

## Implementation checklist

- [ ] Components use meaning tokens only.
- [ ] Variants cannot contradict each other.
- [ ] Native attributes, ref and keyboard behaviour survive.
- [ ] All states exist in both themes.
- [ ] Long text and 200 percent zoom do not break the layout.

## Definition of Done

- A new screen can be built without new colours, sizes or one-off components.
- Changing the brand colour is a change in one file.

## References

- [Design tokens format](https://www.designtokens.org/)
- [WAI-ARIA authoring practices](https://www.w3.org/WAI/ARIA/apg/)
