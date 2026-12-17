# IconButton

`import { IconButton } from '@udixio/ui-react';`

## Library
Icon buttons help people take actions with a single tap. Variants: `standard`, `filled`, `tonal`, `outlined`.
- `label` and `icon` are required; the label is also shown as a tooltip by default (`tooltip` overrides or disables it).
- `toggleable`, `pressed`/`defaultPressed` and `onPressedChange` for toggles.
- `stateColor` re-targets the state layer when custom classes repaint the button.
- Native button/link semantics, 48px target, visible focus. Disabled links are inert.

## In Halde
When to use
- A secondary, well-known action with a clear icon: close a panel (`close`), go back (`arrow_back`), edit a line (`edit`), call a courier (`call`).
- Dense rows of the board, where a text button would not fit on a phone.
When not to use
- The main action of a view (use a filled `Button` with a word).
- An action whose icon is not obvious. Write it as a `text` or `tonal` `Button`.
Variant
- `standard` by default; `tonal` only for the single most likely action of a row. Never `filled`.
How this brand customises it
- Always a French `label` ("Fermer", "Modifier la course"): it is the accessible name and the tooltip.
- Icons come from `@udixio/icons-rounded-400`, one family, no custom drawings.
Must keep
- The `label`, the 48px target, the focus outline. Do not hide the tooltip on desktop.
