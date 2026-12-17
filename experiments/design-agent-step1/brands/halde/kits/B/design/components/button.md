# Button

`import { Button } from '@udixio/ui-react';`

## Library
Buttons prompt most actions. Variants: `filled`, `elevated`, `tonal`, `outlined`, `text`. Provide exactly one of `label` or children.
- Renders a native `<button>` (`type="button"` by default) or, with `href`, a native `<a>`.
- `toggleable` + `pressed`/`onPressedChange` for toggles; `loading` blocks the action and sets `aria-busy`.
- Keeps a 48px target and a visible focus outline. Non-text children need `aria-label`.
- A disabled or loading link loses its `href` and its tab stop.

## In Halde
When to use
- `filled`: the one main action of a view. "Appeler le standard", "Enregistrer la course". Never two filled buttons side by side.
- `tonal` or `outlined`: a secondary action next to a filled one ("Demander un compte" beside "Appeler"). `tonal` when it is the likely second choice, `outlined` when it is only an alternative.
- `text`: the lowest emphasis, alone (cancel, "Voir les tarifs"). Never as the secondary of a filled one.
- The phone number is a `Button` with `href="tel:…"`, never a bare number in a sentence. Placeholder number: `tel:[placeholder]` and label "Appeler le standard".
When not to use
- `elevated` (shadow) is refused. Navigation inside the page is a text link or `text` button, not a filled one.
How this brand customises it
- Defaults only: `size="medium"`, `shape="rounded"`. The label is a verb in French, 1 to 3 words, no exclamation mark.
- `loading` while a delivery is being saved; the label stays the same.
- Motion: keep the default shape feedback (`morph`); do not tune `motion`.
Must keep
- An accessible name that matches the visible text, the 48px target, the focus outline.
