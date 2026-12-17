# SiteFooter (team-built)

The closing block of every page: where the site proves it is honest.

## When to use
- Once per page, last in the document, on `bg-surface-container` or `bg-surface-container-low`.

## Structure
- A short statement of who Tamis is: independent, financed by subscriptions only, based in Lyon, servers in France, no cookies.
- Link columns (each a `<nav aria-label>`): Produit, Ressources (documentation, code, status), Entreprise (à propos, contact), Légal.
- The legal row: Mentions légales, Politique de confidentialité, CGV, as plain links; no cookie link, since there is no banner.
- A language switch (FR today, EN within the year) and a link to the source repository.

## Brand customisation
- Text in `text-body-medium text-on-surface-variant`; links underline on hover and focus and are underlined by default inside sentences.
- Columns use `Divider` only between the columns and the legal row.
- No social-media icon grid, no newsletter box, no certification badge that Tamis does not hold.

## Keep
- The statement and the links are real text; counts (clients, uptime) in the footer, if any, come from the same source as the home page proofs.
- The language switch is a list of links with `hreflang` and `lang`; it never reloads silently into another language.
