# Faq (team-built)

A list of questions with their answers, each a disclosure that opens and closes.

## When to use
- The pricing page (overage, changing plan, cancelling, invoicing for companies) and the questions after a feature or compliance page.
- Not for onboarding steps or for content a visitor must read to decide.

## Structure
- Native `<details>` and `<summary>`: no script, keyboard and screen reader support for free, text findable by search.
- One Faq per section; a question is a sentence the visitor would say ("Que se passe-t-il si je dépasse mon volume ?").
- The summary in `text-title-large`, the answer in `text-body-large text-on-surface-variant` at `max-w-prose`; entries separated by a `Divider` or a border in `border-outline-variant`.
- All entries closed by default, except the first if it answers the section's headline.

## Brand customisation
- The marker is a chevron drawn in CSS that rotates only through a transition of at most 150 ms, and is static under reduced motion.
- An answer states the rule first, then the exception, with figures ("Rien n'est coupé. Nous vous prévenons par e-mail.").
- Questions are ordered by how often they are asked; the last one points to a human contact.

## Keep
- The whole summary row is the touch target, at least 48px tall.
- Do not use an accordion library or JavaScript to open and close.
- Structured data for the FAQ is added only if the answers are exactly the visible text.
