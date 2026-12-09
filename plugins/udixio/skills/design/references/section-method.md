# Designing one section

You design or redesign **one section**, inside what exists: the content file, `plan.md`, `SAMPLES.md`, `DESIGN.md`, `theme.config.ts`. You touch nothing outside the section except what it shares with its neighbours (spacing, a shared component). The bar: a visitor takes this section for a design studio's work for this brand, and it could not be pasted into another company's page.

**The copy test** is in [copywriting.md](copywriting.md): the wording you build is the content file's (`design/content/<page>.md`), word for word, and each line that argues is checked against the test as it is built and again when the built copy is read (Finish). Wording the user agreed is never changed silently: the rewording or cut you would make is put as a question in the message that closes the section, and in the report.

**What is shown**, judged when the content file is written and when the section is built. What a section shows is the proof of what it says: the thing itself, its steps, its before and after, with what the user gave. Words and lists beside it are support. A section that claims and shows nothing of its claim fails, the first screen included: a visitor believes what they see before what they are told. A **view** is what is shown to prove a claim: a part of the product, a document, a result, a place. On a page that sells, a view takes the form in which a buyer meets the thing, where the claim is lived and not where it is filed afterwards (the lesson, the counter, the message, not the list that records them): the part of a document, of a message, of a place that proves the claim looks like the document, the message, the place. When a view shows what a camera can show (an object, a place, a person, a gesture), it is a photograph or a film: the user's own, or until they give one a free-licence one of the same kind of thing (SKILL.md, Sample content); a picture that would stand for the company's own product, place, people or result has no stand-in (`user-gates.md`, Missing facts). It is never a drawing of yours, which reads as an illustration, not as a company's page; the signature as agreed and icons are not views. You draw only what no camera shows: a measure as a chart, a flow of steps, a relation between ideas, a map; never an object, a device or a place, and a screen sits in a plain frame at most. An interface is built from the page's own components, with the content the user gave or sample content, never drawn as shapes; a capture the user gave is shown as it is, cropped. A screen of an application is the view only when using that screen is what the buyer pays for (a dashboard, an editor): then large enough to be read, cropped to the part that proves the claim (stage 5, Views). The views of a page differ in form and scale, and what the first screen shows is large in it: `views-alike` and `first-screen-view-small` name a page that fails this, and only the user accepts them (SKILL.md, Closing a section); on a screen of a product the panels are its views, and the finding is shown to the user once, with the screen.

## Why this method

You judge a single capture poorly and compare two captures well: never ask "is this good?", ask "which of these two is better, on this point?". Deciding composition, colour, detail and responsive at once gives an averaged template block: go coarse to fine, in six stages, and reopen an earlier stage only with a logged reason. No stage is removed; a stage is made smaller (fewer tries), down to one before/after pair.

## Tools, cheapest first

Commands of `design-check` (SKILL.md, Start), each run alone from the project folder or with `--project <dir>`. `<n>` is the section's number among the page's top-level sections, as `probe` reports it. Every file they write is in the project: `shot --out` is relative to it.

- `probe [--section <n>] [--width <px>] [--dark] [--motion] [--filmstrip]`: text about the rendered section (what is where, at what size and colour, what is covered or cut, how it moves, the contrast of its texts). It answers every factual question: **read it before any image**, and after every try. Use `--width` while working, one width per try (seconds), never two at once. Without it the probe reads every width: the section's exit, `probe --section <n>`, is run once, at stage 6.
- `shot --section <n> --width <px> [--dark] [--tabs] [--scale 2] --out <file>`: one capture, for the pairs. Name the two files of a pair alike (`<stage>-<try>-before.png`, `-after.png`), same width and scheme. `--tabs` gives one capture per tab panel, and then `--out` is a folder, not a file.
- `lint`, right after the first build of the section, then `copy` and `theme` when the copy or the theme changed.
- `check`: the whole gate, once on the whole page, in the page pass (SKILL.md, step 6). Fix what it reports at its cause; run it again only after a rendered change.

Images are for aesthetic judgement only, and only as pairs. Never open an image to learn a fact the probe gives.

## The log

Keep `.udixio/sections/<n>/log.md`, in English, written as you go; shots go in `.udixio/sections/<n>/shots/`.

```
# Section <n>: <name>
## 1 Purpose      what it proves, content inventory, neighbours
## 2 Ideas        A / B / C in words, the choice and why
## 3 Wireframe    the layout at each width; try 1: weakness, idea, compared on <point> -> kept|reverted, because <reason>
## 4 Brand, 5 Detail, 6 Responsive: the same, one line per try
## Result         what the section is now, what is still weak, check output
```

## The small-step loop (stages 3 to 6)

1. **Pick** the one weakness that costs most now: broken or untrue, then hierarchy, then rhythm and scale, then brand character, then detail. Log it with the idea and **the point on which you will compare**, written before you build.
2. **Before**: copy the section's source files to `.udixio/sections/<n>/keep/` and take the "before" capture.
3. **Try** the one idea: structure, or colour, or one detail; never two of these. Decoration is not a try: when the composition is the weakness, the try recomposes.
4. **Read** the probe at the width you changed. A defect the try introduced is fixed or reverted without opening an image.
5. **Compare** before and after **together**, on the point you wrote; then ask what the after lost.
6. **Keep or revert.** Keep only if clearly better on that point and no worse elsewhere. A tie, or a difference you cannot name, is a revert from `keep/`. Log the outcome in one line.
7. **Stop** after 3 to 5 tries in a stage, or after two reverts in a row; run the stage's exit and move on. Do not polish a stage whose exit holds.

## 1. Purpose

Write Purpose and Ideas in the log before any code. Read the section's entry in the content file and in `plan.md`, its items in `SAMPLES.md`, and `DESIGN.md`; probe `--width 1440` without `--section` to see its neighbours. Log:

- the buyer's problem or the visitor's doubt it answers, as the content file names it, and **the one part of the claim it proves**, in a sentence the buyer who decides would say;
- its real content, counted (heading, texts, figures, views, sample items); nothing invented;
- what the section above just said and looked like, and what the one below needs.

**Exit.** One line says what a visitor knows after this section that they did not know before, and no other section already proves it. Otherwise the purpose is the problem: log it and stop.

## 2. Ideas

Write three **genuinely different** compositions in words, 3 or 4 lines each: what is largest, where the eye lands first, how the content is grouped, the section's shape beside its neighbours. Two ideas that would share a wireframe are one idea. None is a generic block (heading, lead and a grid of cards; a logo strip; three numbered steps; rows with an icon each): each starts from this content and from what proves it (What is shown, above). Every idea keeps on the page, without an interaction, what argues (SKILL.md, step 2); where `plan.md` hides it, showing it is a change of form to propose to the user (`user-gates.md`). In a section whose `Motion` line in `plan.md` says `led`, each idea also says what moves and what that explains. Pick one; write why it serves this content and this brand, and why it does not repeat the rhythm of the section above. Keep the runner-up as the fallback.

**Exit.** Three ideas and a reasoned choice are in the log.

## 3. Wireframe

Decide the layout at 390, 768, 1024 and 1440 in the log (columns, order, what shrinks), then build them together, phone and desktop at once, with the **real text** and real amounts of content. Views and images are plain boxes, labelled, at their real size and ratio: a view at the ratio of its crop (stage 5, Views). Neutral surfaces of the theme only: no brand colour, gradient, image, shadow, signature or motion. The one exception is a section marked `led`: its planned motion is built now, on the plain boxes, because it decides the layout (the `motion` skill), and it is read with `probe --motion` before the loop. Text styles are the theme's type roles. Keep everything `plan.md` asks for: what collides is placed elsewhere, never removed.

Probe `--width 1440` and `--width 390`, and fix what they report in one pass. Then the loop, judging only **hierarchy** (one thing dominates; the rest is read in the order the section's purpose needs), **rhythm** (spacing and scale group what belongs together; not a stack of equal blocks) and **balance with the neighbours** (captured with the sections above and below in frame). Two reverts in a row on hierarchy: the idea is wrong, go back to the runner-up once.

**Exit.** The probe at 1440 and at 390 reports no FAIL, and the wireframe reads in that order at 1440 and at 390.

## 4. Brand

The loop, one of these per try, each pair in **light and dark**, the probe's contrast read first:

- **colour**: the field the section sits on and the roles of its text, from the theme's roles and palettes only, at the strength `DESIGN.md` gives the brand. Each recurring category (a product, a kind of customer, a state) keeps one role across the page; status colours mean status only. A role the theme lacks is a gap for the log, never a raw colour;
- **type**: one role per level of the hierarchy; a missing style goes in the theme;
- **the signature**, only where the plan or `DESIGN.md` places it, in the agreed shape, outside the zone where text sits.

Then compare the section with the brand's description in `DESIGN.md`: would someone who knows this brand recognise it here? Fix the biggest gap first.

**Exit.** No low-contrast text in either scheme, and against the wireframe the hierarchy is the same or stronger. If colour weakened it, revert the colour, not the layout.

## 5. Detail

The loop, in this order:

1. **Views**: each is the part that proves the claim beside it, the one `plan.md` holds for this claim, cropped and enlarged to that part, so that a buyer who has never seen it reads it at a glance; never the whole of what it comes from. What surrounds that part is in a view only when it is the claim. Its data is concrete and agrees with the samples elsewhere on the page, and the items of a sample set differ as real ones would, whatever they are (names, marks, amounts, portraits): identical ones read as one placeholder. Nothing in a view overflows its frame, is cut by it or runs under another view and hides content: `text-touching-clip`, `text-touching-box` or a partly `covered-control` is fixed here, never accepted (SKILL.md, The tools decide). Each variant of a view shows its own case. Each picture matches those already on the page (same light, same colours, same kind of crop; the first one sets them), is opened and looked at before use, and is cropped to what proves its claim. New samples go in `SAMPLES.md`.
2. **States**: hover, focus and pressed for every control, each named in the page's language. Read the probe for controls that are covered, cut or out of a pointer's reach. With tabs or panels, capture each with `shot --tabs`.
3. **Motion**, last, in a section not marked `led`: only what its `Motion` line plans, and none of its own when it says `none` (the states of item 2 stay). Follow the `motion` skill: read the docs page of the feature first, and judge with `probe --motion` and `--filmstrip`, never from a description or a still. In a `led` section, finish here the motion built at stage 3.

**Exit.** The probe at each width you changed reports no FAIL. No box or placeholder remains, every control answers a pointer, and the section still reads in stage 3's order.

## 6. Responsive

A check, not a redesign: the widths were designed in stage 3. Run `probe --section <n>` once, in light, at every width; in dark, `probe --section <n> --dark --width <px>` at each width you changed. Compare a pair only at a width you change. Every fact stays at every width: how it reflows was decided in stage 3. Look at the 390 capture, and at one per tab, before closing.

**Exit.** `probe --section <n>` has no FAIL in light at every width, `probe --section <n> --dark --width <px>` has none at each width you changed, no probe reports `text-touching-clip`, `text-touching-box` or a partly `covered-control`, and every WARN kept as a choice is fixed or accepted as Closing says below.

## Finish

Write the log's **Result**, after reading the built copy once more against the copy test: what the section is now in two lines, each deviation from `plan.md` with its reason, each sample added, what is still weak, the last `probe --section <n>` output with the widths it read, the docs gaps. Report only what a probe or a capture showed. Leave `keep/` under `.udixio/sections/<n>/`: it is the section's undo copy, outside the source folders, and the Result names it. Leave the log and the shots beside it.

**Closing.** A section is closed only when its `probe --section <n>` has no FAIL and no `text-touching-clip`, `text-touching-box` or a partly `covered-control`, every WARN kept as a choice (`empty-zone`, `compressed-view`, `tab-height-jump`, a deliberate `truncated-text` or `overlapping-control`) is fixed or accepted, each accepted entry has its reason in `.udixio/design.json` and a capture of that place saved under `.udixio/sections/<n>/shots/` (`shot --section <n> --width <px> --out <file>`; `--tabs` and a folder for tab heights), and its log has a Result. The next section starts only then. The message that closes the section shows the user each capture with its finding and its reason, and each rewording you would make, as a question, and you go on without waiting for an answer; working alone, both are in the report (`user-gates.md`).

## Until the docs say it

Usage knowledge that moves to the documentation; these two lines are deleted when their pages exist.

- In dark, a card sits on a surface-container role above `surface`, never on pure black.
- Tabs that do not fit their width use the component's `scrollable` option, never wrapping buttons or pills.
