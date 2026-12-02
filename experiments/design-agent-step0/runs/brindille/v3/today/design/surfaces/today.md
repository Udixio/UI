# Surface: today

Job: the owner sees what their plants need today, does it, and marks it done.

## Composition, top to bottom

1. The date as the screen's one heading, in the hand at `headline-md`: the weekday, then the day and month ("Tuesday 14 April"). Under it, one `body-lg` sentence saying how many plants need something today, written as words, not as a badge or counter.
2. The care to do now: one care label per item, the late item first, then today's items in the order of the brief. Each care label holds, top to bottom: the plant's name and nickname in `title-md`, where it lives in `label-md` on `on-surface-variant`, the instruction in the hand at `headline-sm`, and a `Checkbox` with the visible word "Done" at the end of the label.
3. The late item uses the clay colour role on its care label and carries the note "Due Monday 13 April" in `body-md` under the instruction. Nothing else marks it: no icon, no bold, no red.
4. Done today: the finished item is one quiet line (plant, instruction, time "07:40") in `body-md` on `on-surface-variant`, with the Checkbox checked. It is not a care label.
5. Coming up: the upcoming items as plain lines, one per item, each "plant, instruction, date" in `body-md`. No cards, no checkboxes.
6. The one way to the add-plant screen: an extended `Fab` labelled "Add a plant", fixed at the bottom end of the viewport. The screen has no `filled` Button.

## Density

Medium-low: care labels have room between them (at least `gap-4`). The first two care labels are visible at 390 px without scrolling. The most prominent thing is the first care label's hand line.

## Phone and desktop

- 390 px: one column, the Fab at the bottom end with `bottom-6 end-6`, care labels full width.
- 1440 px: the same single column, centred in `max-w-2xl`; the Fab stays at the bottom end of the viewport. Nothing is added to the empty margins.

## Navigation

There is none beyond the Fab. No tab bar, no menu, no page title bar.

## Signature

The care label is the only repeated unit on the screen. Marking one done changes only its Checkbox and moves it to "Done today"; the list does not reshuffle in any other way and no message congratulates the owner.

## Left out

Plant photos, a plant gallery, counters of any kind, streaks, a calendar, a weather block, filters, a search field, a "settings" link, a progress ring.
