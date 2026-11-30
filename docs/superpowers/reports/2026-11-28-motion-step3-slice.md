# Motion step 3/8: the step report

Date: 2026-11-30. Branch: `feat/anime`. Measured at `49b5174d`; the weight at `a816fd97`, after the event-trigger fix `14f51ae5`.

- Plan: `docs/superpowers/plans/2026-11-28-motion-step3-slice.md`, Task 35/35 · part 4/4, Step 6.
- Spec: `docs/superpowers/specs/2026-11-28-motion-step3-slice-design.md`, §6.6 (f) for the weight, §7 for the acceptance, §7.5 for the measures.
- Step range: from the plan's first commit `2f163138`. The weight starts at its parent `e8bfafbb`.

## 1. Summary

- **Spike verdict.** The decision of spec §4.2 stands: the whole channel now, split later. Gate 1/3 values: `HOLD_MODE = 'filling'`, `LIVE_END = true`, `RETURN_TO_REST = 'live-end'`, `HOLD_ABOVE_DRIVER = 'filling'`, `VIEW_TIMELINE_LIVE_END` true in Chromium and WebKit, unsupported in Firefox. Still open: the manual compositor check S 8/10, and Firefox's two-frame lag on S 3/10 (c). See section 3.
- **Weight.** The core line went from 21 161 B to 26 484 B. The engine (16 513 B), `states` (3 813 B), `drivers` (2 627 B), `attributes` (1 448 B) and `inserted` (467 B) are new entries. The React adapter went from 3 638 B to 4 279 B. The weight is an alert (§6.6): no figure below is a pass or a failure.
- **Tests.** Every suite is green except one Firefox assertion on a timing-sensitive test, hardened in `4c573ccb` (pause and `currentTime`): the file passes 37 of 37 in the three engines, and 5 of 5 Firefox runs under parallel load. See section 8.
- **Acceptance.** Spec §7 lists 76 cases (U1–U10, A1–A8, I1–I5, R1–R5, F1–F5, P1–P8, S1–S5, C1–C4, X1–X7, L1–L4, O1–O9, T1–T6). 76 are met: 72 by a named or mapped test, O5 by a browser test, and T1 to T6 by the type checks, both added in this correction. None is unverified. See section 9.

## 2. No-jump calibration (plan Task 6/35, spec §7)

The candidate criterion was: a step moves by at most 1.5 times the largest of the two steps before it, or by 0.004 of a scale. It flags healthy transitions in every engine, so it was dropped. Each engine ran eight healthy cases (hover and return, `spring.default.spatial` and `spring.fast.spatial`, at a scale of 1 and of 4) and one injected jump of 0.02 of a scale. Source: the three `motion-browser-*.log` files of the run, lines of `src/test-utils/no-jump.browser.spec.ts`.

| Engine   | Healthy: maxRatio (ratio criterion) | Healthy: maxMove (scale) | Injected 0.02: maxRatio |
| -------- | ----------------------------------- | ------------------------ | ----------------------- |
| chromium | 1.29 to 7.00                        | 0.0014 to 0.0093         | 30.30 to 30.30          |
| firefox  | 1.26 to 8.00                        | 0.0014 to 0.0095         | 31.75 to 31.75          |
| webkit   | 0.99 to 16.50                       | 0.0026 to 0.0166         | 125.00 to 125.00        |

Decision: `expectNoJump` compares with a reference only. The reference is the same transition played alone on a twin element started in the same task, read frame by frame, within 1 px or 0.004 of a scale: `NO_JUMP = { referencePx: 1, referenceScale: 0.004 }` in `packages/motion/src/test-utils/no-jump.ts` (commits `624ac3e9`, `34a0e758`, `277ee466`). The five calibration tests pass in the three engines, and the injected jump is detected.

## 3. The spike's verdict (plan Task 2/35, gate 1/3)

Full report: `docs/superpowers/reports/2026-11-28-motion-step3-c1-spike.md`.

| Variable                 | Value                                                   | Ground                                                                                                                            |
| ------------------------ | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `HOLD_MODE`              | `'filling'`                                             | The inline hold (S 10/10 a) fails in Firefox and WebKit in both orders. The filling hold passes all six variants in both engines. |
| `LIVE_END`               | `true`                                                  | S 3/10 (a) and (b) pass in the three engines.                                                                                     |
| `RETURN_TO_REST`         | `'live-end'`                                            | A release of a filling hold starts no author transition, does not jump, matches its twin, and ends at rest.                       |
| `HOLD_ABOVE_DRIVER`      | `'filling'`                                             | S 5/10 passes in the three engines.                                                                                               |
| `VIEW_TIMELINE_LIVE_END` | Chromium `true`, WebKit `true`, Firefox `'unsupported'` | S 3/10 (d) passes where `ViewTimeline` exists. Firefox uses its JavaScript driver.                                                |

- S 1, 2, 4, 5, 6 and 9 pass in the three engines. Neither fallback is triggered, and the plan does not stop.
- **Open:** S 3/10 (c). In Firefox a stylesheet rest that changes under a live end is followed two frames late, not never (spike §9.1). The spec has no rule for it. The spike sends it to the designer.
- **Open:** S 8/10 (the compositor, checked by hand in DevTools) is not done. Fact 8 of spec §4.1 stays a hypothesis. It gates nothing in step 3/8 but must be done before step 4/8 writes `channel-split.ts`.

## 4. The maintainer's answers (plan Task 1/35, Step 2)

| #   | Question                                             | Answer, date                                                                                | Decided                                                                                |
| --- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | HTML writing: one attribute per trigger (spec §9.3)  | "continue" (2026-11-29). At gate 2/3: "oui ca me semble correct autant en react qu'en HTML" | One `data-motion-<trigger>` attribute per trigger, in HTML and React                   |
| 2   | What a scale between 0 and 1 is for (spec §9.4)      | "continue" (2026-11-29), in answer to the recommendation                                    | Durations, not amplitude. The scale multiplies durations and delays, never a distance  |
| 3   | The spring of held states and the engine (spec §9.2) | At gate 2/3: "C avec WAAPI"                                                                 | Candidate C. WAAPI plays the motions. anime.js stays for the SVG morph and the easings |

Other answers from the same plan step: the core weight was "continue" (2026-11-29), superseded by the weight policy of §6.6 (alert only). On 2026-11-30 the maintainer approved the three open proposals: "Fait ce qui te semble recommandé". These are: an attachment made before the engine has landed plays no entry until step 5/8; the engine sentence of the docs (WAAPI plays motions, anime.js for the SVG morph and the easings, commit `913c925d`); and the removal of the experimental css provider (commit `5f560567`).

Settled by the designer, not the maintainer (spec revision 2, §13): question 4, ranges by track (Tasks 17/35, 18/35); question 5, the Svelte hydration signal in `inserted.ts`; question 6, the layout reaches the registry through `claim-bridge.ts`; question 7, "Hover and press" comes after Emphasis. The menu regroup of 2026-11-29 later moved that page to the Triggers section (spec §8).

## 5. Weight (spec §6.6 (f))

Figures are gzipped bytes from `packages/motion/size-report.json`, measured by `scripts/size-report.mjs`. The start is `e8bfafbb`. The end is `a816fd97`, after the event-trigger fix `14f51ae5`. The file changed in 30 commits of the step. Causes are commit subjects, with their Δ in bytes. The rows are standalone bundles, except `engine`, an increment over `core` (its figure is what it adds to `core`), and `states` and `drivers`, increments over `core` and `engine`. Adapters are the motion part of each adapter, with `@udixio/*` external.

### 5.1 Entries and adapters, start and end

| Entry        | Start | End   | Δ          | Causes (commit, Δ, subject)                                                                                                                                                                                                                                                                                                                                        |
| ------------ | ----- | ----- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `core`       | 21161 | 26484 | +5323      | 5fefb43d +3152 (group-1 reader and timing code); 5093a027 +770 and 5839244b +322 (scanner, one attribute per trigger); ca83e9d9 +347 and 2c761fdc +331 (legacy claims kept, legacy bindings claim channels); b63666c9 +1405 (engine split off the core line); e1c18883 -739 and 6eec8163 -889 (engine entry; `defineTrigger` and `readMotion` moved to the engine) |
| `engine`     | —     | 16513 | new, 16513 | created by e1c18883 (11896); b63666c9 re-measured it (-1815: what it adds to the core); largest later moves 24622d4f +1483 (remembered states), 9dddc029 +1192 (manual play), 1e335d61 +1186 (presence trigger), 6eec8163 +1102 (`defineTrigger`, `readMotion`), 2c761fdc +528 (legacy claims)                                                                     |
| `states`     | —     | 3813  | new, 3813  | created by 45c8e77d (517); 52afc4d0 +1506 (held states keep their velocity: the tween and the springs); f9c4a378 +1445 (the held-state springs measured); 24622d4f +312 (remembered states watch the phase)                                                                                                                                                        |
| `drivers`    | —     | 2627  | new, 2627  | created by 9ac00398 (86); 24622d4f +2537 (the scroll driver with its measure and ranges)                                                                                                                                                                                                                                                                           |
| `attributes` | —     | 1448  | new, 1448  | created by 5093a027 (1416); 5839244b +19 (the kinds of the markup); c5f48f53 +13                                                                                                                                                                                                                                                                                   |
| `inserted`   | —     | 467   | new, 467   | created by 9fa96dfc (371); 8c195556 +96 (a request has a start time or none)                                                                                                                                                                                                                                                                                       |
| `core-new`   | —     | 26828 | new, 26828 | created by e1c18883 (30013); b63666c9 -9969 (re-defined as `attach`, `defineMotion`, `getBinding` plus the whole engine); then the new model’s own commits (24622d4f +1372, 2c761fdc +841, 1e335d61 +1696 and others)                                                                                                                                              |
| `layout`     | 13340 | 14392 | +1052      | 5fefb43d +261; 9fa96dfc +490 (held-state flights, task 27/35); abf092f1 +85; 8c195556 +35; 52afc4d0 +24; f9c4a378 +53; ca83e9d9 +52                                                                                                                                                                                                                                |
| `value`      | 10172 | 9823  | -349       | 5fefb43d -429 (group-1 code moved to shared modules); e1c18883 +30; 24622d4f +58                                                                                                                                                                                                                                                                                   |
| `sequence`   | 13540 | 13907 | +367       | 5fefb43d +364 (group 1 re-measure); 52afc4d0 -25; 2c761fdc -22                                                                                                                                                                                                                                                                                                     |
| `gesture`    | 11822 | 12170 | +348       | 5fefb43d +284; abf092f1 +27; 026c03c0 +15 (facts of the new model)                                                                                                                                                                                                                                                                                                 |
| `text`       | 11762 | 11987 | +225       | 5fefb43d +246; 9fa96dfc +19; 52afc4d0 -76                                                                                                                                                                                                                                                                                                                          |
| `svg`        | 19893 | 19877 | -16        | 5fefb43d -14; 5f560567 -8 (experimental css provider removed)                                                                                                                                                                                                                                                                                                      |
| `animate`    | 9747  | 10036 | +289       | 5fefb43d +266; 52afc4d0 +14                                                                                                                                                                                                                                                                                                                                        |
| `continuous` | 7696  | 8265  | +569       | 5fefb43d +306; 2c761fdc +168; ca83e9d9 +98; 52afc4d0 -90 (held states)                                                                                                                                                                                                                                                                                             |
| `presets`    | 2235  | 2524  | +289       | 5fefb43d +505; 6eec8163 -241 (`defineTrigger` and `readMotion` to the engine)                                                                                                                                                                                                                                                                                      |
| `policy`     | 870   | 870   | 0          | no move                                                                                                                                                                                                                                                                                                                                                            |
| `active`     | 1160  | 1160  | 0          | no move                                                                                                                                                                                                                                                                                                                                                            |
| `manifest`   | 2883  | 2932  | +49        | 5fefb43d +44; e1c18883 +5                                                                                                                                                                                                                                                                                                                                          |
| `motion-css` | 2522  | 2280  | -242       | 5fefb43d -242 (re-measured with the fragments)                                                                                                                                                                                                                                                                                                                     |
| `css`        | 4298  | —     | removed    | removed by 5f560567 (the experimental css provider is removed)                                                                                                                                                                                                                                                                                                     |
| `waapi`      | 1095  | 1112  | +17        | 9fa96dfc +17                                                                                                                                                                                                                                                                                                                                                       |
| `animejs`    | 14191 | 14191 | 0          | no move                                                                                                                                                                                                                                                                                                                                                            |
| `testing`    | 1542  | 1542  | 0          | no move                                                                                                                                                                                                                                                                                                                                                            |
| `scope`      | 2534  | 3261  | +727       | 5fefb43d +274; ca83e9d9 +171; b3875a3b +133 (inspect and revert know triggers and claims); e1c18883 +34; 3a4cedd0 +34; c5f48f53 +32; 5839244b +31                                                                                                                                                                                                                  |

| Adapter | Start | End  | Δ    | Causes                                                                                                                            |
| ------- | ----- | ---- | ---- | --------------------------------------------------------------------------------------------------------------------------------- |
| react   | 3638  | 4279 | +641 | b3875a3b +566 (inspect and revert know triggers and claims); 34691fd2 +73 (manifest lists `ManualPlayOptions`, the React measure) |
| angular | 2395  | 2395 | 0    | no move                                                                                                                           |
| svelte  | 1375  | 1422 | +47  | 9fa96dfc +47 (the inserted entry and the Svelte motion part)                                                                      |

### 5.2 What a page downloads

Sums of the table's lines, as the spec defines them. Each line is gzipped alone, so a sum is an upper bound: a bundle that shares modules is smaller.

| Page                                     | Start  | End    | Made of                                                        |
| ---------------------------------------- | ------ | ------ | -------------------------------------------------------------- |
| Old-model page (main entry only)         | 21 161 | 26 484 | `core`                                                         |
| React page, old model                    | 24 799 | —      | React adapter 3 638 + `core` 21 161                            |
| HTML page, new model, `presence` alone   | —      | 44 445 | `core` + `attributes` + `engine`                               |
| HTML page, new model, the four triggers  | —      | 50 885 | the line above + `states` + `drivers`                          |
| React page, new model, the four triggers | —      | 53 716 | React adapter 4 279 + `core` + `engine` + `states` + `drivers` |

The HTML rows have no start figure: the new HTML writing did not exist, and the old scanner ran in `core`.

### 5.3 Other libraries

Summary of `docs/superpowers/reports/2026-11-29-motion-weight-comparison.md`, which is the full table with its method and sources. kB gzip, bundled with esbuild and bundlejs.com (`[Test]`), or quoted from the library's documentation (`[Doc]`).

| Use                           | Ours                  | Motion                                                                                          | Others                                            |
| ----------------------------- | --------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Entry and exit, hover (React) | 42.3 (46.7 in chunks) | `m` + `LazyMotion` + `domAnimation` + `AnimatePresence` 34.3; `motion` + `AnimatePresence` 50.2 | react-spring `useTransition` 18.3 (presence only) |
| Hover and press (plain JS)    | 34.0 (37.4)           | `animate` + `hover` + `press` 28.1                                                              | GSAP core 27.9                                    |
| Scroll-linked (`continuous`)  | 8.1                   | `scroll` 3.9 + `inView` 0.5                                                                     | GSAP ScrollTrigger 18.3                           |
| Layout move (`layout`)        | 14.2                  | ≈ 16.2 (`domMax` − `domAnimation`)                                                              | GSAP Flip 9.6 + core                              |

These figures were measured on 2026-11-29, before the last commits of the step. The states entry was 2.3 kB then and is 3.8 kB now (section 5.1). Re-measure before quoting them.

## 6. The measures of spec §7.5

Run once, in series, in Chromium 156.0.8078.4, Firefox 157.0 and WebKit 27.2, with `node bench/step3-run.mjs` in `packages/motion` (2026-11-30, 09:17 UTC). Load was 0.99 at the start and 4.96 at the end, below 6. No other build or test was running. The file `bench/step3-report.json` is git-ignored, so it is not committed. The figures are observational: no thresholds, and no CPU throttling.

### 6.1 The interrupted hover

A hover on `{ scale: 1.12 }`, left at 40 % of its duration. Ranges over the three browsers and both springs (`spring.default.spatial`, `spring.fast.spatial`). The reference is the same transition played alone on a twin element.

| Candidate | Scale gap after the interruption (max vs reference) | Largest velocity change ÷ reference's | Velocity in the frame after the interruption (per second) |
| --------- | --------------------------------------------------- | ------------------------------------- | --------------------------------------------------------- |
| A         | 0.0003 to 0.0042                                    | 1.00 to 1.20                          | -0.022 to 0.250                                           |
| B         | 0.0033 to 0.0069                                    | 0.95 to 1.11                          | 0.106 to 0.417                                            |
| C         | 0.0007 to 0.0009                                    | 0.99 to 1.02                          | 0.162 to 0.540                                            |

- **C** (the chosen one): the scale gap stays at 0.0007 to 0.0009 in all six runs, and the velocity change matches the reference (0.99 to 1.02).
- **B**: gap 0.0033 to 0.0069.
- **A** (the registry's own path): gap 0.0003 to 0.0042. The velocity after the interruption is near 0 for `spring.fast.spatial` (−0.02 to 0.01), but it is 0.22 to 0.25 for `spring.default.spatial`. The spec expected a velocity near 0 for A [Hyp]. The default spring does not show it.

### 6.2 The first frames of a scroll motion (`parallax`, `cover`, drivers not loaded)

Frames painted at rest before the first driven frame (cold / warm load), with native timelines and with them removed (the package's cold-test mode). The jump is 10.435 px in every case, which is the expected travel.

| Browser               | Native timelines: cold / warm | Timelines removed: cold / warm | Jump (px) |
| --------------------- | ----------------------------- | ------------------------------ | --------- |
| chromium 156.0.8078.4 | 4 / 1                         | 2 / 0                          | 10.435    |
| firefox 157.0         | 1 / 0                         | 1 / 0                          | 10.435    |
| webkit 27.2           | 0 / 0                         | 0 / 0                          | 10.435    |

### 6.3 The scale in a cascade and a sequence

At scales 0.5, 1 and 4, the three browsers agree. Cascade item delays are 0 / 25 / 50 ms at 0.5, 0 / 50 / 100 ms at 1 and 0 / 200 / 400 ms at 4. Item durations are 217.5, 435 and 1740 ms. Sequence handle durations are 455, 910 and 3640 ms. So `stagger` and `sequence` multiply their delays and offsets, and their durations, by the scale today. Nothing is changed here, as the spec asks; the answer is for step 4/8.

### 6.4 Not measured

- Svelte server content (O5): the replay on hydration before and after the change is not timed. It is covered by a browser test, `packages/tailwind/tests/motion-svelte-hydration.browser.spec.ts:85`, run in Chromium (section 8).
- Candidates B and C in weight: they are tweens of the demo fixture (`apps/doc/src/examples/react/motion-fixture-step3-tweens.ts`), not package code, so the package weight does not depend on them.

## 7. The L cases that were real (held state and layout)

The history is in `packages/motion/src/layout-held-state.browser.spec.ts`. Each case has a precondition test and a defect test.

| Case        | Failure observed                                         | Evidence                                                                                                                      | Fixed by   | Status                                    |
| ----------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------- |
| L1          | `y` jumps from −4 toward 0 at the flight start           | `it.fails` in `d7e451b4`; the observed failure named in `0e8c20c0`                                                            | `07049bbf` | Real                                      |
| L2          | The hover entry cuts the flight: 35.96 to 0 in one frame | Same                                                                                                                          | `07049bbf` | Real                                      |
| L3a         | `y` restarts from 0                                      | Same                                                                                                                          | `07049bbf` | Real                                      |
| L3b         | `y` shows −4 only at the end of the flight               | Same. The reference read was later corrected by `6a0127b6`, a timing fix of the test, not of the defect                       | `07049bbf` | Real                                      |
| L4 (a to d) | A press on `scale` during a flight                       | Added with its fix. The commit describes the defect; no red run is in the logs                                                | `07049bbf` | Real per the commit; red run not recorded |
| L5          | A hover cancelled during a flight                        | Added with its fix. The commit lists the defect: a hold, a release or `handle.cancel()` on a flying element jumped at its end | `45287d9e` | Real per the commit; red run not recorded |
| L6          | A detach during a flight                                 | Same (`forget`)                                                                                                               | `45287d9e` | Same                                      |
| L7          | An update that replaces the hover during a flight        | Same (`forget`)                                                                                                               | `45287d9e` | Same                                      |
| L8          | A kept frame removed during a flight                     | Same (kept frame removed)                                                                                                     | `45287d9e` | Same                                      |

L1 to L4 are in spec §7.2. L5 to L8 are not in the spec: they come from the history of the held-state fixes.

## 8. Verification (final run)

| Check                                        | Result                                                                                                                                                                                                                       | Source (scratchpad `p4` logs)                                                                 |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Builds: core, motion, react, angular, mcp    | Succeeded                                                                                                                                                                                                                    | `build-core.log`, `build-motion.log`, `build-react.log`, `build-angular.log`, `build-mcp.log` |
| Docs: `astro build` and `docgen`             | Build complete. 39 API documents generated and checked                                                                                                                                                                       | `astro.log` (09:41:47), `docgen.log`                                                          |
| Svelte build                                 | Succeeds: `npx nx build ui-svelte --skip-sync`. The logged first attempt named a project that does not exist                                                                                                                 | This correction (first attempt: `build-svelte.log`)                                           |
| Motion unit                                  | 52 files, 760 of 760                                                                                                                                                                                                         | `motion-unit.log`                                                                             |
| Motion scripts (`node --test`)               | 86 of 86                                                                                                                                                                                                                     | `motion-scripts.log`                                                                          |
| Motion size (`node --test`)                  | 71 of 71                                                                                                                                                                                                                     | `motion-size.log`                                                                             |
| Motion browser, Chromium                     | 1252 passed, 1 skipped, 1253 in all                                                                                                                                                                                          | `motion-browser-chromium.log`                                                                 |
| Motion browser, WebKit                       | 1252 passed, 1 skipped, 1253 in all                                                                                                                                                                                          | `motion-browser-webkit.log`                                                                   |
| Motion browser, Firefox                      | 1226 passed, 26 skipped (tests gated on a native timeline), 1 failed in the run; fixed in `4c573ccb` (below)                                                                                                                 | `motion-browser-firefox.log`                                                                  |
| Svelte server content (O5), Chromium         | 1 of 1 passed                                                                                                                                                                                                                | This correction; the command is in the note below the table                                   |
| React (vitest)                               | 59 files, 574 of 574                                                                                                                                                                                                         | `react.log`                                                                                   |
| Angular (jest)                               | 43 suites, 456 of 456                                                                                                                                                                                                        | `angular.log`                                                                                 |
| Svelte (vitest)                              | 52 files, 376 of 376                                                                                                                                                                                                         | `svelte.log`                                                                                  |
| Svelte type check (`nx typecheck ui-svelte`) | Fails on 1 error: `packages/ui-svelte/src/lib/date-picker/DatePicker.svelte:250:35`, an implicit `any`. From `d9f04c21`; this step does not touch the file                                                                   | `svelte-typecheck.log`                                                                        |
| Core unit                                    | 45 files, 358 of 358                                                                                                                                                                                                         | `core-unit.log`                                                                               |
| Core browser, Chromium, Firefox, WebKit      | 25 files, 255 of 255 in each engine                                                                                                                                                                                          | `core-browser-*.log`                                                                          |
| Doc suites, one file at a time               | All green in the three engines: animation, components-box, framework-urls, motion, motion-step3-react, motion-trace, pages, recipes. The demo suite (`motion-step3-demo`) runs in Chromium only, as the plan says (41 of 41) | `doc-*.log`                                                                                   |

**The Firefox failure.** Fixed in `4c573ccb`. The check is `src/triggers/states.browser.spec.ts:907`, in "the state tween of the states entry (spec §9.2)": "at speed 1, a hover paused at 40 percent and left keeps the velocity of its spring…". It expected `first.scale > 1.04` and read 1.01042, and it passed 3 of 3 runs alone. It read a value after a 40 % interruption in real time, so it depended on load. The test now pauses the transition and sets its `currentTime`, as spec §7 asks ("At about 40 % never depends on real time"). The file passes 37 of 37 in the three engines, and 5 of 5 Firefox runs under parallel load.

**Svelte server content (O5).** Not in the Motion browser suite: `packages/tailwind/tests/motion-svelte-hydration.browser.spec.ts` is in the tailwind `search-motion.config.mts`, but not in the package's default `vite.config.ts`, which includes `src/` only. Run it with `cd packages/tailwind && MOTION_BROWSERS=chromium npx vitest run --config search-motion.config.mts tests/motion-svelte-hydration.browser.spec.ts`. Result in Chromium: 1 of 1 passed (this correction). Firefox and WebKit are not run here.

## 9. Acceptance (spec §7)

Status: "Met" means the named or mapped test passes in the final run. "by file" means the case has no ID in its test name and is mapped by the file that holds its subject. "Unverified" means no test was found, or no log proves it.

| Case | Test (file, line)                                                                                                     | Status                       |
| ---- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| U1   | `keyframes.spec.ts` (unit, by file)                                                                                   | Met                          |
| U2   | `axis-base.spec.ts`, `keyframes.spec.ts` (by file)                                                                    | Met                          |
| U3   | `timing-plan.spec.ts` (by file)                                                                                       | Met                          |
| U4   | `reduced-form.spec.ts` (by file)                                                                                      | Met                          |
| U5   | `claims.spec.ts` (by file)                                                                                            | Met                          |
| U6   | `define-motion.spec.ts` (names checked)                                                                               | Met                          |
| U7   | `verbless.spec.ts`, `legacy-claims.spec.ts` (by file)                                                                 | Met                          |
| U8   | `trigger.spec.ts` (by file)                                                                                           | Met                          |
| U9   | `html-attributes.spec.ts` (by file)                                                                                   | Met                          |
| U10  | all 52 unit files, 760 tests                                                                                          | Met                          |
| A1   | `triggers/states.browser.spec.ts:201`                                                                                 | Met                          |
| A2   | `triggers/states.browser.spec.ts:311`                                                                                 | Met                          |
| A3   | `connect-triggers.browser.spec.ts:398`; React page `apps/doc/tests/motion-step3-react.browser.test.mjs`               | Met                          |
| A4   | `triggers/states.browser.spec.ts:329`                                                                                 | Met                          |
| A5   | `triggers/states.browser.spec.ts:387`                                                                                 | Met                          |
| A6   | `triggers/states.browser.spec.ts:423`                                                                                 | Met                          |
| A7   | `triggers/states-interruption.browser.spec.ts:356`                                                                    | Met                          |
| A8   | `triggers/states-interruption.browser.spec.ts:440`                                                                    | Met                          |
| I1   | `triggers/states-interruption.browser.spec.ts:496`                                                                    | Met                          |
| I2   | `triggers/states-interruption.browser.spec.ts:524`                                                                    | Met                          |
| I3   | `triggers/states-interruption.browser.spec.ts:554`                                                                    | Met                          |
| I4   | `triggers/states-interruption.browser.spec.ts:581`                                                                    | Met                          |
| I5   | `triggers/presence.browser.spec.ts:567`                                                                               | Met                          |
| R1   | `triggers/states.browser.spec.ts:453`                                                                                 | Met                          |
| R2   | `triggers/presence.browser.spec.ts:761`                                                                               | Met                          |
| R3   | `triggers/scroll.browser.spec.ts:453`                                                                                 | Met                          |
| R4   | `triggers/presence.browser.spec.ts:810`; `triggers/states.browser.spec.ts:489`                                        | Met                          |
| R5   | `triggers/presence.browser.spec.ts:837`; `triggers/states.browser.spec.ts:524`                                        | Met                          |
| F1   | `connect-triggers.browser.spec.ts:130` (element inserted after the scan)                                              | Met                          |
| F2   | `triggers/presence.browser.spec.ts:457`                                                                               | Met                          |
| F3   | `apps/doc/tests/motion-step3-react.browser.test.mjs:125`                                                              | Met (doc suite, 3 engines)   |
| F4   | `apps/doc/tests/motion-step3-react.browser.test.mjs:146`                                                              | Met (doc suite, 3 engines)   |
| F5   | `triggers/presence.browser.spec.ts:470`                                                                               | Met                          |
| P1   | `triggers/presence.browser.spec.ts:231`                                                                               | Met                          |
| P2   | `triggers/presence.browser.spec.ts:246`, `:264`                                                                       | Met                          |
| P3   | `triggers/presence.browser.spec.ts:279`                                                                               | Met                          |
| P4   | `triggers/presence.browser.spec.ts:312`                                                                               | Met                          |
| P5   | `triggers/presence.browser.spec.ts:329`, `:354`, `:373`                                                               | Met                          |
| P6   | `triggers/presence.browser.spec.ts:392`                                                                               | Met                          |
| P7   | `triggers/presence.browser.spec.ts:410`, `:424`, `:447`                                                               | Met                          |
| P8   | `triggers/states.browser.spec.ts:537` to `:699`; `attachment-states.browser.spec.ts:137` to `:198`                    | Met                          |
| S1   | `triggers/scroll.browser.spec.ts:420`                                                                                 | Met                          |
| S2   | `triggers/scroll.browser.spec.ts:162`; `triggers/scroll.cold.browser.spec.ts`                                         | Met                          |
| S3   | `triggers/scroll.browser.spec.ts:272`, `:358`                                                                         | Met                          |
| S4   | `triggers/scroll.browser.spec.ts:531`                                                                                 | Met                          |
| S5   | `triggers/scroll.cold.browser.spec.ts` (first frames while the drivers load; figures in section 5)                    | Met                          |
| C1   | `triggers/states-interruption.browser.spec.ts:635`                                                                    | Met                          |
| C2   | `triggers/states-interruption.browser.spec.ts:721`                                                                    | Met                          |
| C3   | `claims.browser.spec.ts:882` (kept frame; mapped by content, no ID in the name)                                       | Met                          |
| C4   | `triggers/presence.browser.spec.ts:584`; `attach-play.browser.spec.ts:271`                                            | Met                          |
| X1   | `coexistence.browser.spec.ts:193`; `connect-triggers.browser.spec.ts:374`                                             | Met                          |
| X2   | `coexistence.browser.spec.ts:205`                                                                                     | Met                          |
| X3   | `coexistence.browser.spec.ts:234`                                                                                     | Met                          |
| X4   | `coexistence.browser.spec.ts:280`; `connect-triggers.browser.spec.ts:386`                                             | Met                          |
| X5   | `coexistence.browser.spec.ts:330`, `:343`                                                                             | Met                          |
| X6   | every existing browser spec and the React, Angular and Svelte suites                                                  | Met (see section 7)          |
| X7   | `coexistence.cold.browser.spec.ts`                                                                                    | Met                          |
| L1   | `layout-held-state.browser.spec.ts:565` (precondition `:557`)                                                         | Met                          |
| L2   | `layout-held-state.browser.spec.ts:591`                                                                               | Met                          |
| L3   | `layout-held-state.browser.spec.ts:622`, `:663`                                                                       | Met                          |
| L4   | `layout-held-state.browser.spec.ts:701` to `:795`                                                                     | Met                          |
| O1   | `triggers/presence.browser.spec.ts:596`; `triggers/states.browser.spec.ts:596`; `triggers/scroll.browser.spec.ts:582` | Met                          |
| O2   | `scope.browser.spec.ts:218`, `:239`                                                                                   | Met                          |
| O3   | `connect-triggers.browser.spec.ts:422`                                                                                | Met                          |
| O4   | `attach-play.browser.spec.ts:298`                                                                                     | Met                          |
| O5   | `packages/tailwind/tests/motion-svelte-hydration.browser.spec.ts:85` (Chromium, run in section 8)                     | Met                          |
| O6   | `triggers/presence.browser.spec.ts:610`                                                                               | Met                          |
| O7   | `coexistence.browser.spec.ts:415`                                                                                     | Met                          |
| O8   | `apps/doc/tests/motion-step3-react.browser.test.mjs:164`, `:256`                                                      | Met (doc suite, 3 engines)   |
| O9   | `connect-triggers.browser.spec.ts:444` (the rejected-module part: `split-load-failure.browser.spec.ts`, by file)      | Met                          |
| T1   | `packages/motion/src/manifest-types.spec.ts:88` to `:92` (`@ts-expect-error` lines)                                   | Met (type check)             |
| T2   | `packages/motion/src/manifest-types.spec.ts:132` to `:142` (`@ts-expect-error` lines)                                 | Met (type check)             |
| T3   | `packages/motion/src/manifest-types.spec.ts:112` to `:116` (`@ts-expect-error` lines)                                 | Met (type check)             |
| T4   | `packages/ui-react/src/tests/Motion.types.spec.tsx:51`                                                                | Met (type check and runtime) |
| T5   | `packages/ui-react/src/tests/Motion.types.spec.tsx:64`                                                                | Met (type check and runtime) |
| T6   | `packages/ui-react/src/tests/Motion.types.spec.tsx:73`                                                                | Met (type check and runtime) |

Notes: `X6` is met by the full browser runs. The Firefox failure of section 8 is in a §9.2 test, not a §7 case. The `T1` to `T6` cases are compile-time checks: each `@ts-expect-error` line must fail to compile. The type checks of both spec files are clean (run in this correction; no log file).

**§7.4 (weight)**: met. `size-limit` has no limit line, the `size` suite passes (71 of 71), and `size-report.json` is regenerated. This report is the weight section.

**§7.5 (measures)**: met. The measures ran in the three engines; they are reported, not judged (section 6).

**No-jump calibration**: met, with the reference criterion (section 2).

## 10. Known limits and open points

1. **Attach before the engine.** An attachment made before the engine has landed plays no entry until step 5/8. Approved by the maintainer on 2026-11-30. Its remedy is one static import at step 5/8 (§6.6 (b)).
2. **Old path.** `claims.ts` still imports `slots.js`. The import goes at step 5/8.
3. **Legacy delays are scaled.** The scale now multiplies the delays of legacy motions too (`b697074b`). A behaviour change for the old model, to check at step 5/8.
4. **Live ends of `rotate` and `opacity` decline to candidate A.** The tween declines, and the registry plays A (spec §9.2, point 4).
5. **Firefox, S 3/10 (c).** A stylesheet rest that changes under a live end is followed two frames late. The spec has no rule for it. Open.
6. **S 8/10** (the compositor, checked by hand) is not done. It must be done before step 4/8 (section 3).
7. **The Firefox timing test** of section 8 is hardened in `4c573ccb`: the state tween's tests pause the transition and drive its `currentTime`, not real time.
8. **The reduced-motion gap and the three repeated captions on the demo.** As the step's review left them. The docs read for this report do not describe them in detail. To look at in a browser with the maintainer (the traces' captions: `apps/doc/src/components/motion/ElementTrace.tsx:214`).
9. **Prettier.** `.prettierrc` sets only `singleQuote`, so Prettier uses its default width of 80, while the step's files are written at 120 columns. Recommended: set `printWidth` to 120 in `.prettierrc` in a separate `chore` commit. To ask the maintainer first.
10. **Type check.** `ui-svelte` fails its typecheck on a pre-existing error (`d9f04c21`), outside this step (section 8).
11. **Svelte build.** `npx nx build ui-svelte --skip-sync` succeeds (section 8).
12. **MCP snapshot.** The snapshot of the bundled docs logged "Failed to load @udixio/theme, using raw config" (`build-mcp.log`). To check whether the bundled copy is affected.
13. **Untested cases.** None left: O5 has a browser test (section 8), and T1 to T6 pass the type checks (section 9).
14. **Comparison figures** predate the last commits of the step (section 5.3).
15. **Core line.** The core is 26.5 kB at the end of this step. The 25 and 27 kB line is retired (§6.6 (a)).
16. **Found by the final review, and fixed.** A defined event trigger had no reduced path: under the reduced policy it played its motion and sent its events with `reduced: false`. Fixed in `14f51ae5`: under a reduced cause it plays the reduced form of its contract (`none` by default) and sends its events with `reduced: true`. Test: `packages/motion/src/attach.browser.spec.ts:909`, attach-ping under the reduced policy.

## 11. Design questions for step 4/8

Raised by the final review; to settle before step 4/8 starts.

1. **`press` is owned twice.** `packages/core/src/lib/dom/press.ts` and `packages/motion/src/press.ts` both define `press`, each with a `keyboard` option. Which one owns it?
2. **`claims.ts` is 2 499 lines.** It holds the registry, the hand-back, the kept frames, the drivers, the external and legacy claims and the development reports. How is it split before the channel split?
3. **Twin tests share their timing.** The reference of a twin test is built with `planTiming` and `resolveWaapiTiming` (`stateTimingOf`, `packages/motion/src/triggers/states.browser.spec.ts:121`), so such a test can only catch a discontinuity, not a wrong timing that both twins share. Which test checks the timing itself?
4. **S 8/10, the compositor.** The check is manual, in DevTools. Should it be automated with a Chromium trace?
