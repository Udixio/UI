# Button

Udixio `Button` (`@udixio/ui-react`, stable). Native `<button>`; with `href` it becomes a native link.

## When to use

- A visitor takes an action or goes to a destination: start, contact, copy, send.
- Not for a value that toggles a setting (use Switch) and not for a small icon-only action (use IconButton).

## Variants and hierarchy

- `filled`: the one main action of the view ("Commencer gratuitement"). One per view.
- `tonal`: the secondary action next to a filled one ("Parler à l'équipe commerciale").
- `outlined`: a secondary action on a busy or coloured surface, or in a row of equal choices.
- `text`: the lowest emphasis (a tertiary link such as "Voir les tarifs"). Never the secondary of a filled button.
- `elevated`: only when a button sits on a surface of the same tone and needs to lift; rarely.
- Sizes `xSmall` to `xLarge`: `large` for the hero and closing CTAs, `medium` elsewhere. Every size keeps a 48px target.

## Brand customisation

- Props: `label` or children (never both), `href` for navigation, `icon` with `iconPosition="end"` for forward actions, `loading` while a request runs, `type="submit"` in forms.
- `className` parts: `button`, `label`, `icon`, `stateLayer`, `touchTarget`. Repainting through tokens only; when a filled button is put on a container, set `stateColor` (for example `on-primary-container`) so hover and press keep their contrast.
- Motion: the press morphs the shape by default; tune with `motion={{ timing: 'spring.fast.spatial' }}`, or `shapeFeedback="none"` for a static button.
- Forward links and text buttons use `icon` with `iconPosition="end"` (an arrow): on hover and focus the arrow shifts a few pixels on `spring.fast.spatial`, and does not move under reduced motion.
- Labels are verbs or destinations, French, three words or fewer where possible.

## Keep

- Native semantics, the visible 2px focus outline, `aria-busy` while loading, `aria-current` for the current page (not toggle state) on links.
- A label that matches the visible text; `aria-label` for non-text children.
