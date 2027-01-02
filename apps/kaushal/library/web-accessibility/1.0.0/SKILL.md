---
name: web-accessibility
description: "Makes web interfaces accessible to WCAG 2.2 level AA - semantic HTML, keyboard use, focus, names and roles, forms, contrast, motion and live updates. Use when building or reviewing UI, dialogs, menus or forms, or when asked for accessibility or a11y."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Web Accessibility (WCAG 2.2 AA)

## Purpose

Let everyone use the product, including people who use a keyboard, a screen reader, zoom or a voice.

## Scope

Covers web pages and apps. Legal duties differ by country. This is engineering guidance.

## When to use

- Any change to an interface.

## When not to use

- Never skip it. For internal tools, reduce the documentation, not the access.

## Prerequisites

- A keyboard, a screen reader (VoiceOver, NVDA or TalkBack), and the axe browser extension.

## Core principles

- Native HTML solves most of it for free.
- No ARIA is better than wrong ARIA.
- Tools find roughly a third of the problems. The rest needs a person.

## Mandatory engineering rules

1. Use the element that exists: `button` for actions, `a href` for navigation, `label`, `fieldset`, `table`, `dialog`.
2. Make everything work with the keyboard alone, in an order that matches what is seen, without traps.
3. Keep a visible focus indicator with at least 3:1 contrast, and do not hide the focused element behind a sticky header.
4. Give each control a name: visible text first, `aria-label` only for icon buttons.
5. Text contrast is at least 4.5:1, large text and interface parts 3:1. Never use colour as the only signal.
6. Use one `h1`, headings without gaps, and landmarks (`main`, `nav`). Add a skip link.
7. Connect errors to fields with `aria-describedby` and `aria-invalid`, describe how to fix them, and move focus to the first one on submit.
8. Use `autocomplete` on personal fields, and allow paste in password and code fields.
9. In a dialog, move focus in, keep it in, close with Escape, and return focus to the opener.
10. After navigation in a single-page app, update the title and move focus to the new heading.
11. Announce changes that happen elsewhere with a polite live region.
12. Write `alt` for what an image tells. Use `alt=""` for decoration.
13. Support 200 percent text size and a width of 320 CSS pixels without horizontal scrolling.
14. Offer a button for each drag, and respect `prefers-reduced-motion`.

## Recommended implementation patterns

- Follow the WAI-ARIA Authoring Practices for tabs, menus and comboboxes, or use a library that does.
- Prefer a native `select` or `dialog` to a custom one.
- Test ideas with people who have disabilities.

## Project structure

```
e2e/a11y.spec.ts           # axe on main pages
docs/accessibility.md      # supported tools, known gaps
```

## Naming conventions

- Button texts say what happens: "Delete invoice", not "OK".
- Link texts make sense on their own: never "click here".

## Security requirements

- A CAPTCHA needs an alternative that does not rely on seeing or hearing.
- Session timeouts warn and can be extended.

## Performance considerations

- Semantic HTML is smaller and faster than rebuilt controls.

## Testing requirements

- Run axe in CI on the main pages and in each dialog state.
- Complete the main task with the keyboard only.
- Complete it with a screen reader on one desktop and one phone.
- Zoom to 200 percent, and turn on forced colours.

## Anti-patterns

- `<div onClick>`.
- `outline: none` without a replacement.
- A placeholder as the label.
- `tabindex` above 0, or `role="menu"` on a navigation list.

## Code examples

- [`examples/EmailField.tsx`](examples/EmailField.tsx): A field with a real label, a hint and an error that is connected and announced.

## Implementation checklist

- [ ] The main task works with only a keyboard.
- [ ] Every control has a correct name and role.
- [ ] Contrast is measured in all themes and states.
- [ ] Errors are connected, explained and focused.
- [ ] axe reports nothing, and a person checked with a screen reader.

## Definition of Done

- Someone using a screen reader completes the main task without help.
- Known gaps are written down with a date.

## References

- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/)
- [How to meet WCAG (quick reference)](https://www.w3.org/WAI/WCAG22/quickref/)
