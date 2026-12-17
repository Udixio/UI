# Tag (team-built)

A short static label next to a heading, a price or a switch.

## When to use
- "−20 %", "Gratuit", "Code ouvert", "Nouveau". At most one per element.
- Not interactive (use Chip), not a notification (use Badge), not a button.

## Structure
- A `<span>`, `text-label-medium`, a single line, in a small rectangle with the theme's small corner (not a pill).
- Colours: `bg-secondary-container text-on-secondary-container` by default; `bg-tertiary-container text-on-tertiary-container` only when the tag points at data.

## Brand customisation
- Sentence case, French first, short enough to keep its line in English.
- No icon unless the icon adds meaning; no animation, no pulse.
- It never carries information that is not also in the text near it.

## Keep
- Contrast is the pair's own (`on-*-container` on `*-container`); do not mix pairs.
- It has no role and no tab stop; if its text matters to assistive technology it is plain text in the flow.
