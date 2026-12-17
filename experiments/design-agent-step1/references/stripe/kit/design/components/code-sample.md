# CodeSample

Generic, built by the team. A real, runnable code block with one tab per official library.

## When to use

- Wherever a developer must see the integration: the developer band of the home page, the product page, the developers hub. In the dark developer band (a `dark` class on its section) nothing changes: the same roles resolve to their dark tones.

## Structure and hierarchy

- Udixio `Tabs` (`secondary`, `scrollable`) for JavaScript/Node, Python, PHP, Ruby, Java, Go, .NET; one `TabPanel` per language.
- Code in the system monospace stack at `text-body-medium` on `bg-surface-container-highest` (in the light or the dark scheme alike); a tonal `IconButton` "Copier le code" at the corner, confirming through a Snackbar ("Code copié").
- Short: the smallest example that does something (create a payment), under 15 lines, never cut mid-statement.
- Token colours for syntax use the theme's secondary, tertiary and primary roles, and keep AA contrast.

## Brand customisation

- The tab indicator and panel entry are core motion; add nothing.
- The first tab matches the visitor's likely language; remember the choice for the session.

## Keep

- Selectable, copyable text; horizontal scroll with a visible focus on the block rather than wrapped code.
- A caption naming what the code does.
