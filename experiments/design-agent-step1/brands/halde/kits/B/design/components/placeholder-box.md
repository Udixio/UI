# PlaceholderBox (to build)

`import { PlaceholderBox } from './components/PlaceholderBox';`

## What it is
A visible box that stands for an asset the client has not supplied yet (logo, photo, map, testimonial, client logos, phone number, legal link). Props: `label` (what goes here, in French), optional `ratio`.

## In Halde
When to use
- Wherever a screen needs an asset the brief says is missing. The brief forbids inventing a figure, a review or a logo.
- Inline (a phone number, an e-mail) as a text in the shape `[placeholder]`, not a box.
When not to use
- To hide a layout hole: if nothing is expected, leave it out.
Build rules
- A `border-2 border-dashed border-outline` box on `bg-surface-container-low`, centered text in `text-on-surface-variant`.
- The text always begins with `[placeholder]` followed by the label: "[placeholder] Photo des coursiers".
- Keep the real asset's ratio and minimum height (`aspect-*`), so that the layout does not shift when the asset arrives.
- A real `<a href="tel:…">` or `mailto:` is still built around a placeholder value so that it is replaced in one place.
Must keep
- The `[placeholder]` marker in text (not only in an image), so it can be found and replaced.
