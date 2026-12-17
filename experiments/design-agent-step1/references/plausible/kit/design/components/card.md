# Card (Udixio)

A container surface for one subject: a plan, a benefit, a testimonial. It owns the surface only, not padding or layout.

## When to use
- Group a few related facts: a plan with its price, one testimonial, one proof figure with its caption.
- Not for page sections (use the Section component) and not to wrap a single sentence.

## Variants and hierarchy
- `outlined` (the default and the brand's choice): a hairline border, flat.
- `filled`: a quiet tinted block for a proof figure or a note on a `bg-surface` section.
- `elevated` is refused: no shadows.
- Within one row all cards share the variant, the padding and the structure (title, figure, list, action).

## Brand customisation
- `className` parts: `card`, `stateLayer`. Use theme classes: `border-outline-variant`, `bg-surface-container-low`, `bg-surface-container`.
- Padding and layout are yours, not the component's: use one spacing step for all cards (about `p-6`, `md:p-8`).
- Radius: leave the component's own shape; do not add a different radius.

## Keep
- A non-interactive card carries no role and no tab stop. Put its buttons inside it.
- `href` or `interactive` makes the whole card one action target: never nest a link or a button in it, and keep its meaningful text inside so its name is clear. Prefer a plain Button for "Voir le détail".
- A plan card is never interactive: it holds a Button.
- There are no header, media or actions slots; compose them with your own markup.
