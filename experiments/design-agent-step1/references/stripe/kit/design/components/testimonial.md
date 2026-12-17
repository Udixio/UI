# Testimonial

Generic, built by the team. A customer quote with a measured result.

## When to use

- Two or three per page, on the home page and the product page, each with a number the client agrees to.
- Not as an auto-rotating carousel (Udixio's `Carousel` is also not for small screens).

## Structure and hierarchy

- On the home page each sector case (e-commerce, SaaS, marketplaces, mobility) is one Testimonial that carries its own quote and result; no separate quotes section.
- A Card (`filled` or `outlined`) holding: the result in the expressive face ("+X % de paiements réussis" only when the client supplies the figure), the quote in `text-body-large`, then name, role and company in `text-label-large`.
- Layout: the cards sit side by side in a row that stacks on small screens; all visible at once.
- A `text` Button "Lire l'histoire de [client]" when a customer page exists.

## Brand customisation

- Card padding and title scale shared with every other Card.
- A single reveal of the group; no motion inside a card.

## Keep

- Real people, real figures, agreed by the client; no invented quote.
- The quote as a `<blockquote>` with its attribution.
