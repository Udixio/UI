# Card

Udixio `Card` (stable). A container for the content and actions of one subject; no built-in header, media or actions slots.

## When to use

- A self-contained item: a product of the platform, a customer story, a price line, a documentation entry.
- Not to wrap a whole section (use Section) and not for a single figure (use StatRow).

## Variants and hierarchy

- `outlined` (default): quiet cards in a grid on a plain surface.
- `filled`: a card that must stand out on the base surface (for example a highlighted product).
- `elevated`: sparingly, for a card that sits over the brand gradient.
- `interactive` or `href`: the whole card is one action (link or `role="button"`). Never put another link or button inside an actionable card.

## Brand customisation

- Props: `variant`, `interactive`, `href`, children for all layout.
- `className` parts: `card`, `stateLayer`. Padding and radius come from theme tokens and Tailwind spacing, set once and reused by every card.
- Compose the content with the expressive face for the card title and `text-on-surface-variant` for supporting text.
- Media area: a product card carries, above its text, a live interface fragment (a payment line, an invoice, a renewal, a payout batch, a blocked payment) built from real components, in a fixed aspect ratio with the same padding on every card. The flagship card is larger; never an icon in a circle.
- Hover and focus on an interactive card lift it by one tonal step (`surface-container-low` to `surface-container`); no shadow bloom, none of it under reduced motion beyond the colour change.

## Keep

- The visible focus outline and the native link or button semantics of actionable cards.
- Meaningful text inside an actionable card: its accessible name comes from its content.
- One card pattern per grid: same variant, same padding, same title scale.
