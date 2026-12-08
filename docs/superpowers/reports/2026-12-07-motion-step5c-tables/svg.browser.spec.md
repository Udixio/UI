# svg.browser.spec.md (step 5c, Task 13)

Old file: `packages/motion/src/svg.browser.spec.ts` · base `9b3f699f` (feat/anime) · carried 7 · removed with 8 · finding 2 · open 0 · total 17 (grep count at the base: 17)

The tests of the draw (`draw`, `pathLength`, `prepareDraw`, the draw ownership) are removed with `svg-fields.ts` and the `draw` preset; their claims on the trace are the M5 to M7 tests of `motion-complete.browser.spec.ts`. The SVG connect and split tests are new tests there. Two findings (rows 12 and 13): the layout on an SVG element is accepted in this model.

| # | Old test | Outcome | New test (file › title), or the row it goes with |
| --- | --- | --- | --- |
| 1 | draws a path from nothing to its whole stroke, then gives the stroke back to its author | carried | motion-complete.browser.spec.ts › M5: presence trace draws a path, a circle and a path with a pathLength of 100 as 1 − draw of its own length, at 0, 50 and 100 % |
| 2 | gives back the pathLength of its author, and the inline dash, when its binding is destroyed | removed with | svg-fields.ts (pathLength ownership; the trace writes no pathLength) |
| 3 | gives back the pathLength of a path that had none | removed with | svg-fields.ts (`prepareDraw` and `restoreDraw`) |
| 4 | draws a basic shape the way it draws a path: pathLength scales the dash of a circle and of a rect | carried | motion-complete.browser.spec.ts › M5: presence trace draws a path, a circle and a path with a pathLength of 100 (the circle; the rect is the same rule and is not repeated) |
| 5 | leaves an element that is neither a path nor a basic shape alone, with one development warning | carried | motion-complete.browser.spec.ts › M5: on a div, trace keeps the stroke it has, and development warns once (the same refusal on a div; the group is not repeated) |
| 6 | starts a new motion from the stroke it has, with no jump | removed with | svg-fields.ts (the draw owns the stroke it starts from); the continuity of the trace is M7: "a hover above a scroll on trace holds the stroke drawn; its release starts from that stroke" |
| 7 | refuses a draw outside [0, 1] when a definition is defined | removed with | svg-fields.ts for the `draw` key; the `along` range is validated by define-motion.ts (the validation tests of Task 14, define-motion.spec.ts) |
| 8 | defines the draw preset as an appear that draws from nothing | removed with | presets.ts (`draw` is deleted; `trace` replaces it, §2.5) |
| 9 | is refused by the anime.js provider, which cannot write the stroke | removed with | svg-fields.ts (no draw frame reaches a provider) |
| 10 | moves an element along its offset path, and keeps the position at rest | carried | motion-complete.browser.spec.ts › M6: along from 0 to 1 on an element with an offset-path: offset-distance goes from 0 % to 100 % on the spatial spring |
| 11 | binds the motion named by data-motion on an SVG element | carried | motion-complete.browser.spec.ts › carried from svg.browser.spec.ts: connectMotion, the layout and the split on SVG › binds the presence named by data-motion-presence on an SVG element (the attribute is now data-motion-presence) |
| 12 | skips a layout motion named on an SVG element, with one development error | finding | motion-complete.browser.spec.ts › carried from svg.browser.spec.ts: connectMotion, the layout and the split on SVG › finding: skips a layout named on an SVG element, with one development error. Cause: the layout is bound on an SVG element in this model (the test is it.fails) |
| 13 | refuses a layout motion bound by hand on an SVG element, before it replaces the binding there | finding | motion-complete.browser.spec.ts › carried from svg.browser.spec.ts: connectMotion, the layout and the split on SVG › finding: refuses a layout attached by hand on an SVG element. Cause: `attach(svg, { layout: true })` does not throw in this model (the test is it.fails) |
| 14 | plays a split definition whole on an SVG element, with one development warning | carried | motion-complete.browser.spec.ts › carried from svg.browser.spec.ts: connectMotion, the layout and the split on SVG › plays a split on an SVG text whole, with no piece and one development warning |
| 15 | keeps the pathLength and the dash of a shape that another motion still draws, when the first binding is destroyed | removed with | svg-fields.ts (pathLength ownership between draws is removed with the draw) |
| 16 | gives the pathLength of its author back at rest, and takes it again when the next draw starts | removed with | svg-fields.ts (pathLength ownership) |
| 17 | under reduced motion, sets the draw at once and fades only the opacity | carried | motion-complete.browser.spec.ts › carried from svg.browser.spec.ts: connectMotion, the layout and the split on SVG › under reduced motion, a trace sets its stroke at once: no animation writes the dash, and the stroke is the shape (trace replaces draw) |
