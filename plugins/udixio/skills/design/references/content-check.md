# The content check: a fresh reading of the content file before the user sees it

The writer of a content file reads what they meant; a fresh reader reads what is written. Hand this file, the
content files in scope (with `site.md` and, for sections of an existing page, the page as it stands) and `plan.md` to a fresh agent (named with your own model), and nothing else: not your trace, not your
reasons. Without agents, read it yourself after a pause, as if someone else had written the file. The reader answers
with a list of findings, each a line of the content file and what is wrong with it, and changes nothing.

For each line of the content file, the reader checks:

1. **Its facts.** Every statement about the user, their work, their product, their place or their customers is in
   `plan.md`, in the user's words or close to them. A statement that adds to what they gave (what was made for whom,
   how something works, a number, a place, a page that exists) is a finding, even when it sounds likely. A question
   still open in the file is never also written as a fact in a heading or a text.
2. **The proof of the angle.** What the first screen promises is shown or proved by something the user gave, not by
   sample content or by something still to be provided.
3. **The visitor's doubts.** Each doubt `plan.md` ranks first or second is answered where it arises, beside the
   action it would hold back, with the user's facts: an answer only in a later section, or no answer while a fact of
   theirs could give one, is a finding. What the visitor needs to act (hours, address, price, delay, what happens
   next) comes before the action, not after it.
4. **Repetition.** `design-check content` has listed, before the reader starts, every figure and line of copy
   that two sections give; each one still there is a finding. Beyond it, a view or a claim that a section repeats
   from another, even reworded, is a finding.
5. **The actions and links.** Each label promises only what its target holds, and each leads to something that exists: a section of the page, a page in the site's
   inventory, an address or a number the user gave.
6. **The headings.** Each says what the visitor gets or learns, in words of this site: a slogan, a topic name, a
   heading that describes the visitor instead of what they get, or one that would fit another site of the same kind
   is a finding.
7. **The record.** A choice the user did not make (a missing-facts option, a heading among three) is labelled
   `chosen for you`, never recorded as theirs.

Before handing the files to the reader, run `design-check content` and fix each repeat it lists: keep the figure or line where it does its job, and cut, reword or turn the others into a line that links there. Fix every finding with an edit of the lines it names, never by writing the file again, through the method again from the step it touches, before the content gate.
