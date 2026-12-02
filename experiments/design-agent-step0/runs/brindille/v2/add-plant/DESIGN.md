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
3. The care label, Brindille's signature, appears where the Layout section says.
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
- Figtree (`neutral`) carries everything else. Text that tells the owner what to do is `body-lg` or larger, or is in the hand. The app's `index.html` already loads the typefaces.
- A hand line is at most 6 words and never wraps beyond 2 lines.
- Sentence case everywhere; no all-caps, no italics.

## Layout
- One column. On a 390 px phone the side margin is at least `px-6`; from 768 px the column is centred and no wider than `max-w-2xl` (the landing may use `max-w-5xl` for its three facts).
- Wide margins, one idea per block, at least `gap-8` between blocks, at least `p-5` inside a card. If two blocks compete, remove one.
- Navigation is only what a screen line below names. No tab bar, drawer or top bar of links (inferred).
- `landing`: the header is the `[placeholder] logo` box with the name "Brindille" written beside it as text in the hand, no navigation links, no sign-in link. The hero, the most prominent thing: one `display-sm` hand heading that states the job in at most 6 words, one `body-lg` sentence saying it is free while in beta and runs in the browser with nothing to install, then the one `filled` Button that starts the app; there is no second button.
- `landing`: a single non-interactive care label (the signature) shows the brief's Pothos "Gus" watering as a worked example, directly under the Button on a phone and beside the hero from 1024 px; it is a real care label of the app, not a screenshot or a mock device frame. The three facts are small care labels of the same look (same surface, `headline-sm` hand), each a hand line of at most 6 words then one `body-lg` sentence, no icon, no number, no statistic, the morning list first.
- `landing`: the footer is `[placeholder] Contact` and `[placeholder] Legal` in `label-lg` on `on-surface-variant`, leading nowhere; the Button is the only way into the app: no anchor menu, no sticky bar, no back-to-top control.
- `today`: the one heading is the date in the hand at `headline-md` (weekday, then day and month: "Tuesday 14 April"), then one `body-lg` sentence saying how many plants need something today, written as words, not as a badge or counter. Then one care label per item to do now, the late item first, then today's items in the order of the brief; the care label is the only repeated unit.
- `today`: a care label holds, top to bottom, the plant's name and nickname in `title-md`, where it lives in `label-md` on `on-surface-variant`, the instruction in the hand at `headline-sm`, and a `Checkbox` with the visible word "Done" at the end. The late item uses the clay colour role on its care label and carries the note "Due Monday 13 April" in `body-md` under the instruction; nothing else marks it: no icon, no bold, no red.
- `today`: done today is one quiet line (plant, instruction, time "07:40") in `body-md` on `on-surface-variant` with the Checkbox checked, not a care label; coming up is plain lines "plant, instruction, date" in `body-md`, no cards, no checkboxes. Marking one done changes only its Checkbox and moves it to "Done today"; the list does not reshuffle in any other way and no message congratulates the owner.
- `today`: the one way to the add-plant screen is an extended `Fab` labelled "Add a plant", fixed at the bottom end of the viewport (`bottom-6 end-6` on a phone); the screen has no `filled` Button and no navigation beyond the Fab: no tab bar, no menu, no page title bar.
- `add-plant`: a `text` Button with a back icon labelled "Back to today" at the start of the top, leaving with no confirmation whatever has been typed; then the screen's one heading in the hand at `headline-md`: "Add a plant".
- `add-plant`: the form is one column, one question per block in the order of the brief (which plant, nickname, where it lives, how much light, pot size, when last watered), each with its question in `title-md` and one control under it. Which plant is a `TextField` of `type="select"` over the catalogue; nickname and where it lives are `TextField`, with "optional" in the supporting text of the nickname only. Light, pot size and last watered are three `Chip` choices each, all visible, one selected; pot-size chips show their range: "Small, up to 12 cm", "Medium, 13 to 20 cm", "Large, over 20 cm".
- `add-plant`: the one `filled` Button at the end is labelled "Add" followed by the nickname if there is one, else the plant's name; it is never disabled: a missing plant shows the error text under the select. After it is pressed with a plant chosen, a care label (the signature) appears under it, with no `Snackbar`: it states what Brindille will do for this plant, the plant name and place above in the neutral type, the instruction in the hand ("Water, 250 ml"), the date under it ("Wednesday 15 April"); it is the only place besides the heading that uses the hand.

## Elevation & Depth
Surfaces separate by tone and whitespace. Cards are `filled`; `elevated` cards and `shadow-*` utilities do not appear.

## Motion
Components move as they do by default and nothing else moves. No celebration when an item is done, no counting numbers, no looping or scroll-driven motion, no entrance animation on the landing.

## Voice & Content Strategy
Brindille talks like the shop owner: plain, short, first names for plants, never a reproach. It opens with what to do, never with what went wrong. No exclamation marks, no emoji, no jargon a beginner would need explained.

- The plant's name or the verb comes first; a date, a count or a problem never opens a sentence. Use the nickname when the plant has one ("Gus"), otherwise the plant's name ("Basil"). The name "Brindille" always has a capital B.
- At most one sentence of explanation under an instruction, and at most 16 words in it. A question mark appears only in a form question ("Where does it live?"). Say "you" for the owner; never "the user", never "we".
- Use: plant, water, turn the pot, pinch off, today, tomorrow, due, next, add, done, ready. Avoid: overdue, missed, failed, behind, neglected, streak, goal, score, track, manage, optimise, hydrate, schedule (as a verb to the owner), "task", "reminder", "alert", "oops", "don't forget".
- Quantities are a number, a space and the unit: "200 ml", "12 cm", never "200ml", never "0.2 L"; times use 24 hours: "07:40". Dates are the weekday, then the day and the full month name: "Thursday 16 April"; "today" and "tomorrow" replace the date for those two days only; a late item always gives its date. Never a numeric date ("14/04"), an ordinal ("14th") or an abbreviated month.
- Lateness is a quiet note under the instruction, never a word of its own. Error: say what is needed, not what the owner did, the field's own label being the subject ("Pick a plant from the list so Brindille knows how to care for it."). Done: "Done. Basil is set until Thursday 16 April."

## Components
- `Button`: one `filled` Button (or the `Fab`) per screen; every other action is `text`. Labels are verbs that name the result.
- `Card`: `filled`, never `interactive`; any control inside it is its own Button or Checkbox.
- `Checkbox`: the control for "done", always with a visible word beside it.
- `Chip` (filter): the control for any choice of three options or fewer, all options visible, exactly one selected (inferred).
- `TextField`: `outlined`, each with a visible label; a choice from a long list is `type="select"`.
- `Snackbar`: confirms an action in one short sentence. `Badge`, `ProgressIndicator` and counters are not used (inferred: the audience does not enjoy tracking).
- Icons: from `@udixio/icons-rounded-400`, imported one at a time, used only inside a Udixio component that takes one (the Fab, a back Button, a TextField); one per control, never decorative, never next to a hand line, no emoji as an icon.

## Do's and Don'ts
- Do show the plant's name (and nickname) first, then the instruction; don't open a line with a date or a count.
- Do write lateness as a quiet note ("Due Monday 13 April"); don't write "overdue", "missed" or "late" in a headline.
- Don't add streaks, scores, percentages, progress rings or red counters.
- Don't show a leaf icon, a mascot or a stock photo where material is missing: show `[placeholder]`. Where a photograph or illustration would go, a visible box labelled `[placeholder] photo` or `[placeholder] illustration` names what would go there; a plant is otherwise shown by its name only and never gets an icon as a picture; no leaf, twig or sprout is drawn as a stand-in for the logo. No logo, photograph, illustration, testimonial, press mention, user number, app-store listing or picture of any plant exists: none is drawn, generated, imitated or described as if it were real, and testimonials, press, user numbers and store badges are left out entirely (inferred).
- Don't give a hidden choice (a dropdown) to a three-option question.

<!--
Message patterns
Do and don't
Density
Phone and desktop
Left out
-->
