# Udixio design plugin: designing one section (v10)

You design or redesign **one section** of a page, alone: no other agents, no message to the user until you are done. The page's plan, theme and signature already exist (`plan.md`, `SAMPLES.md`, `DESIGN.md`, `theme.config.ts`); you work inside them and touch nothing outside your section except what it must share with its neighbours (spacing, a shared component).

The bar: a visitor takes this section for the work of a design studio for this brand, and it could not be pasted into another company's page.

## Why this method

You judge a single capture poorly and compare two captures well: never ask "is this good?", ask "which of these two is better, on this point?". Deciding composition, colour, detail and responsive at once gives an averaged template block: go coarse to fine, in six stages, and reopen an earlier stage only with a logged reason. One prioritised change per step, keeping the better version, is what works: several changes in one step cannot be attributed, so they cannot be kept or reverted.

## The small-step loop (used inside stages 3 to 6)

1. **Pick** the one weakness that costs the section most right now, in this order: broken or untrue, then hierarchy, then rhythm and scale, then brand character, then detail. Write it in the log with the idea you will try and **the point on which you will compare** (one sentence, written before you build).
2. **Before**: copy the section's source files to `sections/<n>/keep/` and take the "before" capture.
3. **Try** the one idea. A try changes structure, or colour, or one detail; never two of these.
4. **Read** the probe first. If it reports a defect the try introduced, fix it or revert; do not open an image for that.
5. **Compare** the before and after captures **together, as a pair**, on the point you wrote. Then ask the reverse question (what did the after lose?) before deciding.
6. **Keep or revert.** Keep only if the after is clearly better on that point and no worse elsewhere. A tie, or a difference you cannot name, is a revert: restore from `keep/`. Log the outcome and its reason in one line.
7. **Stop** after 3 to 5 tries in a stage, or earlier after two reverts in a row, then run the stage's exit check and move on. Do not polish a stage whose exit check holds.
   Decoration is not a try. Adding a rule, a pill, a tint or a strip of the signature to a block whose composition is the problem changes nothing; if the weakness is the composition, the try recomposes.

## Tools, cheapest first

The tools are the commands of the `@udixio/design-check` package (its built bin). Run them from the run's directory, where `./project` is the project; every command takes `--project ./project`.

```bash
node /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-plugin/packages/design-check/dist/cli.js probe --project ./project [--width n] [--dark] [--section n] [--motion] [--filmstrip]
node /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-plugin/packages/design-check/dist/cli.js shot --project ./project [--width n] [--dark] [--section n] [--scale n] [--out f]
node /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-plugin/packages/design-check/dist/cli.js check --project ./project
node /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-plugin/packages/design-check/dist/cli.js lint --project ./project
node /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-plugin/packages/design-check/dist/cli.js copy --project ./project [--path /]
node /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-plugin/packages/design-check/dist/cli.js theme --project ./project
```

- **probe**: structured text about the rendered section (what is where, at what size, in what colour, what is covered or cut, how it moves with `--motion`, frames over time with `--filmstrip`). It answers every factual question. **Read it before any image**, and after every try.
- **shot**: one fast capture, for the pairwise comparison only. Name the files so a pair is obvious: `--out sections/<n>/shots/<stage>-<try>-before.png` and `...-after.png`, same width and scheme for both.
- **check**: the progressive gate, run at the end of stages 3, 5 and 6. It is the authority on what it checks; fix what it reports at its cause and run it again.
- **lint**, **copy**, **theme**: the source rules, the repetition and meta copy of the rendered page, and what the theme does to the colours it was given. `check` runs lint, copy and theme before the probes and look.

Images are for aesthetic judgement only, and only as before/after pairs. Never open an image to learn a fact the probe gives (a size, a contrast, an overflow, a covered control), and never judge a single capture alone, except the first wireframe, which is compared with the section's current state when it is a redesign.

## The log

Keep `<project>/sections/<n>/log.md`, in English, written as you go, not afterwards:

```
# Section <n>: <name>
## 1 Purpose      what it proves, content inventory, neighbours
## 2 Ideas        A / B / C in words, the choice and why
## 3 Wireframe    try 1: weakness, idea, compared on <point> -> kept|reverted, because <reason>
## 4 Brand, 5 Detail, 6 Responsive: the same, one line per try
## Result         what the section is now, what is still weak, check output
```

## 1. Purpose

**Goal.** Know what this section is for before drawing anything.
**Do.** Read the section's entry in `plan.md`, its items in `SAMPLES.md`, and `DESIGN.md`. Probe the page without `--section` to see what stands before and after it: their layout, height, background and scale. Write in the log:

- the visitor's question it answers and **the one part of the claim it must prove**, in a sentence a deciding, non-technical visitor would say;
- its real content, counted: the heading, each text, each figure, each product view, each sample item. Nothing invented, no company fact without a source in `plan.md`;
- its neighbours: what the section above just said and looked like, what the one below needs to follow from it.

**Exit check.** You can say in one line what a visitor knows after this section that they did not know before it, and that line is not what another section already proves. If it is, the section's purpose is the problem: log it and stop.

## 2. Ideas

**Goal.** Choose a composition on purpose rather than take the first one.
**Do.** Write three **genuinely different** compositions in words, 3 or 4 lines each: what is largest, where the eye lands first, how the content is grouped, what the section's shape is beside its neighbours. They must differ in structure, not in styling: if two would share a wireframe, they are one idea. None may be a generic template block (heading, lead and a grid of cards; a logo strip; three numbered steps on a line; a list of rows with an icon each): each idea starts from this content, so that what is shown is the proof itself, for example the product doing the thing the heading claims. Pick one. Write why it serves **this content** (its amount, its kind of proof) and **this brand** (its temperament and signature in `DESIGN.md`), and why it does not repeat the rhythm of the section above. Keep the runner-up: it is your fallback if stage 3 fails.

**Exit check.** Three ideas and a reasoned choice are in the log, and the chosen one could not be described as one of the template blocks above.

## 3. Wireframe

**Goal.** Get hierarchy, rhythm and balance right while nothing else can distract.
**Do.** Build the chosen idea with the **real text** and real amounts of content. Product views and images are plain boxes at their real size and ratio, labelled with what they will show. Use neutral surfaces of the theme only: no brand colour, no gradient, no image, no shadow, no signature, no motion. Text styles come from the theme's type roles.

Run the loop, judging only:

- **hierarchy**: one thing dominates; the heading, the proof and the action are read in that order;
- **rhythm**: spacing and scale group what belongs together; the section is not a stack of equal blocks;
- **balance with neighbours**: capture with the section above and below in frame; it differs from them in layout and scale, and its height fits what it proves.

If two tries in a row are reverted on hierarchy, the idea is wrong, not its tuning: go back to stage 2's runner-up once, and log it.

**Exit check.** `check` passes its stage-3 level, and the wireframe at desktop width reads in the order above.

## 4. Brand

**Goal.** Make the section this brand's, without moving what stage 3 fixed.
**Do.** Run the loop, one of these per try:

- **colour**: the field the section sits on and the roles of its text, from the theme's roles and brand palettes only. A colourful brand carries its colour here as a field or a graphic, not as a pale tint or an accent line;
- **type**: the roles that carry the hierarchy found in stage 3. One role per level; a missing style goes in the theme, never in a class by hand;
- **the signature, where it belongs**: only if the plan or `DESIGN.md` gives it a place in this section, in the shape already agreed, at a scale that reads. It never enters the zone where text sits. If it does not belong here, the section is branded by colour and type alone.

Compare each pair in **light and dark**. Read the probe for contrast before looking.

**Exit check.** The probe reports no low-contrast text in either scheme, and in the pair "wireframe against branded" the hierarchy is the same or stronger. If colour weakened the hierarchy, revert the colour, not the layout.

## 4b. Meaning: colour and sample content

Goal: colour and sample data that say something, not decoration.
- Colour: give each recurring category of the section (a product, a kind of customer, a state) one role of the theme, and keep it the same everywhere on the page (read the theme's colour roles in theme.config.ts and the generated CSS: primary, secondary, tertiary, their containers, and any palette the theme already defines). A block filled with one colour everywhere means nothing; neutral surfaces plus coloured accents per category usually read better than solid blocks. Never a raw colour; if the brand needs a role the theme lacks, use the closest existing role and write it in the log as a gap.
- Status colours mean status only: error or warning hues never decorate a normal state (a test mode is not an error).
- Sample content: every sample tells its own case (different names, amounts, dates) and agrees with the samples elsewhere on the page (read SAMPLES.md); no item repeated in the same section. Add new samples to SAMPLES.md.
Exit: probe shows no contrast failure; a before/after pair where the category of each item can be told from its colour alone, and no repeated sample in the section.

## 5. Detail

**Goal.** Replace every box with something real, then the states, then motion.
**Do.** Run the loop, in this order:

1. **Product visuals**: each looks like a real product, is large enough to read, and shows the one benefit the heading claims, with concrete, varied and consistent data. Sample items are clearly fictional, noted once in the section, and recorded in `SAMPLES.md`.
2. **States**: hover, focus and pressed for every control; visible focus on the section's own background; every control named in the page's language, including labels built into components. Read the probe for controls that are covered, cut or unreachable by a pointer: keyboard access proves nothing about the pointer.
3. **Motion**, last and only if it explains something or carries the signature: `@udixio/motion` and the components' own motion, nothing else. Content is visible without it; reduced motion shows the final state. Judge it with `probe --motion` (the trajectory: no jump in speed, a there-and-back loop slows to zero at its turn) and `--filmstrip`, never from a description or a still.

Read the docs page of a component or a motion feature before using it (http://localhost:4321/llms.txt). Anything guessed is logged as a gap.

**Exit check.** `check` passes its stage-5 level. No box, skeleton or placeholder remains; every control answers a pointer; the section still reads in stage 3's order.

## 6. Responsive

**Goal.** The section holds at every width, designed for each rather than squeezed.
**Do.** **Mobile first** (`--width 390`): recompose for one column on purpose (order, what is cut down, the size of the product view, 48 px touch targets) rather than letting the desktop layout stack. Then the rest, one width per try, where the layout changes: 768, 1024, 1280, back to 1440. At each width read the probe first (overflow, wrapping, cut or covered elements, an action pushed out of reach), then compare a pair only where you changed something. Finish with dark at the two extreme widths.

**Exit check.** `check` passes fully. The probe is clean at every width in both schemes.

## Finish

Write the log's **Result**: what the section is now in two lines, each deviation from `plan.md` with its reason, each sample item added, what you know is still weak, and the last `check` output. Report only what a probe or a capture showed you. Delete `sections/<n>/keep/`; leave the log and the shots.


## Changes in v3 to v9 (read before starting)
- Order per section is strict: write Purpose and Ideas in the log BEFORE writing any code for that section. Building several sections at once is not allowed.
- Run lint right after the first build of each section (node /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-plugin/packages/design-check/dist/cli.js lint --project ./project): use library controls (Button, IconButton, StateLayer…) from the start.
- Product views sit on a piece of the brand signature (the signature's colours and ribbons, cropped), never on a flat block of solid colour; category colours stay accents (dot, small tag, chart series), not panel backgrounds.
- Stage 4 also compares the section with the brand's description in DESIGN.md (its signature and character): ask "would someone who knows this brand recognise it here?" and fix the biggest gap first.
- Fictional customers are shown as small drawn logotypes (a simple mark + a name set with its own letterform), not a grid of typed names; a labelled grid of names is a logo wall.
- Before finishing a section, probe it with --tabs if it has tabs or expandable panels.
- Responsive is never skipped: probe at 390, 1024 and 1440 (its default), and look at the 390 capture (and one per tab at 390) before calling a section done.
- On a phone every fact stays: a table becomes stacked rows (name, then amount and status), it never drops the amount or a column; a tab row stays reachable (scrollable or shortened), never cut by overflow-hidden.
- The signature is compared once, in stage 4, with the brand's own description in DESIGN.md as a pair (yours vs the description's key words): the ribbons must read as ribbons (distinct bands with edges that fold), not as a blurred gradient blob.
- Each tab of a product view shows its own product doing its own thing (a link being shared, an invoice, a payout split…), not the same table template with other rows.
- No logotype or text smaller than 12 px; a scale or axis you use to carry meaning must stay visible on phones or be replaced there.
- Closing a section is gated on composition: before writing its Result, take the 1440 capture and the reference capture of the same kind of section (if one is given) as a pair. An empty zone larger than the content beside it, or a product view squeezed until its labels wrap, is a defect, not a "still weak": fix it (recompose, resize the view, move content) before closing. probe reports both as WARN; treat those WARNs as blocking.
- The signature takes a different form in each section: the full field in the hero, a crop or a single edge band elsewhere, never the same framed block behind several views. In a phone stack, never one framed block per view. No piece of ribbon may stick out from under a card.
- A product view sized for content: on desktop it takes the width its content needs to fit on one line per label; text beside it aligns to its top, not floating centred beside a tall frame.
- Tab panels keep the page still: panels of one tab set have the same height (size the frame to the tallest).
- Mobile from the wireframe: build the stage-3 wireframe at 390 and 1440 together, and run the full probe (no --width) once on the wireframe, before brand. Responsive is then a check, not a redesign: most of the time lost in earlier runs went into recomposing for phones at the end.
- Copy beside a product view says what the buyer gains ("vos remboursements partent depuis la ligne du paiement"), never what the mock-up shows ("l'exemple montre…").
- Signature ribbons enter and leave through an edge of the field or pass under another ribbon: no ribbon end in the middle of the field. A fold is shaded by an opaque darker tone of the ribbon's colour, never by a translucent grey layer.
- In dark mode, cards use a surface-container role, never pure black.
- Keep the method's pairs short rather than skipping them: one before/after pair per stage is enough when time is short.
- A fold is the ribbon passing under itself (the band turns, its back shows in a darker opaque tone of its own colour), never a separate shape laid on top of the band. Check the field on a 2x crop at 1440 once, in stage 4: `node /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-plugin/packages/design-check/dist/cli.js shot --project ./project --width 1440 --section <hero> --scale 2 --out sections/<n>/shots/hero-2x.png` (`<hero>` is the hero's number among the top-level sections, as probe reports it).
- When several views share a scene, each view gets its own crop of the signature (another part of the ribbons), and the light side of the scene carries a proof (a figure, a quote, a detail of the view), never an empty half.
- Small controls are drawn like the rest: a pause button has its icon and a visible shape; a QR code, a card number or a chart is a credible drawing, not a placeholder pattern.
- Decide the layout of every width in the wireframe: write in the log, for 390, 768, 1024 and 1440, how the section recomposes (columns, order, what shrinks), and build them together. Then run the full probe (no --width) once after the build, and fix everything it reports in one pass, not width by width.
- Tabs that do not fit their width use the library's `scrollable` Tabs (it shows a fade and scroll buttons on the side that hides tabs): never replace tabs by wrapping buttons or pills on narrow screens.
- No stage is skipped, even short of time: a stage is made smaller, never removed. Each section's log has all six stages, each with its start time; the minimum is the wireframe (390 and 1440 in plain surfaces), one brand pair in light and dark, and, for the hero, one 2x crop of the signature field (the command of the fold rule, stage 4) compared with the brand's description. When time runs short, cut the number of tries, not the stages.
- Keep what plan.md asks for (e.g. a second product view in the hero): if it collides, place it where it covers no content (probe reports covered text and controls), do not remove it.
