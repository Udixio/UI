---
name: Brindille
description: A warm, calm gardening companion that tells a first-time plant owner each morning what each plant needs and exactly what to do.
inputs:
  sourceColor: "#5A7D3B"
  palettes:
    tertiary: { hue: 45, chroma: 28 }
    neutral: { hue: 95, chroma: 6 }
  fontFamily:
    expressive: [Caveat, Segoe Print, cursive]
    neutral: [Figtree, system-ui, sans-serif]
  variant: udixio
  contrastLevel: 0
colors:
  light:
    surface: "#fff8ef"
    surface-dim: "#e3d9c2"
    surface-bright: "#fff8ef"
    surface-container-lowest: "#ffffff"
    surface-container-low: "#fcf3e1"
    surface-container: "#f6edd9"
    surface-container-high: "#f1e7d2"
    surface-container-highest: "#ece2ca"
    on-surface: "#373222"
    on-surface-variant: "#655f4c"
    outline: "#827a66"
    outline-variant: "#bab19b"
    inverse-surface: "#090703"
    inverse-on-surface: "#f8f0e2"
    primary: "#5a7d3b"
    on-primary: "#ffffff"
    primary-container: "#c6efa0"
    on-primary-container: "#0d2000"
    inverse-primary: "#d2fbaa"
    secondary: "#697859"
    on-secondary: "#ffffff"
    secondary-container: "#d7e8c2"
    on-secondary-container: "#121f08"
    tertiary: "#9d664b"
    on-tertiary: "#ffffff"
    tertiary-container: "#feba9a"
    on-tertiary-container: "#4b230d"
    error: "#a73b21"
    on-error: "#fff7f6"
    error-container: "#fd795a"
    on-error-container: "#6e1400"
    surface-variant: "#ece2ca"
    surface-tint: "#5a7d3b"
    background: "#fff8ef"
    on-background: "#373222"
    neutral: "#787367"
    on-neutral: "#ffffff"
    neutral-container: "#e9e2d4"
    on-neutral-container: "#1e1b13"
  dark:
    surface: "#100e07"
    surface-dim: "#100e07"
    surface-bright: "#312c1c"
    surface-container-lowest: "#000000"
    surface-container-low: "#161309"
    surface-container: "#1d190e"
    surface-container-high: "#231f12"
    surface-container-highest: "#2a2516"
    on-surface: "#efe5cd"
    on-surface-variant: "#b3aa95"
    outline: "#7c7561"
    outline-variant: "#4e4836"
    inverse-surface: "#fbf3e5"
    inverse-on-surface: "#343027"
    primary: "#799e58"
    on-primary: "#081700"
    primary-container: "#3a5b1d"
    on-primary-container: "#c7f0a1"
    inverse-primary: "#436526"
    secondary: "#899977"
    on-secondary: "#0b1703"
    secondary-container: "#48573a"
    on-secondary-container: "#d8e9c3"
    tertiary: "#c18568"
    on-tertiary: "#270b00"
    tertiary-container: "#77462d"
    on-tertiary-container: "#ffdccd"
    error: "#f97758"
    on-error: "#450900"
    error-container: "#85230a"
    on-error-container: "#ff9b82"
    surface-variant: "#2a2516"
    surface-tint: "#799e58"
    background: "#100e07"
    on-background: "#efe5cd"
    neutral: "#999387"
    on-neutral: "#16130b"
    neutral-container: "#565248"
    on-neutral-container: "#eae2d5"
typography:
  fontFamily:
    expressive: "Caveat, Segoe Print, cursive"
    neutral: "Figtree, system-ui, sans-serif"
  display-lg:
    fontFamily: expressive
    fontSize: 4.5rem
    fontWeight: 600
    lineHeight: 4.75rem
    letterSpacing: -0.015625rem
  display-md:
    fontFamily: expressive
    fontSize: 3.75rem
    fontWeight: 600
    lineHeight: 4rem
  display-sm:
    fontFamily: expressive
    fontSize: 3rem
    fontWeight: 600
    lineHeight: 3.5rem
  headline-lg:
    fontFamily: expressive
    fontSize: 2.75rem
    fontWeight: 600
    lineHeight: 3.25rem
  headline-md:
    fontFamily: expressive
    fontSize: 2.25rem
    fontWeight: 600
    lineHeight: 2.75rem
  headline-sm:
    fontFamily: expressive
    fontSize: 1.875rem
    fontWeight: 600
    lineHeight: 2.25rem
  title-lg:
    fontFamily: neutral
    fontSize: 1.375rem
    fontWeight: 400
    lineHeight: 1.75rem
  title-md:
    fontFamily: neutral
    fontSize: 1rem
    fontWeight: 500
    lineHeight: 1.5rem
    letterSpacing: 0.009375rem
  title-sm:
    fontFamily: neutral
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.25rem
    letterSpacing: 0.00625rem
  label-lg:
    fontFamily: neutral
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.25rem
    letterSpacing: 0.00625rem
  label-md:
    fontFamily: neutral
    fontSize: 0.75rem
    fontWeight: 500
    lineHeight: 1rem
    letterSpacing: 0.03125rem
  label-sm:
    fontFamily: neutral
    fontSize: 0.6875rem
    fontWeight: 500
    lineHeight: 1rem
    letterSpacing: 0.03125rem
  body-lg:
    fontFamily: neutral
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5625rem
    letterSpacing: 0.03125rem
  body-md:
    fontFamily: neutral
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.25rem
    letterSpacing: 0.015625rem
  body-sm:
    fontFamily: neutral
    fontSize: 0.75rem
    fontWeight: 400
    lineHeight: 1rem
    letterSpacing: 0.025rem
---

# Brindille

## Overview

Brindille is the handwritten care label a friend ties to a cutting: a few words in a human hand, on cream paper, saying only what matters. The app is the small neighbourhood plant shop whose owner remembers what you bought. It is for a beginner standing in the kitchen with one hand busy, and its one job is to say which plant needs what today.

Not this (the client's own hated list, plus two of mine, inferred): the garden-centre flyer, the white-on-white boutique, the app that scolds, a cartoon plant mascot, a data dashboard.

Priority when rules compete:

1. A beginner can read what to do and do it in two minutes.
2. Nothing alarms, scolds or counts.
3. The care label, Brindille's signature, appears where the screen's composition under Layout says.
4. Standard app patterns (the client is comfortable with them) over invention.
5. Decoration last.

The app has three screens: `landing`, `today` and `add-plant`. Each screen's composition is under Layout.

## Colors

### Meaning

- Leaf green (`primary`, `primary-container`) means "yours to do" for the screen's one primary action, and "done" for a finished item. It marks nothing else.
- Clay (`tertiary-container` with `on-tertiary-container`) means "waiting for you" and is the only colour for lateness (inferred). `error` roles never appear on a plant or a task.
- `error` roles appear only on a field that cannot be accepted, as text under that field.
- Paper surfaces: the page is `surface`; a care label sits on a `surface-container` family role; nothing is pure white or pure black.
- No colour carries a state alone: a late or done item also says so in words.

### Palette inputs

The theme resolves its roles from a source colour and these palettes (variant `udixio`, contrast level 0).

| Input | Value |
| ----- | ----- |
| `sourceColor` | `#5A7D3B` |

| Palette | Hue | Chroma |
| ------- | --- | ------ |
| `primary` | 134.47344154720545 | 39.62874253862857 |
| `secondary` | 134.47344154720545 | 19.814371269314286 |
| `tertiary` | 45 | 28 |
| `neutral` | 95 | 6 |
| `error` | 32 | 60 |

### Resolved roles

Every colour role the theme resolves, light and dark. Each is a Tailwind colour: `bg-primary`, `text-on-surface-variant`, and so on.

| Role | Light | Dark |
| ---- | ----- | ---- |
| `surface` | `#fff8ef` | `#100e07` |
| `surface-dim` | `#e3d9c2` | `#100e07` |
| `surface-bright` | `#fff8ef` | `#312c1c` |
| `surface-container-lowest` | `#ffffff` | `#000000` |
| `surface-container-low` | `#fcf3e1` | `#161309` |
| `surface-container` | `#f6edd9` | `#1d190e` |
| `surface-container-high` | `#f1e7d2` | `#231f12` |
| `surface-container-highest` | `#ece2ca` | `#2a2516` |
| `on-surface` | `#373222` | `#efe5cd` |
| `on-surface-variant` | `#655f4c` | `#b3aa95` |
| `outline` | `#827a66` | `#7c7561` |
| `outline-variant` | `#bab19b` | `#4e4836` |
| `inverse-surface` | `#090703` | `#fbf3e5` |
| `inverse-on-surface` | `#f8f0e2` | `#343027` |
| `primary` | `#5a7d3b` | `#799e58` |
| `on-primary` | `#ffffff` | `#081700` |
| `primary-container` | `#c6efa0` | `#3a5b1d` |
| `on-primary-container` | `#0d2000` | `#c7f0a1` |
| `inverse-primary` | `#d2fbaa` | `#436526` |
| `secondary` | `#697859` | `#899977` |
| `on-secondary` | `#ffffff` | `#0b1703` |
| `secondary-container` | `#d7e8c2` | `#48573a` |
| `on-secondary-container` | `#121f08` | `#d8e9c3` |
| `tertiary` | `#9d664b` | `#c18568` |
| `on-tertiary` | `#ffffff` | `#270b00` |
| `tertiary-container` | `#feba9a` | `#77462d` |
| `on-tertiary-container` | `#4b230d` | `#ffdccd` |
| `error` | `#a73b21` | `#f97758` |
| `on-error` | `#fff7f6` | `#450900` |
| `error-container` | `#fd795a` | `#85230a` |
| `on-error-container` | `#6e1400` | `#ff9b82` |
| `surface-variant` | `#ece2ca` | `#2a2516` |
| `surface-tint` | `#5a7d3b` | `#799e58` |
| `background` | `#fff8ef` | `#100e07` |
| `on-background` | `#373222` | `#efe5cd` |
| `neutral` | `#787367` | `#999387` |
| `on-neutral` | `#ffffff` | `#16130b` |
| `neutral-container` | `#e9e2d4` | `#565248` |
| `on-neutral-container` | `#1e1b13` | `#eae2d5` |

The generated stylesheet sets the page base to `bg-surface text-on-surface text-body-medium`.

## Typography

- The hand (`expressive`, roles `display` and `headline`) is for the screen's one heading and for care-label lines. It is never used for body text, buttons, form labels or anything smaller than `headline-sm`.
- Figtree (`neutral`) carries everything else. Text that tells the owner what to do is `body-lg` or larger, or is in the hand.
- A hand line is at most 6 words and never wraps beyond 2 lines.
- Sentence case everywhere; no all-caps, no italics.
- Typefaces: the app's `index.html` already loads them.

### Font families

| Family | Stack | Used by roles |
| ------ | ----- | ------------- |
| `expressive` (the hand) | Caveat, Segoe Print, cursive | `display`, `headline` |
| `neutral` | Figtree, system-ui, sans-serif | `title`, `label`, `body` |

### Type scale

Sizes, line heights and letter spacings are in rem. The name column is the shorthand the rules above use (`lg`, `md`, `sm`); the utility column is the generated Tailwind class. The last two columns are the font size and line height the generated utility takes from the `lg` breakpoint up.

| Name | Utility | Family | Weight | Size | Line height | Letter spacing | Size from `lg` | Line height from `lg` |
| ---- | ------- | ------ | ------ | ---- | ----------- | -------------- | -------------- | ------------------- |
| `display-lg` | `text-display-large` | expressive | 600 | 4.5 | 4.75 | -0.015625 | 5.0625 | 5.34375 |
| `display-md` | `text-display-medium` | expressive | 600 | 3.75 | 4 | none | 4.21875 | 4.5 |
| `display-sm` | `text-display-small` | expressive | 600 | 3 | 3.5 | none | 3.375 | 3.9375 |
| `headline-lg` | `text-headline-large` | expressive | 600 | 2.75 | 3.25 | none | 3.09375 | 3.65625 |
| `headline-md` | `text-headline-medium` | expressive | 600 | 2.25 | 2.75 | none | 2.53125 | 3.09375 |
| `headline-sm` | `text-headline-small` | expressive | 600 | 1.875 | 2.25 | none | 2.109375 | 2.53125 |
| `title-lg` | `text-title-large` | neutral | 400 | 1.375 | 1.75 | none | 1.546875 | 1.96875 |
| `title-md` | `text-title-medium` | neutral | 500 | 1 | 1.5 | 0.009375 | 1.125 | 1.6875 |
| `title-sm` | `text-title-small` | neutral | 500 | 0.875 | 1.25 | 0.00625 | 0.984375 | 1.40625 |
| `label-lg` | `text-label-large` | neutral | 500 | 0.875 | 1.25 | 0.00625 | 0.984375 | 1.40625 |
| `label-md` | `text-label-medium` | neutral | 500 | 0.75 | 1 | 0.03125 | 0.84375 | 1.125 |
| `label-sm` | `text-label-small` | neutral | 500 | 0.6875 | 1 | 0.03125 | 0.7734375 | 1.125 |
| `body-lg` | `text-body-large` | neutral | 400 | 1 | 1.5625 | 0.03125 | 1.125 | 1.7578125 |
| `body-md` | `text-body-medium` | neutral | 400 | 0.875 | 1.25 | 0.015625 | 0.984375 | 1.40625 |
| `body-sm` | `text-body-small` | neutral | 400 | 0.75 | 1 | 0.025 | 0.84375 | 1.125 |

## Layout

- One column. On a 390 px phone the side margin is at least `px-6`; from 768 px the column is centred and no wider than `max-w-2xl` (the landing may use `max-w-5xl` for its three facts).
- Wide margins, one idea per block, at least `gap-8` between blocks, at least `p-5` inside a card. If two blocks compete, remove one.
- Navigation is only what the screen's composition names. No tab bar, drawer or top bar of links (inferred).

### Screen: landing

Job: a first-time plant owner, arriving from a friend's link, understands in a few seconds what Brindille does for them and starts using it.

Composition, top to bottom:

1. Header: the `[placeholder] logo` box and the name "Brindille" as text in the hand. No navigation links, no sign-in link.
2. Hero, the most prominent thing on the screen: one `display-sm` hand heading that states the job in at most 6 words, one `body-lg` sentence below it saying it is free while in beta and runs in the browser with nothing to install, then the one `filled` Button that starts the app. There is no second button on the screen.
3. A single non-interactive care label (the signature), showing the brief's Pothos "Gus" watering as a worked example of what Brindille says. It sits beside the hero from 1024 px and directly under the Button on a phone. It is a real care label of the app, not a screenshot or a mock device frame.
4. The three facts. Each is a small care label: a hand line of at most 6 words, then one `body-lg` sentence. No icon, no number, no statistic. The first fact (the morning list) is first.
5. Footer: the two `[placeholder]` links, in `label-lg`, on `on-surface-variant`.

Density: low. At 390 px the hero heading, its sentence and the Button are all visible without scrolling. The whole page is at most three screens of height on a phone. There is no section that is only decoration.

Phone and desktop:

- 390 px: one column, facts stacked, the worked care label under the Button, the Button full width.
- 1440 px: hero in two columns (text and Button left, worked care label right) inside `max-w-5xl`; the three facts in three equal columns; the Button keeps its natural width.

Signature: the care label appears twice on this screen: once as the worked example, once as the form of each fact. Both look identical (same surface, same hand size, `headline-sm`), so the page reads as one family of labels.

Navigation: none. The Button is the only way into the app; the footer links are placeholders and lead nowhere. No anchor menu, no sticky bar, no back-to-top control.

Left out: hero imagery (the `[placeholder] photo` is not shown here: the page works without it), testimonials, press, user numbers, pricing, a feature grid with icons, a cookie or newsletter banner, any second call to action, any animated entrance.

### Screen: today

Job: the owner sees what their plants need today, does it, and marks it done.

Composition, top to bottom:

1. The date as the screen's one heading, in the hand at `headline-md`: the weekday, then the day and month ("Tuesday 14 April"). Under it, one `body-lg` sentence saying how many plants need something today, written as words, not as a badge or counter.
2. The care to do now: one care label per item, the late item first, then today's items in the order of the brief. Each care label holds, top to bottom: the plant's name and nickname in `title-md`, where it lives in `label-md` on `on-surface-variant`, the instruction in the hand at `headline-sm`, and a `Checkbox` with the visible word "Done" at the end of the label.
3. The late item uses the clay colour role on its care label and carries the note "Due Monday 13 April" in `body-md` under the instruction. Nothing else marks it: no icon, no bold, no red.
4. Done today: the finished item is one quiet line (plant, instruction, time "07:40") in `body-md` on `on-surface-variant`, with the Checkbox checked. It is not a care label.
5. Coming up: the upcoming items as plain lines, one per item, each "plant, instruction, date" in `body-md`. No cards, no checkboxes.
6. The one way to the add-plant screen: an extended `Fab` labelled "Add a plant", fixed at the bottom end of the viewport. The screen has no `filled` Button.

Density: medium-low: care labels have room between them (at least `gap-4`). The first two care labels are visible at 390 px without scrolling. The most prominent thing is the first care label's hand line.

Phone and desktop:

- 390 px: one column, the Fab at the bottom end with `bottom-6 end-6`, care labels full width.
- 1440 px: the same single column, centred in `max-w-2xl`; the Fab stays at the bottom end of the viewport. Nothing is added to the empty margins.

Navigation: there is none beyond the Fab. No tab bar, no menu, no page title bar.

Signature: the care label is the only repeated unit on the screen. Marking one done changes only its Checkbox and moves it to "Done today"; the list does not reshuffle in any other way and no message congratulates the owner.

Left out: plant photos, a plant gallery, counters of any kind, streaks, a calendar, a weather block, filters, a search field, a "settings" link, a progress ring.

### Screen: add-plant

Job: the owner adds a plant with just enough information for Brindille to schedule its care.

Composition, top to bottom:

1. A `text` Button with a back icon, labelled "Back to today", at the start of the top. It leaves with no confirmation, whatever has been typed.
2. The screen's one heading, in the hand at `headline-md`: "Add a plant".
3. The form, one column, one question per block in the order of the brief: which plant, nickname, where it lives, how much light, pot size, when last watered. Each block has its question in `title-md` and one control under it.
4. Which plant: a `TextField` of `type="select"` over the catalogue. Nickname and where it lives: `TextField`, with "optional" in the supporting text of the nickname only.
5. Light, pot size and last watered: three `Chip` choices each, all visible, one selected. Pot-size chips show their range: "Small, up to 12 cm", "Medium, 13 to 20 cm", "Large, over 20 cm".
6. The one `filled` Button at the end, labelled "Add" followed by the nickname if there is one, else the plant's name. It is never disabled: a missing plant shows the error text under the select.
7. After it is pressed with a plant chosen, a care label (the signature) appears under the Button. There is no `Snackbar` here.

Density: medium. Blocks are separated by at least `gap-8`. At 390 px, the first three questions are visible without scrolling. The most prominent thing is the first question.

Phone and desktop:

- 390 px: full-width controls; chips wrap to a second line rather than scroll sideways.
- 1440 px: the same column, centred in `max-w-xl`; controls do not stretch beyond it.

Signature: the care label that appears after "Add" states what Brindille will do for this plant, as the brief's sample gives it: the instruction in the hand ("Water, 250 ml"), the date under it ("Wednesday 15 April"), and the plant name and place above in the neutral type. It is the only place on the screen that uses the hand besides the heading.

Left out: a progress indicator or step counter, plant photos, light or pot-size diagrams, a "skip" link, a cancel confirmation dialog, a second submit Button, a modal.

## Elevation & Depth

Surfaces separate by tone and whitespace. Cards are `filled`; `elevated` cards and `shadow-*` utilities do not appear.

The stylesheet the theme generates emits these shadow utilities (none is used by this brand):

| Utility | Box shadow |
| ------- | ---------- |
| `shadow` | `0 4px 10px #00000008, 0 0 2px #0000000f, 0 2px 6px #0000001f` |
| `shadow-1` | `0px 1px 3px 1px rgba(0, 0, 0, 0.15), 0px 1px 2px 0px rgba(0, 0, 0, 0.30)` |
| `shadow-2` | `0px 2px 6px 2px rgba(0, 0, 0, 0.15), 0px 1px 2px 0px rgba(0, 0, 0, 0.30)` |
| `shadow-3` | `0px 1px 3px 0px rgba(0, 0, 0, 0.30), 0px 4px 8px 3px rgba(0, 0, 0, 0.15)` |
| `shadow-4` | `0px 2px 3px 0px rgba(0, 0, 0, 0.30), 0px 6px 10px 4px rgba(0, 0, 0, 0.15)` |
| `box-shadow-5` | `0px 4px 4px 0px rgba(0, 0, 0, 0.30), 0px 8px 12px 6px rgba(0, 0, 0, 0.15)` |

## Shapes

The client accepts soft and rounded; component defaults are used and the documented theme has no shape option. The theme resolves no shape scale.

## Motion

Components move as they do by default and nothing else moves. No celebration when an item is done, no counting numbers, no looping or scroll-driven motion, no entrance animation on the landing.
## Voice & Content Strategy

Brindille talks like the shop owner: plain, short, first names for plants, never a reproach. It opens with what to do, never with what went wrong. No exclamation marks, no emoji, no jargon a beginner would need explained.

Brindille speaks like the owner of a small plant shop talking to a neighbour who has just bought their first plant: plain, short, never a reproach.

### Rules

- Open with what to do. The plant's name or the verb comes first; a date, a count or a problem never opens a sentence.
- Use first names: the nickname when the plant has one ("Gus"), otherwise the plant's name ("Basil").
- At most one sentence of explanation under an instruction, and at most 16 words in it.
- No exclamation marks, no emoji. A question mark appears only in a form question ("Where does it live?").
- Say "you" for the owner; never "the user", never "we".
- Lateness is a quiet note under the instruction, never a word of its own: "Due Monday 13 April".

### Word list

Use: plant, water, turn the pot, pinch off, today, tomorrow, due, next, add, done, ready.

Avoid: overdue, missed, failed, behind, neglected, streak, goal, score, track, manage, optimise, hydrate, schedule (as a verb to the owner), "task", "reminder", "alert", "oops", "don't forget".

### Numbers, dates and units

- Quantities are a number, a space and the unit: "200 ml", "12 cm". Never "200ml", never "0.2 L".
- Dates are the weekday, then the day and the full month name: "Thursday 16 April". "Today" and "tomorrow" replace the date for those two days only; a late item always gives its date ("Due Monday 13 April").
- Times use 24 hours: "07:40".
- Never a numeric date ("14/04"), an ordinal ("14th") or an abbreviated month.

### Message patterns

- First use (nothing added yet): the next step in one sentence. "Add your first plant and Brindille will tell you each morning what it needs."
- Empty (nothing to do): say the plants are fine and when something is next due. "Nothing needs you today. Gus, Basil and the others are fine until Thursday."
- Success: say what happened, then what comes next. "Lily is added. First care: water, 250 ml, Wednesday 15 April."
- Done: "Done. Basil is set until Thursday 16 April."
- Error: say what is needed, not what the owner did. The field's own label is the subject. "Pick a plant from the list so Brindille knows how to care for it."
- Loading: one calm word group, no spinner text. "Getting your plants."

### Do and don't

| Do | Don't |
| -- | ----- |
| Water, 200 ml | You forgot to water Gus! |
| Due Monday 13 April | 1 day overdue |
| Turn the pot a quarter turn towards the window | Reminder: rotate your Monstera |
| Pinch off the flowering tips | Task completed: pruning |
| Done. Basil is set until Thursday 16 April. | Great job! Streak: 5 days |
| Nothing needs you today. | You have 0 tasks. |
| Add Lily | Submit |
| Where does it live? | Location (required) |
| Free while in beta. Runs in your browser; nothing to install. | Sign up now - limited time offer! |

### Assets

What exists:

- The name "Brindille", always with a capital B.

What does not exist: no logo, no photograph, no illustration, no testimonial, no press mention, no user number, no app-store listing, and no picture of any plant. Nothing of these is drawn, generated, imitated or described as if it were real.

What a screen shows instead:

- Logo: where the landing header needs one, a visible box labelled `[placeholder] logo`, with the name written beside it as text in the hand. No leaf, twig or sprout drawn as a stand-in.
- Photograph or illustration: a visible box labelled `[placeholder] photo` or `[placeholder] illustration` naming what would go there ("a basil plant on a kitchen windowsill"). A plant is otherwise shown by its name only; it never gets an icon as a picture.
- Footer links (contact, legal): written as `[placeholder] Contact` and `[placeholder] Legal`.
- Testimonials, press, user numbers and store badges: left out entirely. A placeholder for them would invite them in (inferred).

Icons are covered under Components.

## Components

Each entry lists the tokens the component takes under this theme and the rules of this brand that apply to it. Colour roles are the resolved roles of the Colors section; type roles are the scale of the Typography section. Shape is the component's default: the theme resolves no shape scale.

### Button

- Variants used: `filled` (default variant) and `text`.
- Colour: the `filled` variant is the screen's one primary action, in leaf green (`primary`). Its state layer takes the token matching the variant (`on-primary` for `filled`).
- Type: `neutral`; the hand is never used for buttons.
- Shape: component default (`shape="rounded"`).
- Rules: one `filled` Button (or the `Fab`) per screen; every other action is `text`. Labels are verbs that name the result.
- Per screen: `landing` has one `filled` Button that starts the app and no second button. `today` has no `filled` Button. `add-plant` has a `text` Button with a back icon labelled "Back to today", and one `filled` Button at the end labelled "Add" followed by the nickname if there is one, else the plant's name; it is never disabled.

### Fab

- Variant: the default, `primary`, in leaf green. Extended.
- Type: `neutral`.
- Shape: component default.
- Rules: one `filled` Button (or the `Fab`) per screen (see Button). On `today` it is an extended `Fab` labelled "Add a plant", fixed at the bottom end of the viewport (see Layout, Screen: today).

### Card

- Variant: `filled`, never `interactive`. `elevated` cards do not appear.
- Colour: a care label sits on a `surface-container` family role. The late item on `today` uses the clay roles (`tertiary-container` with `on-tertiary-container`).
- Type inside a care label: `title-md` for the plant's name and nickname, `label-md` on `on-surface-variant` for where it lives, the hand at `headline-sm` for the instruction, `body-md` for the lateness note.
- Shape: component default.
- Rules: any control inside it is its own Button or Checkbox. At least `p-5` inside a card.

### Checkbox

- Colour: leaf green means "done" for a finished item.
- Type: `neutral`.
- Rules: the control for "done", always with a visible word beside it ("Done" at the end of each care label on `today`).

### Chip

- Use: filter chip (`selected`).
- Type: `neutral`.
- Shape: component default.
- Rules: the control for any choice of three options or fewer, all options visible, exactly one selected (inferred). On `add-plant`: light, pot size and last watered, three chips each; chips wrap to a second line rather than scroll sideways.

### TextField

- Variant: `outlined`, each with a visible label.
- Colour: `error` roles appear only on a field that cannot be accepted, as text under that field (`errorText`).
- Type: `neutral`; the hand is never used for form labels.
- Shape: component default.
- Rules: a choice from a long list is `type="select"`. On `add-plant`: which plant is a `type="select"` over the catalogue; nickname and where it lives are `TextField`, with "optional" in the supporting text of the nickname only.

### Snackbar

- Colour, type and shape: component defaults under this theme.
- Rules: confirms an action in one short sentence. There is no `Snackbar` on `add-plant`.

### Not used

`Badge`, `ProgressIndicator` and counters are not used (inferred: the audience does not enjoy tracking).

### Icons

- Icons: `@udixio/icons-rounded-400`, imported one icon at a time (for example `@udixio/icons-rounded-400/add`).
- An icon is used only inside a Udixio component that takes one (the Fab, a back Button, a TextField). One icon per control, never decorative, never next to a hand line. No emoji as an icon.

## Do's and Don'ts

- Do show the plant's name (and nickname) first, then the instruction; don't open a line with a date or a count.
- Do write lateness as a quiet note ("Due Monday 13 April"); don't write "overdue", "missed" or "late" in a headline.
- Don't add streaks, scores, percentages, progress rings or red counters.
- Don't show a leaf icon, a mascot or a stock photo where material is missing: show `[placeholder]`.
- Don't give a hidden choice (a dropdown) to a three-option question.
