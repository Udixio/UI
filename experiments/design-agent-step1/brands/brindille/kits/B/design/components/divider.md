# Divider

Import: `import { Divider } from '@udixio/ui-react'`. A semantic `<hr>` separating groups.

## When to use

- Between two groups of the same list that need to be told apart, for example "Aujourd'hui" and "À venir" on `today`.
- Rarely. Spacing and headings separate better, and a page full of lines feels like a form.

## Which variant

Horizontal by default. `orientation="vertical"` is not used on a phone.

## How this brand customises it

- Always give it spacing: `my-4` between groups, `my-6` on the landing page.
- Never use a divider as a decorative flourish or between each task; cards already separate tasks.
- Colour stays the default outline variant; do not recolour it.
- The className part is `divider`: use it for margins only.

## What it must keep

- It is a native `<hr>` and is announced as a separator; do not place one just for looks, since screen readers will read it.
- It has no margin or length of its own: always set both from the layout.
- It must not be the only cue that separates two groups: a heading names each group.
