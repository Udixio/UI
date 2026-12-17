# TextField

Import: `import { TextField } from '@udixio/ui-react'`. A labelled text input, with select, date and multiline modes.

## When to use

- A short text: the optional nickname ("Petit nom"), where the plant lives ("Où vit-elle ?").
- `type="select"` with `options` to pick the plant among the 40 of the catalog.
- Not for the light, pot or watering answers (Chip), and not for dates (they are choices, not typing).

## Which variant

- `outlined`: the default in this product, on cream surfaces.
- `filled` is not used.

## How this brand customises it

- Label is a short French noun or question; the supporting text says what it is for ("Facultatif", "Par exemple : rebord de la cuisine").
- Optional fields say "Facultatif" in `supportingText`; we never mark required ones with a red asterisk.
- `errorText` only when the field cannot be saved, written as help ("Choisissez une plante dans la liste"), never as blame.
- Set `autoComplete="off"` on nickname and place; use `name` for every field.
- Use the `className` parts (`textField`, `supportingText`) for spacing only.

## What it must keep

- A visible label that floats, not a placeholder used as a label.
- `aria-describedby` and `aria-invalid` wiring from `supportingText` and `errorText`.
- `ref` points to the inner `<input>`, not to the field root.
- Text 16px or more so phones do not zoom on focus.
- Select mode is read-only: the person cannot type in it.
