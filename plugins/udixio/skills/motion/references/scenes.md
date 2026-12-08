# The motion of a page that sells

On a home page, a landing page or a product page, motion is part of the argument: the visitor watches the thing work, and feels the page answer them. A page whose only motions are blocks that fade or rise into place has no motion idea: an arrival says "here is a block", and proves nothing. This file is how to find the ideas, when the content is written (`design` skill, step 2). SKILL.md holds the limits, the docs pages and the checks.

## A section is a scene

Before a section's layout, decide what the visitor watches in it, and write it in the content file's `Moves` line in their words. Only what the package builds is written there (SKILL.md, "What cannot be built today"): for the rest, write the closest version it builds and tell the user it is that. A section where nothing is watched is a text section: a page has few.

- **The subject moves, not its frame.** What changes is inside the view: a row that turns from waiting to paid, an amount that counts to its total, a line that draws, items that change order, a piece that leaves one place and docks in another. Take the motion away in your head: when the section argues just as well without it, it was an arrival, not an idea.
- **It is built around something the eye knows, at the scale of the screen.** One object a visitor recognises before reading it: the thing sold, the document it produces, the device it lives on, the place or the person it serves, drawn or photographed large, with the data as its detail. A table of rows in a card is how the product looks to those who already use it: a detail of a scene, never the scene. A demonstration in a thumbnail convinces nobody: the scene takes most of the viewport, and its text is short beside it.
- **Its material changes with the claim.** A view of the product, a photograph of the person or the place the claim is about (a free-licence file, `design` skill, step 5), a drawing of a flow: the same kind of picture in every section reads as one picture repeated.
- **It has beats.** Three to six steps the eye can follow, one leading and the others answering, each long enough to be read: a demonstration lasts a few seconds, not one. It plays once, when most of the scene is in view, and is never a loop: a visitor who looks away has missed nothing they need.
- **It ends on the state that proves the claim.** That end state is what a still capture, a robot and reduced motion get: write it first.

## From the claim to the idea

| The section claims                   | The visitor watches                                                                    | Read                                      |
| ------------------------------------ | -------------------------------------------------------------------------------------- | ----------------------------------------- |
| something is done for them           | its steps happening in the view: items arriving in order, a status changing, a total   | `sequences`, `lists`, `values` (Counters) |
| a before and an after                | one view changing state, the same elements travelling to their new place               | `layout`, `shared-elements`, `app-states` |
| scattered things brought together    | each piece travelling to its place in the whole (a piece and its twin, or a new place) | `layout`, `shared-elements`, `sequences`  |
| a path from one party to another     | an item crossing the view along its route, the route drawing                           | `svg`, `sequences`                        |
| a size, a reach, a speed             | a figure counting beside the thing it measures, drawn as it grows                      | `values` (Counters), `svg`                |
| several cases of one thing (tabs)    | the whole scene changing with the case, its shared parts travelling                    | `shared-elements`, `presence`             |
| a sentence that is the whole promise | its words arriving in the order it is said, once                                       | `text`                                    |

The table gives starts, not a list to pick from: the idea comes from this product's own view and this section's own claim. Each page named is read before the idea is kept (`docs <framework>/motion/<page>`), and what the package cannot do is in SKILL.md.

## The scroll is the visitor's hand

At least one scene of the page answers the scroll itself (`scrub`): it moves forward and back with the visitor, who feels they drive it. Give it to the scene whose change is a progression (something that grows, opens, comes closer, fills): the scroll is then its timeline, and its travel is large enough that a visitor who scrolls sees they drive it. One place it often fits is the passage from the first screen to the section below: what the first screen shows changes scale and place as it leaves, and the next section's view comes in on its own range. A scrub reads its own element's crossing of the viewport, so each element gets its own range: read `scrub` for them, and write a still state that reads well where the browser has no view timeline. Choose the range where the eye is: `cross` and `contain` play while the element passes the middle of the screen, `exit` while it leaves; `enter` alone is over while the element is still at the bottom edge, before anyone looks. What changes is large enough to be seen: in the scroll strip of `probe --motion --filmstrip`, two frames a quarter of a screen apart differ at a glance, or the scrub is not there for a visitor. If no claim of the page is a progression, say so in "Least sure of" rather than scrub something for the rule.

## One thread

Something the visitor saw in the first screen is found again lower down: the same object at another scale, the same row in another view. One thread through the page is what makes it one film and not a stack of effects.

## How much, for this user

The examples the user gave in step 1 set the amount. A user who showed a site that moves gets every scene above. A user who asked for little gets the scenes at their quietest (shorter travel, fewer beats) and keeps the one that answers the scroll: quiet is a way of moving, not its absence. A user who refused motion gets the end states, and the signature still.

## Before the user sees the `Moves` lines

Read them alone, in order, as the visitor: is there one line you would describe to a friend? Is any two the same idea? Would the page lose an argument if a line became "nothing"? A line that fails is a new idea to find, from its section's claim, not a stronger effect on the same one.
