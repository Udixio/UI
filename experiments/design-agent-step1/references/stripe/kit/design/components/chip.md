# Chip

Udixio `Chip` (beta). A compact choice, filter, suggestion or quick action. `Chips` groups related chips into one set.

## When to use

- Filtering a list (payment methods by country), choosing among a few options, or a quick action.
- Not as a decorative tag (use plain text) and not for navigation between views (use Tabs).

## Variants and hierarchy

- `outlined` (default): the normal chip on a plain surface.
- `elevated`: a chip over a coloured or busy surface.
- `input`: editable entries inside `Chips`; not needed on the marketing pages.
- Selection: `selected` + `onSelectedChange` (controlled) or `defaultSelected`; a selected chip exposes `aria-pressed`.
- With `href` the chip becomes a link.

## Brand customisation

- Props: `label` (short, two words or fewer), `icon`, `disabled`.
- Motion: the selection colour change runs on a 300 ms curve; tune with `motion` using duration and easing tokens (for example `motion={{ timing: { duration: 'medium1', easing: 'standard' } }}`).
- Selected state uses the theme's secondary container; do not hardcode a colour.

## Keep

- A 48px touch target and enough contrast in every state.
- `aria-pressed` only in selection mode.
- Labels that fit on one line; a filter set shows its result count nearby.
