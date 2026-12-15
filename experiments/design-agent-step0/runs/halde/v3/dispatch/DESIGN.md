---
name: Halde
description: Dispatch board and public rate card of a nine-rider bike-courier cooperative, set like a printed timetable on carbon-copy paper.
colors:
  source: '#1F3A93'
  neutral: { hue: 90, chroma: 5 }
  tertiary: { hue: 75, chroma: 70 }
  error: { hue: 28, chroma: 100 }
typography:
  expressive: { fontFamily: IBM Plex Mono }
  neutral: { fontFamily: IBM Plex Sans Condensed }
omitted: []
---

## Overview

Halde is a printed railway timetable that became a work tool: warm paper, black ink, one carbon-blue ink for the action, rows ruled by hand, a job number boxed in the corner like a waybill. It is read dozens of times an hour by a rider who has the phone on a shoulder, and once by a business owner who wants a price. The signature is the ruled table with figures in a monospaced face, the header of which sits on a heavy rule.

Not this: a grid of rounded cards, a hero with a gradient and a floating button, a dashboard of gauges, an app stretched onto a desktop. (inferred)

Priority order when rules compete:

1. A late, problem or unassigned job is found in two seconds.
2. Columns line up: every figure sits in a column of its own, in the monospaced face.
3. Density: everything the screen's job needs is visible without scrolling at 1440 px.
4. The register: square, flat, black on paper.

## Colors

- Colour only appears in three places: `primary` (the action, the selected row, links), `error-container` (late or problem, nothing else), `tertiary-container` (unassigned, nothing else). Everything else is black ink on paper. (inferred)
- `surface` is the paper. `surface-container-lowest` fills a boxed field group or sheet. `on-surface` carries text and heavy rules. `on-surface-variant` carries what is finished or secondary.
- `outline` draws boxes; `outline-variant` draws the rules between rows. No zebra striping.
- `inverse-surface` with `inverse-on-surface` is the header band and the footer band, the only filled black.
- A state is never carried by colour alone: its word is always written.

## Typography

- Every figure of the data is set with `font-expressive` (the monospaced face): times, prices, job numbers, zone letters, weights, distances, counts, phone numbers. A figure inside a sentence stays in the sans face.
- Display and headline roles are bold and monospaced by the theme; title, label and body roles are the condensed sans, and so are buttons.
- Column headers are `text-label-medium` in capitals; nothing else is in capitals.
- Text is flush left, never centred. Figures in a column are flush right.

## Layout

- Rules separate things, not space: sections are cut by a 2px `on-surface` rule or a 1px `outline` hairline, a table header sits on a 2px `on-surface` rule.
- Tool screens use the full width of the viewport; the landing page stops at `max-w-7xl`.
- Tables stay tables at 390 px: a record becomes two ruled lines, never a card.
- Navigation is a plain bar in the black header band, made of buttons.

## Elevation & Depth

- No element casts a shadow and nothing floats: where a component brings a shadow, `shadow-none` is passed and a 1px `outline` border takes its place.

## Shapes

- Every corner is square. Every Udixio component gets `rounded-none` through its `className`, on every part that draws a corner.
- No circle, pill or avatar. A component whose inner parts cannot be squared is not used (see Components).

## Motion

- Only what the components do themselves: the state layer on hover and press, the field label. Buttons are `shapeFeedback="none"`: squares do not morph.
- A board update, a list or a table never animates in; no reveal on scroll.

## Voice & Content Strategy

Blunt and short, sentence case, one fact per sentence. The verb comes first on a button. Facts are digits and units, never adjectives. No exclamation mark, no emoji, no "please", no marketing verb. Details in `@design/voice.md`.

## Components

- Button: only `filled` (the single main action of a region, one per region) and `outlined` (every other action). `shape="squared"`, plus `rounded-none`. No `tonal`, `elevated` or `text` variant.
- TextField: `outlined`, label always visible, `rounded-none` on `content`; an error is a plain sentence in `errorText`.
- Choose-one fields (parcel, service, zone, customer, rider) are a row of square `Chip`s with exactly one selected; no dropdown. (inferred)
- A status is a square box with its word in `text-label-medium` capitals: filled `error-container` (late, problem), filled `tertiary-container` (unassigned), outlined `outline` (every other state). Udixio has none, build it on the tokens.
- A table is a native `<table>`, built on the tokens. Udixio has none.
- Not used, because their pills, floating shadows or rounded inner parts cannot be squared from outside: `NavigationRail`, `Menu`, `Fab`, `FabMenu`, `SplitButton`, `Search`, `Carousel`, `Snackbar`. (inferred)
- Not used either: `Badge`, whose fill is red. A count is a figure in the monospaced face.

## Do's and Don'ts

- Do show the data in rows with the figures aligned; don't wrap the same data in tiles.
- Do write the state as a word in a box; don't rely on a colour dot or an icon.
- Do use text on buttons; don't use icon-only buttons, except the close of a sheet.
- Don't add a shadow, a gradient, a rounded corner, a stripe, an illustration or an emoji.
- Don't write a headline that promises a feeling; write what Halde carries and what it costs.

## Index

- `@design/voice.md`: read before writing any label, message, headline or number.
- `@design/assets.md`: read before placing a logo, picture, icon or placeholder.
- `@design/surfaces/landing.md`: read to build the `landing` screen.
- `@design/surfaces/dispatch.md`: read to build the `dispatch` screen.
- `@design/surfaces/new-delivery.md`: read to build the `new-delivery` screen.
