# Slider (Udixio, beta)

Selects one value on a horizontal track by drag, click or keyboard. It does not render a visible label.

## When to use
- Choosing the monthly visit volume on the pricing page.
- Not for a choice between two or three options (use Tabs or Chips) and not for a numeric input the user types (TextField).

## Variants and hierarchy
- There is one slider per page region and it is the first control of the pricing section; the billing Switch sits next to it, not above the page.
- Single thumb, horizontal only, no range mode.

## Brand customisation
- For a tiered, non-linear scale (seven tiers, 20 000 to 5 million visits a month), give the slider the index of the tier (`min=0`, `max=tiers.length - 1`, `step=1`) and map it to a label with `valueFormatter`; never space real values on a linear track.
- `marks` show the tiers; on mobile label only the first, the last and two between (at most five labels).
- `className` parts: `slider`, `activeTrack`, `inactiveTrack`, `handle`, `dot`, `valueIndicator`. Active track in `primary`, inactive in `surface-container-highest`.
- Pair it with a large visible readout ("100 000 visites par mois") in the headline class with `tabular-nums`, updated at the same time as the prices; and an `aria-live="polite"` text.
- Motion: the default; it follows reduced motion by itself.

## Keep
- `aria-label` or `aria-labelledby` is required (the readout's label). `valueFormatter` feeds `aria-valuetext`, so a screen reader hears the volume, not the index.
- Keyboard: arrows move one tier, Home and End jump to the ends.
- Controlled use: `value` + `onChange` (it receives the number, not the event).
