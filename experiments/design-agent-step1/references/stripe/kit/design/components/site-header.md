# SiteHeader

Generic, built by the team. The sticky top bar: logo, products panel, links, and the actions.

## When to use

- Once per page, at the top. Not a second bar below it.

## Structure and hierarchy

- Left: the wordmark linking home. Centre: "Produits" (a wide products panel, see menu.md), "Tarifs", "Développeurs", "Clients", "Entreprise".
- Right, in this order: "Se connecter" (text Button), "Parler à l'équipe commerciale" (text Button with an end arrow icon), then "Commencer gratuitement" (filled Button, `medium`). The sales path is always one click away on desktop.
- The filled header button is the same main action as the page's; it is the only allowed repeat of the filled button.
- Mobile: an IconButton (`label="Menu"`) opens a modal SideSheet holding the same links and both actions; the filled Button stays visible in the bar.
- `aria-current="page"` marks the current link.

## Brand customisation

- Surface `bg-surface` at the top; once scrolled, add a thin `outline-variant` bottom border, never a shadow or a colour change.
- The end arrow of the sales link follows the arrow microinteraction (button.md).
- No motion on scroll except the border appearing; the bar never hides or shrinks.

## Keep

- A skip link to the main content, keyboard-operable menus, 48px targets, a name for the nav landmark.
