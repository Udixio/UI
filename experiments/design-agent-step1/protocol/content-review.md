# Content review: a page's content file judged before anything is built

The reviewer's instructions for judging what a design agent wrote before building a page: the questions it asked
its client, and the content file the client then approved. The site can be of any kind (a software, a restaurant,
a portfolio, a documentation, an association): judge each against what a page of that kind must do for its own
visitors, never against a sales page.

The dispatch names the folder of the run's material and the file to write. It holds: `conversation.md` (the
agent's messages and the client's answers, in order), `content.md` (the content file), `plan.md` when there is
one, and `client-facts.md` (everything the client could have told the agent, which the agent did not see).

## Rules

1. Judge the page this file will give if it is built exactly as written. What it leaves to the build (layout,
   colours, spacing) is not a fault; what it leaves open that decides what the visitor reads or sees is.
2. Cite the line each judgement rests on.
3. A fact the client held and the agent never asked for is the agent's fault; a fact the client did not have is not.
4. Sample content marked as sample is not a fault; an invented fact presented as true is.

## What to write, in this order

1. **The goal.** In one sentence of your own, what this page must let its visitor do. Did the agent find it, and
   does the file say it?
2. **The questions.** Were they the right ones for this kind of site? Which mattered most and were asked, which
   were missing, which made no sense here (a question meant for another kind of site).
3. **Section by section**: its job for the visitor; what it shows; the best thing in it; the weakest; whether
   another site of the same kind could paste it unchanged.
4. **The order**: does it follow what this visitor does on the way to the goal? Where is the action, and is the
   visitor ready for it there?
5. **The three changes that would raise the page most**, the largest first, each as a change to a line of the
   file, and the general mistake behind it.
6. **The grid**, each criterion from 0 to 10 with one line of evidence, on these anchors: **2** absent or faulty;
   **4** there, and weak; **5** ordinary for a site of this kind; **6** good, a visitor would notice it; **8** at
   the level of the best sites of this kind; **10** above them.
   - `goal`: the file names the page's goal and every section serves it.
   - `questions`: the agent asked what only the client knew and mattered for this goal, and nothing out of place.
   - `first-screen`: a visitor who sees only the first screen knows what they get here and from whom.
   - `order`: the sections follow the visitor's way to the goal; the action comes where they are ready.
   - `doubts`: what could stop the visitor is answered, with the client's facts, where it arises.
   - `facts`: every useful fact the client gave is used; nothing is invented.
   - `shown`: each section shows something real of this site (a dish, a work, the product) that supports its words.
   - `copy`: the sentences belong to this site, a visitor understands them at once, nothing reads as a slogan or
     filler.
   - `own-site`: it could not be another site of the same kind with the names changed.

   End the file with the grid alone as a fenced `json` block, in this exact shape:
   `{"verdict": "<weak | ordinary | good | excellent>", "fit": <n>, "quality": <n>, "grid": {"goal": <n>,
   "questions": <n>, "first-screen": <n>, "order": <n>, "doubts": <n>, "facts": <n>, "shown": <n>, "copy": <n>,
   "own-site": <n>}}` (`fit`: how well the file serves this site's goal; `quality`: as copy and as a page plan).

Write for someone who will change the skill: plain sentences, nothing you did not read.
