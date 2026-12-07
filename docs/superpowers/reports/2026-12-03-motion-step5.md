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

## Sub-step 5b: gate 2/3

Gate commit: `3d68a22d`, the head of `chore/motion-gate-5b`, merged into `feat/anime` as `f9d41242`. Freeze: `95ad290c` on `feat/anime` (2026-12-05, 17:52 UTC). Base of the sub-step: `5bc9e0ef` (22 first-parent merges from the base to the freeze). The doc part of the gate ran on `4827b5b8`, then `b00afa97` and `73efdb86`, and its last run is on `73efdb86`. The measures were taken on `d0b63a35`, the tip of `feat/anime` when the last code fix of the gate landed. The tip is now `874993b1`, two commits later (`be550386`, three files under `apps/doc`), which changes no measured byte. Spec: `docs/superpowers/specs/2026-12-03-motion-step5-design.md` (§3 the triggers, §4 the adapters, §7 the acceptance, §9 the rules of a gate). Plan: `docs/superpowers/plans/2026-12-05-motion-step5b.md`, Task 16/16. The gate log, the ledger, the reviews and the run logs are in the maintainer's checkout (`.superpowers/sdd/2026-12-05-motion-step5b/`) and in the session scratchpad, not in the repository. The figures are copied from them. Section 12 was checked again for this report, and the parity test was run again in the worktree at `d0b63a35`.

**Status: the gate is not closed.** The parity table is green (43 of 43 cells found in their files, none skipped). The whole motion browser suite was green in three engines on the gate commit, and the core and doc suites on `73efdb86`, the last whole run; the last fix, the motion-box warning, has its own run (section 4.2). D3 passes in the gate worktree. One part of the brief's Step 13 does not hold: Step 3 has one red script test left, the spring resolver (section 15); the attachment cap was fixed by `4827b5b8`, and the size report by the first commit of this report. Step 9 found three things (section 9): F1 and F2 are fixed and merged (`874993b1`); F3 is a ui-angular defect that predates 5b: fixed apart (`e891d2ea`, reviewed, merged into `feat/anime`), not a 5b regression. D6: see section 13.

Merges into `feat/anime` during the gate, oldest first:

| SHA                                | Branch                            | What it brings                                                                                                                                                                                                                                                                  |
| ---------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `b45ef4eb`                         | `feat/design-plugin`              | Another session: 58 files, none under a motion path.                                                                                                                                                                                                                            |
| `f9d41242`                         | `chore/motion-gate-5b`            | The gate's fixes of the final review (I1, I2, I4), the WebKit bridge fix (C1), the hidden-presence regression specs, the model's §9.3 (`be7afcc9`, on `docs/motion-model-5b`) and the designer's rulings (`e1cbe78c`). Merged before the doc part, at the maintainer's request. |
| `19fe340b`, `cfdd1168`, `f8c7fc9e` | `docs/design-plugin-continuation` | Another session: one file each, none under a motion path.                                                                                                                                                                                                                       |
| `4827b5b8`                         | `fix/motion-gate-5b-checks`       | Lint, prettier and `attachment.ts` back under its line cap (a move of code into three modules, `a4e5d4dd`).                                                                                                                                                                     |
| `b00afa97`                         | `docs/motion-api-regen-5b`        | The regenerated `motion-api.json` (`23c21ab8`).                                                                                                                                                                                                                                 |
| `73efdb86`                         | `fix/doc-gate-5b`                 | The five doc failures of the first doc run (section 6.1).                                                                                                                                                                                                                       |
| `54bde5ba`                         | `fix/design-check-check-output`   | Another session: 35 files, none under a motion path.                                                                                                                                                                                                                            |
| `d0b63a35`                         | `fix/motion-box-warning`          | `motionBox` no longer warns "no box (`display: contents`)" for a declared element with no child (`476093ce`).                                                                                                                                                                   |
| `874993b1`                         | `fix/doc-fixture-look-5b`         | F1 and F2 of the look (section 9): `be550386`, three files under `apps/doc`, no motion path.                                                                                                                                                                                    |

### 1. Freeze

| Check                                | Result                                                                                                                                                                                  |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Freeze SHA                           | `95ad290c` on `feat/anime`, the merge of `chore/motion-step5b-look-h` (group H). The gate worktree `.claude/worktrees/gate-5a` was detached at it, with an install.                     |
| Branches                             | `chore/motion-step5b-look-h` deleted before the freeze (its last commit `ed6037d7`).                                                                                                    |
| Maintainer's checkout (`git status`) | Four untracked entries and no tracked change: `.claude/settings.local.json.bak-2026-11-04`, two `2026-11-05-…` text files, and `codex-session-01a1abeb-c621-7ea3-84f5-2d02fc6b3ec3.md`. |
| Disk (`df -h .`)                     | 234 GB, 209 GB used, 13 GB free, 95 % used.                                                                                                                                             |
| Memory (`free -g`)                   | 27 GB total, 10 GB used, 17 GB available.                                                                                                                                               |

### 2. Build

`--parallel=1`, 175 s, at `95ad290c`: the eight builds of the brief's Step 2, in its order: `@udixio/motion`, `@udixio/core`, `@udixio/theme`, `@udixio/tailwind`, `@udixio/ui-react`, `@udixio/ui-svelte`, `ui-angular` (with `--exclude-task-dependencies`), `@udixio/mcp`. All eight exit 0. The gate log records the project names; the commands are the brief's. At the gate commit the motion build exits 0 (`gate-u.log`). The builds of the two measures, at `5bc9e0ef` and at `d0b63a35`, exit 0 (section 8).

### 3. Unit and types

| Check                    | Command                                                                                                                           | At the freeze (`95ad290c`, Step 3)                                                                                             | At the gate commit (`3d68a22d`)                                                                                                                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Motion unit              | `npx vitest run --project unit` in `packages/motion`                                                                              | 70 files, 1,115 of 1,115 tests                                                                                                 | 1,125 of 1,125 tests                                                                                                                                                                                                                       |
| Motion scripts           | `node --test scripts/*.test.mjs` (the gate's script runs `node --test scripts/`)                                                  | 121 pass, 2 fail: "public spring resolver import excludes animation providers and engines" and "size-report.json is not stale" | 120 pass, 3 fail: the same two, and the line cap of `attachment.ts` (`ATTACHMENT_LINE_CAP` is 950 lines in `package-exports.test.mjs`). The file had 1,077 lines at `3d68a22d`, above the cap after I2; it has 930 lines after `4827b5b8`. |
| Motion types             | `npx tsc --noEmit -p tsconfig.spec.json` and `-p tsconfig.lib.json`                                                               | exit 0                                                                                                                         | exit 0                                                                                                                                                                                                                                     |
| Motion lint              | `npx nx run @udixio/motion:lint --skip-sync`                                                                                      | not run                                                                                                                        | exit 1 (`Failed tasks`). The gate log records 219 lint errors, "mostly pre-existing", without the scope. The errors added by 5b were fixed by `4827b5b8`.                                                                                  |
| Prettier                 | `npx prettier --check` on the files changed since the freeze (`git diff --name-only --diff-filter=AM 95ad290c HEAD`, `gate-u.sh`) | not run                                                                                                                        | exit 1: `apps/doc/src/data/motion-api.json` and `packages/motion/src/hidden-presence.browser.spec.ts`. Both pass at `d0b63a35` (checked for this report).                                                                                  |
| React                    | `npx nx run @udixio/ui-react:test --skip-sync --parallel=1`; `tsc` on the library and the specs                                   | 60 files, 619 of 619 tests (`--project unit`); `tsc` exit 0                                                                    | 626 of 626 tests; `tsc` on the library exit 0; `tsc` on the specs exit 2 with four errors in `src/tests/ContextMenu.spec.tsx` and `src/tests/ThemeProvider.spec.tsx`, which the gate log records as not touched by 5b                      |
| Angular                  | `npx nx run ui-angular:test --skip-sync --parallel=1`; `tsc`                                                                      | 45 suites, 501 of 501 tests; `tsc` exit 0                                                                                      | 45 suites pass (the test count at the gate commit is not recorded; 511 at `73efdb86`, in the last section)                                                                                                                                 |
| Svelte                   | `npx nx run ui-svelte:test --skip-sync --parallel=1`; the typecheck target                                                        | 55 files, 432 of 432 tests; `svelte-check` target ok                                                                           | 433 of 433 tests; the typecheck target ok                                                                                                                                                                                                  |
| Tailwind                 | its suite                                                                                                                         | 20 files, 80 of 80 tests                                                                                                       | not recorded                                                                                                                                                                                                                               |
| Core unit                | `npx vitest run --project unit`                                                                                                   | 49 files, 395 of 395 tests                                                                                                     | not recorded at the gate commit (396 of 396 at `73efdb86`)                                                                                                                                                                                 |
| `packages/core` unedited | `git diff --stat 5bc9e0ef..95ad290c -- packages/core`                                                                             | empty                                                                                                                          | not recorded at the gate commit: the gate fixes changed `packages/core` (`2bcbee4a` only: `tabs.behavior.ts` and its two specs; `d4028018` and `cfe7eabc` change `packages/motion` and `ui-angular`)                                       |

### 4. Browser, motion

`MOTION_BROWSERS=<engine> npx vitest run --project browser <file>`, one file and one engine at a time, in series: 103 files in each engine, and `compositor.browser.spec.ts` in Chromium (104 files there). First run, at the freeze (`gate-step4.log`):

| Engine   | Files | Passed | Failed | Skipped |
| -------- | ----: | -----: | -----: | ------: |
| Chromium |   104 |  1,720 |      1 |       1 |
| Firefox  |   103 |  1,686 |      0 |      27 |
| WebKit   |   103 |  1,711 |      1 |       1 |

The gate log counts these differently: 1,720 is its Chromium passed count, and its WebKit count of 1,712 is passed plus failed. The table gives each count separately. Skipped in the first run: Chromium `scrub` 1; Firefox `channel-split` 1, `claims` 2, `scrub` 7 and `triggers/scroll` 17; WebKit `scrub` 1. Compositor (Chromium): 9 of 9. The React browser project in Chromium: 1 file, 6 of 6 tests (`gate-step5.log`).

#### 4.1 The failures of the first run

| Test                                                  | Engine   | Cause                                                                                                                                                                     | Fix                                                                                                                                                                                                                                         |
| ----------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `triggers/states-interruption`, the C1 case (1 of 12) | WebKit   | A product defect that predates 5b: red in 4 of 5 runs alone at the freeze, and in 3 of 3 runs at `5bc9e0ef`. The bridge was not remade when an axis hold landed above it. | `bcb3d078` (the product fix; its red proof is in `channel-split`), then `685f2b35` (the test asserts the composite order in one task: red on the old sources in a whole-file run in each engine, green with the fix). Merged by `f9d41242`. |
| `target-load-failure.cold` (1 test)                   | Chromium | Failed once in the run; passed 3 of 3 alone. Not reproduced in 70 runs.                                                                                                   | No cause found. A written retry rule (section 4.3).                                                                                                                                                                                         |

#### 4.2 Re-runs

Rule 4: each fix is followed by a logged re-run of the files it touches, in the three engines. The whole motion browser suite was run again on the gate commit (`gate-r.log`, one file at a time, the full output of each file kept):

| Engine   | Files | Passed | Failed | Skipped |
| -------- | ----: | -----: | -----: | ------: |
| Chromium |   104 |  1,740 |      0 |       1 |
| Firefox  |   103 |  1,705 |      0 |      27 |
| WebKit   |   103 |  1,731 |      0 |       1 |

The gate log notes that the script printed "NO RESULT" lines for leftover `__screenshots__` directories that its glob matched; they are not test files.

Table "Re-runs": the files of this sub-step and those the fixes touched. Each cell gives the first run, then the gate commit, as passed / total, where the total is passed plus failed plus skipped:

| File                          | Chromium: first run; gate commit | Firefox: first run; gate commit              | WebKit: first run; gate commit |
| ----------------------------- | -------------------------------- | -------------------------------------------- | ------------------------------ |
| `played-motion`               | 18 / 18; 18 / 18                 | 18 / 18; 18 / 18                             | 18 / 18; 18 / 18               |
| `connect-parity`              | 20 / 20; 21 / 21                 | 20 / 20; 21 / 21                             | 20 / 20; 21 / 21               |
| `attach`                      | 49 / 49; 62 / 62                 | 49 / 49; 62 / 62                             | 49 / 49; 62 / 62               |
| `attach-play`                 | 37 / 37; 37 / 37                 | 37 / 37; 37 / 37                             | 37 / 37; 37 / 37               |
| `attachment-states`           | 8 / 8; 8 / 8                     | 8 / 8; 8 / 8                                 | 8 / 8; 8 / 8                   |
| `connect-triggers`            | 45 / 45; 45 / 45                 | 45 / 45; 45 / 45                             | 45 / 45; 45 / 45               |
| `hidden-presence`             | 6 / 6; 8 / 8                     | 6 / 6; 8 / 8                                 | 6 / 6; 8 / 8                   |
| `shared`                      | 28 / 28; 28 / 28                 | 28 / 28; 28 / 28                             | 28 / 28; 28 / 28               |
| `coexistence`                 | 21 / 21; 23 / 23                 | 21 / 21; 23 / 23                             | 21 / 21; 23 / 23               |
| `feature-loader.cold-drivers` | 3 / 3; 3 / 3                     | 3 / 3; 3 / 3                                 | 3 / 3; 3 / 3                   |
| `driver`                      | 4 / 4; 4 / 4                     | 4 / 4; 4 / 4                                 | 4 / 4; 4 / 4                   |
| `in-view`                     | 32 / 32; 32 / 32                 | 32 / 32; 32 / 32                             | 32 / 32; 32 / 32               |
| `pointer`                     | 14 / 14; 14 / 14                 | 14 / 14; 14 / 14                             | 14 / 14; 14 / 14               |
| `focus`                       | 19 / 19; 19 / 19                 | 19 / 19; 19 / 19                             | 19 / 19; 19 / 19               |
| `triggers/states`             | 44 / 44; 44 / 44                 | 44 / 44; 44 / 44                             | 44 / 44; 44 / 44               |
| `states-interruption`         | 12 / 12; 12 / 12                 | 12 / 12; 12 / 12                             | 11 / 12 [1 failed]; 12 / 12    |
| `triggers/presence`           | 34 / 34; 34 / 34                 | 34 / 34; 34 / 34                             | 34 / 34; 34 / 34               |
| `layout`                      | 66 / 66; 66 / 66                 | 66 / 66; 66 / 66                             | 66 / 66; 66 / 66               |
| `change`                      | 17 / 17; 17 / 17                 | 17 / 17; 17 / 17                             | 17 / 17; 17 / 17               |
| `loop`                        | 24 / 24; 24 / 24                 | 24 / 24; 24 / 24                             | 24 / 24; 24 / 24               |
| `app-states`                  | 17 / 17; 17 / 17                 | 17 / 17; 17 / 17                             | 17 / 17; 17 / 17               |
| `target`                      | 16 / 16; 16 / 16                 | 16 / 16; 16 / 16                             | 16 / 16; 16 / 16               |
| `motion-box`                  | 29 / 29; 29 / 29                 | 29 / 29; 29 / 29                             | 29 / 29; 29 / 29               |
| `channel-split`               | 41 / 41; 42 / 42                 | 40 / 41 [1 skipped]; 41 / 42 [1 skipped]     | 41 / 41; 42 / 42               |
| `claims`                      | 117 / 117; 117 / 117             | 115 / 117 [2 skipped]; 115 / 117 [2 skipped] | 117 / 117; 117 / 117           |
| `layout-held-state`           | 20 / 20; 20 / 20                 | 20 / 20; 20 / 20                             | 20 / 20; 20 / 20               |
| `compositor`                  | 9 / 9; 9 / 9 (Chromium only)     | not run (Chromium only)                      | not run (Chromium only)        |
| `target-load-failure.cold`    | 0 / 1 [1 failed]; 1 / 1          | 1 / 1; 1 / 1                                 | 1 / 1; 1 / 1                   |

The `motion-box` row is the gate-commit run (29 of 29 in each engine). At `73efdb86` (`gate-f.log`) it was red in each engine, with 28 passed and 1 failed of 29, after `6974cec0` (the `:scope` fix: the walk of `declaredBox` then stopped on a declared element with no child, and `motionBox` warned "no box (display: contents)" for it). `476093ce` skips that warning for a declared box. After it, `motion-box` and `presence-mark` together passed 39 of 39 in each engine (gate log). No later table of the whole suite exists.

#### 4.3 Tests that failed under load (rule 5)

| Test                                                                                         | Outcome                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chromium `target-load-failure.cold` (the one test; 1 failure in the first run, 3 of 3 alone) | No cause found; not reproduced in 70 runs. The debugger wrote a retry rule, kept in the gate log: one re-run alone is allowed, and only with the failed run's full output kept; a second failure, an opacity or timeout message, or a screenshot with hidden or cut text is a real failure. The gate's scripts keep each file's full output. On the gate commit it passed (1 of 1). Watched, with no retry added. |
| WebKit `triggers/states-interruption`, the C1 case                                           | Not a load failure: red in 4 of 5 runs alone at the freeze, and in 3 of 3 at `5bc9e0ef`. Cause and fix in section 4.1.                                                                                                                                                                                                                                                                                            |

### 5. Browser, core and React

`CORE_BROWSERS=<engine> npx vitest run --project browser <file>`, one file at a time: 28 files in each engine, 403 of 403 tests in each engine at the freeze (`gate-step5.log`), and the same counts on the gate commit (`gate-u.log`). On `73efdb86`, the last run, the same 28 files were green in each engine (`gate-f.log`): 404 of 404 tests, one more than before, in `tabs.browser.spec.ts` (41 instead of 40), the test `2bcbee4a` added. The gate log's "84×3" counts 28 files in three engines. The 28 files are `carousel`, `circular-progress`, `component-motion`, `custom-scroll`, `date-picker`, `fab`, `fab-menu`, `linear-indeterminate`, `menu-motion`, `navigation-rail`, `navigation-rail-item`, `navigation-rail-item-container`, `reserved-kinds`, `search`, `side-sheet`, `slider`, `snackbar`, `split-button`, `state-layer`, `switch`, `tab-panels`, `tabs`, `testing/animated-style`, `text-field`, `tooltip`, and in `lib/styles` `checkbox`, `focus-indicator` and `snackbar`. The freeze run came before the gate fixes, and the gate-commit run after them.

### 6. The doc

Build, once, on `b00afa97`, with the brief's commands: `npm run docgen`, `npm run docgen:check`, `node scripts/motion-api.mjs --check` and `npx astro build`. The site was served by a static server on port 4322 (`python3 -m http.server` on `dist/client`), and each suite ran as `MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/<file>`, one file and one engine at a time.

The first try, on `4827b5b8`, found `motion-api --check` red: the return type of `holdKeyframe` changed with the C1 fix (`685f2b35`). It was regenerated as `23c21ab8` (merged as `b00afa97`). `docgen` rewrote the order of the union members in 11 files under `api/`; the order is not deterministic and `docgen:check` accepts it, so those rewrites are not committed. The run restarted on `b00afa97`.

The first run on `b00afa97` found the failures of section 6.1. Its node test D3 (`motion-step5-sentences`) was red because of stale gitignored MCP bundles in the gate worktree (I3, section 10); the other eight node files were green.

#### 6.1 The failures of the first run, their causes and their fixes

| Where                                                                                                | Cause                                                                                                                 | Fix                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `motion-step5-adapters`, A10 in React and in Angular, three engines                                  | The rewritten A10 test located the host and the root wrongly. It had been merged before its browser run (section 16). | `ca8d6e03`                                                                                                                                                                                                                                  |
| `components-box`, "angular: no presence mark", three engines                                         | The ui-angular server presence mark was never removed without a bound presence: an old defect.                        | `9b9fbe0f`, redone on a rebuilt branch as `cfe7eabc` (the core's `presenceMarkTaking`, and the Angular server's write and settle), with `ca8d6e03`, `82485a34`, `d78a818e`, `842afd7c` and `2bcbee4a`. Reviewed; approved after `6974cec0`. |
| `motion-trace`, the Fast tablist timeout, three engines                                              | The trace locator, after Tabs wraps its tablist.                                                                      | `d78a818e`                                                                                                                                                                                                                                  |
| WebKit `pages` (2 tests, an "access control checks" console error) and `framework-tabs` (5 timeouts) | WebKit refused a blob-worker load during a navigation.                                                                | `842afd7c`: a scoped ignore.                                                                                                                                                                                                                |
| The tabs' overflow at mount (no red test of the first run is attributed to it in the gate log)       | The core's `resolveTabsOverflow` read a negative target as an overflow: an old defect.                                | `2bcbee4a`                                                                                                                                                                                                                                  |

Items 2 to 5 reproduce on `95ad290c` (gate log). All five files were green in three engines on a rebuilt site, with the core's dist rebuilt first. The review of `cfe7eabc` approved it after the `:scope` fix `6974cec0`; `fix/doc-gate-5b` was merged as `73efdb86`.

The final doc run, on `73efdb86` (`gate-f.log`): the three builds (`npm run docgen:check`, `node scripts/motion-api.mjs --check`, `npx astro build`) exit 0. The nine node files pass: `motion-step5-sentences` 4 of 4, `motion-step5-followups` 5 of 5, `motion-examples` 21 of 21, `motion-no-disappear` 1 of 1, `motion-nav` 5 of 5, `motion-home` 7 of 7, `motion-markdown` 16 of 16, `motion-markdown-routes` 11 of 11 and `built-site` 16 of 16. The fifteen browser suites pass in each engine:

| Suite (`apps/doc/tests/`)                |        Chromium |         Firefox |          WebKit |
| ---------------------------------------- | --------------: | --------------: | --------------: |
| `motion-step5-adapters.browser.test.mjs` | 42 pass, 0 fail | 42 pass, 0 fail | 42 pass, 0 fail |
| `motion-step5.browser.test.mjs`          | 32 pass, 0 fail | 32 pass, 0 fail | 32 pass, 0 fail |
| `motion-step4.browser.test.mjs`          |  4 pass, 0 fail |  4 pass, 0 fail |  4 pass, 0 fail |
| `motion-trace.browser.test.mjs`          | 11 pass, 0 fail | 11 pass, 0 fail | 11 pass, 0 fail |
| `motion-step3-demo.browser.test.mjs`     | 41 pass, 0 fail | 40 pass, 0 fail | 40 pass, 0 fail |
| `motion-step3-react.browser.test.mjs`    |  8 pass, 0 fail |  8 pass, 0 fail |  8 pass, 0 fail |
| `motion.browser.test.mjs`                | 24 pass, 0 fail | 24 pass, 0 fail | 24 pass, 0 fail |
| `motion-page-claims.browser.test.mjs`    |  6 pass, 0 fail |  6 pass, 0 fail |  6 pass, 0 fail |
| `animation.browser.test.mjs`             | 52 pass, 0 fail | 52 pass, 0 fail | 52 pass, 0 fail |
| `pages.browser.test.mjs`                 | 36 pass, 0 fail | 36 pass, 0 fail | 36 pass, 0 fail |
| `framework-urls.browser.test.mjs`        | 15 pass, 0 fail | 15 pass, 0 fail | 15 pass, 0 fail |
| `framework-tabs.browser.test.mjs`        |  9 pass, 0 fail |  9 pass, 0 fail |  9 pass, 0 fail |
| `components-box.browser.test.mjs`        |  4 pass, 0 fail |  4 pass, 0 fail |  4 pass, 0 fail |
| `recipes.browser.test.mjs`               |  5 pass, 0 fail |  5 pass, 0 fail |  5 pass, 0 fail |
| `sequences-hydration.browser.test.mjs`   |  1 pass, 0 fail |  1 pass, 0 fail |  1 pass, 0 fail |

`motion-step3-demo` has one skipped test in Firefox and in WebKit (first run, `gate-d.log`); `gate-f.log` does not record skips.

D3 on the gate worktree: after the MCP bundle was regenerated there (`npx tsx scripts/snapshot.ts`), the test passes 4 of 4. The final review counted about 130 hits in the stale bundles, under `packages/mcp/src/bundled/doc-src` and `packages/mcp/dist/bundled/doc-src`. The maintainer's checkout still holds the stale bundle: the sentence is still in those folders there, and the regeneration was done only in the gate worktree.

### 7. Sweeps

| Sweep                                                                                 | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Arrives with step 5/8" in `apps/doc/src`, the READMEs and `packages/mcp/src`         | None at the gate commit (gate log, Step 7).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| "HTML and React for now" in the same places                                           | Only `apps/doc/src/pages/motion/roadmap.astro`, lines 7 and 9, and the tests that forbid the phrase. The gate log says the gate edits the page in Step 13; that edit is Task 3 of this report, and D3 excludes the page on purpose until then.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Exports                                                                               | Nothing removed from the main entry of `packages/motion` or from the adapters' public files since `5bc9e0ef` (in `ui-svelte`, the line of `motionValue` and `getMotionValue` was only reformatted).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Throwaway `tsconfig` sweep of `apps/doc` (`apps/doc/AGENTS.md`)                       | 91 errors at `5bc9e0ef` and 91 at `874993b1`, the same multiset with the line numbers stripped: no new error. Paths mapped to each package's `src`, `src/examples/angular/**` excluded, `astro:content` and `import.meta.glob` errors ignored (gate log, last lines).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Spec files against N1 and N2 (`git diff --stat 5bc9e0ef..874993b1` on the spec files) | Read for this report, and the brief's "no other existing expectation changed" does not hold. Of the 48 spec files changed (+8,369 −244 lines), 19 lose or change a line. Covered by a recorded rule: N1 (the reads of the getter in the Angular specs: five, where the plan counted four, `motion.spec.ts` holds the fifth) and N2 (`motion-examples.test.mjs`: the sentence and the absent Angular and Svelte files; the framework lists of `pages.browser.test.mjs`); ruling 16, no `attach` or `update` throws (`attach.browser`, `attachment-states.browser`, `connect-triggers.cold.browser`); follow-up 4 and N17, an inView element in view at attach plays (`in-view.browser`, `target.browser`); follow-up 1 and the WebKit pointer finding (`pointer.browser`, the pointer test of `pages.browser`); gate fixes (the trace locator, the WebKit worker filter, the Svelte transition type, an import path). Formatting only: `hidden-presence`, `shared`, `motion.reserved.integration`. Not covered by a rule, and being restored on branch `test/doc-motion-examples-restore`: `motion-examples.test.mjs` lost the no-verb check of `motion-change` and `motion-change-replay` and the HTML option attributes `data-motion-in-view-once="false"`, `data-motion-pointer-axis="x"` and `data-motion-loop-paused="false"`. |

### 8. The measures

Reported, not judged (spec §7.5): weight is an alert, not a constraint. Gzip bytes of each entry of `size-report.json` (`node scripts/size-report.mjs`), at the base `5bc9e0ef` and at the gate `d0b63a35`. `npx size-limit --json` and `node scripts/page-weight.mjs` exit 0 at both (`gate-m/log.txt`).

| Entry           | Base (bytes) | Gate (bytes) | Difference |
| --------------- | -----------: | -----------: | ---------: |
| core            |       52,752 |       54,237 |     +1,485 |
| engine          |       58,311 |       59,860 |     +1,549 |
| states          |        3,254 |        3,253 |         −1 |
| drivers         |        4,383 |        4,410 |        +27 |
| attributes      |        4,683 |        4,681 |         −2 |
| axis-split      |        5,856 |        5,940 |        +84 |
| core-new        |       38,961 |       40,236 |     +1,275 |
| inserted        |          467 |          467 |          0 |
| layout          |       16,994 |       17,108 |       +114 |
| value           |       11,653 |       11,679 |        +26 |
| sequence        |       18,790 |       18,816 |        +26 |
| gesture         |       13,607 |       13,643 |        +36 |
| text            |       13,346 |       13,346 |          0 |
| svg             |       20,773 |       20,773 |          0 |
| animate         |       27,164 |       27,201 |        +37 |
| continuous      |        2,254 |        2,255 |         +1 |
| presets         |        2,691 |        2,691 |          0 |
| policy          |          870 |          870 |          0 |
| active          |        1,160 |        1,160 |          0 |
| manifest        |        4,029 |        4,029 |          0 |
| motion-css      |        2,280 |        2,280 |          0 |
| waapi           |        1,112 |        1,112 |          0 |
| animejs         |       14,191 |       14,191 |          0 |
| testing         |        1,542 |        1,542 |          0 |
| scope           |        1,314 |        1,313 |         −1 |
| adapter react   |        4,459 |        4,458 |         −1 |
| adapter angular |        2,395 |        3,581 |     +1,186 |
| adapter svelte  |        1,422 |        2,326 |       +904 |

The causes recorded in the gate log, not attributed entry by entry (the measure was not split by commit): `playedMotion` with its per-trigger variables; the containment of a failing trigger and its report; the presence-mark rule; the shared-registry rule; and, in the Angular and Svelte adapters, the attach wiring beside the legacy one.

Pages (`node scripts/page-weight.mjs`), after the first animation, React external, gzip. In brackets, the sum of the chunks gzipped one by one:

| Page                     |                Base |                Gate |          Difference |
| ------------------------ | ------------------: | ------------------: | ------------------: |
| React presence and hover | 57.53 kB (64.39 kB) | 58.93 kB (65.81 kB) | +1.40 kB (+1.42 kB) |
| Plain attach and states  | 49.75 kB (55.80 kB) | 51.10 kB (57.22 kB) | +1.35 kB (+1.42 kB) |

Weight is an alert, not a constraint: nothing was removed for these bytes.

The size report on the branch: the gate log (line 179) says `size-report.json` was "regenerated and merged". It was not: `feat/anime` at `d0b63a35` holds the 5a file (`74ec19a1`), which differs from the regenerated one in 17 values: 14 entries and the 3 adapters. The first commit of this report copies the regenerated file (`gate-m/size-report-d0b63a35.json`, the file the gate measured at `d0b63a35`) into `packages/motion/size-report.json`. The staleness test of the scripts was not run again in this worktree: it measures a build, and the worktree has none.

### 9. The look

By the orchestrator, with Playwright in Chromium, at 1280 and 375 px, in light, in dark and with reduced motion (D6), on the pages of group H and the fixture pages (gate log, Step 9):

| Finding | Where                                                                        | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F3      | `/motion/fixtures/components` at 375 px: the Angular Snackbar is full width. | Fixed apart (`e891d2ea`, reviewed, merged into `feat/anime`), not a 5b regression: a ui-angular defect that predates it. The Angular `AnchorPositioner` rendered the IconButton's tooltip surface in place before portalling it; on a server-rendered, hydrated island it stayed in the row and widened the Snackbar. It now renders nothing until the browser mounts it, as React's `isMounted` gate. `components-box` 4 of 4 in three engines after the F1 and F2 fix. |

The fix of F1 and F2 is `be550386`, on `fix/doc-fixture-look-5b`, merged into `feat/anime` as `874993b1`; it changes `apps/doc/src/examples/angular/motion-fixture-step5-adapters.ts`, `apps/doc/src/examples/svelte/motion-fixture-step5-adapters.svelte` and `apps/doc/src/pages/motion/fixtures/step5-adapters.astro`. The rule 4 re-run of the files it touches is `motion-step5-adapters` (42 of 42) and `components-box` (4 of 4), in three engines. The re-look after the fix was done by the fix's agent, with screenshots at 1280 and 375 px in light, dark and with reduced motion (`after-step5-adapters-{1280,375}-{light,dark,reduced}.png` and `after-components-*.png`), and by the orchestrator at 1280 px in light: the parity of the four columns holds.

### 10. The final review

Sonnet, effort `high`, read-only and without a browser run: `final-review.md` in the ledger folder. Verdict: the sub-step is sound, and the three adapters match React on every rule an adapter holds, with the recorded rulings (N1, N7, N10 with A8, N11, and the Angular outputs of an `@if`) as the only intended differences. No Critical finding. Four Important findings; the rest are Minor. How each Important finding ended:

| Finding | What it said                                                                                                                                     | How it ended                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| I1      | The Svelte A10 cell (the ledger's WATCH item) asserted only `hidden` and the phase, and the "recorded difference" it cited was recorded nowhere. | The fixture fix `9e4e3c6f` strengthened the A10 test. The first diagnosis, that `hidden={!shown}` was written before `setPresentByHidden` read the natural display, was checked by an Opus debugger (`50f1c330`, 8 of 8 in each of the three engines): no defect in the core; the red was a timing read taken after the exit had ended, in WebKit. The fix `2d425372` restores `hidden={!shown}` and samples A10 in the page at the start of the exit. The designer's ruling (`e1cbe78c`): the A10 row has no recorded difference, since the Svelte host stays displayed and inert while its exit plays. Merged by `f9d41242`. |
| I2      | A throwing `attach` or `update` was contained in Svelte only.                                                                                    | The designer's ruling 16 (`e1cbe78c`): the core contains a trigger that fails to start (it is not bound, the others play, and no call on an attachment throws); the adapters wrap nothing. The core change is `d4028018`, with a new parity row A11 in the four syntaxes, and Svelte's own wrapper removed. A review found one Important point, on the kind of a waiting trigger, settled by `e28248d8` (a waiting trigger keeps its kind; a failure releases it; it is taken again on a retry). Merged by `f9d41242`.                                                                                                         |
| I3      | The D3 node test was red in the maintainer's checkout, because of stale gitignored MCP bundles.                                                  | Regenerated in the gate worktree (`npx tsx scripts/snapshot.ts`): 4 of 4. The maintainer's checkout still holds the stale bundle, which git ignores and which was not regenerated there. Open: whether `mcpBundled()` in the D3 test should read only tracked paths. The review asks it; no ruling is recorded.                                                                                                                                                                                                                                                                                                                |
| I4      | Review Focus 1 had no named Svelte test.                                                                                                         | `ccaf99da` (`test/ui-svelte-review-focus-1`): 45 of 45 in the Svelte parity spec. Merged by `f9d41242`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

The Minor findings M1 to M12 are in the review file. M1 (the Svelte `transition:presence`) was ruled deferred to 5c by the designer (section 17). The others are in the deferred list of section 17.

### 11. The fixes made during the gate

| SHA                                                                                                                                                                                                                                                    | Fix                                                                                                                                                                                                                                                                                                                                   | Restarted section |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `f9d41242` (the merge of `chore/motion-gate-5b`: `9e4e3c6f`, `50f1c330`, `2d425372` for I1; `e1cbe78c`, `d4028018`, `41c3bc8c`, `2dd053ff`, `797626a9`, `e28248d8` for I2; `ccaf99da` for I4; `bcb3d078`, `685f2b35` for C1; `be7afcc9` for the model) | The final review's I1, I2 and I4; the WebKit bridge fix; the hidden-presence regression specs; the model's §9.3 and the rulings                                                                                                                                                                                                       | 3, 4.1, 10        |
| `4827b5b8` (the merge of `fix/motion-gate-5b-checks`: `edfed8ae` lint, `a4e5d4dd` refactor, `6e73ff82` prettier, `93dff209` ignore file)                                                                                                               | The errors of lint that 5b added; `attachment.ts` back under its cap; formatting. Reviewed: approved, no Critical or Important finding.                                                                                                                                                                                               | 3                 |
| `b00afa97` (`23c21ab8`)                                                                                                                                                                                                                                | `motion-api.json` regenerated                                                                                                                                                                                                                                                                                                         | 6                 |
| `73efdb86` (the merge of `fix/doc-gate-5b`: `ca8d6e03`, `9b9fbe0f` redone as `cfe7eabc` (with `82485a34`, `d78a818e`, `842afd7c`, `2bcbee4a`), and the `:scope` fix `6974cec0`)                                                                        | The five doc failures                                                                                                                                                                                                                                                                                                                 | 6                 |
| `d0b63a35` (the merge of `fix/motion-box-warning`: `476093ce`)                                                                                                                                                                                         | `motionBox` no longer warns "no box (display: contents)" for a declared element with no child: after `6974cec0`, the walk of `declaredBox` stops on such an element and the check took it for an undeclared box. Red at `73efdb86` (28 of 29 in each engine), `motion-box` and `presence-mark` 39 of 39 in each engine after the fix. | 4.2               |

### 12. The parity table, cell by cell (spec §7.2)

`packages/motion/scripts/parity-table.json` holds 11 rows, A1 to A11, each with its cells. `packages/motion/scripts/parity-table.test.mjs` checks the table against its files: each cell has a test with the exact title `<id>: <scenario>` that is not skipped; no parity file holds an id the table lacks; no parity file skips a test. It passes, 14 of 14 with no skip, at `d0b63a35` (re-run for this report: `node --test packages/motion/scripts/parity-table.test.mjs`, exit 0). For this report, each cell's file was read as well: the title was found, not skipped, in 43 of 43 cells. A10 has no HTML cell, by design; the test asserts it.

The files: React `packages/ui-react/src/tests/Motion.parity.integration.spec.tsx`; Angular `packages/ui-angular/src/lib/motion/motion.parity.integration.spec.ts`; Svelte `packages/ui-svelte/src/lib/motion/motion.parity.integration.spec.ts` (A5 in `motion.parity.hydration.integration.spec.ts`, in the same folder); HTML `packages/motion/src/connect-parity.browser.spec.ts`.

| Row | Scenario                                                                   | React | Angular | Svelte | HTML    |
| --- | -------------------------------------------------------------------------- | ----- | ------- | ------ | ------- |
| A1  | each of the eleven triggers attaches, and detaches with the element        | found | found   | found  | found   |
| A2  | an input that changes updates in place: a held hover survives it           | found | found   | found  | found   |
| A3  | an element removed plays its exit before it leaves; coming back cancels it | found | found   | found  | found   |
| A4  | present with hidden: hidden on the server, shown with its entry            | found | found   | found  | found   |
| A5  | hydrated content plays no entry; an element inserted later plays it        | found | found   | found  | found   |
| A6  | the first element shown by a click plays its entry                         | found | found   | found  | found   |
| A7  | watch, paused and state change alone, with no new attachment               | found | found   | found  | found   |
| A8  | the start and end events reach the adapter's own listener, once            | found | found   | found  | found   |
| A9  | the controls: play({ trigger }) and binding(trigger)                       | found | found   | found  | found   |
| A10 | on a Udixio component: the host carries the state, the root the pixels     | found | found   | found  | no cell |
| A11 | A trigger that fails to start throws nothing; the others play              | found | found   | found  | found   |

The React, Angular and Svelte cells run in their unit suites, which were green at the gate commit (React 626 of 626, Angular 45 suites, Svelte 433 of 433). The HTML cells run in the browser: `connect-parity.browser.spec.ts` passed 21 of 21 in each engine on the gate commit (20 of 20 at the freeze, before A11 was added).

### 13. B1 and D1 to D6

B1 is a browser row of spec §7.2 ("Browser, three engines"): the presence of `rise` and `fade` across the breakpoint, and the hover that the variable turns off. D1 to D6 are the docs rows of spec §7.4. D4 belongs to 5c, and is not due here.

| Item | Requirement                                                                                                                                                                  | Met?                                                                 | Evidence                                                                                                                                                                                                                                                                              |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1   | `md:motion-enter-[fade]` on an element with `presence="rise"`, at each side of the breakpoint; `motion-hover-none`: `rise` below, `fade` above, and the hover holds nothing. | Met                                                                  | `packages/motion/src/played-motion.browser.spec.ts`: "B1: a presence of rise plays rise below the breakpoint and fade above it" and "B1: with --udx-motion-hover: none the hover holds nothing". 18 of 18 in each engine, at the freeze and on the gate commit.                       |
| D1   | Each page of §8 has its four readings, and its preview plays in each (`pages.browser.test.mjs`).                                                                             | Met on `73efdb86`                                                    | `pages` passed 36 of 36 in each engine on `73efdb86`.                                                                                                                                                                                                                                 |
| D2   | The fixture page of the sub-step: every figure plays, replays, and says its reduced sentence (the spec names `motion-step5.browser.test.mjs`).                               | Met, in the sub-step's own file                                      | N9 of the plan gave the sub-step's fixture its own file, `motion-step5-adapters.browser.test.mjs` (42 of 42 in each engine on `73efdb86`). The file the spec names is the 5a fixture (32 of 32). The content of the 5b file was not compared with D2's wording again for this report. |
| D3   | No page holds "Arrives with step 5/8" or "React and HTML for now" (a node test).                                                                                             | Met in the gate worktree; the maintainer's checkout still stale (I3) | `motion-step5-sentences` 4 of 4 on `73efdb86` after the bundle regeneration. The test excludes `roadmap.astro` on purpose; Task 3 of this report edits that page.                                                                                                                     |
| D5   | `motion-api.mjs --check`, `docgen:check` and the built-site test pass.                                                                                                       | Met                                                                  | The three builds exit 0 on `73efdb86`; `built-site` 16 of 16.                                                                                                                                                                                                                         |
| D6   | Each page changed is looked at in a browser at 1280 px and 375 px, light and dark, and with reduced motion.                                                                  | Met for the pages of 5b                                              | F1 and F2 fixed and merged (`874993b1`), and re-looked after the fix (section 9): the parity of the four columns holds. F3 apart: fixed on `e891d2ea` (under review), not a 5b regression.                                                                                            |

### 14. N1 to N17 and how each ended

The plan's table of mismatches (`docs/superpowers/plans/2026-12-05-motion-step5b.md`, "Mismatches and decisions"). "Plan default" means the table's own default applied, with no ruling. The task numbers are those of the plan.

| N   | The question                                                                                                                                                            | How it ended                                                                                                                                                                                                                                                                                                                                                 | Ruling                                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| N1  | The export: `binding` is a getter in the old writing and a method in the new (spec §4.2).                                                                               | `binding(trigger)` is the method and `bindingOf(kind?)` gives what the getter gave. Done in the Angular adapter by Task 4; React is the same. The reads of the getter in the Angular specs became `bindingOf()`: five, where the plan counted four (`motion.spec.ts` holds the fifth). The final review holds it.                                            | Plan default.                                  |
| N2  | The doc node tests of 5a asserted the sentence and the absence of the Angular and Svelte files.                                                                         | Rewritten by the page tasks. `motion-examples.test.mjs` passes 21 of 21 on `73efdb86`. The rewrite also dropped two checks the plan did not name (section 7).                                                                                                                                                                                                | Plan default.                                  |
| N3  | Sentences on the pages: the spec says six pages; the code found fourteen, plus three titles, the loading page and the README.                                           | Removed by Tasks 9 to 14, except `roadmap.astro` (lines 7 and 9), which the gate left to Task 3 of this report. The sweep of the gate commit finds only that file (section 7).                                                                                                                                                                               | Plan default.                                  |
| N4  | `playedMotion(element, trigger, bound)` does not fit a presence (two variables, `enter` and `exit`), an app state (`state-<name>`), or the report that needs the build. | `playedMotion(element, word, bound, development)`: the word is the trigger's name, or the phase of the presence (Task 1). The final review checked it against §4.6.                                                                                                                                                                                          | Plan default.                                  |
| N5  | §4.6 does not say which motion's variable a hold reads.                                                                                                                 | The hold reads the variable when it is made (at attach, at each leave with `once: false`, when a reduced policy ends). The play reads it again when it starts, and plays that motion from its own first keyframe, which replaces the hold in the same task. Tasks 0d and 1. The final review holds it.                                                       | Designer, 2026-12-05 (the plan's table).       |
| N6  | §4.6 says the utilities come from one list, but `@udixio/tailwind` does not depend on `@udixio/motion`.                                                                 | Each package holds the list (`MOTION_VARIABLE_WORDS`); a script test of `packages/motion` reads both and fails when they differ (Task 2). `motion-variables.test.mjs` passes.                                                                                                                                                                                | Plan default.                                  |
| N7  | §4.3 says an attachment calls `attach` once; in Svelte, a first argument that reads state makes the attachment run again on the same element.                           | In the new writing, a teardown detaches in a microtask unless a new `motion` attachment took the element; that one updates in place (Task 5). The final review holds it. Open: the ledger (line 31) asks for a note in the plan's N7 line (a failed bind marks the element torn down, so a re-run plays no entry); the plan has no such note (not recorded). | Designer, 2026-12-05 (the default confirmed).  |
| N8  | §7.2 wants one test per adapter with its id in its name; React and HTML had their behaviours since 5a, in tests without ids.                                            | Existing tests are not renamed. Task 7 wrote one parity file each for React and HTML. Each cell is found by its title (section 12); a failing cell is reported and not patched in the test.                                                                                                                                                                  | Plan rule.                                     |
| N9  | §7.4 D2 names `motion-step5.browser.test.mjs`, a 548-line file that drives the 5a fixture.                                                                              | The sub-step's fixture has its own file, `motion-step5-adapters.browser.test.mjs` (Task 15).                                                                                                                                                                                                                                                                 | Plan default.                                  |
| N10 | An Angular element may be created while the first one leaves (not tested).                                                                                              | The model's §9.3, by the designer: "Point N10 of the plan changes nothing: an Angular element brought back during its exit leaves one element, at rest", so row A3 stands as written. A3 passes in the three adapters' suites. No test of a second element coexisting is recorded (not recorded).                                                            | Designer, through the model's §9.3.            |
| N11 | `udxLoopPaused`: the loop's `paused` changes alone, and the model writes the whole object.                                                                              | No `udxLoopPaused`. The object is bound and the core updates `paused` in place (A7). The final review lists it as an intended difference.                                                                                                                                                                                                                    | Plan default.                                  |
| N12 | §7.2 asks for figures: one figure per row, with its readings side by side.                                                                                              | One figure per row, A1 to A10, each with the same card in its readings (A10 has three), on the fixture page `step5-adapters` (Task 15).                                                                                                                                                                                                                      | Plan default.                                  |
| N13 | jsdom has no real timing.                                                                                                                                               | The timing cells are proved in the three engines by the fixture's test (Task 15), including A3 in Svelte with `stagger`.                                                                                                                                                                                                                                     | Plan default.                                  |
| N14 | `bindDriver` seeks progress 0 when it binds, for every driver with no timeline.                                                                                         | The drive is made at the first progress the trigger sets; the measured scroll sets one in its `watch` (Task 0a). `driver.browser.spec.ts` has four cases; P3 is in `pointer.browser.spec.ts`. The final review holds it.                                                                                                                                     | Plan default.                                  |
| N15 | `bindLayout` already asks for the layout engine when it binds; the window left is the download.                                                                         | The engine is not changed. Task 0b pins the rule with cold tests in each way to attach: attach, connect and inserted.                                                                                                                                                                                                                                        | Plan default.                                  |
| N16 | No page states the WebKit handover offset of a layout flight.                                                                                                           | Task 0c (commit `0201de0b`) writes it on the Limits page, in the limits of the layout page and in the README. `layout.ts` and `src/layout/` are not edited. `motion-step5-followups.test.mjs` checks it (5 of 5 on `73efdb86`).                                                                                                                              | Plan default.                                  |
| N17 | `bindInView` rests in view at attach; the legacy reveal has the old rule.                                                                                               | Task 0d: the first keyframe is held in the call of `attach`, and the first report plays from it. `playWhenVisible` is true by default (deviation 10 of spec §1.3, recorded in the model's §9.3). The legacy reveal keeps its rule until 5c. The final review holds it.                                                                                       | Plan default; the deviation is the designer's. |

The rulings of the sub-step, in one place: N5 and N7 (designer, 2026-12-05); I2 and the A10 row (designer's ruling 16 and the A10 note, `e1cbe78c`); M1 deferred to 5c (designer, gate log); the tree-shaking ruling (designer, `ea41e5dd`, section 15). Before the gate, and not in this list: the four 5a recommendations the maintainer accepted on 2026-12-05 (N14 to N17); the box at rest decides an inView report that leaves the element out of view (designer, `9fb34d3c`, spec §3.6); the wording of A8 and the Angular mismatch (designer, `3d2f62c5`); a released holder of a shared key has departed (designer, `9f3fca4a`, merged as `d5d83ea6`; code `4443cd5b`).

### 15. Tree-shaking, from the sources

The designer's note for gate 2/3 is not in this base. The ruling is on the branch `docs/motion-treeshake`, commit `ea41e5dd` ("rule the tree-shakable main entry"), which adds §3.1.1 to the step 5/8 spec. The issue is described here from the sources.

**The issue.** Since `9610edd5` ("the engine is loaded with the main entry, and attach binds in its call"; deviation 1 of spec §1.3, recorded in the model's §9.3), the main entry keeps the whole engine. The script test "public spring resolver import excludes animation providers and engines" (`packages/motion/scripts/package-exports.test.mjs`) bundles the built `exports['.'].import` and asserts that the spring resolver's import carries no animation provider or engine. It is red at the freeze and on the gate commit. The ledger (`progress.md`) dates the failure to `378353bf` ("real since 378353bf (alias length luck)") and names `9610edd5` as the root cause. The test reads the built dist, so it does not read the source changes. The gate-fixes review did not check whether the test fails at the base (not recorded).

**The measures of the ruling** (spec §3.1.1: a research task measured the built package with rollup, rolldown, webpack and esbuild): `attach` alone bundles to 42 to 49 kB gzipped, `defineMotion` alone to 35 to 42 kB, and a bare import or one constant to 32 to 42 kB. The causes are four: the registrations made when `attachment.ts` and `attach.ts` are evaluated; about fourteen modules whose top level calls a function or reads the manifest, with no mark that the call is pure; no `sideEffects` field in `package.json`; and built chunks that mix modules of the main entry with modules of the lazy entries.

**The ruling.** Parts A (the binders as data, with three rules), B (no call at the top level of a module that is not an entry), C (a `sideEffects` list, not `false`) and D (a build that keeps one file per module, with `preserveModules`) are accepted, with A amended in the ruling; E (moving the listener of ruling 23 out of the main entry) is rejected. The work is a new group T, after gate 2/3 and before group I, with the acceptance tests T1 to T7, R2, S1 to S6, G1 to G2, P1 to P3 and M1 of spec §7.6. Open for the maintainer: a page with no bundler then loads one request per module, instead of about a dozen chunks (measured, not gated).

Until group T lands, the spring-resolver test stays red, and the gate did not stop for it (section 16).

### 16. Errors of this gate

1. **The 5a report was wrong.** Its section 3 wrote "exit 0" for the motion scripts. They were red: the spring-resolver test, as the ledger records (the tree-shaking line of `progress.md`).
2. **The spring-resolver test is red, and the gate went on.** The test was red at the freeze and on the gate commit. The gate recorded it and merged the fixes; the ruling (`ea41e5dd`) came after the gate's runs. Its cause is the main entry (section 15); its fix is group T.
3. **A rewritten A10 test was merged before its browser run** (in `f9d41242`, with the I1 fix). The first doc run found it red in React and Angular in three engines (section 6.1, `ca8d6e03`).
4. **The size report was not merged as the gate log says.** The log (line 179) says `size-report.json` was regenerated and merged; the file on `feat/anime` at `d0b63a35` differs from the regenerated one in 17 values (14 entries and the 3 adapters). The first commit of this report corrects it.
5. **The D3 check reads gitignored build output** (the MCP bundles). It was red in the maintainer's checkout, and green in the gate worktree after a regeneration there. Its result depends on the state of a checkout (I3, section 10).
6. **The prettier check covered the files changed since the freeze**, not since the base (the command in section 3). A file changed since the base but not since the freeze was outside it. `packages/motion/src/value.ts` and the three `waapi-probe` files warn at `d0b63a35`; none of them is in the 5b diff (`git diff --name-only 5bc9e0ef d0b63a35` on those paths is empty).
7. **A re-run script printed "NO RESULT" lines** for leftover `__screenshots__` directories its glob matched (gate log, line 165). They are not test files.
8. **The first diagnosis of I1 was wrong**: the red was a timing read in WebKit, not an attribute written too early. A second debugger checked it before the fix was merged (section 10).
9. **Lint and prettier were not among the brief's steps.** They ran as extra checks at the gate commit and found the failures of section 3.
10. **The reading of the spec files against N1 and N2 (Step 7) was not done at the gate.** Done afterwards, it shows that the brief's "no other existing expectation changed" does not hold (section 7). Two of the losses it shows are being restored on branch `test/doc-motion-examples-restore`.

### 17. What is left for 5c

- **Group T** (tree-shaking, section 15), before group I. The spring-resolver test stays red until it lands. Its acceptance tests are T1 to T7, R2, S1 to S6, G1 to G2, P1 to P3 and M1 of spec §7.6.
- **M1** (deferred to 5c by the designer): the Svelte `transition:presence` finds its attachment by `binding('presence') !== undefined` (`motion.attachment.svelte.ts`, lines 408 to 411). React hands `setPresent(false)` to the attachment, and Angular keys on the presence trigger being given. A presence whose motion is not defined yet has no binding, so the transition takes the legacy path and the element leaves with no exit. Keying on the attachments that carry a presence trigger would match the other two.
- **The reserved kinds of a component**: a static declaration of the kinds a component reserves, so that the Angular server mark can skip the Snackbar's mark too. Option (a) keeps the current rule; option (b) declares the kinds. A decision for the spec (gate log, Step 6).
- **The model's §9.3** records the deviations of 5a and 5b. Deviations 3 to 6, 8 and 9 of the step 5/8 spec's §1.3 are made by 5c and are not recorded yet (the table says so). The legacy `state` sense (deviation 7) and the legacy reveal (N17) stay until 5c.
- **Minors deferred** in the ledger and the reviews. From the gate-fixes review: the home of `readingOf` and `isTriggerReplay`, the header of the attachment failures, the TSDoc, two warning spies that are still empty functions, and an unused `Definition` export; these wait for group T, which rewrites `attachment.ts`. From the final review: the description rules written three times in React, Angular and Svelte (M2), the `settled` and `restoreFocus` keys of the Svelte writing (M3), two presence attachments on one Svelte element (M5), the driver under a reduced cause (M6), and M7 to M12. The ledger's open list is in the review's "Deferred minors still open".
- **The plan's N7 note** (the ledger line 31) is not in the plan (not recorded).
- **F3** (section 9): the Angular Snackbar is full width at 375 px in `/motion/fixtures/components`, a ui-angular defect that predates 5b (IconButton's tooltip surface rendered in flow). Fixed apart (`e891d2ea`, reviewed, merged into `feat/anime`), not a 5b regression. Not a 5c item.
- **The roadmap**: `roadmap.astro` now says 5b is done (Task 3 of this report). The status of rows 7 and 9, "Preview", after 5b is the maintainer's to set; the "Preview" sentence of line 31 no longer says "HTML and React only", and what "Preview" means is the maintainer's to set.
- **Angular's `@if` exit** is not relayed by `(udxMotionStart)` and `(udxMotionEnd)`: an accepted mismatch, footnote A8 of spec §7.2.
- **The WebKit handover offset** of a layout flight is a known limit (N16). The layout engine is not changed.

### Unit re-run after the other merges

After the gate fixes of section 11, the unit suites were run again at `73efdb86` (the tip before the box fix `476093ce`, which has its own run in section 4.2):

| Suite                      | Result         |
| -------------------------- | -------------- |
| `packages/motion` unit     | 1,125 of 1,125 |
| `packages/ui-angular` jest | 511 of 511     |
| `packages/core` unit       | 396 of 396     |

React (626 of 626) and Svelte (433 of 433) last ran at the gate commit. Tailwind's suite is not recorded at the gate commit or at `73efdb86`.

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

## Group T: the tree-shakable main entry

Gate commit: `d8dd1f19`, the head of `feat/anime` for Steps 4 (re-runs) to 8. Steps 1 to 3 ran at `abd09f22`, and again at `6526360e` after the Angular fix. Base of the group: `42d8da0a` (spec §3.1.1 holding, before group T). Spec: `docs/superpowers/specs/2026-12-03-motion-step5-design.md` (§3.1.1 and §7.6, amended 2026-12-06 and 2026-12-07). Plan: `docs/superpowers/plans/2026-12-06-motion-step5-group-t.md`, Task 10 (the gate). The gate log, the task reports and reviews, and the run logs are in the maintainer's checkout (`.superpowers/sdd/2026-12-07-motion-group-t/`) and in the session scratchpad, not in the repository. The figures are copied from them. A figure that the sources do not give is marked "(not in the sources)".

**Status.** §7.6 holds on the gate commit, as the gate log records it, and P2 holds apart from the anchor fix of the Angular package, which is outside group T. Two points stay open and are listed for the maintainer: the esbuild limit (six to-do tests, ruled by Task 8b, section 17), and the measure of the engine line (sections 7.3 and 8, carried to group 5c). One deviation of the plan's rules is recorded in section 1 (an install in the gate worktree at the freeze).

### Merges into feat/anime, oldest first

| SHA        | Branch                                | What it brings                                                                                                                                                    |
| ---------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `862f19b2` | `docs/motion-group-t-plan`            | The plan of group T, and spec §7.6 (how webpack is read).                                                                                                         |
| `40d3a8e4` | `chore/motion-t-00-bundlers`          | Task 0: the four bundlers declared (lockfile, section 15).                                                                                                        |
| `945e264c` | `docs/motion-group-t-plan-esbuild`    | Docs; the merge message gives no description.                                                                                                                     |
| `7a41a487` | `test/motion-t-05-top-level-reader`   | Task 5: the reader of what a module does at its top level.                                                                                                        |
| `d08c05f2` | `test/motion-t-01-harness`            | Task 1: the bundling harness, and the measure before the group (`m1-before.json`).                                                                                |
| `dc1d1da5` | `refactor/motion-t-02-binder-table`   | Task 2: the four binders of the engine are a table.                                                                                                               |
| `4f1acd63` | `refactor/motion-t-03-retry-first`    | Task 3: the retry subscribes at the first wait, and is told first.                                                                                                |
| `d60760da` | `chore/motion-manifest-regen`         | The motion manifest regenerated (`e67c2ec8`, section 13).                                                                                                         |
| `6ba24f28` | `refactor/motion-t-04-record-kinds`   | Task 4: the kinds of an attachment are refreshed through its record.                                                                                              |
| `70f9ee3e` | `refactor/motion-t-06b-pure-features` | Task 6, lane B: no call at the top level of the lazy features.                                                                                                    |
| `f4583e38` | `refactor/motion-t-06a-pure-core`     | Task 6, lane A: no call at the top level of the core.                                                                                                             |
| `cdadea02` | `chore/motion-t-07c-weights`          | Tasks 7a to 7c: the `sideEffects` list, one file per module, the names of `dist/`, the weights.                                                                   |
| `4f6ac79d` | `docs/motion-t-08-ruling`             | The ruling on the tree-shaking findings of Task 8.                                                                                                                |
| `8cc83492` | `refactor/motion-t-08b-axis-loader`   | Tasks 8 and 8b: the package bundled by four bundlers (`6e744608`), the axis-split loader in a module of its own (`3e8e17ed`), the S1 to S3 readings (`09b66ec9`). |
| `abd09f22` | `docs/motion-t-09-measures`           | Task 9: the tree-shaking measures in the size report, and the doc's facts. Gate freeze (Step 1).                                                                  |
| `6526360e` | `fix/ui-angular-anchor-mounted`       | Gate fix `5d522807`: the Angular anchor positioner's mount signal is readable by its template.                                                                    |
| `5cc7d39c` | `fix/motion-t-final-review`           | Gate fixes of the final review (Step 9).                                                                                                                          |
| `d8dd1f19` | `fix/motion-app-states-webkit`        | Gate fix `a4736e69`: the WebKit app-states test reads its twin once. Gate commit of Steps 4 (re-runs) to 8.                                                       |

### Tasks and reviews

| Task | Commits                                                    | Report                                                 | Review                                                             |
| ---- | ---------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------ |
| 0    | `868de034`, merged as `40d3a8e4`                           | none in the sources                                    | none in the sources                                                |
| 1    | `b2c087e5`, `c7938c17`, `c5d19639`                         | `task-1-report.md`, DONE_WITH_CONCERNS                 | `task-1-review.md`                                                 |
| 2    | `222a3c60`                                                 | `task-2-report.md`, DONE                               | `task-2-review.md`                                                 |
| 3    | `4b589bbd`, `9dd880cb`, `fa8413f9`, `04a546bc`, `4b6d31df` | `task-3-report.md`, DONE_WITH_CONCERNS                 | `task-3-review.md`                                                 |
| 4    | `cd03c88d`                                                 | `task-4-report.md`, DONE                               | `task-4-review.md`                                                 |
| 5    | `22ef4255`                                                 | `task-5-report.md`, DONE_WITH_CONCERNS                 | `task-5-review.md`                                                 |
| 6a   | `eaad1e71`                                                 | `task-6a-report.md`, DONE_WITH_CONCERNS                | `task-6a-review.md`, approved                                      |
| 6b   | `28fcdd67`                                                 | `task-6b-report.md`, DONE_WITH_CONCERNS                | `task-6b-review.md`                                                |
| 7a   | `848bf646`, `0764881b`                                     | `task-7a-report.md`, DONE                              | `task-7a-review.md`, approved                                      |
| 7b   | `96b86cbd`, `94e07c34`, `048a83b8`, `2f0c0c72`, `dc5017dc` | `task-7b-report.md`, DONE_WITH_CONCERNS                | `task-7b-review.md`; its I1 fixed in `dc5017dc`                    |
| 7c   | `e2552e6b`                                                 | `task-7c-report.md`, DONE                              | `task-7c-review.md`; its I-1 fixed by `9be18a12` before the freeze |
| 8    | `6e744608`                                                 | `task-8-report.md`, DONE_WITH_CONCERNS (red by design) | `task-8-review.md` (covers 8 and 8b)                               |
| 8b   | `3e8e17ed`, `09b66ec9`                                     | `task-8b-report.md`, DONE_WITH_CONCERNS                | `task-8-review.md` (covers 8 and 8b)                               |
| 9    | `8c09d9d2`, `b7ba921b`, `499b46cf`, `45558973`             | `task-9-report.md`, DONE_WITH_CONCERNS                 | `task-9-review.md`; its I1 and I2 fixed by `45558973`              |

### 1. Freeze

| Check                                | Result                                                                                                                                                                                                                     |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Freeze SHA                           | `abd09f22` (`Merge branch 'docs/motion-t-09-measures'`), the head with Tasks 0 to 9 merged.                                                                                                                                |
| Worktrees                            | The merged task worktrees are absent from the freeze list of the log (`git worktree list`).                                                                                                                                |
| Maintainer's checkout (`git status`) | Untracked entries only, six of them: `.claude/settings.local.json.bak-2026-11-04`, two `2026-11-05-…` text files, `apps/doc/apps-doc@0.0.1`, `apps/doc/astro` and `codex-session-01a1abeb-c621-7ea3-84f5-2d02fc6b3ec3.md`. |
| Disk (`df -h .`)                     | 234 GB, 212 GB used, 9.3 GB free, 96 % used.                                                                                                                                                                               |
| Inodes (`df -i /tmp`)                | 1,048,576 inodes, 82,354 used, 8 %.                                                                                                                                                                                        |
| Memory (`free -g`)                   | 27 GB total, 10 GB used, 16 GB available.                                                                                                                                                                                  |
| Install                              | `pnpm install --offline` ran in the gate worktree (5.7 s), as the log records. Spec §9, rule 6, forbids a install in a worktree during a gate: this is a deviation, recorded here.                                         |

### 2. Build

`--parallel=1`, one build at a time. The commands are those of the plan's Step 2, with `<project>` for the project name.

| Project          | Command                                                                                                                                                                                    | At `abd09f22`                                                                                                       | At `6526360e` |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ------------- |
| @udixio/motion   | `npx nx build @udixio/motion --skip-sync`                                                                                                                                                  | exit 0 (11 s)                                                                                                       | not re-run    |
| @udixio/core     | `npx nx build <project> --skip-sync`                                                                                                                                                       | exit 0 (4 s)                                                                                                        | not re-run    |
| @udixio/theme    | as above                                                                                                                                                                                   | exit 0 (1 s)                                                                                                        | not re-run    |
| @udixio/tailwind | as above                                                                                                                                                                                   | exit 0 (6 s)                                                                                                        | not re-run    |
| @udixio/ui-react | as above                                                                                                                                                                                   | exit 130 (24 s): the failed task is `ui-angular:build:production`. With `--exclude-task-dependencies`: exit 0.      | not re-run    |
| ui-svelte        | the log's first try used the name `@udixio/ui-svelte`, which is not an Nx project: exit 1 (1 s). `ui-svelte` exited 130 on its re-run, and 0 with `--exclude-task-dependencies` in Step 3. | exit 0 (Step 3)                                                                                                     | exit 0        |
| ui-angular       | `npx nx build ui-angular --skip-sync --exclude-task-dependencies`                                                                                                                          | exit 1 (6 s): `anchor-positioner.ts:48`, TS2341, `mounted` is private and the template reads it. Fixed, section 10. | exit 0        |
| @udixio/mcp      | `npx nx build <project> --skip-sync`                                                                                                                                                       | exit 0 (4 s)                                                                                                        | not re-run    |

The ui-angular failure predates group T: the fix that introduced the private member is `e891d2ea`, merged by `02c006b9`. Jest compiles templates in JIT and did not catch it.

### 3. Unit, types and scripts

| Check                    | Command                                                                        | At `abd09f22`                                              | Later                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------ | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Motion unit              | `npx vitest run --project unit` in `packages/motion`                           | 75 files, 1,140 tests, all pass                            | 75 files, 1,141 tests, all pass, at `d8dd1f19`                                               |
| Motion types             | `npx tsc --noEmit -p tsconfig.spec.json`                                       | exit 0                                                     | not recorded                                                                                 |
| Motion scripts, Chromium | `MOTION_BROWSERS=chromium node --test --test-concurrency=1 scripts/*.test.mjs` | 186 tests, 180 pass, 0 fail, 6 todo                        | at `d8dd1f19`, the tree-shake and package-exports files: 138 tests, 132 pass, 0 fail, 6 todo |
| Motion scripts, Firefox  | as above, `MOTION_BROWSERS=firefox`                                            | 186 tests, 180 pass, 0 fail, 6 todo                        | not recorded                                                                                 |
| Motion scripts, WebKit   | as above, `MOTION_BROWSERS=webkit`                                             | 186 tests, 180 pass, 0 fail, 6 todo                        | at `d8dd1f19`, the same two files: 138 tests, 132 pass, 0 fail, 6 todo, in each engine       |
| Core unit (P2)           | `npx vitest run --project unit` in `packages/core`                             | 49 files, 396 tests, all pass (P2 run, see the note below) | not recorded                                                                                 |
| ui-react unit (P2)       | `npx vitest run --project unit` in `packages/ui-react`                         | 60 files, 621 tests, all pass (P2 run)                     | not recorded                                                                                 |
| ui-angular unit (P2)     | `npx jest -c jest.config.cjs` in `packages/ui-angular`                         | 45 suites, 513 tests, all pass (P2 run)                    | not recorded                                                                                 |
| ui-svelte unit (P2)      | `npx vitest run --config vite.config.ts` in `packages/ui-svelte`               | 55 files, 433 tests, all pass (P2 run)                     | not recorded                                                                                 |

The P2 unit runs are logged after the Angular fix, so they ran on `6526360e`; the motion unit and script figures above are from `abd09f22`, and the fix changes no motion file.

**P2, the diff.** `git diff --stat 42d8da0a..HEAD -- packages/core packages/ui-react packages/ui-angular packages/ui-svelte` is not empty: one file, one insertion and one deletion, the anchor fix `5d522807` (ui-angular), which is outside group T. The specifiers of `@udixio/motion` outside `packages/motion` did not change (the log gives an empty result).

The rules of §7.6 that the scripts hold (G1, G2, P1, P3, M1, S1 to S6, RF2, RF3 and "public spring resolver …") are named with their results in section 11, from the gate's script output in the three engines (`scripts-chromium.tap`, `-firefox.tap`, `-webkit.tap`).

### 4. Browser, motion

`MOTION_BROWSERS=<engine> npx vitest run --project browser <file>`, one file and one engine at a time, the engines in series. The first run of Step 4 ran on the gate worktree after the Angular fix (`6526360e`):

| Engine   | Files | Passed | Failed | Skipped |
| -------- | ----: | -----: | -----: | ------: |
| Chromium |   114 |  1,282 |      0 |       1 |
| Firefox  |   112 |  1,725 |      0 |      27 |
| WebKit   |   112 |  1,750 |      1 |       1 |

The first Chromium loop was cut off after `attach.alone`. Twenty Chromium files were recorded without a run; they were run afterwards, and each passed (the log gives each count). Compositor (Chromium only): 9 of 9.

#### 4.1 The failure of the first run

| Test                                                                                                     | Engine | Cause                                                                                                                                                                                                                                                                                                                                                                             | Fix                                                       |
| -------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `triggers/app-states.browser.spec.ts`, the scale after the state `['open', 'busy']` → `'open'` (1 of 17) | WebKit | The test read the same animation twice. WebKit reads a running animation at the live time, so the read that ended the wait saw a spring near its target, and the read it returned, a moment later, did not. Pre-existing: 2 of 15 runs failed at `42d8da0a` and 4 of 15 at the head before the fix. Alone, 1 of 5 runs failed (2 tests) at the gate. The cause was found by Opus. | `a4736e69` (test only). Then 15 of 15 WebKit runs passed. |

#### 4.2 Re-runs

Rule 4 of §9: each fix is followed by a logged re-run of its file in the three engines. At `d8dd1f19`:

| File                                                   | Chromium |  Firefox |   WebKit |
| ------------------------------------------------------ | -------: | -------: | -------: |
| `attach.alone.browser.spec.ts`                         |   8 of 8 |   8 of 8 |   8 of 8 |
| `attach.listeners.browser.spec.ts` (new in `5cc7d39c`) |   2 of 2 |   2 of 2 |   2 of 2 |
| `attach.browser.spec.ts`                               | 62 of 62 | 62 of 62 | 62 of 62 |
| `triggers/app-states.browser.spec.ts`                  | 17 of 17 | 17 of 17 | 17 of 17 |

The motion unit suite was re-run at `d8dd1f19` (75 files, 1,141 tests), and the scripts as in section 3.

#### 4.3 Tests that failed under load (rule 5)

| Test                                                  | Where it was recorded   | Outcome                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| WebKit `app-states` (4.1)                             | Gate, Step 4            | A cause was found and fixed by `a4736e69`, then re-run. Not re-run until green.                                                                                                                                                                                                                  |
| Firefox S5, the request order of the axis-split chunk | Task 8, before the gate | 2, 4 and 2 of 6 passed in three runs. The cause: Firefox's clock moves in steps of 1 ms, so a request made in the step of the mark starts at the mark's time. Fixed in Task 8b (the page waits until the clock passes the mark; the comparison stays strict). Then 6 of 6 in each of three runs. |

### 5. Browser, core and React

`CORE_BROWSERS=<engine> npx vitest run --project browser <file>`, one file at a time: 29 files and 404 tests in each engine, none failing (Step 5, at `d8dd1f19`). The React browser project in Chromium: 1 file, 6 of 6 tests.

### 6. The doc

Build at `d8dd1f19`, once: `cd apps/doc && npm run docgen && npm run docgen:check && node scripts/motion-api.mjs --check && npx astro build`.

- `docgen`: exit 0, "Generated 39 component API document(s)".
- `docgen:check`: exit 0, "Checked 39 component API document(s)".
- `motion-api --check`: exit 0, "Checked apps/doc/src/data/motion-api.json".
- `astro build`: exit 0, "Server built in 2m 3s", "Complete!". The log records the load average at its end: 9.69, 5.55, 4.19. It does not say whether the build waited for a load below 4, as the plan's Step 6 asks (not in the sources).

The site was served once on port 4322 (static), and each file ran in one engine at a time: `MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/<file>`.

| Browser file                             | Chromium |            Firefox |             WebKit |
| ---------------------------------------- | -------: | -----------------: | -----------------: |
| `animation.browser.test.mjs`             |  52 pass |            52 pass |            52 pass |
| `motion-page-claims.browser.test.mjs`    |   6 pass |             6 pass |             6 pass |
| `motion-step3-demo.browser.test.mjs`     |  41 pass | 40 pass, 1 skipped | 40 pass, 1 skipped |
| `motion-step3-react.browser.test.mjs`    |   8 pass |             8 pass |             8 pass |
| `motion-step4.browser.test.mjs`          |   4 pass |             4 pass |             4 pass |
| `motion-step5-adapters.browser.test.mjs` |  42 pass |            42 pass |            42 pass |
| `motion-step5.browser.test.mjs`          |  32 pass |            32 pass |            32 pass |
| `motion-trace.browser.test.mjs`          |  11 pass |            11 pass |            11 pass |
| `motion.browser.test.mjs`                |  24 pass |            24 pass |            24 pass |
| `pages.browser.test.mjs`                 |  36 pass |            36 pass |            36 pass |
| `recipes.browser.test.mjs`               |   5 pass |             5 pass |             5 pass |
| `sequences-hydration.browser.test.mjs`   |   1 pass |             1 pass |             1 pass |

The node files (no engine) all pass with 0 failures: `built-site` 16, `motion-examples` 22, `motion-home` 7, `motion-markdown-routes` 11, `motion-markdown` 16, `motion-nav` 5, `motion-no-disappear` 1, `motion-step5-followups` 5, `motion-step5-sentences` 4.

The grep of the doc pages for `main entry`, `engine is`, `importmap` and `dist/` matches the text that Task 9 wrote (the log's note).

**The dev site** (`npx astro dev`, port 4331, Chromium, once; Vite serves the linked package as it is built):

- `/motion/getting-started`: cold load 24.0 s (Vite optimises its dependencies), warm 0.51 s; 245 requests the first time and 126 the second under `/@fs/…/packages/motion/`.
- `/motion/fixtures/step5-triggers`: 0.95 s, then 0.47 s; 146 requests.
- No page error and no failed request, except a 504 on Astro's dev toolbar entry ("outdated optimize dep", from Vite's optimiser, not from motion).
- A presence play (Save to library): `Element.animate` called once cold and 11 times warm. A pointer sweep (hover) on `pointer-react`: 4 calls.

### 7. The measures

Reported, not judged (spec §7.5: weight is an alert, not a limit).

**Commands, at `d8dd1f19`:** `node scripts/size-report.mjs --check`, exit 0 (the committed `size-report.json` is not stale); `npx size-limit --json`, exit 0 (`size-limit.json` in the scratchpad); `node scripts/page-weight.mjs`, exit 0.

#### 7.1 M1 per bundler, before and after (kB, gzip, the files the entry loads at once)

"Before" is `m1-before.json` (Task 1, at `d08c05f2`). "After" is `packages/motion/size-report.json` at the gate, the same figures as the gate log's M1 table. The measure is K10: the files the entry loads at once, each minified by esbuild, concatenated and gzipped at level 9. Figures are bytes divided by 1,000.

| Bundler  | bare        | RUNTIME_KEY | resolveCurve | defineMotion | attach      | motion      | connectMotion |
| -------- | ----------- | ----------- | ------------ | ------------ | ----------- | ----------- | ------------- |
| rollup   | 32.3 → 0.8  | 32.3 → 0.9  | 32.3 → 3.7   | 35.0 → 10.1  | 42.3 → 42.4 | 41.8 → 35.5 | 53.3 → 53.7   |
| rolldown | 40.5 → 2.9  | 40.5 → 2.9  | 40.5 → 6.1   | 40.7 → 10.5  | 48.5 → 44.6 | 44.2 → 38.0 | 55.9 → 55.7   |
| webpack  | 60.0 → 1.9  | 60.0 → 2.0  | 60.0 → 5.4   | 60.0 → 11.0  | 60.0 → 50.5 | 60.0 → 43.8 | 60.2 → 63.2   |
| esbuild  | 42.0 → 34.3 | 42.0 → 34.3 | 42.0 → 34.3  | 42.1 → 34.5  | 49.2 → 48.9 | 45.3 → 39.4 | 56.2 → 55.9   |

Each cell is "before → after". The plain page is in section 7.4.

#### 7.2 M1 against the spec's expectation

The spec (§3.1.1, "Expected, to be measured again and reported, never a limit"): `attach` alone about 42 to 44 kB, `defineMotion` alone about 10 to 11 kB, a bare import 1 to 3 kB. For esbuild with code splitting, the amendment of E says about 34 kB for a bare import and for `defineMotion`, and about 49 kB for `attach`.

| Bundler  | bare (1 to 3 kB) | defineMotion (10 to 11 kB) | attach (42 to 44 kB) | Difference and its cause                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------- | ---------------: | -------------------------: | -------------------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| rollup   |      0.8 (849 B) |                       10.1 |                 42.4 | bare: below the band. Rollup keeps only the floor (2 files, 850 B in the Task 8b measure). The band is an estimate.                                                                                                                                                                                                                                                                                                                                       |
| rolldown |              2.9 |                       10.5 |                 44.6 | attach: 0.6 kB above the band. Not attributed in the sources. The harness counts the static imports of the entry chunk; the files rolldown writes that nothing imports are not in that count, so the reading on `keptLoadable` (Task 8b) does not change these bytes.                                                                                                                                                                                     |
| webpack  |              1.9 |                       11.0 |                 50.5 | attach: 6.5 kB above the band. Not attributed per file in the sources. The harness counts webpack's initial chunks only (`chunk.initial`). Its lazy chunks, written for each `import()` of a kept module, are not initial and are not in M1. The initial chunks of a bare import are the entry, the axis-split chunk and the layout chunk (Task 8b: 3 files, 1,935 B). So "webpack's lazy files" does not explain this figure under the measure as coded. |
| esbuild  |             34.3 |                       34.5 |                 48.9 | The esbuild limit (Task 8b, §3.1.1 E, K11): with code splitting, esbuild loads at once the modules that the lazy entries share with the main entry. The three figures are the amended expectation (about 34, 34 and 49 kB).                                                                                                                                                                                                                               |

`defineMotion` in webpack (11.0) is at the top of its band.

#### 7.3 The changed and the shaken lines

The gate log's cause for the summed lines: each file of the closure is gzipped alone and the sizes are summed (`copiedAsIs` in `.size-limit.mjs`). With one file per module, the sum grows while the bundled core does not (gate log, Step 8). The file counts at the gate: `engine-entry.js` 90, `state-entry.js` 94, `driver-entry.js` 96, `axis-split-entry.js` 52. `continuous` and `scope` are summed the same way in `.size-limit.mjs`, though the gate log does not list them (not in the sources: their file counts).

#### 7.4 The entries of `size-report.json`

Bytes gzipped. Before: `size-report-before.json` (`d08c05f2`). After: `packages/motion/size-report.json` at the gate. Adapters: React 4,458, Angular 3,581, Svelte 2,326, unchanged in both.

| Entry      | Before |  After | Difference | Marked as                      |
| ---------- | -----: | -----: | ---------: | ------------------------------ |
| core       | 54,237 | 54,576 |       +339 | the code is shaken             |
| engine     | 59,860 | 81,497 |    +21,637 | the measure changed            |
| states     |  3,253 |  4,054 |       +801 | the measure changed            |
| drivers    |  4,410 |  5,681 |     +1,271 | the measure changed            |
| attributes |  4,681 |  3,987 |       −694 | the code is shaken             |
| axis-split |  5,940 |  9,567 |     +3,627 | the measure changed            |
| core-new   | 40,236 | 40,235 |         −1 | the code is shaken             |
| inserted   |    467 |    467 |          0 | unchanged                      |
| layout     | 17,108 | 15,798 |     −1,310 | the code is shaken             |
| value      | 11,679 | 10,902 |       −777 | the code is shaken             |
| sequence   | 18,816 | 18,209 |       −607 | the code is shaken             |
| gesture    | 13,643 | 12,865 |       −778 | the code is shaken             |
| text       | 13,346 | 12,828 |       −518 | the code is shaken             |
| svg        | 20,773 | 20,803 |        +30 | the code is shaken             |
| animate    | 27,201 | 26,956 |       −245 | the code is shaken             |
| continuous |  2,255 |  2,768 |       +513 | the measure changed            |
| presets    |  2,691 |  2,752 |        +61 | the code is shaken             |
| policy     |    870 |    870 |          0 | unchanged                      |
| active     |  1,160 |  1,159 |         −1 | the code is shaken             |
| manifest   |  4,029 |  3,951 |        −78 | the code is shaken             |
| motion-css |  2,280 |  2,280 |          0 | a stylesheet, gzipped as it is |
| waapi      |  1,112 |  1,112 |          0 | unchanged                      |
| animejs    | 14,191 | 14,202 |        +11 | the code is shaken             |
| testing    |  1,542 |  1,542 |          0 | unchanged                      |
| scope      |  1,313 |  1,280 |        −33 | the measure changed            |

- **The measure changed:** `engine` (+21,637) is the summed closure of 90 files; `axis-split` (+3,627) of 52; `drivers` and `states` of 96 and 94. The increase is the split into files, not the code: the gate log says so, and the bundled code of the same modules went down (below).
- **The code is shaken:** `layout` −1,310, `gesture` −778, `value` −777, `sequence` −607, `text` −518, `animate` −245. `core` +339 (54.2 → 54.6 kB, gate log).
- `attributes` summed its three files, each bundled alone, and so counted their shared code twice. Its line bundles `dist/attributes-entry.js` once, with the other lazy entries left out, from `9be18a12` (before the freeze). The figure is 3,987 bytes; the summed figure of the same files was 8,082.

#### 7.5 The pages, and the plain page

After the first animation, React external, gzip (`page-weight.mjs` at the gate; the sum of the chunks gzipped one by one in brackets): `react-presence-hover` 58.96 kB (66.18 kB); `plain-attach-states` 51.06 kB (57.49 kB). The before figures of this base are not in the sources.

**The plain page** (`plainPageLoad`: the files that `dist/index.js`, `dist/presets.js` and `dist/layout.js` load at once):

|            | Before (`m1-before.json`) | After (`size-report.json`) |
| ---------- | ------------------------: | -------------------------: |
| Requests   |                        40 |                        118 |
| Bytes      |                   264,348 |                    299,214 |
| Gzip bytes |                    89,612 |                    120,157 |

The spec (§3.1.1 D) predicted this: one file per module the main entry reaches, where a dozen chunks were loaded. It gates nothing. A bundled build for such pages is the maintainer's to ask for (spec §3.1.1 D); it is not built here.

### 8. The look

Step 8 at `d8dd1f19`, Chromium, the built site on static port 4322, at 1280 and 375 px, in light, in dark and with reduced motion: 30 captures of `step5-triggers`, `step5-adapters`, `components`, `loading-and-weight` and the HTML reading of `getting-started`. No page error, no console error and no failed request.

- Against the gate 2/3 captures, `components` and `step5-adapters` differ only by Astro's dev toolbar and, at 375 px, the width of the Angular snackbar (the F3 fix merged after those captures). Against the captures after F3: 0 px differ.
- Read by eye: `step5-triggers` (1280 light, 375 dark), `loading-and-weight` (1280 dark) and the HTML of `getting-started` (375 light): layout, theme and the Task 9 text as intended.
- **Finding carried to 5c** (a measure, not a behaviour): `loading-and-weight` shows the engine at 81.5 kB beside `@udixio/motion` at 54.6 kB, which holds the engine. The summed lines of section 7.3 explain it. Whether these lines are bundled like the core, with the plain-page figure given apart, is a decision of spec §6.5 for the maintainer.

### 9. The final review

Step 9: a final review by Sonnet of `42d8da0a..6526360e`, against spec §3.1.1 and §7.6 and the plan's Review Focus. Verdict: approved, no Critical finding. Two Important findings:

- **I1.** The T5 `beforeAll` of `attach.alone.browser.spec.ts` made the file's page import `define-motion` and `trigger` before `attach`, so T1 and T2 no longer ran on a page where only `./attach.js` was imported. Fixed in `5cc7d39c`: T5 moved to `attach.listeners.browser.spec.ts`.
- **I2.** Spec §3.1.1 A.1 still named `attachment.ts` for the table of the four binders. Fixed in `5cc7d39c` (the spec line now names `trigger-definitions.ts`, deviation K1).

Eight minor findings. Minors 1, 3, 4, 5 and 8 were fixed on `fix/motion-t-final-review`, merged as `5cc7d39c`: the trigger store's two-copies test (RF1), the T5 of the S5 page moved to run first, before any attachment waits (its label kept), the runtime read of a preset in the S5 page (RF3), the attributes line asserted with its whole rule, and a test of `constructor` at the attach level (RF4). Minors 2 and 6 are narrowings recorded in section 11; minor 7 is formatting noise (section 13).

### 10. The fixes made during the gate

| SHA        | Merge      | What                                                                                                                                                                                                                                                       | Re-run                                                                  |
| ---------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `5d522807` | `6526360e` | `ui-angular`, the anchor positioner's `mounted` signal: private to protected, because the template reads it (the production build, strict template checking, failed with TS2341). No other private member read by a template (the commit says so).         | `ui-angular` build exit 0 and jest 45 suites, 513 tests, at `6526360e`. |
| `a4736e69` | `d8dd1f19` | Test only: the WebKit app-states test reads its twin once, and waits for every animation to finish before a held scale.                                                                                                                                    | 15 of 15 WebKit runs; Chromium and Firefox 17 of 17 (section 4.2).      |
| `5cc7d39c` | `5cc7d39c` | The final-review fixes of section 9 (I1, I2, minors 1, 3, 4, 5, 8). Seven files: the spec line, `package-exports.test.mjs`, `tree-shake.test.mjs`, `tree-shake/page.js`, the two attach specs (`attach.listeners.browser.spec.ts` new), `trigger.spec.ts`. | §4.2 and the unit suite.                                                |

The Step 8 finding is carried to group 5c; it is not fixed in this group (section 7.4).

### 11. The tests of §7.6 and the Review Focus, met or not

| Case | Where                                                                                                                                                                                                                                                                                                        | Result at the gate                                                                                                                          | Met                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| T1   | `attach.alone.browser.spec.ts`, "T1: presence, change, in-view and layout are bound in the statement after attach"                                                                                                                                                                                           | 8 of 8 in each engine (§4.2)                                                                                                                | Yes                                            |
| T2   | same file, "T2: a present element plays its entry in the task of the attach"                                                                                                                                                                                                                                 | as T1                                                                                                                                       | Yes                                            |
| T3   | same file, "T3: … binds in the statement after its definition"                                                                                                                                                                                                                                               | as T1                                                                                                                                       | Yes                                            |
| T4   | same file, "T4: a trigger defined later binds in the statement after its definition"                                                                                                                                                                                                                         | as T1                                                                                                                                       | Yes                                            |
| T5   | `attach.listeners.browser.spec.ts`, two tests (moved from `attach.alone` by `5cc7d39c`)                                                                                                                                                                                                                      | 2 of 2 in each engine. In Task 3, with the retry subscribed to the public lists, both fail (the mutation check).                            | Yes                                            |
| T6   | `attach.alone`, "T6: a loop attached before the drivers entry binds and takes its kind once the entry is imported"                                                                                                                                                                                           | as T1                                                                                                                                       | Yes                                            |
| T7   | `connect.alone.browser.spec.ts`, "T7: …"                                                                                                                                                                                                                                                                     | 1 of 1 in Chromium (Step 4, after the cut-off, §4). No failure recorded in Firefox or WebKit (not in the sources: their individual counts). | Yes                                            |
| R2   | The existing suites: `attach.browser.spec.ts` 62 of 62 in each engine; the other suites named in §7.6 pass in the Step 4 runs. Three tests of the describe "a built-in listener that fails" rewritten against the record (Task 4). One narrowed, below. Four specs changed their import path only (Task 8b). | Yes, with the rewritten tests listed                                                                                                        | Yes                                            |
| S1   | `tree-shake.test.mjs`, default and development builds. Rollup, rolldown and webpack: all pass. esbuild: the floor is kept at once and passes; the nothing-of-the-engine reading is a to-do test (section 17).                                                                                                | Met in three bundlers; the esbuild half is not met, by ruling K11                                                                           | Yes, with the esbuild limit                    |
| S2   | same, the `RUNTIME_KEY`, `resolveCurve` and `isMotionDevelopment` scenarios                                                                                                                                                                                                                                  | as S1                                                                                                                                       | Yes, with the esbuild limit                    |
| S3   | same, `defineMotion`                                                                                                                                                                                                                                                                                         | as S1                                                                                                                                       | Yes, with the esbuild limit                    |
| S4   | `attach` keeps the six engine modules and loads no lazy entry at once, in four bundlers and two builds                                                                                                                                                                                                       | 8 of 8 pass                                                                                                                                 | Yes                                            |
| S5   | The page of `scripts/tree-shake/page.js` (T5, T1, T3, RF2, RF3), bundled by rolldown, webpack and esbuild, served in each engine                                                                                                                                                                             | 6 of 6 in Chromium, Firefox and WebKit                                                                                                      | Yes                                            |
| S6   | The S1 to S5 cases from `dist/development/` (the rows marked development)                                                                                                                                                                                                                                    | as above                                                                                                                                    | Yes                                            |
| G1   | `side-effects.test.mjs`, on the source and on the build                                                                                                                                                                                                                                                      | both pass                                                                                                                                   | Yes, with the reader's `var` rule (section 13) |
| G2   | same file: the list holds the twelve modules, four paths each, and the files exist                                                                                                                                                                                                                           | pass                                                                                                                                        | Yes                                            |
| P1   | `package-exports.test.mjs`: every target of both maps is a file, no file of `dist/` has a hash in its name, `./animate` resolves to `animate-entry`                                                                                                                                                          | pass (the gate's output: "✔ P1: every target …"; 86 of 86 at Task 7b)                                                                       | Yes                                            |
| P2   | The other packages: the unit suites of core and the three adapters (section 3); no specifier of `@udixio/motion` changed outside `packages/motion`                                                                                                                                                           | Yes, except `5d522807`, which is outside group T (section 3)                                                                                | Yes                                            |
| P3   | `plain-page.test.mjs`, unedited, with its import map                                                                                                                                                                                                                                                         | 1 of 1 in each engine, in the gate's script output                                                                                          | Yes                                            |
| M1   | `size-report.test.mjs` and `size-report.json`: the seven scenarios of four bundlers and the plain page                                                                                                                                                                                                       | Reported, sections 7.1 to 7.5                                                                                                               | Reported                                       |
| RF1  | `definition-store.spec.ts` and `trigger.spec.ts`: "two copies of the … store share the engine's list"                                                                                                                                                                                                        | pass (the trigger test was added by `5cc7d39c`)                                                                                             | Yes                                            |
| RF2  | The S5 page: hover and loop bind once their lazy entries are loaded                                                                                                                                                                                                                                          | pass                                                                                                                                        | Yes                                            |
| RF3  | A bare import of `@udixio/motion/presets` keeps the presets in each bundler; the S5 page resolves a preset at run time                                                                                                                                                                                       | pass                                                                                                                                        | Yes                                            |
| RF4  | `trigger-definitions.spec.ts`, "a name that Object.prototype has resolves to nothing"; `attach.alone`, "a trigger named constructor waits for its definition like any other name"                                                                                                                            | pass                                                                                                                                        | Yes                                            |
| RF5  | `attach.alone`, "a listener that attaches and defines while it is told leaves every waiting trigger bound"                                                                                                                                                                                                   | pass                                                                                                                                        | Yes                                            |
| RF6  | `attach.alone`, "an attachment detached while it waits binds nothing when its motion lands"                                                                                                                                                                                                                  | pass; the assertions have two guards (final-review minor 2, not changed)                                                                    | Yes                                            |

**The narrowing of R2.** The test "a trigger that a listener fails on takes no kind: a legacy parallax binds beside it, and no report names the parallax" is rewritten against the record, and no longer shows the kind: a record given by hand claims none, and the test pins the order only (the failure is recorded before the release is told). The fact of the kind is held by the facade's tests `coexistence.browser.spec.ts` and `attach.browser.spec.ts` (final-review minor 6, not changed).

**The narrowing of RF6.** The assertions pass if either the detach removes the slot or the attempt returns on "detached": two guards, so removing one does not fail the test (final-review minor 2, not changed).

### 12. Deviation K1: the table is in trigger-definitions.ts

Spec §3.1.1 A.1 placed the engine's four binders (`presence`, `change`, `in-view`, `layout`) in one literal table in `attachment.ts`. The table is in `packages/motion/src/trigger-definitions.ts` (`ENGINE_BINDERS`), beside the lookup `binderOf` that reads it. In `attachment.ts` it would form an import cycle. The orchestrator ruled it (plan decision K1); the spec line of 2026-12-07 says so, and `5cc7d39c` corrected the line that still named `attachment.ts` (final-review I2). The cells are declared functions, as A.1 asks. The lookup reads the run-time registrations first, then the table with `Object.hasOwn`, so a name of `Object.prototype` resolves to nothing (RF4).

### 13. Other deviations and their reasons

1. **The reader accepts `var` as `const` and `let`** (Task 7a, `848bf646`). The value decides, as spec G1 says; Task 5 had refused `var`. Still refused: a `var` with a call, destructuring, `using` and `await using` (the last has no test row; 7a review M2). Stricter than the brief in Task 5: a class with a decorator, a computed member name, a static block, or a non-data static initialiser or heritage is refused. The flagged set is the 53 modules of the plan, 113 statements.
2. **The harness copies `dist/`** (`048a83b8`, Task 7b), where K8 says "a link to dist/". Through a link, rollup's node-resolve read the `sideEffects` patterns from the link's location and kept nothing for a bare import; with a copy it keeps 50 modules, as with `sideEffects: true`. An install writes a copy, so the copy is the faithful harness.
3. **`preserveModulesRoot` is absolute** (`0764881b`, Task 7a): `path.join(import.meta.dirname, 'src')` rather than `'src'`. A relative root depends on the working directory.
4. **Ruling 23 and the floor.** Spec §3.1.1 E, amended 2026-12-07: the floor is `definition-store`, `axis-split-request` and `axis-split-loader`. The axis-split loader has a module of its own (`axis-split-loader.ts`, and `loader.ts` for the factory), so that the floor reaches no other lazy loader (Task 8b). The bare-scenario test of the harness (Task 7b, ruled by the orchestrator) takes as its floor `index`, `definition-store` and `axis-split-request` in the four bundlers, and `listener-list` for webpack.
5. **K9 is replaced by K11 for S1 to S3** (Task 8b, 2026-12-07). What webpack writes for a bare import, under K9 (with `feature-loader` in the floor): the lazy files are in `kept` and none in `keptAtOnce`, but the engine is in 4 of its 15 files (3,617 B at once, Task 8b table). After the move, a bare import is 3 files, 1,935 B at once, with no engine module in any file, and S1 to S3 are read on every file in rollup and in webpack. The plan's Step 10 asks for the K9 sentence; it describes the reading that the ruling replaced.
6. **The esbuild limit** (K11): six to-do tests, section 17.
7. **Prettier churn.** The five lane-B files of `28fcdd67` were formatted whole: `play.ts` (about 250 changed lines for one mark), `layout/measure.ts` (181), `gesture.ts`, `ease.ts` and `anchor.ts`. The commit is 638 insertions and 217 deletions, mostly formatting (Task 6b report). Lane A (`eaad1e71`) formatted only the statements it changed. Final-review minor 7: the reviewer read the `-w` diff of all 39 modules, and no logic hides in the noise. The seven files that fail `prettier --check` (`box.ts`, `policy.ts`, `runtime.ts`, `slots.ts`, `tokens.ts`, the package README and `motion-facts.ts`) failed at `42d8da0a` too, and were not reformatted.
8. **The motion manifest was stale** and is regenerated: `generate-motion-manifest.mjs --check` failed at `4f1acd63` and in Tasks 6a and 6b. Six exports were missing from `motion-manifest.json` (`PresenceMarkTaking`, `TriggerReplay`, `presenceMarkTaking`, `pointerTrigger`, `LayoutFlight`, `LayoutMeasure`), all exported at baseline. `e67c2ec8` regenerated it (6 insertions, no deletion), merged by `d60760da` before Task 4. No value changed.
9. **`apps/doc/src/data/motion-api.json` regenerated** (`3e8e17ed`, Task 8b): 8 lines. Three are the `source` of `loadAxisSplit`, `axisSplitModule` and `AxisSplitApi`, now in `axis-split-loader.ts`. Five were stale since earlier group-T tasks (the printed type of `DEFINED_TRIGGER_FACTS`, a parameter type of `playMotion`, the TSDoc of `registerBuiltInBinder`); the same commit includes them. No parameter, name, kind or optionality changed.
10. **`npx` does not resolve inside a worktree.** The root's pinned vitest, tsc and prettier were run by absolute path (Tasks 2, 4, 6b and 8b). No effect on the code.
11. **Rolldown runs with `tsconfig: false`** in the harness (Task 1): the project-reference tsconfig of `packages/motion` mapped the imports of `dist/` back to `src/`.
12. **An install in the gate worktree** at the freeze (section 1).
13. **The first Chromium run of Step 4 was cut off** after `attach.alone`; twenty files were run afterwards (section 4).

### 14. Decisions K1 to K11 and the Task 8b ruling

| Decision | Subject                                 | State at the gate                                                                                                                                                                                                                                                                                                                                                                                           |
| -------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K1       | The file of the table                   | A deviation, section 12.                                                                                                                                                                                                                                                                                                                                                                                    |
| K2       | The engine's list in the two stores     | Applied. Two lists on `globalThis` under `Symbol.for('udixio.motion.definition-engine-listeners.preview.1')` and `…trigger-engine-listeners.preview.1`, subscribed through `onMotionDefinedFirst` and `onTriggerDefinedFirst`; no entry exports them (`engine-entry.spec.ts`).                                                                                                                              |
| K3       | The record's function                   | Applied: `AttachmentRecord.refreshKinds` (Task 4).                                                                                                                                                                                                                                                                                                                                                          |
| K4       | The reading of "a literal" in G1        | Applied as written; the reader's further refusals are in section 13.                                                                                                                                                                                                                                                                                                                                        |
| K5       | The form of a part-B value              | Applied, with deviations. Four values the appendix gives form P took F (`AXIS_CHANNEL_BY_NAME`, `motionManifestBase`, `motionManifest`, `springRefs`): a mark on a call does not cover a spread, a map or a split in its arguments (Task 6a review). `spatialProperties` and `cubic` took F (Task 6b). `EXPIRY_MARGIN` is a literal constant read where it is used, a form that K5 does not name (Task 6b). |
| K6       | The `sideEffects` list                  | Applied: the twelve modules, four paths each, then the two stylesheet patterns. G2 holds it.                                                                                                                                                                                                                                                                                                                |
| K7       | The four bundlers                       | Applied: root devDependencies at the lockfile's versions, esbuild 0.28.2 (section 15).                                                                                                                                                                                                                                                                                                                      |
| K8       | How a scenario finds the package        | Applied with a deviation: a copy of `dist/` (section 13, item 2).                                                                                                                                                                                                                                                                                                                                           |
| K9       | "Kept", per bundler                     | Replaced for S1 to S3 by K11 (2026-12-07), section 13, item 5. The rest stands.                                                                                                                                                                                                                                                                                                                             |
| K10      | M1's figure                             | Applied (section 7.1).                                                                                                                                                                                                                                                                                                                                                                                      |
| K11      | How S1 to S3 are read, and the red test | Applied as ruled by Task 8b: the readings of section 11, the to-do tests of section 17, and the red test of section 16.                                                                                                                                                                                                                                                                                     |

Task 8b's ruling, in short (its table, measured on the build of `6e744608` before the move): the move of the axis-split loader, not of the eight other loaders; `layout-loader.ts` not split; S1 to S3 read as K11 says; the esbuild limit recorded; and the S5 page lets its clock move between the mark and the definition.

### 15. Task 0: the lockfile

`git show --stat` of a merge shows nothing by default. The first-parent diff of the Task 0 merge (`40d3a8e4`) is `git diff --stat 862f19b2 40d3a8e4 -- pnpm-lock.yaml`: one file, 12 insertions, 0 deletions. Four root devDependencies, three lines each (specifier and version): `@rollup/plugin-node-resolve` 15.3.1 (version `15.3.1(rollup@4.62.2)`), `esbuild` 0.28.2, `rolldown` 1.1.5 and `webpack` 5.105.2. `rollup` (4.62.2) was already there. The esbuild version is the one the root's peers already resolve; 0.25.12 would have moved the peers of vite, webpack and the loaders (K7).

### 16. The test that turned "public spring resolver import excludes animation providers and engines" green

K11 records the test as red at `42d8da0a` (rollup keeps the whole entry, so `resolver.code.length > control.code.length`) and expects Task 6 (lanes A and B) to make it green. The sources hold no run of it in the red state. The first run in the sources where it passes is the package-exports run on the base of Task 7a, `f4583e38`, after both lanes (`t7a-base-exports.tap`: test 10 "ok"). The gate's script output passes it in Chromium and Firefox (the TAP lines), and in WebKit (the same TAP line in its run). So the task is Task 6, as K11 predicted.

### 17. The esbuild limit, and what the scripts print

The six to-do tests, the same in Chromium, Firefox and WebKit. Each prints its message after its line, with the reason `esbuild's code splitting loads at once the modules that the lazy entries share with the main entry (spec §7.6, 2026-12-07)`:

| To-do test (esbuild)                  | Modules the message prints as kept at once                                        |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| S1, a bare import, default build      | `attachment, bind, feature-loader, define-motion` (`kept at once by bare`, 4 ≠ 0) |
| S1, a bare import, development build  | the same                                                                          |
| S2, `RUNTIME_KEY`, default build      | `attachment, bind, feature-loader, define-motion` (`kept at once by RUNTIME_KEY`) |
| S2, `RUNTIME_KEY`, development build  | the same                                                                          |
| S3, `defineMotion`, default build     | `attachment, bind, feature-loader` (`kept at once by defineMotion`, 3 ≠ 0)        |
| S3, `defineMotion`, development build | the same                                                                          |

The to-do tests are run and reported, and do not fail the run (`ℹ todo 6` in each engine). They are the S1 to S3 "nothing of the engine" readings in esbuild. The assertions that what must be kept is kept pass in esbuild.

**Rolldown.** The scripts TAP does not print the number of files rolldown writes that nothing imports for a bare import. Task 8b's ruling table (measured before the gate on the build of `6e744608`) gives 42 files, 21 reached by an import and 21 that nothing imports, with no engine module among the 21 reached (not in the gate's output).

### 18. What is left for group I

The plan names no items of group I beyond spec §9: the docs and examples move off the old writing, and the tests carry over with their tables. From the sources, group T leaves these to it:

- The doc pages that group T changed (Task 9): `apps/doc/src/pages/motion/loading-and-weight.astro` (the engine paragraph, the floor, the esbuild exception), `_getting-started.astro` (the "No bundler?" paragraph: one request per module), the `animejs/svg` line of `packages/motion/README.md`, the comment of `apps/doc/src/lib/motion-facts.ts`, and the regenerated `motion-api.json`.
- The esbuild limit, in the same words in the spec, the size report, the doc page and this report. The to-do tests stay until esbuild loads only what a page uses; the day they pass, their mark goes.
- The plain page: 40 to 118 requests. A bundled build for such pages is the maintainer's to ask for (spec §3.1.1 D).
- The engine line and the summed lines (sections 7.3 and 7.4): a decision of spec §6.5 for the maintainer.
- The two narrowings of section 11 (R2's "takes no kind" test, RF6's two guards): group I's carried-over tests cover no more than those.

### 19. Figures the sources do not give, and the verdict

Measured by the orchestrator after the section was drafted, on `d8dd1f19`:

- `connect.alone` (T7): 1 test passed in Firefox and 1 in WebKit, as in Chromium.
- The summed lines of `continuous` and `scope`: `continuous-entry` reaches 76 files, 4 of them outside the core;
  `scope-entry` reaches 103 files, 1 outside the core. These lines sum what is outside the core, so their figures move
  little; the four lines that sum whole closures (`engine` 90 files, `states` 94, `drivers` 96, `axis-split` 52) are the
  ones the file count inflates.
- Step 6's build did not wait for a load below 4: it ran after Step 5 at once, and the load was 9.7 at its end. The
  served tests started only once the load was below 4.

Still not given: the page-weight figures at `d08c05f2`; the per-file breakdown of webpack's 50.5 kB and rolldown's 44.6 kB
for `attach`; rolldown's count of files nothing imports in the gate's own output (Task 8b's 21 of 42 stands); a Task 0
report (the lockfile is read from git).

**Verdict: the gate of group T is green.** §7.6 holds on the gate's commit (Steps 3 and 4, with the re-runs of 4.2), P2
holds (Steps 2, 3, 5 and 6), and Steps 8 and 9 leave no finding open on behaviour: the final review's findings are fixed
(5cc7d39c), the two failures met during the gate had their cause found and fixed (`5d522807`, `a4736e69`), and both
predate group T. One finding on a measure goes to 5c for the maintainer: the loading page shows `/engine` at 81.5 kB
beside the core's 54.6 kB, which holds the engine, because the summed lines gzip each of about ninety files alone
(spec §6.5 defines them so; whether they are bundled like the core is the maintainer's decision).
