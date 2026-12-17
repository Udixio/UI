# Fab

Import: `import { Fab } from '@udixio/ui-react'`. The floating button for the single primary action of a screen. `label` and `icon` are both required.

## When to use

- On the `today` list screen, for "Ajouter une plante". It is the screen's main action.
- Not on a form or on the landing page, which use a filled Button.

## Which variant

- `primary`, `extended`: on the home list. The visible word matters for beginners; an icon alone is not enough.
- Container variants are not used: they blend into the cream surfaces.
- Only one Fab on a screen, and never next to a filled Button.

## How this brand customises it

- Always `extended` with the label "Ajouter une plante" and `iAdd`; size `medium`.
- Placement is ours (the component does not place itself): fixed at the bottom right with `bottom-4 right-4`, inside the thumb's reach.
- The list above leaves bottom padding so the last task is never hidden under the Fab.
- A Snackbar appears above it, never over it.
- Default motion; no bounce or attention-seeking animation.

## What it must keep

- Accessible name from `label`; keep the text identical to what is visible.
- A visible focus outline and a 48px target.
- A compact Fab shows its label in a tooltip; we keep it extended so the tooltip is not needed.
- Disabled links are inert and leave the tab order.
