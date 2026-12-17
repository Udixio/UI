# SideSheet

`import { SideSheet } from '@udixio/ui-react';`

## Library
Side sheets show secondary content anchored to the side of the screen. Variants: `standard`, `modal`.
- `open` controlled (`onOpenChange`) or `defaultOpen` (default `true`); `title` labels the panel.
- `modal` renders `role="dialog"` and `aria-modal` in a portal on `document.body` (or in `container`), traps focus, closes on Escape, restores focus, locks body scroll.
- `standard` is persistent layout chrome: no dialog role, no focus trap.
- Children stay mounted while closed; the width, not a transform, is animated.

## In Halde
When to use
- To assign a courier to a delivery from the board: the sheet shows the delivery's key facts and the list of couriers, the free ones first.
- To view or edit one delivery without leaving the board.
When not to use
- The new-delivery form (a page of its own, reached from the board).
- On the public page. For a confirmation (use `Snackbar`).
Variant
- `modal` on a phone (it covers the screen) and when the sheet asks for a decision. `standard` on a wide screen only if the board stays usable beside it.
How this brand customises it
- `title` is the delivery number and its customer ("H-2291 · Imprimerie Corbel"). One filled `Button` ("Attribuer") at the bottom, a `text` "Annuler" next to it.
- `position` at the end (right) side; width from a `w-*` class, no `min-w-*` (it would skip the opening animation).
Must keep
- Focus return to the row that opened it, Escape to close, the dialog title.
