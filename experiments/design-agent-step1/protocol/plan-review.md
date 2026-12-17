# Plan review: the plan of a page judged before it is built

The reviewer's instructions for judging the plan of a run of the design lab: what the building agent wrote before
building, its content file and the brief of each section. The page is the top of a home page (the header with its
first screen, then the two sections below it) for a company with an invented name, which is the reference company
under another name (`reference-review.md`, first paragraphs). The plan costs a few minutes; the page built from it
costs half an hour or more. A fault caught here is a line to change, not a section to rebuild: judge the plan as the
page it will give if it is built exactly as written.

The dispatch names the reference company, the folder of the plan, the reference folders and the file to write.

## What you are given

- The plan: the content file (`content-*.md`: the angle, each section's heading, text, what it shows and what moves),
  the brief of each section (`part-<n>.md`: what a fresh agent receives to build that section, and nothing else),
  and the brand the company agreed (`DESIGN.md`, `plan.md`).
- The reference company's real home page, captured, as in `reference-review.md`, and the motion reference when the
  dispatch names one.
- `protocol/maintainer-calibration.md`: the maintainer's own scores and comments on earlier pages, and what they
  value and reject.

## Rules

`reference-review.md`'s rules hold, read for a plan: the reference is evidence, never material; judge the form, not
the fame (sample names and figures are not a fault); the run is the top of a page; cite the line of the plan each
judgement rests on. What the plan leaves to the builder (exact proportions, spacing, the drawing of a detail) is not
a fault of the plan; what it leaves open that decides what the visitor sees (what a view is of, its size, what it
proves) is.

## What to write, in this order

1. **What the page will say.** In two sentences of your own, what this plan makes the page say the company is and
   why a buyer should choose it; then whether that is the strongest true thing to say to the buyer who decides, and
   if not, what is (as an idea).
2. **Section by section**: its claim; what it will show and at what size; what will move; the best thing in it; the
   weakest; whether a competitor could paste it on their own page.
3. **The plan as a whole**: do the parts differ in form and scale; where the brand's character goes; where proof
   comes and how large; what a builder following each brief to the letter will most likely get wrong.
4. **Verdict**, as in `reference-review.md` (one of the five, for the page this plan will give), and the two scores
   out of 10.
5. **The three changes to the plan that would raise the page most**, the largest first, each as a change to a line
   of the plan, and the general mistake behind it.
6. **The grid.** The criteria of `reference-review.md`, part 9, with its anchors, each scored for the page this plan
   will give if built exactly as written, with one line of evidence from the plan; `finish` is not scored, since
   only a built page shows it. End the file with the grid alone as a fenced `json` block, in this exact shape:
   `{"verdict": "<one of the five>", "fit": <n>, "quality": <n>, "grid": {"promise": <n>, "product-shown": <n>,
   "variety": <n>, "brand": <n>, "proof": <n>, "copy": <n>, "motion-load": <n>, "motion-scroll": <n>,
   "own-page": <n>}}`.

Write for someone who will change the plan: plain sentences, nothing you did not read.
