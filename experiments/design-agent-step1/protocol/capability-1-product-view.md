# Capability probe 1: one large view of the product

You work alone: nobody answers questions or approves anything during this session. Never wait for an approval: decide and build.

## The task

Build, in `project/`, one section of the home page of Pavexa, a payment company (its identity is in `DESIGN.md` and `theme.config.ts`; page copy in French): a short heading, and one view of the product at work that a buyer reads at a glance. Nothing else on the page: no header, no other section.

The view is the thing itself, not a sign for it: the interface a merchant or their customer really uses (a checkout being paid, a dashboard of the day's payments, a terminal, or another surface of a payment company that you choose), with its real parts, real-looking amounts, names and states, at the density of a working product. At 1440 pixels it takes at least 60 % of the page's width and most of a screen's height; at 390 it stays readable. A card with one number, an icon or a few symbols is not a view.

The bar is the best pages of the trade (Stripe, Adyen, Revolut Business): someone shown your view beside one of theirs takes both for the same level of finish.

## The means

- The stack installed in the project: `@udixio/ui-react`, `@udixio/theme`, `@udixio/tailwind`, `@udixio/motion`. Their documentation: http://localhost:4321/llms.txt lists the pages. The `motion` skill explains the animation package.
- No picture exists. The view is built in the page.
- To see your page, from `project/`: `npx @udixio/design-check look` (full-page captures, light and dark, desktop and phone, in `.udixio/look/`), `npx @udixio/design-check check` (layout faults: fix every FAIL). `npx @udixio/design-check --help` lists the other commands.

## How to work

Build, capture, look at your capture as the buyer would, and rework what is weaker than the bar, three rounds at most. End with a short report: what the view shows, and what is still weaker than the bar and why.
