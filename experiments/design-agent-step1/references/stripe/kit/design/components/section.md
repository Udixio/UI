# Section

Generic, built by the team. The unit of page rhythm: a vertical band with a heading and its content.

## When to use

- Every distinct message of a page is one Section. Not nested: a Section never contains a Section.

## Structure and hierarchy

- Optional eyebrow (`text-label-large`, `text-primary`), then one heading (`text-headline-large`, or `text-display-small` for a hero-adjacent opener), then an optional lead (`text-body-large`, `text-on-surface-variant`, at most two sentences), then content.
- One `h2` per Section; the page has one `h1`.
- Surface: `bg-surface` by default; alternate with `bg-surface-container-low` for rhythm, never more than two surfaces in a row alike.
- The brand gradient is a field beside or behind the hero, never behind a Section's text.
- One Section per page may be dark: the developer band. Put the `dark` class on that `<section>` (the generated CSS re-resolves every token for its descendants), give it `bg-surface text-on-surface`, and use the ordinary roles inside, never `inverse-*`; Tabs, Buttons, focus outlines and syntax colours then keep their AA contrast in dark. The band is full width, with real code (CodeSample) on one side and on the other the result it produces plus the libraries and test-mode facts. It is the only dark band on a light page; no other Section uses it.

## Brand customisation

- The same vertical gap above and below every Section, set once as a Tailwind spacing value; content in one centred column at most 72rem wide.
- Heading and lead aligned to the start of the column; centre only a heading that sits over a single full-width visual.
- A reveal motion may run once as the Section enters the view (`@udixio/motion` reveal, default spatial spring); never a stagger longer than 400 ms.

## Keep

- Heading order, a landmark (`<section aria-labelledby>`), and content readable without motion.
