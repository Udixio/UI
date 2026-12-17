# ConsentBanner

Generic, built by the team. The RGPD consent request.

## When to use

- On first visit only, until a choice is stored. The site uses privacy-friendly audience measurement and no chat tool.

## Structure and hierarchy

- A non-blocking panel at the bottom: one sentence, two equal Buttons ("Tout accepter" and "Tout refuser", same variant, same size), and a text Button "Personnaliser" that opens a SideSheet with Switches per category.
- Refusing is as easy as accepting; there is no cookie wall.

## Brand customisation

- Surface `inverse-surface` or `surface-container-high` from the theme; enters once with a short fade, no bounce.
- The choice can be reopened from the footer.

## Keep

- Focus handling: the banner does not trap focus and does not hide the content behind it.
- No script runs before a choice when it needs consent.
