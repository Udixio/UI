# @udixio/motion step 4/8: report

## Gate 1/2

Base: `feat/anime` at `bb1040a1` (it holds `ee0c8d69`, `a8b19d12`, `9adf7919`, `aaf1be07` and `026c03c0`). Spec: `docs/superpowers/specs/2026-12-01-motion-step4-design.md` (§4.5 the facts, §4.6 the verdict). Plan: `docs/superpowers/plans/2026-12-01-motion-step4.md`, Task 10/54. The logs are in the session scratchpad, not in the repository; the figures are copied here.

### 1. Build and tests

| Check                                                         | Result                                                                                                                                                                                                                                                                                                                  | Source                                                |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Nx build of `@udixio/motion`, first run                       | Failed: circular dependency `@udixio/motion:build --> @udixio/ui-react:build --> @udixio/core:build --> @udixio/motion:build`. Cause: `scripts/pages/react-presence-hover.tsx` imports the ui-react sources. Fixed by `ee0c8d69` (`implicitDependencies` with `"!@udixio/ui-react"` in `packages/motion/package.json`). | `gate1/build.log`                                     |
| Nx build, rebuild                                             | Passed: "Successfully ran target build for project @udixio/motion"                                                                                                                                                                                                                                                      | `gate1/build2.log`                                    |
| Unit (`packages/motion`, node)                                | 54 files, 781 of 781 tests                                                                                                                                                                                                                                                                                              | `gate1/unit.log`                                      |
| R1: the registry's specs                                      | `spec-diff.txt` lists one file, `packages/motion/src/test-utils/oracle.spec.ts`, "268 insertions(+)" and no deletion: no existing spec line changed                                                                                                                                                                     | `gate1/spec-diff.txt`                                 |
| Scripts (`node --test`, incl. R3, the line caps of `claims/`) | 93 of 93 (`tests 93, fail 0`). The first run was 92 of 93: the test "the states entry imports only shared chunks" failed until the size report was regenerated (`9adf7919`)                                                                                                                                             | `gate1/scripts2.log` (first run: `gate1/scripts.log`) |
| Engine facts (`engine-facts.browser.spec.ts`)                 | 45 of 45 in each engine                                                                                                                                                                                                                                                                                                 | `engine-facts-<engine>.log`                           |
| Compositor (`compositor.browser.spec.ts`, Chromium only)      | 3 of 3                                                                                                                                                                                                                                                                                                                  | `compositor-chromium.log`, `facts-run4/5/6.txt`       |
| Timing oracle (`timing-oracle.browser.spec.ts`)               | 8 of 8 in each engine                                                                                                                                                                                                                                                                                                   | `gate1/timing-oracle-<engine>.log`                    |

R2, the eight browser files, each run once per engine (passed / total; skipped in brackets):

| File                                           | Chromium |              Firefox |  WebKit |
| ---------------------------------------------- | -------: | -------------------: | ------: |
| `claims.browser.spec.ts`                       |  98 / 98 |  96 / 98 [2 skipped] | 98 / 98 |
| `coexistence.browser.spec.ts`                  |  15 / 15 |              15 / 15 | 15 / 15 |
| `layout-held-state.browser.spec.ts`            |  18 / 18 |              18 / 18 | 18 / 18 |
| `triggers/presence.browser.spec.ts`            |  34 / 34 |              34 / 34 | 34 / 34 |
| `triggers/scroll.browser.spec.ts`              |  28 / 28 | 11 / 28 [17 skipped] | 28 / 28 |
| `triggers/scroll.cold.browser.spec.ts`         |    1 / 1 |                1 / 1 |   1 / 1 |
| `triggers/states.browser.spec.ts`              |  37 / 37 |              37 / 37 | 37 / 37 |
| `triggers/states-interruption.browser.spec.ts` |  12 / 12 |              12 / 12 | 12 / 12 |

The skips come from `it.runIf` on the feature checks `HAS_SCROLL_TIMELINE` (claims, two tests) and `HAS_VIEW_TIMELINE` / `HAS_SCROLL_TIMELINE` (scroll, 17 tests); the checks were false in Firefox in this run.

### 2. The facts, by engine (spec §4.5)

Figures are the logged values (`engine-facts-<engine>.log`, one JSON line per reading). The spec's §4.6 table rounds some of them; the differences are listed in section 6.

| Fact                                                                                                  | Chromium                    | Firefox                   | WebKit                    |
| ----------------------------------------------------------------------------------------------------- | --------------------------- | ------------------------- | ------------------------- |
| F 3/5 (a) hold made once; axes sought to 25, 50, 75 %                                                 | follows                     | frozen at its first value | frozen at its first value |
| F 3/5 (b) hold made again after one computed read                                                     | follows                     | follows                   | follows                   |
| F 3/5 (c) hold made again with no read first (px)                                                     | follows                     | late (one refresh behind) | follows                   |
| F 3/5 (d) inline bridge under the three author transitions: runs / transitions                        | 1 / 1 in each               | 1 / 1 in each             | 1 / 1 in each             |
| F 3/5 (d) largest offset from the path, px (translate 200ms; Tailwind; all 200ms)                     | 76.668; 69.9932; 76.6652    | 40.53; 42.0285; 40.5348   | 78.6; 65.6; 78.4          |
| F 4/5 refreshed hold, axis 40 to 100 px in 300 ms, three transitions: transitionruns / largest offset | 0 runs, 0 px                | 0 runs, 0.004 px          | 0 runs, 0 px              |
| F 4/5 refresh of 100 moving split elements, median / longest (ms)                                     | 1 / 1.8                     | 2 / 3                     | 2 / 3                     |
| F 5/5 composite add: 10px on 5px; 10px on 50%; 0.5 on 2                                               | 15px; calc(50% + 10px); 2.5 | same                      | same                      |
| S 2/10 and S 4/10, largest deviation across the switch (px)                                           | S 2/10: 0; S 4/10: 0        | S 2/10: 0; S 4/10: 0      | S 2/10: 0; S 4/10: 0.2    |

The other readings of the file (S 1/10 to S 11/11, and their tests) pass in the three engines: 45 of 45 each.

F 1/5 and F 2/5 are Chromium only (the compositor spec skips the other engines by name). Their readings, with the reader's controls:

| Reading                                  | Result (Chromium)                                                                                                                                       | Source                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| K0 controls: `opacity` and `width`       | `opacity` composited; `width` not (`unsupported width (compositeFailed 8224)`). A `width` animation running: 60 main-thread animation frames per second | `compositor-chromium.log`, `facts-run4/5/6.txt` |
| F 1/5 a whole `translate`                | composited                                                                                                                                              | same                                            |
| F 1/5 the same `translate` in split mode | the axis property is not: `unsupported --udx-motion-axis-x (compositeFailed 8192)`                                                                      | same                                            |

F 2/5, one hundred zero-duration `scale` holds against the page without them (four runs):

| Run                               | Layers, with / without holds | Main-thread frames per s, with / without | Median frame, ms (with) | Median frame, ms (without, run 1 / run 2) | Longest frame, ms (with) | Longest frame, ms (without, run 1 / run 2) |
| --------------------------------- | ---------------------------- | ---------------------------------------- | ----------------------: | ----------------------------------------- | -----------------------: | ------------------------------------------ |
| gate1 (`compositor-chromium.log`) | 106 / 4                      | 0 / 0                                    |                   16.67 | 16.67 / 16.67                             |                    17.26 | 17.08 / 19.81                              |
| run 4 (`facts-run4.txt`)          | 106 / 4                      | 0 / 0                                    |                   16.67 | 16.66 / 16.66                             |                    17.27 | 17.04 / 17.13                              |
| run 5 (`facts-run5.txt`)          | 106 / 4                      | 0 / 0                                    |                   16.66 | 16.66 / 16.66                             |                    17.37 | 18.74 / 17.16                              |
| run 6 (`facts-run6.txt`)          | 106 / 4                      | 0 / 0                                    |                   16.66 | 16.68 / 16.66                             |                    17.25 | 20.15 / 20.31                              |

Each run measures 119 or 120 frames of one other animation. Spec §4.6 gives the ranges as "17.25 to 17.38 ms" with the holds and "17.04 to 20.31 ms" without.

### 3. The verdict (spec §4.6)

The designer's verdict, quoted from the spec:

```ts
// The decision constants of the split, as every brief of group C quotes them.
const BRIDGE = 'refreshed-hold'; // every engine: one path
const TRANSITION_REPORT = false; // no report, no Troubleshooting sentence
const AXIS_LIVE_END = 'sum'; // the three engines, <length-percentage> and <number>
```

What each fact decided (spec §4.6, items 1 to 7):

| Decision                    | Basis                         | What it means                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BRIDGE = 'refreshed-hold'` | F 3/5 (a) and (d)             | The bridge is a `var()` hold made again after one style read, in every engine. An inline bridge starts the author's CSS transition in the three engines (F 3/5 (d)), so the registry writes nothing inline. The refresh is removed when Firefox and WebKit follow a `var()` hold (F 3/5 (a) fails then).                                                                                    |
| `TRANSITION_REPORT = false` | F 4/5 with the refreshed hold | No `transitionrun`, no `CSSTransition` in `getAnimations()`, every frame on its reference. No report is written and no Troubleshooting sentence is added.                                                                                                                                                                                                                                   |
| `AXIS_LIVE_END = 'sum'`     | F 5/5                         | The tween plays the live end of an axis property in the three engines.                                                                                                                                                                                                                                                                                                                      |
| F 1/5                       | Chromium                      | A split property is animated on the main thread. The docs' sentence stands: "While two motions share `translate` or `scale`, that property is animated on the main thread."                                                                                                                                                                                                                 |
| F 2/5                       | Chromium                      | The hypothesis "a hold promotes no layer" is refuted (106 layers against 4). The frame times are noise by ruling 6 (§12): "It is noise; nothing goes back to the maintainer but the figures." The docs must not say a hold is free; removing a kept frame (`null`, `atEnd: 'release'`) gives the layer back; K5 at gate 2/2 records the layer count by kind of property, with a screenshot. |

Spec §4.6 item 7 confirms the reader's two measures: `mainThreadAnimationFrames` (0 at rest, 60 for `width`) and `frameTimes` (the cadence of the frames that reach the screen).

### 4. The oracle

- 8 of 8 in each engine after the fix round (`a8b19d12`: "the oracle's durations and tolerances are literals that can fail"). No failing case at gate 1/2.
- Durations are settle-time literals. The hover's free spring is `FAST_TRAVEL_MS = 230.518` ms (`ln(50) / (0.6 × √800)` s, `timing-oracle.browser.spec.ts:38-40`).
- Tolerance: easing error × span + `READ_MARGIN` (`5e-4`, line 45 and line 133).

### 5. The first weights (measured, not judged)

Gzip bytes, level 9, from `packages/motion/size-report.json` at `9adf7919` (the entries are the lines of `.size-limit.mjs`; the adapters are an esbuild bundle of each adapter's motion part). Adapters: react 4,279; angular 2,395; svelte 1,422.

| Entry    | gzip B | Entry      | gzip B | Entry      | gzip B |
| -------- | -----: | ---------- | -----: | ---------- | -----: |
| core     | 26,777 | engine     | 16,568 | states     |  3,496 |
| drivers  |  2,627 | attributes |  1,448 | core-new   | 26,835 |
| inserted |    467 | layout     | 14,392 | value      |  9,823 |
| sequence | 13,907 | gesture    | 12,170 | text       | 11,987 |
| svg      | 19,877 | animate    | 10,036 | continuous |  8,265 |
| presets  |  2,524 | policy     |    870 | active     |  1,160 |
| manifest |  2,932 | motion-css |  2,280 | waapi      |  1,112 |
| animejs  | 14,191 | testing    |  1,542 | scope      |  3,261 |

Pages (`page-weight2.json`, gzip; React is external):

| Page                   | After first animation |                     Sum of chunks, gzipped one by one | Motion, for the same use (gzip kB, 2026-11-29 report)                                                                                         |
| ---------------------- | --------------------: | ----------------------------------------------------: | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `react-presence-hover` |   43,936 B (43.94 kB) | 48,638 B (48.64 kB; `pageweight.log` prints 48.65 kB) | 34.3 kB: `m` + `LazyMotion` + `domAnimation` + `AnimatePresence` (`docs/superpowers/reports/2026-11-29-motion-weight-comparison.md`, line 12) |
| `plain-attach-states`  |   35,595 B (35.60 kB) |                                   39,410 B (39.41 kB) | 28.1 kB: `animate` + `hover` + `press` (same report, line 13)                                                                                 |

### 6. Discrepancies to reconcile

These are differences between the spec's §4.6 and the logs. None changes a decision; each is written here so that the designer can correct the spec or the log's reading.

1. F 4/5 refresh, Chromium: the spec's table says 1.2 ms (median); the log reads `"median":1`.
2. F 3/5 (d), largest offset: the spec says "up to 80 px" (Chromium) and "up to 78 px" (WebKit); the logs give 76.668 px at most in Chromium (76.6614 in the gate1 copy) and 78.6 px in WebKit.
3. F 2/5, longest frame with the holds: the spec's upper bound is 17.38 ms; the logs read at most 17.37 ms.
4. Page weight: `page-weight2.json` gives 48,638 B for the sum of chunks (48.64 kB); `pageweight.log` prints 48.65 kB.
5. The engine-facts logs exist twice (the gate1 copies and the scratchpad copies, two runs). Both give 45 of 45 in each engine; the (d) offsets differ in their last digits.

### 7. The budget audit (spec §3.12)

Report: `docs/superpowers/reports/2026-12-01-motion-budget-audit.md`. The grep found 71 commits; 14 rows were written, plus three rows already restored, one moot and 58 that only moved a figure. Its branch line reads `feat/anime` at `3111125a`, an ancestor of this base.

Rows to restore (the proposal; the maintainer accepted on 2026-12-01 the recommendation of spec §10, question 3: "restore every behaviour that was given up"):

| Row | Commit                                                                                    | Given up                                                                                                                             | Proposal                                                                                                                                                                    | Question for the designer                                                                   |
| --- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 2   | `aaf1be07` "validate definitions in development only"                                     | In production an invalid definition no longer throws at `defineMotion`; core 15.57 to 14.59 kB, presets 2.90 to 1.86 kB              | Restore: `checkSpec` runs its validators in production too, unless the designer rules that a definition is checked in development only by design (U6 says "in development") | Is the production check a matter of design?                                                 |
| 3   | `026c03c0` "the facts of the new model in the API, glossary, weight, README and manifest" | The runtime `motionManifest` lacks `triggers`, `claimLevels` and `spatialProperties`, which the JSON has (a structure, no behaviour) | Restore: `motionManifest` gains the three fields and the generator reads them from it                                                                                       | Where `BUILT_IN_FACTS` lives, or `NAME_PATTERN`, to avoid an import cycle with `trigger.ts` |

Left with a reason of design: `045b79d9`, `ef8941f1`, `ed122722`, `e0fe1e2f`, `1f4ca582`, `00802347`. Left until step 5/8 as already ruled: `e1c18883`, `6eec8163` (their restorations are planned at the end of step 5/8).

Notes from the review (2026-12-01), with no reversed row:

- `1f4ca582` and `ed122722`: the load-failure path is silent. A failed text load plays the element whole; a failed continuous load gives no development report. A development report on a failed lazy load is proposed for group F.
- `24622d4f` removed the exported `containerProgress` without saying so in its message; `documentScrollPosition` with a shared `clamp01` took over its job. A public export was dropped by de-duplication, not by the budget.

### 8. Open at gate 1/2

- The two rows above, each with its question for the designer (section 7).
- The discrepancies of section 6, for the spec's owner to correct or confirm.
- Nothing is merged or pushed by this report. The verdict is the maintainer's (plan Task 10/54, Step 7).

## Group B checks (2026-12-01)

Run serially by the orchestrator on `feat/anime` at d6fe9020, then the pair-handle fix (c48d903d) re-run in three engines.

- Builds: motion (production and development), core, ui-react, ui-svelte, ui-angular: green. `tsc` spec: 0 errors. Unit: 928/928.
- Browser, one file at a time, Chromium, Firefox and WebKit: motion-complete 34, claims 100 (Firefox 98 + 2 skipped, as before), timing-oracle 8, triggers/presence 34, triggers/states 37, triggers/states-interruption, sequence, player, svg, attach, attach-play, keyframes, engine-facts, coexistence, animate 24, state-tween 21: all green.
- `motion-api.mjs --check`: green.
- The size tooling broke on a chunk imported with `../` from a subfolder of `dist/` (`svg-fields` became shared); fixed at its cause in `dist-closure.mjs` (9ec732e8), with a test.
- Weight (an alert, never a limit). Entries that moved since gate 1/2: core 26 777 → 28 852, engine 16 568 → 18 277, core-new 26 835 → 29 989, states 3 496 → 2 889, layout 14 392 → 15 110, sequence 13 907 → 15 001, text 11 987 → 13 006, svg 19 877 → 20 766, animate 10 036 → 11 049, presets 2 524 → 2 919, value, gesture, continuous and scope by less than 300 B. Page weight after the first animation: React presence and hover 43 936 → 47 209 B, plain attach and states 35 595 → 38 685 B. The growth is the motion group B adds: free spring sampling, `timingBy`, iterations and alternate, the end frame, draw and along with the shape, the first pass apart (ruling 14).
- Rulings added during group B: 12 (bounds of a free spring), 13 (backwards delay, whole iterations, end frame as written, `timingBy` ties), 14 (the first pass apart; approved by the maintainer), 15 (a shape with no dash is drawn whole).
- Open for the look pass of gate 2/2: the draw on the doc site in light and dark; ruling 15's limit (an author's `stroke-dashoffset` on a shape with no dash); whether a dashed shape shows the half-way dash jump.

## Group C checks (2026-12-02)

Group C is the split per axis (Tasks 17/54 to 21/54, then 21b/54), run on `feat/anime`. The gate C logs are not in the session scratchpad (there is no `gateC` folder); what follows is the progress log's record, and each figure is the one it gives.

- Browser, Chromium, Firefox and WebKit, every motion file: green, except A11 in WebKit (a split's bridge went stale). It was a blocker of the group C review (Task 21/54); fixed in `0074abad` (the bridge is made again after the last move and on cancel). A11 is green in the three engines after it.
- `plain-page` in Firefox failed under load and passed alone. Fixed in `9816eeb9` (the test waits on the `finished` recorded when `animate()` is called).
- Reviews of Tasks 18/54 to 21/54: Task 18 had a reentrancy blocker (fixed in `17ce0544` to `6193e250`: the split cut in three files, a reentrancy loop, an atomic entry, a two-pass frame); Task 19 had no blocker (fixes in `1281aa8e`); Task 20 and Task 21 each had fixes (`f3fc64fe`, `0074abad`, `70860938`, `b64dcede`).
- Firefox and WebKit failed A1 after the Task 18 review fixes, because the bridge refresh ran after the page's frame callbacks. The cause is the order of `requestAnimationFrame` against a refresh made from it; the fix is the WAAPI ticker without target (ruling 18), which the maintainer approved on 2026-12-02 (`759e3bc2`, `5a49f3dc`). A second cause, a rebase through a frozen bridge, was fixed in `7f9854e8` and `f613d90f`. The WebKit failure "hold recorded under half-way play" was fixed in `69066fc5`. `claims.browser.spec.ts` after these: Chromium 100, WebKit 100, Firefox 98 and 2 skipped (as in gate 1/2 and group B).
- A test of `calc()` in Firefox and WebKit was flaky at a tolerance of 0.0005 (progress log, 2026-12-01); the split tests were rewritten to compare with references that hold in those engines (`cdb66346`).
- Rulings added during the group: 17 (two axes, two claims, side by side; kept frames never split), 18 (the ticker), 19 (a claim that starts is counted before it shows), and, from Task 22/54, 20 (an `auto` size is measured above the element's animations).
- Weight after group C (`7370cdd5`), gzip bytes: presets 2,919 to 6,239; engine 18,277 to 23,200; core-new 29,989 to 36,859; manifest 2,932 to 3,450. Pages after the first animation: React presence and hover 54,169 B; plain attach and states 45,935 B. The weight investigation of the same day gave these causes: the split family, about 3.9 kB loaded with the engine; the validators in every build (rulings 8 and 16); the presets' own validation, about 3 kB; the facts the manifest built for every entry that imports it, about 300 B per entry; and an artefact of the size tooling (the `channel-split` chunk, 370 B). The answers: the manifest split (`9bd76a85`, about 300 B less on most entries), the presets pre-validated (ruling 26) and the lazy axis-split entry (ruling 23), both in group E's time, below.
- Task 21b/54 (the lazy entry) was written after group D started and merged during group E: `ce9b3156`, `0cb26e64`, `ad719638`. Its review had no blocker; the fixes (a landing that throws does not stop the others, a retry cooldown, a server guard) are `1ea91322` and `d34ba2e4`.

## Group D checks (2026-12-02)

Group D is `animateStyle` on the registry (Tasks 22/54 to 24/54). The `gateD` logs are not in the session scratchpad either; the record is the progress log.

- Browser, motion, three engines: green. Size report and API data committed in `7ed53a27`. Pages after the first animation: React 54,496 B; plain 46,258 B.
- The `animate` entry went from 11,329 B (group C) to 29,988 B (group D), since `animateStyle` now imports the registry statically (spec section 5.3). It is 26,812 B at gate 2/2 after the lazy axis-split entry and a measurement fix in the size tooling (the log gives 30,294 to 26,674 for that change at the time).
- Core baseline, Chromium, taken at this gate to give group E its list: the progress log says 26 failing tests; the saved list (`.superpowers/sdd/2026-11-17-animation-docs/core-baseline-fails.txt`) has 25 lines. They are the core controller assertions that read `element.style` and fail once `animateStyle` holds its end (circular-progress, date-picker, fab-menu, linear-indeterminate, menu-motion, navigation-rail, navigation-rail-item, side-sheet, slider, split-button, state-layer, switch, tabs). Group E carried each over. The 26 against 25 is not reconciled in the sources.
- Review of Task 23/54: no blocker. Its fixes landed in `df3c058b` to `e858facd`: reduced parts do not get a `from`, `atOnce` ignores `iterations` and `alternate` by ending on the keyframe the repeat ends on, `measureAuto` restores the inline size when the read throws, and a manual play is the play of `animateStyle` and not every event with no owner.
- Rulings added: 20 (an `auto` size is measured above the animations), 21 (the two-sources report in both orders; `carry` is where a manual play starts), 22 (`reverse()` on a play of the registry). Ruling 22 needed the maintainer (spec section 10, question 5), who answered yes on 2026-12-02; the fix round of Task 24/54 waited for it (`8fe8d849`).
- A defect found while running group E and fixed in the registry: a cancel after a play's end reverted it (`2316037e`, `claims/reached.ts`).

## Group E: the eighteen controllers (2026-12-02)

Every one of the eighteen core controllers that wrote an animated property to `element.style` now sets, clears and gives back that property through `animateStyle` (spec section 6). The maintainer's answer to question 1 of section 10 (a held end state, not an inline one) applies.

| Task | Controller             | Merged                                      |
| ---- | ---------------------- | ------------------------------------------- |
| 25   | `fab`                  | `f52689cf` (helpers `17822c4b`)             |
| 26   | `text-field`           | `52a677f6`                                  |
| 27   | `navigation-rail-item` | `5fa5b3e2`                                  |
| 28   | `navigation-rail`      | `102139a1`                                  |
| 29   | `switch`               | `7f02e032`                                  |
| 30   | `slider`               | `87f0ea84`                                  |
| 31   | `split-button`         | `c89e35ba`                                  |
| 32   | `state-layer`          | `f9bc3613`                                  |
| 33   | `date-picker`          | `37df1332`                                  |
| 34   | `tabs`                 | `ee58bf50` (`8d49d734` the count row)       |
| 35   | `menu-motion`          | `c5e56107` (fix round `2d85a9c5`)           |
| 36   | `fab-menu`             | `253f07a2`                                  |
| 37   | `snackbar`             | `171ad506`                                  |
| 38   | `search`               | `cd4e55b9`                                  |
| 39   | `side-sheet`           | `efc54c89`                                  |
| 40   | `tooltip`              | `978cfa29`                                  |
| 41   | `circular-progress`    | `baaedaab` (fixes `64276b60` to `c6dcd535`) |
| 42   | `linear-indeterminate` | `fd093fde`                                  |

Task 43/54 steps 1 and 2 moved the docs' own callers (`04e58798`, `previews.ts` only).

The rules (spec section 6.1), as applied:

- **R-a**: a value set at once on a property the controller also animates is `animateStyle(el, { p: value }, { atOnce: true })`; no inline write of `p` is left.
- **R-b**: a property given back to the stylesheet is `{ p: null }` with `atOnce`, in the branch or in the `finished.then` of the motion that ends on rest. Amended by ruling 25: `atEnd: 'release'` is for a property the controller never keeps; one that keeps a frame in one state gives it back with `null` after the motion to rest.
- **R-c**: a size set to `auto` at once is `{ p: 'auto' }` with `atOnce`; it removes the kept frame and the stylesheet's `auto` applies.
- **R-d**: `destroy()` first gives back (R-b) every property the controller animated, then restores the inline values it found.
- **R-e**: a read of `el.style.p` for an animated `p` becomes `getComputedStyle(el)`.
- **R-f**: an inline write of a property the controller never gives to `animateStyle` is unchanged.
- **R-g** (ruling 24): a size that rests on `auto` in one state has the adapter's first-paint inline value (for example `width: 0`) removed by the controller at creation, after it has recorded it for R-d. No adapter was edited for it.

Shared test helpers: `packages/core/src/lib/dom/testing/animated-style.ts` (`keptFramesOf`, `motionsOf`, `writersOf`, `autoSizeOf`), tested by `animated-style.browser.spec.ts` (22 tests, Chromium, gate E). The Task 25/54 review found four defects in the first version (the test tsconfig reached `testing/` and gave TS6305; `writersOf` did not read camelCase properties; a kept frame was not told apart by state; a loop had no cap); fixed in `00deb7e9`. A second batch of shared readings came in `901ce946`.

Alignment sweep (16 commits after the last controller, 2026-12-02): every `destroy` is idempotent; ends are given back before releases (null, then release); a destroyed guard; the specs take their readings from the shared helpers and pin a second `destroy`. One redundant release in `search`'s no-box branch was removed (`cb52162d`).

Gate E (`gateE`; core, then the adapters, then the doc suites):

| Check                                                                   | Result                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Builds (motion, core, theme, tailwind, ui-react, ui-svelte; ui-angular) | green                                                                                                                                                                                                                                                                                                              |
| The 18 core browser specs, Chromium, Firefox, WebKit                    | 298 of 298 tests in each engine (fab 22, text-field 16, navigation-rail-item 21, navigation-rail 13, switch 15, slider 15, split-button 12, state-layer 15, date-picker 12, tabs 22, menu-motion 21, fab-menu 20, snackbar 17, search 22, side-sheet 23, tooltip 11, circular-progress 12, linear-indeterminate 9) |
| Helpers' spec, Chromium                                                 | 22 of 22                                                                                                                                                                                                                                                                                                           |
| Core unit                                                               | 358 of 358 (45 files)                                                                                                                                                                                                                                                                                              |
| ui-react, ui-angular, ui-svelte                                         | 576 of 576 (59 files); 456 of 456 (43 suites); 376 of 376 (52 files)                                                                                                                                                                                                                                               |
| Adapters' tests edited since `7ed53a27`                                 | none: `adapter-tests-diff.txt` is empty (case C3)                                                                                                                                                                                                                                                                  |
| `svelte-check`                                                          | one error, `DatePicker.svelte` line 250: an implicit `any`, found at this gate and present before the step (the progress log of 2026-11-30 notes a pre-existing DatePicker error); fixed in `c9a1b2aa`                                                                                                             |
| Doc site build                                                          | green                                                                                                                                                                                                                                                                                                              |

The first two runs of the doc browser suites at this gate (`doc`, `doc2`) all failed with `net::ERR_CONNECTION_REFUSED` on `localhost:4322`: the static server was not up. The third run (`doc3`): components-box 3 of 3, recipes 5 of 5, motion-examples 4 of 4, pages 11 of 12 (the API reference anchors), motion 22 of 24 (mini-player, a sequence), animation 41 of 52 (the root page, a card's preview, the 375 px drawer tests and others, all in Chromium). Three causes were found and fixed: the gallery previews did not give back what their plays kept (`d9dac484`), the tests waited on the wrong thing for the drawer, the mini-player and a sequence (`f349d70e`: they now wait on the running motions), and the API reference's height budget was one figure for all entries (`a6015b4b`: per entry).

### The alignment of the three adapters, and the visual pass (C5)

C5 (Sonnet, by hand with Playwright, Chromium) looked at the eighteen components on `fixtures/components` at 1280 and 375 px, in light, dark and reduced motion, in the three adapters for the R-g cases, and at the root page's previews. Its finding: no regression from group E. It also found six defects that were already there before the step, recorded as D1 to D6 and fixed:

| #   | Defect (before the step)                                                                                                                                                      | Fix                                                                                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| D1  | `navigation-rail-item`, Svelte: the labels snapped instead of animating, because the controllers were replaced at each variant change                                         | `3a8fdb2d`, `6555ba76`: the controllers are created once per label element, the variant read untracked              |
| D2  | `navigation-rail-item`: a collapse jumped by about 70 px on its first frame (the segments stretched the items), and the label's font changed before its motion read its start | `ab4fd53c` (segments keep `items-start`, items `max-w-full`), `e950aee3` (each label's type scale follows its axis) |
| D3  | The inline transitions of the rail items and the chips kept their duration under reduced motion                                                                               | `16624f11` (scaled by `--udx-motion-scale`; `2bc31f28` the chip test)                                               |
| D4  | ui-angular `Search`: the results stayed shown (height 0, opacity 0) before any interaction                                                                                    | `dec08ebf`                                                                                                          |
| D5  | The doc site's code card clipped menus opened by a live example (the SplitButton's)                                                                                           | `45dc0515`                                                                                                          |
| D6  | The tabs-panels example was squeezed to a sliver at 375 px                                                                                                                    | `aecf527b`                                                                                                          |

The numbering D1 to D6 is the order in the progress log; D1 to D3 are the three nav-rail-item defects and D4 to D6 follow in the order the log lists them. D4 to D6 were looked at again after their fix (split-button menu at 375 px light, tabs at 375 px dark, the code's bottom edge): fine. The final look at gate 2/2 (Task 54/54 step 6) is done in another worktree; its result is not in this report.

## Group F: beside C, D and E (2026-12-01 and 2026-12-02)

- **Task 44/54, what the budget audit restores** (spec 3.12, section 10 question 3), in four parts. Part 1 (`f80da032`): an invalid motion definition is refused in every build (audit row 2, `aaf1be07` had made the check development-only). Part 2 (`2684a4e6`): a value, a gesture and a sequence are refused in every build too. Part 3 (`d65ebbd6`): the runtime manifest carries `triggers`, `claimLevels` and `spatialProperties` (audit row 3). Part 4 (`bedae8e7`, `66c4b864`): development reports a text, continuous or layout entry that did not load, once per entry (ruling 10). The review of part 1 found that an inline invalid spec now threw out of `attach` in production, against spec 3.2; that became ruling 16 (`2e8107a8`: unread, never a throw). Rows left until step 5/8, as already ruled: `e1c18883` and `6eec8163`.
- **Task 45/54, the new entry points refuse a `disappear` motion** (`1b1a2a9e`): the reading leaves it at rest and says how to write it; the unread report's wording comes from one place. The review's fixes: `30f46175` to `e92184c9`.
- **Task 46/54, the layout** (`a365dc1e`, `ece358d4`, `0e47e2b0`): a flight reads a percentage in `translate` against the element's box, and development warns when a motion writes `transform` on an element with a layout binding. The review's fix reads `calc()` in `translate` and resolves a percentage against the exact border box (`30f46175`).
- **Task 47/54, the facts written by hand** (`b7d71045`): the glossary, the README and the authoring guide say what a kept frame and a split are. Found on the way: `docs/component-authoring.md` was in French, against the repository rule; translated in `5899ae57`. The case D2 allow-list shrank as Tasks 50/54 and 51/54 landed.

## Group G: the pages, the measures, gate 2/2 (2026-12-02)

- **Task 48/54, K1 to K6** (`446cd9a3`). K2 shows the split axis is not composited (expected and documented as a cost); K5 and K6 are below; K4 and K6 assert.
- **Task 49/54, the fixture page** (`80bb899d`): five figures, each with its curve after a replay; polish in `8211151c` (the sliders are labelled, one reduced-motion sentence per figure); looked at at 1280 px light and 375 px reduced. A defect found with it: `animateStyle` read its timing after a keyframe easing and so refused a valid call; fixed in `74170873`.
- **Task 50/54, the pages that teach (a)** (`db8b8384`): a motion complete, an exit only, a spring of your own, trace.
- **Task 51/54, the pages that teach (b)** (`76c6b990`, `d4875595`, `c2fc5084`, `e0295699`): two motions on two axes, what `animateStyle` keeps, troubleshooting; the presets wall says sixteen, not thirteen. The React two-axes card did not enter at first (phase `rest`); fixed in `ea06bc37` and the React examples whose first presence mounts on a click now import the engine (`c2fc5084`), later made unnecessary by ruling 28. The presets wall has no tile for `grow`, `dip` and `trace`: left to the designer.
- **Task 52/54, the measures of 7.5** (`54328f26`, `bench/step4-run.mjs`): run at the gate, below.
- **Task 53/54, the generated facts** (`6407feaf` project references synced, `2a4685cd` the API, manifest and roadmap, `96732d94` the manifest's two new sections after ruling 27). A regression of commit `74170873` was found at the same time: `readMotion(null)` no longer returned an unread motion; fixed in `e5e17a75`. A docgen run in a fresh worktree drops props whose package has no built `dist`: `docgen:check` is a gate check, and passed (below).
- **Task 54/54, step 8 (final review, Sonnet)**: no blocker. Fixes: a named motion and an overlay are validated (`94efafff`), the cooldown of a failed load and the `play` TSDoc are documented (`5c77ea92`, `81b9e646`), duplicated helpers removed (`95b24040`, `50780b3f`), the `_animate.astro` table and R-g in the authoring guide (`b85a3f56`).
- **Step 9, the model**: updated after step 4/8 in `56cadaea` (section 9.2, a table of 17 rows).
- **Ruling 28** (the maintainer chose option 2 on 2026-12-02): a `Presence` requests the engine when it mounts (`870a3dc5` `preloadEngine`, `5f3c580e`, `e9908701` the React examples drop the engine import). The question behind it was the first presence element mounted on a click before the engine has loaded, which got no entry.

## Gate 2/2 (2026-12-02)

The gate ran in three scripts, because the first was killed by the system for lack of memory during the doc suites. `gate2` (the full run, from 16:16, then the doc suites) ran the builds, the unit and browser suites of every package and the first doc suites; it was killed while it ran `framework-urls` in Firefox. The merges of the final review, of the reserved-kinds fix and of ruling 28 went in while it ran, so some of its figures are of the code before them. `gate3` re-ran, in smaller parts, the motion files that had failed, the compositor, the scripts, the React suite, `reserved-kinds`, and the builds. `gate4` ran every doc suite, file by file and engine by engine, on the rebuilt site. Logs are in the session scratchpad (`gate2`, `gate3`, `gate4`), not in the repository.

### Builds and static checks

| Check                                                                                                                                | Result                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nx run-many -t build` for motion, core, theme, tailwind, ui-react, ui-svelte (`--parallel=1`), and `nx build ui-angular`, at gate 2 | "Successfully ran target build" for both                                                                                                                                                                      |
| Motion development build (`vite build --mode development`)                                                                           | green                                                                                                                                                                                                         |
| Motion `tsc --noEmit -p tsconfig.spec.json`                                                                                          | no output: no error                                                                                                                                                                                           |
| `svelte-check` (`nx typecheck ui-svelte`)                                                                                            | 1,116 files, 0 errors, 0 warnings                                                                                                                                                                             |
| `docgen` and `docgen:check`                                                                                                          | 39 component API documents generated and checked                                                                                                                                                              |
| `motion-api.mjs --check`                                                                                                             | green                                                                                                                                                                                                         |
| Doc site (`astro build`) at gate 2                                                                                                   | complete in 1 min 52 s                                                                                                                                                                                        |
| Builds at gate 3                                                                                                                     | failed: `ReferenceError: exit is not defined` rendering `/motion/roadmap` (the page printed the exit as an expression); fixed in `040ef11e` (and `69c6bf90` before it, which renamed the exit in the roadmap) |
| Doc site at gate 4                                                                                                                   | built; the built-site test passes (15 of 15)                                                                                                                                                                  |

### Motion, unit and scripts

- Unit (`vitest run --project unit`, node): 1,024 of 1,024 in 61 files at the start of gate 2; **1,028 of 1,028 in 62 files** at gate 3, after the merges of the final review.
- Scripts (`node --test scripts/*.test.mjs`): **104 of 104** at gate 2 and at gate 3 (93 at gate 1/2). They include R3, the line caps of `claims/`, and the build's export checks (S12).

### Motion, browser, full run per engine (gate 2, `vitest run --project browser`, one engine at a time)

| Engine   | Files                              | Tests                                     | Failed                                                                                              |
| -------- | ---------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Chromium | 88: 85 passed, 3 failed            | 1,448: 1,443 passed, 4 failed, 1 skipped  | `axis-split.cold` [Axis 2] and [Axis 4]; `compositor` K4; `feature-loader.cold-drivers` [Drivers 4] |
| Firefox  | 88: 85 passed, 2 failed, 1 skipped | 1,448: 1,410 passed, 2 failed, 36 skipped | `attach.cold`; `motion-complete` M7                                                                 |
| WebKit   | 88: 86 passed, 1 failed, 1 skipped | 1,448: 1,437 passed, 1 failed, 10 skipped | `attach.cold`                                                                                       |

The skips are the feature checks that are false in an engine (scroll and view timelines), as at gate 1/2.

The files that failed, re-run alone, one at a time, at gate 3 (passed of total):

| File                                          | Chromium |                 Firefox |     WebKit |
| --------------------------------------------- | -------: | ----------------------: | ---------: |
| `axis-split.cold.browser.spec.ts`             |    5 / 5 |                   5 / 5 |      5 / 5 |
| `feature-loader.cold-drivers.browser.spec.ts` |    4 / 4 |                   4 / 4 |      4 / 4 |
| `motion-complete.browser.spec.ts`             |  34 / 34 |                 34 / 34 |    34 / 34 |
| `animate.browser.spec.ts`                     |  56 / 56 |                 56 / 56 |    56 / 56 |
| `layout-loader-failure.cold.browser.spec.ts`  |    1 / 1 |                   1 / 1 |      1 / 1 |
| `attach.cold.browser.spec.ts`                 |    1 / 1 |              **failed** | **failed** |
| `compositor.browser.spec.ts`                  |    9 / 9 | not run (Chromium only) |    not run |

The failures of the full run are load: `axis-split.cold`, `feature-loader.cold-drivers`, M7 and K4 pass alone. K4 in the failing full run read "expected 953 to be less than or equal to 839" (frames, with the hold against without it, under load); alone it reads 6 frames without the hold and 0 with it (5 and 0 at gate 3). `attach.cold` in Firefox and WebKit was a real race, older than this gate (it failed at `7ed53a27` and Chromium's order of resumption hid it): `attach` bound its pending attachments two microtasks after the engine entry had evaluated, and another import of the entry could resume in between. It was fixed in `8c64ee0d` (the facade waits through `whenEngine` and the engine entry registers the presence trigger before it provides the engine). **No re-run of `attach.cold` after that fix is among the logs I read.**

### Compositor, K1 to K6 (Chromium; `compositor.browser.spec.ts`, 9 of 9 at gate 3)

Figures are the logged ones. By ruling 6 (spec section 12) none is judged: the frame times are noise and nothing goes back to the maintainer but the figures.

| Case                                                          | Reading                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K0, the reader's controls                                     | `opacity` composited; `width` not (`unsupported width (compositeFailed 8224)`); 60 main-thread animation frames in 1 s with a `width` animation running                                                                                                                                            |
| K1, an entry of `rise` played by the registry                 | two animations, both composited                                                                                                                                                                                                                                                                    |
| K2, the same entry while a hover holds the other axis (split) | 37 readings: 5 composited; one is the axis property (`unsupported --udx-motion-axis-y (compositeFailed 8192)`); 31 read `compositeFailed 4` (the log has no further reason). The entry's AnimationFrame durations: 15 frames, median 16.49 ms, longest 17.21 ms (16.3 and 17.35 in the gate 3 run) |
| K3, a hover transition played by the state tween              | one animation, composited                                                                                                                                                                                                                                                                          |
| K4, one element held by `hover`, at rest for 2 s              | main-thread animation frames: 6 without the hold, 0 with it (5 and 0 at gate 3)                                                                                                                                                                                                                    |
| K6, a state released to rest                                  | 0 animations left; layers 7 before, 5 after                                                                                                                                                                                                                                                        |

K5, one hundred frames kept by `animateStyle`, page against page (each against the page without them, measured twice; the layer count is the count of compositor layers; frame times are of one other animation, 119 frames; the screenshot figure is the byte size of a screenshot of the page, which is not saved):

| Page                       | Layers | Median frame, ms | Longest frame, ms | Screenshot, bytes |
| -------------------------- | -----: | ---------------: | ----------------: | ----------------: |
| 100 frames of `scale` kept |    107 |            16.67 |              17.2 |             9,820 |
| 100 frames of `width` kept |      5 |            16.66 |             18.45 |            13,548 |
| Without kept frames, run 1 |      5 |            16.67 |             17.51 |            13,440 |
| Without kept frames, run 2 |      5 |            16.66 |             20.17 |            13,440 |

The gate 3 run reads the same layer counts and screenshot sizes, with longest frames of 18.15, 17.72, 17.27 and 17.65 ms. The layer count agrees with F 2/5 of gate 1/2 (106 against 4). The screenshot of the `scale` page is smaller than the others by 3.6 kB; the sources give no reason, and this report states none. No verdict.

### Core

- Core unit: **361 of 361** (46 files) at gate 2 (358 at gate E).
- Core browser, full run, gate 2: 26 files, 367 tests in each engine, 366 passed and 1 failed, in Chromium, Firefox and WebKit alike. The failing file is `reserved-kinds.browser.spec.ts` ("a motion of a reserved kind bound on the component is ignored, and development names the component": `expected '' to be '1'`). It read the inline `opacity`, which a controller no longer writes: a read the migration missed. Fixed in `9a36a27c` (it reads the computed opacity). Re-run alone: **10 of 10 in Chromium** (gate 3); Firefox and WebKit are not re-run in the logs I read.
- The 18 controller specs: 298 of 298 in each engine (gate E; they are 18 of the 25 files that passed at gate 2, unchanged by the later merges apart from `reserved-kinds`).

### The adapters

| Package                  | Gate 2                    | Gate 3                                                                                      |
| ------------------------ | ------------------------- | ------------------------------------------------------------------------------------------- |
| ui-react (`vitest run`)  | 577 of 577, 59 files      | **578 of 578**, 60 files (one test more; the merges of ruling 28 fall between the two runs) |
| ui-angular (`jest`)      | **457 of 457**, 43 suites | not re-run                                                                                  |
| ui-svelte (`vitest run`) | **377 of 377**, 52 files  | not re-run                                                                                  |
| `svelte-check`           | 0 errors, 0 warnings      | not re-run                                                                                  |

### The doc suites, per file and engine

`gate2` ran them first and was killed. What it finished: `motion-step4` 4 of 4 and `motion-trace` 11 of 11 in the three engines; `motion-step3-react` 8 of 8; `motion-page-claims` 6 of 6; `animation` 52 of 52; `motion-step3-demo` 41 of 41 in Chromium, 40 and 1 skipped in Firefox, a failure in WebKit; `motion` and `pages` failed in all three engines (the locator below); `framework-urls` 15 of 15 in Chromium, and in Firefox the process was killed (`Promise resolution is still pending`). `components-box` and `recipes` did not run. `gate4` ran all of them (passed / failed / skipped):

| File (tests)             | Chromium   | Firefox    | WebKit     |
| ------------------------ | ---------- | ---------- | ---------- |
| `motion-step4`           | 4 / 0 / 0  | 4 / 0 / 0  | 4 / 0 / 0  |
| `motion-trace`           | 11 / 0 / 0 | 11 / 0 / 0 | 11 / 0 / 0 |
| `motion-step3-demo` (41) | 39 / 2 / 0 | 40 / 0 / 1 | 39 / 1 / 1 |
| `motion-step3-react`     | 8 / 0 / 0  | 8 / 0 / 0  | 8 / 0 / 0  |
| `motion` (24)            | 23 / 1 / 0 | 23 / 1 / 0 | 21 / 3 / 0 |
| `motion-page-claims`     | 6 / 0 / 0  | 6 / 0 / 0  | 6 / 0 / 0  |
| `animation` (52)         | 51 / 1 / 0 | 52 / 0 / 0 | 52 / 0 / 0 |
| `pages` (12)             | 11 / 1 / 0 | 11 / 1 / 0 | 11 / 1 / 0 |
| `framework-urls`         | 15 / 0 / 0 | 15 / 0 / 0 | 15 / 0 / 0 |
| `components-box`         | 3 / 0 / 0  | 3 / 0 / 0  | 3 / 0 / 0  |
| `recipes`                | 5 / 0 / 0  | 5 / 0 / 0  | 5 / 0 / 0  |

Node tests (no engine): `motion-examples` 4 of 4, `motion-no-disappear` 1 of 1, `motion-nav` 5 of 5, `built-site` 15 of 15.

The failures, and what the progress log says of each:

- **`motion` (the toast's exit, three engines) and `pages` (the framework readings, three engines), a locator.** The presence page has a second example now ("An exit only"), so `[data-example-panel][data-framework="react"][data-view="preview"]` matched two panels. A real defect of the tests, not flaky. Fixed in `15528f27` (the tests read the toast's block by its example name).
- **`motion-step3-demo`, the "Interrupt at 40 %" thresholds at speed 1 and 4 (Chromium, WebKit).** Flaky under load: a card started late shows no Kept, and frames under 50 a second make Kept approximate; the tests asserted on the first run. Fixed in `eba95e03` (they run again, at most five times, after a late or approximate run that misses the thresholds; a run measured exactly is judged as it is). Clean runs read A -19 %, B 86 to 87 %, C 100 % in Chromium. The same test failed in WebKit in the gate 2 run, too (39 passed, 1 failed, 1 skipped).
- **`animation` in Chromium, the root page ("plays by itself"); `motion` in WebKit, the mini-player ("grows into the player") and the rail's "Reduce motion" button.** Recorded as flaky in the progress log, with no change made. The same files passed in the gate 2 run (`animation` 52 of 52 in each engine), and the root page failed in the gate E run, too. The sources give no cause beyond load.

**No re-run of the doc suites after those two fixes is among the logs I read**, so none of `motion`, `pages` or `motion-step3-demo` is shown green by a log after the fixes. The final look of Task 54/54, step 6, is in another worktree.

## Acceptance of spec section 7, case by case

"Met" means a test of the file named exists and passed in the runs above; "partly" and "not met" say why. Browser cases ran in the three engines unless the table says Chromium. The names of the tests are not repeated; where a test carries the case's id in its title (`A1`, `S11`, `K5`) the match is by that id, and otherwise by the file and the subject.

**7.1, unit (node)**

| Case                            | Status                                                                                                                                                                                                                                                           | File                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| U1 the complete spec            | met                                                                                                                                                                                                                                                              | `packages/motion/src/define-motion.spec.ts` |
| U2 the timing plan              | met                                                                                                                                                                                                                                                              | `timing-plan.spec.ts`                       |
| U3 `springEasing`               | met                                                                                                                                                                                                                                                              | `spring-easing.spec.ts`                     |
| U4 the reader (`draw`, `along`) | met                                                                                                                                                                                                                                                              | `keyframes.spec.ts`                         |
| U5 backwards and the end frame  | met                                                                                                                                                                                                                                                              | `keyframes.spec.ts`                         |
| U6 the split, pure              | met                                                                                                                                                                                                                                                              | `channel-split.spec.ts`                     |
| U7 `readMotion`                 | met                                                                                                                                                                                                                                                              | `verbless.spec.ts`                          |
| U8 `parseOwnTransform`          | met                                                                                                                                                                                                                                                              | `flip.spec.ts`                              |
| R1 the split of `claims.ts`     | met at gate 1/2 as a pure move (no spec line changed); the two files have grown since by groups C and D (+95 lines in `claims.spec.ts`; +50 and 1 line removed in `claim-bridge.spec.ts`), so they are no longer "unedited" now. I did not read the removed line | `claims.spec.ts`, `claim-bridge.spec.ts`    |

**7.2, browser**

| Case                                                                                                          | Status                                                                                                                                                                                                                                                                                                                             | File                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| R2 the eight registry specs                                                                                   | met at gate 1/2 (table in Gate 1/2); the files were extended by later groups (393 lines added and 17 removed across `claims.browser.spec.ts` and `coexistence.browser.spec.ts` since the step's first commit; the spec names the changes C1 and A12 in section 9, and I did not read each removed line) and pass in every full run | the eight files of spec 2.1                                                                                                            |
| R3 the build after its split                                                                                  | met                                                                                                                                                                                                                                                                                                                                | `packages/motion/scripts/package-exports.test.mjs` (104 of 104)                                                                        |
| F1 to F5 the facts                                                                                            | met at gate 1/2 (45 of 45 per engine; F 1/5 and F 2/5 in Chromium)                                                                                                                                                                                                                                                                 | `engine-facts.browser.spec.ts`, `compositor.browser.spec.ts`                                                                           |
| K0 to K6 the compositor                                                                                       | met in Chromium; K5 recorded with no verdict (ruling 6)                                                                                                                                                                                                                                                                            | `compositor.browser.spec.ts`                                                                                                           |
| O1 to O7 the timing oracle                                                                                    | met (8 of 8 per engine at gate 1/2; no failure in the gate 2 full runs)                                                                                                                                                                                                                                                            | `timing-oracle.browser.spec.ts`                                                                                                        |
| M1 to M7 the motion, complete                                                                                 | met (34 of 34 per engine at gate 3; M7 failed once in a Firefox full run, load)                                                                                                                                                                                                                                                    | `motion-complete.browser.spec.ts`                                                                                                      |
| A1 to A7, A10, A11 two claims on two axes                                                                     | met; A11 failed in WebKit at group C and was fixed                                                                                                                                                                                                                                                                                 | `channel-split.browser.spec.ts`                                                                                                        |
| A8 a legacy `appear` and a new hover                                                                          | met                                                                                                                                                                                                                                                                                                                                | `coexistence.browser.spec.ts`                                                                                                          |
| A9 a layout flight and a split                                                                                | met                                                                                                                                                                                                                                                                                                                                | `layout-held-state.browser.spec.ts`                                                                                                    |
| A12 `atOnce` per channel on a split property                                                                  | met                                                                                                                                                                                                                                                                                                                                | `claims.browser.spec.ts`                                                                                                               |
| S1 the tests of `animate.browser.spec.ts`                                                                     | met (56 of 56 per engine at gate 3)                                                                                                                                                                                                                                                                                                | `animate.browser.spec.ts`                                                                                                              |
| S2 to S9, S11, S13                                                                                            | met (S2 to S5 by subject; S6, S7, S8, S9, S11 and S13 carry their ids in the titles; S11 has 13 tests, ruling 22 included)                                                                                                                                                                                                         | `animate.browser.spec.ts`                                                                                                              |
| S10 a legacy loop, then `animateStyle`, with the engine entry never loaded                                    | partly: `animateStyle` now imports the registry statically (spec 5.3), so a page where the engine never loads no longer exists for it. The cold file tests the legacy loop and the manual play at the moment the engine lands, and passes; the spec's wording of S10 was not rewritten                                             | `coexistence.cold.browser.spec.ts`                                                                                                     |
| S12 the built `animate` and `engine` entries                                                                  | met                                                                                                                                                                                                                                                                                                                                | `scripts/package-exports.test.mjs`                                                                                                     |
| C1 each of the eighteen controllers                                                                           | met: 298 of 298 per engine (gate E)                                                                                                                                                                                                                                                                                                | `packages/core/src/lib/dom/*.browser.spec.ts`                                                                                          |
| C2 a state set at once and then animated, and the reverse                                                     | met as far as I can say: the alignment sweep and each task pinned these in the 18 specs; I did not map the test titles to C2 one by one                                                                                                                                                                                            | same                                                                                                                                   |
| C3 the three adapters' unit suites                                                                            | met, unedited, up to gate E (the diff since `7ed53a27` is empty); later edits are for later fixes (the Presence test, the chip and rail-item tests, the Angular Jest setup flag). Counts: react 578, angular 457, svelte 377                                                                                                       | those suites                                                                                                                           |
| C4 the docs' browser tests that use a component                                                               | partly: green at gate 4 except the failures listed above; the fixes of `15528f27` and `eba95e03` are not shown green by a later log                                                                                                                                                                                                | `apps/doc/tests`                                                                                                                       |
| C5 the eighteen components, looked at in a browser                                                            | met (Chromium, by hand; no group E regression; D1 to D6 found and fixed)                                                                                                                                                                                                                                                           | `fixtures/components`                                                                                                                  |
| P1 `press`                                                                                                    | met                                                                                                                                                                                                                                                                                                                                | `press.browser.spec.ts`                                                                                                                |
| D1 a `disappear` motion given to `attach`, to `data-motion-presence`, to React's `presence`                   | met                                                                                                                                                                                                                                                                                                                                | `attach.browser.spec.ts`, `connect-triggers.browser.spec.ts`, `packages/ui-react/src/tests/Motion.triggers.spec.tsx`                   |
| I1 an invalid inline spec                                                                                     | partly: met in Chromium and in the React suite and `plain-page.test.mjs`; in Firefox and WebKit `attach.cold` (one of its files) failed at gate 3 and the fix (`8c64ee0d`) has no re-run in the logs I read                                                                                                                        | `attach.browser.spec.ts`, `attach-play.browser.spec.ts`, `attach.cold.browser.spec.ts`, `scripts/plain-page.test.mjs`, the React suite |
| Y1, Y2 a layout flight of a `translate: -50% 0` element; a motion that writes `transform` on a layout binding | met                                                                                                                                                                                                                                                                                                                                | `layout.browser.spec.ts`                                                                                                               |

**7.3, types**

| Case              | Status | File                                                                          |
| ----------------- | ------ | ----------------------------------------------------------------------------- |
| T1 the spec       | met    | `manifest-types.spec.ts`                                                      |
| T2 `animateStyle` | met    | `manifest-types.spec.ts`                                                      |
| T3 `press`        | met    | `manifest-types.spec.ts`, `packages/ui-react/src/tests/Motion.types.spec.tsx` |

**7.4, docs**

| Case                                                               | Status | File                                                                                                                                                                              |
| ------------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D2 no source that teaches names `disappear`                        | met    | `apps/doc/tests/motion-no-disappear.test.mjs` (1 of 1; the spec allowed "a node test beside" `motion-page-claims`), and `motion-page-claims.browser.test.mjs` (6 of 6 per engine) |
| D3 the fixture page, five figures with curves, a reduced sentence  | met    | `apps/doc/tests/motion-step4.browser.test.mjs` (4 of 4 per engine)                                                                                                                |
| D4 every example in the four frameworks or "Arrives with step 5/8" | met    | `apps/doc/tests/motion-examples.test.mjs` (4 of 4)                                                                                                                                |

## The five facts, and what each decided

The five facts (F 1/5 to F 5/5), the verdict constants (`BRIDGE = 'refreshed-hold'`, `TRANSITION_REPORT = false`, `AXIS_LIVE_END = 'sum'`) and what each decided are in Gate 1/2, sections 2 and 3; they are not repeated. What changed after them: ruling 18 changed only how the bridge is refreshed (a WAAPI ticker without target, run before the page's frame callbacks, not a `requestAnimationFrame`), not the decision; F 2/5 was re-read by K5 on the registry's real kept frames (107 layers against 5, above), which agrees with the 106 against 4 of gate 1/2 and confirms, in the registry's terms, that a held scale is a layer.

## The measures of 7.5 (`bench/step4-run.mjs`)

Run once at gate 2, in series, in the three engines, on a machine with a load average of 3.41 to 3.42, at 1280 by 720, with no CPU throttling; generated 2026-12-02T15:23:30Z. The report is `packages/motion/bench/step4-report.json` (ignored by Git: `packages/motion/.gitignore`; it is in the main checkout). Engines: Chromium 156.0.8078.4, Firefox 157.0, WebKit 27.2. The figures are observed, not judged.

**Spring sampling** (one uncached `springEasing` call, the median of 1,000). The stops, the string length and the largest gap to the analytic spring are the same in the three engines:

| Spring                                             | Stops | Easing string, chars | Largest gap | Settles, s |
| -------------------------------------------------- | ----: | -------------------: | ----------: | ---------: |
| `spring.fast.spatial` (damping 0.6, stiffness 800) |    95 |                1,754 |    0.001849 |     0.4202 |
| `spring.fast.effects` (1, 3,800)                   |    75 |                1,385 |    0.001721 |       0.15 |
| `spring.default.spatial` (0.8, 380)                |    75 |                1,382 |    0.001773 |     0.4757 |
| `spring.default.effects` (1, 1,600)                |    75 |                1,385 |    0.001718 |      0.231 |
| `spring.slow.spatial` (0.8, 200)                   |    75 |                1,382 |    0.001773 |     0.6557 |
| `spring.slow.effects` (1, 800)                     |    75 |                1,383 |    0.001721 |      0.327 |
| free (stiffness 120, damping 0.9)                  |    69 |                1,262 |    0.001781 |     0.7849 |
| free (300, 0.6)                                    |    95 |                1,754 |    0.001849 |     0.6862 |
| free (800, 0.3)                                    |   185 |                3,413 |    0.001906 |     0.8196 |

The time of an uncached call reads 0 ms for each spring in each engine, except 0.1 ms for the free spring of stiffness 800 and damping 0.3 in Chromium. The figure is rounded to 0.1 ms and is below the timer's resolution: the clock step the report records is 0.1 ms in Chromium and unknown (`null`) in Firefox and WebKit.

**A page of kept frames** (200 `animateStyle(el, frame, { atOnce: true })` calls on 200 elements, on the registry):

| Engine   | Time for 200 calls, ms | Per call, ms | `document.getAnimations()` lists |
| -------- | ---------------------: | -----------: | -------------------------------: |
| Chromium |                  106.7 |       0.5335 |                              400 |
| Firefox  |                    129 |        0.645 |                              400 |
| WebKit   |                    132 |         0.66 |                              400 |

The spec also asks for the same calls "on the commit before section 5". **The report has no such figure**: the script measures the registry only. Unknown.

**The split** (script time):

| Engine   | One element: enter, merge, animations while split, after merge | 100 elements in one task: enter, merge, animations while split, after merge |
| -------- | -------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Chromium | 8.4 ms, 1.1 ms, 5, 0                                           | 86.4 ms, 12 ms, 500, 0                                                      |
| Firefox  | 7 ms, 1 ms, 5, 0                                               | 110 ms, 25 ms, 500, 0                                                       |
| WebKit   | 13 ms, 1 ms, 5, 0                                              | 105 ms, 18 ms, 500, 0                                                       |

**The check of an inline spec** (ruling 8): `readMotion` and `validateMotionSpec` both read 0 ms in the three engines (below the timer's resolution), and the spec reads as a motion.

## The weight

Gzip bytes, level 9, from `packages/motion/size-report.json` at the step's first commit (`15513fcc`) and as committed at gate 2/2 (`7dc56ef5`, which is the file at `HEAD`). Gate 1/2's figures are in the middle column for reference. The weight is an alert, never a limit (the maintainer's rule); nothing here is called a pass or a failure. **The committed report was measured at the start of gate 2/2**: motion source commits after it (the final review's `94efafff`, `3da69bb4` and others, `870a3dc5` `preloadEngine`, `8c64ee0d`, `bfb53bab` the `atOnce` without a style read) are not in these figures.

| Entry           | 15513fcc | Gate 1/2 (`9adf7919`) | Now (`7dc56ef5`) | Difference | Cause                                                                                                                                                                                                                                                                                                 |
| --------------- | -------: | --------------------: | ---------------: | ---------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| core            |   26,484 |                26,777 |           30,637 |     +4,153 | Group B added the complete motion (timingBy, iterations, free-spring sampling, the end frame): 28,852 at the group B check. Group C: 30,336, with the validators in every build (rulings 8 and 16). 30,250 after group D. The log has no per-commit figure after that.                                |
| engine          |   16,513 |                16,568 |           22,582 |     +6,069 | Group B: 18,277. Group C: 23,200 (the split family loaded with the engine, about 3.9 kB, and the validators). Group D: 24,903 (the registry takes `animateStyle`). The lazy axis-split entry (ruling 23) took out about 2.8 kB (25,281 to 22,499 at its commit).                                      |
| states          |    3,813 |                 3,496 |            3,009 |       -804 | Fell at gate 1/2 (3,496) and in group B (2,889); the log gives no cause. 3,009 at gate 2/2.                                                                                                                                                                                                           |
| drivers         |    2,627 |                 2,627 |            2,626 |         -1 | No change (1 B).                                                                                                                                                                                                                                                                                      |
| attributes      |    1,448 |                 1,448 |            1,888 |       +440 | 1,448 through group D, 1,888 at gate 2/2. The log gives no cause. [Not checked: the commits in that span that touch the lazy loaders are rulings 10 and 23.]                                                                                                                                          |
| axis-split      |        - |                     - |            5,840 |     +5,840 | A new entry: the split per axis, loaded on demand (ruling 23; 5,834 at its commit).                                                                                                                                                                                                                   |
| core-new        |   26,828 |                26,835 |           34,075 |     +7,247 | The sum of the entries it holds: 29,989 after group B, 36,859 after C, 37,039 after D. The lazy split took about 3.5 kB out (37,350 to 33,882 at its commit).                                                                                                                                         |
| inserted        |      467 |                   467 |              467 |          0 | No change.                                                                                                                                                                                                                                                                                            |
| layout          |   14,392 |                14,392 |           15,610 |     +1,218 | Moved with the shared chunks it imports: 15,110 after group B, 15,403 after C, 15,106 after D. The percentage reading and the `transform` warning of group F fall in the span after D; the log has no figure for them alone.                                                                          |
| value           |    9,823 |                 9,823 |           11,391 |     +1,568 | Group B +150 (9,973). Group C +1,357 (11,330): a value is refused in every build (Task 44/54, part 2). 11,034 after D.                                                                                                                                                                                |
| sequence        |   13,907 |                13,907 |           18,415 |     +4,508 | Group B +1,094 (15,001). Group C +3,413 (18,414): a sequence is refused in every build (Task 44/54, part 2). 18,095 after D; the step-field refusal `eb2b8c0f` is in this span.                                                                                                                       |
| gesture         |   12,170 |                12,170 |           13,614 |     +1,444 | Group B +142 (12,312). Group C +1,248 (13,560): a gesture is refused in every build (Task 44/54, part 2).                                                                                                                                                                                             |
| text            |   11,987 |                11,987 |           13,336 |     +1,349 | Group B +1,019 (13,006): the complete motion in the files it shares. +330 since; no cause recorded.                                                                                                                                                                                                   |
| svg             |   19,877 |                19,877 |           20,762 |       +885 | Group B +889 (20,766): `draw` and `along` with the shape (rulings 14 and 15). No change since.                                                                                                                                                                                                        |
| animate         |   10,036 |                10,036 |           26,812 |    +16,776 | `animateStyle` plays through the registry and imports it statically (group D: 11,329 to 29,988). The lazy split entry and a correction of the size tooling brought it to 26,674 at their commit; 26,812 now.                                                                                          |
| continuous      |    8,265 |                 8,265 |            8,886 |       +621 | Group B +280, group C +297; no cause recorded beyond the groups.                                                                                                                                                                                                                                      |
| presets         |    2,524 |                 2,524 |            2,673 |       +149 | Group B +395 (2,919). Group C: 6,239, the spec validators in the entry. Ruling 26 registers the presets pre-validated: 5,956 to 2,636 at its commit; 2,673 now.                                                                                                                                       |
| policy          |      870 |                   870 |              870 |          0 | No change.                                                                                                                                                                                                                                                                                            |
| active          |    1,160 |                 1,160 |            1,160 |          0 | No change.                                                                                                                                                                                                                                                                                            |
| manifest        |    2,932 |                 2,932 |            3,660 |       +728 | Group C +518 (3,450): the manifest built the facts of the new model for every entry that imported it. The manifest split (`9bd76a85`) took about 300 B off most entries. 3,462 after D; +198 since, with the two new sections of ruling 27 (`verbless`, `axisProperties`) [attribution not measured]. |
| motion-css      |    2,280 |                 2,280 |            2,280 |          0 | No change.                                                                                                                                                                                                                                                                                            |
| waapi           |    1,112 |                 1,112 |            1,112 |          0 | No change.                                                                                                                                                                                                                                                                                            |
| animejs         |   14,191 |                14,191 |           14,191 |          0 | No change.                                                                                                                                                                                                                                                                                            |
| testing         |    1,542 |                 1,542 |            1,542 |          0 | No change.                                                                                                                                                                                                                                                                                            |
| scope           |    3,261 |                 3,261 |            3,626 |       +365 | Group B +177 (3,438), group C +269 (3,707), 3,628 after D; no cause recorded beyond the groups.                                                                                                                                                                                                       |
| adapter react   |    4,279 |                 4,279 |            4,279 |          0 | No change.                                                                                                                                                                                                                                                                                            |
| adapter angular |    2,395 |                 2,395 |            2,395 |          0 | No change.                                                                                                                                                                                                                                                                                            |
| adapter svelte  |    1,422 |                 1,422 |            1,422 |          0 | No change.                                                                                                                                                                                                                                                                                            |

Pages, after the first animation, React external, gzip bytes (sum of chunks gzipped one by one in brackets where the log has it):

| Moment                                                                 |                                         React presence and hover |                Plain attach and states |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------: | -------------------------------------: |
| Gate 1/2                                                               |                                                  43,936 (48,638) |                        35,595 (39,410) |
| Group B check                                                          |                                                           47,209 |                                 38,685 |
| After group C                                                          |                                                           54,169 |                                 45,935 |
| After group D                                                          |                                                           54,496 |                                 46,258 |
| Gate 2/2 (`page-weight.json`, `pageweight.log`: 51.94 kB and 43.81 kB) |                                                  51,935 (58,491) |                        43,808 (48,955) |
| Motion, for the same use (2026-11-29 report)                           | 34.3 kB: `m` + `LazyMotion` + `domAnimation` + `AnimatePresence` | 28.1 kB: `animate` + `hover` + `press` |

The figures of the last pages row were measured at gate 2/2's start. The reference pages became a script of the repository in Task 9/54, after `15513fcc`, and the report has no page figure at that commit, so the table starts at gate 1/2. The difference between the groups is explained in the weight table above and in the group C check.

## Rulings 12 to 28 (spec section 12), one line each

12. A free spring is played only if it settles within 5 s, with a damping of at least 0.2 and a stiffness of at most 100,000; anything else is refused (at the definition in every build, at run time by having no route, never a throw).
13. A backwards exit takes no delay; a play ends on a keyframe returned as written; `iterations` is a whole number; two `timingBy` keys never name the same channels.
14. The values read at the start are the first pass's only (a second animation for the first pass); a handle says where its play ends (`MotionHandle.end`); offsets never go down.
15. A shape with no dash is drawn whole: its dasharray reads as its length and its dashoffset as 0.
16. A definition throws; a motion given to be played never does: an invalid inline spec is an unread motion in every build, and `play(inline)` gives a cancelled handle.
17. Two axes with two claims run side by side; kept frames alone never split; the animations of a split property are not counted.
18. The bridge is refreshed by a target-less WAAPI ticker (approved by the maintainer, 2026-12-02).
19. A claim that starts is counted before it shows, so the split it causes is entered first.
20. An `auto` size is measured above the element's animations, by the measure itself; no file of `claims/` changes.
21. The "two sources" report is made in both orders, a covered claim included; `carry` is where a manual play starts and the registry obeys it.
22. A play is reversed on its own animations by the registry and ends on the keyframe it then heads for (approved by the maintainer, 2026-12-02; question 5 of section 10).
23. The split per axis is an entry loaded on demand: asked for when an element may need it, never waited for, and absent it is the covering of step 3/8 (approved by the maintainer).
24. An `auto` asserted on `el.style` is carried over as "at rest on `auto`"; a first-paint value under a size that rests on `auto` is removed by its controller at creation (R-g), and no adapter is edited.
25. A release shows what is kept under it, for `animateStyle` as for every event; the registry does not change, and R-b is amended (`release` only for a property never kept).
26. The presets are registered pre-validated; their validity is a test (approved by the maintainer: "Fait ce qui te semble recommandé").
27. `easingValue` is not public; the manifest gains `verbless` and `axisProperties`; `spec` and `reserved` do not change; the manifest stays at version 1.
28. A `Presence` requests the engine when it mounts; the first element it shows later plays its entry (the maintainer chose option 2).

## What is left for step 5/8 and after

From spec sections 1.2, 10 and 12 and the progress log:

- **Step 5/8**: the triggers `change`, `inView`, `focus`, app `states`, `pointer`, `loop` and the preset `spin`; the new writing of `layout`; `hold: false`; `stagger`, `split`, `shared`; `reserveMotion` by channel; the Angular and Svelte adapters (the docs show "Arrives with step 5/8" in their readings of "An exit only" until then, and case D4 allows it); the snackbar rebuilt on a motion and the `presence` trigger; the controllers' `transform` strings moved to the shorthands (`circular-progress`, `menu-motion`, `snackbar`).
- **Every removal of the old model, at the end of step 5/8**: `verb` and `disappear` in the type, `kind`, the old presets, the `slots.ts` import of the registry (`claims.ts` still imports `slots.js`), the engine loaded with the main entry, and the old path's `prepareDraw`; the old entry points keep `disappear` until then. Each old binding that moves to the registry has to keep `reverse()` (ruling 22). The audit rows `e1c18883` and `6eec8163` are restored at the end of step 5/8.
- **The two-sources report** (ruling 21) is the only word an author gets on two things written on one property until `reserveMotion` works by channel (step 5/8).
- **The MCP manifest**: the manifest stays at version 1 and only gains fields; the MCP's `MOTION_MANIFEST_SECTIONS`, which already lacks the fields of step 3/8 and now these, is updated with its tools at manifest version 2 (ruling 27).
- **Step 6/8**: the handle's `speed`, `progress`, `finish()`; sequences; the presence group; derived values.
- **With the maintainer**: the reduced-motion gap and the repeated captions of the step 3/8 demo (step 3/8 report, section 10, point 8); the presets wall (no tile for `grow`, `dip`, `trace`); ruling 15's limit (an author's `stroke-dashoffset` on a shape with no dash starts the draw off the whole stroke) and whether a dashed shape shows the half-way dash jump (not measured); the preset validation that ruling 26 settled but whose gain (about 3.3 kB on `presets`) is a figure, not a verdict.
- **Not in this report**: the result of the final look at gate 2/2 (Task 54/54, step 6), done in another worktree; a re-run of the doc suites and of `attach.cold` in Firefox and WebKit after their fixes; the page weight and the size report after the commits that followed `7dc56ef5`.

## Gate 2/2: the maintainer's look (2026-12-02)

- Final look (Task 54/54 Step 6): no blocking defect. Two fixed before the maintainer's look: the "Two motions, two axes" traces laid out as one block with one reduced-motion sentence (1af7c760), and the navigation-menu recipe's submenu kept inside its card at 375 px (fd8bb9e0; two labels shortened). Left open, minor: the "On this page" title touches the edge at 1280 px; the animateStyle options table's small monospace; the rail "Alignment" example renders top and middle alike (before step 4).
- The maintainer looked at the components and found one difference with production: the navigation rail closed less smoothly (the item's pill kept its 8 px gap for about 140 ms after the label had faded, then closed in one frame). Cause: the stagger of the gap, written for the 300 ms curve, kept under the spring since 1c32b9ad. Fixed in core (ad0468fa): on close the gap closes with the label; measured, the pill and the rail now end together (about 255 to 270 ms). The maintainer confirmed the fix.
- The maintainer accepted the step.
