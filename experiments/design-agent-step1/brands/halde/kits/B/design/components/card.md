# Card

`import { Card } from '@udixio/ui-react';`

## Library
Cards display content and actions about a single subject. Variants: `outlined` (default), `elevated`, `filled`.
- `href` makes the card a native link; `interactive` without `href` gives `role="button"` and Enter/Space.
- No header or actions slot: the layout is free, in children.
- An actionable card is one target: nothing interactive inside it.

## In Halde
When to use
- A short group of facts about one thing: a zone and its price ("Zone A, jusqu'à 3 km, 60 min, 6,50 €"), a supplement, a way to order.
- A courier (name, state, bike, current deliveries) when the board is shown as cards on a phone.
When not to use
- A whole page section, or each row of a table (a row is not a card; use `Divider`).
- Cards nested inside cards. Cards used only to give a shadow.
Variant
- `outlined` by default. `filled` for the one card to look at (the example price). Never `elevated`.
How this brand customises it
- Plain block: a title in the neutral face (`text-title-medium`), the figures in `tabular-nums`, no icon for decoration.
- A card with a link inside is non-interactive; make the card interactive only if the whole card is the link.
Must keep
- Visible focus on actionable cards, and meaningful text in the card (it is the accessible name).
