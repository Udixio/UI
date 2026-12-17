# Capability probe 2: one section that answers the scroll

You work alone: nobody answers questions or approves anything during this session. Never wait for an approval: decide and build.

## The task

Build, in `project/`, one section of the home page of Pavexa, a payment company (its identity is in `DESIGN.md` and `theme.config.ts`; page copy in French): a scene that the scroll drives. Nothing else on the page but a short block of text above it and one below it, so that the page scrolls into the scene and out of it: no header, no other section.

The scene tells one thing a payment company does, in three or four states that follow one another (for instance a sale paid, checked for fraud, split between sellers, paid out). One large view stays in place while the page scrolls and passes from one state to the next: what is seen transforms (parts move, change size, change content, the background changes), it does not merely appear. Scrolling back undoes it. At every scroll position of the scene, the screen is full and readable; nothing covers anything else. At 390 pixels, and for a visitor who asked for reduced motion, the states are shown one after another without the pin.

The way of moving the client likes is in `project/reference/mouvement-*.png` (frames taken while another site's home page scrolls): its way of moving, not its content or its style.

## The means

- The stack installed in the project: `@udixio/ui-react`, `@udixio/theme`, `@udixio/tailwind`, `@udixio/motion`. Their documentation: http://localhost:4321/llms.txt lists the pages. The `motion` skill explains the animation package.
- No picture exists. What the scene shows is built in the page.
- To see your page, from `project/`: `npx @udixio/design-check probe --motion --filmstrip --width 1440` (frames while scrolling, in `.udixio/look/filmstrip-scroll.png`), `npx @udixio/design-check look` (full-page captures), `npx @udixio/design-check check` (layout faults: fix every FAIL). `npx @udixio/design-check --help` lists the other commands.

## How to work

Build, capture the scroll strip, read it frame by frame as a visitor would, and rework what does not transform or does not read, three rounds at most. End with a short report: what the scene does at each state, and what is still weaker than the reference's way of moving and why.
