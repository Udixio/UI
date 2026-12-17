# Tooltip

`import { Tooltip } from '@udixio/ui-react';`

## Library
Tooltips display brief labels or messages. Variants: `plain` and `rich`.
- `title`, `text`, `position`, `trigger`, `openDelay`/`closeDelay`, controlled `open`; `content` overrides everything.
- Long press on touch opens it after 500 ms and keeps it for 1.5 s; one tooltip at a time.
- `role="tooltip"` and `aria-describedby` when open; the surface stays mounted, hidden with `inert`.

## In Halde
When to use
- A short explanation of a term that is not obvious, for a dispatcher who knows the city but not every code: what "Express" does to the delivery time, the cargo limit (80 kg).
- `IconButton` already shows its label as a tooltip: no second one.
When not to use
- Anything the visitor needs to decide (put it in the page). Prices, hours, or the phone number.
- As the only place of a fact: on a phone it needs a long press and is easily missed.
Variant
- `plain`, one line. `rich` only for an explanation with a title and two lines at most.
How this brand customises it
- French, a fact and a figure ("Express : enlevé sous 15 min, délai divisé par deux").
- Keep the default delay; do not animate more.
Must keep
- `aria-describedby` on the trigger, the trigger focusable by keyboard.
