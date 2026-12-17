# Switch (Udixio, beta)

An on/off setting with `role="switch"`. It never renders its own label.

## When to use
- The monthly/annual billing choice on the pricing page: off is monthly, on is annual.
- Not to choose among three or more options, and not for an action (use Button).

## Variants and hierarchy
- A single visual form. Place both states in words around it ("Mensuel" before, "Annuel" after) so the choice is read, not guessed; the active word is in `text-on-surface`, the other in `text-on-surface-variant`.
- Next to the "Annuel" word, a Tag states the yearly discount ("−20 %").

## Brand customisation
- Props: `checked` + `onCheckedChange` when the prices depend on it; `defaultChecked` otherwise. The pricing page starts on annual only if the client confirms it; otherwise monthly.
- `className` parts: `switch`, `handle`, `handleContainer`, `icon`, `stateLayer`. Do not add `activeIcon` or `inactiveIcon`: the words carry the meaning.
- Motion: the default thumb slide; nothing added.

## Keep
- `aria-labelledby` pointing at the visible words, or an `aria-label` such as "Facturation annuelle".
- Space and Enter toggle it; the prices it controls update in place and in the same frame.
- The thumb finishes at once under reduced motion; do not rely on its animation to show the change.
