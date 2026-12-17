# Card

Import: `import { Card } from '@udixio/ui-react'`. A container for content and actions about one subject. It owns the surface only: padding, type and layout are ours.

## When to use

- A task (checkbox, title, place, state), a plant, a step of the "how it works" list, a landing block.
- To group what belongs together, never to wrap a single line of text for decoration.

## Which variant

- `filled`: the default in this product. A soft tinted surface on the cream page, with no border and no shadow.
- `outlined`: a quiet alternative for a form block that sits on a filled area.
- `elevated` is not used: shadows feel like a boutique shelf.

## How this brand customises it

- Padding `p-4` on a phone, never less; content in a single column inside.
- Titles are `text-title-medium`, details `text-body-medium text-on-surface-variant`.
- Gap between cards `gap-2` in a list, `gap-4` between groups.
- A done task keeps its card and place; only its text turns `on-surface-variant`.
- Use the `className` parts (`card`, `stateLayer`) only to add spacing or width, never colours or radius.

## What it must keep

- A card that holds a Checkbox, a Button or a link is not `interactive`: it stays a plain container.
- An `interactive` card or one with `href` is a single target: no nested control, meaningful text inside.
- No built-in header or actions slots: compose them with plain markup and other components.
- Contrast stays correct on filled surfaces: use `text-on-surface`, never a lighter grey.
