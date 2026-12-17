# Section (team-built)

The vertical unit of every page: one idea, one headline, at most one supporting paragraph, then the proof or the content.

## When to use
- Every block of a page is a Section; nothing sits loose between two sections.
- Not nested inside another Section.

## Structure
- A native `<section>` with an `aria-labelledby` pointing at its headline (`h2`, class `text-headline-large`, the page `h1` being the only `text-display-*`).
- An optional eyebrow (`text-label-large text-primary`), the headline, one paragraph (`text-body-large text-on-surface-variant max-w-prose`), then the content.
- The page `h1` uses `text-display-small` below `md` and `text-display-large` from `md`, and its sentence stays under about 50 characters so the dashboard still shows in the first screen on a 390px phone, in French and in English.
- Content width is one centred column (about `max-w-6xl`); text blocks stay at `max-w-prose`.

## Prose use
- A Section may carry prose instead of a grid, such as the team's letter: text at `max-w-prose` in `text-body-large`, subheads `h3` at most `text-title-large`, a signature line, and inline links (underlined) for the demo and the trial. No new component is needed.

## Variants
- `default`: `bg-surface`. `subtle`: `bg-surface-container-low`. Sections alternate; two of the same kind never touch.
- `closing`: `bg-surface-container` for the final call to action only.

## Brand customisation
- One vertical padding step for all sections (for example `py-16`, `md:py-24`); no section invents its own.
- Headline spacing to content is constant; do not add dividers between sections, the surface change is the separator.
- A section's headline is a sentence of at most twelve words that states the point, not a topic label ("Vos chiffres tiennent sur un écran", not "Fonctionnalités").

## Keep
- Heading levels follow the document outline: one `h1` per page, `h2` per section, `h3` inside.
- Anchors: each section has an `id` so the footer and the header can link to it.
- No section depends on scroll or on JavaScript to appear.
