# StatusTag (to build)

`import { StatusTag } from './components/StatusTag';` (a small `<span>`, not interactive; the library has no non-clickable tag)

## What it is
A small label that states the state of one item with a French word, a colour and, for the urgent states, an icon. Props: `state` (`unassigned` | `assigned` | `picked-up` | `late` | `problem` | `delivered`), optional `detail` ("à 10 h 18", "personne à la livraison").

## In Halde
When to use
- In every row or card that shows a delivery, and in the `SideSheet` title of a delivery. One tag per item.
When not to use
- For a filter or a choice (use `Chip`). For a count (put the number in text). For decoration.
Looks, from loudest to quietest
- `problem`: `bg-error text-on-error`, `warning` icon, "Problème".
- `unassigned`: `bg-attention-container text-on-attention-container`, "Sans coursier". It is the one the dispatcher scans for.
- `late`: `bg-error-container text-on-error-container`, "En retard".
- `picked-up`: `bg-primary-container text-on-primary-container`, "Enlevée".
- `assigned`: `bg-secondary-container text-on-secondary-container`, "Attribuée".
- `delivered`: no fill, `text-on-surface-variant`, `check` icon, "Livrée à 10 h 18". It must fade into the row.
Build rules
- `text-label-large`, `rounded-sm` from the theme, `px-2 py-1`, content on one line (`whitespace-nowrap`).
- Times in `detail` use `tabular-nums`.
Must keep
- The French word is always visible and is the accessible text; colour and icon only back it up.
- A late delivery that is also picked up shows `late` (it is the state that needs a person).
