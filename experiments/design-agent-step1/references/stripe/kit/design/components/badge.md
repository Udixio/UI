# Badge

Udixio `Badge` (beta). A small status marker or count anchored to an icon or item.

## When to use

- Marking a new item or a count on a navigation entry ("Nouveau" dot on a product).
- Not as a decorative label (use plain text) and not for long text: Material limits it to four characters.

## Variants and hierarchy

- No `label`: the small dot. With `label`: the pill; `max` caps a number ("99+").
- Hide with `visible={false}` rather than unmounting, so it animates out.

## Brand customisation

- `className` parts: `badge`, `label`, `container`, `announcement`; colours from tokens (error role by default for alerts; use a primary tone for "new").
- Motion: scale and fade through `motion.timing`.

## Keep

- `description` with the meaning ("3 nouveaux articles"), not the bare number.
- Wrap the item the badge marks; the wrapper provides the positioning.
