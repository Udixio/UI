# DataTable (to build)

`import { DataTable } from './components/DataTable';` (a real `<table>` with column definitions and rows)

## What it is
A table for lists of records read by scanning columns: the day's deliveries, the couriers, the price grid. Props: `columns` (key, French header, `align`, `numeric`), `rows`, `rowKey`, optional `onRowActivate`.

## In Halde
When to use
- The deliveries board and the couriers list on a computer; the price grid on the landing page (zone, distance, delay, price).
When not to use
- Fewer than three columns, or a short list of prose (use `Card` or plain text). Layout.
Build rules
- Semantic `<table>`, `<th scope="col">`, a `<caption>` (visually hidden if a heading names it). Header: `text-label-large text-on-surface-variant`, sticky on the board.
- Rows separated by a `border-b border-outline-variant` line; no zebra stripes, no shadows, no cell borders.
- Numeric columns (times, amounts, delivery numbers) right-aligned or in a fixed column, `tabular-nums`.
- The state column holds `StatusTag`; rows needing a person come first, then by deadline ("à livrer avant"); delivered rows go last and read in `text-on-surface-variant`.
- The row's action is a `Button` (`tonal`) or an `IconButton` in the last column; a row is not a link.
- On a phone, each row becomes a stacked block with the same order of facts; the table never scrolls sideways.
Must keep
- Header cells tied to their columns, the sort order stated in text, keyboard focus on every action.
