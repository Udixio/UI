---
name: Brindille
description: A warm, calm gardening companion that tells a first-time plant owner each morning what each plant needs and exactly what to do.
colors:
  sourceColor: "#5A7D3B"
  tertiary: { hue: 45, chroma: 28 }
  neutral: { hue: 95, chroma: 6 }
typography:
  expressive: { fontFamily: Caveat }
  neutral: { fontFamily: Figtree }
omitted:
  - { section: Shapes, reason: "The client accepts soft and rounded; component defaults are used and the documented theme has no shape option." }
---

# Brindille

## Overview

Brindille is the handwritten care label a friend ties to a cutting: a few words in a human hand, on cream paper, saying only what matters. The app is the small neighbourhood plant shop whose owner remembers what you bought. It is for a beginner standing in the kitchen with one hand busy, and its one job is to say which plant needs what today.

Not this (the client's own hated list, plus two of mine, inferred): the garden-centre flyer, the white-on-white boutique, the app that scolds, a cartoon plant mascot, a data dashboard.

Priority when rules compete:

1. A beginner can read what to do and do it in two minutes.
2. Nothing alarms, scolds or counts.
3. The care label, Brindille's signature, appears where the screen file says.
4. Standard app patterns (the client is comfortable with them) over invention.
5. Decoration last.

## Colors

- Leaf green (`primary`, `primary-container`) means "yours to do" for the screen's one primary action, and "done" for a finished item. It marks nothing else.
- Clay (`tertiary-container` with `on-tertiary-container`) means "waiting for you" and is the only colour for lateness (inferred). `error` roles never appear on a plant or a task.
- `error` roles appear only on a field that cannot be accepted, as text under that field.
- Paper surfaces: the page is `surface`; a care label sits on a `surface-container` family role; nothing is pure white or pure black.
- No colour carries a state alone: a late or done item also says so in words.

## Typography

- The hand (`expressive`, roles `display` and `headline`) is for the screen's one heading and for care-label lines. It is never used for body text, buttons, form labels or anything smaller than `headline-sm`.
- Figtree (`neutral`) carries everything else. Text that tells the owner what to do is `body-lg` or larger, or is in the hand.
- A hand line is at most 6 words and never wraps beyond 2 lines.
- Sentence case everywhere; no all-caps, no italics.

## Layout

- One column. On a 390 px phone the side margin is at least `px-6`; from 768 px the column is centred and no wider than `max-w-2xl` (the landing may use `max-w-5xl` for its three facts).
- Wide margins, one idea per block, at least `gap-8` between blocks, at least `p-5` inside a card. If two blocks compete, remove one.
- Navigation is only what the screen file names. No tab bar, drawer or top bar of links (inferred).

## Elevation & Depth

Surfaces separate by tone and whitespace. Cards are `filled`; `elevated` cards and `shadow-*` utilities do not appear.

## Motion

Components move as they do by default and nothing else moves. No celebration when an item is done, no counting numbers, no looping or scroll-driven motion, no entrance animation on the landing.

## Voice & Content Strategy

Brindille talks like the shop owner: plain, short, first names for plants, never a reproach. It opens with what to do, never with what went wrong. No exclamation marks, no emoji, no jargon a beginner would need explained. See `@design/voice.md`.

## Components

- `Button`: one `filled` Button (or the `Fab`) per screen; every other action is `text`. Labels are verbs that name the result.
- `Card`: `filled`, never `interactive`; any control inside it is its own Button or Checkbox.
- `Checkbox`: the control for "done", always with a visible word beside it.
- `Chip` (filter): the control for any choice of three options or fewer, all options visible, exactly one selected (inferred).
- `TextField`: `outlined`, each with a visible label; a choice from a long list is `type="select"`.
- `Snackbar`: confirms an action in one short sentence. `Badge`, `ProgressIndicator` and counters are not used (inferred: the audience does not enjoy tracking).

## Do's and Don'ts

- Do show the plant's name (and nickname) first, then the instruction; don't open a line with a date or a count.
- Do write lateness as a quiet note ("Due Monday 13 April"); don't write "overdue", "missed" or "late" in a headline.
- Don't add streaks, scores, percentages, progress rings or red counters.
- Don't show a leaf icon, a mascot or a stock photo where material is missing: show `[placeholder]`.
- Don't give a hidden choice (a dropdown) to a three-option question.

## Index

- `@design/voice.md`: before writing any sentence of any screen.
- `@design/assets.md`: before placing a logo, photo, illustration or icon, or when material is missing.
- `@design/surfaces/landing.md`: building the `landing` screen.
- `@design/surfaces/today.md`: building the `today` screen.
- `@design/surfaces/add-plant.md`: building the `add-plant` screen.
