# IconButton

Udixio `IconButton` (stable). A single-icon action with a required accessible `label`.

## When to use

- A compact, universally understood action: copy code, close, open menu, switch theme.
- Not for a primary call to action (use Button) and not when the icon is not obvious: use a labelled Button.

## Variants and hierarchy

- `standard`: the default, lowest emphasis (toolbars, code-block actions).
- `tonal`: a quiet emphasised toggle (for example the dark-mode switch).
- `filled`: rare; one main icon action in a dense interface, never next to a filled Button.
- `outlined`: an icon action on a busy surface.
- `toggleable` with `pressed` / `pressedIcon` for on-off icons.

## Brand customisation

- Props: `label` (also shown as the tooltip), `icon` (from `@udixio/icons-rounded-400`), `size`, `tooltip` (override or disable), `onPressedChange`.
- `className` parts: `iconButton`, `icon`, `stateLayer`, `touchTarget`; `stateColor` when repainted.
- Motion: press morph by default; `motion={{ timing: 'spring.fast.spatial' }}` to tune.

## Keep

- The required `label`: it is the accessible name.
- The 48px target even for small visuals, and the visible focus outline.
- Navigation icon links use `aria-current`, not pressed state.
