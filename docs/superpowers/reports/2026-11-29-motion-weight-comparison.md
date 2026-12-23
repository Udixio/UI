# @udixio/motion weight compared with other animation libraries (2026-11-29)

Measured for the maintainer, who decided the same day that bundle weight is an alert, never an architectural constraint.
Method: bundlejs.com (esbuild, minified, tree-shaken, gzip; React and react-dom external) for the other libraries [Test];
our `dist/` bundled with the same esbuild, code splitting on, counting what a page loads statically (in brackets: the sum
of the separate chunks a browser downloads). Official figures are tagged [Doc] with their URL; sums of separate measures [Hyp].
Versions: motion 14.14.0, gsap 3.15.1, animejs 4.5.0, @react-spring/web 10.1.2, @use-gesture/react 10.3.1,
@formkit/auto-animate 0.11.0, popmotion 11.0.5. All values kB gzip.

| Feature set                        | Ours [Test]           | Motion                                                                                                                                                       | GSAP                                     | anime.js v4                                     | Others                                                                              |
| ---------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| React: presence + hover            | 42.3 (46.7 in chunks) | `m`+`LazyMotion`+`domAnimation`+`AnimatePresence` 34.3; `motion`+`AnimatePresence` 50.2 [Test]; docs: `motion` 43, `m` just over 5, `domAnimation` +24 [Doc] | no presence; `gsap`+`useGSAP` 28.3       | no presence                                     | react-spring `useTransition` 18.3 (presence only); AutoAnimate 4.3 (list FLIP only) |
| Plain JS: attach + engine + states | 34.0 (37.4)           | `animate`+`hover`+`press` 28.1; mini `animate` 3.3                                                                                                           | core 27.9                                | `animate` 12.6; `waapi` 4.7                     | Popmotion `animate` 8.6                                                             |
| + layout/FLIP + drag (React)       | 54.7 (60.4)           | `domMax`+`AnimatePresence` 50.4; docs `domMax` +38 [Doc]                                                                                                     | core+ScrollTrigger+Flip+Draggable 65.4   | `createLayout` 21.5 alone                       | react-spring + @use-gesture ≈ 24.2 [Hyp]                                            |
| Everything (React / plain JS)      | 80.9 / 82.6           | all of `motion` (plain JS) 67.3                                                                                                                              | ≈ 78.5 with SplitText and MorphSVG [Hyp] | every module 38.8 (no presence, no state model) | —                                                                                   |
| Layout                             | 14.2                  | ≈ 16.2 (`domMax` − `domAnimation`)                                                                                                                           | Flip 9.6 + core                          | ≈ +9 over `animate`                             | —                                                                                   |
| Gesture                            | 12.2                  | inside `domMax`                                                                                                                                              | Draggable 13.5 + core                    | ≈ +7.6                                          | @use-gesture `useDrag` 6.9                                                          |
| Scroll (`continuous`)              | 8.1                   | `scroll` 3.9; `inView` 0.5                                                                                                                                   | ScrollTrigger 18.3                       | `onScroll` ≈ +4.4                               | —                                                                                   |
| Sequence                           | 13.9                  | full `animate` 26.6                                                                                                                                          | in core                                  | timeline ≈ +2.8                                 | —                                                                                   |
| Text split                         | 12.0                  | —                                                                                                                                                            | SplitText 3.6                            | `splitText` 3.6                                 | —                                                                                   |
| SVG                                | 19.9                  | —                                                                                                                                                            | MorphSVG 9.5 + core                      | `svg` 2.1 (simpler morph)                       | —                                                                                   |

Sources [Doc]: https://motion.dev/docs/react-reduce-bundle-size, https://motion.dev/docs/animate, https://motion.dev/docs/scroll,
https://motion.dev/docs/inview, https://animejs.com/documentation/getting-started/imports (its per-module figures do not say
gzip or minified and do not match the measures; the [Test] figures are used). GSAP publishes no size figures.

## Conclusions

1. The common React page (presence + hover) loads about 42 kB from us, 34.3 kB from Motion's optimised path and 48–50 kB from
   its default `motion` component. The gap is in what the React adapter imports up front (about 26.9 kB of the old core
   before the engine); the new model alone (`core-new`, attach + the whole engine) is 26.4 kB. The lever is the adapter's
   static path, which the removal of the old model at step 5/8 addresses; states (2.3 kB) are on par with Motion's
   `hover`+`press` (2.5 kB).
2. Heavy: text (12.0 vs 3.6), svg (19.9 vs 9.5 / 2.1), sequence (13.9 vs ≈ 2.8 for anime.js timelines).
3. Light or on par: states, layout (14.2 vs ≈ 16.2), gesture (12.2 vs 13.5), and `domMax`-level React pages (54.7 vs 50.4
   for Motion, 65.4 for GSAP).
4. The full feature set (81–83 kB) is in GSAP's range (≈ 78.5 [Hyp]) and above all of Motion (67.3).
5. Reference point for the steps to come: a React page with presence + hover; 25–35 kB is what a library of this scope ships,
   Motion's 34.3 the market reference. Target ≤ 34 kB in React and ≈ 28 kB in plain JS — as a goal to report against, not a cap.

Measuring script: kept outside the repository (scratchpad `ourmeasure-scripts/m.mjs`).
