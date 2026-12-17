# Menu

Udixio `Menu` family (`@udixio/ui-react`, beta): `Menu`, `MenuGroup`, `MenuHeadline`, `MenuItem`, `MenuSubmenu`, `ContextMenu`.

## When to use

- The products panel of the header, a language list, a short list of actions.
- Not for choosing between views (use Tabs) and not for form options with search (use TextField `type="select"`).

## Variants and hierarchy

- `purpose="actions"` (default) for commands and links; `purpose="selection"` for a list of options (listbox).
- `variant="standard"` (neutral surface, the default) for navigation; `vibrant` only for a contextual menu that must stand out.
- `MenuGroup label="..."` names a group; a `MenuHeadline` goes inside its group. `MenuItem href` makes a native link.

## Brand customisation

- Products panel: wide, in four groups (Encaisser, Facturer, Verser, Protéger). Each `MenuItem` has the product name in `text-title-medium` and a one-line result in `text-body-small text-on-surface-variant` (passed as children), plus `leadingIcon`. The flagship "Paiement en ligne" comes first. Room at the end for the developer links (Documentation, Référence de l'API, Bibliothèques) and the sales link.
- `className` part: `menu` (and `MenuItem` parts such as `trailingIcon`). Menu has no open state: place it in a popup positioned with Udixio `AnchorPositioner`, and set `initialFocus`.
- Open and close with the `default` effects spring; nothing else moves.

## Keep

- `accessibleLabel` on every Menu; Arrow, Home, End and type-ahead navigation; Escape closes and returns focus to the trigger.
- A panel that is readable and complete in a single column on small screens (it moves into the SideSheet there).
