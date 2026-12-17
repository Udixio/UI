# Button

Import: `import { Button } from '@udixio/ui-react'`. A native `<button>` (or a `<a>` when `href` is set) with variants, sizes, icons and a loading state.

## When to use

- Every labelled action: "Ajouter la plante", "Commencer", "Plus tard".
- With `href` for navigation, for example the landing page's "Commencer" link to the app.

## Which variant

- `filled`: the one main action of the screen. Never two filled buttons in view (the same action repeated down a long page is allowed).
- `tonal` or `outlined`: a secondary action next to a filled one ("Plus tard").
- `text`: the lowest emphasis (Retour, Annuler). Never the secondary of a filled button (use tonal or outlined there), and never the only way to do the main thing.
- `elevated` is not used: shadows read as shop-window.

## How this brand customises it

- Labels are verbs in French, sentence case, short: "Ajouter la plante", not "AJOUTER" or "Valider".
- Default size (`medium`); `large` only for the landing's main call to action. Sizes already keep a 48px target.
- No custom radius, colour or motion: keep the default shape morph on press. It is already short and calm.
- Use `loading` while a plant is being saved; the label stays readable.
- An icon only when it clarifies (`iAdd` for adding); never decorative icons on every button.

## What it must keep

- Exactly one of `label` or children; `aria-label` if children have no text.
- A visible focus outline and a 48px target; do not shrink with `className`.
- Disabled is avoided when it hides why: prefer a clear supporting text on the field.
- A link-button keeps its `href`; do not wrap a Button in another link.
