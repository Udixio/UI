# Snackbar

Import: `import { Snackbar } from '@udixio/ui-react'`. A brief, non-blocking message announced politely at the bottom of the screen.

## When to use

- After an action that worked: "C'est noté", "Basilic ajouté".
- Instead of any pop-up or alert for a simple confirmation.
- Not for errors the person must fix (those stay beside the field), and not for messages that must be read before going on.

## Which variant

There is a single look (the inverse surface). One Snackbar at a time: the component has no queue.

## How this brand customises it

- `duration={4000}`, controlled with `open` and `onOpenChange`. Long enough to read one-handed, short enough to leave alone.
- Message: at most one short French sentence, positive or neutral, in the past or present tense; never a reproach and never a count.
- Placed by us: fixed at the bottom with `bottom-4 left-4 right-4`, above the Fab, never over it.
- Default fade and scale motion; it respects reduced motion by itself.

## What it must keep

- `role="status"` and the polite announcement; the element stays mounted while closed.
- The close button with an accessible name.
- Contrast of the inverse surface; do not recolour it.

## Known limit

- No action slot (no "Annuler" inside). If an undo is needed, put a text Button beside the message in the screen, not inside the Snackbar, and keep the 4 seconds.
