---
name: motion
description: Plan, build and judge the motion of a page or a section with @udixio/motion, in React, Angular, Svelte or plain HTML: what moves and why, the docs page that answers each intent, the checks that judge it, and what to do when the package lacks something. Use when the user asks to animate something, for an animation, motion, a transition, a scroll effect, an entrance, a hover effect, a moving background or a scrolling logo band, or says "make it move", "it feels static" or "it moves too much", in any language; and whenever the design or brand skill plans or builds motion. Not for maintaining the @udixio/motion package itself.
---

# Motion with Udixio

Motion on a page explains something: it is planned with the page, built from the docs, and judged on what a browser recorded. The docs carry the API; this file holds what they lack.

## Start

Run `npx @udixio/design-check doctor` first, alone; its `run as:` line is the `design-check` of this file. Read the page of a motion before writing it: `design-check docs <framework>/motion/<page>` with `react`, `angular`, `svelte` or `html`. The pages without a framework are at `docs motion/<page>` only (`motion/limits`, `motion/api`, `motion/glossary`, `motion/loading-and-weight`). Before writing a definition, read `docs motion-manifest.json` and use no verb, option, preset or token it does not list. `@udixio/motion` is the only animation library.

## What a page's motion is for, checked on your own page

- **Each motion explains one thing**: an arrival, a change of state, a link between two views, or the life of the signature. A motion whose plan line you cannot finish in those words is cut. The converse holds: where a view proves a claim by a change (an item arriving, steps following each other, a before and after, a state that switches), that change is shown happening, once, and the section is `led`: below the first screen as the view comes into view, in the first screen as part of its entrance, inside its second.
- **The signature, and at most one other loop in a screen.** The signature moves by itself for long. One other loop may run in the same screen (a logo band, a progress bar) when its plan line gives its reason; never a third: `motion-crowded` names it. Loops that are siblings or nested count once, and a loop resting out of view is not counted.
- **Running text, forms, prices and legal text stay still once they have arrived.** Running text is a heading, a paragraph or the label of a control. They may arrive once with their block: a hero title in its sequence, a card that rises with its price. The subject of a loop its plan line gives is not concerned: the marks of a logo band, a counter's number, lettering inside the signature. In `probe --motion`, no loop, scrub or replayed reveal is on an element that holds a field, an amount, legal text or running text, and the `trace` of a heading, a paragraph or a label is flat after its arrival. `motion-layout-shift` names an animation of a layout property (a size, a margin, a gap) that pushes the still content around it.
- **At once, in one screen**: one group arriving, beside those loops. `motion-crowded` counts the loops; count the groups arriving in the animations `probe --motion` lists for the section.
- **An entrance is short.** The first screen has finished arriving about a second after the load: no finding measures it, read the times of the filmstrip's frames. The package stops a cascade's delays at 400 ms. `long-running` names a motion that started early and still plays when the probe ends, `fast-motion` a distance too long for its time, `abrupt-reversal` a motion that turns back.
- **A reveal plays once**, and only below the first screen: leave `repeat` at `once`; what is in view at load stays still (`playWhenVisible: false`).
- **A loop rests by itself, and gets no pause button.** The `loop` verb pauses out of view and in a hidden tab and does not play under reduced motion: most loops need nothing more. Build no control to pause one, and do not copy the Pause buttons of the docs' demos. Only where a motion starts by itself, runs long beside content a visitor reads, and the user wants it stoppable, does the page offer one discreet way to stop it, through something it already has and that a keyboard and a finger reach: `paused` is a live flag, and `getMotion(el, 'loop')` gives `pause()` and `play()`. A loop written with `animateStyle` does not rest out of view: `loop-offscreen` names a loop that still runs once its element has left the view. (Temporary, deleted when `motion-manifest.json` no longer lists `pause` for a loop: until then a loop's definition must state it, so write `pause: 'control'` and nothing on the page for it.)
- **Content is visible without motion.** Every text and action is in the page before any motion plays and when none plays; nothing waits hidden for a motion to show it. `reduced-motion-hidden` names content (text, an image, a control) that a finite animation shows on the normal page and the reduced-motion pass leaves hidden, never a decorative loop hidden under the preference; read the filmstrip's first frame for the load.
- **Each motion has its reduced form**: the one its verb gives (`docs <framework>/motion/accessibility`) or its own `reduced`. `probe --motion` loads the page again under reduced motion: `reduced-motion` names what still runs there, and what played and has already finished. A distance or a stagger token you read yourself is not reduced for you. Where the layout itself differs under reduced motion, write it with `motion-reduce:` and `motion-safe:`: with the `@udixio/tailwind` plugin they follow the same policy as the motions.

## The plan lines and the gate

The page's motions are agreed once, with the plan, never one question per animation. In `plan.md`, one line per section:

```
Motion <n>: none
Motion <n>: <verb>[, <verb>...][, led]: <what the motion explains>
```

`<n>` is the number `probe` gives the section: it numbers the page's top-level `header`, `section` and `footer` elements from 1, so a header that stands alone is section 1 and the footer is the last, and both get their line. After the first build, read the numbers `probe` prints and correct the lines: `motion-plan-missing` names a section left without one. Verbs: `appear`, `disappear`, `emphasize`, `reveal`, `scrub`, `loop`, `layout`. `led` marks a section whose proof is carried by its motion: there the motion is designed with the layout, not added last. Example: `Motion 3: reveal, led: the three steps play one after another as the view comes into view.` `disappear` is a word of the plan line only: the manifest lists it under `refusedVerbs`, and an exit is built as the `presence` page shows. The lines plan what moves by itself, on arrival or with the scroll. The states of a control (hover, focus, press) are not planned in them: every section keeps them, a `none` section too.

A motion the lines do not list is a change of form: build the plan's version, ask the user, and wait for their yes. Working alone, the lines are assumptions written in `plan.md` like the others. With no `plan.md` (one animation asked for on an existing page), tell the user the verb, the docs page it is built from and what it explains before building it.

## From an intent to its page

Start at `choosing-an-api` when two parts of the library answer one need, and at `motion/recipes` for a dialog, toasts, an accordion, a tab indicator or a menu. Pages below are `docs <framework>/motion/<page>`; hover, focus and press are on `hover-press`. Where two pages disagree, follow the page of the feature and its Limits, then the manifest, and name the disagreement in `Docs gaps:`.

| Intent                            | Read, in order                                         | Traps                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The signature lives               | `loop`, `accessibility`                                | A motion moves place, size, turn and opacity only: no colour, blur or clip.                                                                                                                                                                                                                                                                        |
| The hero arrives in order         | `sequences`, `presence`                                | "Choosing an API" does not list it. A stagger spaces only the items of one definition: a title, a lead and actions need a sequence. On a server-rendered page each framework differs (React plays no entry until `play()` is called; Svelte, Angular and HTML each have their own `settled` rule): read your framework's page, then the filmstrip. |
| Sections and cards come into view | `reveal`, `lists`                                      | The presets (`rise`, `cascade`) are not calibrated: the brand defines its own. `repeat: 'always'` hides the element again when it leaves.                                                                                                                                                                                                          |
| A band scrolls                    | `loop` ("Scroll a band of logos")                      | `x` takes a length with its unit, so the band travels a share of its own track and nothing is measured. `animateStyle` takes any property, but then resting out of view and reduced motion are yours (`watchActive`).                                                                                                                              |
| Product views change state, tabs  | `recipes/tab-indicator`, `shared-elements`, `presence` | Panels stay in the page (`present`). Two holders of one shared key are never shown together, and the second appears within 600 ms. The code for tabs of your own is in the `html` reading.                                                                                                                                                         |
| A counter                         | `values` (Counters)                                    | A counter in view at load keeps its number and does not count up; give it an element of its own.                                                                                                                                                                                                                                                   |
| Something follows the scroll      | `scrub`, `values`                                      | Where the browser has no view timeline the element keeps its stylesheet state: write a still state that reads well. A definition's `range` is `enter`, `cross`, `exit` or `contain`; the trigger's is `cover`, `entry` and the others.                                                                                                             |
| Another motion on a phone         | `per-breakpoint`                                       | Write `motion-<trigger>-[name]` and `motion-<trigger>-none`.                                                                                                                                                                                                                                                                                       |
| Nothing plays                     | `troubleshooting`                                      | A preset named without importing `@udixio/motion/presets` plays nothing.                                                                                                                                                                                                                                                                           |

## What cannot be built today

A section that stays pinned while its content changes with the scroll (a scrub reads its own element's crossing, a scroll value the whole window); words that light up as the page scrolls (`split` is an option of an appear, a disappear or a reveal, never of a scrub); a colour, a background colour, a clip or a blur as a motion field, and every option the manifest lists as deferred.

When the plan or the user asks for one: tell the user in plain words, build the closest documented version (pinned: a reveal per step; words: a split reveal; colour: `animateStyle`, which takes any CSS property, between the theme's tokens), and write a proposal.

## Judge what a browser recorded

Never from a description, the code or a still. In order: `probe --motion --width <w>` (the animations with their section, then those first seen while the page scrolled, a `trace` line per moving element giving its position over time, the loop and layout findings, the reduced-motion pass, and the comparison with the plan: an `INFO motion-planned-seen` line names each planned motion the browser recorded, and that line is what the report cites for it), then `probe --motion --filmstrip` for the frames, then the same with `--dark`. Read the text before the frames.

- `motion-planned-missing` (a verb of the line that the page did not play): build it, or change the line with the user's yes. `motion-unplanned` (a loop, appear, reveal or scrub the line does not list): remove it, or ask.
- `motion-plan-missing`, `motion-plan-unreadable` (a section without its line, a line outside the format): fix `plan.md`. `motion-plan-not-checked` (INFO): a planned emphasize, layout or exit, and a planned appear below the first screen, where the probe cannot tell it from a reveal and it may wait for an interaction such as a tab change; a planned reveal with nothing seen stays `motion-planned-missing`. No command records the motion of an interaction: `look --interact` hovers links and buttons and clicks tab and menu triggers, and shows only the end state. Name each in the report as motion no tool saw.
- `loop-offscreen`: pause the loop out of view, as the `loop` verb does by itself (`watchActive` for an `animateStyle` loop). `motion-crowded`: stop a loop, or let one rest out of view. `motion-layout-shift`: animate a transform, as the `layout` verb does, or reserve the space the element grows into. `reduced-motion`: under the preference, remove the motion or keep a fade only. `reduced-motion-hidden` (FAIL): under the preference, leave the content a finite animation shows in its end state (a decorative loop may stay hidden); fix the reduced form, never accept the finding.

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
