# Snackbar

Udixio `Snackbar` (beta). A short, non-blocking status message in a live region.

## When to use

- Confirming a finished action: "Code copié", "Votre message a bien été envoyé".
- Not for errors that block the visitor (put them next to the field) and not for the consent request (use ConsentBanner).

## Variants and hierarchy

- A single variant. `open` + `onOpenChange` (controlled) or `defaultOpen`; `duration` auto-dismisses, omit it to require a close.
- Placement and stacking belong to the caller: fix it at the bottom of the viewport, one at a time.

## Brand customisation

- `className` parts: `snackbar`, `container`, `supportingText`, `icon`.
- `closeIcon` for the built-in close button; the message is French, one sentence.
- Motion: fade and scale on the fast spatial spring by default; tune with `motion`.

## Keep

- `role="status"` and `aria-live="polite"`; the element stays mounted.
- A duration long enough to read (about 5 s) or a manual close.
