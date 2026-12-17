# Snackbar

`import { Snackbar } from '@udixio/ui-react';`

## Library
Snackbars show short updates about app processes at the bottom of the screen.
- `open` controlled (`onOpenChange`) or `defaultOpen` (default `true`); `duration` auto-dismisses.
- Renders in the document flow where it is called: fixed positioning, stacking and queueing are the caller's job.
- `role="status"`, `aria-live="polite"`; mounted and `inert` when closed. No queue.

## In Halde
When to use
- To confirm a finished action the person might doubt: "Course H-2294 enregistrée", "Course H-2291 attribuée à Inès".
- After saving a new delivery, once the person is back on the board.
When not to use
- Errors that need a decision (keep them in the page, next to the field or the row).
- Information to read later (a snackbar disappears).
How this brand customises it
- `duration` of 6000 ms, long enough to be read with a phone on the shoulder. One snackbar at a time; the caller replaces the previous message.
- Placed by the caller at the bottom of the viewport, `fixed` inside the `dynamic` wrapper so it follows the theme.
- A message states the fact with the delivery number, no exclamation mark, no emoji.
Must keep
- The `role="status"` live region and the close button.
