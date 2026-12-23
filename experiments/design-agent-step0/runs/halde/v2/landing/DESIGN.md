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
- Headlines and titles are bold and monospaced by the theme; body text, labels and buttons are condensed sans.
- Column headers are `text-label-medium` in capitals; nothing else is in capitals.
- Text is flush left, never centred. Figures in a column are flush right.
- The app's `index.html` already loads the brand's typefaces. Nothing else is to be loaded.

## Layout
- Rules separate things, not space: sections are cut by a 2px `on-surface` rule or a 1px `outline` hairline, a table header sits on a 2px `on-surface` rule.
- Tool screens use the full width of the viewport; the landing page stops at `max-w-7xl`.
- Tables stay tables at 390 px: a record becomes two ruled lines, never a card.
- Navigation is a plain bar in the black header band, made of buttons.
- `landing`: job: a business owner learns what Halde carries, by when and for how much, and how to book. Header band (black) with the name "Halde" at the left and one `filled` button `Book` at the right that jumps to the booking block, no other navigation; one sentence under the band saying who we are and what we do, in the voice's plain form, no headline that promises a feeling, the page title being the `text-headline-large` line that says what Halde carries, for example "Bike couriers: envelopes, boxes to 10 kg, cargo to 80 kg." (inferred); the tariff, the zone table then the supplement table, directly under the sentence, the single most prominent thing: the price column is set in `text-headline-medium` in the monospaced face, flush right, the other columns stay in the body size; the booking block, boxed on `surface-container-lowest`: two ways to book, each one ruled row, phone the dispatch desk (`[placeholder] phone`) and ask for a business account (`[placeholder] email`), one `filled` button at most; what we carry: three ruled rows, one per load, each with its weight in the monospaced face; opening hours: two ruled rows, a day range and a time range; who we are: one sentence, no more; footer band (black) with the three legal links as `[placeholder] Legal`, `[placeholder] Privacy`, `[placeholder] Terms`. Where the public page needs a logo, it shows a square box labelled `[placeholder] logo`.
- `dispatch`: job: the dispatcher sees which jobs are unassigned or late, and puts a rider on each in a few clicks. Header band (black) with "Halde" at the left, the board's date and time at the middle in the monospaced face ("Tue 14 Apr 10:42"), one `filled` button `New delivery` at the right, the only navigation; under it a one-line count strip, ruled: unassigned, late and problem counts as three figures in `text-headline-medium`, each with its word, the counts coming from the board (inferred); the job board, a table, one line per job, columns in order: job number, state, service, load, zone, ready from, deliver by, pickup, drop-off, rider, pickup and drop-off showing the business name only; the rider table at the right of the board: name, state, bike, open jobs.
- `dispatch` order and emphasis: rows are grouped, then sorted by deliver-by, earliest first: late and problem; unassigned; assigned and picked up; delivered, and delivered rows stay on the board in `on-surface-variant` (inferred). A late or problem row is filled `error-container` across the whole line; an unassigned job has only its state box filled `tertiary-container`; the rest is ink on paper. The most prominent thing is the top of the board: the red rows, then the unassigned ones. At 1440 px the board takes about 9 of 12 columns and the rider table the rest, both always on screen, the 12 jobs and the 6 riders visible together without scrolling.
- `dispatch` assigning: selecting a job row marks it with a 2px `primary` rule at its left and shows its street addresses on a line under the row. A selected job puts an `outlined` `Assign` button on each rider row; a cargo job disables it on the riders who are not on a cargo bike, with the reason beside it; a rider who is off today or on break has no `Assign` (inferred). Assigning updates the row at once, without animation, and writes the success line above the board (inferred).
- `new-delivery`: job: a delivery is entered correctly and priced before the customer hangs up. Header band (black) with "Halde" at the left and an `outlined` button `Back to the board` at the right; the form is a waybill of eight numbered boxes on `surface-container-lowest`, each with a 1px `outline` border and its number in the monospaced face in its top left corner, in the order the dispatcher asks on the phone: 1 Customer, 2 Pickup, 3 Drop-off, 4 Parcel, 5 Service, 6 Deliver by, 7 Note for the rider, 8 Rider; the price box is the single most prominent thing: the total is set in `text-display-small` in the monospaced face, with the sum written out under it ("€9.00 + €4.00 = €13.00") and the zone and the service named, a read-only box, never a field; one `filled` button `Create delivery` under the price box, the only `filled` button on the screen.
## Elevation & Depth
- No element casts a shadow and nothing floats: where a component brings a shadow, `shadow-none` is passed and a 1px `outline` border takes its place.

## Shapes
- Every corner is square. Every Udixio component gets `rounded-none` through its `className`, on every part that draws a corner.
- No circle, pill or avatar. A component whose inner parts cannot be squared is not used (see Components).

## Motion
- Only what the components do themselves: the state layer on hover and press, the field label. Buttons are `shapeFeedback="none"`: squares do not morph.
- A board update, a list or a table never animates in; no reveal on scroll.

## Voice & Content Strategy
Halde talks like a rider on the radio: the fact, then stop. Blunt and short, sentence case, one fact per sentence. The verb comes first on a button. Facts are digits and units, never adjectives. No exclamation mark, no emoji, no "please", no marketing verb.
- The name is "Halde", always with a capital H. Sentence case everywhere. The cooperative says "we" on the public page and says nothing about itself on the board. Write job (on the board), never order, task, ticket; rider, never driver, courier partner, agent; unassigned, never pending, open; late, never delayed, at risk.
- Times are 24-hour, two digits each side: `10:42`. Prices have the euro sign first and two decimals: `€6.50`. A job number is `H-` and four digits: `H-2291`. Durations are digits, a space and `min`; distances `3 km`; weights `10 kg`.
- An error sits under its field, in the field's `errorText`, and names the field: "Not created. Drop-off address is empty." A success is a line of text on the page, not a toast.
- A button starts with a verb: `New delivery`, `Assign`, `Create delivery`, `Book by phone`. Two words at most when the screen already says the object. A field label is the noun, with no colon and no "enter": `Pickup address`, `Contact name`, `Ready from`. A state is one or two words: `Unassigned`, `Assigned`, `Picked up`, `Late`, `Delivered 10:18`, `Problem: nobody at drop-off`.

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
- Nothing exists: no logo, no photograph, no illustration, no map, no customer logo, no testimonial, no figure to publish. Nothing is drawn, generated or imitated to fill the gap. A placeholder is visible, square, labelled with `[placeholder]` first and a short noun after it. It is never styled to pass for the real thing: no fake logo shape, no stock-photo look.
- The name "Halde" is typed in the header band, bold, in the monospaced face. It is text, not a mark.

<!--
Word list
Numbers, dates, units
Message patterns
Do and don't
What a screen shows instead
Illustration and icons
Fields
Density
1440 px and 390 px
Signature
Left out
-->
