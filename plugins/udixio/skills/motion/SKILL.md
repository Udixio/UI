---
name: motion
description: Plan, build and judge the motion of a page or a section with @udixio/motion, in React, Angular, Svelte or plain HTML: what moves and why, the docs page that answers each intent, the checks that judge it, and what to do when the package lacks something. Use when the user asks to animate something, for an animation, motion, a transition, a scroll effect, an entrance, a hover effect, a moving background or a scrolling logo band, or says "make it move", "it feels static" or "it moves too much", in any language; and whenever the design or brand skill plans or builds motion. Not for maintaining the @udixio/motion package itself.
---

# Motion with Udixio

Motion on a page explains something: it is planned with the page, built from the docs, and judged on what a browser recorded. The docs carry the API; this file holds what they lack.

## Start

Run `npx @udixio/design-check doctor` first, alone; its `run as:` line is the `design-check` of this file. Read the page of a motion before writing it: `design-check docs <framework>/motion/<page>` with `react`, `angular`, `svelte` or `html`. The pages without a framework are at `docs motion/<page>` only (`motion/limits`, `motion/api`, `motion/glossary`, `motion/loading-and-weight`). Before writing a definition, read `docs motion-manifest.json` and use no verb, option, preset or token it does not list. `@udixio/motion` is the only animation library.

## What a page's motion is for, checked on your own page

- **Each motion explains one thing**: an arrival, a change of state, a link between two views, or the life of the signature. A motion whose plan line you cannot finish in those words is cut.
- **One signature motion.** One thing on the page moves by itself for long: the signature. A second loop needs its own reason in its plan line (a logo band, a progress bar).
- **These never move**: forms and their fields, prices, legal text, and any text while it is being read. `probe --motion` lists no animation and no trace on them.
- **At once, in one screen**: one group arriving, and at most one loop. Count them in the animations `probe --motion` lists for the section.
- **An entrance is short.** The first screen has finished arriving about a second after the load; the package stops a cascade's delays at 400 ms. `long-running` names what is still playing, `fast-motion` a distance too long for its time, `abrupt-reversal` a motion that turns back.
- **A reveal plays once**, and only below the first screen: leave `repeat` at `once`; what is in view at load stays still (`playWhenVisible: false`).
- **A loop can be paused and rests out of view.** Its definition has `pause: 'control'` with a visible control wired to `paused`, or `pause: 'essential'` with its reason. The `loop` verb rests out of view by itself; a loop written with `animateStyle` does not.
- **Content is visible without motion.** Every text and action is in the page before any motion plays and when none plays; nothing waits hidden for a motion to show it. Read the filmstrip's first frame and the reduced-motion pass.
- **Each motion has its reduced form**: the one its verb gives (`docs <framework>/motion/accessibility`) or its own `reduced`. `probe --motion` loads the page again under reduced motion: `reduced-motion` names what still runs. A distance or a stagger token you read yourself is not reduced for you.

## The plan lines and the gate

The page's motions are agreed once, with the plan, never one question per animation. In `plan.md`, one line per section, `<n>` being the section's number in page order from 1, as `probe` reports it:

```
Motion <n>: none
Motion <n>: <verb>[, <verb>...][, led]: <what the motion explains>
```

Verbs: `appear`, `disappear`, `emphasize`, `reveal`, `scrub`, `loop`, `layout`. `led` marks a section whose proof is carried by its motion: there the motion is designed with the layout, not added last. Example: `Motion 3: reveal, led: each product view rises as it comes into view.` In the package an exit is `presence: { exit }`, not a verb: write `disappear` in the line, build the exit.

A motion the lines do not list is a change of form: build the plan's version, ask the user, and wait for their yes. Working alone, the lines are assumptions written in `plan.md` like the others. With no `plan.md` (one animation asked for on an existing page), tell the user the verb and what it explains before building it.

## From an intent to its page

Start at `choosing-an-api` when two parts of the library answer one need, and at `motion/recipes` for a dialog, toasts, an accordion, a tab indicator or a menu. Pages below are `docs <framework>/motion/<page>`; hover, focus and press are on `hover-press`. Where two pages disagree, follow the page of the feature and its Limits, then the manifest, and name the disagreement in `Docs gaps:`.

| Intent                            | Read, in order                                         | Traps                                                                                                                                                                                                                                                                                                          |
| --------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The signature lives               | `loop`, `accessibility`                                | A motion moves place, size, turn and opacity only: no colour, blur or clip. A cycle longer than a second is written in milliseconds.                                                                                                                                                                           |
| The hero arrives in order         | `sequences`, `presence`                                | "Choosing an API" does not list it. A stagger spaces only the items of one definition: a title, a lead and actions need a sequence. On a server-rendered page React plays no entry until `play()` is called, and Svelte plays it again unless `settled: true`: read your framework's page, then the filmstrip. |
| Sections and cards come into view | `reveal`, `lists`                                      | The presets (`rise`, `cascade`) are not calibrated: the brand defines its own. `repeat: 'always'` hides the element again when it leaves.                                                                                                                                                                      |
| A logo band scrolls               | `loop`, then "Loop" in `choosing-an-api`               | A marquee's distance is the strip's measured width, in pixels. `animateStyle` takes any property, but then pausing out of view and reduced motion are yours (`watchActive`). The pages do not say that hover counts as the pause control: give a visible button.                                               |
| Product views change state, tabs  | `recipes/tab-indicator`, `shared-elements`, `presence` | Panels stay in the page (`present`). Two holders of one shared key are never shown together, and the second appears within 600 ms. The code for tabs of your own is in the `html` reading.                                                                                                                     |
| A counter                         | `values` (Counters)                                    | A counter in view at load keeps its number and does not count up; give it an element of its own.                                                                                                                                                                                                               |
| Something follows the scroll      | `scrub`, `values`                                      | Where the browser has no view timeline the element keeps its stylesheet state (the page also says the opposite; Limits decides): write a still state that reads well. A definition's `range` is `enter`, `cross`, `exit` or `contain`; the trigger's is `cover`, `entry` and the others.                       |
| Another motion on a phone         | `per-breakpoint`                                       | Write `motion-<trigger>-[name]` and `motion-<trigger>-none`; `motion-[name]` is the old writing, whatever `llms.txt` says.                                                                                                                                                                                     |
| Nothing plays                     | `troubleshooting`                                      | A preset named without importing `@udixio/motion/presets` plays nothing.                                                                                                                                                                                                                                       |

## What cannot be built today

A section that stays pinned while its content changes with the scroll (a scrub reads its own element's crossing, a scroll value the whole window); words that light up as the page scrolls (`split` belongs to `appear` and `reveal` only); a colour, a background colour, a clip or a blur as a motion field, and every option the manifest lists as deferred.

When the plan or the user asks for one: tell the user in plain words, build the closest documented version (pinned: a reveal per step; words: a split reveal; colour: a CSS transition on the theme's tokens), and write a proposal.

## Judge what a browser recorded

Never from a description, the code or a still. In order: `probe --motion --width <w>` (the animations with their section, a `trace` line per moving element giving its position over time, the reduced-motion pass, and the comparison with the plan), then `probe --motion --filmstrip` for the frames, then the same with `--dark`. Read the text before the frames.

- `motion-planned-missing` (a verb of the line that the page did not play): build it, or change the line with the user's yes. `motion-unplanned` (a loop, appear, reveal or scrub the line does not list): remove it, or ask.
- `motion-plan-missing`, `motion-plan-unreadable` (a section without its line, a line outside the format): fix `plan.md`. `motion-plan-not-checked` (INFO): a verb that needs an interaction was not played by the probe. Trigger it yourself and say in the report that no tool saw it.

## Motion proposals

When `@udixio/motion` lacks something the page needs or makes it awkward, and when you corrected a misuse in your own code, add an entry to `.udixio/motion-proposals.md` and name it in the report's `Motion proposals:` line:

```
## <the need, in one line>
Page and section: <path>, section <n>
Kind: missing | awkward | misuse corrected
Tried: <what you wrote, and what it did or refused>
Built instead: <the documented version on the page>
Wanted API: <one snippet each, in HTML, React, Angular and Svelte>
```
