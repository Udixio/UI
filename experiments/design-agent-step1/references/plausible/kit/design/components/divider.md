# Divider (Udixio, beta)

A thin line (a native `<hr>`) that separates content in a list or container.

## When to use
- Between rows of a feature comparison, between FAQ entries, between legal links in a footer column.
- Not between page sections (use the alternating surfaces and the vertical rhythm), and not as decoration.

## Variants and hierarchy
- Horizontal (the default) is the usual line; vertical stretches to the container height, for a stat row on wide screens.
- Use few: whitespace first, a divider only where scanning needs it.

## Brand customisation
- The component has no margin or length: space it with utilities (`my-4`, `my-6`) from one spacing scale.
- `className` part: `divider`. Colour with `border-outline-variant`, never a custom grey.

## Keep
- Every divider is announced as a separator by assistive technology; there is no decorative flag, so do not scatter them.
- A vertical divider sets `aria-orientation="vertical"` by itself.
