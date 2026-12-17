# Checkbox

Import: `import { Checkbox } from '@udixio/ui-react'`. A native checkbox with state layer and animated check.

## When to use

- Ticking a task as done on `today`: one Checkbox per task card.
- A yes/no choice in a form. Not for choosing one option among several (use Chip).

## Which variant

There is a single look. Keep `indeterminate` out of this product (no parent and child lists).

## How this brand customises it

- The component renders no label: always pair it with a visible `<label htmlFor>` and the matching `id`, and make the whole text of the task the label so the tap area is large.
- Controlled with `checked` and `onCheckedChange`, so the app can save the tick.
- Right after ticking, show a Snackbar ("C'est noté"); nothing else: no confetti, no sound, no counter.
- The done task stays in its place with muted text; it is not struck through and not hidden.
- Leave the default colours and motion; the check is already short.

## What it must keep

- An accessible name from the label (or `aria-label`).
- Native keyboard behaviour (Space) and focus ring.
- A 48px touch target; keep 8px or more between two checkboxes.
- `invalid` is not used on a task; there is nothing to get wrong.
- Never rely on colour alone to show "done": the check mark stays visible.
