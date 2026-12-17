# SideSheet

Udixio `SideSheet` (beta). A panel anchored to the screen edge, `standard` (persistent) or `modal` (overlay).

## When to use

- The mobile navigation, the cookie preferences, a "Parler à l'équipe commerciale" form without leaving the page.
- Not for a one-line message (use Snackbar).

## Variants and hierarchy

- `modal`: dialog with focus trap, Escape to close, scroll lock; the choice on marketing pages.
- `standard`: persistent layout chrome, such as a documentation sidebar.
- `position`: the edge; `title` labels the panel; `open` + `onOpenChange`.

## Brand customisation

- `className` parts: `sideSheet`, `container`, `content`, `header`, `title`, `divider`, `closeButton`, `overlay`.
- Motion: the width opens on the default spatial spring; tune with `motion={{ timing: 'spring.slow.spatial' }}`.
- `container` to portal elsewhere than `document.body`.

## Keep

- Focus moves into the panel and returns on close; the panel is inert while closed.
- A visible close button and a `title`.
