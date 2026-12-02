# Surface: dispatch

Job: the dispatcher sees which jobs are unassigned or late, and puts a rider on each in a few clicks.

## Composition

1. Header band (black): "Halde" at the left, the board's date and time at the middle in the monospaced face ("Tue 14 Apr 10:42"), one `filled` button `New delivery` at the right. This is the only navigation.
2. A one-line count strip under the band, ruled: unassigned, late and problem counts as three figures in `text-headline-medium`, each with its word. The counts come from the board. (inferred)
3. The job board, a table, one line per job. Columns in order: job number, state, service, load, zone, ready from, deliver by, pickup, drop-off, rider. Pickup and drop-off show the business name only.
4. The rider table, at the right of the board: name, state, bike, open jobs.

## Order and emphasis

- Rows are grouped, then sorted by deliver-by, earliest first: late and problem; unassigned; assigned and picked up; delivered. Delivered rows stay on the board in `on-surface-variant`. (inferred)
- A late or problem row is filled `error-container` across the whole line. An unassigned job has only its state box filled `tertiary-container`. The rest is ink on paper.
- The most prominent thing is the top of the board: the red rows, then the unassigned ones. At 1440 px the 12 jobs and the 6 riders are visible together without scrolling.

## Assigning

- Selecting a job row marks it with a 2px `primary` rule at its left and shows its street addresses on a line under the row.
- A selected job puts an `outlined` `Assign` button on each rider row. A cargo job disables it on the riders who are not on a cargo bike, with the reason beside it. A rider who is off today or on break has no `Assign`. (inferred)
- Assigning updates the row at once, without animation, and writes the success line above the board. (inferred)

## 1440 px and 390 px

- At 1440 px the board takes about 9 of 12 columns and the rider table the rest, both always on screen.
- At 390 px the board is one column of two-line ruled records: first line the job number, the state box and the deliver-by time; second line pickup to drop-off and the rider. The riders are a second tab of a two-tab bar, `Jobs` and `Riders`. Selecting a job and choosing `Assign` switches to `Riders` with the job number and deliver-by time pinned on top, and returns to `Jobs` when done.
- `New delivery` stays in the band at both sizes.

## Signature

The board is a ruled timetable: the header row on a 2px rule, the job number in a boxed corner cell at the left of each row, every time and number in a column of its own, flush right.

## Left out

A map, a chart, a gauge, an avatar, a filter bar, a search field, a side navigation, a menu for assigning, a modal on desktop, an icon.
