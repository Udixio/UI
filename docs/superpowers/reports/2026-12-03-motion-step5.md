# @udixio/motion step 5/8: report

## Sub-step 5a: gate 1/3

Gate commit: `b15072b6` on `feat/anime` (the merge of the final review's fix A; every branch of Tasks 1 to 21 was in it). Base of the sub-step: `bf22a091` (the 5a plan). Spec: `docs/superpowers/specs/2026-12-03-motion-step5-design.md` (§3 the triggers, §6 the files, §7 the acceptance, §9 the rules of a gate). Plan: `docs/superpowers/plans/2026-12-03-motion-step5a.md`, Task 22/22. The fixes made during the gate, each on a new SHA, are named in section 11; the doc suites' last run was on `6586a0ac`, in a clean worktree. The logs are in the session scratchpad (`gate-motion-browser.log`, `gate-reruns.log`, `gate-core.log`, `gate-doc.log`), not in the repository; the figures are copied here. Every figure was measured by the orchestrator; this report was written without running anything.

The maintainer committed on `feat/anime` while the gate ran, and those commits are not part of it: the scroll affordance and panel motion of the tabs (`0948b5f4`, `2c211dd0`, `e93cd7be`, and the commits around them), the theme palette docs (`d7248e1e` to `b4fbb6f1`) and the markdown mirror of the motion pages (`c163a3e3`, `14f210a5`). The tabs commits edit `packages/core`, `ui-react`, `ui-angular` and `ui-svelte` after the unit and core runs of sections 3 and 5; the logs hold no re-run of them.

### 1. Freeze

| Check              | Result                       |
| ------------------ | ---------------------------- |
| Gate SHA           | `b15072b6`                   |
| Disk (`df -h .`)   | 2.7 GB free                  |
| Memory (`free -g`) | 27 GB total, 11 GB available |

### 2. Build

`--parallel=1`, in this order: `npx nx build @udixio/motion --skip-sync`, then `@udixio/core`, `@udixio/theme`, `@udixio/tailwind`, `@udixio/ui-react`, `@udixio/ui-svelte`, `npx nx build ui-angular --skip-sync --exclude-task-dependencies`, `@udixio/mcp`. All eight exit 0.

### 3. Unit and types

| Check                              | Command                                                                                  | Result                                             |
| ---------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Motion unit                        | `npx vitest run --project unit` in `packages/motion`                                     | 1,104 of 1,104 tests, 68 files                     |
| Motion scripts (R1, the line caps) | `node --test scripts/*.test.mjs`                                                         | exit 0                                             |
| Motion types                       | `npx tsc --noEmit -p tsconfig.spec.json`                                                 | 0 errors                                           |
| `ui-react`                         | `npx vitest run`, then `tsc`                                                             | 590 of 590 tests, 59 files; tsc 0 errors           |
| `ui-angular`                       | `npx jest -c jest.config.cjs`                                                            | 457 of 457 tests, 43 suites                        |
| `ui-svelte`                        | `npx vitest run`, then `svelte-check`                                                    | 377 of 377 tests; 0 errors, 0 warnings (390 files) |
| `core` unit                        | its Vitest unit project                                                                  | 378 of 378 tests, 49 files                         |
| Adapters and core unedited         | `git diff --stat bf22a091..HEAD -- packages/ui-angular packages/ui-svelte packages/core` | empty at `b15072b6`                                |

### 4. Browser, motion

`MOTION_BROWSERS=<engine> npx vitest run --project browser <file>`, one file and one engine at a time, 98 files in Chromium and 97 in Firefox and WebKit (`compositor.browser.spec.ts` runs in Chromium only). First run, on `b15072b6`:

| Engine   | Files | Tests | Passed | Skipped | Failed |
| -------- | ----: | ----: | -----: | ------: | -----: |
| Chromium |    98 | 1,650 |  1,649 |       1 |      0 |
| Firefox  |    97 | 1,641 |  1,614 |      27 |      0 |
| WebKit   |    97 | 1,641 |  1,634 |       1 |      6 |

Skipped: Chromium `scrub` 1; Firefox `claims` 2, `channel-split` 1, `triggers/scroll` 17, `scrub` 7; WebKit `scrub` 1. Compositor (Chromium): 9 of 9. The files of this sub-step and the ones its cases touch, passed / total (the failed cells are the first run, and section 4.2 gives their outcome):

| File                                    |  Chromium |               Firefox |               WebKit |
| --------------------------------------- | --------: | --------------------: | -------------------: |
| `attach.browser.spec.ts`                |   49 / 49 |               49 / 49 |              49 / 49 |
| `attach-play.browser.spec.ts`           |   37 / 37 |               37 / 37 |              37 / 37 |
| `attachment-states.browser.spec.ts`     |     8 / 8 |                 8 / 8 |                8 / 8 |
| `claims.browser.spec.ts`                | 117 / 117 | 115 / 117 [2 skipped] | 115 / 117 [2 failed] |
| `coexistence.browser.spec.ts`           |   21 / 21 |               21 / 21 |              21 / 21 |
| `coexistence.cold.browser.spec.ts`      |     1 / 1 |                 1 / 1 |                1 / 1 |
| `connect-triggers.browser.spec.ts`      |   44 / 44 |               44 / 44 |              44 / 44 |
| `connect-triggers.cold.browser.spec.ts` |     2 / 2 |                 2 / 2 |                2 / 2 |
| `target.browser.spec.ts`                |   16 / 16 |               16 / 16 |              16 / 16 |
| `target-detach.cold.browser.spec.ts`    |     1 / 1 |                 1 / 1 |                1 / 1 |
| `split-load-failure.browser.spec.ts`    |     1 / 1 |                 1 / 1 |                1 / 1 |
| `shared.browser.spec.ts`                |   23 / 23 |               23 / 23 |              23 / 23 |
| `layout-held-state.browser.spec.ts`     |   20 / 20 |               20 / 20 |   18 / 20 [2 failed] |
| `triggers/focus.browser.spec.ts`        |   19 / 19 |               19 / 19 |              19 / 19 |
| `triggers/app-states.browser.spec.ts`   |   17 / 17 |               17 / 17 |              17 / 17 |
| `triggers/states.browser.spec.ts`       |   44 / 44 |               44 / 44 |   43 / 44 [1 failed] |
| `triggers/change.browser.spec.ts`       |   17 / 17 |               17 / 17 |              17 / 17 |
| `triggers/in-view.browser.spec.ts`      |   20 / 20 |               20 / 20 |              20 / 20 |
| `triggers/pointer.browser.spec.ts`      |   10 / 10 |               10 / 10 |              10 / 10 |
| `triggers/loop.browser.spec.ts`         |   30 / 30 |               30 / 30 |              30 / 30 |
| `triggers/layout.browser.spec.ts`       |   17 / 17 |               17 / 17 |              17 / 17 |
| `triggers/presence.browser.spec.ts`     |   34 / 34 |               34 / 34 |   33 / 34 [1 failed] |

#### 4.1 The six WebKit failures of the first run

| File                | Test                                                                                                          | Error                                                           | Kind                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------ |
| `claims`            | a periodic driver keeps its phase when its property splits, and goes on in step with its twin after the merge | Frame 0 is 0.2 px from the reference (tolerance 0.01)           | Deterministic                        |
| `claims`            | a periodic driver paused, split and resumed during the split, then merged, goes on in step with its twin      | Frame 0 is 0.099998 px from the reference (tolerance 0.01)      | Deterministic                        |
| `layout-held-state` | L3b a flight that starts during the hover transition: no jump                                                 | Frame 3 is 1.1249 px from the reference (tolerance 1)           | Deterministic                        |
| `layout-held-state` | L4d a flight that starts during the press transition: no jump                                                 | Frame 4 is 1.3581 px from the reference (tolerance 1)           | Deterministic                        |
| `triggers/states`   | hover, leave, hover, leave: the element and a twin on the same tween show the same values frame by frame      | Frame 44 is 0.004944 scale from the reference (tolerance 0.004) | Under load only (passes alone)       |
| `triggers/presence` | an entry interrupted by a backwards exit has no jump: the exit starts from the value shown                    | Frame 1 is 0.007101 scale from the reference (tolerance 0.004)  | Under load only (passes alone twice) |

Cause, found by an Opus debugger: WebKit reads a running animation at the live clock (`performance.now`), where Chromium and Firefox read it at the frame's time, except in the frame that created it. A test that reads an element and its twin at two moments of one frame therefore compares two times. The fix is in the tests only: `test-utils/sample-clock.ts`, `sampleWithTwin` (`no-jump.ts`), and the reads of `layout-held-state` with the time each value shows (`3833fb98`, `20760b03`, merged as `d3ec7705`). A new fact of the engines, "the clock of a read", is recorded in `engine-facts.browser.spec.ts`. No tolerance was changed. A bisect showed L3b and L4d already red at `81c138a3`: their earlier green was luck.

After that fix one more WebKit test went red, deterministic: `triggers/states`, "a hover, a leave and a hover again chain on the spring: the return is a live end that follows the analytic spring, and the second hover keeps its velocity" (0.825 where 0.9 is the floor). It had passed at `b15072b6` by luck, and the orchestrator reproduced it there, flipping both ways. Cause: WebKit gives `timeline` and `startTime` in whole milliseconds while the value follows the unrounded time, so the elapsed time of a hop is known to plus or minus 1 ms (16 and 17 ms flipped both ways with the load of the module). Fix: `elapsedBounds` of plus or minus 1 ms, applied only where both clocks are integers (`8930436a`, merged as `8a049351`).

#### 4.2 Re-runs

Rule 4: each fix of the gate is followed by a logged re-run of the files it touches, in the three engines. The `d3ec7705` rows are from `gate-reruns.log`; the others are from the orchestrator's ledger.

| SHA of the fix               | File                 | Chromium      | Firefox               | WebKit                            |
| ---------------------------- | -------------------- | ------------- | --------------------- | --------------------------------- |
| `d3ec7705`                   | `claims`             | 117 / 117     | 115 / 117 [2 skipped] | 117 / 117                         |
| `d3ec7705`                   | `layout-held-state`  | 20 / 20       | 20 / 20               | 20 / 20                           |
| `d3ec7705`                   | `triggers/states`    | 44 / 44       | 44 / 44               | 43 / 44 (the spring chain, above) |
| `d3ec7705`                   | `triggers/presence`  | 34 / 34       | 34 / 34               | 34 / 34                           |
| `d3ec7705`                   | `attachment-states`  | 8 / 8         | 8 / 8                 | 8 / 8                             |
| `d3ec7705`                   | `engine-facts`       | 49 / 49       | 49 / 49               | 49 / 49                           |
| `d3ec7705`                   | `test-utils/no-jump` | 8 / 8         | 8 / 8                 | 8 / 8                             |
| `8a049351`                   | `triggers/states`    | 44 / 44       | 44 / 44               | 44 / 44                           |
| `6586a0ac` and the doc fixes | the doc suites       | see section 6 | see section 6         | see section 6                     |

`engine-facts` and `no-jump` hold more tests than in the first run (47 to 49, 5 to 8): the fix added the tests of the new fact and of `sampleWithTwin`. The fixes made before the freeze (`dcf1f006`, `f02f1295`, final review A and B) are covered by the first run itself, which was made on the SHA that holds them.

#### 4.3 Tests that failed under load (rule 5)

| Test                                                                                                              | Outcome                                                                                   |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| WebKit `triggers/states`, the twin test; WebKit `triggers/presence`, "an entry interrupted by a backwards exit"   | A cause (the clock of a read) and a fix in the tests, `d3ec7705`. No retry rule.          |
| WebKit `claims` (2), `layout-held-state` L3b and L4d                                                              | Not load failures, deterministic; same cause and same fix.                                |
| WebKit `triggers/states`, the spring chain                                                                        | A cause (whole-millisecond clock) and a fix, `8a049351`.                                  |
| Chromium `animation.browser.test.mjs`, "the root page plays by itself" (one failure in the long run of section 6) | **No cause found, no retry added, watched.** It passed 5 of 5 alone and in 3 series runs. |
| WebKit `motion.browser.test.mjs`, mini-player, cover morph and HTML queue (intermittent)                          | Causes found, fixes in the tests (section 6).                                             |

### 5. Browser, core

`CORE_BROWSERS=<engine> npx vitest run --project browser <file>`, one file at a time: the components run on a main entry that now holds the engine, and their specs pass unedited. 27 files in each engine, 370 of 370 tests in Chromium, in Firefox and in WebKit (`carousel`, `circular-progress`, `component-motion`, `custom-scroll`, `date-picker`, `fab`, `fab-menu`, `linear-indeterminate`, `menu-motion`, `navigation-rail`, `navigation-rail-item`, `navigation-rail-item-container`, `reserved-kinds`, `search`, `side-sheet`, `slider`, `snackbar`, `split-button`, `state-layer`, `switch`, `tabs`, `testing/animated-style`, `text-field`, `tooltip`, and in `lib/styles` `checkbox`, `focus-indicator`, `snackbar`). This run came before the maintainer's tabs commits.

### 6. The doc

Build, once: `cd apps/doc && npm run docgen && npm run docgen:check && node scripts/motion-api.mjs --check && npx astro build`. Docgen: 39 docs. `docgen:check`: ok. `motion-api --check`: ok, with a warning that `api-LayoutMeasure` was ungrouped (fixed, `94d028eb`). `astro build`: ok. `astro preview` is not supported with the Vercel adapter, so the site was served by a static `python http.server` on `dist/client`, port 4322. Each suite ran as `MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/<file>`, one file and one engine at a time. First run:

| Suite (`apps/doc/tests/`)              | Chromium        | Firefox                    | WebKit                     |
| -------------------------------------- | --------------- | -------------------------- | -------------------------- |
| `motion-step5.browser.test.mjs`        | 25 pass, 0 fail | 25 pass, 0 fail            | 25 pass, 0 fail            |
| `motion-step4.browser.test.mjs`        | 4 pass, 0 fail  | 4 pass, 0 fail             | 4 pass, 0 fail             |
| `motion-trace.browser.test.mjs`        | 11 pass, 0 fail | 11 pass, 0 fail            | 11 pass, 0 fail            |
| `motion-step3-demo.browser.test.mjs`   | 41 pass, 0 fail | 40 pass, 0 fail, 1 skipped | 40 pass, 0 fail, 1 skipped |
| `motion-step3-react.browser.test.mjs`  | 8 pass, 0 fail  | 8 pass, 0 fail             | 8 pass, 0 fail             |
| `motion.browser.test.mjs`              | 22 pass, 2 fail | 22 pass, 2 fail            | 22 pass, 2 fail            |
| `motion-page-claims.browser.test.mjs`  | 6 pass, 0 fail  | 6 pass, 0 fail             | 6 pass, 0 fail             |
| `animation.browser.test.mjs`           | 48 pass, 4 fail | 49 pass, 3 fail            | 49 pass, 3 fail            |
| `pages.browser.test.mjs`               | 19 pass, 7 fail | 19 pass, 7 fail            | 19 pass, 7 fail            |
| `framework-urls.browser.test.mjs`      | 15 pass, 0 fail | 15 pass, 0 fail            | 15 pass, 0 fail            |
| `framework-tabs.browser.test.mjs`      | 9 pass, 0 fail  | 9 pass, 0 fail             | 9 pass, 0 fail             |
| `components-box.browser.test.mjs`      | 3 pass, 0 fail  | 3 pass, 0 fail             | 3 pass, 0 fail             |
| `recipes.browser.test.mjs`             | 5 pass, 0 fail  | 5 pass, 0 fail             | 5 pass, 0 fail             |
| `sequences-hydration.browser.test.mjs` | 1 pass, 0 fail  | 1 pass, 0 fail             | 1 pass, 0 fail             |

The `motion-step5` run in Chromium was run by hand. The node tests of the doc: `motion-examples` 17, `motion-no-disappear` 1, `motion-nav` 5, `motion-home` 7, `built-site` 16: all pass.

#### 6.1 The failures of the first run, their causes and their fixes

| Where                                                                                                                | Cause                                                                                            | Fix                                                   |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `pages`, 7 failures in each engine                                                                                   | A `settle(page, selector)` added by `49f69a75` shadowed the module's `settle(page)` by hoisting. | Renamed `settleMorph` (`ecd0fe1e`).                   |
| `motion`, the queue tests (2 in each engine); `animation`, "on the list page, Add three moves the tracks in at once" | Their selectors matched two panels since Task 21's `motion-stagger` example.                     | Scoped by `data-example` (`54683f4c`).                |
| `animation`, "the split demo keeps its preview in view"                                                              | The Emphasis page now has two long examples, correctly folded; the test counted one.             | Test scoped (`54683f4c`).                             |
| `animation`, the drawer at 375 px in WebKit                                                                          | The page is inert during the navigation swap.                                                    | The test waits for the drawer to settle (`61d13d8c`). |
| The measured weight test                                                                                             | `size-report.json` was stale since `9201014a`.                                                   | Regenerated (`69fae006`, `74ec19a1`).                 |
| `animation`, "the root page plays by itself", Chromium only                                                          | No cause found (section 4.3).                                                                    | None; watched.                                        |

These fixes were merged by `9d887103` (the tests and the size report) and `18f551de` (`LayoutMeasure`). After them, `pages` and `animation` were green in the three engines (ledger of 2026-12-04, 14:55).

`motion.browser.test.mjs` in WebKit then showed intermittent failures: the mini-player, the cover morph and the HTML queue. Three causes, three fixes in the tests (`56ff37e6`, merged as `901a2c1d`): a click made before the lazily loaded layout chunk arrived (`networkidle` was already satisfied), so the test now waits for the engine; `t0` read after the first frame (WebKit gives the `startTime` of the previous frame and a live read), so the test reads the first frame of the move; the HTML queue's button sliding under the pointer during the click. Re-run: WebKit 6 runs of 24 of 24, Chromium 24 of 24, Firefox 24 of 24.

The last change, `9344e1dd` (the fixture's look, section 9), added tests to `motion-step5`. Re-run on `6586a0ac`, in a clean worktree: `motion-step5` 28 of 28 in Chromium, 28 of 28 in Firefox, 28 of 28 in WebKit.

### 7. Sweeps

| Sweep                                                                                                                                                                                                                                                                    | Result                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The names that spec §3.1 removes (`playsWaiting`, `presenceWaiting`, `arrivedLate`, `loadEngine`, `whenEngine`, `preloadEngine`, `engineModule`, `EngineApi`, and `registerPresenceTrigger`) in `apps/doc/src`, the adapters, `packages/motion/src`, `packages/core/src` | Found nowhere.                                                                                                                                                                         |
| Throwaway `tsconfig` sweep of `apps/doc` (`apps/doc/AGENTS.md`)                                                                                                                                                                                                          | 26 errors, none in a file that 5a touched: all were there before (Navigation icons, `componentApi` indexing, the `motion-sequences-timeline` handle, the `.md.ts` params, and others). |
| Spec files changed since `bf22a091`                                                                                                                                                                                                                                      | 57 files, +7,536 lines, −888. The Sonnet final review read them against the table of Task 1/22.                                                                                        |

### 8. The measures

Reported, not judged (spec §7.5). Gzip bytes, from `size-report.json` (`node scripts/size-report.mjs`; before: `bf22a091`, after: `74ec19a1`) and `npx size-limit --json`:

| Entry                                                                                      | Before |  After | Difference | Cause                                                                                                                                     |
| ------------------------------------------------------------------------------------------ | -----: | -----: | ---------: | ----------------------------------------------------------------------------------------------------------------------------------------- |
| core                                                                                       | 30,637 | 52,752 |    +22,115 | The engine joins the main entry (spec §3.1 forecast about 22.6 kB).                                                                       |
| engine                                                                                     | 22,582 | 58,311 |    +35,729 | The entry now re-exports everything.                                                                                                      |
| states                                                                                     |  3,009 |  3,254 |       +245 | `focus`.                                                                                                                                  |
| drivers                                                                                    |  2,626 |  4,383 |     +1,757 | `pointer` and `loop`.                                                                                                                     |
| attributes                                                                                 |  1,888 |  4,683 |     +2,795 | The HTML reading of the new triggers.                                                                                                     |
| layout                                                                                     | 15,610 | 16,994 |     +1,384 | The layout events and the in-flight handover.                                                                                             |
| core-new                                                                                   | 34,075 | 38,961 |     +4,886 | [attribution not measured]                                                                                                                |
| continuous                                                                                 |  8,886 |  2,254 |     −6,632 | Counted as what it adds to the main entry (the size lines were redefined in Task 1/22): a change of the measure.                          |
| scope                                                                                      |  3,626 |  1,314 |     −2,312 | Same.                                                                                                                                     |
| manifest                                                                                   |  3,660 |  4,029 |       +369 | [attribution not measured]                                                                                                                |
| adapter react                                                                              |  4,279 |  4,459 |       +180 | `size-limit --json` read 4,464.                                                                                                           |
| value, sequence, animate, axis-split, gesture, text, svg, presets                          |        |        | −7 to +375 | Within 0.4 kB each (`value` +262, `sequence` +375, `animate` +352, `axis-split` +16, `gesture` −7, `text` +10, `svg` +11, `presets` +18). |
| inserted, policy, active, motion-css, waapi, animejs, testing, adapters angular and svelte |        |        |          0 | No change.                                                                                                                                |

Pages (`node scripts/page-weight.mjs`), after the first animation, React external, gzip (sum of chunks gzipped one by one in brackets):

| Page                     | Step 4/8, gate 2/2 |       5a, this gate |    Difference |
| ------------------------ | -----------------: | ------------------: | ------------: |
| React presence and hover |    51,935 (58,491) | 57.53 kB (64.39 kB) | about +5.6 kB |
| Plain attach and states  |    43,808 (48,955) | 49.75 kB (55.80 kB) | about +5.9 kB |

Weight is an alert, not a constraint: nothing was removed for these bytes.

### 9. The look

By the orchestrator, with Playwright in Chromium, at 1280 and 375 px, in light, in dark and with reduced motion (D6). Screenshots are in the orchestrator's scratchpad (`gate-shots/`: `gate-<width>-<light|dark|reduced>.png`, `pg-react-*`, `pg-html-*`, `sec-light-1280-*`, `comp-react`, `comp-angular`, `comp-svelte`); they are not committed.

| Page                                                                                                                      | Result                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/motion/fixtures/step5-triggers`                                                                                         | Fine in both readings. Two defects found, both fixed in `9344e1dd` (merged as `6586a0ac`): the traces of the HTML In view and Stagger figures missed the first play (their islands are now `client:load`); the Pointer tile overflowed its column (its glide is now 0 to 64 px). |
| New examples on the emphasis, reveal, scrub, loop, layout, shared-elements, lists, text, hover-press and app-states pages | Fine, in React and in HTML.                                                                                                                                                                                                                                                      |
| `/motion/fixtures/components`                                                                                             | The React, Angular and Svelte columns render; no page error.                                                                                                                                                                                                                     |

### 10. The final review

Sonnet, effort `high`, of the sub-step against spec §3, §6, §7 and the Review Focus. Seven findings and lows; all fixed before the gate.

| Fix             | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A (`b15072b6`)  | A view that a joining element watches tells it its state; a loop attached bare binds once `paused` or `essential` is given; the pointer's observer comes before its listeners (and binds with no `ResizeObserver`); a layout that attaches again keeps its box (watch and timing carried); a detach cancels the plays that wait for the text; a defined state keeps above the app states bound after it; the presence is read through its facts, not its name. |
| B (`48866959`)  | The fixture's app-states tile keeps its anchor; the legacy `data-motion-state` replay is kept; the markup stagger and split are observed and `data-motion-stagger-origin` is read; the `amount` of the markup is clamped as `attach` does.                                                                                                                                                                                                                     |
| Before the gate | `dcf1f006` (in view: an element that its scrolling ancestors clip is held while its unclipped box is out of view); `f02f1295` (shared elements: a key collision in the examples, and a hidden keyed element hands its place over from where it flies).                                                                                                                                                                                                         |

### 11. The fixes made during the gate

| SHA                    | Fix                                                                                                                 | Part restarted    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `d3ec7705`             | The clock of a read, in the tests (WebKit)                                                                          | Section 4.2       |
| `8a049351`             | The elapsed time of a spring hop to the clock's precision                                                           | Section 4.2       |
| `18f551de`, `9d887103` | Doc tests scoped and renamed, the drawer wait, the size report regenerated, `LayoutMeasure` grouped in the API page | Section 6         |
| `901a2c1d`             | WebKit doc flakes (`56ff37e6`)                                                                                      | Section 6         |
| `6586a0ac`             | The fixture's look (`9344e1dd`)                                                                                     | `motion-step5` ×3 |

### 12. Acceptance cases of spec §7 that belong to 5a

All files of the cases below ran in the three engines, with no skipped test in them, and passed (Firefox skips two tests of `claims`, which no case below uses). U1 to U5 ran in the motion unit run (section 3).

| Case                       | Test                                                                                                                                                                                                     | File                                           | Result                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------- |
| U1 the tables              | `trigger.spec.ts`                                                                                                                                                                                        | `packages/motion/src/trigger.spec.ts`          | Met                                                             |
| U2 `eventOf`               | `binders/event-of.spec.ts`                                                                                                                                                                               | `packages/motion/src/binders/event-of.spec.ts` | Met                                                             |
| U3 the HTML reading        | `html-attributes.spec.ts`                                                                                                                                                                                | `packages/motion/src/html-attributes.spec.ts`  | Met                                                             |
| U4 the cascade's group     | `stagger.spec.ts`                                                                                                                                                                                        | `packages/motion/src/stagger.spec.ts`          | Met                                                             |
| U5 the loop's type         | compiled by `tsc -p tsconfig.spec.json` (0 errors)                                                                                                                                                       | `packages/motion/src/attach.types.spec.ts`     | Met                                                             |
| R1 the cut of `attachment` | `attach`, `attach-play`, `attachment-states` and `triggers/*` pass; the caps hold (`package-exports.test.mjs`: 400 lines per file of `binders/` and `triggers/`, 950 for `attachment.ts`, which has 948) | the files named                                | Met, with edits: see M1 and 4.1                                 |
| E1                         | "attach does not import the engine entry: an element attached in a click handler plays its entry in that task, with no request for it"                                                                   | `attach.browser.spec.ts`                       | Met                                                             |
| F1                         | "F1: Tab to a link holds the frame, and a mouse click on it holds nothing"                                                                                                                               | `triggers/focus.browser.spec.ts`               | Met                                                             |
| F2                         | "F2: with within, focus moving between two children holds the frame throughout" (and four more F2 tests: leaving the group, a shadow tree, a removed child, a removed element)                           | same                                           | Met                                                             |
| F3                         | "F3: hover, focus and press on scale, started as <order>: the top is press, then focus, then hover"                                                                                                      | same                                           | Met                                                             |
| S1                         | "S1: state [open, busy] then [busy, open] ... the swap animates from the value shown with no jump"                                                                                                       | `triggers/app-states.browser.spec.ts`          | Met                                                             |
| S2                         | "S2: a state on scale and a hover on opacity run side by side ..."                                                                                                                                       | same                                           | Met                                                             |
| S3                         | "S3: a state removed while an entry plays ..."                                                                                                                                                           | same                                           | Met                                                             |
| S4                         | "S4: data-motion-state changed by the page holds and releases the named states"; "data-motion-state without a data-motion-state-* attaches no trigger: its old replay is left as it was"                 | `connect-triggers.browser.spec.ts`             | Met                                                             |
| H1                         | Six tests "H1: ..." (once per enter, leaving half-way, hovered at attach, a defined state at level 8, reduced motion, a motion that ends away from rest)                                                 | `triggers/states.browser.spec.ts`              | Met                                                             |
| C1                         | "the first value plays nothing"; "a change plays the motion once"; a change during the play, restart by default and `interrupt: carry`                                                                   | `triggers/change.browser.spec.ts`              | Met                                                             |
| C2                         | "replays it now, and reversed at half-way it ends on its first keyframe"                                                                                                                                 | same                                           | Met                                                             |
| C3                         | "plays nothing and attaches nothing again"                                                                                                                                                               | same                                           | Met                                                             |
| V1                         | "below the fold the first keyframe is held unseen, and element.style is empty"; "scrolled in, it plays once"; "with once false it plays at each entry, and holds again when it leaves"                   | `triggers/in-view.browser.spec.ts`             | Met                                                             |
| V2                         | "in view at attach it is at rest, and nothing is held"; "with playWhenVisible it plays once ..."                                                                                                         | same                                           | Met                                                             |
| V3                         | "with root, margin and amount 0.5 it plays when half of the box is inside the margin of the root, and not before"                                                                                        | same                                           | Met                                                             |
| V4                         | "under reduced motion it is at rest ..."; "without an IntersectionObserver it is at rest ..."                                                                                                            | same                                           | Met                                                             |
| P1                         | The element, another element along y, and the window as the area, at 0, 50 and 100 %                                                                                                                     | `triggers/pointer.browser.spec.ts`             | Met                                                             |
| P2                         | "the hover holds the motion while it lasts, and the release returns to the driver live, with no jump"                                                                                                    | same                                           | Met                                                             |
| L1                         | "L1: a loop of spin shows 90 degrees at a quarter of its period, by the oracle"; "L1: paused set stops it where it is, and unset it goes on from there"                                                  | `triggers/loop.browser.spec.ts`                | Met                                                             |
| L2                         | Out of view, tab hidden, reduced motion (two tests), `--udx-motion: none`, scale 0, scale 4                                                                                                              | same                                           | Met                                                             |
| L3                         | Five tests "L3: ..." and "L3 from HTML: ..."                                                                                                                                                             | same                                           | Met                                                             |
| L4                         | "L4: a loop whose opacity flashes four times a second is reported once"                                                                                                                                  | same                                           | Met                                                             |
| Y1                         | Four tests "[Y1] ..." (three items, hide and remove with presence, shown again, `watch`)                                                                                                                 | `triggers/layout.browser.spec.ts`              | Met                                                             |
| Y2                         | "[Y2] two elements with one shared, one leaving and one entering ..."                                                                                                                                    | same                                           | Met                                                             |
| Y3                         | "[Y3] layout with the old reflow on one element: one flight, the legacy one refused and reported"                                                                                                        | `coexistence.browser.spec.ts`                  | Met                                                             |
| T1                         | "cascades five items that enter in one task by visual rank, two of them with another motion"; "cascades the exits of five items as another cascade"                                                      | `target.browser.spec.ts`                       | Met                                                             |
| T2                         | "split words with inView: the words play in cascade at tight"; "a hover on the same element moves the element whole"                                                                                     | same                                           | Met                                                             |
| T3                         | "an entry whose text module fails to load plays the element whole, and makes no split"                                                                                                                   | `split-load-failure.browser.spec.ts`           | Met                                                             |
| D1                         | The previews of the pages play in HTML and in React                                                                                                                                                      | `apps/doc/tests/pages.browser.test.mjs`        | Met after `9d887103` (7 failures of the first run, section 6.1) |
| D2                         | The fixture's figures play, replay and say their reduced sentence                                                                                                                                        | `apps/doc/tests/motion-step5.browser.test.mjs` | Met: 28 of 28 ×3 on `6586a0ac`                                  |
| D5                         | `motion-api --check`, `docgen:check`, built-site                                                                                                                                                         | `apps/doc`                                     | Met (`motion-api` after `94d028eb`)                             |
| D6                         | Look at 1280 and 375 px, light, dark, reduced                                                                                                                                                            | section 9                                      | Met                                                             |
| §7.3 types                 | `tsc` of motion and `ui-react` 0 errors; `svelte-check` 0 errors; `ui-angular` by jest and its build                                                                                                     | section 3                                      | Met                                                             |

Not 5a, so not tested here: U6 to U8, B1, N1 to N3, X1, X2 and D4 (5c), B1 and D3 (5b), and the parity table A1 to A10 (gate 2/3). X2 is not met by 5a for the presence: a reversed presence entry releases its claim and returns to the natural style, not to its first keyframe; `change` ends on its first keyframe (C2) and `inView` replays from its first keyframe (M14).

R1 in numbers (`git diff --numstat bf22a091..6586a0ac`): `attach-play` +60 −0 (new cases only), `attachment-states` +61 −5, `attach` +194 −20, `triggers/presence` +6 −11 and `triggers/states` +218 −24. The deletions are the `sampleWithTwin` and `elapsedBounds` reads of the gate fixes (`attachment-states`, `presence`, `states`) and the lazy-engine cases of M1 (`attach`).

### 13. M1 to M18 of the plan, and how each ended

| #   | How it ended                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M1  | The loader went in Task 1/22 (`9610edd5`, `feat(motion)!`) and Task 2/22, against the table of Task 1/22: `attach.cold`, `preload-engine.spec` and React's `Presence.preload.spec` deleted; `coexistence.cold`, `driver-entry.cold`, `feature-loader.cold-*`, `state-entry.cold`, `engine-entry.spec`, `feature-loader.spec`, `legacy-claims.spec` and `Motion.manualPlay.spec` rewritten. No other expectation changed (section 7). |
| M2  | Task 4/22 ran after Task 3/22 (`2333008f`, merged `920ed232`).                                                                                                                                                                                                                                                                                                                                                                       |
| M3  | Task 4/22 wrote the types and the tables of every trigger; each trigger task proved itself through `attach`; HTML (Task 16) and React (Task 17) were one task each.                                                                                                                                                                                                                                                                  |
| M4  | The shared helpers are in `binders/shared.ts`; the caps are a script test (section 12, R1).                                                                                                                                                                                                                                                                                                                                          |
| M5  | S1 written first, with a release and a hold in one synchronous call: no jump in the three engines, so `ClaimRegistry` gained no method.                                                                                                                                                                                                                                                                                              |
| M6  | The default was built: the row of `layout` has `contract: 'event'` and `apart: true`, with no level (`built-in-triggers.ts`).                                                                                                                                                                                                                                                                                                        |
| M7  | The kebab name is the string everywhere (`in-view`); `TriggerFacts.key` is the property (`inView`).                                                                                                                                                                                                                                                                                                                                  |
| M8  | The examples use `step5-lift`, `step5-pulse`, `step5-dim`, `step5-glide` and `step5-breathe`, defined by the page (`step5-motions.ts`); `spin` is the only preset added.                                                                                                                                                                                                                                                             |
| M9  | `registerBuiltInBinder`, no alias; the old name is found nowhere (section 7).                                                                                                                                                                                                                                                                                                                                                        |
| M10 | `period?: TimingPlan` on the claim, planned from the loop's timing on the driver contract (`claims/drive.ts`, `claims/state.ts`).                                                                                                                                                                                                                                                                                                    |
| M11 | In 5a D1 is checked for HTML and React; the Angular and Svelte readings of a new trigger show "Arrives with step 5/8", which 5b removes.                                                                                                                                                                                                                                                                                             |
| M12 | Each option is its kebab name after `data-motion-<trigger>-`; the pointer's `axis` is `x` by default; `data-motion-focus-within` with no value is true (`html-attributes.spec.ts`, `connect-triggers`).                                                                                                                                                                                                                              |
| M13 | `Target.stagger` is a `StaggerStep` or `{ step, origin? }`, with `StaggerStep` one of `'tight'`, `'normal'` and `'loose'` (`attach.ts`).                                                                                                                                                                                                                                                                                             |
| M14 | `play({ trigger: 'in-view' })` plays from the first keyframe in place of the hold; with `once: false` the hold is made again at the next leave (two tests of `in-view.browser.spec.ts`).                                                                                                                                                                                                                                             |
| M15 | Created by the task that owns each case: `target.browser.spec.ts`, `triggers/{focus,app-states,change,in-view,pointer,loop,layout}.browser.spec.ts`, `binders/event-of.spec.ts`, `attach.types.spec.ts`; the existing files got their cases.                                                                                                                                                                                         |
| M16 | `step5-triggers.astro` holds, for each figure, the React island and the same element in `data-motion-*` attributes, side by side (`motion-step5`, 28 of 28 ×3).                                                                                                                                                                                                                                                                      |
| M17 | `packages/core` was not edited by 5a (empty diff at `b15072b6`); a grep of `loadEngine`, `preloadEngine` and `engineModule` there finds nothing; its three-engine suites pass (section 5).                                                                                                                                                                                                                                           |
| M18 | A layout on an SVG element binds nothing and is reported once, with the sentence of `LAYOUT_ON_SVG`, and does not throw (`triggers/layout.browser.spec.ts`); the legacy binding keeps its throw until 5c.                                                                                                                                                                                                                            |

Rulings made during 5a (from the ledger):

| When                      | Ruling                                                                                                                                                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task 1/22                 | `settleClaims` leaves the main entry; `legacyClaimer` comes from the bridge; the presence is registered in `attach.ts`; the size lines are redefined and `package-exports` rewritten.    |
| Task 4/22 review          | A layout in the markup given as `layout: true` or `{ watch, interrupt, timing }` was parsed as a motion, and `watch` was dead: given to Task 13.                                         |
| Task 9/22 (designer)      | `inView`: enter as displayed; leave only when fully out (thresholds `[0, amount]`); a guard lifts the hold if the held box intersects; an `amount` out of range is clamped and reported. |
| Task 12/22                | The pointer keeps the box of its area (read on enter, re-read on scroll and resize). Accepted limit: a scroll or resize re-read includes the motion's own translate once.                |
| Task 13/22 (orchestrator) | Known limit kept, the layout engine untouched: a hide before the first frame, or a root resize during an exit, makes the refresh drop the pending move, and a neighbour jumps.           |
| Task 14/22                | A reversed presence entry releases its claim and returns to the natural style (5c, X2).                                                                                                  |
| Task 18/22                | `ElementTrace` gets a `motion` start mode (with a cap and a piece target); stagger has two traces and split traces a piece; the docs' D2 rejects flat traces.                            |

### 14. Questions for the maintainer at gate 1/3

1. **The pointer before its first move** sits at progress 0: the sway card tilted −8° on load and the fixture's tile sat at the left. Spec §3.7 only rules the leave. Recommendation: the element keeps its own style until the first move.
2. **The layout engine loads on demand**: a click in the roughly 100 ms before it arrives shows the change with no flight. Preload it or not?
3. **WebKit layout handover offset**: the flight's start value is read live in the removal's flush, while its timing starts at the frame's time, so in WebKit the flight starts a few milliseconds ahead (about 1 ms in the tests, up to a frame of motion in an event handler). This is the layout engine, and the maintainer's call.
4. **React In view**: a card reached before its island hydrates stays at rest, because an element already in view at attach does not play. `playWhenVisible`, or an earlier hydration?

Known limits, written down and not decided: a layout refresh during an exit drops the pending move; a pointer's scroll re-read includes the motion's own offset once; a reversed presence entry returns to the natural style (5c, X2).

### 15. What is left for 5b

- The Angular and Svelte adapters of every trigger. Until then the pages say "Arrives with step 5/8".
- The deviations 1, 2 and 7 of spec §1.3 that 5a makes (the engine in the main entry; a loop with neither `paused` nor `essential` never throws; `state` keeps its old sense where there is no `states`, until 5c) are carried into the model spec, `docs/superpowers/specs/2026-11-28-motion-model-design.md` §9.3, by the designer (Step 12).
- When the maintainer accepts 5a: `roadmap.astro` says 5a is done, and the plan of 5b is written from that `feat/anime`.

### Unit re-run after the maintainer's commits

The maintainer's commits (tabs scroll affordance, theme palette and output snapshots) landed on `feat/anime` during the gate and touched `packages/core` and the three adapters. The unit suites were run again on `d8a019be` (orchestrator, clean worktree):

| Suite                       | Result    |
| --------------------------- | --------- |
| `packages/core` unit        | 395/395   |
| `packages/ui-react` vitest  | 602/602   |
| `packages/ui-angular` jest  | 464/464   |
| `packages/ui-svelte` vitest | 384/384   |
| `packages/motion` unit      | 1104/1104 |

## Note for gate 2/3, added 2026-12-06: the engine and tree-shaking

This section adds to the report; nothing above is changed. Sub-step 5a put the engine in the main entry (§5, §8's
`core` line, and §13: "the presence is registered in `attach.ts`"). On 2026-12-06 the maintainer asked that the main
entry be tree-shakable with no risk to "`attach` binds in its call", and the designer ruled it in the step 5/8 spec,
§3.1.1 (deviation 11 of its §1.3): the engine is reached by the static imports of `attach` and is no longer loaded for
an effect. The presence and the engine's three other binders become a table in `attachment.ts`, so the ruling of Task
1/22 quoted above is replaced when group T is made. What 5a decided and tested, that an attachment binds in its call,
is unchanged, and case E1 stays as it is.

For the gate 2/3 section, when it is written: group T comes after that gate and before group I; its tests are the
spec's §7.6; the weights it changes (`core`, `core-new`, and the lines that name files of `dist/`) are a change of
the build and of the measure, to be explained in the commit that rewrites `size-report.json`.
