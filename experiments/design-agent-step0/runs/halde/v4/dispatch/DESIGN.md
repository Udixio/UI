---
name: Halde
description: Dispatch board and public rate card of a nine-rider bike-courier cooperative, set like a printed timetable on carbon-copy paper.
theme:
  sourceColor: '#1F3A93'
  contrastLevel: 0.5
  responsiveBreakPoints: { lg: 1 }
  palettes:
    neutral: { hue: 90, chroma: 5 }
    tertiary: { hue: 75, chroma: 70 }
    error: { hue: 28, chroma: 100 }
colors:
  light:
    surface: '#fef5ea'
    surface-dim: '#d1c7b4'
    surface-bright: '#fef5ea'
    surface-container-lowest: '#ffffff'
    surface-container-low: '#f6edde'
    surface-container: '#eee4d4'
    surface-container-high: '#e6dccb'
    surface-container-highest: '#ded3c0'
    on-surface: '#171207'
    on-surface-variant: '#3c3629'
    outline: '#5a5344'
    outline-variant: '#756d5d'
    inverse-surface: '#0d0b05'
    inverse-on-surface: '#f8f0e4'
    primary: '#1f3a93'
    on-primary: '#cfd6ff'
    primary-container: '#5068c2'
    on-primary-container: '#ffffff'
    inverse-primary: '#8199f7'
    secondary: '#384063'
    on-secondary: '#cfd6ff'
    secondary-container: '#646c91'
    on-secondary-container: '#ffffff'
    tertiary: '#5c3b00'
    on-tertiary: '#ffd192'
    tertiary-container: '#966400'
    on-tertiary-container: '#ffffff'
    error: '#890500'
    on-error: '#ffcdc4'
    error-container: '#db1203'
    on-error-container: '#ffffff'
    surface-variant: '#ded3c0'
    surface-tint: '#1f3a93'
    background: '#fef5ea'
    on-background: '#171207'
    neutral: '#464139'
    on-neutral: '#dfd7cc'
    neutral-container: '#736d64'
    on-neutral-container: '#ffffff'
  dark:
    surface: '#16130d'
    surface-dim: '#16130d'
    surface-bright: '#463f31'
    surface-container-lowest: '#000000'
    surface-container-low: '#1d1911'
    surface-container: '#272218'
    surface-container-high: '#312c20'
    surface-container-highest: '#3b3528'
    on-surface: '#ffffff'
    on-surface-variant: '#ded4c1'
    outline: '#b4ab99'
    outline-variant: '#938a79'
    inverse-surface: '#f5ede1'
    inverse-on-surface: '#343029'
    primary: '#b3c0ff'
    on-primary: '#072984'
    primary-container: '#8199f7'
    on-primary-container: '#000b38'
    inverse-primary: '#2e47a0'
    secondary: '#b9c1eb'
    on-secondary: '#293153'
    secondary-container: '#949cc4'
    on-secondary-container: '#050e2e'
    tertiary: '#ffb53d'
    on-tertiary: '#482e00'
    tertiary-container: '#d68f00'
    on-tertiary-container: '#1a0e00'
    error: '#ffafa2'
    on-error: '#6d0300'
    error-container: '#ff725c'
    on-error-container: '#2b0100'
    surface-variant: '#3b3528'
    surface-tint: '#b3c0ff'
    background: '#16130d'
    on-background: '#ffffff'
    neutral: '#c9c2b8'
    on-neutral: '#36332b'
    neutral-container: '#a39d93'
    on-neutral-container: '#13100a'
typography:
  fontFamily:
    expressive: ['IBM Plex Mono', 'ui-monospace', 'monospace']
    neutral: ['IBM Plex Sans Condensed', 'system-ui', 'sans-serif']
  display-large: { fontFamily: expressive, fontSize: 3.5rem, lineHeight: 3.75rem, fontWeight: 700, letterSpacing: 0 }
  display-medium: { fontFamily: expressive, fontSize: 2.75rem, lineHeight: 3rem, fontWeight: 700, letterSpacing: 0 }
  display-small: { fontFamily: expressive, fontSize: 2.25rem, lineHeight: 2.5rem, fontWeight: 700, letterSpacing: 0 }
  headline-large: { fontFamily: expressive, fontSize: 2rem, lineHeight: 2.25rem, fontWeight: 700, letterSpacing: 0 }
  headline-medium: { fontFamily: expressive, fontSize: 1.5rem, lineHeight: 1.75rem, fontWeight: 700, letterSpacing: 0 }
  headline-small: { fontFamily: expressive, fontSize: 1.25rem, lineHeight: 1.5rem, fontWeight: 700, letterSpacing: 0 }
  title-large: { fontFamily: neutral, fontSize: 1.125rem, lineHeight: 1.5rem, fontWeight: 700, letterSpacing: 0 }
  title-medium: { fontFamily: neutral, fontSize: 0.9375rem, lineHeight: 1.25rem, fontWeight: 700, letterSpacing: 0 }
  title-small: { fontFamily: neutral, fontSize: 0.8125rem, lineHeight: 1.125rem, fontWeight: 700, letterSpacing: 0 }
  label-large: { fontFamily: neutral, fontSize: 0.875rem, lineHeight: 1.125rem, fontWeight: 500, letterSpacing: 0 }
  label-medium: { fontFamily: neutral, fontSize: 0.75rem, lineHeight: 1rem, fontWeight: 500, letterSpacing: 0 }
  label-small: { fontFamily: neutral, fontSize: 0.6875rem, lineHeight: 1rem, fontWeight: 500, letterSpacing: 0 }
  body-large: { fontFamily: neutral, fontSize: 1rem, lineHeight: 1.375rem, fontWeight: 400, letterSpacing: 0 }
  body-medium: { fontFamily: neutral, fontSize: 0.875rem, lineHeight: 1.125rem, fontWeight: 400, letterSpacing: 0 }
  body-small: { fontFamily: neutral, fontSize: 0.75rem, lineHeight: 1rem, fontWeight: 400, letterSpacing: 0 }
---

# Halde design system

## Overview

Halde is a printed railway timetable that became a work tool: warm paper, black ink, one carbon-blue ink for the action, rows ruled by hand, a job number boxed in the corner like a waybill. It is read dozens of times an hour by a rider who has the phone on a shoulder, and once by a business owner who wants a price. The signature is the ruled table with figures in a monospaced face, the header of which sits on a heavy rule.

Not this: a grid of rounded cards, a hero with a gradient and a floating button, a dashboard of gauges, an app stretched onto a desktop. (inferred)

Priority order when rules compete:

1. A late, problem or unassigned job is found in two seconds.
2. Columns line up: every figure sits in a column of its own, in the monospaced face.
3. Density: everything the screen's job needs is visible without scrolling at 1440 px.
4. The register: square, flat, black on paper.

Screens of this brand: `landing`, `dispatch`, `new-delivery`. Each one is composed under Layout.

## Colors

Rules:

- Colour only appears in three places: `primary` (the action, the selected row, links), `error-container` (late or problem, nothing else), `tertiary-container` (unassigned, nothing else). Everything else is black ink on paper. (inferred)
- `surface` is the paper. `surface-container-lowest` fills a boxed field group or sheet. `on-surface` carries text and heavy rules. `on-surface-variant` carries what is finished or secondary.
- `outline` draws boxes; `outline-variant` draws the rules between rows. No zebra striping.
- `inverse-surface` with `inverse-on-surface` is the header band and the footer band, the only filled black.
- A state is never carried by colour alone: its word is always written.

Theme inputs: source colour `#1F3A93`, contrast level `0.5`, palettes `neutral` (hue 90, chroma 5), `tertiary` (hue 75, chroma 70), `error` (hue 28, chroma 100).

Resolved colour roles, as returned by `loader()` of `@udixio/theme` on this brand's `theme.config.ts`, in light and in dark:

| Role | Light | Dark |
| --- | --- | --- |
| `surface` | `#fef5ea` | `#16130d` |
| `surface-dim` | `#d1c7b4` | `#16130d` |
| `surface-bright` | `#fef5ea` | `#463f31` |
| `surface-container-lowest` | `#ffffff` | `#000000` |
| `surface-container-low` | `#f6edde` | `#1d1911` |
| `surface-container` | `#eee4d4` | `#272218` |
| `surface-container-high` | `#e6dccb` | `#312c20` |
| `surface-container-highest` | `#ded3c0` | `#3b3528` |
| `on-surface` | `#171207` | `#ffffff` |
| `on-surface-variant` | `#3c3629` | `#ded4c1` |
| `outline` | `#5a5344` | `#b4ab99` |
| `outline-variant` | `#756d5d` | `#938a79` |
| `inverse-surface` | `#0d0b05` | `#f5ede1` |
| `inverse-on-surface` | `#f8f0e4` | `#343029` |
| `primary` | `#1f3a93` | `#b3c0ff` |
| `on-primary` | `#cfd6ff` | `#072984` |
| `primary-container` | `#5068c2` | `#8199f7` |
| `on-primary-container` | `#ffffff` | `#000b38` |
| `inverse-primary` | `#8199f7` | `#2e47a0` |
| `secondary` | `#384063` | `#b9c1eb` |
| `on-secondary` | `#cfd6ff` | `#293153` |
| `secondary-container` | `#646c91` | `#949cc4` |
| `on-secondary-container` | `#ffffff` | `#050e2e` |
| `tertiary` | `#5c3b00` | `#ffb53d` |
| `on-tertiary` | `#ffd192` | `#482e00` |
| `tertiary-container` | `#966400` | `#d68f00` |
| `on-tertiary-container` | `#ffffff` | `#1a0e00` |
| `error` | `#890500` | `#ffafa2` |
| `on-error` | `#ffcdc4` | `#6d0300` |
| `error-container` | `#db1203` | `#ff725c` |
| `on-error-container` | `#ffffff` | `#2b0100` |
| `surface-variant` | `#ded3c0` | `#3b3528` |
| `surface-tint` | `#1f3a93` | `#b3c0ff` |
| `background` | `#fef5ea` | `#16130d` |
| `on-background` | `#171207` | `#ffffff` |
| `neutral` | `#464139` | `#c9c2b8` |
| `on-neutral` | `#dfd7cc` | `#36332b` |
| `neutral-container` | `#736d64` | `#a39d93` |
| `on-neutral-container` | `#ffffff` | `#13100a` |

## Typography

Rules:

- Every figure of the data is set with `font-expressive` (the monospaced face): times, prices, job numbers, zone letters, weights, distances, counts, phone numbers. A figure inside a sentence stays in the sans face.
- Display and headline roles are bold and monospaced by the theme; title, label and body roles are the condensed sans, and so are buttons.
- Column headers are `text-label-medium` in capitals; nothing else is in capitals.
- Text is flush left, never centred. Figures in a column are flush right.

Typefaces: the app's `index.html` already loads the brand's typefaces. Nothing else is to be loaded.

Font families, as resolved:

| Family | Stack |
| --- | --- |
| `expressive` (`font-expressive`) | IBM Plex Mono, ui-monospace, monospace |
| `neutral` (`font-neutral`) | IBM Plex Sans Condensed, system-ui, sans-serif |

Type scale, as resolved (sizes and line heights in rem). The theme's `responsiveBreakPoints` is `{ lg: 1 }`.

| Class | Family | Size | Line height | Weight | Letter spacing |
| --- | --- | --- | --- | --- | --- |
| `text-display-large` | expressive (IBM Plex Mono, ui-monospace, monospace) | 3.5 | 3.75 | 700 | 0 |
| `text-display-medium` | expressive (IBM Plex Mono, ui-monospace, monospace) | 2.75 | 3 | 700 | 0 |
| `text-display-small` | expressive (IBM Plex Mono, ui-monospace, monospace) | 2.25 | 2.5 | 700 | 0 |
| `text-headline-large` | expressive (IBM Plex Mono, ui-monospace, monospace) | 2 | 2.25 | 700 | 0 |
| `text-headline-medium` | expressive (IBM Plex Mono, ui-monospace, monospace) | 1.5 | 1.75 | 700 | 0 |
| `text-headline-small` | expressive (IBM Plex Mono, ui-monospace, monospace) | 1.25 | 1.5 | 700 | 0 |
| `text-title-large` | neutral (IBM Plex Sans Condensed, system-ui, sans-serif) | 1.125 | 1.5 | 700 | 0 |
| `text-title-medium` | neutral (IBM Plex Sans Condensed, system-ui, sans-serif) | 0.9375 | 1.25 | 700 | 0 |
| `text-title-small` | neutral (IBM Plex Sans Condensed, system-ui, sans-serif) | 0.8125 | 1.125 | 700 | 0 |
| `text-label-large` | neutral (IBM Plex Sans Condensed, system-ui, sans-serif) | 0.875 | 1.125 | 500 | 0 |
| `text-label-medium` | neutral (IBM Plex Sans Condensed, system-ui, sans-serif) | 0.75 | 1 | 500 | 0 |
| `text-label-small` | neutral (IBM Plex Sans Condensed, system-ui, sans-serif) | 0.6875 | 1 | 500 | 0 |
| `text-body-large` | neutral (IBM Plex Sans Condensed, system-ui, sans-serif) | 1 | 1.375 | 400 | 0 |
| `text-body-medium` | neutral (IBM Plex Sans Condensed, system-ui, sans-serif) | 0.875 | 1.125 | 400 | 0 |
| `text-body-small` | neutral (IBM Plex Sans Condensed, system-ui, sans-serif) | 0.75 | 1 | 400 | 0 |

## Layout

Rules:

- Rules separate things, not space: sections are cut by a 2px `on-surface` rule or a 1px `outline` hairline, a table header sits on a 2px `on-surface` rule.
- Tool screens use the full width of the viewport; the landing page stops at `max-w-7xl`.
- Tables stay tables at 390 px: a record becomes two ruled lines, never a card.
- Navigation is a plain bar in the black header band, made of buttons.

The theme resolves no spacing scale.

### Screen `landing`

Job: a business owner learns what Halde carries, by when and for how much, and how to book.

#### Composition, top to bottom

1. Header band (black): the name "Halde" at the left, one `filled` button `Book` at the right that jumps to the booking block. No other navigation.
2. One sentence under the band: who we are and what we do, in the voice's plain form. No headline that promises a feeling. The page title is the `text-headline-large` line that says what Halde carries, for example "Bike couriers: envelopes, boxes to 10 kg, cargo to 80 kg." (inferred)
3. The tariff: the zone table, then the supplement table, directly under the sentence. This is the single most prominent thing: the price column is set in `text-headline-medium` in the monospaced face, flush right; the other columns stay in the body size.
4. Booking block, boxed on `surface-container-lowest`: two ways to book, each one ruled row: phone the dispatch desk (the number is a placeholder), ask for a business account (the email is a placeholder). One `filled` button at most.
5. What we carry: three ruled rows, one per load, each with its weight in the monospaced face.
6. Opening hours: two ruled rows, a day range and a time range.
7. Who we are: one sentence, no more.
8. Footer band (black): the three legal links as placeholders.

#### Density

Medium-high. A printed page, not a poster: sections are cut by rules and stacked tight, with no empty band between them.

#### 1440 px and 390 px

- At 1440 px the tariff table takes about 7 of 12 columns and the booking block sits to its right, so the price and the way to book are in the first screen without scrolling. Carry, hours and who-we-are are three columns under them.
- At 390 px everything is one column in the order above, with the booking block right after the supplement table. The tables keep their columns: no horizontal scroll, no table turned into cards. The `Book` button stays in the band.

#### Signature

The tariff set like a timetable: ruled rows, the header on a 2px rule, zone letters and prices in the monospaced face and aligned.

#### Left out

Testimonials, customer logos, statistics, a map, a carousel, a FAQ, a contact form, an image, an icon, a gradient, a second `filled` button. A zone is named by its letter and its distance only.

### Screen `dispatch`

Job: the dispatcher sees which jobs are unassigned or late, and puts a rider on each in a few clicks.

#### Composition

1. Header band (black): "Halde" at the left, the board's date and time at the middle in the monospaced face ("Tue 14 Apr 10:42"), one `filled` button `New delivery` at the right. This is the only navigation.
2. A one-line count strip under the band, ruled: unassigned, late and problem counts as three figures in `text-headline-medium`, each with its word. The counts come from the board. (inferred)
3. The job board, a table, one line per job. Columns in order: job number, state, service, load, zone, ready from, deliver by, pickup, drop-off, rider. Pickup and drop-off show the business name only.
4. The rider table, at the right of the board: name, state, bike, open jobs.

#### Order and emphasis

- Rows are grouped, then sorted by deliver-by, earliest first: late and problem; unassigned; assigned and picked up; delivered. Delivered rows stay on the board in `on-surface-variant`. (inferred)
- A late or problem row is filled `error-container` across the whole line. An unassigned job has only its state box filled `tertiary-container`. The rest is ink on paper.
- The most prominent thing is the top of the board: the red rows, then the unassigned ones. At 1440 px the 12 jobs and the 6 riders are visible together without scrolling.

#### Assigning

- Selecting a job row marks it with a 2px `primary` rule at its left and shows its street addresses on a line under the row.
- A selected job puts an `outlined` `Assign` button on each rider row. A cargo job disables it on the riders who are not on a cargo bike, with the reason beside it. A rider who is off today or on break has no `Assign`. (inferred)
- Assigning updates the row at once, without animation, and writes the success line above the board. (inferred)

#### 1440 px and 390 px

- At 1440 px the board takes about 9 of 12 columns and the rider table the rest, both always on screen.
- At 390 px the board is one column of two-line ruled records: first line the job number, the state box and the deliver-by time; second line pickup to drop-off and the rider. The riders are a second tab of a two-tab bar, `Jobs` and `Riders`. Selecting a job and choosing `Assign` switches to `Riders` with the job number and deliver-by time pinned on top, and returns to `Jobs` when done.
- `New delivery` stays in the band at both sizes.

#### Signature

The board is a ruled timetable: the header row on a 2px rule, the job number in a boxed corner cell at the left of each row, every time and number in a column of its own, flush right.

#### Left out

A map, a chart, a gauge, an avatar, a filter bar, a search field, a side navigation, a menu for assigning, a modal on desktop, an icon.

### Screen `new-delivery`

Job: a delivery is entered correctly and priced before the customer hangs up.

#### Composition

1. Header band (black): "Halde" at the left, an `outlined` button `Back to the board` at the right.
2. The form is a waybill: eight numbered boxes on `surface-container-lowest`, each with a 1px `outline` border and its number in the monospaced face in its top left corner, in the order the dispatcher asks on the phone: 1 Customer, 2 Pickup, 3 Drop-off, 4 Parcel, 5 Service, 6 Deliver by, 7 Note for the rider, 8 Rider.
3. The price box: the single most prominent thing. The total is set in `text-display-small` in the monospaced face, with the sum written out under it ("€9.00 + €4.00 = €13.00") and the zone and the service named. It is a read-only box, never a field.
4. One `filled` button `Create delivery` under the price box. It is the only `filled` button on the screen.

#### Fields

- Customer: two square `Chip`s, `Business account` and `One-off caller`, exactly one selected; the account name or the caller's name and phone follow.
- Parcel, service, zone and rider are rows of square `Chip`s with exactly one selected. The rider row ends with `Unassigned`. A cargo parcel disables the riders who are not on a cargo bike, with the reason beside the row. (inferred)
- Zone is chosen by the dispatcher from the drop-off address; the three chips show the letter and the distance. (inferred)
- Deliver by is a `TextField` that is filled in from the zone, the service and ready from, and stays editable. A label next to it says it is proposed.
- Times are `TextField`s with a time mask, in the monospaced face.
- The note is optional and says so in its label.

#### Density

High: one field per line, no helper text unless a field is wrong, all eight boxes visible with the price box at 1440 px without scrolling. (inferred)

#### 1440 px and 390 px

- At 1440 px the boxes are two columns (1 to 4, then 5 to 8) and the price box with the button sits in a third column that stays in view.
- At 390 px the boxes are one column in the same order. The price box becomes a bar fixed at the bottom with the total and `Create delivery`. Tab order follows the box numbers.

#### Signature

The waybill: numbered, boxed, ruled, with the price as the one big figure, like the total in the corner of a carbon copy.

#### Left out

A stepper or wizard, a modal, address autocomplete, a map, a toast, an icon, a field the dispatcher cannot ask the customer for.

## Elevation & Depth

- No element casts a shadow and nothing floats: where a component brings a shadow, `shadow-none` is passed and a 1px `outline` border takes its place.

Shadow utilities the theme emits (the brand uses none of them, by the rule above):

| Utility | Value |
| --- | --- |
| `shadow` | `box-shadow: 0 4px 10px #00000008, 0 0 2px #0000000f, 0 2px 6px #0000001f` |
| `shadow-1` | `box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15), 0px 1px 2px 0px rgba(0, 0, 0, 0.30)` |
| `shadow-2` | `box-shadow: 0px 2px 6px 2px rgba(0, 0, 0, 0.15), 0px 1px 2px 0px rgba(0, 0, 0, 0.30)` |
| `shadow-3` | `box-shadow: 0px 1px 3px 0px rgba(0, 0, 0, 0.30), 0px 4px 8px 3px rgba(0, 0, 0, 0.15)` |
| `shadow-4` | `box-shadow: 0px 2px 3px 0px rgba(0, 0, 0, 0.30), 0px 6px 10px 4px rgba(0, 0, 0, 0.15)` |
| `box-shadow-5` | `box-shadow: 0px 4px 4px 0px rgba(0, 0, 0, 0.30), 0px 8px 12px 6px rgba(0, 0, 0, 0.15)` |

## Shapes

- Every corner is square. Every Udixio component gets `rounded-none` through its `className`, on every part that draws a corner.
- No circle, pill or avatar. A component whose inner parts cannot be squared is not used (see Components).

The theme resolves no shape scale.

## Motion

- Only what the components do themselves: the state layer on hover and press, the field label. Buttons are `shapeFeedback="none"`: squares do not morph.
- A board update, a list or a table never animates in; no reveal on scroll.

State layer, as the theme emits it (`state-layer` utility): hover `/[0.08]`, active `/[0.10]`, focus-visible `/[0.10]` of the state colour; disabled text `on-surface/[0.38]` on a `on-surface/[0.1]` fill.

## Voice & Content Strategy

Blunt and short, sentence case, one fact per sentence. The verb comes first on a button. Facts are digits and units, never adjectives. No exclamation mark, no emoji, no "please", no marketing verb.

### Voice

Halde talks like a rider on the radio: the fact, then stop. Sentence case everywhere. The name is "Halde", always with a capital H. The cooperative says "we" on the public page and says nothing about itself on the board.

#### Word list

| Write                                                            | Never write                    |
| ---------------------------------------------------------------- | ------------------------------ |
| job (on the board)                                               | order, task, ticket            |
| delivery (the thing a customer books, and the new-delivery form) | shipment, package order        |
| rider                                                            | driver, courier partner, agent |
| pickup, drop-off                                                 | collection, destination        |
| ready from, deliver by                                           | ETA, SLA, window               |
| assign                                                           | allocate, dispatch to          |
| unassigned                                                       | pending, open                  |
| late                                                             | delayed, at risk               |
| cargo bike                                                       | cargo vehicle                  |
| book                                                             | reserve, request a quote       |
| business account                                                 | enterprise plan                |
| zone A, zone B, zone C                                           | tier, band                     |

#### Numbers, dates, units

- Times are 24-hour, two digits each side: `10:42`, `07:30`. A range is `07:30 to 19:00`.
- Prices have the euro sign first and two decimals: `€6.50`, `€13.00`. A supplement has its sign: `+€4.00`. A sum is shown whole: `€9.00 + €4.00 = €13.00`.
- Durations are digits, a space and `min`: `60 min`. Distances: `3 km`. Weights: `10 kg`, `80 kg`.
- A job number is `H-` and four digits: `H-2291`. A zone is the word and its letter: `Zone B`.
- A day is written `Tue 14 Apr`; the days of a range are `Monday to Friday` in full on the public page.
- Counts are digits, from one up: "6 riders", "We are 9 bike couriers."

#### Message patterns

| Moment    | Pattern                               | Example                                 |
| --------- | ------------------------------------- | --------------------------------------- |
| Empty     | What is not there, then the way out.  | No jobs on the board.                   |
| Error     | What was not done, then what to fix.  | Not created. Drop-off address is empty. |
| Success   | What happened, to what, to whom.      | Delivery created and assigned to Ines.  |
| First use | One line on what the screen holds.    | Jobs of the day, unassigned first.      |
| Blocked   | The reason, in the field's own terms. | Cargo goes to a rider on a cargo bike.  |

An error sits under its field, in the field's `errorText`, and names the field. A success is a line of text on the page, not a toast.

#### Labels

- A button starts with a verb: `New delivery`, `Assign`, `Create delivery`, `Book by phone`. Two words at most when the screen already says the object.
- A field label is the noun, with no colon and no "enter": `Pickup address`, `Contact name`, `Ready from`.
- A state is one or two words: `Unassigned`, `Assigned`, `Picked up`, `Late`, `Delivered 10:18`, `Problem: nobody at drop-off`.

#### Do and don't

| Do                                                        | Don't                                               |
| --------------------------------------------------------- | --------------------------------------------------- |
| Cargo goes to a rider on a cargo bike.                    | Oops! Only cargo-bike riders can take this one.     |
| H-2293 is unassigned. Ready from 10:30, deliver by 12:30. | Heads up, a delivery still needs a rider!           |
| Zone B, standard: delivered within 90 min, €9.00.         | Fast, reliable delivery at a great price.           |
| Express: picked up within 15 min, delivery time halved.   | Need it yesterday? Go express!                      |
| Phone the dispatch desk or ask for a business account.    | Get started with Halde today.                       |
| We are 9 bike couriers. The riders own the cooperative.   | We are on a mission to reimagine city logistics.    |
| Not created. Drop-off address is empty.                   | Something went wrong. Please try again.             |
| Goods entrance at the back                                | Kindly note that the goods entrance is at the rear. |

### Assets

#### What exists

Nothing: no logo, no photograph, no illustration, no map, no customer logo, no testimonial, no figure to publish. Nothing is drawn, generated or imitated to fill the gap.

#### What a screen shows instead

- Logo: the name "Halde" is typed in the header band, bold, in the monospaced face. It is text, not a mark. Where the public page needs a logo, it shows a square box labelled `[placeholder] logo`.
- Contact: the phone number and the email are `[placeholder] phone` and `[placeholder] email`, in the monospaced face.
- Legal links in the footer: `[placeholder] Legal`, `[placeholder] Privacy`, `[placeholder] Terms`.
- Photographs, testimonials, customer logos, statistics and a map are not shown, not even as a placeholder: no screen needs them, and no image slot is drawn.
- A rider has a name and no picture. A business has a name and no logo.

#### Illustration and icons

- No illustration, no mascot, no pictogram of a bike, a parcel or a pin.
- Icons are not used in rows, tables, forms or buttons: a word does that job. The one icon is the close of a sheet.

#### Placeholders

A placeholder is visible, square, labelled with `[placeholder]` first and a short noun after it. It is never styled to pass for the real thing: no fake logo shape, no stock-photo look.

## Components

Rules of the brand that apply to every component:

- Every Udixio component gets `rounded-none` through its `className`, on every part that draws a corner (see Shapes).
- Where a component brings a shadow, `shadow-none` is passed and a 1px `outline` border takes its place (see Elevation & Depth).
- Not used, because their pills, floating shadows or rounded inner parts cannot be squared from outside: `NavigationRail`, `Menu`, `Fab`, `FabMenu`, `SplitButton`, `Search`, `Carousel`, `Snackbar`. (inferred)
- Not used either: `Badge`, whose fill is red. A count is a figure in the monospaced face.

Tokens listed per component are what the component takes by default under this theme.

### Button

- Rules: only `filled` (the single main action of a region, one per region) and `outlined` (every other action). `shape="squared"`, plus `rounded-none`. No `tonal`, `elevated` or `text` variant. `shapeFeedback="none"`. Text on buttons; no icon-only buttons, except the close of a sheet.
- Label: a verb first (see Voice & Content Strategy). Text role at the default `medium` size: `text-title-medium` (condensed sans).
- `filled`: fill `primary`, text `on-primary`; state layer follows the variant.
- `outlined`: text `primary`, 1px border `outline`, border `primary` on focus-visible; when pressed in toggle mode, fill `inverse-surface`, text `inverse-on-surface`.
- Disabled: text `on-surface` at 38 %; outlined border `on-surface` at 12 %.
- Shape: with `shape="squared"` the component's own corner radius is 12px (`xSmall`, `small`), 16px (`medium`) or 28px (`large`, `xLarge`); `rounded-none` replaces it.
- Screens: `New delivery` (`filled`, `dispatch` header band), `Book` (`filled`, `landing` header band), `Back to the board` (`outlined`, `new-delivery` header band), `Assign` (`outlined`, rider rows), `Create delivery` (`filled`, the only `filled` button of `new-delivery`).

### TextField

- Rules: `outlined`, label always visible, `rounded-none` on `content`; an error is a plain sentence in `errorText`. Times are `TextField`s with a time mask, in the monospaced face.
- `outlined`: border `outline`; border `primary` when focused; border `error` when `errorText` is set.
- Label: `on-surface-variant`, `primary` when focused, `error` with an error; `text-body-large` at rest, `text-body-small` once floated.
- Input text: `on-surface`, `text-body-large`; placeholder `on-surface-variant`.
- Supporting and error text: `text-body-small`, `on-surface-variant`, `error` with an error.
- Disabled: whole field at 38 % opacity.
- Shape: the `content` part takes the component's own corner; `rounded-none` replaces it.
- Screens: `new-delivery`: `Deliver by` (filled in from the zone, the service and ready from, and editable), the times (with a time mask) and the note.

### Chip

- Rules: choose-one fields (parcel, service, zone, customer, rider) are a row of square `Chip`s with exactly one selected; no dropdown. (inferred)
- Default `outlined` variant: 1px border `outline-variant`; label `text-label-large`, text `on-surface-variant`.
- Selected: fill `secondary-container`, text `on-secondary-container`.
- Leading icon: `primary`. Disabled: label at 38 % opacity.
- Shape: the `chip` part and its `stateLayer` part both draw a corner (`rounded-lg` by default); `rounded-none` goes on both.
- Screens: `new-delivery` (customer, parcel, service, zone, rider rows); the rider row ends with `Unassigned`.

### Tabs

- Rules: at 390 px the `dispatch` screen has a two-tab bar, `Jobs` and `Riders` (see Layout, Screen `dispatch`).
- `Tabs` family: `TabGroup` shares the selection between `Tabs` and `TabPanels`; `Tab` and `TabPanel` are the parts.
- `Tabs` bar: fill `surface`, bottom border `surface-container-highest`.
- `Tab` label: `text-title-small` (condensed sans); `on-surface-variant` when not selected, `primary` when selected (default `primary` variant).
- Indicator: fill `primary`, 3px high, with a rounded top by default (`rounded-t`); `rounded-none` goes on it.
- Disabled tab: label `on-surface` at 38 %.

### Built on the tokens, no Udixio component

- Status: a square box with its word in `text-label-medium` capitals: filled `error-container` (late, problem), filled `tertiary-container` (unassigned), outlined `outline` (every other state). Udixio has none, build it on the tokens.
- Table: a native `<table>`, built on the tokens. Udixio has none.

## Do's and Don'ts

- Do show the data in rows with the figures aligned; don't wrap the same data in tiles.
- Do write the state as a word in a box; don't rely on a colour dot or an icon.
- Do use text on buttons; don't use icon-only buttons, except the close of a sheet.
- Don't add a shadow, a gradient, a rounded corner, a stripe, an illustration or an emoji.
- Don't write a headline that promises a feeling; write what Halde carries and what it costs.
