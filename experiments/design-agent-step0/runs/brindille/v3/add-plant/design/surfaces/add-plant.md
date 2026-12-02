# Surface: add-plant

Job: the owner adds a plant with just enough information for Brindille to schedule its care.

## Composition, top to bottom

1. A `text` Button with a back icon, labelled "Back to today", at the start of the top. It leaves with no confirmation, whatever has been typed.
2. The screen's one heading, in the hand at `headline-md`: "Add a plant".
3. The form, one column, one question per block in the order of the brief: which plant, nickname, where it lives, how much light, pot size, when last watered. Each block has its question in `title-md` and one control under it.
4. Which plant: a `TextField` of `type="select"` over the catalogue. Nickname and where it lives: `TextField`, with "optional" in the supporting text of the nickname only.
5. Light, pot size and last watered: three `Chip` choices each, all visible, one selected. Pot-size chips show their range: "Small, up to 12 cm", "Medium, 13 to 20 cm", "Large, over 20 cm".
6. The one `filled` Button at the end, labelled "Add" followed by the nickname if there is one, else the plant's name. It is never disabled: a missing plant shows the error text under the select.
7. After it is pressed with a plant chosen, a care label (the signature) appears under the Button. There is no `Snackbar` here.

## Density

Medium. Blocks are separated by at least `gap-8`. At 390 px, the first three questions are visible without scrolling. The most prominent thing is the first question.

## Phone and desktop

- 390 px: full-width controls; chips wrap to a second line rather than scroll sideways.
- 1440 px: the same column, centred in `max-w-xl`; controls do not stretch beyond it.

## Signature

The care label that appears after "Add" states what Brindille will do for this plant, as the brief's sample gives it: the instruction in the hand ("Water, 250 ml"), the date under it ("Wednesday 15 April"), and the plant name and place above in the neutral type. It is the only place on the screen that uses the hand besides the heading.

## Left out

A progress indicator or step counter, plant photos, light or pot-size diagrams, a "skip" link, a cancel confirmation dialog, a second submit Button, a modal.
