# Button (Udixio, `@udixio/ui-react`)

Triggers an action or, with `href`, navigates (a native `<a>`). `label` or children, never both.

## When to use
- Starting the trial, opening the live demo, sending a form, choosing a plan.
- Not for navigation inside running text (a plain underlined link) and not as a toggle in a form (use Switch).

## Variants and hierarchy
- `filled`: the one main action of a section, always "start the trial". One per section.
- `tonal`: the secondary action next to it (the live demo), or equal choices side by side (plan cards).
- `outlined`: a tertiary action on a surface that already holds a tonal one.
- `text`: lowest emphasis ("Voir les conditions"). Never the secondary of a filled button; use `edgeAligned` when it sits at an edge.
- `elevated` is refused: no shadows.
- A pair of buttons shares one `size` and sits on one row, the filled one first.

## Brand customisation
- Props: `shape="squared"` for every button (a precise, instrument-like corner), `shapeFeedback="none"` (a press changes colour through the state layer and never morphs).
- `size`: `large` for the hero and closing call to action, `medium` everywhere else; every size keeps a 48px target.
- `className` parts: `button`, `label`, `icon`, `stateLayer`, `touchTarget`. Repaint only with theme tokens; when a filled button is recoloured onto a container, set `stateColor` (for example `on-primary-container`) so hover and press stay visible.
- Labels are verbs in French ("Essayer 14 jours gratuitement", "Voir la démo en direct"), never "Cliquez ici", and not capitalised words.
- Motion: no `motion` override; the state layer is the only feedback.

## Keep
- `loading` for a sent form (it keeps the label and sets `aria-busy`); `disabled` links lose their `href`.
- `type` defaults to `button`; set `submit` explicitly in forms.
- An icon is decorative only; the label always says the action.
