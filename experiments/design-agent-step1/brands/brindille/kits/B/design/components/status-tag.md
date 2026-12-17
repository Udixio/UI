# StatusTag (to build)

A generic component the team builds in `components/StatusTag.tsx`. Udixio has no tag for task state: `Badge` is for counts on icons.

## When to use

- Beside a task or plant title to give its state in one or two words: "Aujourd'hui", "Prévu hier", "À venir", "Fait".
- Not for counts, not for actions (it is not tappable), not for decoration.

## Which variant

One shape, four states, each with a token pair:

- Aujourd'hui: `bg-primary-container text-on-primary-container`.
- Prévu hier (late): `bg-tertiary-container text-on-tertiary-container`.
- À venir: `bg-surface-container-high text-on-surface-variant`.
- Fait: `bg-secondary-container text-on-secondary-container`, with a check icon.
- No red, no `error` tokens, ever.

## How this brand customises it

- A `<span>` with `text-label-large` (14px), `rounded-full px-3 py-1`, built with theme tokens only.
- Text is sentence case French and short; the word carries the meaning, not the colour.
- No motion.

## What it must keep

- Always words, so it works without colour.
- Contrast between its two tokens in light and in dark.
- It is not interactive: no focus, no hover state, not inside a clickable Card.
