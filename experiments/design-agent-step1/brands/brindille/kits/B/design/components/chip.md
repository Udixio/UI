# Chip

Import: `import { Chip } from '@udixio/ui-react'`. A small pill for a choice, a filter or a compact action. We use it as a single-choice answer.

## When to use

- Choosing one answer among two to four short options in a form: light ("Beaucoup", "Moyenne", "Peu"), pot size, last watering.
- Not for actions (use Button), not for more than four options (use TextField select).

## Which variant

- `outlined` (the default). `elevated` is not used.
- Use Chip, not the `Chips` collection: in the installed version `Chips` draws a remove "x" on every chip, which makes no sense for an answer.

## How this brand customises it

- Each option is a controlled Chip (`selected`, `onSelectedChange`); the app keeps exactly one selected at a time.
- Wrap the options in a `div` with `role="group"` and `aria-labelledby` pointing at the question, laid out with `flex flex-wrap gap-2`.
- Labels carry the full meaning, with the beginner's help in them: "Petit (jusqu'à 12 cm)".
- Preselect nothing by default for light and pot, so the person answers on purpose.
- Keep the default 300 ms colour motion.

## What it must keep

- `aria-pressed` on selection, and a visible check mark when selected.
- Disabled chips lose their tab stop.
- A 48px target, even though the pill looks smaller.
- Never use colour alone to show the selected one: the check stays.
