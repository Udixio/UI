# Content plan review: what a content file decides, judged before anything is built

The reviewer's instructions for judging the content file of a run of the design lab: the page's angle, each
section's heading, text, actions and what it shows, in order. The company has an invented name and is the reference
company under another name. The content file is the end of the first three steps (understand, write, order): no
brand, no layout, no motion has been decided yet. Judge only what this file decides. Everything a later step decides
is out of scope, and its absence is never a fault.

## In scope, and out of scope

In scope, because the content file decides it:

- what the page promises, and to whom;
- which sections there are, in which order, and what each one tells that the others do not;
- which facts are used as proof, and where each doubt is answered;
- the words: headings, text, action labels, links;
- what each section shows as content: what a view is of, which sample rows, names, amounts and captions it holds,
  which one is set large.

Out of scope, because a later step decides it, and judged only on a built page: colours and the brand's system, type,
the drawing and staging of a view, proportions and spacing, the signature, and all motion. A line about these in the
file is neither credit nor fault. Do not lower a score because the page "will look generic": judge whether what it
says and shows is generic.

## Rules

- The reference company's real home page is evidence of what a strong page for this trade says and proves, never a
  template. The order of the reference is not the standard: the maintainer's chosen order is desire first, then
  reassurance. A doubt is judged answered when it is answered where it arises (a line beside the action it would
  hold back, pointing to where the full answer is), not when it sits where the reference put it.
- Judge the form, not the fame: sample names and figures given by the client are not a fault.
- Cite the line of the content file each judgement rests on (`C:<line>`), and, when the conversation is given, the
  answer of the client it uses (`V:<line>`).

## What to write, in this order

1. **What the page will say.** In two sentences of your own: what the page says the company is and why a visitor
   should choose it. Then whether that is the strongest true thing the client's facts allow, and if not, what is.
2. **Section by section**: its one message; what it shows as content; the facts it uses; the best line; the weakest;
   whether a competitor could paste its words on their own page.
3. **The file as a whole**: does each section tell something new; does the order follow the visitor's way to the
   goal; are the strongest facts used and given room; what is missing that the client's facts could have given.
4. **Verdict**: one of `weak`, `ordinary`, `generic for the trade`, `good`, `excellent`, for the content this file
   will give, and the two scores out of 10: `fit` (right for this company and its visitor) and `quality` (as
   writing and argument).
5. **The three changes to the file that would raise it most**, the largest first, each as a change to a line, and
   the general mistake behind it. A change about brand, layout or motion is not allowed here.
6. **The grid.** Each criterion out of 10, with one line of evidence. Anchors: 3 = present but weak or generic;
   5 = sound and ordinary, a competitor could say it; 7 = specific to this company and convincing; 9 = as strong as
   the reference company's own page on that point.
   - `promise`: the first screen says what the visitor gets, as an outcome in their life, from the client's facts.
   - `first-screen`: what it is, for whom, the promise, one main action, and a route for the first doubts.
   - `order`: each section answers the question the one before raises, on the visitor's way to the goal.
   - `distinct`: each section tells and shows something no other section does; nothing is repeated.
   - `proof`: the strongest facts the client gave are used, tied to the claim they prove, and given a part of their
     own when they carry the decision.
   - `doubts`: each doubt the visitor has is answered where it arises, with facts, or given a route.
   - `shown`: what each section shows is decided as content (what it is of, its sample content, what is set large)
     and proves that section's message.
   - `copy`: headings and text are concrete, specific and in one voice; labels promise only what their target
     holds.
   - `own-page`: the words and the chosen facts belong to this company; a competitor could not paste them.

   End the file with the grid alone as a fenced `json` block, in this exact shape:
   `{"verdict": "<one of the five>", "fit": <n>, "quality": <n>, "grid": {"promise": <n>, "first-screen": <n>,
   "order": <n>, "distinct": <n>, "proof": <n>, "doubts": <n>, "shown": <n>, "copy": <n>, "own-page": <n>}}`.

Write for someone who will change the file: plain sentences, nothing you did not read.
