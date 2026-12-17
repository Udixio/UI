# Divider

Udixio `Divider` (beta). A thin rule (`<hr>`) between groups.

## When to use

- Separating groups inside one container: footer columns, a pricing breakdown, menu groups.
- Not to separate page sections (use the section gap) and not as decoration.

## Variants and hierarchy

- `orientation`: `horizontal` (default) or `vertical`.
- One weight; it uses `outline-variant`.

## Brand customisation

- `className` part: `divider`. Spacing around it comes from Tailwind spacing, the same value everywhere.

## Keep

- Native `<hr>` semantics: every divider is announced as a separator, so use few.
