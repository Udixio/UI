# Surface: new-delivery

Job: a delivery is entered correctly and priced before the customer hangs up.

## Composition

1. Header band (black): "Halde" at the left, an `outlined` button `Back to the board` at the right.
2. The form is a waybill: eight numbered boxes on `surface-container-lowest`, each with a 1px `outline` border and its number in the monospaced face in its top left corner, in the order the dispatcher asks on the phone: 1 Customer, 2 Pickup, 3 Drop-off, 4 Parcel, 5 Service, 6 Deliver by, 7 Note for the rider, 8 Rider.
3. The price box: the single most prominent thing. The total is set in `text-display-small` in the monospaced face, with the sum written out under it ("€9.00 + €4.00 = €13.00") and the zone and the service named. It is a read-only box, never a field.
4. One `filled` button `Create delivery` under the price box. It is the only `filled` button on the screen.

## Fields

- Customer: two square `Chip`s, `Business account` and `One-off caller`, exactly one selected; the account name or the caller's name and phone follow.
- Parcel, service, zone and rider are rows of square `Chip`s with exactly one selected. The rider row ends with `Unassigned`. A cargo parcel disables the riders who are not on a cargo bike, with the reason beside the row. (inferred)
- Zone is chosen by the dispatcher from the drop-off address; the three chips show the letter and the distance. (inferred)
- Deliver by is a `TextField` that is filled in from the zone, the service and ready from, and stays editable. A label next to it says it is proposed.
- Times are `TextField`s with a time mask, in the monospaced face.
- The note is optional and says so in its label.

## Density

High: one field per line, no helper text unless a field is wrong, all eight boxes visible with the price box at 1440 px without scrolling. (inferred)

## 1440 px and 390 px

- At 1440 px the boxes are two columns (1 to 4, then 5 to 8) and the price box with the button sits in a third column that stays in view.
- At 390 px the boxes are one column in the same order. The price box becomes a bar fixed at the bottom with the total and `Create delivery`. Tab order follows the box numbers.

## Signature

The waybill: numbered, boxed, ruled, with the price as the one big figure, like the total in the corner of a carbon copy.

## Left out

A stepper or wizard, a modal, address autocomplete, a map, a toast, an icon, a field the dispatcher cannot ask the customer for.
