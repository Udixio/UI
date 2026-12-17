---
name: halde
description: Brand of Halde, a cooperative of bike couriers in Angers, for its public site and its internal dispatch board.
sourceColor: '#2D5B87'
---

# Halde

Halde is a cooperative of nine bike couriers in Angers: a public site where local businesses see
what it carries, where, how fast and at what price, and an internal board where the courier on
the switchboard assigns the day's deliveries.

## Who it is for

- Visitors: owners and managers of local businesses (printers, labs, bakeries, florists, law and
  notary offices). They are short of time and wary of big delivery platforms. They want three
  answers: can you take it, by when, for how much.
- Dispatcher: a courier covering the switchboard, on a computer or a phone, phone on the
  shoulder, looking at the board dozens of times an hour. They know the city; they lack time.

## Temperament

Local, reliable, direct. Reference: the delivery slip a courier carries (bordereau de course):
who, where, by when, how much, one line each, in the order the courier reads it, nothing
decorative. Screens read like that slip: facts first, in a fixed order, at a size that is read
at arm's length.

## Rules that hold on every screen

1. Everything on screen is French. The name is written "Halde" with a capital H. Amounts read
   "6,50 €", times "10 h 42", durations "60 min", delivery numbers "H-2291".
2. Times, amounts and delivery numbers are set in the neutral face with `tabular-nums`, so
   columns line up and digits do not jump.
3. One filled `Button` per view, the action the person came to do (call, ask for an account,
   save the delivery). Every other action is `tonal`, `outlined` or `text`.
4. What needs a person is never told by colour alone: it has its French word and comes first in
   its list. `attention` (amber) means waiting for someone's decision, `error` (red) means late
   or in trouble, `primary` means what can be acted on. What is finished (delivered) goes quiet:
   `on-surface-variant` text on a neutral surface, no accent.
5. Flat surfaces. Lists and tables are separated by `Divider` or `outline-variant` lines, not by
   shadows or stacked cards. `Card` is `outlined` by default.
6. The expressive face is for page and section titles only. Boards, tables, forms and buttons
   use the neutral face.
7. Body text is never below `text-body-medium`. Every interactive element keeps the 48px target
   the components already give.
8. A missing asset (logo, photo, map, phone number, legal link) is a visible, labelled box
   marked `[placeholder]`. No invented figure, testimonial or client logo.
9. Copy states facts in short sentences: "Livré en 60 min. 6,50 €." No exclamation marks, no
   promise without a number.

## Why each theme choice

- Source colour `#2D5B87` (slate blue, hue 252): the colour of Angers roofs. Cool, sober and
  trustworthy, it is nothing like the orange or green of delivery apps. Because the brand is
  cool, the warm hues are left to mean "act now". Primary keeps the source's own chroma and
  surfaces take a faint tint of its hue, so the whole product reads as one family.
- `attention` palette, the source hue turned by 180° (amber) at higher chroma: the one extra
  colour, derived from the source. It marks a delivery with no courier. It is distinct from blue
  actions and from the red of errors, and amber at the source's chroma would turn brown, hence
  the boost.
- Variant Udixio: primary follows the source colour exactly, and the extra palette generates its
  own tokens (`bg-attention-container`, `text-on-attention-container`, …) without hand-written
  colours.
- Contrast level 0: already AA for every text pair. Any positive level turns the quiet container
  tints into mid-tone fills, and "assigned" and "delivered" need to stay quiet so that "no
  courier" and "late" stand out.
- Barlow Semi Condensed 600 (display, headline): drawn from road and rail signage, close to the
  bus-stop timetable the client likes. Condensed, it keeps short French titles and big numbers
  on one line on a phone. It is widely available (Google Fonts, open licence).
- Inter (title, label, body): made for screens, readable at 14px on a dense board, tabular
  figures for times and amounts, full French accents.

## Defaults it refuses

- Mascots, cartoon couriers, delivery illustrations, gradients, stock photos of smiling
  couriers.
- Start-up language ("réinventer la logistique urbaine"), playful copy, emojis.
- A board where every row, column and tag has the same weight. A row of equal buttons.
- Shadows on every card, a coloured surface for decoration, green "success" celebrations.
- A sign-up wall or a multi-page form before a visitor sees a price.
- A modal for something that can stay in the page.
- A Material purple left by default.

Index: components used across the screens, with their guidelines for this brand: `design/components.md`.
