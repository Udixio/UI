# Tooltip

Udixio `Tooltip` (beta). A brief label or message anchored to an element, opened by hover, focus or long press.

## When to use

- Naming an icon-only control, or defining a term in two lines.
- Not for essential information (it is invisible on touch until a long press) and not for errors.

## Variants and hierarchy

- `plain`: a one-line label.
- `rich`: a title, a short text and actions, for a definition that needs a link.
- `position` (default `bottom`; `bottom-right` for rich), `openDelay` 400 ms and `closeDelay` 150 ms by default.

## Brand customisation

- `className` parts: `toolTip`, `container`, `content`, `supportingText`, `subHead`, `actions`.
- Motion: height timing through `motion`; the opacity keeps its effects spring.
- `inverse-surface` colours come from the theme; do not restyle the bubble.

## Keep

- `role="tooltip"` and `aria-describedby`; the content must also exist elsewhere on the page for touch users.
- Keyboard focus opens it.
- Short text, one idea.
