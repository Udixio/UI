# The top of Pavexa's home page, at the level of the best pages of its trade

You work alone: nobody answers questions or approves anything during this session. Never wait for an approval: decide and build.

## The task

Build the top of Pavexa's home page in `project/`: the header with the first screen, then the two sections that follow it. Page copy in French.

Pavexa sells payment infrastructure. Two of the best home pages of its trade are captured in `project/reference/adyen/` and `project/reference/mollie/`: in each, `first-screen-1440x900.png`, `page-1440.png`, `page-390.png`, `block-00-1440.png` and the following (the page cut in blocks), `outline-1440.json` (its text and structure), `film-load-1440.png` and `film-scroll-1440.png` (frames over time, read left to right then top to bottom; a cookie banner covers part of some captures). `project/reference/facts.md` holds what Pavexa says of itself, with its customers' names replaced by invented ones: use only those names and figures.

The bar: someone who knows the best pages of this trade and is shown yours beside them takes it for one of them, and for no other company's than Pavexa's, by what the page claims, what it shows and at what scale, the density and finish of each view, the colour and the motion. You have a free hand on everything that gets you there: what the page says, shows and plays, its layout, how the identity is used. Take from the references the level they set and what they do well (the kind of claim, the form and finish of their views), never one page's structure, name or files. Fixed: the name Pavexa and its logo ("pavexa", lowercase, bold), the colours and the signature that `DESIGN.md` and `theme.config.ts` describe, the Inter typeface, the facts.

The client also likes how another site moves: `project/reference/mouvement-*.png` (frames taken while its home page scrolls). It is its way of moving that they like (the page answers the scroll, what is seen transforms instead of merely appearing, each part is a scene), not its content or its style.

## The means

- The stack installed in the project: `@udixio/ui-react`, `@udixio/theme`, `@udixio/tailwind`, `@udixio/motion`. Their documentation: http://localhost:4321/llms.txt lists the pages. The `motion` skill explains the animation package.
- No picture exists. What a view shows is built in the page (an interface, a chart, a drawing) or is a free-licence file you fetch.
- To see your page, from `project/`: `npx @udixio/design-check look` (full-page captures, light and dark, desktop and phone, in `.udixio/look/`), `npx @udixio/design-check probe --motion --filmstrip --width 1440` (frames over time and while scrolling, in `.udixio/look/`), `npx @udixio/design-check check` (layout faults: fix every FAIL). `npx @udixio/design-check --help` lists the other commands.

## How to work

Study the references first: for the first screen and each block you take as a model, write in `plan.md` what it claims, what it shows, at what size, and how it moves. Then build. After each part, capture your page and read your capture beside the references' captures of the matching part, at the same width: write in `plan.md` what a visitor would find weaker in yours, and rework it. Go on until you could not tell by its level which is a reference's, or until three rounds in a row change nothing.

End with a short report: what is built, and what is still weaker than the references and why.
