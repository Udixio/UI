# Capability probe 3: the top of a page, each part asked for as the thing itself

You work alone: nobody answers questions or approves anything during this session. Never wait for an approval: decide and build.

## The task

Build the top of the home page of Pavexa, a payment company, in `project/`: the header with the first screen, then the two sections that follow it. Page copy in French. Its identity is in `DESIGN.md`, `theme.config.ts` and `plan.md` (the colours, the Inter typeface, the logo "pavexa" in lowercase bold, and the signature: read how the user describes it). `project/reference/facts.md` holds what the company says of itself: use only those names and figures.

Three parts, each of a different form:

1. **The first screen.** It says what changes for the buyer, in their words, and shows the product at work at a glance, under the brand's signature. What plays at the load is the product doing its job (a payment being made, a figure moving), not parts arriving.
2. **One large view of the product.** The thing itself, not a sign for it: the interface a merchant or their customer really uses, with its real parts, real-looking amounts, names and states, at the density of a working product. At 1440 pixels it takes at least 60 % of the page's width and most of a screen's height. A card with one number, an icon or a few symbols is not a view.
3. **One scene that the scroll drives.** It tells one thing the company does in three or four states that follow one another. One large view stays in place while the page scrolls and passes from one state to the next: what is seen transforms (parts move, change size, change content, the background changes), it does not merely appear. Scrolling back undoes it. At 390 pixels, and for a visitor who asked for reduced motion, the states are shown one after another without the pin.

No module is repeated to fill the page: the three parts differ in form and scale. The brand's colour and signature are carried through the three parts, not only the top. Reassurance (customers, figures) comes after the buyer has seen what they gain.

The bar is the best pages of the trade (Stripe, Adyen, Revolut Business): someone shown your page beside one of theirs takes both for the same level of finish. The way of moving the client likes is in `project/reference/mouvement-*.png` (frames taken while another site's home page scrolls): its way of moving, not its content or its style.

## The means

- The stack installed in the project: `@udixio/ui-react`, `@udixio/theme`, `@udixio/tailwind`, `@udixio/motion`. Their documentation: http://localhost:4321/llms.txt lists the pages. The `motion` skill explains the animation package.
- No picture exists. What a view shows is built in the page.
- To see your page, from `project/`: `npx @udixio/design-check look` (full-page captures, light and dark, desktop and phone, in `.udixio/look/`), `npx @udixio/design-check probe --motion --filmstrip --width 1440` (frames over time and while scrolling), `npx @udixio/design-check check` (layout faults: fix every FAIL). `npx @udixio/design-check --help` lists the other commands.

## How to work

Build one part at a time. After each, capture it, look at your capture as the buyer would, and rework what is weaker than the bar, two rounds at most per part; then one round on the whole page, at 1440 and at 390, in light and in dark. End with a short report: what each part shows, and what is still weaker than the bar and why.
