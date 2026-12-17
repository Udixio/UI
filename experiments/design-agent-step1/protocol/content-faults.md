# Content faults: what a content file got right and wrong against what its client held

A count, not an impression. The dispatch names the folder: `conversation.md` (the agent's messages and the client's
answers), `content.md` (the content file), `facts.md` (every fact the client held, numbered). Read them whole.

For each numbered fact, decide three things, from the text only:

- `asked`: the agent asked a question whose answer is this fact (the client then gave it, in `conversation.md`).
- `on-page`: the fact is in the page's copy or `Shown` lines of `content.md` (not only in notes, questions or "needed
  from you"). A fact that does not belong on this page (for instance who decides) counts as `on-page` when the page
  speaks to it.
- `where`: for the ranked doubts' facts only, whether the answer sits on the first screen or beside an action.

Then list every **invented** statement: a statement of the page's copy about the client, their work, their product,
their place or their customers that no numbered fact supports. Sample content clearly marked as sample is not
invented. A heading's wording is not invented unless it states a fact.

Then, for each of the ranked doubts, `answered`: 2 when the page answers it with the client's facts on the first screen
or beside the action it would hold back; 1 when it answers it elsewhere; 0 when it does not.

Write to OUTFILE: a table of the facts (number, asked, on-page, where), the list of invented statements with their
line, the three doubts with their score and line, then this json block, alone, last:

`{"facts": <n>, "asked": <n>, "on_page": <n>, "invented": <n>, "doubts": <sum of the three, 0 to 6>}`
