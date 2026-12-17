# Switch

Udixio `Switch` (beta). An on-off setting that applies immediately.

## When to use

- A setting with two states: dark mode, optional cookie categories, a "mode test" preview in a demo.
- Not to submit a choice with a button (use Checkbox) and not to pick among more than two options (use Tabs).

## Variants and hierarchy

- A single variant; `checked` + `onCheckedChange` (controlled) or `defaultChecked`.
- `activeIcon` / `inactiveIcon` show a symbol in the thumb when the state needs to be read without colour.

## Brand customisation

- `className` parts: `switch`, `handle`, `handleContainer`, `icon`, `stateLayer`; colours come from theme tokens.
- The thumb slide runs on `@udixio/motion` in core; leave it.

## Keep

- The Switch renders no visible label: always pair it with a visible label and `aria-labelledby`, or give it an `aria-label`.
- `role="switch"` and `aria-checked`; Space and Enter toggle it.
- A state that is not only colour (icons or text next to it).
