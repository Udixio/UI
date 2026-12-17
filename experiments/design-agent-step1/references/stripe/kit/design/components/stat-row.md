# StatRow

Generic, built by the team. The global-scale moment of a page: the volume and reach of the platform.

## When to use

- Once on the home page, right after the hero: volume processed, countries, currencies, payment methods.
- Not for availability (it lives in the trust block) and not for a single claim without a number.

## Structure and hierarchy

- Four figures: 40 Md€ traités l'an dernier, 45+ pays, 135+ devises, 100+ moyens de paiement. Each: the figure in the expressive face (`text-display-small` or `text-headline-large`, `text-on-surface`), with its unit and scope, then a label in `text-body-medium text-on-surface-variant`.
- Every figure uses `tabular-nums lining-nums`, so digits align and do not jitter during a count-up. French separators: thin space for thousands, comma for decimals.
- Beside or under the figures, a ProductDemo-style fragment of flows between countries, built from real components or SVG (a map-like visual), with a text equivalent.
- The LogoRow sits directly under it as the human side of the proof.

## Brand customisation

- Count-up on first view is allowed through `@udixio/motion` values/counters, run once, with accessible text holding the final figure; under reduced motion show the final figure.
- No cards around the figures; a Divider between them from the medium breakpoint up, nothing else.

## Keep

- The final figure present in the DOM text from the start.
- Every figure with its period or scope; never a bare "100+". A figure used here is not repeated elsewhere on the page.
