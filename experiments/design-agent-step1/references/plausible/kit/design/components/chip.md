# Chip (Udixio, beta)

A compact action, choice or filter: assist, filter, input or suggestion. `Chips` renders a list from `items`.

## When to use
- Filter the full list of testimonials (Customers page) or posts by profile (développeurs, fondateurs, agences).
- Not as a status label (use Tag), not as a navigation menu and not as a button for a main action.

## Variants and hierarchy
- `outlined` (the default) is the brand's variant; `elevated` is refused (no shadows).
- A filter row has one chip per option, all the same variant; "Tous" is the first and selected by default.

## Brand customisation
- Props: `label` (short, under twenty characters), `selected` + `onSelectedChange` for a controlled filter, `defaultSelected` otherwise, `icon` only when it adds meaning.
- `motion`: set its `timing` to the `spring.fast.effects` token (no overshoot) rather than the default 300 ms curve.
- Use `Chips` with `items` and `scrollable` for a row longer than the screen; give each item a stable `id`.
- Do not use input chips (inline editing) on the marketing site.

## Keep
- A selectable chip exposes `aria-pressed`; `href` makes it a native link.
- The touch target stays 48px; a disabled chip loses its link target and tab stop.
- Filtering updates the list at once and announces the count of results in a polite live region.
