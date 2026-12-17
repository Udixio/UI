# Divider

`import { Divider } from '@udixio/ui-react';`

## Library
Dividers are thin lines that group content in lists or other containers.
- Renders a native `<hr>`, with its implicit `separator` role; `orientation="vertical"` sets `aria-orientation`.
- No margin or length of its own: size and space it with utility classes.
- Purely decorative, yet always announced as a separator (no `aria-hidden` escape).

## In Halde
When to use
- Between rows of a list or a board, and between two sections of a form or a page, in place of shadows or boxes.
- Vertically, between the facts of a line ("H-2291 | Express | Zone A") only when the line is too dense without it.
When not to use
- Between every two lines of a paragraph, or around every field of a form (use spacing).
- Do not stack a divider and a border.
How this brand customises it
- Horizontal, full width of its container, with `my-2` or `my-4` as spacing. Do not recolour it.
- In a table built from a real `<table>`, use the row border instead of a `Divider` between `<tr>`: an `<hr>` cannot sit there.
Must keep
- The `<hr>` semantics. Do not use a divider as a pure margin.
