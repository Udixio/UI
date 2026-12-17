# StatFigure (team-built)

One verifiable fact shown large: a number with its unit and its label.

## When to use
- The three figures above the home testimonials and anywhere a claim needs a figure: subscribers, sites measured, script weight, years, uptime.
- Not for a number that cannot be verified, an estimate shown as exact, or a vanity number.

## Structure
- A `<dl>`-style group: the figure (`text-display-small` or `text-headline-large`, `tabular-nums`, `text-on-surface`), its unit if separate, and a label (`text-body-large text-on-surface-variant`).
- A source line when it helps ("depuis 2021", "sur les douze derniers mois"), in `text-label-medium`.
- Three to five figures per row; each figure has the same size and structure.

## Brand customisation
- The figure is `text-on-surface`, never the primary colour. The wheat tertiary may highlight at most one figure, in a data context only, never all of them.
- Write what the client states and nothing firmer: "environ 4 800" stays approximate, "plus de 11 000" stays a lower bound, "environ 2 Ko compressé" keeps its qualifier.
- The values come from the client (see the plan) and are stated once, in one place, and reused.

## Keep
- A screen reader reads the label with its figure; do not split them into unrelated nodes.
- No count-up animation: the figure is the final value on first paint.
- The figure may wrap at a narrow width, and the unit stays attached to it.
