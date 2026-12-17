# Hero

Generic, built by the team. The first screen of a page: the promise, the sign-up started on the page, and proof by sight.

## When to use

- Top of the home page and of each product page. Not on legal or documentation pages.

## Structure and hierarchy

- Text on `surface` at the start of the column: one `h1` (`text-display-large` on the home, `text-display-medium` on product pages), at most ten words, a result.
- One lead (`text-body-large`) in two sentences at most, plain, no jargon.
- Sign-up row: an inline TextField (`type="email"`, `autoComplete="email"`, label "Votre e-mail professionnel") and the filled Button "Commencer gratuitement" as its submit; the tonal or outlined Button "Parler à l'équipe commerciale" beside or under them.
- Microcopy under the row in `text-body-small`: "Compte créé en une minute, mode test gratuit et illimité".
- On the home page, one line routes the profiles: "Vous dirigez ? Voir les résultats. Vous développez ? Voir le code." as two text links with end arrows.
- Beside the text, a ProductDemo; the slow brand gradient field sits behind or next to the demo, never behind the text.

## Brand customisation

- The gradient field is the page's only decorative loop (pauses off-screen and under reduced motion).
- The headline enters once, with a short rise; the form and buttons are usable from the first frame.

## Keep

- The headline readable in the first paint (no hidden text waiting for a script).
- The sign-up row reachable without scrolling on a phone; a visible label on the field, an error message in French if the e-mail is invalid.
