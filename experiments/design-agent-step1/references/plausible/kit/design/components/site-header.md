# SiteHeader (team-built)

The top bar of every page: brand, main links, the trial, the theme toggle.

## When to use
- Once per page, first in the document, with a "Aller au contenu" skip link before it.
- Not as a sticky banner carrying an announcement: no promotional strip.

## Structure
- Left: the wordmark "Tamis" set in the headline typeface, linked to the home page. No logo mark exists yet.
- Centre or right: at most six links (Fonctionnalités, Vie privée, Tarifs, Documentation, Démo, Connexion), in `text-label-large`, current page marked with `aria-current="page"` and a primary underline. Documentation is reachable from every page, here and in the footer.
- Right: a filled Button for the trial (`size="medium"`), and a theme toggle: an IconButton (see its file), toggleable, labelled "Thème sombre".
- On a phone the links collapse into a native `<details>` disclosure whose `<summary>` reads "Menu", opening in flow under the bar; the trial Button stays visible beside it. The Udixio Menu is not used: its `menu` role is for commands, and a list of links is navigation.

## Brand customisation
- Surface: `bg-surface` with a bottom hairline in `border-outline-variant`; not sticky, or sticky without a shadow and without shrinking on scroll.
- The links are native `<a>`; the trial is a Button with `href`. The demo link is a plain link here, since the filled button is already the trial.
- The theme toggle follows the system setting at first and remembers the choice on the device only (no cookie); say so on the privacy page.

## Keep
- One `<nav aria-label="Principale">`; the `<summary>` is a real 48px control with a visible focus.
- Every control is 48px to touch, focus is visible, and labels may grow in English without wrapping badly.
