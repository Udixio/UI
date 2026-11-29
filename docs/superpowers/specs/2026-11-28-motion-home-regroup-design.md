# The /motion home and the Animation menu, regrouped: design decisions

Answers to D1 to D7 and J1, J2 of `docs/superpowers/plans/2026-11-28-motion-home-menu-regroup.md`. Revised on 2026-11-29:
D1, D2 and D6 are now those of the plan's "Designer's answers (D1–D7)", which holds every class and the reasons; this
file states each decision once and the plan gives its exact values. Decisions only; the
model spec (`2026-11-28-motion-model-design.md` §6) keeps the blocks' titles, sentences and cards. Copy between quotes is
exact. Everything is Tailwind classes and theme tokens, breakpoints are container queries on `@container/motion-root`,
and nothing here adds an animation: the marks are the existing `data-motion="rise"`.

## D1. Block layout

**The idea:** the question is a tile of its block's grid. A block is one grid, two columns up to 800 px of page and
three from there, in which the head (title, sentence, links) takes a cell beside the cards. No hairline, no left column
of a fixed width, no pairing of blocks, no position shown.

- **Section head:** `h2` "What it does", then the lead "A motion, a trigger, a target; then how to steer it, the tools
  beside it, and the system."; the section is `grid gap-10`, the blocks `grid gap-14` (`gap-10` at `@max-[560px]`).
- **A block** is a `div data-home-block="<id>"` (not a `section`): `grid grid-cols-2 gap-3
@min-[800px]/motion-root:grid-cols-3`. Its title is an `h3 id="home-block-<id>"` in `text-title-large`, its sentence
  `text-body-medium text-on-surface-variant`, `max-w-[62ch]`.
- **Head span:** below 600 px, the full row. From 600 to 799 px, one column when the number of cells (the cards, or 2
  for the sample) is odd, the full row when it is even. From 800 px, one column, or the full row when the cards fill
  whole rows by themselves (`cells % 3 === 0`, block 6/6); never two columns.
- **Cards:** a `ul role="list"` with `contents`, so the cards are cells of the block's grid. Below 600 px the last
  card of an odd count takes the full row.
- **Block 1/6:** from 800 px its head and its sample share one row, the sample on two columns; below, the head then
  the sample.
- **Links:** a `DocLink` under the sentence, with the class of the facts' closing link; its text comes from the data,
  `HomeLink` is `{ slug, label }`.

**What to see at 1280 px:** 1/6 the head and the code beside it; 2/6 and 3/6 the head and two cards, then three; 4/6
the head, its card and a free cell; 5/6 the head and two cards, then two cards and a free cell; 6/6 the head on a row,
then three cards. **At 375 px:** each head on a row, cards two a row, the last of an odd count on the full width.

## D2. Block 1/6's sample

`root/define-sample.ts`, verbatim, the sample of the Presets page (it carries `verb`: a motion without one compiles
today but `data-motion`, the only attach the docs teach, ignores it; step 3/8 removes that line):

```ts
import { defineMotion } from '@udixio/motion';

defineMotion('card-enter', {
  verb: 'appear',
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  timing: 'spring.default.spatial',
});
```

- **Presentation:** the site's static code block, `<Code data-code={sample} data-language="ts" />`, with its copy
  button, no framework tabs, no result, **at the size of the page's other code, 16 px on a 28 px line**
  (`rootCodeSizeClass` of `root/codeStyle.ts`, shared with the principle).
- **The link:** "Browse the presets", to `/motion/presets`.

## D3. Chips in block 6/6

No chip in block 6/6: `chip: false` on `tokens`, `accessibility` and `per-breakpoint`. `defineMotion · timing` is the
last `defineMotion · <word>` chip of the page and the only chip of its row. Chips remain where the function is the
tool: `defineSequence` (4/6), `animateStyle`, `defineValue`, `defineValue · format`, `defineGesture` (5/6).

## D4. Hero wording

- **H1:** "Motion on Material&nbsp;3 tokens, the same in every framework." (a non-breaking space between "Material" and
  "3", as today; same classes).
- **Line under it:** "Define a motion once and attach it by name, to any element. The runtime takes care of
  reduced&nbsp;motion." The clause "and of focus during exits" leaves: the hero names no focus at all, so nothing reads
  as a focus trigger; the Presence and Accessibility pages keep the fact.
- **Caption of the stage:** "The bar grows into the player as a [shared element](/motion/shared-elements). Its cover,
  title and controls enter and leave with [presence](/motion/presence)." Two links, in that order. Play still dips in
  the scene; the caption no longer names it.
- The kicker, the install command, the "No Udixio component needed" line, the Getting started link and the three facts
  are unchanged.

## D5. The principle's preset

`fade`. The four `motion-principle.*` examples import the presets entry (`import '@udixio/motion/presets';`, as
`motion-presets.*` does), define nothing, and attach `fade` by name: `<Motion as="p" key="note" name="fade">`,
`udxMotion="fade"`, `motion('fade')`, `data-motion="fade"`. Same text ("Saved to your library"), same Toggle.

Since no tab shows a definition any more, the principle's sentence changes (add `root/Principle.astro` to Task 4/5's
files): the `h2` stays "One example, four frameworks"; the line under it becomes "The motion has the same name in every
tab; only the lines that attach it speak your framework." Grep the tests for the old sentence.

## D6. The home's metadata

- **`index.astro` `description`:** "@udixio/motion: motion on Material 3 tokens, the same in HTML, React, Angular and
  Svelte. What moves, when, on what, and how to steer it: each answer with a live example and its page."
- **Overview `summary`** (`motion-nav.ts`): "What @udixio/motion does, question by question: what moves, when, on what
  and how to steer it, then the tools and the system."

## D7. The side panel

Ten sections as `Sidebar.tsx` renders them today: **no change to `Navigation.tsx` or `Sidebar.tsx`**, no extra task.
A section costs one small label and one divider; the three one-page sections (Motions, Control, Interactions) add about
three such rows to a panel that already scrolls, and they fill at steps 3/8, 6/8 and 7/8. Folding them into a
neighbour now would show a menu Joël did not validate and be undone three times.

Task 5/5 looks at one thing and reports it, without fixing it: on `/motion/limits` at 1280 x 900, whether the marked
page is inside the panel's visible part on load. If it is not, that is a `Sidebar.tsx` task of its own.

## J1 and J2 (confirmed by the control session)

- **J1.** No "Write your own" and no "The handle" page, menu entry or home link now. "Write your own" ships with step
  3/8 and joins block 1/6's links after "Presets"; "The handle" ships with step 6/8 and becomes block 4/6's link. Both
  only add a `{ slug, label }` to `links`.
- **J2.** The menu labels "On change", "In view", "Scroll" and "Animate now" are those pages' H1 and the head of their
  title; the slugs stay; the `need` stays the subtitle. On the home, block 2/6's cards use the block's own titles
  ("With the scroll" for the Scroll page); the cards of the other blocks keep their `need`.
