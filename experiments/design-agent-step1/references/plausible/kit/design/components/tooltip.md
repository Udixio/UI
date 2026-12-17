# Tooltip (Udixio, beta)

A short label or message on hover, focus or click. React wraps one trigger child or targets one with `targetRef`.

## When to use
- A definition that is useful but not essential ("Visite : …", what counts as one) next to the word in the pricing controls.
- Not for anything a visitor must know to decide (price basis, limits, what a plan includes): write it in the page.

## Variants and hierarchy
- `plain` (the default) is a small bubble of one line; `rich` has a title, a text and buttons and is not used on the marketing site.
- One tooltip is open at a time; opening one closes the other.

## Brand customisation
- Props: `text`, `position` (`bottom` by default), `trigger` (`['hover', 'focus']` by default, add `click` so touch users can open it), `openDelay` and `closeDelay` (400 and 150 ms by default).
- `className` parts: `toolTip`, `content`, `supportingText`. Use the inverse surface tokens (`bg-inverse-surface`, `text-inverse-on-surface`).
- `motion`: its `timing` takes a spring token or a duration and easing pair; keep the effects spring.
- The trigger is a focusable control (a Button, a link, or a text button with an icon), never a bare icon.

## Keep
- It sets `role="tooltip"` and `aria-describedby` when open. Touch: a long press opens it after 500 ms and it stays 1.5 s.
- The surface stays mounted and hidden, so avoid expensive content in it.
