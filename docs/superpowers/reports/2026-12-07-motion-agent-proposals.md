# What an agent needed from @udixio/motion: proposals after E0-6

Plan: `docs/superpowers/plans/2026-12-06-design-plugin-continuation.md`, Phase C, item 4. This report collects what
agents building a marketing page needed from `@udixio/motion` and did not find, or found awkward, and every misuse
seen. Nothing here is decided: the motion package changes only with the maintainer's yes, on its own branch, under the
motion specs' rules.

## Sources

- **The docs reading** (2026-12-06): an agent given only the served docs and ten needs of a marketing page
  (`experiments/design-agent-step1/progression/24-e0-plugin-5/motion-docs-reading.md` on `chore/design-agent-step1`;
  findings B1 to B4, F1 to F11).
- **The run E0-6** (2026-12-07, packages and plugin of `feat/anime` `b8d01d2d`): one page, three sections, motion
  agreed with the client before building (`progression/27-e0-plugin-6/`). The agent wrote no entry in
  `.udixio/motion-proposals.md` and reported "Motion proposals: none"; what follows from that run is read in its code
  and its report by the orchestrator.
- **Two real references** for what real pages do: stripe.com/fr and revolut.com/fr-FR (captures in the lab).
- **Trials of `design-check`** on a copy of the run E0-5 (Tabs, a reveal added by hand).

One run and one reading are a small sample: "how often" below is a count out of these, not a frequency.

## Ranked

Rank is how badly a page was held back, then how often it was seen.

| #   | Need                                                                                                | Seen in                                                                                      | Today                                         | Kind                       |
| --- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------- | -------------------------- |
| 1   | A scroll progress that belongs to a section: a pinned section whose content changes with the scroll | Reading (B1); Revolut's hero does it (a photo becomes three phone cards as the page scrolls) | Cannot be built from the docs                 | Package                    |
| 2   | A loop that travels a measured distance (a logo band, a ticker)                                     | E0-6, section 3; reading (F6)                                                                | Built by hand, with constants                 | Package or docs            |
| 3   | A long, even drift for a signature                                                                  | E0-6, section 2                                                                              | Built by hand, 17 keyframes per layer         | Package or docs            |
| 4   | The reduced form of a loop when its layout must change                                              | E0-6, section 3                                                                              | Raw CSS beside the motion                     | Package or docs            |
| 5   | A brand's motion set once                                                                           | Reading (B4); E0-6 wrote its own module                                                      | No configuration                              | Package                    |
| 6   | A page that plans the motion of a page                                                              | Reading (B3)                                                                                 | The plugin's `motion` skill carries the rules | Docs                       |
| 7   | Components at rest leave animations a checker reports                                               | E0-5, E0-6 (both accepted `fill-forwards`)                                                   | Accepted by hand in every project             | Components or design-check |
| 8   | The Tabs indicator moves at mount                                                                   | Trials on E0-5 (2 of 3)                                                                      | A `fast-motion` warning                       | Components                 |
| 9   | Words that light up with the scroll                                                                 | Reading (B2)                                                                                 | Cannot be built                               | Package                    |
| 10  | Contradictions between pages                                                                        | Reading (F3, F8, summary 5)                                                                  | An agent picks one                            | Docs                       |

## 1. A scroll progress that belongs to a section

A scrub reads the crossing of its own element, or the whole scroll of a container. A section that stays in place
while the visitor scrolls through a taller wrapper needs the progress of the wrapper, and nothing gives it. The
reading found no page, option or export for it, and its workaround (sticky, its own observer, `present`) is not in
the docs. This is the one idea of a real page in the reference set that an agent cannot reach: Revolut's first screen
turns into three phone cards with the scroll. E0-6's client did not ask for it, so no run has hit it yet.

Wanted, in the reading's words: `scroll={{ motion, track: 'element', source: wrapperRef, range: ['0%', '33%'] }}`, or
a value `defineValue('step', { source: 'scroll', of: 'section' })`. The four syntaxes are for the design of the API,
not for this report.

Worth doing: yes, when a run needs it. It is the largest gap in what a page can say with motion, and the review of
E0-6 ranks "the motion explains nothing about the product" among its gaps.

## 2. A loop that travels a measured distance

E0-6's client asked for customer logos that scroll gently. The agent built `logo-scroll` as a loop from `x: 0` to
`x: -STRIP_W`, where `STRIP_W` is computed from constants of its own (`3 * (LABEL_W + 3 * MARK_W)`, 2448 px), and
duplicated the strip in the markup. Its report says: "I deduced the travel distance of the logo band, the docs do not
give it." A band whose content or font changes no longer loops cleanly, and nothing warns.

Wanted: either a documented recipe on the loop page (duplicate the strip, travel one strip, measure it), or a loop
whose distance is the element's own size (`x: '-50%'` of a doubled track, or a named `marquee` motion).

Worth doing: yes, the recipe at least. A logo band is the most common loop of a marketing page, and both references
have one.

## 3. A long, even drift

The signature's ribbons drift on cycles of 17 to 26 s. The agent's module says why it could not write them simply:
"An easing applies to the whole cycle, not to each keyframe, so a curve such as easing.standard would rush out and
crawl back", and "the duration tokens stop at 1 s". It sampled a closed path into 17 keyframes per layer and played
them linearly, with durations in raw milliseconds.

Wanted: an easing per keyframe segment, or a documented way to write a slow closed path; and a word in Tokens on
durations beyond the scale (a decoration loop is outside it by nature).

Worth doing: the docs sentence yes; the per-segment easing only if a second run needs it.

## 4. The reduced form of a loop when its layout must change

Under reduced motion the logo band must stop being a band: the marks wrap into a still list and the pause button
goes. The agent wrote that in the project's stylesheet, twice (`@media (prefers-reduced-motion: reduce)` and
`html[data-motion-policy='reduce']`), because a motion's `reduced` form changes the motion, not the layout around
it. The two selectors must be kept in step by hand.

Wanted: one documented hook for "the page under the reduced policy" (a variant such as `motion-reduce:` that follows
both the preference and the policy attribute), named on the accessibility page.

Worth doing: yes, small, and it removes a class of drift between the two selectors.

## 5. A brand's motion set once

No configuration holds a brand's springs, durations or distances (B4). E0-6 did what the skill says: a module of its
own (`src/motion/brand.ts`) with the brand's named motions. That works for named motions; it does not retune the
components' own motion, beyond the scheme and the scale.

Wanted (reading): a `motion` block in `defineConfig` that writes the tokens, and keyframes that can name a token.

Worth doing: not yet. One run lived without it; decide with the brand step of the plugin, when a kit must carry a
motion personality.

## 6. A page that plans the motion of a page

The docs answer one element at a time (B3). The plugin's `motion` skill now carries the page-level rules (one
signature, what stays still, how many loops in a screen, content visible without motion), and `design-check` checks
the countable ones. E0-6's agent applied them without being told: it proposed three motions and "everything else is
still". A docs page saying the same would serve people who do not use the plugin.

Worth doing: yes, low cost, after the skill's rules have survived a few runs.

## 7. Components at rest leave animations a checker reports

Button, IconButton, SideSheet and the tooltip keep 0 ms animations with `fill: forwards` for their resting shape
(border radius 40px to 40px, width 0 to 0, opacity 0 to 0). `design-check` reports them as `fill-forwards`, and both
E0-5 and E0-6 put the kind in their accept list, page-wide, with a reason. An accepted kind page-wide also hides a
real one.

Two ways: the controllers cancel or commit an animation once it has set the resting shape; or `design-check` does
not report an animation of 0 ms whose keyframes do not change a value. The second is a rule of the tool and does not
weaken it (nothing moves and nothing is held that the stylesheet would not hold), but it is the maintainer's call.

Worth doing: yes. Every project that uses a Button meets it.

## 8. The Tabs indicator moves at mount

On the copy of E0-5, `probe --motion` reported `fast-motion` on the Tabs indicator (`span.indicator`) at about 700 ms
after load: 1200 px/s in the first trial, 1000 px/s in the second, nothing in the third. The indicator seems to
travel to the active tab when the component mounts, which a visitor reads as a flash.

Not confirmed: seen in two trials of three, on one page, and E0-6 has no Tabs. To confirm in a browser test of the
component before anything is changed.

## 9 and 10. Lower

- Words that light up with the scroll (B2): `split` exists on appear and reveal only, and a scrub moves motion
  fields only. No run needed it.
- Contradictions an agent trips on: scrub without a view timeline ("measures the scroll itself" against "keeps its
  stylesheet state", on the same page); two vocabularies for a scrub's range (`cross`, `cover`); `motion-[name]`
  called current in `llms.txt` and old on its page; "six verbs" against "seven verbs". The skill names the one it
  follows; the pages should agree.

## Misuses seen

None in E0-6's code: the three motions are named definitions (`defineMotion`) with a verb, the loops carry
`pause: 'control'` and a visible pause button, the reveal plays once and its content is visible under reduced
motion (the probe's reduced pass shows the five views). One wrong statement, not a misuse: the agent's report says the
rise of the product views "cannot be checked by the tool". The tool had recorded it during its scroll pass and printed
nothing, which is corrected in `design-check` (the text of `probe --motion` now says what the scroll showed).

## What the lab should do next

The agent wrote no proposal although it met needs 2, 3 and 4. The skill asks for an entry "when the package lacks
something the page needs or makes it awkward"; an agent that finds a way around does not see a lack. The next change
of the skill should ask for an entry whenever the agent writes motion code the package could have carried (a constant
it measured, keyframes it sampled, a stylesheet rule for the reduced form).
