# FeatureCallouts (team-built)

A capture of the dashboard explained by numbered points.

## When to use
- The home hero (right under its capture) and the Features page. Not for more than eight points and not over a capture the team does not own.

## Structure
- A ScreenshotFrame and, always, an ordered list `<ol>` below it, on every width: each item is a number, a short title and one sentence, in `text-body-large`. The list is the content.
- From `md` up, numbered markers sit on the capture, placed by percentage coordinates from data (`left`, `top` as a share of the image), and each marker carries the same number as its list item. Below `md` the markers are hidden and only the list shows.
- A marker is a 28px circle in `bg-primary text-on-primary` with a `tabular-nums` number, `aria-hidden`; the list item carries the meaning, so no information lives only in the overlay.

## Brand customisation
- Six points for the home page, one per block of the dashboard (visitors, page views, sources, pages, devices, goals); the Features page may use up to eight.
- Markers appear in the first paint with no animation, no pulse, no hover-only reveal.
- Two columns for the list from `md`, one on a phone; the numbers form one sequence from left to right and top to bottom.
- The marker positions are re-checked whenever the capture changes, in light and dark.

## Keep
- The list reads in order for a screen reader and is not duplicated.
- Markers never sit over the figures they explain, only beside them.
- Texts may grow in English: the list wraps, the markers do not move.
