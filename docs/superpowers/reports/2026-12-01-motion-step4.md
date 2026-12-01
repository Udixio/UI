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
