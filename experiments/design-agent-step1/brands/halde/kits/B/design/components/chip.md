# Chip

`import { Chip } from '@udixio/ui-react';`

## Library
Chips enter information, make selections, filter content or trigger actions. Variants: `outlined` (default), `elevated`.
- Filter chip: `selected` + `onSelectedChange` (controlled) or `defaultSelected`; `aria-pressed` only in selection mode.
- Assist chip: `onClick`, optional `icon`. Input chip: `onRemove`, `editable`.
- `href` makes it a link; a disabled link loses its target and tab stop.
- Edit mode starts after a 1 s focus delay (not configurable).

## In Halde
When to use
- A choice among a few visible options in a form: service (Standard / Express), parcel (Pli / Colis / Cargo), customer (Compte / De passage). Render the set as a `div role="group"` with an `aria-label`; the caller keeps one chip selected at a time.
- Filtering the board by state ("Sans coursier", "En retard", "Livrées").
When not to use
- As a status tag on a row: a chip looks clickable. Use the `StatusTag` of this product.
- For more than 5 options (use a `TextField` `type="select"`).
Variant
- `outlined`. Not `elevated` (shadows are refused).
How this brand customises it
- Labels in French, one word if possible; the selected one keeps its check and its tonal fill (the default selected look). Counts go in the label: "Sans coursier 3".
- Keep chips in a single row that wraps on a phone, `gap-2`.
Must keep
- `aria-pressed` state, the 48px target, the visible selected look (not colour alone).
