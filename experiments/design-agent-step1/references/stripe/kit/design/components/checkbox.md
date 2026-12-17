# Checkbox

Udixio `Checkbox` (beta). A native checkbox for one or more independent choices.

## When to use

- Accepting terms, selecting several items, a consent category the visitor confirms with a button.
- Not for a setting that applies instantly (use Switch).

## Variants and hierarchy

- Single variant; `checked` + `onCheckedChange` or `defaultChecked`.
- `indeterminate` only for a parent whose children are partly selected.
- `invalid` with an error message linked by `aria-describedby`.

## Brand customisation

- `className` parts: `icon`, plus the root string; colours from tokens.
- Associate the label with `id` and a `<label htmlFor>`; labels are French and complete ("J'accepte les conditions générales").

## Keep

- Native checkbox keyboard and form behaviour; `name`, `value`, `required` work as usual.
- A 48px target that includes the label.
