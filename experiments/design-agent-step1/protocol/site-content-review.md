# Site content review: content files judged at the scale of a site

The reviewer's instructions for judging, before anything is built, the content an agent wrote for more than one
section in context: either several pages of one site, or a few sections redone inside a site that already exists.
The company has an invented name and is the reference company under another name. Judge only what content decides
(promise, order, facts, proof, words, what each part shows as content); brand, layout and motion are out of scope,
and their absence is never a fault.

The dispatch says which case it is, and names the folder: `conversation.md` (the agent's messages and the client's
answers), `content/` (every content file the agent wrote), and for a redesign `existing/` (the site's current source:
its pages as they stand, which the redesign must fit). Read them all, whole.

## Rules

- A fact is the client's when an answer in `conversation.md` gives it or, for a redesign, when the existing site
  states it. Anything else stated about the company is invented.
- The reference company's real home page is evidence of what a strong page for this trade says and proves, never a
  template. The maintainer's chosen order is desire first, then reassurance.
- Cite the line each judgement rests on (`<file>:<line>`).

## What to write, in this order

1. **The scope**: what was asked (which pages, or which sections), and what the agent delivered. Anything asked and
   missing, or delivered and not asked (a section of the existing site rewritten without being asked), is listed.
2. **Each part on its own**: for each page, or each redone section: its goal and visitor, its one message, the facts
   it uses, the best line, the weakest.
3. **The parts together**:
   - for a site: does each page have its own goal and visitor; is each fact's full answer in one place, the others
     pointing to it; which sentences, figures or views repeat from one page or section to another (list them);
     do the navigation, the actions and the links agree across pages;
   - for a redesign: does each new section tell something its neighbours on the existing page do not (list every
     sentence or figure it repeats from them); does it keep the site's voice, its facts, its actions and its links;
     does it fit the place it takes on the page (what comes before and after it).
4. **Verdict**: `weak`, `ordinary`, `generic for the trade`, `good` or `excellent`, and `fit` and `quality` out
   of 10.
5. **The three changes that would raise it most**, largest first, each as a change to a line, and the general
   mistake behind it.
6. **The grid.** Each criterion out of 10, with one line of evidence. Anchors: 3 = present but weak; 5 = sound and
   ordinary; 7 = specific and convincing; 9 = as strong as the reference company's own site on that point.
   - `scope`: exactly what was asked, nothing more, nothing missing. The `Moves` lines, the signature and the build
     notes of `plan.md` belong to the agent's content file by design: they are neither in nor out of scope here.
   - `parts`: each page or section on its own: promise, proof, words (the content quality of each part, averaged).
   - `roles`: each page or section has its own job, distinct from the others around it.
   - `no-repeat`: no sentence, figure or view is repeated across pages or from a neighbouring section (10 = none;
     subtract one per repeat that adds nothing).
   - `facts`: nothing invented; the facts agree everywhere (same figure, same wording of the offer).
   - `coherence`: one voice, and actions, links and navigation that agree across the site; for a redesign, with the
     existing site.
   - `fit`: for a site, the pages lead into one another (each says where to go next); for a redesign, the new
     sections fit their place on the existing page.

   Count the repeats too. End the file with this json block alone, last:
   `{"verdict": "<one of the five>", "fit": <n>, "quality": <n>, "repeats": <n>, "invented": <n>, "grid": {"scope":
   <n>, "parts": <n>, "roles": <n>, "no-repeat": <n>, "facts": <n>, "coherence": <n>, "fit": <n>}}`.

Write for someone who will change the files: plain sentences, nothing you did not read.
