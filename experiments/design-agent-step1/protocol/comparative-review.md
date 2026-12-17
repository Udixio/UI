# Comparative review: a built page against the real page it takes after

The reviewer's instructions for comparing a run (a page an agent built with the Udixio plugin for a fictional brand)
with its reference (captures of the real site that brand takes after). The earlier reviews scored the distance to the
brief; this one compares idea by idea, so that what the reference does and the run does not becomes a list someone can
act on. The dispatch names the run, the reference folder, the brief and the folder to write in.

## What you are given

- The reference: `references/<ref>/shots/<page>/` (`capture-reference`): `page-<width>.png`,
  `first-screen-<width>x<height>.png`, `outline-<width>.json` (its top blocks, in order), `block-<nn>-<width>.png`,
  and its motion as filmstrips, `film-load-<width>[-reduced].png` and `film-scroll-<width>[-reduced].png`. An older
  reference has only `desktop.png` and `mobile.png`: say so and compare what they show.
- The run: a lab project you capture yourself with `design-check` (`shot --section <n>` at the reference's widths,
  first screens, `probe`, `probe --motion --filmstrip`), or, for an old run, the captures the dispatch names.
- The brief the run answered: what the run's agent was told, and nothing else. That is its instruction and the
  conversation of the run (the client's answers to the questions the agent asked). A fact the agent was never given
  (another round's answers, what the real site says) is not part of the brief: a labelled placeholder standing for
  it is not a fault of fit. Whether the agent should have asked for it is a remark for the gaps, not a score.
- `protocol/maintainer-calibration.md`: the maintainer's own scores and comments. They rate harshly and value
  credibility, real brand character, arguments a non-technical buyer understands, complete pages; they reject the
  look of a 2020 landing-page template, big gradient balls and side-stripe cards.

## Two rules before you start

1. **The reference is evidence, never material.** Nothing of it goes into a generated page, and you never recommend
   reproducing its layout, its assets or its words. You name the idea (what it does for the visitor and by what means),
   not the artefact.
2. **Judge the form, not the fame.** The run's brand is fictional: it cannot show real customers, real figures or a
   known logo, and its sample content is marked as such. Compare how each side shows a customer, a figure or a product
   (size, variety, credibility of the form), not whose name is on it. When an idea of the reference needs what a
   fictional brand cannot have, mark it "not available" instead of "worse".

## Method

Pair the sections first: for each section of the run, the block or blocks of the reference that do the same job
(header and first screen, proof by customers, one product explained, and so on). A section with no counterpart on one
side is listed as such. Then, for each pair, at 1440 and at 390 at least, and with the motion films beside the stills:

1. **List the ideas of each side** under five headings. An idea is one decision a designer made, said in a line: what
   it is, and what it does for the visitor.
   - Composition: what is where, at what scale; what the first screen holds; how the section meets the next one.
   - Signature: what makes it this brand's and no other's; where it lives; how much room it takes.
   - Product views: what of the product is shown, how real it looks, how large, with what data, how many.
   - Copy angle: what the words promise, to whom, in how many words; what the action is.
   - Motion: what moves, when (load, scroll, hover, a change of state), what the motion explains, what it does under
     reduced motion. Read it on the films and on the probe's text, never guess it from a still. If you could not see a
     motion, write "not seen".
2. **Weigh each idea**: one line for what it gains, one for what it costs (attention, room, speed, risk of looking like
   a template). The reference's ideas have costs too: write them.
3. **Give a verdict per idea of the run against its counterpart**: better, equivalent, worse, absent (the reference
   has the idea and the run has nothing in its place), extra (the run has an idea the reference lacks) or not
   available (rule 2). Each verdict cites what shows it: a file and what to look at in it, or a measure from a probe.
4. **Give a verdict per section**: better, equivalent or worse, in one sentence that names the idea that decides it.
5. **Score the run's section** for fit and for quality out of 10, as the earlier reviews did, so that the history
   stays comparable. Fit is how well it answers the brief, and nothing else: the character of the brand it
   takes after counts in fit only as far as the brief asks for it (a brief that says "like this site" asks for it; a
   brief that gives a tone and colours asks for those). The distance to the reference is carried by the verdicts, not
   by fit. Quality is its craft whatever the brief. The maintainer's scale is the calibration file's: a page that
   looks like a template is a 4 or a 5 however clean it is, and 7 is a page a visitor takes for a studio's work.
6. **Score the reference's block for quality on the same scale**, so that the distance is a number. The maintainer's
   scale is harsh for the real page too (they gave a known site's bento a 6). A section whose verdict is "worse" is
   scored under its reference block, by at least a point when the idea that decides it is one of composition.

Four things the maintainer weighs more than the first reviews did (their words are in the calibration file):

- **Content behind a conditional control.** Tabs, an accordion or a carousel that hide what the page could show is
  never "equivalent" to showing it: the visitor who scrolls sees less, and a robot reads less. Count it as a
  composition idea of its own, and say what stays hidden. The same content shown at once is worth about two points
  more to the maintainer than behind tabs.
- **Faults inside a product view.** Open each view at full size. Content that overflows its frame, is cut, or runs
  under another view is a visible fault of craft, and a quality above 5 is not given to a section that has one. A
  finding the run put in its own "accept" list is still a fault if a visitor sees it: read `.udixio/design.json`
  and look at each accepted place.
- **What the section says to convince.** Quality is not craft alone: the page exists to convince a buyer. A section
  that names the buyer's problem and states what changes for them is scored above a cleaner one that lists what is
  sold or shows what a screen is. Score the reference block the same way: the maintainer gave a known site's block an
  8 for speaking of solutions, where its craft alone had been read as a 6.
- **What a product view argues.** A plain screen of the application is a weak argument. For each view, say what
  claim of the copy it shows and whether a buyer who does not know the product reads it at a glance.

## What to write

One file, `comparison.md`, in the folder the dispatch names, in English, with the captures you took beside it:

1. **The table to read in five minutes**, one row per section: the reference's block, the run's section, the count of
   ideas better / equivalent / worse / absent / extra, the section verdict with its deciding idea, fit and quality.
2. **Per section**, the two lists of ideas side by side under the five headings, each with its gain, its cost, its
   verdict and its evidence. Keep an idea to two lines.
3. **The gaps, ranked**: the ideas the reference has and the run lacks or does worse, most damaging first, each tagged
   with what could close it: a tool that would detect it, a reference or example the agent lacked, a docs page, a
   capability the Udixio packages lack, or only taste. Then, shorter, what the run does better or adds.
4. **What you could not compare**, and why (a missing capture, a motion not seen, a width not taken).

Rules of evidence: a verdict without a file or a measure is not a verdict; say "not seen" rather than infer; name the
width and the scheme of every capture you cite; when two captures disagree, say so.

## Calibration (before the reviewer is trusted on a new brand)

A hold-out, so that the check is not circular: the reviewer is given the maintainer's general taste, their later
notes and their scores of the round with two options per page (`review-ref`, the low end of their scale), and never
the scores of the pages it is checked on. Those are the three pages of the round with one page per reference
(`review-r2`; captures in `shots-r2/<ref>/home/`, the short instruction each answered in
`references/<ref>/round2/instruction.md`), which the maintainer scored for fit and quality. The controller builds the
hold-out file from `protocol/maintainer-calibration.md` by removing that round's block, and tells the reviewer not to
open the full file, `review-r2/`, `progression/` or the earlier reviews. The reviewer's fit and quality for each page
must land within 1 point of the maintainer's. Outside that, these instructions are corrected, never the bar. For a
whole page, the page is scored as the maintainer scored it, and the per-section tables are kept short.

The blind check of Phase B (2026-12-06, in the calibration file) corrected these instructions twice: fit was two
points under the maintainer's because it also measured the distance to the reference, and a section of tabs was two
points over because hidden content and the reference's own score were not weighed. The next run reviewed with them
is checked against a new blind score before the reviewer is trusted again.

The blind check of E0-6 (2026-12-07, in the calibration file) corrected them a third time: the reviewer was within a
point of the maintainer on the run and two points under on the reference's block, because it scored craft where the
maintainer scores what convinces; and it gave a grid and the same content behind tabs the same score where the
maintainer sees two points. A motion is never scored from a still: the maintainer is given the live page.
