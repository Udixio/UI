# Badge (Udixio, beta)

A notification dot or a count anchored on an icon. Not a text label.

## When to use
- Only on an icon that marks something to read (a new item in a navigation entry), if the site ever has such a place.
- Not for "−20 %", "Nouveau" or "Auto-hébergé": use the Tag component. The marketing site has no notification, so it normally uses no Badge.

## Variants and hierarchy
- No `label` renders the small dot; any `label` renders the large pill. The variant follows from the content; a small badge with a count cannot be expressed.
- `max` caps a count ("99+"). Material allows four characters including the plus.

## Brand customisation
- Wrap the icon itself, not an icon button: anchoring to a large touch target pushes the badge away from the icon.
- Always give `description` the meaning ("3 nouveaux articles"), never the bare number; without it the badge is hidden from assistive technology.
- Show and hide with `visible`, not by unmounting, so it can animate out; `motion.timing` can take the `spring.fast.effects` token.

## Keep
- It cannot mark an arbitrary element elsewhere on the page: it is positioned against its own wrapper.
- Never use colour alone to carry the meaning: the `description` carries it.
