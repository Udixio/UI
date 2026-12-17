# IconButton (Udixio, `@udixio/ui-react`)

An action with one unambiguous icon. `label` and `icon` are required: the icon is decorative, the label names the control.

## When to use
- The theme toggle in the header; the copy action of a CodeSnippet.
- Not for the main action of a section (use Button), not for an icon that needs explaining, and not as a link to a page when text fits.

## Variants and hierarchy
- `standard`: the brand's variant, for quiet utilities such as the theme toggle.
- `tonal`: the copy button inside a CodeSnippet, to separate it from the code.
- `filled` and `outlined` are not used: the filled treatment belongs to the trial Button.
- At most two icon buttons per header or snippet.

## Brand customisation
- Props: `shape="squared"` and `shapeFeedback="none"`, like Button; `size="medium"`, which keeps the 48px target.
- Theme toggle: `toggleable`, `pressed` true in dark, `pressedIcon` (moon) over `icon` (sun), a stable `label` ("Thème sombre"); the pressed state is announced by `aria-pressed`, so the label never changes.
- The label is shown as a tooltip by default; keep it for icon-only controls, set `tooltip={false}` only when the surroundings already name the action.
- `stateColor` when classes repaint the control, so hover and press feedback keeps its contrast. `motion` is not overridden.

## Keep
- Native button or link semantics, visible focus, and a label of its own: never an unnamed icon.
- With `href` it becomes a link and ignores toggle state; use `aria-current` for the current destination.
- A disabled icon link loses its destination and leaves the tab order.
