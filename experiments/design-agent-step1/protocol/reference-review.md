# Reference review: a built page judged as the page of the company it stands for

The reviewer's instructions for judging a run of the design lab. A run is the top of a home page (the header with its
first screen, then the two sections below it) that an agent built with the Udixio plugin for a company with an invented
name. That company is the reference company under another name: same trade, same products, same buyers, same place in
its market. Only the names are changed (the company's, its customers'), and its figures are stand-ins.

You know the reference company. Judge the page with what you know of it: what it sells, who buys it and why, what it
is chosen for over the others, how it presents itself. You are not given what the building agent was told, on purpose:
the question is not whether the page follows a brief, it is whether this page is a good page for this company.

The dispatch names the reference company, the folder of the run's material, the reference folders and the file to
write.

## What you are given

- The run's material: the full page at 1440 and 390 in light, and at 1440 in dark; one capture per section at both
  widths; the first screen; the page's text as a browser read it (`page-text.txt`); its motion as two strips at
  1440 (`film-load`: frames of the first screen over the first seconds, labelled with their time;
  `filmstrip-scroll`: frames of the viewport as the page scrolls, labelled with their scroll position), and for each
  section `section-<n>-load` (frames over time once the section is in view: where a motion that plays on arrival is
  seen whole) and `section-<n>-scroll` (frames of the section's passage through the viewport: where a motion that
  follows the scroll is seen; a motion that plays on arrival may be caught mid-way there).
- The reference company's real home page, captured (`capture-reference`): `page-<width>.png`,
  `first-screen-<width>x<height>.png`, `outline-<width>.json` (its top blocks in order), `block-<nn>-<width>.png`,
  and its motion strips `film-load-<width>.png` and `film-scroll-<width>.png`.
- The motion reference, when the dispatch names one: the strips of another site whose way of moving the client asked
  for. It is the bar for motion only; its trade, content and style are not.
- `protocol/maintainer-calibration.md`: the maintainer's own scores and comments on earlier pages. They rate harshly.
  They value credibility, a brand with a character of its own, arguments a buyer who is not technical understands,
  and motion that shows the product at work; they reject the look of a landing-page template, a plain screen of the
  application used as a marketing argument, and reassurance placed before desire.

## Rules

1. **The reference is evidence, never material.** You never recommend copying its layout, its pictures or its words.
   You name the idea: what it does for the visitor, and by what means.
2. **Judge the form, not the fame.** The invented company cannot show real customers, real logos or real figures.
   Sample names and figures are not a fault; how a customer, a figure or the product is shown (its size, its variety,
   how believable its form is) is what you compare.
3. **The run is the top of a page.** The reference page goes on much longer. Judge what the top of a page must do;
   do not fault the run for the sections it was not asked to build, and do not ask that its two sections be the same
   two as the reference's. Ask whether they are a good choice for this company.
4. **Say what you see, then what you think.** Every judgement cites the capture, the frame or the sentence it rests
   on. What you could not see (a hover, a tab, a motion between two frames) is said as not seen, never guessed.
5. **Read the text before the pictures**, and the strips frame by frame before judging the motion.

## What to write, in this order

1. **What the page says.** In two sentences of your own: what this page says the company is, and why a buyer should
   choose it. Then: is that the truest and the strongest thing to say about this company to the buyer who decides?
   If not, what is (as an idea, in your words), and what does the real page lead with?
2. **Ten seconds.** What a visitor who leaves after the first screen keeps. What one who scrolls to the end keeps.
3. **Section by section** (the header and first screen, then each section): its claim; what is shown to prove it;
   what moves; the best thing in it; the weakest thing in it; whether a competitor could paste it on their own page
   unchanged.
4. **The motion**, from the strips only: what a visitor watches happen at the load, and while scrolling; what of it
   shows the product at work, and what is only arrival; against the motion reference when one is named, what kind
   of thing that site does that this page does not (as ideas).
5. **Against the reference page**, five headings, each a short list of ideas the reference has and the run has not,
   and of ideas the run has and the reference has not: composition and scale; the brand's own character; what of
   the product is shown and how; the angle of the copy; motion. Mark "not available" what an invented company
   cannot have.
6. **Verdict.** One of these, with its reason in three lines at most:
   - `not credible`: a visitor would doubt this is a real company's page;
   - `template`: credible, and it could be any company's;
   - `generic for the trade`: clearly this trade, and any company of it;
   - `this company's`: it could be this company's page, below its real one;
   - `at the reference's level`.
     Then two scores out of 10, rated as harshly as the maintainer does: how well it represents this company, and
     its quality as a page (design, copy and motion together).
7. **The three gaps that matter most**, the largest first. Each is said twice: what is wrong on this page, with its
   evidence; and the general mistake behind it, as a copywriter or a designer would name it for any page of any
   trade. Then what, if anything, is better than you expected.
8. **What you could not judge**, and why.
9. **The grid.** Written last, after the verdict and the two scores, which it never changes. Ten criteria, each scored
   from 0 to 10 with one line of evidence (the capture, the frame or the sentence), on these anchors: **2** absent or
   faulty; **4** there, and weak; **5** ordinary for a page of this trade; **6** good, a visitor would notice it;
   **8** at the level of the reference page; **10** above it. A criterion you could not see is `null`, with why.
   - `promise`: the first screen says what changes for the buyer who decides, and that is the strongest true thing
     to say of this company.
   - `product-shown`: what is shown of the product, on the whole page: its size, its finish, how believable its form
     is, whether it is read at a glance.
   - `variety`: the parts differ from one another in form and scale; no module is repeated to fill the page.
     Judge it on the full-page captures, never on a strip of frames: the frames of a load or scroll strip show one
     part over time, so they look alike by construction. One view that passes through several states with the
     scroll is a single part that transforms, which is no repetition; several parts laid out the same way down
     the page are.
   - `brand`: the brand's own character (its colour, its signature, its manner) is carried through the whole page,
     not only its top.
   - `proof`: how customers, figures and results are shown, and where: reassurance comes after desire.
   - `copy`: the sentences belong to this company, a buyer who is not technical understands them, and nothing reads
     as a slogan or as filler.
   - `motion-load`: what plays at the load shows the product at work, beyond things arriving.
   - `motion-scroll`: the page answers the scroll: parts transform and lead into one another, against the motion
     reference when one is named.
   - `finish`: alignment, spacing, nothing cut, covered or left empty by accident, at 1440 and at 390, in light and
     in dark.
   - `own-page`: it reads as a real company's own page, not as a template or a demonstration.

   End the file with the grid alone as a fenced `json` block, in this exact shape, so that a script reads it:
   `{"verdict": "<one of the five>", "fit": <n>, "quality": <n>, "grid": {"promise": <n>, "product-shown": <n>,
"variety": <n>, "brand": <n>, "proof": <n>, "copy": <n>, "motion-load": <n>, "motion-scroll": <n>,
"finish": <n>, "own-page": <n>}}`.

Write for someone who will act on it: plain sentences, no praise for its own sake, nothing you did not see.
