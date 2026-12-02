# Motion step 4/8, the rest of the motion and `disappear` out of sight: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the motion of the new model (`timingBy`, `iterations`, `alternate`, `offset` and `easing` per keyframe, a free
spring, `draw`, `along`, the preset `trace`), make two claims on the two axes of `translate` or `scale` run side by side, play
`animateStyle` through the registry of claims and migrate its eighteen callers in `@udixio/core`, give `press` one owner, take
`disappear` out of the docs and of the new entry points, and prove timings and compositing with tests that owe nothing to the
code under test.

**Architecture:** `claims.ts` is first cut into sixteen files by responsibility, around the one cycle of its functions, as a pure move, and stays their one door. The
split per axis is two modules: `channel-split.ts` (the mechanism: four registered custom properties, the keyframes of an axis,
the bridge; pure, no import of the registry) and `claims/split.ts` (when a property of an element splits and merges). A
property splits on demand only, and nothing is written inline: the bridge and the resting axis are holds. `animateStyle` becomes
a manual play at level 8 that imports the registry statically; a kept frame is a held animation, so the controllers set, clear
and give back what they animate through `animateStyle` (rules R-a to R-f), never through `element.style`. The order is the
spec's groups A to G and its two gates: the registry's split, five engine facts, the oracle and the first weights (gate 1/2)
before the motion and the split are written; the fixture page and the eighteen components looked at by the maintainer (gate
2/2) at the end.

**Tech Stack:** TypeScript 5.9; WAAPI, `CSS.registerProperty`, `linear()`; Vite library build with shared chunks; Vitest 4
(`unit` on Node, `browser` with Playwright in Chromium, Firefox, WebKit; `cdp()` of `vitest/browser` in Chromium);
`size-limit` and `size-report.json`; esbuild for the reference pages; `node --test` (Node 24); React 19 on jsdom, Angular on
Jest, Svelte 5 on Vitest; Astro (`apps/doc`) with `@udixio/ui-react` islands; Playwright for the doc's `*.browser.test.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-01-motion-step4-design.md` ("the spec"), with the maintainer's answers of 2026-12-01
in its §10: questions 1 to 3 apply as recommended; Prettier's width stays at its default and no `chore` commit changes it. It
implements a part of `docs/superpowers/specs/2026-11-28-motion-model-design.md` ("the model") and follows
`docs/superpowers/specs/2026-11-28-motion-step3-slice-design.md` ("the step 3/8 spec"). Executors read the spec section a task
names; this plan does not repeat its rules, it fixes the files, names, signatures, tests and order.

## Global Constraints

- **Repository rules**: `AGENTS.md` (`CLAUDE.md` links to it), `apps/doc/AGENTS.md`, `packages/ui-angular/AGENTS.md`. SOLID: one
  responsibility per module, clear interfaces. No hardcoded value, no shortcut that leaves debt: fix the cause. English in
  every file: code, comments, commit messages, docs. Short TSDoc on every export, no comment that narrates history.
- **Git.** Each implementer works in its own Git worktree, on a branch based on `feat/anime` and named by kind
  (`feat/motion-step4-<nn>-<slug>`, `refactor/…`, `test/…`, `docs/…`, `chore/…`), and may commit there. **The orchestrator
  merges** each finished and verified branch into `feat/anime`, in the order of this plan, and checks the contents of each
  commit. Uncommitted changes in the maintainer's checkout are preserved; if they prevent a safe merge, stop and ask. Never
  switch that checkout's branch, and never `git stash`, `git restore`, `git checkout -- <file>` or `git reset` there.
  Conventional Commits (they drive versioning and the changelog):
  `git commit -m "<message>" -- <explicit paths>`, new files staged first with `git add <path>`, moves with `git mv`, the
  message ending with the session's Co-Authored-By line. No `pnpm install`, no new dependency.
- **A task that depends on another starts from a `feat/anime` that holds the other's merge.** A step marked **[shared]** edits
  a file another task of the same group edits: its implementer rebases on `feat/anime` after the other task is merged, then
  does the step. Shared files: in `packages/motion` `src/index.ts`, `src/engine-entry.ts`, `src/claims.ts`,
  `src/keyframes.ts`, `src/timing-plan.ts`, `src/player.ts`, `src/define-motion.ts`, `src/manifest.ts`, `package.json`,
  `vite.config.mts`, `.size-limit.mjs`, `size-report.json`, `motion-manifest.json`, `scripts/package-exports.test.mjs`,
  `README.md`; in `apps/doc` `scripts/motion-api.groups.mjs`, `src/data/motion-api.json`, `src/lib/motion-glossary.ts`.
- **The engine is WAAPI.** `@udixio/motion` on WAAPI is the direction; anime.js stays only for the SVG morph and the easings it
  provides. No other engine and no new mechanism: the mechanisms of this step are the spec's (a hold is a zero-duration
  filling animation made by `holdKeyframe`; a split is the four registered properties of spec §4.2). The maintainer was asked
  about the one mechanism that replaces another (a component's end state becomes a held animation: spec §10, question 1,
  answered yes). Anything beyond the spec goes back to the designer.
- **Tests.** Every feature is tested: unit tests for its logic, a browser test for what a user sees or does. Test behaviour
  through the public interface (`animateStyle`, `attach`, `claimsOf`, `defineMotion`, the controllers' factories, the DOM, the
  events). Mock or spy only what is outside the repository (the clock, the network, a browser API such as
  `CSS.registerProperty` in case A10), never a module of the project. Whoever writes the code writes its tests. Existing tests
  are edited only where the spec names them: the step 3/8 case C1 (it becomes A1), the `atOnce` test "all or nothing per
  property" (A12), the reader's "draw and along are skipped" test (U7), and the controllers' specs by the rule of spec §6.3.
- **Test conventions** (spec §7): real pointer and keyboard input through `userEvent` of `vitest/browser`; values read with
  `getComputedStyle`; `expectNoJump` (`src/test-utils/no-jump.ts`) against a twin for a discontinuity, never a threshold of
  the test's own; no test depends on real time (an animation is paused and sought with `currentTime`, or the scale is 4).
  **A timing is proved by the oracle** of Task 5/54, with its params, duration and scale written as literals copied from
  `scripts/spring-source.json`; never by a twin built with `planTiming` or `resolveWaapiTiming`.
- **Who runs what.** Implementers run only light, targeted checks: the unit files of their task,
  `npx tsc --noEmit -p tsconfig.spec.json` in the package they touched, and at most one browser file in one engine
  (`MOTION_BROWSERS=chromium` or `CORE_BROWSERS=chromium`). **The orchestrator** runs the heavy checks, serially, after each
  group: builds, the three-engine browser runs (one file at a time, engines in series), `size-limit`, the doc build and the
  doc suites (one browser test file at a time), Nx with `--parallel=1` (2 at most). At most two implementers that run a
  browser file work at the same time. Check `cut -d' ' -f1 /proc/loadavg` first: wait while above 6 (a doc build: below 4 and
  3 GB free).
- **Weight is measured and reported, never a limit** (the step 3/8 spec, §6.6; spec §3.11). No line of `.size-limit.mjs` has a
  `limit`. The alert is `size-report.json`, committed: its test fails when it is stale, and the repair is
  `node scripts/size-report.mjs`, never a change of code. The commit that regenerates it names the entries that moved and what
  moved them. **Nobody changes a design, moves code to another entry, shortens a message, drops or postpones a behaviour, or
  stops a task for a figure**, and no brief asks for it. The known move of this step (`@udixio/motion/animate` loads the
  registry and the player) is named in the commit of Task 23/54.
- **Styles and docs controls.** Style with Tailwind classes and the theme's tokens: no `.css` file, no `<style>` block, no
  hardcoded colour, radius, spacing or duration; only what has no utility goes in a Tailwind v4 `@utility` that reads the
  theme's variables. Every control in `apps/doc` (pages, examples, fixtures, the site's chrome) is a Udixio component; a
  native element only in the HTML example and for the element that is itself the animation.
- **Parity.** A component's behaviour lives once in `@udixio/core`; this step changes the controllers, not the adapters. The
  unit suites of `ui-react`, `ui-angular` and `ui-svelte` pass **unedited** (case C3): one that fails is a finding, not a test
  to rewrite. Angular and Svelte get no trigger of the new model in this step (5/8).
- **Finished** means: tests pass, type checks add no error, files are formatted
  (`pnpm exec prettier --write <files>`, default width), the docs in `apps/doc` are up to date, and anything visual has been
  looked at in a browser, in light and dark, and with reduced motion. Never claim "no regression" from tests and an HTTP 200
  alone. Nothing type-checks `apps/doc`: after renaming or retyping a public name, grep `apps/doc` for the old one.
- **Subagents.** Implementation and review fixes: Haiku, effort `high` by default, `max` where marked, each task sized to end
  well under 500k tokens of context; a task handed back above it goes, for its fix rounds, to a fresh implementer with the
  brief, the report and the findings. Reviews: Sonnet, effort `high`, for the tasks marked "Review: Sonnet" (logic or an
  interface); the others are covered by the final review (Task 54/54). A design question found by anyone (architecture, a
  public interface, a mechanism, visual or motion direction, wording) goes back to the designer (Fable, effort `medium`)
  through the orchestrator; difficult root-cause debugging goes to Opus, effort `medium`, and so does the one research task of the plan, the budget
  audit (Task 8/54; ruling 5). `model` and `effort` are set
  explicitly for every subagent.
- **The spec changes only when a decision it records changes.** A fact of spec §4.5 that fails its expected reading is applied
  as its row says; only a registry `translate` that is not composited in whole mode goes back to the designer.

### Brief block (paste into every implementer brief)

> - You work in your own worktree on a branch based on `feat/anime`. Commit only your paths:
>   `git commit -m "…" -- <paths>`, Conventional Commits, English. The orchestrator merges; you never touch another checkout.
> - Tests first: write the failing test, run it, see it fail for the right reason, then implement. Test behaviour through the
>   public interface; mock only what is outside the repository. Never mock a module of the project. Existing tests are edited
>   only where your task names them.
> - A timing is asserted with the oracle of `src/test-utils/oracle.ts` and literals; a discontinuity with `expectNoJump`. No
>   test waits on a timer: pause and seek, or set the scale to 4.
> - Animation: `@udixio/motion` on WAAPI only, by the mechanism the spec names. No other engine, no new mechanism: ask.
> - Style with Tailwind classes and theme tokens; every control in `apps/doc` is a Udixio component. Before reporting a doc
>   task, grep `<button|<input|<select|role="tab"` in the files you touched and justify each native one.
> - Weight is reported, never a limit: change nothing for a figure.
> - Short TSDoc on every export you add. Format the files you changed with `pnpm exec prettier --write <files>`.
> - Run only the checks your task names. Never `nx build`, `astro build`, a whole suite or a second engine.
> - A question of design is not yours to settle: stop and report it with the two options you see.

## Review Focus

1. **An inline write hidden by a kept frame.** A controller that still writes `el.style.p` for a `p` it animates shows a stale
   value after the migration, and only in a browser (jsdom holds inline). Pinned by case C2 in every controller task with an
   at-once branch (set at once then animated, animated then set at once), by the last-test sentence on the `style` attribute
   (spec §6.3), and by `navigation-rail`, whose adapters render an inline rest under the kept frame (Task 28/54).
2. **Entering and leaving the split in one task.** A twin created with another `startTime`, a bridge created before the holds,
   or a merge that leaves a finished animation behind: A2 (0.5 px across the split), A3 (`getAnimations()` empty, `style`
   attribute unchanged at every frame), A4 (a rest of `translate: -50% 0` and a third value keep theirs). Tasks 18/54 and
   19/54.
3. **One registry, whatever lands first.** `dist/animate.js` and `dist/engine.js` must reach the same `claims/*` chunk (S12),
   and the legacy claims must be adopted before the first claim of the new model when the engine entry never loads (S10).
   Tasks 23/54 and 24/54.
4. **A pure move stays pure.** In Tasks 1/54 and 2/54 no test file, no export and no message changes; the diff of every moved
   function is its indentation and its imports. The reviewer reads `git diff -M --stat` and the build's warnings, not the
   implementer's summary.
5. **An oracle that agrees with the code because it reads the code.** `oracle.ts` imports `springOffset` and nothing that plans
   or routes a timing; every param in a test is a literal. The reviewer greps its imports and the literals of O1 to O7.
6. **A component destroyed while it keeps frames.** `animateStyle` has no attachment, so nothing clears a kept frame at
   detach: each `destroy()` follows R-d, and its spec asserts that `el.getAnimations()` lists nothing the controller made.

## Mismatches between the spec and the code, and gaps (2026-12-01)

Each is resolved here only where the code leaves one reasonable choice; the others were questions, ruled by the designer
(end of plan).

| #   | Spec says                                                                                                                 | Code or plan finds                                                                                                                                                                                                                                                                         | Plan                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1  | §2.1, R2: "the four specs of `triggers/`", "the seven browser specs".                                                     | `src/triggers/` holds five browser specs (`presence`, `scroll`, `scroll.cold`, `states`, `states-interruption`).                                                                                                                                                                           | R2 runs all eight, unedited.                                                                                                                                                              |
| M2  | §6.3: six files of `apps/doc` call `animateStyle`, with three `motion-animate-player` examples.                           | Four examples (HTML too), plus `Collapsible.tsx`, `scenes/springs.ts`, `root/previews.ts`; several pages quote the call in prose.                                                                                                                                                          | Task 43/54 reads every file `grep -rl animateStyle apps/doc/src` finds.                                                                                                                   |
| M3  | §9 assigns O1 to O5 and O7 to group A, and K0 to group A.                                                                 | O6 (`animateStyle`) and K1 to K6 have no group. K2 needs the split, K5 the new `animateStyle`.                                                                                                                                                                                             | O6 with Task 23/54; K1 to K6 in Task 48/54, after groups C and D.                                                                                                                         |
| M4  | §9: `disappear` (§3.7) is group F; S5 (group D) expects `animateStyle` to refuse a `disappear` motion.                    | `UnreadMotion.reason: 'disappear'` must exist before group D.                                                                                                                                                                                                                              | The reader's reason and U7 move to Task 13/54 (group B, the reader). Group F keeps the entry points and the docs. Confirmed (ruling 1).                                                   |
| M5  | §9: in group B "(2) and (3) after (1); (4) after (1)".                                                                    | (3) and (4) both edit `keyframes.ts` and its spec; (2) and (4) both edit `timing-plan.ts`.                                                                                                                                                                                                 | 11/54, then 12/54 ∥ 13/54, then 14/54 to 16/54 in series.                                                                                                                                 |
| M6  | §9: group D runs beside C and "touches `animate.ts`, `claim-bridge.ts` and `player.ts`'s measure, not `claims/`".         | §5.2 (a `null` or an `auto` size removes the kept frame of its channel) and §5.1 (`atOnce`) are stated for `animateStyle`; the registry already offers both: `play` with `AT_ONCE_PLAN`, and the release of what a `null` clears (`endEventOn`, `coverEvent`). Only an `auto` size is new. | Ruling 2: no method is added and group D touches no file of `claims/`; `keyframes.ts` and `player.ts` carry `auto` (Task 22/54). Only if S4 shows otherwise, one step goes to Task 20/54. |
| M7  | §3.8: `parseOwnTransform`'s callers are `layout/measure.ts`, `layout/plan.ts` and `layout.ts`.                            | Three calls in two files: `layout/plan.ts` (line 57) and `layout/measure.ts` (`ownOf`, line 10; `measureWith`, line 95); `layout.ts` only re-exports it.                                                                                                                                   | Task 46/54 changes the three calls; the re-export follows the signature.                                                                                                                  |
| M8  | §8.1 is in group F, "beside C, D and E".                                                                                  | The API page, the manifest and the MCP copy are generated from exports that groups C and D add.                                                                                                                                                                                            | Hand-written facts in Task 47/54 (group F); the generated ones in Task 53/54 (group G).                                                                                                   |
| M9  | §7.2, D1: "the React suite".                                                                                              | React's Vitest runs on jsdom (no WAAPI): it can assert the rest and the report, not that nothing plays.                                                                                                                                                                                    | D1 for React asserts on jsdom that the element is unwritten and reported once; the browser reading is `attach` and `connectMotion` (Task 45/54).                                          |
| M10 | §3.12, §10 question 3: the audit arrives at gate 1/2 "with a proposal per row"; the answer is to restore every behaviour. | The restorations cannot be sized before the audit exists.                                                                                                                                                                                                                                  | Task 10/54 (gate 1/2) turns each row to restore into a task written on the template of this plan; Task 44/54 holds them.                                                                  |
| M11 | The step 3/8 plan kept a progress ledger in `.superpowers/sdd/2026-11-17-animation-docs/progress.md`.                     | That folder is not in the repository.                                                                                                                                                                                                                                                      | "The ledger" below is the orchestrator's own progress file, wherever it keeps it; the figures that matter also go in the step's report.                                                   |

## Groups, gates and order

| Group | Tasks                                                                                        | Runs                                        | Why not more parallel                                                                                                                                                    |
| ----- | -------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A     | [1/54 → 2/54] ∥ 3/54 ∥ 4/54 ∥ [5/54 → 6/54] ∥ 7/54 ∥ 8/54 ∥ 9/54                             | seven lanes                                 | 1 and 2 both write `claims*`. The others own new files, core's `press`, or no source. 3, 4, 6 and 7 run a browser file: two at a time.                                   |
| —     | **Gate 1/2**: Task 10/54                                                                     | orchestrator                                | The split is written on the facts; the motion's tests on the oracle.                                                                                                     |
| B     | 11/54 → [12/54 ∥ 13/54] → 14/54 → 15/54 → 16/54 → the fix round of 15/54                     | one lane, two wide once                     | See M5. 15, 16 and the fix round of 15 all write `player.ts` and `motion-complete.browser.spec.ts`; the round ends before 18/54 writes `claims/`.                        |
| C     | 17/54 (from gate 1/2, beside B) → 18/54 → 19/54 → 20/54 → 21/54 → 21b/54 (18 after 14/54)    | serial                                      | Alone on `claims/`. 17 is a pure new module.                                                                                                                             |
| D     | 22/54 → 23/54 → 24/54 (after 16/54), beside C                                                | serial                                      | All three write `animate.ts` or what it calls. No file of `claims/` (ruling 2); only its fallback step would wait for 20.                                                |
| E     | 25/54 to 42/54 in four batches, then 43/54 (after 24/54); the orchestrator's part of 43 last | two implementers at a time, any batch order | One controller and its spec are one task, on disjoint files; each runs a browser file, hence two at a time.                                                              |
| F     | 44/54 ∥ 45/54 ∥ 46/54 ∥ 47/54 (after 13/54), beside C, D and E                               | four lanes                                  | Disjoint: what the audit names / `attach`, `connect` and React / the layout / hand-written docs. The warning step of 46 writes `claims/` and waits for 21/54 (ruling 3). |
| G     | 48/54 ∥ 49/54 ∥ [50/54 → 51/54] ∥ 52/54 ∥ 53/54 (after C, E and F), then 54/54               | five lanes, then the orchestrator           | 50 and 51 share the examples' folders and `motion-examples.test.mjs`.                                                                                                    |
| —     | **Gate 2/2**: Task 54/54, the maintainer looks at the fixture and at the eighteen components | orchestrator                                |                                                                                                                                                                          |

- Task reviews (Sonnet, effort `high`): 1, 2, 5 to 9, 11 to 24, one controller per batch of E (25, 33, 37, 41), 45, 46. The others are covered by the final review (Task 54/54).
- **After each group the orchestrator** merges the group's branches, then runs, serially: the builds
  (`npx nx build @udixio/motion --skip-sync`, then `@udixio/core`, `@udixio/ui-react`, `ui-svelte`,
  `npx nx build ui-angular --skip-sync --exclude-task-dependencies`, `@udixio/mcp`; `--parallel=1`); in `packages/motion`
  `npx vitest run --project unit`, `node --test scripts/*.test.mjs`, `npx tsc --noEmit -p tsconfig.spec.json`, and the group's
  new or changed browser files in the three engines (`MOTION_BROWSERS=<engine> npx vitest run --project browser <file>`, one
  file at a time, engines in series; a file that fails is re-run alone before it is called a failure); the same for
  `packages/core` with `CORE_BROWSERS` when the group touched it; then `node scripts/size-report.mjs` and
  `npx size-limit --json`, and writes every entry that moved, with its cause, in the ledger.
- **At each gate** the orchestrator adds what the gate's task lists: the full three-engine suites, the weight report
  (`size-report.json` and `node scripts/page-weight.mjs`), and at gate 2/2 the look at the fixture page and at
  `/motion/fixtures/components` at 1280 and 375 px, in light and dark, and with reduced motion.

---

## Group A: before gate 1/2

### Task 1/54: `claims.ts` split (a): what is below the cycle (spec §2.1) — group A

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/claims/types.ts`, `order.ts`, `state.ts`, `stacks.ts`, `frames.ts`, `reports.ts`,
  `at-once.ts`, `animations.ts`, `kept.ts`
- Modify: `packages/motion/src/claims.ts` (it imports what moved and re-exports what it exported)

**Interfaces:**

- Consumes: the table of spec §2.1, which places every declaration: nothing is chosen here. The nine files hold 90 of the
  135 declarations; none of them reads anything that stays in `claims.ts`, so no file of `claims/` imports `claims.ts`.
- Produces: the nine files, each holding exactly the declarations its row lists, under their names of today, in the order
  `claims.ts` has them. A declaration another file reads gains `export`, and nothing else changes.
  `claims.ts` exports exactly what it exported (compare `grep -n "^export" src/claims.ts` before and after, and the
  `index.d.ts` and `engine.d.ts` of a type build).

- [ ] **Step 1: The proof exists already** (R1): `src/claims.spec.ts` and `src/claim-bridge.spec.ts` are the failing-test step
      of a pure move. Run them and note the count: `cd packages/motion && npx vitest run --project unit src/claims.spec.ts src/claim-bridge.spec.ts`: PASS, N tests.
- [ ] **Step 2: Move**, in the order of the dependency line of spec §2.1: `types` and `order`; `state`; `stacks`;
      `frames`, `reports` and `at-once`; `animations` and `kept`. Each file imports only from files before it in that
      line (`reports`: `types`, `state` and `stacks` only). Cut the declarations with their comments, paste them unchanged,
      add the imports. No rename, no reordering inside a function, no change of a message. If the compiler asks for an
      import against the line, stop and report it: the table is then wrong, and it is not the implementer's to re-cut.
- [ ] **Step 3: Run** the two unit files (same N, PASS), `npx tsc --noEmit -p tsconfig.spec.json` (no new error),
      `MOTION_BROWSERS=chromium npx vitest run --project browser src/claims.browser.spec.ts` (PASS). `git status` shows no
      test file modified. `wc -l src/claims/*.ts`: none above 400 (the largest, `state.ts`, is about 260).
- [ ] **Step 4: Commit** `refactor(motion): what the registry's lifecycle stands on, in its own files`.

### Task 2/54: `claims.ts` split (b): the lifecycle, the contracts and the registry (spec §2.1) — group A, after 1/54

Implementer: Haiku, effort `max` (a fresh one, with the report of 1/54). Review: Sonnet, on both tasks together.

**Files:**

- Create: `packages/motion/src/claims/lifecycle.ts`, `start.ts`, `hold.ts`, `play.ts`, `drive.ts`, `external.ts`, `registry.ts`
- Modify: `packages/motion/src/claims.ts` (re-exports only, at the end), `packages/motion/scripts/package-exports.test.mjs` **[shared]**

**Interfaces:**

- Produces: the sixteen files of spec §2.1; `claims.ts` is the one door (`export … from './claims/….js'`, and its
  `export { CLAIM_LEVELS }`) and no import changes anywhere else in the repository. `lifecycle.ts` holds the nineteen
  functions of the cycle and nothing else.
- Produces (`package-exports.test.mjs`, case R3): `no file of src/claims is above 400 lines, but lifecycle.ts, capped at 650`
  (the exception and its cap are named constants of the test); `the files of src/claims import each other one way` (the
  test reads the relative imports of `src/claims/*.ts`, `import type` included, and fails on a cycle and on an import of
  `../claims.js`: it does not depend on a build log).

- [ ] **Step 1: Write the failing test** R3 (the cycle case passes on the nine files; the door case fails while `claims.ts`
      holds the rest). Run `node --test scripts/package-exports.test.mjs`: FAIL on the new case only.
- [ ] **Step 2: Move** `lifecycle` in one edit (its nineteen functions leave together: any part of them left behind is a
      cycle with `claims.ts`), then `start`, then `hold`, `play`, `drive` and `external`, then `registry`, as in Task 1/54.
- [ ] **Step 3: Run** the two unit files, `tsc`, R3, and `src/coexistence.browser.spec.ts` in Chromium: PASS, unedited.
- [ ] **Step 4: Commit** `refactor(motion): the registry's lifecycle and contracts in their own files, claims.ts their one door`.
- [ ] **Step 5 (orchestrator):** build (no circular-dependency warning); R2 in the three engines, one file at a time:
      `claims.browser`, `coexistence.browser`, `layout-held-state.browser` and the five specs of `src/triggers/` (M1), all
      unedited; `size-report.json` regenerated (a pure move may move bytes between chunks: named in the commit).

### Task 3/54: the engine facts F 3/5 to F 5/5, S 2/10 and S 4/10 (spec §4.5) — group A

Implementer: Haiku, effort `max`. Review: none (the orchestrator's verdict at gate 1/2 is the review).

**Files:**

- Modify: `packages/motion/src/engine-facts.browser.spec.ts` (DOM and WAAPI only: it imports nothing of the package)

**Interfaces:**

- Produces: one `describe` per fact, named `F 3/5`, `F 4/5`, `F 5/5`, `S 2/10`, `S 4/10`. Each logs one JSON line
  `{ fact, engine, label, values }` through `console.info` and asserts the expected reading of its row. The verdict of gate
  1/2 gives the briefs of Tasks 18/54 to 21/54: `BRIDGE` (`'hold'` or `'inline'`), `TRANSITION_REPORT` (boolean),
  `AXIS_LIVE_END` (per engine and per syntax: `'sum'` or `'decline'`). **The verdict is in (spec §4.6):
  `'refreshed-hold'`, `false`, `'sum'`.**

- [ ] **Step 1: Write the facts**, setups and readings of the table of spec §4.5 verbatim, tolerances of the spike (0.5 px,
      0.005 of a scale). F 3/5: the filling hold above two animations of the axis properties sought to 25, 50 and 75 %, for
      `translate`, for `scale` and with a percentage. F 4/5: `transition: translate 200ms`, then the declarations of
      Tailwind's `transition` utility (copied from `node_modules/tailwindcss` with its version in a comment), then `all`;
      `transitionrun` counted and the value read at each frame. F 5/5: the three sums written down, asserting nothing but
      that a value is read. S 2/10 and S 4/10 as the step 3/8 spec's §4.3 wrote them (`git log` finds the deleted
      `src/spike/c1-channels.browser.spec.ts`).
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/engine-facts.browser.spec.ts` to the
      end: a failure is data, not a reason to change a criterion.
- [ ] **Step 3: Commit** `test(motion): the engine facts the split per axis rests on`.
- [ ] **Step 4, before the merge (the verdict, spec §4.6, point 4):** the file must pass in the three engines, each fact
      asserting the reading of each engine (as S 11/11 does), each logged before it asserts. The refresh of a bridge is: one
      computed read of an axis property, then the old hold cancelled and a new one created and persisted, in one task. - F 3/5 (a), the hold made once (today's test): "follows" in Chromium; in Firefox and WebKit every row reads the
      values of its block's first row. - F 3/5 (b), added: the same three blocks with the bridge refreshed after each seek, read in that task: within
      tolerance in the three engines. - F 3/5 (c), added: the px block refreshed with no style read first: Firefox reads the values of the seek before,
      the others follow. - F 3/5 (d), added: an inline `translate: var(…) var(…)` on an element with each of the three transitions, its `x`
      axis from 40 px to 100 px in 300 ms: at least one `transitionrun` in the three engines. - F 4/5: the bridge refreshed in each frame before the read, the axis from 40 px to 100 px: no `transitionrun`, no
      `CSSTransition` listed, every frame within tolerance, the three engines and the three declarations. - F 5/5: asserts `15px`, `calc(50% + 10px)` and `2.5` in the three engines. - Recorded, no expectation: one hundred elements whose `x` axis animates, refreshed in each frame for ninety
      frames after one style read for the document: the script time of the refresh, median and longest. - The doc comments of F 3/5 and F 4/5 state the rule of spec §4.6, not "the bridge is a hold, not an inline value"
      alone. S 2/10 and S 4/10 do not change. Run the file once per engine, then amend or add a commit
      `test(motion): the engine facts record what each engine reads of a var() hold`.

### Task 4/54: the compositor reader, its controls, F 1/5 and F 2/5 (spec §3.10, §4.5) — group A

Implementer: Haiku, effort `max`. Review: none (gate 1/2).

**Files:**

- Create: `packages/motion/src/test-utils/compositor.ts`, `packages/motion/src/compositor.browser.spec.ts`

**Interfaces:**

- Produces (`compositor.ts`, tests only):
  - `export interface CompositorReading { readonly id: string; readonly composited: boolean; readonly reason?: string }`;
  - `export type CompositorMethod = 'trace' | 'layer-tree'`;
  - `export function recordCompositor(run: () => Promise<void>, method?: CompositorMethod): Promise<readonly CompositorReading[]>`;
  - `export function calibrate(): Promise<CompositorMethod | null>` (the two controls with each method in turn; `null` is "no reading");
  - `export function layerCount(): Promise<number>`; `export function mainThreadAnimationFrames(ms: number): Promise<number>`;
  - `export function frameTimes(ms: number): Promise<readonly number[]>` (the duration of each frame presented during `ms`, from the trace).
- The spec's [Hyp] on `cdp()` and on the trace events is checked here first: read
  `node_modules/vitest/dist/browser*` and `@vitest/browser-playwright` (4.1.11) for `cdp`, and one recorded trace for the
  shape of the `Animation` events; write what was found in the file's header comment.

- [ ] **Step 1: Write the failing test** K0 in `compositor.browser.spec.ts`: `the reader tells opacity from width`
      (`calibrate()` is not `null`; with it a plain `opacity` animation is composited and a plain `width` one is not). The
      file skips itself by name outside Chromium, and when `calibrate()` is `null` it **fails with the message "no reading"**,
      never passes.
- [ ] **Step 2: Run** in Chromium: FAIL (no reader).
- [ ] **Step 3: Implement** the reader, the trace method first, the layer tree second.
- [ ] **Step 4: Add F 1/5 and F 2/5**, DOM and WAAPI only: a whole `translate` animation then the same in split mode, built
      by hand in the test (registered properties and a filling bridge), each logged composited or not with its reason; one
      hundred elements each held by a zero-duration filling hold of `scale`, at rest for two seconds, `layerCount()` against
      the same page without the holds; then one other element animates for two seconds and `frameTimes()` is logged (the
      median and the longest), for the page with the holds and, twice, for the page without them: the difference between
      those two runs is the spread a regression is read against (ruling 6). They record and assert nothing but K0.
- [ ] **Step 5: Run** in Chromium: K0 PASS, or "no reading" reported to the orchestrator with what both methods returned.
- [ ] **Step 6: Commit** `test(motion): a compositor reader calibrated on two controls, and the two compositor facts`.

### Task 5/54: the timing oracle (spec §3.9) — group A

Implementer: Haiku, effort `high`. Review: Sonnet (every timing test of the step rests on it).

**Files:**

- Create: `packages/motion/src/test-utils/oracle.ts`, `packages/motion/src/test-utils/oracle.spec.ts`

**Interfaces:**

- Produces: `springOracle`, `curveOracle`, `expectFollows`, signatures of spec §3.9 verbatim. `oracle.ts` imports
  `springOffset` from `../spring.js` and the tolerances of `./no-jump.js`, and nothing else of the package.

- [ ] **Step 1: Write the failing tests** (`oracle.spec.ts`, node): `a spring oracle starts at from and settles at to`;
      `a scale of 2 reads at 2t what a scale of 1 reads at t`; `a critically damped spring never overshoots, a ratio of 0.6 does once`;
      `a linear curve is linear` (points `0, 0, 1, 1`); `ease-in-out is 0.5 at half its duration`;
      `the oracle imports nothing that plans a timing` (the test reads the file's import lines).
- [ ] **Step 2: Run** `npx vitest run --project unit src/test-utils/oracle.spec.ts`: FAIL.
- [ ] **Step 3: Implement.** `expectFollows` finds the animation of `property` with `element.getAnimations()` and its
      effect's keyframes, pauses it, seeks it with `currentTime` and compares the computed value.
- [ ] **Step 4: Run**: PASS; `tsc`: no new error. **Commit** `test(motion): a timing oracle written from the spring formula and literals`.

### Task 6/54: the oracle cases of today's triggers, O1 to O5 and O7 (spec §7.2) — group A, after 5/54

Implementer: Haiku, effort `high`. Review: Sonnet (with 5/54).

**Files:**

- Create: `packages/motion/src/timing-oracle.browser.spec.ts`

- [ ] **Step 1: Write the cases** O1 (`hover` on `{ scale: 1.04 }` at 25, 50, 75 and 100 %, at a scale of 1, 0.5 and 4), O2
      (`press` on `dip`), O3 (the entry of `rise`: `y` and `opacity` on their two springs), O4 (the exit of
      `presence: 'rise'`, backwards), O5 (`scroll` on `parallax`, sought: 48, 0, −48), O7 (a delay of 100 ms at a scale of
      2). The params of `spring.fast.spatial`, `spring.default.spatial` and `spring.default.effects` are copied as literals
      from `scripts/spring-source.json`, with a comment that says so.
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/timing-oracle.browser.spec.ts`. These
      cases describe today's code: they are expected to PASS. **A case that fails is a finding** (a wrong timing that the
      twins shared): report it with the values read; do not change the oracle or the tolerance to make it pass.
- [ ] **Step 3: Commit** `test(motion): the timing of every trigger against the oracle`.

### Task 7/54: `press` has one owner (spec §3.6) — group A

Implementer: Haiku, effort `high`. Review: Sonnet (a public surface moves).

**Files:**

- Modify: `packages/motion/src/index.ts` **[shared]**, `src/state-entry.ts`, `src/press.browser.spec.ts`,
  `src/manifest-types.spec.ts`; `packages/core/src/lib/dom/index.ts`, `state-layer.ts`;
  `packages/ui-react/src/tests/Motion.types.spec.tsx`- Delete: `packages/core/src/lib/dom/press.ts`, `press.browser.spec.ts`

**Interfaces:**

- Produces: `press`, `PressOptions`, `PressStart` exported by the main entry of `@udixio/motion` only.
  `@udixio/motion/states` keeps `pressTrigger` and `provideStates({ press })` and stops re-exporting `press`;
  `@udixio/core` exports neither `press` nor `PressStart`.

- [ ] **Step 1: Carry the cases.** `diff packages/core/src/lib/dom/press.browser.spec.ts packages/motion/src/press.browser.spec.ts`
      case by case; a case of core's that motion's lacks is added to motion's first. None is dropped. List them in the report.
- [ ] **Step 2: Write the failing type tests** (T3): `import { press } from '@udixio/motion'` compiles; from
      `@udixio/core` and from `@udixio/motion/states` it does not (`// @ts-expect-error`). Run `tsc` in both packages: FAIL.
- [ ] **Step 3: Implement**: the export, the removed re-export, the two deletions (`git rm`), `state-layer.ts`'s import.
- [ ] **Step 4: Grep** `press` and `PressStart` imported from `@udixio/core` or `@udixio/motion/states` in `apps/doc` and
      the three adapters; fix each; report the list.
- [ ] **Step 5: Run** T3, `src/press.browser.spec.ts` (motion, Chromium) and
      `CORE_BROWSERS=chromium npx vitest run --project browser src/lib/dom/state-layer.browser.spec.ts` (core): PASS (P1).
- [ ] **Step 6: Commit** `refactor(motion)!: press is exported by the main entry only, and core's copy is gone` (the body
      names the removed exports of `@udixio/core`).

### Task 8/54: the budget audit (spec §3.12) — group A

Implementer: Opus, effort `medium` (advanced research, read-only: ruling 5). Review: Sonnet, on the rows that claim "nothing was given up".

**Files:**

- Create: `docs/superpowers/reports/2026-12-01-motion-budget-audit.md`

- [ ] **Step 1: List the commits**: `git log -i --grep` on `budget`, `ceiling`, `limit`, `weight`, `kB` under
      `packages/motion`, and `git log -S` on `budget` and `limit` in the `.size-limit` files (about sixty).
- [ ] **Step 2: Read each diff** and write one row: what it changed; whether a behaviour, a message or a clearer structure
      was given up; what restoring it would take (files, tests); a proposal (restore, or leave with the reason of design).
      Rows that only moved a figure go in one line. The known candidates of spec §3.12 (`045b79d9`, `aaf1be07`, `ed122722`,
      `ef8941f1`, `e1c18883`, `6eec8163`) each have a row.
- [ ] **Step 3: Commit** `docs(superpowers): the audit of what the weight budget took from motion`. Nothing is undone here.

### Task 9/54: the two reference pages, measured by the repository (spec §3.11) — group A

Implementer: Haiku, effort `high`. Review: Sonnet (the figures are quoted to the maintainer). The orchestrator runs it.

**Files:**

- Create: `packages/motion/scripts/page-weight.mjs`, `packages/motion/scripts/page-weight.test.mjs`,
  `packages/motion/scripts/pages/react-presence-hover.tsx`, `packages/motion/scripts/pages/plain-attach-states.js`
- Modify: `packages/motion/bench/README.md` or the package README's maintenance section (one paragraph: how to run it)

**Interfaces:**

- Produces: `node scripts/page-weight.mjs [--json]` prints, for each page, the static load and the sum of the chunks, in
  bytes gzipped, bundled as `docs/superpowers/reports/2026-11-29-motion-weight-comparison.md` describes (esbuild, minified,
  tree-shaken, gzip, React external), from the built `dist/`. It exports `measurePages(dist): Promise<PageWeight[]>` with
  `interface PageWeight { page: string; afterFirstAnimationBytes: number; chunkBytes: number }`.

- [ ] **Step 1: Write the failing test** (`page-weight.test.mjs`, `node --test`): `both pages are measured` (two rows, each
      figure a positive integer); `a page that imports nothing weighs less than the React page` (a third, empty fixture).
- [ ] **Step 2: Run**: FAIL. **Step 3: Implement.** **Step 4: Run**: PASS (it needs a `dist/`: the orchestrator's last build).
- [ ] **Step 5: Commit** `chore(motion): the two reference pages are measured by a script of the repository`.

### Task 10/54: gate 1/2 — orchestrator

- [ ] **Step 1: Merge** the branches of Tasks 1/54 to 9/54; build (the recipe above).
- [ ] **Step 2: R1 to R3.** The unit suite of `packages/motion`; R2's eight browser files in the three engines, one at a
      time, all unedited (`git diff --stat <base>..HEAD -- 'packages/motion/src/**/*.spec.ts'` shows only the files Tasks 3
      to 7 name); R3.
- [ ] **Step 3: The facts.** `engine-facts.browser.spec.ts` in the three engines, `compositor.browser.spec.ts` in Chromium.
      Build the table, fact by engine, from the logged lines; write, for each fact, what it decided, by its row of spec §4.5:
      `BRIDGE`, `TRANSITION_REPORT`, `AXIS_LIVE_END`, the docs' sentence on split mode (F 1/5), the layer count and the frame times (F 2/5), page against page. **The designer's verdict is spec §4.6** (`'refreshed-hold'`, `false`, `'sum'`; the layers of F 2/5 change no mechanism and its frame times are noise by ruling 6): the report quotes it with the tables, and the facts file is merged only once Task 3/54 · Step 4 is done and it passes in the three engines. **F 2/5 has no
      threshold and a count that grows does not reopen the maintainer's yes** (ruling 6): it goes back, through the
      designer, only if the holds cause a defect on screen or a frame-time difference larger than the spread between the
      two runs without holds. If
      the reader reported "no reading", do S 8/10 once by hand with the procedure of the step 3/8 spec's §4.4. **A registry
      `translate` that is not composited in whole mode stops the plan** and goes to the designer with the reason.
- [ ] **Step 4: The oracle.** `timing-oracle.browser.spec.ts` in the three engines; a failing case is written in the report
      as a defect of step 3/8, with a fix task before group B if it is a timing of the plan or the routing.
- [ ] **Step 5: The first weights.** `node scripts/size-report.mjs`, `npx size-limit --json`, `node scripts/page-weight.mjs`:
      every entry and both pages, beside Motion's 34.3 kB and 28.1 kB. Not judged.
- [ ] **Step 6: Write** the sections "Gate 1/2" of `docs/superpowers/reports/2026-12-01-motion-step4.md` and commit it
      (`docs(superpowers): gate 1/2 of motion step 4/8`).
- [ ] **Step 7: The maintainer** (in French): the audit with its proposal per row, the first weights, the figures of F 2/5
      page against page (for his information: ruling 6), and the sentence that every page with an animated Udixio component will load the
      registry. His answers of 2026-12-01 already apply (spec §10); **the work does not wait**. Each audit row to restore
      becomes a part of Task 44/54, written on the template of this plan (Files, Interfaces, failing test, run, implement,
      run, commit).

---

## Group B: the motion, complete

### Task 11/54: the complete spec, its types and its validation (spec §3.1, §3.2) — group B

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/keyframes.ts` (the type only) **[shared]**, `src/tokens.ts`, `src/define-motion.ts`,
  `src/define-motion.spec.ts`, `src/tokens.spec.ts`, `src/manifest-types.spec.ts`, `src/index.ts` **[shared]**

**Interfaces:**

- Produces (`keyframes.ts`): `StyleKeyframe` with `offset?: number` and `easing?: EasingToken | (string & {})`.
- Produces (`tokens.ts`): `type Timing = SpringRef | SpringParams | CurveTiming`;
  `export function easingValue(easing: string): string` (an `easing.*` token gives its CSS value, anything else is returned
  as written).
- Produces (`define-motion.ts`): `VerblessSpec` of spec §3.1 verbatim (`timingBy`, `iterations`, `alternate`). Validation
  errors, each with its path and code: `/timingBy/<key>: unknown-key`; `/keyframes/<i>/easing: spring-timing`;
  `/iterations: needs-loop` for `Infinity`, and the existing code for a number that is not finite and above 0;
  `/timing` and `/timingBy/<key>` for invalid `SpringParams` (`stiffness` finite and above 0, `dampingRatio` above 0 and at
  most 1; the fix round of Task 12/54 narrows them to the one predicate of `spring.ts`, ruling 12). The canonical copy sorts and freezes the new keys.

- [ ] **Step 1: Write the failing tests** (U1, T1). `define-motion.spec.ts`: one test per accepted key and one per error
      above, each asserting path and code; `scale and scaleX in timingBy both validate when a keyframe writes scaleX`;
      `a keyframe easing is refused when one timingBy entry is a spring`; `the canonical copy of two specs that differ by key order is equal and frozen`.
      `tokens.spec.ts`: `easingValue resolves a token and returns a CSS easing as written`. `manifest-types.spec.ts` (T1):
      the five new writings compile; a spec with a verb and `timingBy` does not.
- [ ] **Step 2: Run** `npx vitest run --project unit src/define-motion.spec.ts src/tokens.spec.ts` and `tsc`: FAIL.
- [ ] **Step 3: Implement.** Every place that names `SpringRef | CurveTiming` takes `Timing` (`grep -rn "SpringRef | CurveTiming" src`);
      a `SpringParams` that reaches `resolveWaapiTiming` before Task 12/54 lands is "a timing that cannot be played", as
      today for a timing with no route. `cssTiming` takes `Timing` too; its `RangeError` for a `SpringParams` is
      temporary and Task 12/54 replaces it (ruling 7).
- [ ] **Step 4: Run**: PASS; `tsc`: no new error. **Commit** `feat(motion): a spec takes timingBy, iterations, alternate, a keyframe easing and a free spring`.

### Task 12/54: `springEasing` and its routing (spec §3.2) — group B, after 11/54, ∥ 13/54

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/spring-easing.ts`, `src/spring-easing.spec.ts`, `packages/motion/scripts/spring-settle.json`
- Modify: `src/timing-plan.ts` (`resolveWaapiTiming` only) **[shared]**, `src/timing-routing.ts`, `src/timing-routing.spec.ts`,
  `src/state-tween.ts` and `src/spring-samples.ts` (they take `SpringParams` where they take a token's),
  `src/css-timing.ts`, `src/css-timing.spec.ts`, `src/engine-entry.ts` **[shared]**, `scripts/generate-springs.mjs` and `src/spring-data.generated.ts` (regenerated: one export added; ruling 4)

**Interfaces:**

- Produces: `SPRING_EASING_TOLERANCE`, `SPRING_EASING_CACHE`, `springEasing(params)`, signatures of spec §3.2 verbatim; the
  settle epsilon as one datum (ruling 4; spec §3.2): `scripts/spring-settle.json` holds `{ "epsilon": 0.001 }`;
  `generate-springs.mjs` reads it in place of its three literals and writes
  `export const springSettleEpsilon = 0.001;` into `spring-data.generated.ts`; `spring-easing.ts` imports that export.
  No `.ts` module is imported by the script (CI runs Node 22), and `spring-source.json` keeps its shape.
- `resolveWaapiTiming` routes a `SpringParams` through `springEasing`; where the probe refuses `linear()` it returns `null`
  (no fallback curve). `springEasing` throws on invalid params.
- `cssTiming(timing: Timing)` (ruling 7; spec §3.2): for a `SpringParams` it returns the `duration` of
  `springEasing(params)` as a string in `ms` and its `easing` as written. No probe, no fallback, no `RangeError` of its
  own: invalid params throw from `springEasing`. A token and a curve are unchanged.

- [ ] **Step 1: Write the failing tests** (U3): for the six token params (literals from `scripts/spring-source.json`) every
      stop is within `SPRING_EASING_TOLERANCE` of `springOffset`, and the easing read at 20 instants **of real time** is within 0.005 of the
      token's generated easing (the two durations differ for an underdamped spring: 360 ms and 420 ms for
      `{ dampingRatio: 0.6, stiffness: 800 }`, spec §3.2); `the generated module exports the epsilon of spring-settle.json`; `the first stop is 0 and the last 1`; `the count follows the stiffness` (a stiffer spring has
      more stops per second); `invalid params throw` (0, negative, `NaN`, a ratio above 1); `the cache holds at most SPRING_EASING_CACHE and drops the least recently used`
      (observed through identity of the returned object, not through a private map). `timing-routing.spec.ts`:
      `a free spring is routed to a linear() easing with its settle duration`; `without linear() a free spring has no route`.
      `css-timing.spec.ts`: `a free spring gives its settle duration in ms and the linear() easing of springEasing`;
      `invalid free spring params throw`; the test of Task 11/54 that expects a `RangeError` for a valid free spring goes.
- [ ] **Step 2: Run** `npx vitest run --project unit src/spring-easing.spec.ts src/timing-routing.spec.ts`: FAIL.
- [ ] **Step 3: Implement**; `node scripts/generate-springs.mjs --check` stays green: `springData` and the generated CSS
      must not move, and the generated module gains the one export.
- [ ] **Step 4: Run**: PASS; `tsc`. **Commit** `feat(motion): a free spring is a linear() easing sampled within a tolerance`.

#### Fix round of Task 12/54: the bounds of a free spring (spec §3.2; ruling 12) — after 12/54, before 14/54

Implementer: Haiku, effort `max`. Review: Sonnet. Asked by the review of Task 12/54, which measured an easing of 39 530
stops and an end 0.85 of the travel away from the spring. The decisions are the designer's (spec §3.2 and §12, ruling 12):
the implementer sets no bound of its own, and a figure below that a test contradicts goes back to the designer.

**Files:**

- Modify: `packages/motion/src/spring.ts`, `src/spring.spec.ts`, `src/spring-easing.ts`, `src/spring-easing.spec.ts`,
  `src/define-motion.ts`, `src/define-motion.spec.ts`, `src/state-tween.ts`, `src/state-tween.spec.ts`,
  `src/timing-plan.ts` (`resolveWaapiTiming`'s key only) **[shared]**, `src/timing-plan.spec.ts`, `src/timing-routing.ts`,
  `src/timing-routing.spec.ts`, `src/timing-integration.ts`, `src/timing-integration.spec.ts`, `src/css-timing.ts`,
  `src/css-timing.spec.ts`
- Create: none.

**Interfaces:**

- Produces (`spring.ts`): `export const MAX_SETTLE_TIME = 5` (today's private `maxSettleTime`, renamed and exported),
  `export const MIN_DAMPING_RATIO = 0.2`, `export const MAX_STIFFNESS = 100_000`. `isValidSpringParams(params)` keeps its
  signature and holds four conditions: both params are finite numbers; `0 < stiffness <= MAX_STIFFNESS`;
  `MIN_DAMPING_RATIO <= dampingRatio <= 1`; the envelope of a unit travel released at rest is within `springSettleEpsilon`
  (imported from `spring-data.generated.ts`) at `MAX_SETTLE_TIME`. The envelope is one private function that
  `springSettleTime` reads too, so the predicate and the settle time cannot disagree. `springSettleTime` keeps its
  signature, its results and its cut at `MAX_SETTLE_TIME`.
- `springEasing` is unchanged in what it computes (the step, the count, the digits, the cache): the predicate is what
  changed. Its `RangeError` states the ranges from the three constants.
- `routeTiming` gains a third pair, `[timing: SpringParams, options: SpringOptions]`: it reads `support.linear` only and
  goes through the `freeSpringRoute` of `routeTimingWithEvaluator`; invalid params give `refused`.
- `cssTiming`: the duration of a free spring is `Number((seconds * 1000).toFixed(3))`, in `ms`.
- No new export of an entry: the three constants are read by the package and its tests. If `size-limit` moves because
  `spring.ts` now imports the generated module, the figure is reported, not acted on.

- [ ] **Step 1: Write the failing tests.** Every literal below is measured (spec §3.2).
  - `spring.spec.ts`: `a spring is valid inside the three bounds` (the six token params; `{ stiffness: 50, dampingRatio: 0.2 }`;
    `{ 100000, 1 }`; `{ 4, 1 }`); `a damping under MIN_DAMPING_RATIO is refused` (`{ 800, 0.19 }`);
    `a stiffness above MAX_STIFFNESS is refused` (`{ 100001, 1 }`); `a spring that has not settled at MAX_SETTLE_TIME is refused`
    (`{ 47, 0.2 }`, `{ 3, 1 }`, `{ 10, 0.3 }`) `and one that has is accepted` (`{ 49, 0.2 }`, `{ 20, 1 }`);
    `a missing or non-finite param is refused` (`{ stiffness: 800 }`, `NaN`, `Infinity`, a string);
    `a valid spring's settle time is under MAX_SETTLE_TIME` (over a grid of valid params, `springSettleTime(p, 1, 0, springSettleEpsilon) < 5`).
  - `spring-easing.spec.ts` (U3): `the easing is within the tolerance between its stops, the end included`: for the six token
    params and `{ 50, 0.2 }`, `{ 100000, 0.2 }`, `{ 100000, 1 }`, `{ 4, 1 }`, `{ 800, 0.6 }`, the easing parsed from its string and
    read at 24 instants per chord, and at its last 24 instants, is within `SPRING_EASING_TOLERANCE` of `springOffset` (the
    existing test reads the stops only, where the gap is zero by construction);
    `the settle epsilon is at most half the tolerance`; `the number of stops does not depend on the stiffness` (275 stops for
    `{ 50, 0.2 }`, `{ 5000, 0.2 }` and `{ 100000, 0.2 }`); `no valid spring has more than 275 stops` (a grid of damping 0.2 to 1
    and stiffness 50 to 100 000) `nor two stops at one position`; `the three bounds throw a RangeError that names them`.
  - `define-motion.spec.ts`: `/timing: invalid_value` and `/timingBy/<key>: invalid_value` for a damping of 0.1, a stiffness
    of 200 000 and `{ stiffness: 10, dampingRatio: 0.3 }`; `{ stiffness: 50, dampingRatio: 0.2 }` validates.
  - `state-tween.spec.ts`: `an invalid free spring is declined` (a damping of 1.5, a stiffness of 0, `NaN`, a damping of
    0.1: `springStateTween` returns `undefined`, `element.animate` is not called, nothing is thrown).
  - `timing-plan.spec.ts`: `two free springs with the same params in another key order are one cached route` (identity of
    the returned object); `a free spring and a curve never share a key`.
  - `timing-routing.spec.ts`: `routeTiming routes a free spring to its linear() easing when linear is supported`,
    `returns unknown or refused as support.linear says, and never reads support.fallback`, `refuses invalid params`;
    `routeTimingWithEvaluator refuses a damping of 0.1 without calling the evaluator`.
  - `timing-integration.spec.ts`: `a free spring with one param is unavailable (support-refused, source linear), as one with a stiffness of 0 is`:
    no `TypeError`, the provider is not called. An accessor on a param still throws (data properties only).
  - `css-timing.spec.ts`: `a free spring's duration has at most 3 decimals` (`{ 800, 0.6 }` gives `420.192ms`);
    `a damping of 0.1 throws a RangeError`.
- [ ] **Step 2: Run** `npx vitest run --project unit src/spring.spec.ts src/spring-easing.spec.ts src/define-motion.spec.ts src/state-tween.spec.ts src/timing-plan.spec.ts src/timing-routing.spec.ts src/timing-integration.spec.ts src/css-timing.spec.ts`: FAIL.
- [ ] **Step 3: Implement**, in this order, each with its tests green before the next:
  1. `spring.ts`: the three constants, the envelope, the predicate.
  2. `spring-easing.ts`: the message of the `RangeError`; the TSDoc says what a valid spring is by naming the predicate.
  3. `define-motion.ts`: `isSpringParamsInput` and the copy of the validity inside `springParamsIssues` go;
     `isSpringParams` and `isValidSpringParams` of `spring.ts` are imported. The unknown-key check stays.
  4. `state-tween.ts`: `springStateTween` declines a free spring that `isValidSpringParams` refuses, before it reads an end.
  5. `timing-plan.ts`: the key of a free spring is `scheme|stiffness|dampingRatio`; a token and a curve keep theirs.
  6. `timing-routing.ts`: the third pair of `routeTiming`.
  7. `timing-integration.ts`: the two params are read with `own(rawTiming, key, true)`.
  8. `css-timing.ts`: the rounding.
- [ ] **Step 4: Run**: PASS; `tsc`: no new error; `node scripts/generate-springs.mjs --check`: green;
      `grep -rn "above 0 and at most 1" packages/motion/src packages/motion/README.md`: every TSDoc and sentence that states
      the old ranges names the new ones. M4 of spec §7.2 (`{ stiffness: 300, dampingRatio: 0.6 }`) is inside the bounds
      and is not touched. **Commit** `fix(motion): a free spring is played inside bounds that settle it and bound its easing`.

The docs that teach a free spring (Task 50/54, "A spring of your own", and its two sliders) state the ranges as the
predicate does: a damping from 0.2 to 1, a stiffness of at most 100 000, and "a stiffness of 50 or more always settles
in time"; the sliders stay inside them.

### Task 13/54: the reader: `easing`, `draw`, `along`, `trace`, and a `disappear` spec is unread (spec §3.3, §3.7) — group B, after 11/54, ∥ 12/54

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/keyframes.ts` **[shared]**, `src/keyframes.spec.ts`, `src/svg-fields.ts`,
  `src/read-motion.ts`, `src/verbless.spec.ts`, `src/presets.ts`, `src/presets.spec.ts`, `src/manifest.ts` and
  `motion-manifest.json` (`trace`; regenerated) **[shared]**

**Interfaces:**

- Produces (`svg-fields.ts`): `export function shapeLength(element: Element): number | undefined` (the `pathLength`
  attribute when present, else `getTotalLength()`; `undefined` when `canDraw` is false).
- Produces (`keyframes.ts`): `toWaapiKeyframes(…, shape?: { length: number })` as its fourth argument; `draw` writes
  `stroke-dasharray` and `stroke-dashoffset`, `along` writes `offset-distance`; `channelsOf` lists those three channels;
  `NOT_READ` is `offset` and `easing`; `easing` passes through `easingValue`.
- Produces (`read-motion.ts`): `UnreadMotion.reason` gains `'disappear'` (here, not in group F: ruling 1); `SKIPPED_FIELDS`,
  `withoutSkippedFields` and their report are gone. A consumer of the reason (`attachment.ts`) is touched only to keep it
  compiling: the element stays at rest with the report an unread motion already has; the sentence of spec §3.7 and D1 are
  Task 45/54.
- Produces (`presets.ts`): `trace`, `defineMotion('trace', { keyframes: [{ draw: 0 }, { draw: 1 }] })`.

- [ ] **Step 1: Write the failing tests** (U4, U7). `keyframes.spec.ts`: `draw with a length of 200 writes 200 and 200 × (1 − draw)`;
      `draw without a shape is skipped`; `along 0.5 is 50%`; `offset and a resolved easing pass through`;
      `channelsOf lists the two dash channels and offset-distance`. `verbless.spec.ts`: `a disappear spec, named or inline, is unread with the reason disappear`;
      `a legacy draw motion is read with its draw` (it replaces the test "draw and along are skipped": the one edit the spec
      names). `presets.spec.ts`: `trace draws from 0 to 1`.
- [ ] **Step 2: Run** `npx vitest run --project unit src/keyframes.spec.ts src/verbless.spec.ts src/presets.spec.ts`: FAIL.
- [ ] **Step 3: Implement.** `shapeLength` is tested in the browser with M5 (Task 16/54): jsdom has no geometry.
- [ ] **Step 4: Run**: PASS; `node scripts/generate-motion-manifest.mjs --check`; `tsc`.
      **Commit** `feat(motion): the reader writes draw and along, carries a keyframe easing, and leaves a disappear spec unread`.

### Task 14/54: `timingBy` in the plan, the end frame, backwards (spec §3.1) — group B, after 12/54 and 13/54

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/timing-plan.ts` **[shared]**, `src/timing-plan.spec.ts`, `src/keyframes.ts` **[shared]**,
  `src/keyframes.spec.ts`, `src/index.ts` **[shared]**

**Interfaces:**

- Produces (`timing-plan.ts`): `TimingGroup` and `planTiming` of spec §3.1 verbatim (`timingBy` in the request; groups by
  equal timing, compared by content).
- Produces (`keyframes.ts`):
  `export function endFrameOf(frames: readonly StyleKeyframe[], repeat: { iterations?: number; alternate?: boolean }): StyleKeyframe`;
  the function that reverses a list for an exit (its name of today, found by reading the presence trigger) maps `offset` to
  `1 - offset` and carries the `easing` of keyframe `i` to keyframe `i + 1` of the original order.

- [ ] **Step 1: Write the failing tests** (U2, U5). `timing-plan.spec.ts`: `a timingBy key overrides timing and the default`;
      `translate names x and y, and scaleX wins over scale`; `equal timings are one group` (`rise` is still two,
      `{ opacity, y }` with one `timing` is one); `x and y with two timings are two groups`;
      `an exit without a timing keeps its timingBy and takes the exit spring for the rest`; `the scale multiplies durations and delays`.
      `keyframes.spec.ts`: `a reversed list flips its offsets and moves each easing to the keyframe that starts its interval`;
      `endFrameOf` for the four pairs of `alternate` and an odd or even `iterations`.
- [ ] **Step 2: Run** the two files: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run**: PASS; the existing `src/triggers/presence.browser.spec.ts` in Chromium, unedited: PASS; `tsc`.
      **Commit** `feat(motion): timingBy groups channels by timing; one end frame; an exit reverses offsets and easings`.

#### Fix round of Task 14/54: the end frame, whole iterations, duplicate `timingBy` keys (spec §3.1; ruling 13) — after 14/54, before 15/54

Implementer: Haiku, effort `high`. Review: Sonnet. Asked by the review of Task 14/54. The four decisions are the
designer's (spec §12, ruling 13); the implementer adds no rule of its own.

**What does not change:** `backwardsReadingOf` (`triggers/presence.ts`) keeps `delay: 0`, and
`presence.browser.spec.ts` is not edited: "a backwards exit takes no delay of the entry" is the rule, and spec §3.1 was
amended to it. `timingByKeyOf` keeps its rule (the narrower key wins) and gains no order rule. `endFrameOf` keeps its
signature and still returns the keyframe as written, with its `null`s and without the channels it leaves out.

**Files:**

- Modify: `packages/motion/src/keyframes.ts` **[shared]**, `src/keyframes.spec.ts`, `src/define-motion.ts`,
  `src/define-motion.spec.ts`, `src/index.ts` **[shared]**, `src/timing-plan.ts` (the TSDoc of `timingByKeyOf` only)
  **[shared]**; `scripts/package-exports.test.mjs` only if it lists the exports of the main entry.
- Create: none.

**Interfaces:**

- `endFrameOf(frames, repeat)` (`keyframes.ts`): for a list of **one** keyframe that alternates over an even number of
  iterations, it returns a frame that writes nothing (`{}`): the play started from the current values and ends on them.
  Every other case is as today (the first keyframe when it alternates back, else the last), the same object as in the
  list. Its TSDoc says: whole iterations only; the keyframe as written; a channel it leaves out ends on what is under.
- `backwardsOf` (`keyframes.ts`): an `offset` becomes `roundTo(1 - offset, OFFSET_DECIMALS)`, with
  `const OFFSET_DECIMALS = 6` beside `ALONG_DECIMALS`, through the `roundTo` the file already has.
- `validateVerblessSpec` (`define-motion.ts`): `iterations` that is a finite number but not a whole number above 0 is
  `/spec/iterations: invalid_value` (`Infinity` stays `needs-loop`, a string stays `type`). Each `timingBy` key whose
  channels (`channelsOfKey`) are the same set as another key's is `/spec/timingBy/<key>: duplicate-key`, reported on both
  keys; `duplicate-key` joins `VerblessIssueCode`. A key that is also `unknown-key` reports both codes.
- `index.ts`: `endFrameOf` is exported from the main entry, beside `readKeyframes` (spec §8.1). `backwardsOf` is not.

- [ ] **Step 1: Write the failing tests.**
  - `keyframes.spec.ts`: `one keyframe that alternates over an even number of iterations ends on a frame that writes nothing`
    (`endFrameOf([{ scale: 1.1 }], { alternate: true, iterations: 2 })` equals `{}`) `and over an odd number ends on it`
    (the same object); `the end frame is the keyframe as written: a null stays, and a channel it leaves out is not filled`
    (`[{ opacity: 0, y: 24 }, { opacity: 1, x: null }]`: the second object itself); `a reversed offset has no float noise`
    (offsets 0, 0.1, 0.7, 1 give exactly 0, 0.3, 0.9, 1) `and a list reversed twice has its offsets back`;
    `the main entry exports endFrameOf` (imported from `./index.js`, the same function).
  - `define-motion.spec.ts`: `iterations that is not a whole number is invalid` (1.5 and 2.5, with and without
    `alternate`: `/spec/iterations: invalid_value`; 1 and 3 validate);
    `two timingBy keys that name the same channel are refused, each at its path` (`borderRadius` beside `'border-radius'`
    over a keyframe that writes `borderRadius`; `along` beside `offsetDistance` over a keyframe that writes `along`);
    `translate beside x, and scale beside scaleX, are not duplicates`;
    `the canonical copy of a spec with two such keys is never made` (`defineMotion` throws).
- [ ] **Step 2: Run** `npx vitest run --project unit src/keyframes.spec.ts src/define-motion.spec.ts`: FAIL.
- [ ] **Step 3: Implement**, in the order of the interfaces above. `grep -rnE "iterations: ?[0-9]+\.[0-9]" packages apps/doc/src`
      finds no fractional `iterations` today (2026-12-01); if it finds one, report it and do not edit it.
- [ ] **Step 4: Run**: PASS; `tsc`: no new error; `node --test scripts/package-exports.test.mjs` if that file was edited;
      `MOTION_BROWSERS=chromium npx vitest run --project browser src/triggers/presence.browser.spec.ts`, unedited: PASS.
      **Commit** `fix(motion): one keyframe that alternates back ends on nothing; iterations are whole; no duplicate timingBy key`.

### Task 15/54: `iterations`, `alternate`, `offset` and two timings, played (spec §3.1) — group B, after 14/54

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/motion-complete.browser.spec.ts`
- Modify: `src/player.ts` **[shared]**, `src/player.spec.ts`, the files that pass a spec's options to the player (found by
  `grep -rn "planTiming(" src`: the attachment and the triggers), the development refusal of `offset` of step 3/8 (removed)

**Interfaces:**

- Consumes: `planTiming` with `timingBy`, `endFrameOf` (14/54); `springEasing` (12/54); the oracle (5/54).
- Produces: a play maps `iterations` and `alternate` to the effect's `iterations` and `direction: 'alternate'`; the scale
  multiplies the duration of one iteration and the delay; `MotionHandle.duration` stays one iteration; `atEnd: 'keep'`, the
  "ends away from rest" report and the reduced form `end` read `endFrameOf`; under a state or a driver the two keys are not
  read and development reports it once per motion. `endFrameOf` gives the keyframe as written (ruling 13): the frames an
  event plays are completed against it (`completedFrames`, `lastFrameOf` and `endChannelsOn` of `claims/` read the end
  frame, not the last keyframe), so a play that alternates back ends each channel its first keyframe leaves out on what
  is under it; an end frame that writes nothing keeps nothing, reports nothing and sets nothing. **As merged
  (`06da18c2`) it ends on the values read at its start instead: ruling 14 keeps this sentence and gives the mechanism,
  and the fix round below applies it.**

- [ ] **Step 1: Write the failing tests.** M1 (`{ opacity, y }` with `timingBy: { opacity: <curve 100 ms> }`: two animations,
      each on its oracle), M2 (offsets 0, 0.2, 1 and an `easing` on the second, a curve timing: the oracle's value at 10, 20,
      60 and 100 %, interval by interval), M3 (`iterations: 3, alternate: true`, then `iterations: 2`: what `keep` keeps,
      what `release` reports; then one keyframe `{ scale: 1.1 }` with `iterations: 2, alternate: true`: `keep` keeps
      nothing, `release` reports nothing, and a reduced `end` sets nothing), M4 (a free spring `{ stiffness: 300, dampingRatio: 0.6 }` on `x`: `springOracle`, one
      overshoot before 100 %). `player.spec.ts`: `a state does not read iterations and reports once`.
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/motion-complete.browser.spec.ts`: FAIL.
- [ ] **Step 3: Implement.** A play whose `x` and `y` are in two groups asks for the split: until Task 19/54 it is played as
      today (one property, the first group's timing) and case A5 is the test that waits. Leave no `TODO` in the code: say
      in the report where the request is made, and the brief of Task 19/54 names that place.
- [ ] **Step 4: Run**: PASS; `src/player.browser.spec.ts` in Chromium, unedited: PASS; `tsc`.
      **Commit** `feat(motion): a play repeats, alternates, and gives each property its own timing`.

### Task 16/54: `draw`, `along` and `trace`, played (spec §3.3) — group B, after 15/54

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/player.ts` **[shared]** (or the registry file that creates a claim's first animation, where
  the axis base is read: `claims/start.ts`, then **[shared]** with group C), `src/motion-complete.browser.spec.ts`,
  `src/svg.browser.spec.ts` only if a case of the old path reads what moved (report it)

**Interfaces:**

- Consumes: `shapeLength`, `toWaapiKeyframes(…, shape)` (13/54).
- Produces: the length is read once, when the claim's first animation is created; without a shape a `draw` is skipped and
  development warns once per element. Nothing is written on the element; `prepareDraw` stays for the old path.

- [ ] **Step 1: Write the failing tests** M5 (`presence: 'trace'` on a `path`, a `circle`, a path with `pathLength="100"`;
      then on a `div`; `non-scaling-stroke` recorded through `console.info`, not asserted), M6 (`along` from 0 to 1 on an
      element with an `offset-path`, on the spatial spring's oracle), M7 (`scroll: 'trace'`; a hover above it follows S
      3/10's rule).
- [ ] **Step 2: Run** in Chromium: FAIL. **Step 3: Implement.** **Step 4: Run**: PASS; `tsc`.
- [ ] **Step 5: Commit** `feat(motion): draw is a dash measured from the shape, and along an offset distance`.
- [ ] **Step 6 (orchestrator), after group B and the fix round of Task 15/54 below:** the group recipe; `motion-complete`, `timing-oracle`, `player`, `presence` and
      `svg` browser files in the three engines; the weight of `engine` and `animate` with what `spring-easing.ts` added.

#### Fix round of Task 15/54: the first pass apart, the end of a handle, offsets in order (spec §3.1; ruling 14) — after 16/54, before 17/54 touches `claims/`

Asked by the review of Task 15/54. The decisions are the designer's (spec §12, ruling 14); the implementer adds no rule
of its own. Three parts, one lane, in this order: 1/3 and 2/3 both write `player.ts`, and 16/54 writes it too, so the
round starts when 16/54 is merged. The orchestrator's Step 6 of Task 16/54 (the recipe of group B) runs after this round,
not before it, and Task 44/54, part 1/4, comes next (ruling 14, (3b)).

**What does not change:** `endFrameOf` and its tests; `lastFrameOf` and `endChannelsOn`; what `keep` keeps and what a
reduced `end` sets; `MotionHandle.duration` (one iteration); the timing of a pass; `repeatOf`, which gains no fallback
(ruling 14, (3b)); a play with one iteration, and a play on an idle property whose first keyframe is whole, which stay
one animation per timing group (M1 to M4 pass unedited); the axes in whole mode (spec §4.2).

##### Part 1/3: the values read at the start are the first pass's only

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/claims/frames.ts`, `src/claims/start.ts`, `src/player.ts` **[shared]**,
  `src/motion-complete.browser.spec.ts`, `src/player.spec.ts` only if a case of it reads the frames a play is given
- Create: none.

**Interfaces:**

- `completedFrames(state, claim, property): { frames: MotionFrames; start: CarriedValues }` (`claims/frames.ts`).
  `frames` are the claim's keyframes with **both ends of the list** completed against what is under the claim, by one
  helper applied to the first keyframe and to the last: a channel of the property that the keyframe leaves out and does
  not clear with a `null` takes the frame under it (`frameUnder`, an axis included, as the end frame is completed
  today), and stays left out over rest or over what runs (a live end). A list of one keyframe is its own last
  keyframe, and its first is a keyframe that writes nothing: completed the same way, it is added in front, at
  `offset: 0`, only when the completion writes something (the hold of a state under the play is replaced by the play,
  so WAAPI's underlying value would be the rest under that state). `start` holds the values shown now
  (`valuesNow`, read before anything under is cancelled) for the keys of the non-axis channels the first keyframe
  leaves out; it is empty when there is none. The values read now are no longer written into `frames[0]`. The
  `completed` frame that the back-to-start branch computed and dropped is gone with that branch: nothing is
  computed that is not played.
- `playPlan` (`player.ts`) takes `options.start?: CarriedValues`: the values the first pass starts from, for keys
  its first keyframe does not write. Its first-pass keyframes are the ones `keyframesToPlay` gives today, with
  `start` merged under the first keyframe (a single keyframe gets its explicit start, as `from: 'current'` does).
  - One iteration, or first-pass keyframes that are the keyframes as given (`from: 'first'`, no `start`, no
    `liveEnd`): one animation per group, with the options of today.
  - Otherwise two animations per group, created in this order in the calling task: the first pass
    (`{ duration, easing, delay, fill: 'backwards', iterations: 1 }`), then the other passes on the keyframes as
    given (`{ duration, easing, delay: delay + duration, fill: 'forwards', iterations: iterations - 1, direction }`,
    `direction` being `'alternate-reverse'` when the plan alternates and `'normal'` otherwise). `iterations` may be
    `Infinity`. Both are in `PlayedAnimations.animations`.
  - `handleOf` takes the animations of one group: `currentTime` is the last one's, `play`, `pause`, `reverse`,
    `seek` and `cancel` reach each, and `finished` is the last one's, `'cancelled'` when any was cancelled.
- `startOn` (`claims/start.ts`) passes `frames` and `start` on. A state (`atEnd === undefined`) is unchanged.
- The WAAPI facts the mechanism stands on: an animation that does not fill forwards shows nothing once its time is
  past its end, and a missing property of a first keyframe is the underlying value, which a first pass that filled
  forwards would be. The first case below asserts both: its opacity at the end is the element's own, not 0.4.

- [ ] **Step 1: Write the failing tests**, in `motion-complete.browser.spec.ts`, under
      `describe('a play that repeats over what it interrupts (ruling 14)')`. Each starts a first play with a linear
      curve timing and `atEnd: 'release'`, pauses it and seeks it to the middle, so that the value shown is known
      (opacity 0.6 between 1 and 0.2), then starts the play under test and reads computed styles after `seek`s of its
      animations; no test waits for time. Replaced, the first play ends and releases, so rest is under the second:
      "the element's own opacity" below. If `claims()` shows something else under it, the expected value is that
      frame: say so in the report, and do not change the registry for it.
  - `a play that alternates back ends a channel its first keyframe leaves out on what is under it`:
    `[{ scale: 1 }, { scale: 1.1, opacity: 0.4 }]`, `iterations: 2, alternate: true`, `atEnd: 'release'`: opacity is
    0.6 at time 0, 0.4 at the end of the first pass, the element's own opacity at the end of the play while the play
    still fills, and the same after `finished`.
  - `a play that interrupts and alternates back ends on its first keyframe as written, which keep keeps`:
    `[{ opacity: 1 }, { opacity: 0.4 }]`, twice, alternating, `atEnd: 'keep'`: 0.6 at time 0, 1 at the end of the
    play, 1 after `finished`.
  - `one keyframe that alternates back over what it interrupts comes back to what is under it`: `{ opacity: 0.4 }`,
    twice, alternating: 0.6 at time 0, the element's own opacity at the end, and `keep` keeps nothing.
  - `a play that repeats without alternating starts its second iteration on its first keyframe as written`:
    `[{ opacity: 1 }, { opacity: 0.4 }]`, `iterations: 3`: 0.6 at time 0, 1 at `delay + duration`.
  - `over a held state, a play that comes back ends on the state's frame for what its first keyframe leaves out`: a
    hover that holds `opacity: 0.8`, then the first case: 0.8 at the end of the play.
  - `a play on an idle property with a whole first keyframe is one animation per group` (the M3 list, twice,
    alternating: `getAnimations()` has one per property) `and one that interrupts is two`.
  - `over a held state, one keyframe that alternates back comes back to the state's frame`: a hover that holds
    `scale: 1.05`, then `{ scale: 1.1 }`, twice, alternating, `atEnd: 'release'`: the scale is 1.05 at the end of the
    play while it still fills, and after `finished`.
  - `pause, seek and cancel reach both animations of a group`: after `handle.pause()` and
    `handle.seek(delay + 1.5 × duration)` the value is the oracle's for the middle of the second pass; after
    `handle.cancel()` the element has no animation of the play.
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/motion-complete.browser.spec.ts`:
      the new cases FAIL (0.6 where 1 or the element's own opacity is expected), M1 to M4 PASS.
- [ ] **Step 3: Implement**, `claims/frames.ts` first, then `player.ts`, then `start.ts`. Rewrite the TSDoc of
      `completedFrames` and of `playPlan`: the sentence "one keyframe cannot start and end on two values" goes.
- [ ] **Step 4: Run**: PASS; `src/player.browser.spec.ts`, `src/claims.browser.spec.ts` and
      `src/triggers/presence.browser.spec.ts` in Chromium, unedited: PASS; `npx vitest run --project unit`: PASS;
      `npx tsc --noEmit -p tsconfig.spec.json`: no new error. Report the bytes `engine` gains (an alert, not a limit).
- [ ] **Step 5: Commit** `fix(motion): the values read at a play's start are its first pass's only`.

##### Part 2/3: a handle says where its play ends

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/contract.ts` **[shared]**, `src/compose.ts`, `src/compose.spec.ts`, `src/player.ts`
  **[shared]**, `src/claims/start.ts`, `src/claims/animations.ts`, `src/triggers/presence.ts`, `src/bind.ts`
  **[shared]**, `src/sequence.ts`, `src/scope-entry.ts`, `src/index.ts` **[shared]**,
  `src/motion-complete.browser.spec.ts`, `src/sequence.browser.spec.ts` (or the file that holds the sequence's browser
  cases: name it in the report); `apps/doc/src/data/motion-api.json` **[shared]** only if
  `node scripts/motion-api.mjs --check` says it is stale
- Create: none.

**Interfaces:**

- `MotionHandle.end?: number` (`contract.ts`): "Milliseconds at which the motion ends, its delay and every iteration
  included; `Infinity` when it never ends. Absent: `delay + duration`."
- `endOf(handle: MotionHandle): number` and `seekToEnd(handle: MotionHandle): void` (`compose.ts`, exported from the
  main entry beside `composeHandles`): `handle.end ?? handle.delay + handle.duration`; `seekToEnd` seeks there, and
  does nothing when the end is not finite.
- `composeHandles`: `end` is the largest `endOf` of its children, and `seek` clamps each child to its own `endOf`;
  `delay` and `duration` are unchanged (the span of one iteration). `deferredHandle` gives the `endOf` of its real
  handle, 0 before it has one. The handle of a claim (`claims/start.ts`) gives its span's.
- `handleOf` (`player.ts`): `end` is `delay + duration × iterations`, the bound its `seek` already has.
- Every reader of `delay + duration` as an end reads `endOf` or `seekToEnd`: `triggers/presence.ts:65`,
  `bind.ts:1020` and `:1348`, `sequence.ts:299` (the four reduced-motion jumps), `sequence.ts:266` (where a step ends),
  `scope-entry.ts:55` (`playing`), `claims/animations.ts:60` and `:76` (a state tween, which plays once: no change of
  behaviour). `grep -rn "delay + .*duration" packages/motion/src --include=*.ts` then finds only `compose.ts` (the
  span and `endOf`) and the sums that place a child, not an end; anything else is reported, not edited.

- [ ] **Step 1: Write the failing tests.**
  - `compose.spec.ts`: `the end of a handle is its own when it has one, else its delay and its duration`;
    `a composition ends with the last of its children`; `seek reaches past the first iteration of a child that repeats`
    (a child with `delay: 0, duration: 100, end: 300`: `seek(250)` reaches it as 250, `seek(900)` as 300; the case
    "clamps seek to the duration of each handle" stays, for children without `end`); `seekToEnd does nothing for a
play that never ends`.
  - `motion-complete.browser.spec.ts`: `a seek past the first iteration reaches it` (the M3 list, `iterations: 2,
alternate: true`, through the handle of `Attachment.play`: `handle.end` is `delay + 2 × duration`, and after
    `handle.pause(); handle.seek(handle.delay + 1.5 × handle.duration)` the opacity is the oracle's for the middle of
    the second pass, where today it is the last keyframe's);
    `the policy turning reduced ends a play that alternates on its end frame` (a presence entry with `iterations: 2,
alternate: true`; the policy turns reduced while it plays: the element shows the first keyframe, and the play is
    over).
  - The sequence's browser file: `a step that repeats ends after its last iteration` (two steps, the first with
    `iterations: 2`: the delay of the second is `2 × duration` of the first).
- [ ] **Step 2: Run** the unit file, then the two browser files in Chromium, one at a time: the new cases FAIL.
- [ ] **Step 3: Implement.** No caller keeps a sum of its own.
- [ ] **Step 4: Run**: PASS; `npx vitest run --project unit`; `tsc`; `cd apps/doc && node scripts/motion-api.mjs --check`.
- [ ] **Step 5: Commit** `fix(motion): a handle says where its play ends, and a seek reaches every iteration`.

##### Part 3/3: offsets in order, and the report of a live end

Implementer: Haiku, effort `high`. Review: covered by the review of part 1/3 (one reviewer reads the round).

**Files:**

- Modify: `packages/motion/src/define-motion.ts` **[shared]**, `src/define-motion.spec.ts`, `src/claims/reports.ts`,
  `src/motion-complete.browser.spec.ts`, `packages/motion/README.md` **[shared]** and
  `apps/doc/src/pages/motion/_presets.astro` only where they list what a keyframe's `offset` accepts (report the
  sentence, or that there is none)
- Create: none.

**Interfaces:**

- `validateVerblessSpec` (`define-motion.ts`): over the keyframes that carry a valid `offset`, in the order of the
  list, one that is lower than the highest offset before it is `/spec/keyframes/<i>/offset: invalid_value`, on that
  keyframe only. Keyframes without an offset are skipped; equal offsets are valid; an offset already refused by
  `frameIssues` is not compared. No new code of `VerblessIssueCode`.
- `endsAwayFromRest` (`claims/reports.ts`): the report is skipped for a live end only when the end frame is the last
  keyframe of `claim.frames` and that keyframe is at `offset: 0`. Its TSDoc says so: "a list whose last keyframe is
  at `offset: 0` has no end keyframe, and a play that ends on it ends on what is under".

- [ ] **Step 1: Write the failing tests.**
  - `define-motion.spec.ts`: `an offset lower than one before it is invalid, on its keyframe` (offsets 0, 0.6, 0.4, 1:
    `/spec/keyframes/2/offset: invalid_value` and no other issue; 0, 0.5, 0.5, 1 validates; 0.6, none, 0.4 refuses
    keyframe 2; `defineMotion` throws for the first list); `a list reversed for an exit keeps its offsets in order`
    (`backwardsOf` of a valid list validates).
  - `motion-complete.browser.spec.ts`: `a play that comes back to a first keyframe written at offset 0 is reported
when that keyframe is away from rest` (`[{ opacity: 0.5, offset: 0 }, { opacity: 1 }]`, twice, alternating,
    `atEnd: 'release'`: one "ends away from rest"); `a list that ends at offset 0 and plays forward is not reported`
    (`[{ opacity: 0, offset: 0 }]`, released).
- [ ] **Step 2: Run** the unit file and the browser file in Chromium: the new cases FAIL, but the last, which passes
      today and guards the fix.
- [ ] **Step 3: Implement.** `grep -rnE "offset: ?[0-9.]+" packages apps/doc/src` finds no list that goes down today
      (2026-12-01); if it finds one, report it and do not edit it.
- [ ] **Step 4: Run**: PASS; `tsc`; `MOTION_BROWSERS=chromium npx vitest run --project browser src/claims.browser.spec.ts`,
      unedited: PASS.
- [ ] **Step 5: Commit** `fix(motion): offsets that go down are refused; a play that comes back to offset 0 is reported`.
- [ ] **Step 6 (orchestrator), after the round:** `motion-complete`, `player`, `claims`, `presence` and the sequence's
      browser file in the three engines, one file at a time (the pass change of part 1/3 is a WAAPI fact: a failure in
      one engine goes back to the designer, it is not worked around); the weight of `engine` and of the main entry, in
      the ledger; then Step 6 of Task 16/54.

---

## Group C: the split per axis (alone on `claims/`)

Every brief of this group carries the verdict of gate 1/2, spec §4.6, quoted whole: `BRIDGE = 'refreshed-hold'`,
`TRANSITION_REPORT = false`, `AXIS_LIVE_END = 'sum'`. Nothing is written inline, in any engine. The bridge is a `var()` hold
that `claims/split-bridge.ts` makes again (one computed read for the document, then the old hold cancelled and a new one
created, in one task) in the task of every registry operation that changes an axis of a split property, and in each frame
while such an axis moves (spec §4.2). No engine is detected: the three run the same path.

### Task 17/54: `channel-split.ts`, the mechanism (spec §4.2, §4.3) — group C, from gate 1/2, beside group B

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/channel-split.ts`, `src/channel-split.spec.ts`
- Modify: `src/engine-entry.ts` **[shared]** (exports everything of `channel-split.ts`)

**Interfaces:**

- Produces: `AxisChannel`, `SplitProperty`, `AxisProperty`, `AXIS_PROPERTIES`, `registerAxisProperties`, `axisKeyframes`,
  `bridgeKeyframe`, `ChannelTop`, `splitNeeded`, signatures of spec §4.3 verbatim. The module imports `keyframes.ts` and
  `axis-base.ts` only (a test reads its import lines).

- [ ] **Step 1: Write the failing tests** (U6): `axisKeyframes` for one axis, both, a percentage, a three-value base;
      `bridgeKeyframe` for both properties, with and without a third value; `splitNeeded` for none, one top, the same claim
      and group, two claims, one claim with two groups; `the four properties have the names, syntaxes and initial values of the spec`;
      `registerAxisProperties is false in a window without registerProperty and ignores InvalidModificationError` (a stub
      window object: a browser API, not a module).
- [ ] **Step 2: Run** `npx vitest run --project unit src/channel-split.spec.ts`: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run**: PASS; `tsc`. **Commit** `feat(motion): the axis properties, their keyframes and the bridge of a split property`.

### Task 18/54: a property splits and merges between two claims (spec §4.1 (a) and (c), §4.2) — group C, after 2/54, 14/54 and 17/54

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/claims/split.ts`, `src/claims/split-bridge.ts`, `src/channel-split.browser.spec.ts`
- Modify: `src/claims/state.ts` (the set of split properties in `RegistryState`), the files of `src/claims/` that take a
  property as their unit of covering (they ask `split.ts` "is this property split"), `src/claims/types.ts` (the sentences
  "until step 4/8" leave the comments), `src/triggers/states-interruption.browser.spec.ts` (case C1 only: its expectation
  becomes A1's, the edit the spec names)

**Interfaces:**

- Consumes: Task 17/54; `holdKeyframe` of `player.ts`; the verdict's `BRIDGE` (`'refreshed-hold'`).
- Produces: `ClaimRegistry` keeps its seven methods and their signatures (spec §4.3). `isSplit(state, property): boolean` lives in `claims/state.ts`, since `keyOf` reads it and `split.ts` imports `state.ts` (an import cycle otherwise). `claims/split.ts` exports, to the other files of `claims/` only, `reconsiderSplits(state): void` (both properties enter or merge in the task, without refreshing the bridges: `hold.ts` and `play.ts` call it) and `reconcileSplits(state): void` (the same, then `refreshBridges`: the registry's `reconcile`); `reconsider` is not exported. Entering follows the order of spec §4.2 (the holds at rest, the twins, the bridge, the arrivals, the original retired last) and undoes itself when an animation throws (`claims/split-undo.ts`). `claims()` reports `top` per axis.
- Produces, to the files of `claims/` only, from `claims/split-bridge.ts`: `openBridge(state, property): void`,
  `refreshBridge(state, property): void` (in the task of an operation that changed an axis: one computed read, then the
  bridge made again), `closeBridge(state, property): void`. The module holds one frame callback per window: in a frame it
  reads the computed style once, then makes again the bridge of each split property one of whose axis animations is
  running, or has a time that changed since the last refresh; it runs one more frame after the last of them ends, and
  stops when no split property moves. It imports `channel-split.ts` and `player.ts`, and no engine name appears in it.
- Note (ruling 18, 2026-12-02): the bridges are refreshed from a target-less ticker, not from the frame callback above: its finish comes before the page's frame callbacks in the three engines (F 3/5 (e), spec §4.2, §12).

- [ ] **Step 1: Write the failing tests** A1 ("never meet": `x` within 1 px of a reference entry with no hover at every
      frame; `y` on the hover's oracle and its return), A2 (the hover started at 40 % of the entry: under 0.5 px across the
      split in that task, ten frames within 1 px), A3 (after the end: `getAnimations()` empty, the computed `translate` the
      stylesheet's, the `style` attribute what it was, at every frame of the test), A4 (`scaleX` under a hover and `scaleY`
      under a press; a rest of `translate: -50% 0`; a rest with a third value), and
      `a claim on the other axis of a whole property keeps the value read when its first animation was created` (whole mode
      unchanged), `a split axis that is sought is read at its new value in the same task`,
      `no frame callback is left once the split axes are at rest, and none after the merge` (a spy on
      `requestAnimationFrame`: a browser API). A1, A2 and A4 are the cases that fail in Firefox and WebKit without the refresh:
      run them there before the commit.
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/channel-split.browser.spec.ts`: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** the file, `src/claims.spec.ts`, `src/claims.browser.spec.ts` and
      `src/triggers/states-interruption.browser.spec.ts` in Chromium, then `src/channel-split.browser.spec.ts` in Firefox and
      in WebKit, one at a time: PASS; `tsc`; R3 (the line caps of `claims/`).
- [ ] **Step 5: Commit** `feat(motion): two claims on the two axes of translate or scale run side by side`.

#### Fix round of Task 18/54: kept frames alone do not split, a driver holds its property, one test reads the new behaviour (spec §4.1, §4.2; ruling 17) — after 18/54, before 19/54

Implementer: Haiku, effort `high`. Review: Sonnet. Asked by the implementer of Task 18/54: four tests of
`src/claims.browser.spec.ts` fail on the split. The decisions are the designer's (spec §12, ruling 17), who ran the
three code changes and the test edit below in Chromium: `claims.browser.spec.ts` (100) and
`channel-split.browser.spec.ts` (7) pass. **One test is edited, exactly as below; the three others are not edited** and
pass by the code changes. If one of them still fails, it goes back to the designer: no expectation is loosened here.

**Files:**

- Modify: `packages/motion/src/claims/split.ts`, `src/claims.browser.spec.ts` (the one test below, nothing else),
  `src/channel-split.browser.spec.ts` (three cases added), `src/claims/split-bridge.ts` (comments only: "the holds at
  rest" hold each axis's underlying value, spec §4.2)
- Create: none.

**Interfaces** (all in `claims/split.ts`; `splitNeeded` and `channel-split.ts` do not change):

- `channelTop`: a claim of level `CLAIM_LEVELS.kept` gives one shared top (one module constant, `{ claim, group }` on
  the same object) instead of itself, so `splitNeeded` is false for two kept frames and true for a kept frame beside any
  other claim. The rule "the kept frames of a property are one holder" is the registry's, not the mechanism's.
- `returnsOn`: a transition on an axis holds the merge when no claim owns it **or when a kept claim owns it** (a kept
  frame plays nothing of its own: a transition it owns is the return to it). Without this, the release of a hover over
  kept frames is cancelled by the merge.
- `animatedElsewhere`: a property a driver is on (`claim.runs === true`) does not split, as one a legacy claim is on
  does not. **Until Task 19/54**, which removes this guard when it makes a driver's animation again on its axis. The
  function's name and comment say both cases.
- A handle whose end causes a split or a merge settles after it (spec §4.1). It holds today for the cases below; a test
  that shows otherwise goes back to the designer.

- [ ] **Step 1: Edit one test, add three.**
  - **"a covered axis waits for its property until step 4/8"** becomes
    `a hover on x beside a press held on y runs: each axis shows its claim`. Same mount, same press, awaited
    `'finished'`. Remove `before` and both assertions on animation counts. From the hover on:

    ```ts
    const hover = claims.hold(HOVER, [{ x: 8 }], planOf([{ x: 8 }]));
    const xs: number[] = [];
    const { samples } = await readFrames(element, 10, () => {
      xs.push(translateXOf(element));
      return translateYOf(element);
    });
    for (const sample of samples) expect(sample.value).toBeCloseTo(10, 3);
    expect(Math.max(...xs)).toBeGreaterThan(0);
    expect(await hover.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(8, 3);
    expect(translateYOf(element)).toBeCloseTo(10, 3);
    expect(topSourcesOf(claims).sort()).toEqual(['hover', 'press']);

    expect(await hover.release().finished).toBe('finished');
    expect(await press.release().finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(0, 3);
    expect(translateYOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(0);
    ```

    It counts no animation while the property is split; the empty element at the end is the contract (spec §4.2).

  - **Not edited:** "a kept frame holds only what its last keyframe names: a hover over the other axis releases to
    both", "a kept hold cancelled from outside takes the kept frames of both channels, and nothing is built again",
    and "a driver that starts under a shown hold reads its base without that hold, and the hold is created again above
    it". Their counts stand: in each, the property is whole when it is counted.
  - **Added to `channel-split.browser.spec.ts`:** `two kept frames on the two axes do not split` (two plays that keep,
    `{ x: 100 }` then `{ y: 20 }`: after the second `finished`, `translate` reads `100px 20px`, no animation of the
    element writes an axis property, and no frame callback is pending after two frames);
    `a kept frame beside a hover on the other axis splits, and merges when the hover has left` (kept `{ x: 100 }`, a
    hover on `{ y: 30 }`: `x` stays at 100 within 0.5 px at every frame of the hover's arrival and of its return, `y`
    reaches 30 and comes back to 0, the release is `'finished'`, and then no animation writes an axis property);
    `a property a driver is on does not split` (a hover held on `{ y: 10 }`, a driver on `[{ x: 0 }, { x: 100 }]` sought
    to 0.5: no animation writes an axis property; after the release `x` is 50 and `y` is 0). Task 19/54 replaces this
    last case with A7.
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/claims.browser.spec.ts`, then
      `src/channel-split.browser.spec.ts`: the edited test PASSES already; the three unedited ones and the added cases
      FAIL (say which do not).
- [ ] **Step 3: Implement** the three changes of `claims/split.ts`.
- [ ] **Step 4: Run** the two files, `src/claims.spec.ts` and `src/triggers/states-interruption.browser.spec.ts` in
      Chromium: PASS, the four named tests included; then `src/channel-split.browser.spec.ts` in Firefox and in WebKit,
      one at a time; `tsc`; R3.
- [ ] **Step 5: Commit** `fix(motion): kept frames alone do not split a property, and a driver holds its own`.

### Task 19/54: one play with two timings, a driver, a legacy claim, no `registerProperty`, a CSS transition (spec §4.1) — group C, after 18/54

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/claims/split.ts`, `src/claims/play.ts`, `src/claims/drive.ts`, `src/claims/external.ts` (as
  needed), `src/channel-split.browser.spec.ts`, `src/coexistence.browser.spec.ts` (case A8 added), `src/claims.browser.spec.ts`
  (the one driver test ruling 17 names)

**Interfaces:**

- Produces: case (b) of spec §4.1 (one play, two timing groups on one property: split for the play, merged at its end); a
  driver on one axis beside a state on the other; a legacy claim is never split; without `CSS.registerProperty` nothing
  splits and development reports it once per document. `TRANSITION_REPORT` is false (spec §4.6): no report is written for
  an author transition. A driver on a split axis is refreshed by the frame callback of Task 18/54, only in the frames where
  its time changed.
- Produces (ruling 17): a driver's animation is made again on its axis when its property splits, and whole at the
  merge; the guard of the fix round of Task 18/54 (`claim.runs` in `animatedElsewhere`) is removed with its case
  `a property a driver is on does not split`. The merge twins **each** animation of a transition, so a repeating play that runs as a pair
  (ruling 14) merges as two whole animations, each with the timing and the `startTime` of its original; `pairsOn` and the
  wait it causes are removed. A legacy claim that arrives on a property already split merges it in that task.

- [ ] **Step 1: Write the failing tests** A5 (each axis on its oracle; one bridge; merged at the end), A7 (`scroll` on `y` and
      a hover on `x`), A8 (a legacy `appear` on `y` and a new hover on `x`: covered, as at step 3/8), A10
      (`CSS.registerProperty` replaced by a function that throws: the higher claim holds the property; one report), A11 (under
      `transition: translate 200ms`, Tailwind's `transition` and `all`: no `transitionrun`, no CSS transition listed, each
      frame on the reference of its axis). With ruling 17: in `src/claims.browser.spec.ts`,
      "a driver that starts under a shown hold reads its base without that hold, and the hold is created again above it"
      becomes `a driver on x that starts under a shown hold of y reads its base without that hold, and each axis shows its claim`:
      the assertion on the persisted animations is replaced, right after `driver.seek(0.5)` and in the same task, by
      `expect(translateXOf(element)).toBeCloseTo(50, 0)` and `expect(translateYOf(element)).toBeCloseTo(10, 3)`; the rest
      stays, and `expect(translateXOf(element)).toBeCloseTo(0, 3)` is added after `driver.stop()`, before the existing
      `getAnimations()` of length 0 (it fails today on the first new line: 0 for 50). Then
      `a repeating play that interrupted merges when the other claim leaves` (an
      event of four alternating iterations on `x`, started over a shown `x` so that it runs as a pair, beside a hover on `y`
      that is released during the second pass: the value of `x` just before and just after the merge differs by less than
      0.5 px, and `x` ends where its end frame says); A8 gains `a legacy claim that arrives on a split property` (no jump
      of more than `NO_JUMP` on either axis in the frame of its arrival, and no animation writes an axis property after it).
- [ ] **Step 2: Run** in Chromium: FAIL (A11 may pass at once: say so). **Step 3: Implement.** **Step 4: Run** both files and
      `src/triggers/scroll.browser.spec.ts`: PASS; A7 and A11 in Firefox and in WebKit too; `tsc`.
- [ ] **Step 5: Commit** `feat(motion): a play may give its two axes two timings; drivers and legacy claims beside a split`.

### Task 20/54: `atOnce` per channel, and the spring of a held state on a split axis (spec §3.5, §4.4) — group C, after 19/54

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/claims/hold.ts`, `src/claims/at-once.ts`, `src/claims/lifecycle.ts`, `src/claims/split.ts`, `src/claims/types.ts`, `src/state-tween.ts`,
  `src/state-tween.spec.ts`, `src/claims.browser.spec.ts` (A12 replaces the test "all or nothing per property": the edit the
  spec names), `src/channel-split.browser.spec.ts`

**Interfaces:**

- Produces: `ClaimRegistry.hold` and `HeldClaim.release` take `atOnce` per channel: on a split property each named channel
  changes at once and the other animates; on a whole property today's rule stays. `SPRING_PROPERTIES` gains the four axis
  properties, one component each, with the unit rule of their syntax. `AXIS_LIVE_END` is `'sum'` in the three engines (spec
  §4.6): the tween plays the live end of an axis property, and no branch declines it. A release with `atOnce` on a split
  property calls `refreshBridge` in its task.
- Produces (ruling 17; spec §4.4): a state tween that runs when its property splits or merges is started again on the
  axis property, or on the whole one, from the value and the velocity it has in that task (`springVelocity`); the branches
  of `claims/split.ts` that go on "from the value it shows" for a tween (`carriedVisible`, `mergeSplit`) are replaced.

- [ ] **Step 1: Write the failing tests** A12 (a hold of `{ x: 8, y: 4 }` released with `atOnce: ['x']` on a split property:
      `x` at rest in the next frame, `y` animates back), A6 (A1 with the hover left at 40 % of its transition: `y` within
      `NO_JUMP` of a twin hover played alone and left at the same value). With ruling 17:
      `a state tween keeps its velocity across the split` (a hover on `y` played by the tween, an event on `x` started at
      40 % of it: `y` within `NO_JUMP` of a twin hover played alone, at every frame) `and across the merge` (the event
      ends while the hover's return runs). `state-tween.spec.ts`:
      `the tween moves an axis property with its unit`; `it plays the live end of an axis property`.
- [ ] **Step 2: Run**: FAIL. **Step 3: Implement.** **Step 4: Run** the three files and `src/state-tween.browser.spec.ts` in Chromium: PASS; `tsc`.
- [ ] **Step 5: Commit** `feat(motion): atOnce per channel, and a held state keeps its velocity on a split axis`.
- [ ] **Step 6, only if Task 22/54 reported it** (ruling 2): the one change the registry needs for an `auto` size to keep
      nothing, with its test in `src/claims.browser.spec.ts`, as a commit of its own
      (`fix(motion): an auto size leaves no kept frame`).

#### Fix round of Task 20/54: a split that a starting claim causes is entered before the claim shows (spec §4.1, §4.2, §4.4; ruling 19) — after 20/54, before 21/54

Implementer: Haiku, effort `max`. Review: Sonnet. Asked by the orchestrator: the scenario of Task 20/54, Step 1, "an event
on `x` started at 40 % of [a hover on `y`]", fails, and Task 20/54 landed it with a state on `x`, which ranks below the
hover. The decision is the designer's (spec §12, ruling 19), who measured the defect in Chromium on `81b62487`: in the
task of the play, `y` reads 0 where it read -21.1 px, `x` reads 0 where the event's first keyframe says 20, and the
hover's `finished` resolves `'cancelled'` while the hover plays on. One cause: the claim is shown on the whole property
before the split is decided. **One describe is edited, exactly as below**; if another test fails, it goes back to the
designer: no expectation is loosened here.

**Files:**

- Modify: `packages/motion/src/claims/split.ts`, `src/claims/hold.ts`, `src/claims/play.ts`, `src/timing-plan.ts` (the
  one comment that names `splitForPlan`), `src/channel-split.browser.spec.ts`
- Create: none.

**Interfaces** (all in `claims/split.ts`; `splitNeeded`, `channel-split.ts` and `reconsider` do not change):

- `splitForPlan` becomes `splitForClaim`, with the same parameters (`state`, `source`, `plan`, `frames`, `atOnce`) and
  the same two callers, `holdOn` and `playOn`, at the same place: before `recordOf`. For each property that is not
  split, it enters the split when the claim about to be recorded will need it, by (a) or by (b) below. In both cases
  the guards of today stand: `animatedElsewhere`, `unsplittableOn`, `unsplittableFrames`.
  - by (a): with the claim recorded, the tops of the two axes would be two claims (`splitNeeded` on the tops as they
    will be: on each axis the claim itself when it writes the axis and outranks the top there, else the top there
    today, through `channelTop`, so that kept frames stay one holder). The claim's `atOnce` is not read for (a);
  - by (b): as today, `asksForSplit` and `animatesAxisOn`.
- `holdOn` and `playOn` keep their `reconsiderSplits` after the claim is shown: it merges (a claim that covers both axes
  of a split property), and it is the entry of every split no starting claim causes.
- A split that fails in `splitForClaim` throws before the claim is recorded: `undoSplit` has put the property and the
  claims back, and nothing else is to undo.

- [ ] **Step 1: Write the failing tests**, in `src/channel-split.browser.spec.ts`.
  - In `a state tween keeps its velocity across a split and a merge (spec §4.4)`, three cases added, the three that are
    there unedited:
    `the velocity of a hover on y is kept when an event on x starts at 40 % of it` (`loadStates`; `hoverOn(el, -40)` and
    `hoverOn(twin, -40)`; when the twin's `y` is at -16 or beyond, the event `[{ x: 20 }, { x: 0 }]` is played on `el`
    with `claimsOf(el).play(EVENT, frames, planFor(frames, 'event'), 'release')`. In the task of the play:
    `bridgesOf(el)` is 1, `translatePx(el)[0]` is 20 to 3 decimals, and `translatePx(el)[1]` is the twin's to 0.5 px.
    Then `traceY` until the twin's hover has finished, and `expectNoJump(samples, 'px', reference)`; the hover of `el`
    resolves `'finished'`);
    `and when a press on x changes at once` (the same, with a hold of `{ x: 8 }` at level `press` and
    `{ atOnce: ['x'] }` in place of the event: `x` is 8 in the task, `y` follows the twin, the hover resolves
    `'finished'`);
    `an event on x beside a hover held on y starts from its first keyframe` (a hover of `{ y: 10 }` awaited
    `'finished'`, then the same event: `x` is 20 in the task of the play and `y` is 10 at every frame until the event
    has finished; then the release of the hover resolves `'finished'` and `el.getAnimations()` is empty).
  - `a split that fails leaves the property as it was (spec §4.2)`: the loop of five cases is edited, as ruling 19
    names it. The mount and `failingFrom` stay. The loop runs over each call of `animate` that the split makes before
    the press is recorded (four by reading `enterSplit` on this mount: the two holds at rest, the hover's hold on `y`,
    the bridge; say the number found, and cover each). In the task of the call, unchanged: the `TypeError`,
    `writesAnAxis(el)` false, one animation, the two values of `translate`. Changed: the channels on top are `['y']`,
    the hover's, since the press is not recorded. After it, in place of "the press reaches its frame": two frames
    later `translate` is still what it was; a press started again splits the property (`writesAnAxis(el)` true) and
    resolves `'finished'` with `x` at 8 and `y` at 10; both are released, each release resolves `'finished'`, and
    `el.getAnimations()` is empty. The title becomes
    `an animate that throws from its call ${from} of a split undoes it: the property is whole, the claim that asked is not recorded, and the others go on`.
    The case `a merge that fails discards the driver animations it renewed` is not edited.
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/channel-split.browser.spec.ts`: the
      three added cases and the edited loop FAIL (say which do not, and why).
- [ ] **Step 3: Implement** `splitForClaim`, and rename the two calls and the comment. No note is passed from
      `replaceVisible` to `arrive`, and `arrive` does not change: option B is refused (ruling 19).
- [ ] **Step 4: Run** `src/channel-split.browser.spec.ts`, then `src/claims.browser.spec.ts`, then
      `src/triggers/states-interruption.browser.spec.ts`, in Chromium, one at a time: PASS, with no other test edited;
      `src/claims.spec.ts`; `tsc`; R3.
- [ ] **Step 5: Commit** `fix(motion): a split that a starting claim causes is entered before the claim shows`.

**Beside it, on a branch of its own** (it touches no file of `claims/`; Implementer: Haiku, effort `high`): ruling 19
amends ruling 14, (2): a step of a sequence does not repeat, and a field a step does not play is refused.

- Modify: `packages/motion/src/sequence.ts`, `src/sequence.spec.ts`.
- [ ] **Step 1: Write the failing test**
      `a step refuses a field it does not play: iterations, alternate, delay and timingBy` (each, on a step otherwise
      valid, makes `defineSequence` throw with `/steps/<name>/<key>: unknown_field`; the six fields of `SequenceStep`
      are accepted). **Step 2: Run** `npx vitest run src/sequence.spec.ts`: FAIL. If it passes, the refusal is there
      already: commit the test alone, and say so.
- [ ] **Step 3: Implement** in `issuesOf`: a key of a step that is not in `STEP_FIELDS` is an `unknown_field`, before
      the step is validated as an appear motion; the separate test on `verb` goes into it. **Step 4: Run** the file and
      `tsc`: PASS. **Step 5: Commit** `fix(motion): a sequence step refuses the fields it does not play`.

### Task 21/54: a layout flight and a split (spec §7.2, A9) — group C, after the fix round of 20/54

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/layout-held-state.browser.spec.ts` (two cases added; L1 to L4 unedited), and whichever of
  `src/claims/external.ts`, `src/claims/split.ts` or `src/layout/flush.ts` the failing case points at

A hold that starts in flight changes its axes at once, and it still enters the split it causes before it shows (ruling 19:
`atOnce` is not read for case (a) of spec §4.1), so the second case below runs on that order.

- [ ] **Step 1: Write the failing tests** A9: `a flight that starts on a split element neither jumps nor loses the state`;
      `a split that starts during a flight neither jumps nor loses the state` (`expectNoJump`).
- [ ] **Step 2: Run** in Chromium. If both PASS with no change, commit the tests alone and say so. Else **Step 3: Implement**
      the smallest change the registry's rules ask for; a change of rule is a design question. A flight measures boxes in a
      task: an axis the registry changed in that task is behind a refreshed bridge already (`refreshBridge`, Task 18/54), so a
      stale measure in Firefox or WebKit is a missing call, not a new rule. Run the two cases in the three engines.
- [ ] **Step 4: Run**: PASS, L1 to L4 unedited. **Commit** `test(motion): a layout flight and a split per axis do not disturb each other` (or `fix(motion): …`).
- [ ] **Step 5 (orchestrator), after group C:** the group recipe; `channel-split`, `claims`, `coexistence`,
      `layout-held-state`, `state-tween` and the five `triggers/` browser files in the three engines; the weight of `engine`
      and `states`.

### Task 21b/54: the split per axis is loaded on demand (spec §4.1, §4.3; ruling 23) — group C, after 21/54 and group D

Implementer: Haiku, effort `max`. Review: Sonnet. Asked by the orchestrator on a measure (about 3.9 kB gzipped of split
code in the engine entry, loaded by every page of the new model); the maintainer agreed on 2026-12-02. It is alone on
`claims/` while it runs: the warning step of Task 46/54 and the fix round of Task 24/54 come before or after it, not
beside. It moves code and adds one door; **no rule of the split changes**, and no expectation of an existing test is
edited: the files that test the split gain one import line. A test that fails otherwise goes back to the designer.

**Files:**

- Create: `packages/motion/src/axis-names.ts`, `src/axis-split-request.ts`, `src/axis-split-request.spec.ts`,
  `src/claims/split-port.ts`, `src/claims/split-port.spec.ts`, `src/axis-split-entry.ts`,
  `src/axis-split.cold.browser.spec.ts`, `src/axis-split-load-failure.cold.browser.spec.ts`
- Modify: `src/feature-loader.ts`, `src/load-report.ts`, `src/load-report.spec.ts`, `src/channel-split.ts` (re-exports
  the names of `axis-names.ts`), `src/state-tween.ts`, `src/player.ts`, `src/define-motion.ts`, `src/attachment.ts`,
  `src/claims.ts`, `src/claims/state.ts`, `src/claims/stacks.ts`, `src/claims/frames.ts`, `src/claims/reports.ts`,
  `src/claims/at-once.ts`, `src/claims/drive.ts`, `src/claims/hold.ts`, `src/claims/play.ts`,
  `src/claims/registry.ts`, `src/claims/split-keys.ts` (`asksForSplit` leaves it), `src/claims/split.ts` (the late
  landing report), `src/engine-entry.ts`, `src/engine-entry.spec.ts`, `src/index.ts`, `vite.config.mts`,
  `package.json` **[shared]** (the export `./axis-split`, in both export maps), `.size-limit.mjs`,
  `scripts/size-report.mjs`, `scripts/package-exports.test.mjs`, `size-report.json`, `README.md` **[shared]**,
  `apps/doc/scripts/motion-api.groups.mjs`; one import line in each browser spec that needs the split in its first
  call (Step 5)

**Interfaces:**

- `axis-names.ts` (no import but types): `AxisChannel`, `SplitProperty`, `AxisProperty`, `AXIS_PROPERTIES`,
  `axisChannelOf`, moved from `channel-split.ts` unchanged.
- `feature-loader.ts`, written as the engine's four are:

  ```ts
  /** The functions of the split per axis, as the axis-split entry provides them once it has evaluated in this copy of the package. */
  export type AxisSplitApi = {
    readonly splitForClaim: typeof splitForClaim;
    readonly reconsiderSplits: typeof reconsiderSplits;
    readonly reconcileSplits: typeof reconcileSplits;
    readonly refreshBridges: typeof refreshBridges;
    readonly splitBaseOf: typeof splitBaseOf;
    readonly shownAxisBase: typeof shownAxisBase;
    readonly splitKeyframes: typeof splitKeyframes;
  };
  /** Called by the axis-split entry when it evaluates; the runs that waited for it are made now. */
  export function provideAxisSplit(api: AxisSplitApi): void;
  /** The functions of the split per axis, once the entry has evaluated in this copy of the package. */
  export function axisSplitModule(): AxisSplitApi | undefined;
  /** Calls `run` once the entry is there; returns the function that drops the call. */
  export function whenAxisSplit(run: () => void): () => void;
  /** Load the axis-split entry, once. A failed load rejects, and a later call tries again. */
  export const loadAxisSplit: () => Promise<void>;
  ```

- `axis-split-request.ts` (imports `feature-loader.ts`, `load-report.ts` and `axis-names.ts`; the core may import it):

  ```ts
  /** Asks for the axis-split entry, once: nothing without a document, or when the entry is there. A failed load is reported in development and drops the registries that waited. */
  export function requestAxisSplit(): void;
  /** Whether a `timingBy` times an axis of `translate` or `scale` by itself: a key names `x`, `y`, `scaleX` or `scaleY`. Pure. */
  export function timesAxesApart(timingBy: object | undefined): boolean;
  ```

- `claims/split-port.ts` (imports types of `state.ts`, `axis-base.ts`, `axis-split-request.ts`, `feature-loader.ts`;
  **no** import of `./split*.js` or `../channel-split.js` but `import type`):

  ```ts
  /** Notes the axes of translate and scale that a motion on an element writes, and asks for the split entry when a split becomes possible there. */
  export function expectAxes(
    element: MotionElement,
    channels: Iterable<Channel>,
    apart?: boolean,
  ): void;
  /** Whether a split is possible on an element, by what was noted on it. */
  export function maySplit(element: MotionElement): boolean;
  /** Notes a claim that is about to be recorded, and has its registry reconciled when the entry lands if it is not there. */
  export function expectClaim(
    state: RegistryState,
    channels: ReadonlySet<Channel>,
    plan: TimingPlan,
  ): void;
  // and the seven functions of AxisSplitApi, under their names and with their signatures, plus asksForSplit (moved)
  ```

  A split is possible on a property when one set of axes noted there is one axis alone and another set differs, or
  when `apart` was noted. `expectAxes` is exported by `claims.ts`. `LazyEntry` gains `'axis-split'`, with the sentence
  of ruling 23, verbatim.

- `axis-split-entry.ts`: `provideAxisSplit({ … })`, and `export { axisKeyframes, bridgeKeyframe,
registerAxisProperties, splitNeeded, AXIS_PROPERTIES } from './channel-split.js'` with its four types.
- **What does not change**: `ClaimRegistry` and its seven methods; `RegistryState`; every function of
  `claims/split*.ts` but `asksForSplit`'s place; the tests of `channel-split.spec.ts`.

- [ ] **Step 1: Write the failing tests.**
  - `axis-split-request.spec.ts` (unit): `timesAxesApart` is true for a key `x`, `y`, `scaleX` or `scaleY`, false for
    `translate`, `scale`, `opacity`, an empty object and `undefined`.
  - `claims/split-port.spec.ts` (unit, no mock of the project: the entry is simply not imported):
    `one motion on one axis makes no split possible`; `the same axis twice makes none`;
    `one axis, then the other, makes one possible`; `one axis, then both, makes one possible`;
    `both axes twice makes none`; `a motion that times its axes apart makes one possible alone`;
    `translate and scale are noted apart` (`x` and `scaleY`: none);
    `without the entry the port answers for a registry with nothing split` (the four that do nothing return, `splitBaseOf`
    is `undefined`, `splitKeyframes` returns the keyframes it was given).
  - `load-report.spec.ts`: the fourth entry, with its sentence.
  - `axis-split.cold.browser.spec.ts`, written as `feature-loader.cold-drivers.browser.spec.ts` is (nothing in the file
    imports the entry; the tests run in order; requests are counted with `loadRequests('axis-split-entry')`):
    1. `one motion on one axis requests nothing` (an attachment with a hover on `y`, hovered and left; an
       `animateStyle` of `{ y: 20 }`; ten frames: no request, `axisSplitModule()` undefined);
    2. `two claims that meet before the entry lands cover each other with no jump, and split in the task it lands`
       (`watchLoads('axis-split-entry', 'all')` first, so the meeting is before any landing; a hover of `{ y: -40 }`
       by `claimsOf(el).hold`, and at 40 % of it a press of `{ x: 8 }`: one request was made; `translatePx` traced on
       every frame from before the press, `expectNoJump` on both axes; `claims()` has `top` on `x` only for the
       press, the step 3/8 reading. Then `restoreLoads` and `await loadAxisSplit()`: in the task after it resolves,
       `claims()` has `top` true on `y` for the hover and on `x` for the press; the trace goes on with no jump until
       `y` reaches -40 and `x` 8; both released, `el.getAnimations()` is empty). Write in the test what `y` did while
       covered, as it is read: the ruling's "stops where it is" is a hypothesis. Changed, accepted by the orchestrator on 2026-12-02: the first load fails (`watchLoads(AXIS, 1)`, not `'all'`), which drops the registry that waited (ruling 23); a second claim asks again, and the landing splits both claims in its task;
    3. `an attachment whose motions write the two axes requests the entry at the attach` (a fresh page state is not
       available, so this case runs before case 2 loads the entry: order the file 1, 3, 2, 4; `attach` with a hover on
       `y` and a press on `x`, the load watched and failed: one request within a few frames, before any pointer event);
    4. `once the entry is there, a claim that starts is counted before it shows` (the first added case of the fix round
       of Task 20/54, run here on the entry loaded on demand: `bridgesOf(el)` is 1 and `x` is 20 in the task of the
       play, the hover resolves `'finished'`);
    5. `a motion defined with its axes timed apart requests the entry at its definition` (in a file of its own if the
       order above cannot hold it: say so).
  - `axis-split-load-failure.cold.browser.spec.ts`, written as `bind-load-failure.cold.browser.spec.ts` is:
    `production says nothing` (`__MOTION_CHECKS__` off as that file turns it off; first, since the report is once per
    page); `a split entry that does not load is reported once, and the claims cover each other` (two elements, each with
    the two holds: one `console.warn` with the sentence and the error; on each, `top` on one axis only);
    `the next claim on such an element asks again, and splits once the network is back` (`restoreLoads`; one more
    `hold` on the first element; until `axisSplitModule()` is defined; that element is split in the task of the
    landing; the second element, which nothing touched, is still covered, and splits at its next call).
  - `scripts/package-exports.test.mjs`:
    `the split per axis is in the axis-split entry and in no entry a page loads before it` (no file of
    `closureOf(dist, entry)` for `index.js`, `engine.js`, `states.js`, `drivers.js`, `animate.js` matches
    `/registerProperty/`; one of `closureOf(dist, 'axis-split.js')` does);
    `axis-split has published and development entry points`, as the manifest's test reads its own.
  - `engine-entry.spec.ts`: the list of exports loses the four functions; `AXIS_PROPERTIES` stays.
- [ ] **Step 2: Run** the three unit files, then the two cold files in Chromium, one at a time: FAIL (no module). The
      closure test needs a build: the orchestrator runs it in Step 7; write it now.
- [ ] **Step 3: Implement the move with nothing lazy yet**: `axis-names.ts`; `split-port.ts` with its seven functions
      calling `axisSplitModule()`; the seven files of `claims/` and `player.ts` on the port; `axis-split-entry.ts`;
      `engine-entry.ts` **imports the entry statically for this one commit**. Run `src/channel-split.browser.spec.ts`
      and `src/claims.browser.spec.ts` in Chromium: PASS, unedited. **Commit**
      `refactor(motion): the registry reaches the split per axis through a port`.
- [ ] **Step 4: Implement the load**: the four functions of `feature-loader.ts`; `axis-split-request.ts`; the notes
      (`expectAxes` where `attachment.ts` reads the motion of a trigger, and reads it again; `expectClaim` in `holdOn`,
      `playOn` and `driveOn`, before `splitForClaim`; `requestAxisSplit` in `define-motion.ts` when
      `timesAxesApart`); the failure report; the late landing report in `claims/split.ts`, under `__MOTION_CHECKS__`,
      once per page, with the element's label (`elementLabel`) and the import to write; the static import leaves
      `engine-entry.ts`, and its four exports move to the entry; `vite.config.mts`, `package.json`,
      `.size-limit.mjs` (`LAZY_ENTRIES`, and the line `axis-split` as `states` is written), `size-report.mjs`,
      `index.ts`, `motion-api.groups.mjs`.
- [ ] **Step 5: The tests of the split import the entry.** Add `import './axis-split-entry.js';` (with the comment
      "the split per axis is warm in this file") to `channel-split.browser.spec.ts`, `claims.browser.spec.ts`,
      `coexistence.browser.spec.ts`, `layout-held-state.browser.spec.ts`, `state-tween.browser.spec.ts`,
      `animate.browser.spec.ts`, `compositor.browser.spec.ts` and `triggers/states-interruption.browser.spec.ts`, and
      to any other browser file of `packages/motion` that fails in Chromium for want of it: list each in the report.
      No other line of them changes. Then, in `packages/core`, grep the eighteen controllers for two `animateStyle`
      plays on one element that write the two axes of `translate` or of `scale`, or one whose `timingBy` times them
      apart: **report the list and change none**; the designer rules which import the entry (ruling 23).
- [ ] **Step 6: Run** the unit files; the two cold files; then `channel-split`, `claims`, `coexistence`,
      `layout-held-state`, `state-tween`, `animate`, `attach.cold`, `feature-loader.cold` and `animate.cold` browser
      files in Chromium, one at a time: PASS; `tsc`; R3. Write the three README sentences: the entry, when it is
      loaded, and the static import that has it from the first frame. **Commit**
      `perf(motion): the split per axis is loaded on demand`, whose message gives what a page shows before the entry
      lands.
- [ ] **Step 7 (orchestrator):** the build; `node --test scripts/*.test.mjs`; the two cold files and the files of Step 5
      in the three engines, one at a time; `node scripts/size-report.mjs`, with `engine`, `animate`, `core-new` and
      `axis-split` before and after in the ledger and in the commit of `size-report.json`; `node scripts/page-weight.mjs`
      for the two reference pages; the doc site's API data generated again. The controllers' list of Step 5 goes to
      the designer, and what a page shows before the entry lands (spec §10) to the maintainer.

---

## Group D: `animateStyle` on the registry (beside group C)

### Task 22/54: what `animateStyle` needs from the player and the bridge (spec §5.2, §5.3) — group D, after 16/54

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/player.ts` **[shared]**, `src/player.browser.spec.ts`, `src/keyframes.ts` **[shared]**,
  `src/keyframes.spec.ts`, `src/timing-plan.ts` **[shared]**, `src/attachment.ts` and `src/triggers/presence.ts` (the import
  of `AT_ONCE_PLAN` only), `src/claim-bridge.ts`, `src/claim-bridge.spec.ts`, `src/engine-entry.ts` **[shared]**,
  `src/animate.ts` (the measure moves out; behaviour unchanged). No file of `src/claims/` (ruling 2).

**Interfaces:**

- Produces (`player.ts`): `export function measuredKeyframes(element: MotionElement, keyframes: readonly StyleKeyframe[]): StyleKeyframe[]`
  (an `auto` width, height, inline-size or block-size measured to pixels for the play, as `animate.ts` does today), called
  inside `playPlan`, through which the registry plays, so that any motion may end on `auto` and the frames the registry
  holds keep `auto` as written.
- Produces (`keyframes.ts`): the four size names as one export (`AUTO_SIZES`), read by `measuredKeyframes` and by
  `clearedChannelsOf`, which counts an `auto` size with the `null`s: it keeps nothing and clears the kept frame of its
  channel.
- Produces (`timing-plan.ts`): `AT_ONCE_PLAN` (moved from `attachment.ts`, unchanged), so that `animate.ts` does not import
  the attachment.
- Produces (`claim-bridge.ts`): `export function ensureLegacyClaims(): void` (adopts the legacy claims once, silently); the
  engine entry calls it in place of its own adoption.
- **Ruling 2** (spec §5.1, §5.2): `ClaimRegistry` gains no method. `atOnce` is `play(source, frames, AT_ONCE_PLAN, atEnd)`,
  as a reduced `end` is set today; a `null` is already released by `play` with `'keep'` (`endEventOn`, `coverEvent`).
  **Confirm by reading** that a channel `keepOn` keeps and `releaseKept` releases in the same call leaves nothing, and
  report the lines. If it does not, stop: the fix is one step of Task 20/54 (group C), a commit of its own, and only the
  `auto` reading of S4 (Task 23/54) waits for it.

- [ ] **Step 1: Write the failing tests.** `player.browser.spec.ts`: `a motion that ends on height auto is played to the measured height`.
      `keyframes.spec.ts`: `an auto size is cleared as a null is, and any other auto is not`.
      `claim-bridge.spec.ts`: `ensureLegacyClaims adopts once` (a second call lists nothing twice);
      `the engine entry and a direct call give the same list`.
- [ ] **Step 2: Run**: FAIL. **Step 3: Implement.** **Step 4: Run** the two files, `src/animate.browser.spec.ts` and
      `src/coexistence.cold.browser.spec.ts` in Chromium, unedited: PASS; `tsc`.
- [ ] **Step 5: Commit** `refactor(motion): the auto measure belongs to the player, and the legacy claims are adopted by whoever comes first`.

### Task 23/54: `animateStyle` plays through the registry (spec §5.1 to §5.3) — group D, after 22/54

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/player.ts` **[shared]** and `src/player.browser.spec.ts` (Step 0 only: `measureAuto`),
  `src/animate.ts`, `src/animate-entry.ts`, `src/animate.browser.spec.ts`,
  `src/timing-oracle.browser.spec.ts` (O6), `src/manifest-types.spec.ts` (T2), `scripts/package-exports.test.mjs` **[shared]**
  (S12), `size-report.json` **[shared]** (the orchestrator regenerates it). In `src/claims/`, only the two steps of
  ruling 21 (Steps 0b and 0c): `types.ts`, `play.ts`, `hold.ts`, `reports.ts`, `lifecycle.ts`, with `src/slots.ts`,
  `src/manual-play.ts` and `src/claims.browser.spec.ts`. Nothing else of `src/claims/` (rulings 2 and 20).

**Interfaces:**

- Produces: `animateStyle(element, what, options?)` and `AnimateStyleOptions` of spec §5.1 verbatim. `what`: a string is a
  motion name; an object with `name` and `spec` is a `MotionRef`; an object with a `keyframes` key is a spec; anything else
  is keyframes. An option wins over the same key of the motion. A manual play: an event at level 8, named by `ownerOf`, else
  `animateStyle`. The default timing is the event default of the model's §3.1.3, per property. `atEnd` is `'keep'` by
  default: a held animation at level 2, one per property; a `null` and an `auto` size keep nothing and remove the kept frame
  of their channel. `atOnce`: the end frame now, the handle settled `'finished'`. All three go through
  `ClaimRegistry.play` as it is (ruling 2): `atOnce` with `AT_ONCE_PLAN`, and the frames given with their `null` and their
  `auto` as written. `carry` is the play's `from` (ruling 21): `options.carry ?? frames.length === 1` gives `'current'`,
  else `'first'`, passed through `PlayPart.from` to `ClaimRegistry.play`; `animate.ts` reads no value of the element and
  builds no keyframe for it.
- Removed from `animate.ts`: `running`, `listRunning`, `checkSources`, `interrupt`, `follow`, `writeFrame`,
  `carriedFrames`, `waapiKeyframe`, `reducedFrame`, and from the uncommitted rewrite `carriedOf` and `shownValuesOf` with
  the import of `readAxisBase` (ruling 21). It imports the registry, the reader, the timing plan and the player
  statically, and calls `ensureLegacyClaims` before its first claim.

- [ ] **Step 0: The measure of an `auto` size reads above the element's animations (spec §5.2; §12, ruling 20).** Task
      22/54 found that `replaceVisible` creates the play, and so measures, before it cancels the animation the play
      replaces: under a hold of `height: 20px` an `auto` height is measured at 20 px, where the content is 60 px high.
      The fix is in `measureAuto` of `player.ts` and nowhere else: `auto` is written inline as an **important**
      declaration (`style.setProperty(property, 'auto', 'important')`), which is above every animation in the cascade;
      the read and the restore of the inline value and its priority are unchanged. Do not change `replaceVisible`, do
      not cancel, pause or retarget an animation for the measure, and do not measure a clone (all three are refused by
      ruling 20). **Write the failing test first** in `player.browser.spec.ts`, through `playPlan` as the case of Task
      22/54 is written (an element whose content is 60 px high):
      `an auto size is measured above the animations of the element`, with three parts: under a finished
      `fill: 'forwards'` animation of `height: 20px`, under one of `block-size: 20px`, and under a running animation of
      height, a play `[{ height: '20px' }, { height: 'auto' }]` with a linear timing reads 30 px at a quarter and not
      20 px; and `the measure leaves the inline size and its priority as they were` (an inline `height: 45px`, then
      one with `!important`: `style.getPropertyValue` and `getPropertyPriority` read the same after `playPlan`).
      **Run** the file in Chromium, Firefox and WebKit, one engine at a time: FAIL (the first test, in each). **Implement.**
      **Run** the file in the three engines: PASS; `src/animate.browser.spec.ts` in Chromium, unedited: PASS; `tsc`.
      **Commit** `fix(motion): an auto size is measured above the animations of the element`.
- [ ] **Step 0b: An event may be told where it starts (spec §5.1; §12, ruling 21).** `ClaimRegistry.play` takes
      `options?: ClaimListeners & { readonly from?: 'first' | 'current' }` (`claims/types.ts`; its TSDoc says: where the
      play starts on each property it is the top of; without it, from the values shown over a property that shows
      something and from the first keyframe over an idle one). `playOn` (`claims/play.ts`) uses the given `from` and
      falls back on the rule it has: `const from = given ?? (shown ? 'current' : 'first')`. `PlayPart` gains
      `readonly from?: 'first' | 'current'` and `playParts` passes it (`manual-play.ts`). No trigger gives one.
      **Write the failing tests first** in `claims.browser.spec.ts`, beside "release writes nothing at the end", with a
      linear plan of 1000 ms and the handle paused and sought:
      `an event told to start from its first keyframe does, over a property that shows something` (a hover held at
      `{ scale: 1.04 }` and finished; `play(EVENT, [{ scale: 1.2 }, { scale: 1 }], plan, 'release', { from: 'first' })`
      reads 1.2 at time 0 and 1.1 at half; the same play with no `from` reads 1.04 at time 0);
      `an event told to start from the values shown does, over an idle property` (an inline `opacity: 0.2`;
      `play(EVENT, [{ opacity: 1 }, { opacity: 0.6 }], plan, 'release', { from: 'current' })` reads 0.2 at time 0 and
      0.4 at half; with no `from` it reads 1 at time 0). **Run** the file in Chromium: FAIL (the two cases with a
      `from`). **Implement. Run**: PASS, the whole file; `tsc`.
      **Commit** `feat(motion): an event may be told where it starts`.
- [ ] **Step 0c: The "two sources" report in both orders (spec §5.3; §12, ruling 21).** In `claims/reports.ts`: one
      predicate for a manual play (an event with no owner), read by `transitionVisible` in place of the inline test of
      `d1599740`; `checkCoveredOn(element, property, source)`, which in development gives `checkSources` an entry
      that is **not listed**. `holdOn` and `playOn` call it once, when the claim starts, for each property the claim
      is not the top of. `RunningStyle.cancel` (`slots.ts`) becomes `manual?: true`: nothing calls it, and
      `listOn` takes the flag, not a closure. The message of `checkSources` becomes
      `${property} is animated by two sources: ${manual} and ${other}. One of them is seen at a time, the higher level
first: animate another property, or bind the motion on another element.`, the manual play named first.
      **Tests**, in `claims.browser.spec.ts`: `in development, a component that animates the same property is
reported` **stays as written** (the manual play first, then a hover that arrives covered) and now passes. Add,
      each on a fresh element and with `console.warn` spied as that case does:
      `in development, a component that animates a property a state shows is reported` (the hover held and finished,
      then `animateStyle(element, { scale: 1.2 }, { timing: { duration: 1000, easing: 'linear' } })`: the same
      message, `animateStyle and hover`);
      `a kept frame, a return and a second call are not a second source` (`animateStyle` of `{ scale: 1.2 }` with
      `atOnce`, then `animateStyle` of `{ scale: 1 }` cancelled at once; on a second element, `animateStyle` of
      `{ scale: 1.2 }` awaited to its end, then a hover held on `{ scale: 1.04 }` and released; on a third, a hover
      held, finished and released, and `animateStyle` of `{ scale: 1.2 }` started while the return runs: no call of
      `console.warn` contains `two sources`);
      `the report is made once for an element` (the first case, then a second hover on the same element: one call).
      If the third case reports, the hold of a kept frame or the return is listed: it is repaired where it is listed
      (`heldVisible`, `returnedVisible`), not in `checkSources`. **Run** in Chromium: the new cases FAIL or PASS,
      say which. **Implement. Run**: PASS, the whole file; `src/bind.browser.spec.ts` unedited: PASS; `tsc`.
      **Commit** `fix(motion): two sources are reported in both orders, a covered claim included`.
- [ ] **Step 1: Write the failing tests** in `animate.browser.spec.ts`: S2 (a kept `scale: 1.04` over `transition: scale 200ms`
      for twenty frames: the value, no `transitionrun`, one finished persisted animation, an unchanged `style` attribute), S3
      (`atEnd: 'release'` on rest, then away from it: the jump and one report), S4 (`atOnce`; `{ p: null }`;
      `{ height: 'auto' }` after a kept `0px`: on an element whose content is 60 px high, `animateStyle(el, { height: '0px' }, { atOnce: true })`
      then `animateStyle(el, { height: 'auto' })` with a linear timing reads 15 px at a quarter of the play and never 0 px
      after its first frame; at its end the computed height is 60 px, `claims()` lists no kept frame on `height` and the
      `style` attribute holds no `height`: ruling 20, which Step 0 makes pass; run this case in Chromium, Firefox and WebKit), S5 (a name, a `MotionRef`, an inline spec; a name defined 50 ms later, by a
      paused clock or a promise the test resolves, never a timer; a `disappear` motion plays nothing with one report), S13
      (ruling 21; each play with `timing: { duration: 1000, easing: 'linear' }`, read with `freeze`, on a fresh element:
      `carry: false starts from the first keyframe as written, over a value that is shown`: after
      `animateStyle(el, { opacity: 0.2 }, { atOnce: true })`, `animateStyle(el, [{ opacity: 1 }, { opacity: 0.5 }])`
      reads 1 at share 0 and 0.75 at a half; then, on another element, `[{ opacity: 0 }, { opacity: 1 }]` frozen at a
      half reads 0.5, the same call made again reads 0 at share 0, and the first handle settles `'cancelled'`.
      `carry: true starts a list from the values shown`: after the same kept 0.2,
      `animateStyle(el, [{ opacity: 1 }, { opacity: 0.5 }], { carry: true })` reads 0.2 at share 0 and 0.35 at a half;
      on an idle element with an inline `translate: 40px 0`, `animateStyle(el, [{ x: 0 }, { x: 100 }], { carry: true })`
      reads an `x` of 40 px at share 0 and 70 px at a half.
      `a channel the first keyframe leaves out starts from the value shown`: after the kept 0.2,
      `animateStyle(el, [{ scale: 1.2 }, { scale: 1, opacity: 1 }])` reads a scale of 1.2 and an opacity of 0.2 at share
      0, and an opacity of 0.6 at a half.
      `a single keyframe with carry false starts from what is under the play`: `[{ opacity: 0 }, { opacity: 0.4 }]`
      frozen at a half reads 0.2; `animateStyle(el, { opacity: 0.6 }, { carry: false })` then reads 0.4, the kept frame
      that the covered play leaves under it, at share 0 and 0.5 at a half. The reading is 0.4, not the rest, because a
      play that keeps leaves its kept frame under the play that covers it (spec §5.1). O6 in
      `timing-oracle.browser.spec.ts`. T2 (keyframes, a name, a ref and a spec compile; `atEnd: 'hold'` and
      `reduced: 'instant'` do not). S12 in `package-exports.test.mjs`: `staticClosure(dist, 'animate.js')` and
      `staticClosure(dist, 'engine.js')` share the chunk that holds `claims/registry`.
- [ ] **Step 2: Carry S1.** Every existing test of `animate.browser.spec.ts` that reads `element.style.p` for an animated `p`
      reads `getComputedStyle` instead, by the rule of spec §6.3; none is dropped or loosened. List them in the report.
- [ ] **Step 3: Run** in Chromium: the new cases FAIL. **Step 4: Implement.** `carry` is given to the registry as
      `from` (Step 0b) and to nothing else: no `carriedOf`, no `shownValuesOf`, and the TSDoc of `carry` is the one of
      spec §5.1 (it no longer says that a property which shows a value starts from it whatever `carry` is).
- [ ] **Step 5: Run** `src/animate.browser.spec.ts` and `src/timing-oracle.browser.spec.ts` in Chromium: PASS; S4 of
      `src/animate.browser.spec.ts` in Firefox and WebKit too (`-t`, one engine at a time): PASS; `tsc` in
      `packages/motion` and `packages/core` (the callers still compile: only options were added).
- [ ] **Step 6: Commit** `feat(motion)!: animateStyle plays through the registry and keeps its end as a held animation`. The
      orchestrator builds, runs S12, regenerates `size-report.json` and amends nothing: a second commit
      `build(motion): the animate entry loads the registry` names the figure of `animate` before and after (spec §3.11).

### Task 24/54: `animateStyle`: events, coexistence, reduced motion, a loop, the handle (spec §5.1) — group D, after 23/54

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/animate.ts`, `src/animate.browser.spec.ts`, `src/coexistence.cold.browser.spec.ts` (S10)

- [ ] **Step 1: Write the failing tests** S6 (`events: true`: `motion-start` and `motion-end` with the trigger `manual`, under
      the reduced policy too; then none by default), S7 (`{ x: 100 }` then a manual `shake` with `release` ends at 100 px; a
      hover on `scale` is covered while an `animateStyle` on `scale` runs and holds above the kept frame afterwards), S8 (a
      call on `{ translate, width }` then one on `{ width }`: the first keeps moving `translate` and settles `'finished'`
      when it ends), S9 (the reduced policy, `--udx-motion: none` and a scale of 0, for `end`, `start`, `none` and a
      keyframe; an infinite play shows `start`), S10 (a legacy loop on `scale` then `animateStyle` on `scale` where the
      engine entry never loads: `claims()` lists the legacy claim and the event above it), S11 (`iterations: Infinity`
      cancelled leaves nothing, and its handle's `end` is `Infinity`; `iterations: 2.5` throws a `RangeError`, as 0
      does: ruling 13; keyframes whose offsets go down **do not throw**: they are an invalid inline spec, so an unread
      motion (rulings 14, (3a), and 16): nothing is claimed, `claims()` is unchanged, the handle settles `'cancelled'`
      and development reports it once. An earlier text of this step said a `TypeError`, which is the throw of a
      definition (`defineMotion`), not of a motion given to be played), and the handle:
      `cancel() after the end does nothing`. The two reverse cases,
      `reverse() ends on the first keyframe, which keep keeps` and `a single keyframe reversed keeps nothing`, are
      **not written here**: the handle of a claim does nothing on `reverse()`, and they belong to the fix round below
      (spec §12, ruling 22).
- [ ] **Step 2: Run** in Chromium: note which FAIL (some may pass on Task 23/54's work: say so). **Step 3: Implement** what
      is missing. **Step 4: Run** both files: PASS; `tsc`.
- [ ] **Step 5: Commit** `feat(motion): animateStyle's events, reduced forms and handle on the registry`.
- [ ] **Step 6 (orchestrator), after group D:** the group recipe; `animate`, `timing-oracle`, `coexistence`,
      `coexistence.cold`, `player` browser files in the three engines; **the whole browser suite of `packages/core` in
      Chromium, unedited, as the baseline of group E**: write down every test that fails now (each is a write hidden by a
      kept frame, expected by spec §1.3, deviation 2) and give the list to the briefs of Tasks 25/54 to 42/54.

#### Fix round of Task 24/54: a play is reversed on its own animations, and ends on its first keyframe (spec §5.1; ruling 22) — after 24/54 and the maintainer's answer; group E does not wait for it

Implementer: Haiku, effort `max`. Review: Sonnet. Asked by the implementer of Task 24/54: `reverse()` on the handle of
a claim does nothing (`handleOf` of `claims/start.ts`), so a list reversed ends and keeps its last keyframe (0.8 for
0.2) and a single keyframe reversed keeps itself (0.6 for nothing). The decision is the designer's (spec §12, ruling
22), who read the WAAPI facts it rests on in Chromium, Firefox and WebKit on bare animations, and ran no code of the
package. **It does not start before the maintainer has answered question 5 of spec §10** (`AGENTS.md`: a behaviour of
an animation is restored); if he says no, this round is replaced by the edit of the docs that ruling 22 names. Group C
is merged, so nobody else is on `claims/`. No test is edited: if an existing test fails, it goes back to the designer.

**Files:**

- Modify: `packages/motion/src/player.ts` **[shared]**, `src/player.browser.spec.ts`, `src/keyframes.ts` **[shared]**,
  `src/keyframes.spec.ts`, `src/claims/state.ts`, `src/claims/stacks.ts`, `src/claims/start.ts`, `src/claims/types.ts`
  (TSDoc), `src/contract.ts` (the TSDoc of `reverse`), `src/animate.browser.spec.ts`, `src/claims.browser.spec.ts` and
  `src/channel-split.browser.spec.ts` (cases added, none edited). The orchestrator regenerates the API data of
  `apps/doc` and `size-report.json`.
- Create: none. `animate.ts` does not change: its handle is the registry's (`playParts`).

**Interfaces:**

- `keyframes.ts`: `export function startFrameOf(frames: readonly StyleKeyframe[]): StyleKeyframe`, the keyframe a play
  starts on, as written: the first of a list, and `{}`, which writes nothing, for a single keyframe. `endFrameOf`
  reads it for a play that alternates back, so the two ends have one definition. It is not added to the main entry.
- `claims/state.ts`: `ClaimRecord.backwards?: boolean`, whether an event plays backwards now. `claims/stacks.ts`:
  `lastFrameOf` returns `startFrameOf(claim.frames)` when it is set, and what it returns today otherwise. Its readers
  do not change (`keepOn`, `coverEvent`, `endChannelsOn`, `endEventOn`, `endsAwayFromRest`, the frame under an event).
- `player.ts`: `export function reversePlay(played: PlayedAnimations, timeMs: number): void`. Each animation of the
  play that is not idle takes the opposite `playbackRate`, then `currentTime = timeMs`. It never calls
  `Animation.reverse()` or `Animation.play()`, which rewind (ruling 22). The handle of a group (`handleOf`) reads the
  direction from `animation.playbackRate` at each command, never from its closure:
  - an animation is over at the end it heads for: its effect end forwards, time 0 backwards (`atEnd`, `inEffect`);
  - `seek` clamps a forward animation to its effect end, as today, and does not clamp a backward one, whose time may
    be beyond its end while the clock comes back to it;
  - `play` resumes a paused animation that goes backwards by its start time (`startTime = timeline time - currentTime
/ playbackRate`), and finishes one that is paused on the end it heads for;
  - `reverse` is `reversePlay` at the largest current time of the group's animations. The sentence "`reverse` is not
    supported on a pair" is removed.
- `claims/start.ts`: `reverseOn(state, claim): void`, called by `handleOf` as `reverse: () => working(state, () =>
reverseOn(state, claim))`. It does nothing unless the claim is an event (`atEnd !== undefined`) that is not released
  and still counts a transition (`pending > 0`): a state, a kept frame and a play that has ended are not reversed.
  Otherwise, with `time` the largest `currentTime` of the transitions the claim shows (each `visible` whose `owner` is
  the claim and that has a `transition`): `reversePlay(visible.transition, time)` for each of them; a transition whose
  end was counted (`visible.start` is false: it had ended and fills) is counted again, by the path of `twinVisible`:
  `playedAnimations` on the **same** animations with the timing of its handle, `transitionVisible(..., true)`,
  `claim.pending += 1`, `swapStarts`, and the new visible takes the place of the old one in `state.visible` with its
  listing, the old one being neither cancelled nor listed twice; then `claim.backwards` is toggled. If R3 reports a
  cycle for the import of `split-twin.ts`, `swapStarts` and `timingOfHandle` move to `claims/animations.ts`, as a pure
  move.
- TSDoc: `claims/start.ts` (`handleOf`) and `claims/types.ts` (`PlayedClaim.handle`) say that `reverse` plays an event
  backwards from where it is, on every transition the claim shows, and that the event then ends on its first keyframe;
  `HeldClaim.handle` keeps its sentence. `contract.ts`: "Play the motion backwards from where it is; called again,
  forwards. A reversed motion ends at its start, on its first keyframe. The handle of a held state does nothing: a
  state goes back by its release."

**Interactions to keep in mind** (ruling 22):

- **The first pass apart (ruling 14).** A pair is two animations per group, and its first pass is finished and clamped
  at its own end while the other passes play. `reversePlay` gives both the time of the pair; the first pass then runs
  in its after phase, with no effect (`fill: 'backwards'`), until the time comes back into it. Reversed in its first
  pass, a play that started from the values shown comes back to them and then ends on its start frame: a cut for a
  list with `carry: true` whose first keyframe differs, which is known and is not repaired here.
- **Splits (rulings 17 to 19).** `twinOf` and `combinedPlay` copy the playback rate with `copyClock`, so a reversed
  transition is twinned and merged reversed; `timingOfHandle` and `playedAnimations` make its handle again, which is
  why the direction is never kept in a handle. `mergeable` and `splitForClaim` do not change. An event is never played
  by a state tween, so `endedPlay` and `runningPlay` keep their tween branch as it is, and `playState === 'finished'`
  is true at both ends.
- **The delay** is passed again at the end of a reversed play: `finished` settles one delay after the first keyframe
  is reached. A test that reverses a delayed play seeks to 0.

- [ ] **Step 1: Write the failing tests.** Every play has `timing: { duration: 1000, easing: 'linear' }` unless said,
      and is read paused and sought (`freeze` in `animate.browser.spec.ts`); a reversed play is ended by
      `handle.seek(0)` then `handle.play()`, never by a timer.
  - `keyframes.spec.ts`: `startFrameOf gives the first keyframe of a list as written, and a frame that writes nothing
for one keyframe`; the cases of `endFrameOf` stay unedited.
  - `player.browser.spec.ts`, through `playPlan` as the cases of the file are written: `a group that had ended goes
back on the time it is given` (`[{ opacity: 0.2 }, { opacity: 0.8 }]` over 200 ms, sought to its end;
    `reversePlay(played, 600)`: the opacity is 0.8 and no animation is finished; sought to 100 it is 0.5, and to 0 it
    is 0.2); `a pair goes back through its first pass with no frame of anything else` (an inline opacity of 0.5; `[{
opacity: 1 }, { opacity: 0.4 }]`, two iterations, alternating, `from: 'current'`; paused and sought to 1500: 0.7;
    after `handle.reverse()`: 0.7; sought to 1010: 0.406; to 990: 0.401; to 500: 0.45; to 0, then `handle.play()`:
    `finished` is `'finished'` and the opacity is 0.5); `a paused group that goes backwards from beyond its end
resumes on its time` (the first case paused; after `handle.play()` and two frames the current time of its
    animation is above 500); `reversed at time 0 a play is over at once, and an infinite one does not throw` (the
    opacity is the first keyframe's; with `iterations: Infinity`, sought to 2500 then reversed, no throw, and a seek
    to 0 ends it).
  - `animate.browser.spec.ts`, on a fresh element: `S11: reverse() ends on the first keyframe, which keep keeps` (`[{
opacity: 0.2 }, { opacity: 0.8 }]` frozen at 0.4 reads 0.44; after `reverse()` it reads 0.44, and 0.32 sought to
    200; ended, `finished` is `'finished'`, the computed opacity is 0.2, `claims()` lists one kept frame on `opacity`,
    one animation is left and the `style` attribute holds no `opacity`); `S11: a single keyframe reversed keeps
nothing` (`{ opacity: 0.6 }` frozen at a half, reversed and ended: `'finished'`, the opacity of the element at
    rest, `claims()` empty, no animation left); `S11: a property whose timing had ended goes back with the others`
    (`[{ opacity: 0, x: 0 }, { opacity: 1, x: 100 }]` with `timingBy: { opacity: { duration: 200, easing: 'linear' }
}`, frozen at 600 ms: opacity 1 and `x` 60 px; after `reverse()` the same two values; sought to 100: 0.5 and 10
    px; ended: 0 and 0 px, both kept, and `finished` is `'finished'` once); `S11: reversed twice, a play ends on its
last keyframe` (the first case reversed at 400 ms and again at 300 ms: it reads 0.38 there, 0.5 sought to 500, and
    ends on 0.8, kept); `S11: a loop reversed comes back to its first keyframe and ends` (`iterations: Infinity`,
    sought to 2500, reversed: no throw; ended: `'finished'` and 0.2 kept); `S11: reverse() in the task of the call
ends the play on its first keyframe, and after the end it does nothing` (the list reversed at once settles
    `'finished'` with 0.2 kept; a play awaited to its end, then `reverse()`: the kept 0.8 and the one animation are
    unchanged two frames later; the same after a play with `atOnce: true`).
  - `claims.browser.spec.ts`: `an event covered while it plays backwards keeps its first keyframe` (an event `[{
scale: 1.2 }, { scale: 1.1 }]` with `'keep'`, reversed at 40 %, then a claim of a higher level held on `scale` at
    once, as the covering cases of the file do: the event settles as those cases say, and once the higher claim is
    cancelled the scale is 1.2 and `claims()` lists the kept frame). `reverse does nothing to the running transition`
    and `after the hold, no command restarts the transition` are not edited.
  - `channel-split.browser.spec.ts`: `an event that plays backwards goes on backwards across a split and a merge` (an
    event `[{ x: 20 }, { x: 0 }]` with `'keep'`, paused, sought to 400 and reversed: `x` is 12; a hover held on `{ y:
10 }` at once: `bridgesOf(el)` is 1, `x` is 12 and `y` is 10 in that task; `handle.seek(200)`: `x` is 16; the
    hover released at once: the property is whole, `x` is still 16; ended: `'finished'`, `x` is 20 and kept, and
    `el.getAnimations()` holds the one kept hold).
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/animate.browser.spec.ts`, then
      the three other browser files, one at a time, and `src/keyframes.spec.ts`: the new cases FAIL (say which do not,
      and why).
- [ ] **Step 3: Implement**, in this order: `startFrameOf`; the handle of a group and `reversePlay`; `backwards` and
      `lastFrameOf`; `reverseOn` and `handleOf`; the TSDoc. `animate.ts` is not touched, and no animation is created
      or cancelled by a reverse.
- [ ] **Step 4: Run** `src/player.browser.spec.ts`, `src/animate.browser.spec.ts` and
      `src/channel-split.browser.spec.ts` in Chromium, Firefox and WebKit, one file and one engine at a time;
      `src/claims.browser.spec.ts` and `src/triggers/states-interruption.browser.spec.ts` in Chromium: PASS, with no
      existing test edited; `src/keyframes.spec.ts` and `src/claims.spec.ts`; `tsc`; R3. Check that the pages of
      `apps/doc` that name `reverse()` (`motion-glossary.ts`, `_how-it-works.astro`) still say what the code does.
- [ ] **Step 5: Commit** `fix(motion): a play is reversed on its own animations and ends on its first keyframe`.

---

## Group E: the eighteen callers (spec §6)

### The template of Tasks 25/54 to 42/54

One controller and its browser spec are one task. Implementer: Haiku, effort as the table says. Each implementer reads
spec §6.1 (the rules R-a to R-f), its row of §6.2 and §6.3, and the controller's file in full before it writes.

**Files:** Modify `packages/core/src/lib/dom/<name>.ts` and `packages/core/src/lib/dom/<name>.browser.spec.ts`. Nothing else: a
need to touch an adapter, `animate.ts` or another controller stops the task with the reason. No task of the group edits
an adapter: the inline rest the adapters render is dealt with in the controller (R-g; spec §12, ruling 24).
Task 25/54 also creates `packages/core/src/lib/dom/testing/animated-style.ts` (Step 0), which the others import.

**Interfaces:** Consumes `animateStyle` with `atOnce`, `atEnd` and a `null` value (Tasks 23/54 and 24/54). Produces no change of
the controller's public surface: no timing, no keyframe, no order of calls changes; `motion?.cancel()` before an at-once
write stays; the controller keeps its own checks of `motionPolicy.reduced` and `reducedMotion()`.

- [ ] **Step 0 (Task 25/54 only, before any other task of the group starts): the readings** (spec §6.3; §12, ruling 24).
      Create `packages/core/src/lib/dom/testing/animated-style.ts`, with no test in it and no import of `vitest`,
      not exported by the package: `keptFramesOf(el): Animation[]` (the animations that are `finished` with a duration
      of 0), `motionsOf(el): Animation[]` (every other animation of `el.getAnimations()`),
      `writersOf(el, p): Animation[]` (those whose keyframes write the CSS property `p`, a kept frame included) and
      `autoSizeOf(el, p): string` (the computed `p` with `p: auto` written inline as an important declaration, the
      inline value and its priority restored afterwards). The seventeen other tasks import it and do not edit it.
- [ ] **Step 1: Migrate the spec** (C1) by spec §6.3 and its table: an assertion on `el.style.p` for a `p` of the "Animated"
      column becomes the same assertion on `getComputedStyle(el)`; "no inline value at rest" (`''`) becomes "no animation
      of `el.getAnimations()` writes `p`, `el.style.p` is `''`, and the computed value is the stylesheet's".
      **`'auto'` for a size** becomes "at rest on `auto`": `writersOf(el, p)` is empty, `el.style.p` is `''` or
      `'auto'`, and `getComputedStyle(el)[p]` equals `autoSizeOf(el, p)`. **`getAnimations()` of length 0** stays as it
      is in a state that keeps nothing; in a state that keeps a frame it becomes `motionsOf(el)` of length 0 and
      `keptFramesOf(el)` writing exactly the properties that state keeps.
      A count of running animations (`getAnimations()` above 0, during a play) becomes the properties its motions write
      (`motionsOf`, `writersOf`) and their one timing (`getComputedTiming`): the count is mechanism (spec §6.3, its last
      row; rulings 17, 24). The spec's own helpers that count, find or
      await `getAnimations()` (`finishMotions`, `animationOf`, `freezeAt`) read `motionsOf(el)`: a kept frame never
      leaves the list. No assertion is dropped or loosened; an assertion on a property of R-f, or on a write the row
      keeps inline, is not touched. **An assertion that the table of spec §6.3 does not carry over stops the task, with
      the assertion.** Add to the last test: after the scenario the `style` attribute holds none of the animated
      properties, but an inline value that the table of spec §6.2 lists as staying under.
- [ ] **Step 2: Add the failing tests** (C2), when the controller has an at-once branch:
      `a state set at once and then animated shows the animated value` and `a state animated and then set at once shows the value set at once`,
      read with `getComputedStyle`; and, when it has a `destroy()` (R-d):
      `after destroy the element keeps no animation the controller made and its inline values are those it had`;
      and, when its row has R-g: `mounted with the adapters' inline rest, it rests on auto once expanded`, on the
      inline value the table of spec §6.2 gives, once with a motion run to its end and once at once (reduced).
- [ ] **Step 3: Run** `cd packages/core && CORE_BROWSERS=chromium npx vitest run --project browser src/lib/dom/<name>.browser.spec.ts`:
      FAIL on the cases the orchestrator's baseline listed and on the new ones.
- [ ] **Step 4: Migrate the controller**, rule by rule, as its row says. Grep the file afterwards: no `.style.<p> =` and no
      read of `.style.<p>` is left for an animated `p`; every remaining inline write is R-f and is named in the report.
      The one exception is R-g: at creation, before the first R-a or R-c, `el.style.removeProperty` of the size that
      rests on `auto`, when its inline value is not `auto` (and, for `search`, after `initialState` is read).
- [ ] **Step 5: Run** the browser spec (Chromium) and the controller's unit spec when it has one: PASS;
      `npx tsc --noEmit -p tsconfig.spec.json` in `packages/core`: no new error.
- [ ] **Step 6: Commit** `refactor(core): <name> sets and clears what it animates through animateStyle`.

| Task  | Batch (spec §9) | Controller                | Rules of its row (spec §6.2)                                                                                                                   | Effort | Review                 |
| ----- | --------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------------- |
| 25/54 | at once         | `fab.ts`                  | R-a (`0px`, the opacity), R-c (`auto`) in `applyRestingState`; R-g for `width` at creation; Step 0                                             | high   | Sonnet                 |
| 26/54 | at once         | `text-field.ts`           | R-a (`0px`), R-b in the reduced branch                                                                                                         | high   | —                      |
| 27/54 | at once         | `navigation-rail-item.ts` | R-a, R-c in the reduced and first-apply branch; `flexShrink` is R-f; R-g for the size of its axis at creation                                  | high   | —                      |
| 28/54 | at once         | `navigation-rail.ts`      | R-a in `writeRest`; the inline rest the adapters render stays under the kept frame (test it with that inline rest)                             | high   | —                      |
| 29/54 | at once         | `switch.ts`               | R-a for the two reduced writes                                                                                                                 | high   | —                      |
| 30/54 | at once         | `slider.ts`               | R-a in `settle`                                                                                                                                | high   | —                      |
| 31/54 | at once         | `split-button.ts`         | R-a in `applyRadius` and for the chevron; R-e in `getInlineRadius`                                                                             | high   | —                      |
| 32/54 | at once         | `state-layer.ts`          | R-a for the trigger's radius, R-d for its restore; the layer's radius is R-f; the ripples do not change (after 7/54)                           | max    | —                      |
| 33/54 | release         | `date-picker.ts`          | R-b in `settle`; both calls take `atEnd: 'release'` and the clearing `finished.then` goes                                                      | high   | Sonnet                 |
| 34/54 | release         | `tabs.ts`                 | `freeze`: computed values read first, then R-a; R-a when first applied or reduced; the panel: R-b and `release`                                | max    | —                      |
| 35/54 | release         | `menu-motion.ts`          | R-a in `writeFrame`; the opening calls keep, and R-b in their `finished.then` (ruling 25; its fix round below); R-b when reduced; R-d          | max    | Sonnet (the fix round) |
| 36/54 | release         | `fab-menu.ts`             | Trigger: R-b for the size, R-a for the radius; actions: R-a and R-b, `overflow` inline; R-d; `panel` opacity is R-f                            | max    | —                      |
| 37/54 | surfaces        | `snackbar.ts`             | R-a at creation and when reduced; R-d; `height` and `transformOrigin` are R-f                                                                  | high   | Sonnet                 |
| 38/54 | surfaces        | `search.ts`               | R-a, R-c in `applyInstantState`; R-b in the no-box branch; R-d; `hidden` unchanged; R-g for `height` at creation, after `initialState` is read | high   | —                      |
| 39/54 | surfaces        | `side-sheet.ts`           | R-a and R-b in the instant branch; `minWidth` and `visibility` are R-f                                                                         | high   | —                      |
| 40/54 | surfaces        | `tooltip.ts`              | R-a in the instant branch; R-c in `settleOpen`; `overflow` and `pointerEvents` are R-f; the `height = 'auto'` of creation is R-c               | high   | —                      |
| 41/54 | loops           | `circular-progress.ts`    | `stop` clears what a reduced call kept (R-b); `staticFrame` keeps its inline writes through `progress-owned-styles.ts`                         | max    | Sonnet                 |
| 42/54 | loops           | `linear-indeterminate.ts` | As 41/54                                                                                                                                       | high   | —                      |

- **Task 25/54 runs first and alone**: it writes the readings of Step 0, and its review's findings on the carry-over
  table go to the briefs of the seventeen others. They are then independent (disjoint files); two run at a time. The
  reviewed task of a batch runs first, and its review's findings are added to the briefs of the batch's other tasks.
- A fix a review asks of one controller that applies to the others is applied by each task's own implementer, not by one
  sweep.
- **R-b has two forms, and the controller's states say which** (spec §6.1; §12, ruling 25). A release shows what is
  kept under it. `atEnd: 'release'` with no `finished.then` is for a controller that keeps nothing on the property
  in any state: `date-picker` (merged) and the panel of `tabs` (34/54). A controller that keeps a frame on the
  property in another state (R-a, R-c or a play that keeps) leaves the default `keep` on the motion that ends on
  rest, and its `finished.then` stays, with `animateStyle(el, { p: null }, { atOnce: true })` where the inline
  `''` was: `menu-motion` (35/54), `fab-menu` (36/54); `tooltip` (40/54) does the same with R-c. No controller
  gives a property back before a motion to make a release work, and none chooses `atEnd` by the path it took. The
  sentence goes into the briefs of 34/54, 36/54 and 40/54.

#### Fix round of Task 35/54: the menu gives its properties back at the end of an open (spec §6.1, §6.2; ruling 25) — after 35/54; beside anything

Implementer: Haiku, effort `high`. Review: Sonnet. Asked by the orchestrator: `c5e56107` found that a release shows
the closed frame kept under an open, and worked around it in the controller (a give-back before an open that starts
at rest; `keep` for an open that covers a close, which leaves two kept frames on an open menu). The designer ruled
that the registry is right (the model, §3.5; case S7) and that the open keeps and gives back at its end, as it did
with inline values. The round touches no file of `@udixio/motion`: it waits neither for Task 21b/54 nor for the fix
round of Task 24/54. The designer ran the edit of Step 3 against the unedited spec in Chromium: sixteen tests pass,
and the one this round edits fails on its count of kept frames. **A test of Step 1 that still fails after Step 3 stops
the round and goes back to the designer, with the values read**; no file of `packages/motion` is edited to make it
pass.

**Files:** Modify `packages/core/src/lib/dom/menu-motion.ts` and `packages/core/src/lib/dom/menu-motion.browser.spec.ts`.
Nothing else.

**Interfaces:** No change of the controller's public surface, of its keyframes, of its timings or of `carry`.
`animateStyle` is called with no `atEnd` (the default, `'keep'`) in `setOpen`.

- [ ] **Step 1: The failing tests**, in `menu-motion.browser.spec.ts`.
  - Edit the one test `c5e56107` wrote on its workaround,
    `a close set at once over the rest that an interrupting open kept shows the closed frame, and the next open leaves nothing`:
    it becomes `an open that covers a close leaves nothing once it has ended, as an open from rest does`. After
    `setOpen(true)`, `freezeAt(menu, 0.15)`, `setOpen(false)`, `freezeAt(menu, 0)`, `setOpen(true)` and
    `await settle(menu)`: `menu.getAnimations()` has length 0 (it asserted two kept frames), the opacity is 1 and
    the scale 1. The rest of the test stays: the close set at once then keeps two frames and shows the closed frame,
    and the next open leaves nothing.
  - Add `an open keeps its end until the whole change has ended, then holds nothing`: after `setOpen(true)`, finish
    the opacity motion alone (`animationOf(menu, 'opacity').finish()`, then a microtask): `writersOf(menu, 'opacity')`
    has length 1, the opacity is 1, and the transform motion still runs; after `await settle(menu)`,
    `menu.getAnimations()` has length 0.
  - Add `opens whole a second time`: open, settle, close, settle (two kept frames, the closed frame), open, settle:
    `menu.getAnimations()` has length 0, the opacity is 1 and the scale 1.
  - Add `an open that a close interrupts gives nothing back`: `setOpen(true)`, `freezeAt(menu, 0.5)`,
    `setOpen(false)`, `await settle(menu)`: two kept frames, the opacity 0 and the scale 0.8, and `onExited` called
    once.
  - No other test is edited. `opens from 0.8 and transparent, not at its final size, and settles whole with nothing left inline`
    and the three tests of Step 2 of the template keep passing as they are.
- [ ] **Step 2: Run** `cd packages/core && CORE_BROWSERS=chromium npx vitest run --project browser src/lib/dom/menu-motion.browser.spec.ts`:
      FAIL on the edited test (two kept frames are found where none is expected) and on
      `an open keeps its end until the whole change has ended, then holds nothing` (the opacity is released when its
      own motion ends). Write in the report which of the two others already pass.
- [ ] **Step 3: The controller.** In `setOpen`: remove `releases`, the `giveBack()` before the plays, the `atEnd`
      constant and the two `atEnd` options, and their comment. In the `finished.then`, after the guards that are
      there (`current !== change`, `result !== 'finished' || destroyed`): `if (open) giveBack(); else onExited?.();`.
      One comment above it says why: the open kept its end over the closed frame, and an open menu at rest holds
      nothing. `writeFrame`, `giveBack`, the reduced branch and `destroy` do not change.
- [ ] **Step 4: Run** the browser spec in Chromium, then in Firefox and WebKit (`CORE_BROWSERS=<engine>`, in series):
      PASS; `npx tsc --noEmit -p tsconfig.spec.json` in `packages/core`: no new error.
- [ ] **Step 5: Commit** `fix(core): menu-motion gives its properties back at the end of an open`.

### Task 43/54: the other callers, then C3, C4 and C5 (spec §6.3, §7.2) — group E, after 25/54 to 42/54

Implementer: Haiku, effort `high`, for Steps 1 and 2. The orchestrator runs Steps 3 to 6. Review: none (final review).

**Files:**

- Modify, only where a file writes inline a property it also gives to `animateStyle`: the files
  `grep -rl animateStyle apps/doc/src` lists that call it (`components/theme/Collapsible.tsx`,
  `components/motion/scenes/springs.ts`, `components/motion/root/previews.ts`, the four
  `examples/<framework>/motion-animate-player.*`; M2)

- [ ] **Step 1: Read each file** for an inline write or read of an animated property; apply R-a to R-e; the four examples stay
      the same call in the four frameworks. Report each file as "changed" or "nothing to change", with the line.
- [ ] **Step 2: Check** `cd apps/doc && node --test tests/motion-examples.test.mjs`: PASS.
      **Commit** `refactor(doc): the docs' animateStyle callers clear what they keep through animateStyle`.
- [ ] **Step 3 (orchestrator): C1 and C2** in the three engines: the eighteen browser specs of `packages/core`, one file at a
      time, engines in series; then core's unit project.
- [ ] **Step 4 (orchestrator): C3.** `packages/ui-react` `npx vitest run`; `cd packages/ui-angular && npx jest -c jest.config.cjs`;
      `ui-svelte`'s Vitest and `npx nx typecheck ui-svelte`. All **unedited** (`git diff --stat` on the three packages'
      tests is empty). A failure is a finding: it goes to the controller's task, never to the adapter's test.
- [ ] **Step 5 (orchestrator): C4.** Build the doc; `node --test tests/<file>` one at a time: `animation`, `components-box`,
      `pages`, `recipes`, `motion` (`.browser.test.mjs`).
- [ ] **Step 6 (orchestrator): C5.** Start the doc site; with Playwright, on `/motion/fixtures/components` (and each
      component's own page when the fixture does not hold it), each of the eighteen components opened, closed, interrupted
      half-way and resized, at 1280 and 375 px, in light, in dark and with reduced motion. The FAB, the navigation rail
      item and the search are also mounted collapsed and then opened, in the React, Angular and Svelte examples (R-g;
      spec §12, ruling 24). Diff each controller against the
      baseline (`git show <base>:packages/core/src/lib/dom/<name>.ts`) and read every conditional branch. Screenshots go in
      the step's report; every defect is a fix task for the controller's implementer.

---

## Group F: beside C, D and E

### Task 44/54: what the budget audit restores (spec §3.12, §10 question 3) — group F, after gate 1/2

Written at gate 1/2 (M10) from the audit (`docs/superpowers/reports/2026-12-01-motion-budget-audit.md`, rows 2 and 3, and its
review notes) and the maintainer's answer of 2026-12-01 ("restore every behaviour that was given up; leave a structure that
also has a reason of design"). The designer's rulings 8 to 10 (end of plan; spec §12) settle the three open points; the
parts below apply them. Four parts, in three lanes: **[1/4 → 2/4]** after group B, **3/4** after group B and before Task
53/54, **4/4** from gate 1/2. Every other row of the audit is left as the audit proposes. The weight each part adds is
measured and named in its commit, and judged by nobody.

| Part | Restores                                                                            | Source                                      | Waits for                              |
| ---- | ----------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------- |
| 1/4  | An invalid motion definition is refused in every build                              | Audit row 2, `aaf1be07`; ruling 8           | Group B (`define-motion.ts`)           |
| 2/4  | A value, a gesture and a sequence are refused the same way                          | Ruling 8 (the rule copied "as a motion is") | Part 1/4 and its fix round             |
| 3/4  | The runtime `motionManifest` carries `triggers`, `claimLevels`, `spatialProperties` | Audit row 3, `026c03c0`; ruling 9           | Group B (`keyframes.ts`); before 53/54 |
| 4/4  | Development reports a lazy entry of the old bindings that did not load              | The audit's review note; ruling 10          | Nothing                                |

#### Part 1/4: an invalid motion definition is refused in every build (audit row 2; ruling 8) — after 16/54

Implementer: Haiku, effort `high`. Review: Sonnet. **Order (ruling 14, (3b)): right after the fix round of Task 15/54,
not behind groups C to E.** Until it lands an inline spec is unchecked in a production build, in every field, and no
field gets a fallback of its own meanwhile; nothing of the package is published before it.

**Files:**

- Modify: `packages/motion/src/define-motion.ts` **[shared]**, `src/define-motion.spec.ts`, `src/read-motion.ts` (its TSDoc
  only), `scripts/package-exports.test.mjs` **[shared]**, `scripts/plain-page.test.mjs`, `packages/motion/README.md`
  **[shared]** (the sentences near "A form an API does not take is refused by the validator" and "A page has no
  `process`"), `apps/doc/src/pages/motion/_presets.astro` (the "production build trusts the definition" item),
  `apps/doc/src/pages/motion/_troubleshooting.astro` (section `development-checks`);
  `apps/doc/src/data/motion-api.json` **[shared]** only if `node scripts/motion-api.mjs --check` says it is stale

**Interfaces:**

- Produces (`define-motion.ts`): `checkSpec(spec: unknown): void` runs `validateVerblessSpec` or the manifest's validator
  **in every build** and throws the `TypeError` it throws today (`Invalid motion spec: <path>: <code>; …`, unchanged). It no
  longer reads `__MOTION_CHECKS__`. `validateMotionSpec`, `defineMotion` and the inline read of `readMotion` follow, with no
  change of their own; so do the steps of a sequence, which go through `validateMotionSpec`.
- The rule, for every TSDoc and doc sentence this part rewrites: **a definition is refused the same way in every build; what
  development adds is reports** (`console.error` or `console.warn`: a misspelt name, a skipped field, a reserved kind). No
  other `__MOTION_CHECKS__` site changes: each of them reports, none refuses.
- The whole validator comes back, not a subset: one grammar has one validator.
- An inline spec is validated at each read, as development does today; nothing is cached by identity. Its cost is measured
  by Task 52/54 (one line of its report), with no threshold.

- [ ] **Step 1: Write the failing tests.** `define-motion.spec.ts`: the test "does not validate in production and returns
      the frozen canonical copy" becomes `a production build refuses an invalid spec as development does` (with
      `NODE_ENV` set to `production` as the test sets it today: a spec with a verb and an unknown frame field throws
      `TypeError` with its path and code; a spec without a verb and with `keyframes: []` throws `/spec/keyframes: empty`; a
      valid spec still returns the one canonical frozen copy); add
      `defineMotion registers nothing when its spec is refused in production` (`definedMotions()` is unchanged after the
      throw). `package-exports.test.mjs`:
      `the built package refuses an invalid definition when NODE_ENV is production, from ESM and CommonJS` (`dist/index.js`
      and its CommonJS twin; the environment is set around the call and restored). `plain-page.test.mjs`: the page's script
      also defines an invalid motion inside a `try` and stores the caught message on `window`; the test asserts a
      `TypeError` message that starts with `Invalid motion spec:`, in each engine it runs.
- [ ] **Step 2: Run** `npx vitest run --project unit src/define-motion.spec.ts`: FAIL (nothing throws in production). The
      two `scripts/` tests need a `dist/`: they are the orchestrator's, after its build.
- [ ] **Step 3: Implement**: remove the guard of `checkSpec`; rewrite the TSDoc of `checkSpec`, `validateMotionSpec`,
      `defineMotion` and `readMotion` ("validated in development only", "a production build trusts the definition" go). The
      docs: the README says that a spec is validated in every build and that a plain page lacks only the reports;
      `_presets.astro` and `_troubleshooting.astro` say the same (the development checks are the reports, not the
      validation). No page tells a reader to "check in development first" for a definition any more.
- [ ] **Step 4: Run**: the unit file PASS; `npx tsc --noEmit -p tsconfig.spec.json`: no new error;
      `grep -rn "trusts the definition\|validated in development only" packages/motion/src packages/motion/README.md`: only
      the lines Part 2/4 owns (values, gestures, sequences); `cd apps/doc && node scripts/motion-api.mjs --check`, and
      regenerate if stale.
- [ ] **Step 5: Commit** `fix(motion): an invalid motion definition is refused in every build`. The orchestrator then
      builds, runs the two `scripts/` tests and `node scripts/size-report.mjs`, and commits the report naming the entries
      that moved (the main entry and `presets` gain the validator: about 1 kB each when `aaf1be07` removed it).

#### Fix round of Task 44/54, part 1/4: an invalid inline spec is unread, not thrown (spec §3.2; ruling 16) — after part 1/4, before part 2/4

Asked by the review of part 1/4 (`f80da032`). The decision is the designer's (spec §12, ruling 16); the implementer
adds no rule of its own. **It supersedes one clause of part 1/4**: "the inline read of `readMotion` follow[s]" the
throw of `checkSpec`. The rule, for every TSDoc and doc sentence of this round: **a definition throws, in every build;
a motion given to be played never does: an invalid inline spec is an unread motion, in every build, and development
reports it.** One part, one lane.

Implementer: Haiku, effort `high`. Review: Sonnet.

**What does not change:** `validateVerblessSpec` and the manifest's validator (no rule added or removed); that
`defineMotion` and `validateMotionSpec` throw in every build, and their tests of part 1/4 but the two message
assertions named below; `readingOf`, `readSources`, `play`, `playWhenDefined`, `bindAttachment` and `bindPending`
(they already handle an unread motion, and still rethrow or report what a trigger's `watch` throws); the
`RangeError`s of `animateStyle`, `springEasing` and `cssTiming`; `repeatOf` (no fallback); the old entry points
(`motion()`, `bind.ts`); part 2/4, which stands as written.

**Files:**

- Modify: `packages/motion/src/define-motion.ts` **[shared]**, `src/define-motion.spec.ts`, `src/read-motion.ts`,
  `src/verbless.spec.ts`, `src/attachment.ts` **[shared]** (`reportUnread` only; Task 45/54 writes it too, after this
  round), `src/attach.browser.spec.ts`, `src/attach-play.browser.spec.ts`, `src/attach.cold.browser.spec.ts`,
  `scripts/package-exports.test.mjs` **[shared]**, `scripts/plain-page.test.mjs` and the page it loads under
  `scripts/pages/`, `packages/ui-react/src/tests/Motion.triggers.spec.tsx`, `packages/motion/README.md` **[shared]**,
  `apps/doc/src/pages/motion/_presets.astro`, `apps/doc/src/pages/motion/_troubleshooting.astro`,
  `apps/doc/src/lib/motion-glossary.ts`; `apps/doc/src/data/motion-api.json` **[shared]** only if
  `node scripts/motion-api.mjs --check` says it is stale
- Angular and Svelte: one case in `packages/ui-angular/src/lib/motion/motion.spec.ts` and
  `packages/ui-svelte/src/lib/motion/motion.spec.ts` if the adapter has a door that gives an inline spec to
  `attach`; if it has none, report it and add nothing
- Create: none.

**Interfaces:**

- Produces (`define-motion.ts`): `specIssuesOf(spec: unknown): readonly string[]`, the issues of a spec of either
  shape as `path: code`, empty when it is valid; it returns for any value and never throws. `checkSpec` throws from
  it. `defineMotion` names its motion: `Invalid motion spec "<name>": <issues>`; `validateMotionSpec` keeps
  `Invalid motion spec: <issues>` and gains no parameter. One function builds both messages.
- Produces (`read-motion.ts`): `UnreadMotion.reason` gains `'invalid'`, and `UnreadMotion` gains
  `readonly issues?: readonly string[]`, present for that reason only. `readMotion` never throws: a value that is
  neither a string nor an object is unread with the issue `/spec: type`; an inline spec with issues is
  `{ key: 'invalid:' + issues.join('; '), frames: null, reason: 'invalid', issues }`, frozen, with no `name`;
  `canonicalOf` is called for a valid spec only. A name and a `MotionRef` are read as today. Its TSDoc: "An inline
  spec is validated in every build and kept nowhere; an invalid one is unread, with its issues, and is never thrown."
- Produces (`attachment.ts`): `reportUnread` says, for `'invalid'`,
  `[@udixio/motion] a motion spec gives <trigger> nothing to play: it is invalid (<issues>).`, through `reportOnce`
  as the other reasons are (`console.warn`, once per element, trigger and key, development only). No other line of
  the file changes: every reader of a reading already tests `frames === null`.
- Consumes, later: Task 23/54 (`animateStyle` given a motion) and Task 45/54 read the same `UnreadMotion`; they add
  no case for `'invalid'` beyond "plays nothing, reported once".

- [ ] **Step 1: Write the failing tests.**
  - `verbless.spec.ts`: `an invalid inline spec is unread with the reason invalid, and its issues`
    (`{ keyframes: [] }` gives `frames: null`, `reason: 'invalid'`, `issues: ['/spec/keyframes: empty']`,
    `key: 'invalid:/spec/keyframes: empty'` and no `name`; `{ verb: 'nonsense', keyframes: { scale: 1.1 } }` and
    `{ keyframes: { x: 8 }, timing: { stiffness: 0, dampingRatio: 1 } }` are unread the same way, the second with
    `/spec/timing: invalid_value`); `readMotion never throws: a value that is not a motion is unread` (`null`,
    `undefined`, `3`, `[]`, each cast to the parameter's type); `a production build reads an invalid inline spec as
development does` (`NODE_ENV` set to `production` and restored, as `define-motion.spec.ts` does: the same
    reading, and a valid inline spec is still read).
  - `define-motion.spec.ts`: `defineMotion names the motion it refuses`
    (`Invalid motion spec "named-refusal": /spec/keyframes: empty`); `validateMotionSpec` keeps
    `Invalid motion spec: /spec/keyframes: empty`; `specIssuesOf returns the issues of either shape and never
throws`. The assertions of part 1/4 on `defineMotion`'s message take the name.
  - `attach.browser.spec.ts`: the test "update is atomic: a value that is not a motion throws before any trigger
    changes" becomes `an invalid inline spec attaches nothing and does not throw: the other triggers of the update
change` (same description: nothing throws, `attach-ping` is bound to `attach-slide`, `attach-toggle` has no
    binding); add `an invalid inline spec leaves its trigger at rest in every build, and development reports it
once` (with `{ development: false }`: no throw, `getAnimations()` empty, computed style unchanged,
    `console.warn` and `console.error` not called; with `{ development: true }`: one `console.warn` that contains
    `it is invalid (/spec/keyframes: empty)`, and still one after a second `update` with a new object of the same
    content); add `an invalid inline spec given to presence releases it as a motion with no keyframes does` (the
    assertions of the existing case on `attach-reflow`). The case that guards what still throws, a trigger whose
    `watch` throws (line 621 today), passes unedited.
  - `attach-play.browser.spec.ts`: `play of an invalid inline spec returns a cancelled handle, writes nothing and
reports once`.
  - `attach.cold.browser.spec.ts`: `an invalid inline spec attached before the engine lands binds the other
triggers, and no error is logged` (today `bindPending` catches the throw and calls `console.error`); the same
    for a `play` of an invalid inline spec asked before the engine lands: its handle ends cancelled.
  - **A production build.** `scripts/plain-page.test.mjs` (the built package on a page with no `process`, so the
    checks are off): the page's script also attaches an element with `{ hover: { keyframes: [] }, … }` beside a
    valid trigger, inside a `try`, and stores on `window` whether it threw; the test asserts, in each engine it
    runs, that it did not throw, that the page logged no console message, that the element has no animation and
    that the valid trigger is bound. Its assertion of part 1/4 on the definition's message takes the name.
    `scripts/package-exports.test.mjs`: `the built package reads an invalid inline spec as unread when NODE_ENV is
production, from ESM and CommonJS` (`readMotion` of `@udixio/motion/engine`: `reason: 'invalid'`, no throw);
    the message of the test of part 1/4 takes the name.
  - `Motion.triggers.spec.tsx` (jsdom, M9): `an invalid inline spec leaves the tree mounted` (a trigger prop given
    `{ keyframes: [] }`: the child is in the document after the effects, and one report across two renders).
- [ ] **Step 2: Run** `npx vitest run --project unit src/verbless.spec.ts src/define-motion.spec.ts`, the three
      browser files in Chromium, one at a time, and the React file: the new cases FAIL (a `TypeError`), but the
      `watch` case, which guards the fix. The two `scripts/` tests need a `dist/`: they are the orchestrator's.
- [ ] **Step 3: Implement**, in the order of **Interfaces**. Then the docs, on the rule above:
  - `README.md`: where it says that a spec is validated in every build, the two doors: a definition throws; a
    spec given inline to `attach`, to `play` or to an adapter plays nothing, in every build, and development
    reports its issues.
  - `_troubleshooting.astro`, section `development-checks`: "an invalid spec throws in every build" becomes "an
    invalid definition throws in every build, and an invalid spec given inline plays nothing in every build".
  - `_presets.astro` (line 148 today): "development refuses a frame that sets both" becomes "a frame that sets
    both is refused, in every build".
  - `motion-glossary.ts`, entry `development-checks`: the definition starts from the reports and ends on the
    refusal: "The console reports that are made while you develop, such as an unknown name, an exit that keeps
    focus with nowhere to send it, and a `--udx-motion` that names a motion of another kind; in HTML, also a second
    motion of a kind the element already holds. They run where `process.env.NODE_ENV` is not `production`, and
    always in the `development` build that a bundler picks in development mode. A page without a bundler has them
    off: `connectMotion({ development: true })` turns them on. They are reports only: an invalid definition throws
    in every build, and an invalid spec given inline plays nothing in every build." Its aliases lose
    `'development refuses'`: development refuses nothing a production build accepts.
- [ ] **Step 4: Run**: the unit files, the three browser files in Chromium and the React file PASS;
      `npx tsc --noEmit -p tsconfig.spec.json`: no new error;
      `grep -rn "development refuses\|spec throws in every build" packages/motion/README.md apps/doc/src`: nothing;
      `cd apps/doc && node scripts/motion-api.mjs --check`, and regenerate if stale (nothing type-checks `apps/doc`:
      read the three pages in the browser, light and dark).
- [ ] **Step 5: Commit** `fix(motion): an invalid inline spec is unread, not thrown`.
- [ ] **Step 6 (orchestrator):** build; the two `scripts/` tests; the three browser files in the three engines, one
      at a time; `node scripts/size-report.mjs`, and the report names the entries that moved (`engine`, for the
      sentence of `reportUnread`; the main entry, for the name in the message). Then part 2/4.

#### Part 2/4: a value, a gesture and a sequence are refused in every build (ruling 8) — after part 1/4 and its fix round

Implementer: Haiku, effort `high`. Review: none (final review): the same change, three times.

**Files:**

- Modify: `packages/motion/src/value.ts`, `src/value.spec.ts`, `src/gesture.ts`, `src/gesture.spec.ts`, `src/sequence.ts`,
  `src/sequence.spec.ts`, `packages/motion/README.md` **[shared]** ("A sequence is validated in development only, as a
  motion is" and "A gesture's spec is validated in development only, as a motion is"),
  `apps/doc/src/pages/motion/_gestures.astro`, `_sequences.astro`, `limits.astro` (its two items on the validator)

**Interfaces:**

- Produces: `validateValueSpec`, `validateGestureSpec` and the canonical copy of a sequence (`canonicalOf` in
  `sequence.ts`) throw their `TypeError` in every build, messages unchanged (`Invalid value spec: …`,
  `Invalid gesture spec: …`, `Invalid sequence spec: …`). These three were written after `aaf1be07` on its rule ("as a
  motion is"): they follow it back. Their names were always checked and still are.

- [ ] **Step 1: Write the failing tests.** `value.spec.ts` and `gesture.spec.ts`: "does not check the spec in production,
      and still names the …" becomes `a production build refuses an invalid spec, and still checks the name` (the same
      invalid spec the test passes today now throws its `TypeError`). `sequence.spec.ts`: add
      `a production build refuses an invalid sequence` (a step whose name is not kebab-case, with `NODE_ENV` set to
      `production` and restored).
- [ ] **Step 2: Run** `npx vitest run --project unit src/value.spec.ts src/gesture.spec.ts src/sequence.spec.ts`: FAIL.
- [ ] **Step 3: Implement**: remove the three guards and rewrite their TSDoc; the README and the three pages state the
      rule of Part 1/4 (`limits.astro` loses both items: neither is a limit any more).
- [ ] **Step 4: Run**: PASS; `tsc`: no new error;
      `grep -rn "development only\|trusts" packages/motion/src packages/motion/README.md apps/doc/src/pages/motion` finds no
      sentence about a definition's validation.
- [ ] **Step 5: Commit** `fix(motion): a value, a gesture and a sequence are refused in every build`; the orchestrator's
      size report names `value`, `gesture` and `sequence`.

#### Part 3/4: the runtime manifest carries the facts of the new model (audit row 3; ruling 9) — after 16/54, before 53/54

Implementer: Haiku, effort `high`. Review: Sonnet (it moves two tables between modules).

**Files:**

- Create: `packages/motion/src/spatial-properties.ts`
- Modify: `packages/motion/src/built-in-triggers.ts`, `src/trigger.ts`, `src/keyframes.ts` **[shared]**,
  `src/manifest.ts` **[shared]**, `src/manifest.spec.ts`, `scripts/generate-motion-manifest.mjs`,
  `motion-manifest.json` **[shared]** (regenerated), `scripts/package-exports.test.mjs` **[shared]**,
  `packages/mcp/src/bundled/` (regenerated with `packages/mcp/scripts/snapshot.ts`)

**Interfaces:**

- **Where the tables live (ruling 9).** `NAME_PATTERN` stays in `manifest.ts`. The data moves below the manifest, into
  modules with no runtime import, and the modules that owned it re-export it, so no import path and no public export
  changes:
  - `built-in-triggers.ts` gains `export type TriggerContract = 'event' | 'state' | 'driver'`, the interface
    `TriggerFacts` (as it is in `trigger.ts`, its `contract` typed `TriggerContract`) and the table `BUILT_IN_FACTS`, moved
    as they are. Its one import is `import type { ReducedForm } from './reduced-form.js'`, erased at build; its header
    says "no runtime import". `trigger.ts` keeps `export { BUILT_IN_FACTS, type TriggerFacts } from './built-in-triggers.js'`
    and imports them for its own use.
  - `spatial-properties.ts` (no import) holds `SPATIAL_PROPERTIES` with the three helpers only it uses (`SIDES`,
    `LOGICAL_SIDES`, `boxLonghands`), moved as they are. `keyframes.ts` keeps
    `export { SPATIAL_PROPERTIES } from './spatial-properties.js'`.
- Produces (`manifest.ts`): `motionManifest` gains, after `reserved`, the three fields in the shape the JSON has today:
  `triggers: { name, contract, level, options, reduced }[]` in the order of `BUILT_IN_TRIGGERS` (`manual` and `module` are
  not in it), `claimLevels` (a copy of `CLAIM_LEVELS`) and `spatialProperties` (a list, in the set's order). Each is a
  **copy**: `freezeDeep` freezes what the manifest holds, never a table another module owns. `manifest.ts` imports
  `built-in-triggers.ts` and `spatial-properties.ts` and nothing else new: neither `trigger.ts` nor `keyframes.ts`.
- Produces (`generate-motion-manifest.mjs`): the three fields are written from `motionManifest` (the spread already there);
  the generator no longer imports `trigger.ts` or `keyframes.ts`, and compiles the two leaf modules `manifest.ts` now
  imports. In the JSON the three keys move up beside the manifest's own; their content is unchanged, and version 1 stays.

- [ ] **Step 1: Write the failing tests.** `manifest.spec.ts`, in "the manifest of the new model":
      `the runtime manifest lists the triggers, the claim levels and the spatial properties as the JSON does`
      (`motionManifest.triggers`, `.claimLevels` and `.spatialProperties` each `toEqual` the JSON's);
      `the runtime manifest holds frozen copies: the tables it reads are not frozen by it` (`motionManifest.claimLevels` is
      frozen and is not `CLAIM_LEVELS`; `motionManifest.triggers[0].options` is not the `options` of `BUILT_IN_FACTS`). The
      three existing tests of that block stay unedited. `package-exports.test.mjs`:
      `the manifest entry loads neither the trigger registry nor the keyframe reader` (no file of
      `closureOf(dist, 'manifest.js')` contains the messages `Trigger name` of `assertTriggerName` or
      `is already defined`, which only the registries hold).
- [ ] **Step 2: Run** `npx vitest run --project unit src/manifest.spec.ts`: FAIL (the fields are undefined).
- [ ] **Step 3: Implement** in this order: the two moves with their re-exports (run `src/trigger.spec.ts`,
      `src/keyframes.spec.ts`, `src/timing-plan.spec.ts` and `src/engine-entry.spec.ts`: PASS, unedited, which proves the
      move); the three fields; the generator; then `node scripts/generate-motion-manifest.mjs` and the MCP snapshot.
- [ ] **Step 4: Run**: `manifest.spec.ts` PASS; `node scripts/generate-motion-manifest.mjs --check`: exit 0;
      `git diff --stat -- motion-manifest.json` shows moved lines only (the same count added and removed);
      `npx tsc --noEmit -p tsconfig.spec.json`: no new error; the build prints no circular-dependency warning that names
      `manifest` (the orchestrator's build, with the `package-exports` test).
- [ ] **Step 5: Commit** `refactor(motion): the runtime manifest carries the triggers, the claim levels and the spatial properties`.
      The orchestrator's size report names `manifest`, `layout` and `continuous` (the chunk they share grows by the three
      fields). Task 53/54 then adds its own fields to this `manifest.ts`.

#### Part 4/4: development reports a lazy entry of the old bindings that did not load (the audit's review note; ruling 10) — from gate 1/2

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/load-report.ts`, `src/load-report.spec.ts`,
  `src/bind-load-failure.cold.browser.spec.ts`
- Modify: `packages/motion/src/bind.ts` (the three sites that swallow a failed load: the two `loadText()` calls, the
  `loadLayoutEngine()` of the layout binding, the `loadContinuous()` of `createContinuousBinding`),
  `packages/motion/README.md` **[shared]** (one sentence in each of the three sections: text, layout, scrub and loop)

**Interfaces:**

- Produces (`load-report.ts`, no import of the loaders):

  ```ts
  /** A lazy entry the old bindings load on first use. */
  export type LazyEntry = 'text' | 'continuous' | 'layout';
  /** Warns, once per entry and page, that a lazy entry did not load, with what its motions do meanwhile. */
  export function reportLoadFailure(entry: LazyEntry, error: unknown): void;
  ```

  It calls `console.warn(message, error)`, as `attach.ts` does for the engine, with these sentences verbatim:
  - `[@udixio/motion] The text entry did not load: a split motion plays its element whole, and the next bind tries again.`
  - `[@udixio/motion] The continuous entry did not load: a scrub or a loop stays in its stylesheet state, and the next bind tries again.`
  - `[@udixio/motion] The layout entry did not load: a layout motion is not followed, and the next bind tries again.`

- Consumes: the mode `motion()` already computes (`options.development ?? __MOTION_CHECKS__`), handed to the three sites;
  `bind.ts` calls the report only when it is on, as it calls `reportTaken`. Production says nothing.
- **What does not change**: what the element does (a text plays whole, a scrub or a loop keeps its stylesheet state, a
  layout is not followed), the retry at the next bind, and an exit asked **while** the text entry loads, which plays
  whole so that a removal is never delayed: that is the wait of a lazy entry (step 3/8 spec, §6.6 (b)), not a failure, and
  is not reported. The reports of `attach.ts` and `connect.ts` keep their wording, which their tests pin.

- [ ] **Step 1: Write the failing tests.** `load-report.spec.ts` (unit, a spy on `console.warn` only):
      `each entry is reported with its sentence and the error`; `an entry is reported once, however often it fails`;
      `two entries are reported apart`. `bind-load-failure.cold.browser.spec.ts`, written as
      `feature-loader.cold-drivers.browser.spec.ts` is (the file imports none of the three entries; a load fails through
      `watchLoads(pattern, 'all')` of `src/test-utils/module-loads.ts`, the network, never through a mock of
      `feature-loader.js`): `a split entry whose text entry does not load plays whole, and development says so once` (two
      elements bound: one warning; the element ends at `opacity: 1` with no `[data-udx-split]`);
      `a scrub whose continuous entry does not load stays in its stylesheet state, and development says so`;
      `a layout motion whose layout entry does not load is not followed, and development says so`;
      `production says nothing` (the same three binds with `{ development: false }`: no warning);
      `a later bind loads the entry once the network is back` (`restoreLoads`, then a bind: the motion plays).
- [ ] **Step 2: Run** `npx vitest run --project unit src/load-report.spec.ts` and
      `MOTION_BROWSERS=chromium npx vitest run --project browser src/bind-load-failure.cold.browser.spec.ts`: FAIL (no
      module; no warning).
- [ ] **Step 3: Implement** the module and the three sites; write the three README sentences (what the element does when
      its entry does not load, and that development says so). `split-load-failure.browser.spec.ts` stays unedited.
- [ ] **Step 4: Run**: both PASS; `src/split-load-failure.browser.spec.ts` in Chromium: PASS; `tsc`: no new error.
- [ ] **Step 5: Commit** `feat(motion): development reports a text, continuous or layout entry that did not load`.

### Task 45/54: the new entry points refuse a `disappear` motion (spec §3.7) — group F, after 13/54

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/attach.ts` or `attachment.ts` (where an `UnreadMotion` is handled), `src/connect.ts` or
  `html-triggers`' module, `src/attach.browser.spec.ts`, `src/connect-triggers.browser.spec.ts`;
  `packages/ui-react/src/tests/Motion.triggers.spec.tsx` (one case added)

**Interfaces:**

- Consumes: `UnreadMotion.reason: 'disappear'` (13/54).
- Produces: `attach`, the new attributes of `connectMotion` and React's trigger props leave the element at rest and report
  once per motion, with the sentence of spec §3.7 verbatim; the `exit` slot of `presence` refuses it too. The old entry points
  (`motion()`, `data-motion`, `name`, `udxMotion`, Svelte's `motion('…')`) are untouched.

- [ ] **Step 1: Write the failing tests** (D1): a `disappear` motion given to `attach` (as `presence` and as
      `presence: { exit }`) and to `data-motion-presence`: the element stays at rest (`getAnimations()` empty, computed style
      unchanged), one report; the same motion on `data-motion` still plays its exit. React, on jsdom (M9): the element is
      unwritten and the report is made once across two renders.
- [ ] **Step 2: Run** the two browser files in Chromium and the React file: FAIL. **Step 3: Implement.** **Step 4: Run**: PASS; `tsc`.
- [ ] **Step 5: Commit** `feat(motion): the new entry points leave a disappear motion at rest and say how to write it`.

### Task 46/54: the layout reads a percentage, and warns on `transform` (spec §3.8) — group F, after 13/54

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/flip.ts`, `src/flip.spec.ts`, `src/layout/plan.ts` and `src/layout/measure.ts` (the three
  calls, M7), `src/layout.ts`, `src/layout.browser.spec.ts`; for the warning (ruling 3), after Task 21/54:
  `src/claims/reports.ts` and `src/claims/registry.ts` **[shared]**

**Interfaces:**

- Produces: `parseOwnTransform(translate: string, scale: string, box: { width: number; height: number }): OwnTransform`; a
  percentage resolves against the border box's width (first value) or height (second), measured in the read that calls it.
- Produces: one development warning per element when a play of the new model writes `transform` on an element that has a
  layout binding, with the sentence of spec §3.8 verbatim. **Ruling 3**: the play checks, not the layout. The report is one
  function of `claims/reports.ts`, called from `claims/registry.ts` when the frames given to `hold`, `play` or `drive`
  write the channel `transform` (`external`, the legacy door, is not checked); it asks
  `layoutEngine()?.hasLayout(element)` (`layout-loader.ts`, the door `isFlying` already uses).
- Produces (`layout.ts`): `export function hasLayout(element: HTMLElement): boolean` (the element has a layout binding:
  `trackLayout` follows it). The layout modules do not read the claims; nothing is reported while the layout engine is not
  loaded.

- [ ] **Step 1: Write the failing tests** U8 (`50% 10px` on 200 by 100 is 100 and 10; `0 -100%` is 0 and −100; pixels
      unchanged), Y1 (a flight of an element whose rest is `translate: -50% 0` starts where the element is, within 1 px, and
      ends at its rest), Y2 (one warning per element).
- [ ] **Step 2: Run** `npx vitest run --project unit src/flip.spec.ts` and `src/layout.browser.spec.ts` in Chromium: FAIL.
- [ ] **Step 3: Implement** U8 and Y1, and commit them: they do not wait. **Y2 is a [shared] step**: rebase on a
      `feat/anime` that holds Task 21/54 (group C is alone on `claims/`), then implement it as ruling 3 says.
      **Step 4: Run**: PASS; `tsc`; R3 (the line caps of `claims/`).
- [ ] **Step 5: Commit** `fix(motion): a layout flight reads a percentage of translate against the element's box`, then
      `feat(motion): development warns when a motion writes transform on an element with a layout`.

### Task 47/54: the facts written by hand (spec §8.1, §7.4 D2) — group F, after 13/54

Implementer: Haiku, effort `high`. Review: none (final review; the wording of a sentence the spec does not give goes to the
designer).

**Files:**

- Modify: `apps/doc/src/lib/motion-glossary.ts` **[shared]**, `apps/doc/src/components/motion/MotionOptions.astro`,
  `packages/motion/README.md` **[shared]**, `docs/component-authoring.md`
- Create: `apps/doc/tests/motion-no-disappear.test.mjs` (D2, a node test)

- [ ] **Step 1: Write the failing test** D2: no source that teaches names `disappear`: the pages and components of
      `apps/doc/src`, its examples, the glossary, `packages/motion/README.md`; the allow-list is the generated files of spec
      §3.7 (`motion-api.json`, `motion-manifest.json`, the MCP's bundled copy) and, until Tasks 50/54 and 51/54 land, the
      pages those tasks rewrite, **named one by one in the test** so that each removal shrinks the list. Run
      `node --test tests/motion-no-disappear.test.mjs`: FAIL.
- [ ] **Step 2: Write** the Glossary (`channel`, `kept frame`; the new words split, bridge, free spring, end frame; `verb`
      lists six and says an exit is `presence: { exit }`), the README (the complete spec, the two-axis rule,
      `animateStyle`'s options, "kept" not "written inline", the cost of a hold now covering `animateStyle` and corrected by
      F 2/5 (spec §4.6, point 6: a kept frame of `translate`, `scale`, `rotate` or `opacity` keeps its element on a compositor
      layer in Chromium until it is removed; no sentence says a hold is free), the sentence on the main thread as spec §8.1
      gives it, confirmed by F 1/5), `MotionOptions.astro` (its `disappear` block goes; the sentence on the
      timing of an exit stays under the presence options), `docs/component-authoring.md` (R-a to R-f as the way a controller
      sets and clears what it animates).
- [ ] **Step 3: Run** D2 (PASS for the files of this task), `node --test tests/motion-page-claims.browser.test.mjs` is the
      orchestrator's. **Commit** `docs(motion): the glossary, the README and the authoring guide say what a kept frame and a split are`.

---

## Group G: the pages, the measures, gate 2/2

### Task 48/54: the compositor cases K1 to K6 (spec §3.10) — group G, after 21/54 and 24/54

Implementer: Haiku, effort `high`. Review: none (the report quotes the readings).

**Files:** Modify `packages/motion/src/compositor.browser.spec.ts`

- [ ] **Step 1: Write the cases**, each after `calibrate()`: K1 (an entry of `rise` by the registry), K2 (the same while a
      hover holds the other axis; and, since its animation is on the main thread, the durations of its `AnimationFrame` events,
      which is where the refreshed bridge costs: spec §4.6, point 7), K3 (a hover transition by the state tween), K5 (one
      hundred frames kept by `animateStyle`, once of `scale` and once of a size: `layerCount()`, `frameTimes()` of one other
      animation and a screenshot, against the page without them, itself measured twice; ruling 6 and spec §4.6, point 6) **record** through `console.info`; K4 (one element held
      by `hover`, at rest for two seconds: no more main-thread animation frames than the same page without the hold, within
      two) and K6 (a state released to rest: `getAnimations()` empty and no layer of its own that it had not before)
      **assert**.
- [ ] **Step 2: Run** in Chromium: K4 and K6 PASS, or the failure is reported with the reading (a defect, to the orchestrator).
- [ ] **Step 3: Commit** `test(motion): what the registry's animations and holds cost the compositor`.

### Task 49/54: `ElementTrace` records from a replay, and the fixture page (spec §8.2) — group G

Implementer: Haiku, effort `max`. Review: none; **the look is the orchestrator's** (Step 6), and a question of visual
direction goes to the designer.

**Files:**

- Modify: `apps/doc/src/components/motion/ElementTrace.tsx`, `apps/doc/tests/motion-trace.browser.test.mjs`
- Create: `apps/doc/src/pages/motion/fixtures/step4.astro` and its React island(s) under `apps/doc/src/components/motion/`,
  `apps/doc/tests/motion-step4.browser.test.mjs`
- Modify: whatever keeps `step3-slice.astro` out of the navigation, the search index and the sitemap (same treatment)

**Interfaces:**

- Produces: `ElementTrace`'s prop `start?: 'interaction' | 'replay'` (`'interaction'` by default: today's behaviour).
- Produces: the five figures of spec §8.2, in its order (two axes; `timingBy`; keyframes with offsets and one `easing`;
  `iterations` and `alternate`; a free spring beside `spring.default.spatial` with two `Slider`s), each with a
  `ReplayButton`, a `ProgressTrace` fed by `ElementTrace`, and the replacement sentence under reduced motion. Udixio
  components and theme tokens only.

- [ ] **Step 1: Write the failing tests.** `motion-trace.browser.test.mjs`: `a trace with start replay records from its replay`.
      `motion-step4.browser.test.mjs` (D3): the page shows five figures; each has a curve after its replay; under reduced
      motion each shows its replacement sentence; in figure 1 the `x` curve does not move at the hover marks; the page is in
      neither the navigation nor the sitemap.
- [ ] **Step 2: Run** (the orchestrator builds the doc; the implementer runs against `astro dev`, one file): FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** both files in Chromium: PASS. Grep the native controls of the files touched.
- [ ] **Step 5: Commit** `feat(doc): the step 4/8 fixture page, five figures with their curves`.
- [ ] **Step 6 (orchestrator): Look**, with Playwright: 1280 and 375 px, light and dark, reduced motion; criticise (spacing,
      the legibility of two traces on one axis, the marks, the sliders at 375 px); findings go back to the implementer.

### Task 50/54: the pages that teach (a): the motion (spec §8.2) — group G

Implementer: Haiku, effort `high`. Review: none (final review; wording questions to the designer).

**Files:**

- Modify: `apps/doc/src/pages/motion/_how-it-works.astro`, `_presence.astro`, `_tokens.astro`, `_svg.astro`,
  `_presets.astro`; the other pages D2 still allows (`_choosing-an-api`, `_accessibility`, `_layout`, `limits`, `roadmap` and
  `data/components/tooltip.overview.mdx`: each names `disappear` today); `apps/doc/tests/motion-no-disappear.test.mjs` (its
  allow-list shrinks)
- Create: the examples under `apps/doc/src/examples/{html,react,angular,svelte}/`

- [ ] **Step 1: Shrink D2's allow-list** to the generated files and the pages of Task 51/54: FAIL.
- [ ] **Step 2: Write**, as the table of spec §8.2 says: "A motion, complete" (`timingBy`, `iterations` and `alternate`,
      `offset` and `easing`, one example each; the `disappear` sample and the three sentences rewritten on
      `presence: { exit }`); "An exit only"; "A spring of your own" beside `SpringTrace` with one more curve and the sentence
      on `linear()`; `trace` under `presence` and `scroll`, `along`, the limit of spec §3.3; `trace` among the presets. Each
      example in HTML and React; Angular and Svelte show "Arrives with step 5/8" where the example needs a trigger of the new
      model (spec §10, question 2: yes).
- [ ] **Step 3: Run** D2 and `node --test tests/motion-examples.test.mjs` (D4): PASS.
      **Commit** `docs(motion): a motion, complete; an exit is presence's exit; a spring of your own; trace`.

### Task 51/54: the pages that teach (b): two axes, `animateStyle`, troubleshooting (spec §8.2) — group G, after 50/54

Implementer: Haiku, effort `high`. Review: none (final review).

**Files:**

- Modify: `apps/doc/src/pages/motion/_hover-press.astro`, `_animate.astro`, `_troubleshooting.astro`,
  `apps/doc/tests/motion-no-disappear.test.mjs` (the allow-list is the generated files only)
- Create: the examples (`animateStyle`'s exist in the four frameworks: it is the same call)

- [ ] **Step 1: Shrink D2's allow-list**: FAIL if a page still names the verb.
- [ ] **Step 2: Write** "Two motions, two axes" with two `ElementTrace` figures; "Animate now": a motion by name, `atEnd`,
      `atOnce`, `events`, what a kept frame is and how to clear it; "My inline style is ignored after `animateStyle`" (the
      kept frame, `null`, `atEnd: 'release'`). No F 4/5 sentence: `TRANSITION_REPORT` is false (spec §4.6).
- [ ] **Step 3: Run** D2 and D4: PASS. **Commit** `docs(motion): two motions on two axes, and what animateStyle keeps`.

### Task 52/54: the measures of spec §7.5 — group G

Implementer: Haiku, effort `high`, writes the script. The orchestrator runs it. Review: none.

**Files:**

- Create: `packages/motion/bench/step4-run.mjs`, `packages/motion/bench/step4-page.html` (written as `step3-run.mjs` and
  `step3-page.html`: a Vite server rooted at the package, the three engines in series)
- Modify: `packages/motion/bench/README.md` (one paragraph)

- [ ] **Step 1:** the script writes `bench/step4-report.json` (ignored, as `step3-report.json`) with: spring sampling (for
      the six token params and three free springs: the median of 1 000 uncached `springEasing` calls, the number of stops,
      the length of the string, the largest gap to the analytic spring); a page of kept frames (the time of 200
      `animateStyle(el, frame, { atOnce: true })` calls on 200 elements, and the number of animations
      `document.getAnimations()` then lists); the split (the script time of entering and of merging, on one element and on
      100 in one task); the check of a definition (ruling 8: the median of 1 000 `readMotion` of an inline spec of two
      keyframes, and of 1 000 `validateMotionSpec` of it).
- [ ] **Step 2: Check** `node --check bench/step4-run.mjs`; **commit** `chore(motion): the step 4/8 measures`.
- [ ] **Step 3 (orchestrator):** run it once, in series, on an idle machine; run the kept-frames measure again on the commit
      before Task 23/54 (a worktree at that commit) for the "before" figure. No threshold.

### Task 53/54: the generated facts (spec §8.1) — group G, after groups C, D and F

Implementer: Haiku, effort `high`. Review: none (the generators' `--check` is the test).

**Files:**

- Modify: `apps/doc/scripts/motion-api.groups.mjs`, `apps/doc/src/data/motion-api.json` (regenerated),
  `packages/motion/src/manifest.ts`, `motion-manifest.json` (regenerated), `packages/mcp/src/bundled/` (regenerated with
  `packages/mcp/scripts/snapshot.ts`), `apps/doc/src/pages/motion/roadmap.astro`, `loading-and-weight.astro`

- [ ] **Step 1:** the new exports in their groups (the spec's new keys, `springEasing`, `easingValue`, `endFrameOf`, the
      exports of `channel-split.ts`, `AnimateStyleOptions`, `press` under the main entry); the manifest gains fields only
      (the spec's new keys, `trace`, the axis properties among the reserved names; version 1 stays).
- [ ] **Step 2: Regenerate and check**: `cd apps/doc && npm run docgen && npm run docgen:check && node scripts/motion-api.mjs --check`;
      `cd packages/motion && node scripts/generate-motion-manifest.mjs --check`; the MCP snapshot.
- [ ] **Step 3:** Roadmap: step 4/8 done and what it covers. Loading and weight: the sentence that a page with a Udixio
      component loads the registry with `@udixio/motion/animate` (the page reads `size-report.json`).
- [ ] **Step 4: Commit** `docs(motion): the API, the manifest and the roadmap after step 4/8`.

#### Follow-up of Task 53/54: the three facts ruled (spec §8.1; §12, ruling 27)

Implementer: Haiku, effort `high`. Review: Sonnet, effort `high` (a field of the manifest is an interface).
`easingValue` goes in no group and no entry; `spec`, `reserved`, `trigger.ts` and the MCP's loader are not touched.

**Files:**

- Modify: `packages/motion/src/manifest-contract.ts` (`verbless`), `packages/motion/src/define-motion.ts`
  (`VERBLESS_KEYS` and `VERBLESS_REDUCED` read it), `packages/motion/src/manifest.ts` (`axisProperties`, copied from
  `axis-names.ts`), `packages/motion/src/manifest.spec.ts`, `packages/motion/README.md`,
  `packages/motion/motion-manifest.json` (regenerated)

- [ ] **Step 1: Write the failing tests**, in `manifest.spec.ts` under "the manifest of the new model", on the public
      entries only: `lists the keys and the reduced forms of a spec without a verb` (the three lists of ruling 27, in
      their order); `a spec without a verb takes each key the manifest lists and no other` (`validateVerblessSpec`
      gives no `unknown_field` for a spec that sets every key of `verbless`, one for a key outside it, and
      `invalid_value` at `/spec/reduced` for a form outside `reducedValues`); `a spec with a verb still refuses
  timingBy` (`validateMotionDocument`, `unknown_field` at `/spec/timingBy`); `lists the four axis properties`
      (equal, field by field, to `AXIS_PROPERTIES` of `@udixio/motion/engine`, and no name of them in `reserved`).
      The test that compares the runtime manifest with the JSON gains the two fields.
- [ ] **Step 2: Implement.** The section of ruling 27 in `motionManifestBase`; `define-motion.ts` builds its two
      lists from it and keeps none of its own; `manifest.ts` adds
      `axisProperties: Object.entries(AXIS_PROPERTIES).map(([axis, property]) => ({ axis, ...property }))` beside
      `spatialProperties`. The README's sentence becomes "An `easing.*` token gives its CSS value; anything else is
      read as a CSS easing."
- [ ] **Step 3: Regenerate and check.** In `packages/motion`: `node scripts/generate-motion-manifest.mjs && node scripts/generate-motion-manifest.mjs --check`;
      `npx vitest run --project unit src/manifest.spec.ts src/manifest-types.spec.ts src/define-motion.spec.ts src/presets.spec.ts`;
      `npx tsc --noEmit -p tsconfig.spec.json`; after a build, `node --test scripts/package-exports.test.mjs` (the
      presets entry still holds no validator, and the value and gesture entries no manifest). In `apps/doc`:
      `npm run docgen && npm run docgen:check && node scripts/motion-api.mjs --check` (the type of `motionManifest`
      is the only thing that can move). In `packages/mcp`: `npx tsx scripts/snapshot.ts` (its copy is not tracked).
      `npm run size` is reported, not judged.
- [ ] **Step 4: Commit** `feat(motion): the manifest lists the spec without a verb and the axis properties`.

### Task 54/54: verification, the weight, the report, the model, gate 2/2 — orchestrator

- [ ] **Step 1: Build** everything (the recipe), then the doc
      (`cd apps/doc && npm run docgen && npm run docgen:check && node scripts/motion-api.mjs --check && npx astro build`).
- [ ] **Step 2: Package suites**, serially: in `packages/motion` `npx vitest run --project unit`,
      `node --test scripts/*.test.mjs`, `npm run size`, `npx tsc --noEmit -p tsconfig.spec.json`, then
      `MOTION_BROWSERS=<engine> npx vitest run --project browser` per engine, in series (a file that fails is re-run alone);
      `compositor.browser.spec.ts` in Chromium. Core: unit, then `CORE_BROWSERS=<engine>` per engine. React, Angular, Svelte
      as Task 43/54 · Step 4.
- [ ] **Step 3: Doc suites**, one file at a time, three engines where the file takes them: `motion-step4`, `motion-trace`,
      `motion-step3-demo`, `motion-step3-react`, `motion`, `motion-page-claims`, `animation`, `pages`, `framework-urls`,
      `components-box`, `recipes`; the node tests `motion-examples`, `motion-no-disappear`, `motion-nav`, `built-site`.
- [ ] **Step 4: Sweeps.** The throwaway-tsconfig sweep of `apps/doc/AGENTS.md`; grep `apps/doc` and the adapters for `press`
      from `@udixio/core` and for every retyped name; `grep -rn "\.style\.[a-zA-Z]* *=" packages/core/src/lib/dom/*.ts` read
      against the "Animated" column of spec §6.2; `git diff --stat <base>..HEAD` on the test files of step 3/8: only the
      three the spec names changed their expectation.
- [ ] **Step 5: The weight.** `node scripts/size-report.mjs`, `npx size-limit --json`, `node scripts/page-weight.mjs`; the
      table of the step 3/8 spec's §6.6 (f): every entry and adapter at the first commit of the step and at its last, with
      the cause of each difference; both reference pages at both commits beside Motion's 34.3 kB and 28.1 kB. No figure is
      called a pass or a failure.
- [ ] **Step 6: Look**, with Playwright, at 1280 and 375 px, in light, in dark and with reduced motion: the fixture page
      (`/motion/fixtures/step4`), the pages of Tasks 50/54 and 51/54, and `/motion/fixtures/components` again after every fix
      since Task 43/54. Criticise before showing.
- [ ] **Step 7: The report**, `docs/superpowers/reports/2026-12-01-motion-step4.md`: gate 1/2 (already there); every
      acceptance case of spec §7 met or not; the five facts and what each decided; K0 to K6, with F 2/5 and K5 page against page and no verdict (ruling 6); the measures of §7.5; the
      weight; the audit and what was restored; the screenshots of C5 and of the fixture; what is left for step 5/8. Commit
      `docs(superpowers): the report of motion step 4/8`.
- [ ] **Step 8: The final review** (Sonnet, effort `high`) of the whole step against the spec and the Review Focus; its
      findings are fix tasks (Haiku) before the gate.
- [ ] **Step 9: The model.** The seven deviations of spec §1.3 are carried into
      `docs/superpowers/specs/2026-11-28-motion-model-design.md`, through the designer (each is a decision the model records
      that changed).
- [ ] **Step 10: Gate 2/2.** The maintainer (in French) looks at the fixture page and at the eighteen components, with the
      report. His findings are fix tasks; the step ends when he accepts it.

---

## Rulings on the plan's questions (the designer, 2026-12-01)

The six questions this plan ended on are ruled in spec §12 and written into the tasks above. None is open.

1. **Where `UnreadMotion.reason: 'disappear'` is written** (M4). **With the reader, Task 13/54** [Design]: the reason is a
   fact of `read-motion.ts` and S5 of group D reads it; group F keeps what the entry points do with it (Task 45/54).
2. **Whether group D may touch `claims/`** (M6). **It does not, and `play` carries both** [Doc] [Hyp]: `atOnce` is `play`
   with `AT_ONCE_PLAN` and a `null` is already released by `play` with `'keep'`; an `auto` size is carried by
   `keyframes.ts` and `player.ts` (Task 22/54). Only if Task 22/54's read shows otherwise: Task 20/54 · Step 6.
3. **Where the `transform` warning lives.** **In the registry** [Design]: the play checks for a layout binding through
   `layoutEngine()`, since one point of entry sees every claim of the new model (Task 46/54 · Y2, after Task 21/54).
4. **Where the settle epsilon lives.** **`scripts/spring-settle.json`, generated into `spring-data.generated.ts`**
   [Design]: the path of every token datum, with nothing asked of Node's TypeScript loader (Task 12/54).
5. **The audit's implementer.** **Opus, effort `medium`, read-only; the restorations go to Haiku** [Doc: `AGENTS.md`]: to
   judge from sixty diffs whether a behaviour was given up is research (Tasks 8/54 and 44/54).
6. **F 2/5 and K5 have no threshold.** **None is set, and a count that grows does not reopen the maintainer's yes**
   [Design]: the figures are reported at the gates, page against page; only a defect a user sees, or a frame-time
   difference larger than the spread between two runs without the holds, goes back to him through the designer (Tasks
   4/54, 10/54 and 48/54).

7. **What `cssTiming` does with a free spring** (asked by Task 11/54's implementer). **It writes the sampled `linear()`**
   [Design]: `springEasing`'s duration and easing, with no probe and no fallback, so a component that moves by a CSS
   transition plays the timing the model accepts; neither a `RangeError` nor a narrower parameter (Task 12/54; until it
   lands, Task 11/54's `RangeError` stands).

8. **Whether a definition is checked in production** (audit row 2, `aaf1be07`). **It is, whole, in every build**
   [Design] [Doc]: "development only" was not a choice of design. The commit is a `perf` that names its two size lines, and
   case U6 of the step 3/8 spec wrote the rule down after it. The rule that holds is: **a refusal is the same in every
   build; development adds reports**. Every other refusal of the package already throws in production (a name, a reserved
   word, a second definition under one name, a trigger's name); the spec was the one refusal a build could switch off, so
   production ran a path development never runs, and an invalid spec there fails later with an error that names nothing, or
   plays wrong. A plain page has no `process` and so never had the check, where there is no TypeScript either. No cheap
   subset: one grammar has one validator, and what a subset leaves unchecked stays undefined. Values, gestures and sequences
   took the rule "as a motion is" and follow it back (Task 44/54, parts 1/4 and 2/4). This ruling supersedes the words "in development" of U6.
9. **Where `BUILT_IN_FACTS` or `NAME_PATTERN` live** (audit row 3, `026c03c0`). **The data moves below the manifest;
   `NAME_PATTERN` stays** [Design] [Doc]: `BUILT_IN_FACTS` and `TriggerFacts` go to `built-in-triggers.ts`, which already
   holds `BUILT_IN_TRIGGERS` and `CLAIM_LEVELS` and has no runtime import, and `SPATIAL_PROPERTIES` goes to a leaf
   `spatial-properties.ts`; `trigger.ts` and `keyframes.ts` re-export them. Moving `NAME_PATTERN` instead would break the
   cycle and still make the manifest import `trigger.ts`, the registry of defined triggers, which belongs to the engine
   entry until step 5/8 (audit row 10): a contract of data must import data only (Task 44/54, part 3/4).
10. **Whether a failed lazy load is reported** (the audit's review note). **Yes, in development, once per entry**
    [Design] [Doc]: the engine, the states, the drivers, the values, the sequences, the gestures and the triggers already
    report a load that fails (`attach.ts`, `connect.ts`); the text, the continuous and the layout entries of `bind.ts` are
    the three that swallow it. It is a report, so it is development's (ruling 8), and it changes nothing an element does.
    An exit that plays whole while the text entry is still loading stays as it is and is not reported: a removal is never
    delayed for a load (Task 44/54, part 4/4).

11. **What bounds a free spring that is played** (the review of Task 12/54: 39 530 stops for a damping of 0.001, and an end
    0.85 of the travel away when the 5 s cut ends a spring that still moves). **It settles within 5 s, its damping is at
    least 0.2 and its stiffness at most 100 000; anything else is refused** [Design] [Test]: by `defineMotion` in every
    build (ruling 8), and at run time by having no route, never by a throw. A settled spring has about `55 / dampingRatio`
    stops whatever its stiffness, so the floor on the damping is the cap on the count (275 stops, 5 KB); no floor on the
    step, no cap on the count and no end treatment, which would each draw something other than the spring. Inside the
    bounds the tolerance holds to the last stop with the step unchanged (0.001943 at most over 3 049 springs), since the
    epsilon is at most half of it. With it: `springStateTween` declines an invalid spring, `define-motion.ts` imports the
    predicates of `spring.ts`, the route cache keys a free spring by `scheme|stiffness|dampingRatio`, `routeTiming` routes
    one, `startRoutedMotion` refuses `{ stiffness }` alone, `cssTiming` rounds to 3 decimals (the fix round of Task 12/54).
    Ruling 11 of spec §12 (the ignored report) is applied outside this plan.

12. **Four points of spec §3.1 that the review of Task 14/54 found open** (spec §12, ruling 13) [Design] [Doc].
    **(1) A backwards exit takes no `delay` of its entry**: the step 3/8 rule and its browser test hold, and spec §3.1
    is amended; a delay places an entry in an arrival, and an element that is `inert` must not wait on screen to leave.
    **(2) `iterations` is a whole number**, refused otherwise by the validator and by `animateStyle`: a play ends on a
    keyframe, and `endFrameOf` computes no frame between two. **(3) `endFrameOf` returns the keyframe as written**: a
    channel it leaves out ends on what is under, as the registry already completes its frames, and a `null` clears;
    one keyframe that alternates back ends on a frame that writes nothing. **(4) Two `timingBy` keys that name the same
    channels are refused** (`duplicate-key`), with no order rule, since the canonical copy sorts the keys. With them:
    `endFrameOf` is exported from the main entry, and a reversed `offset` is rounded to six decimals (the fix round of
    Task 14/54; Tasks 15/54 and 24/54 carry what is theirs).

13. **A play that alternates back ended on the values read at its start** (the review of Task 15/54; spec §12, ruling 14) [Design] [Doc]. **Ruling 13 stands and the mechanism changes: the values read at the start are the first
    pass's only.** When a play has more than one iteration and its first pass does not start from its keyframes as
    written, each timing group plays two animations created in one task, the first pass and then the others on the
    keyframes as written, completed at both ends against what is under; any other play stays one animation. The play
    then ends where its end frame says, so the release does nothing new. Refused: a carried start that is also the
    end (the end would depend on what the play interrupted, and the cut stays), a transition at the release (a motion
    nobody wrote, with no timing of its own), the last iteration apart (same cost, the middle passes still wrong), the
    passes unrolled into one list (every easing mirrored by hand). The defect is wider than the review saw: a play
    that interrupts what shows a property carries every value of its first keyframe, not only what it leaves out.
    **With it**: a handle has an `end` (`endOf`, `seekToEnd`), since `delay + duration` is the end of the first
    pass only, for a `seek`, for the reduced-motion jumps, for the next step of a sequence and for the inspection;
    **(a)** offsets that go down are refused by the validator on the keyframe that goes down (`invalid_value`);
    **(b)** Task 44/54, part 1/4, is enough and `repeatOf` gains no fallback, a guard for one field being the subset
    ruling 8 refused, but that part moves up, right after this round; **(c)** `endsAwayFromRest` skips a live end
    only when the end frame is the last keyframe and it is at `offset: 0` (the fix round of Task 15/54).

14. **Whether an invalid inline spec throws at run time** (the review of Task 44/54, part 1/4; spec §12, ruling 16)
    [Design] [Doc]. **No: a definition throws, and a motion given to be played never does.** `defineMotion` and
    `validateMotionSpec` throw in every build, as ruling 8 says, and `defineMotion` now names its motion. An inline
    spec given to `attach`, to `update`, to `play`, to `animateStyle` or to an adapter's prop is validated at each
    read, in every build, by the same validator, and when it is invalid it is an `UnreadMotion` with the reason
    `'invalid'`: its trigger attaches nothing, the others bind, a `play` returns a cancelled handle, and development
    reports it once with its issues. Ruling 8 holds as behaviour: the same refusal in every build, and a report in
    development. An inline spec is a value of the render, and a throw from an adapter's effect costs the tree; a
    throw could not even be kept before the engine lands, where `bindPending` turns it into a `console.error`.
    An invalid free spring inside an inline spec makes the spec unread, whole: its end is no longer written at once
    (spec §3.2, amended), and "no route" stays for a timing given with no spec. The step 3/8 test of an atomic
    `update` is rewritten; part 2/4 stands, since a value, a gesture and a sequence have no inline door (the fix
    round of Task 44/54, part 1/4).

One more was asked by the implementer of Task 18/54 (spec §12, ruling 17; ruling 16 of the spec is applied by the fix
round of Task 44/54, part 1/4).

15. **Four tests of `claims.browser.spec.ts` that the split changes, and four points where the code left spec §4**
    [Design] [Doc] [Test]. **A press on `y` and a hover on `x` run side by side**: it is the step, and the test of the
    covering takes the new expectation, as C1 did; it is the one test edited now. **The animations of a split property
    are not counted**: what a split shows outside is its values, an empty element once no claim is left, and
    `claims()`; a whole property is one hold or one transition as before, and its tests stay. **Two kept frames on the
    two axes do not split**: they are data that one hold shows, and split they would cost the main thread for ever to
    show the same pixels; a kept frame beside another claim still splits, and the merge waits for a return to a kept
    frame. The two tests on kept frames then pass unedited. **A property a driver is on does not split until Task
    19/54**: the split of Task 18/54 left the driver's animation under the bridge, where it showed nothing; the driver
    test passes unedited now and is edited to read values by Task 19/54, with A7. **Confirmed**: under an axis, its
    underlying value (the base of the lowest claim), not the value shown at the split (spec §4.2, amended); the merge
    waits for a return that no claim owns, which is case (c) until it ends; no split under a legacy claim, which is
    spec §4.1. **Accepted then, and landed since** (ruling 17 below): the merge waited for a repeating pair until Task
    19/54, which twins each animation of it, since an endless play must not keep a split; a state tween lost its
    velocity at the split until Task 20/54, which carries it. The designer ran the changes: both browser files pass
    in Chromium (the fix round of Task 18/54; Tasks 19/54 and 20/54 carry what is theirs).

One more was asked by the orchestrator after Task 20/54 (spec §12, ruling 19; ruling 18 of the spec, on the ticker of
the bridge, is written on another branch and takes number 16 of this list).

17. **Whether a claim is shown before the split it causes, and three sentences that Task 19/54 left behind** [Design]
    [Doc] [Test]. **The split is entered first** (option A, for every split a starting claim causes): before a hold or
    a play records its claim, the registry reads the tops the two axes will have with it, enters the split they ask
    for with the claims that are there, then records the claim and shows it on its axis. Measured in Chromium on
    `81b62487`, an event on `x` started over a hover that moves on `y` sent `y` back to rest in that task (0 for -21.1
    px), started the event from the values shown (0 for 20) and resolved the hover `'cancelled'` while it played on:
    three traces of one cause, the claim shown on the whole property for part of a task. **Refused: handing the
    arrival the velocity of the tween that the showing replaced** (option B): it repairs one trace of the three, with
    a second way to carry a tween beside `carryOver`. **The five cases of "a split that fails" are edited**: the split
    now fails before the claim is recorded, so the call throws and leaves no claim that nobody can release.
    **Confirmed**: a claim that is covered on both axes, or whose channels all change at once, does not split by its
    two timings (spec §4.1 (b)). **Updated**: the merge no longer waits for a repeating pair; it waits only for a claim
    whose axes cannot be twinned index by index (the same count, keyframe offsets, duration, delay, iterations,
    direction and easing). **Ruling 14, (2), amended**: a step of a sequence does not repeat, and a field a step does
    not play is refused (the fix round of Task 20/54, and the branch beside it; Task 21/54 starts after the fix round).

One more was asked by the implementer of Task 22/54 (spec §12, ruling 20).

18. **Where an `auto` size is measured when a hold is on it** [Design] [Doc] [Test]. **In the measure, above the
    animations; no file of `claims/` changes, and ruling 2 holds.** `replaceVisible` creates the play before it cancels
    what the play replaces, so `measureAuto` read an `auto` height under the hold that was leaving: 20 px for 60 px, and
    S4 would play from 0 px to 0 px. The measure now writes `auto` as an important inline declaration, which the
    cascade puts above every animation: the designer's probe reads 60 px in Chromium, Firefox and WebKit under a
    finished hold, a running transition and a hold of the logical twin, with the inline value restored and no CSS
    transition started. **Refused**: cancelling the previous visible before `create()` (safe, since nothing is painted
    inside a task, but a fourth order of `replaceVisible` asked at four callers, which still misses the logical twin
    and the animations of others), suspending the animations during the measure, and measuring a clone (Task 23/54 ·
    Step 0, and its S4).

One more was asked by the implementer of Task 23/54 (spec §12, ruling 21).

19. **Whether the "two sources" report depends on the order, and what `carry: false` means over a value that is
    shown** [Design] [Doc]. **The report is made in both orders, a covered claim included** (option b, in its smallest
    form): it tells an author that a motion is bound on a property a component animates itself, which does not depend
    on which started first, and the order where a hover arrives covered is the one where its author sees a hover that
    does nothing. A claim that starts covered is checked against what runs on the property without being listed; a
    kept frame, a return to rest and a second manual play are not a second source; the message says that one of the
    two is seen at a time. **Refused**: swapping the order of the test (it would keep an accident of the listing and
    test it) and dropping the report (until step 5/8 it is the only word an author gets). Step 5/8's reservation by
    channel refuses such a motion when it is bound, so the case shrinks to a manual play nobody reserved for, and
    nothing here has to be undone. **`carry: false` starts from the first keyframe as written, over a shown value
    too**: a jump on purpose, as before this step, and the default of a list. `carry` is the play's `from`, which
    `ClaimRegistry.play` takes as an option and obeys; a play that gives none (every trigger) keeps the rule of spec
    §3.1. **Refused**: no effect over a shown value (with kept frames a property shows something for good, so the
    option would mean nothing from the second play on, and eight controllers compute `carry: interrupted` to choose),
    removing the option, and renaming it. Ruling 2 is amended for the two steps (Task 23/54 · Steps 0b and 0c, and its
    S13).

One more was asked by the implementer of Task 24/54 (spec §12, ruling 22).

20. **What `reverse()` does on the handle of `animateStyle`, where the handle of a claim does nothing** [Design] [Doc]
    [Test]. **The registry reverses the play on its own animations, on one clock for the claim, and the play ends on
    its start frame** (option A, widened): the first keyframe as written, which `keep` keeps, or nothing for a single
    keyframe. Every transition the claim shows takes the opposite playback rate and the claim's time, a group that had
    ended and the first pass of a pair included, so nothing is created or cancelled and the browser mirrors each
    easing; a twin and a merged animation copy the rate, so splits need nothing. Read in the three engines on bare
    animations: a finished animation given a time beyond its end runs again and fills, a pair has no hole at its seam,
    and `Animation.reverse()` and `play()` rewind, so the registry sets the rate and the time itself. **Refused**: a
    wrapper in `animate.ts` that plays `backwardsOf(frames)` (it is `follow` again, over two claims, with another
    curve, and repairs one entry point), `Animation.reverse()` on the running transitions only (a group that had ended
    would cut at the end), and a flag kept by a handle. Nobody calls `reverse()` on such a handle today; it is kept
    because it is a command of the one `MotionHandle` that the docs teach, and the no-op is every play's. **It awaits
    the maintainer** (spec §10, question 5). Task 24/54's sentence on offsets that go down is corrected with it: they
    do not throw (the fix round of Task 24/54).

One more was asked by the orchestrator after group D, on a measure (spec §12, ruling 23).

21. **Whether the split per axis, about 3.9 kB gzipped in the engine entry, can be loaded on demand without breaking
    ruling 19** [Design] [Doc]. **Yes: it is an entry of its own, `@udixio/motion/axis-split`, asked for when a split
    becomes possible on an element and never waited for.** Possible is known before the need: one motion noted on the
    element writes one axis of a property alone and another writes the other (an attachment notes its motions when
    it binds, the registry each claim), or a motion times its axes apart (a definition asks at once). The registry
    reaches the split through one port, which answers for a registry with nothing split while the entry is not
    there: that is the covering of step 3/8, already the behaviour of a window without `CSS.registerProperty`, and
    the registries that waited are split in the task the entry lands. Ruling 19's order holds whenever the entry is
    there. A failed load is reported once in development (ruling 10) and tried again at the next claim. **Refused**:
    holding a claim until the load ends (a press would answer late, or never), and loading the entry with the engine
    or at the first motion on one axis (nearly every page would load it). The maintainer agreed to the principle on
    2026-12-02; what a page can show before the entry lands is written for him in spec §10 (Task 21b/54).

One more was asked by the implementer of Task 25/54 (spec §12, ruling 24).

22. **What `expect(label.style.width).toBe('auto')` becomes, and what to do with the inline rest the adapters
    render** [Design] [Doc]. **The assertion becomes "at rest on `auto`"** (no animation writes the size, no inline
    length is on it, and the computed size equals the size measured with `auto`), by a table of spec §6.3 that also
    carries `''`, resolved values and an empty `getAnimations()` (the kept frames of the state and nothing else,
    since a kept frame is a listed animation); the readings are one helper file, written by Task 25/54 · Step 0.
    **The controller removes the adapter's first-paint value of a size that rests on `auto`, once, at creation**
    (R-g): `fab`, `navigation-rail-item`, `search` (Tasks 25/54, 27/54 and 38/54). **No adapter is edited**, so the
    three stay in parity and their unit suites stay unedited (C3). **Refused**: adapters that stop rendering the
    value (the server's markup would show a compact FAB's label), an inline value that follows the state (it moves
    before the controller reads where a motion starts, and `navigation-rail-item` would snap), a registry that
    clears an inline value on `auto` (spec §5.2, rulings 2 and 20; the loops rely on their inline rest), and an edit
    of the three adapters. Spec §6.2 lists the nine inline values of the three adapters and why the six others are
    sound. Step 6 of Task 43/54 (C5) opens the three components mounted collapsed, in the three adapters.

One more was asked by the orchestrator after Task 35/54 (spec §12, ruling 25).

23. **Whether the release of a play should drop what the same caller keeps under it, since the menu showed its closed
    frame again at the end of an open** [Design] [Doc]. **No: the registry does not change, and R-b is amended.** A
    release shows what is kept under it, a kept frame included: it is the model's sentence (§3.5), with a shake over
    a kept position as its example, and case S7 asserts it on two calls of `animateStyle`, which are one caller.
    `animateStyle` has no owner to compare, and "nothing is kept here any more" already has its word, `null`. **The
    rule for a controller**: `atEnd: 'release'` only when it keeps nothing on the property in any state
    (`date-picker`, the panel of `tabs`); otherwise the motion that ends on rest keeps, and the `finished.then` the
    controller already has gives the property back (`menu-motion`, `fab-menu`, `tooltip` with R-c). **Refused**:
    the give-back before the motion, which cannot reach the end of a running play that the motion covers, and a last
    keyframe of `null`s, which changes a controller's keyframes. `c5e56107`'s two workarounds are removed by the
    fix round of Task 35/54, on the controller and its spec alone; no file of `claims/` changes, so nothing is serial
    with Task 21b/54 or the fix round of Task 24/54. Nothing for the maintainer to decide.

One more was asked by the implementer of Task 53/54 (spec §12, ruling 27).

24. **Where `easingValue`, the keys `timingBy`, `iterations` and `alternate`, and the axis properties go, since §8.1
    lists them and none has a place as written** [Design] [Doc]. **`easingValue` is not public and leaves §8.1**: its
    one caller is `keyframes.ts`, no adapter or controller reads an easing alone, and an author has `resolveCurve`,
    `cssTiming`, `defineTokens().easing` and the CSS variables. **The manifest gains `verbless`** (the required and
    optional keys of a spec without a verb and its reduced forms), which `define-motion.ts` reads as its own lists;
    `spec.optional` stays the contract of a spec with a verb, so T1 holds. **It gains `axisProperties`**, copied from
    `axis-names.ts` beside `spatialProperties`, as information only: `reserved` is what `definition-store.ts` refuses
    for a name and does not change, and `axis-` is already refused for a trigger by `trigger.ts`. Version 1 stays
    (the follow-up of Task 53/54). Nothing for the maintainer to decide.

For the maintainer: **one new, ruling 22** (spec §10, question 5): whether `reverse()` is restored on a play of the
registry. `AGENTS.md` asks him before an animation is restored; the fix round of Task 24/54 waits for his answer and
nothing else waits for it. Rulings 8 to 10 apply his answer to question 3 and are told to him with the parts of Task
44/54. His answers of 2026-12-01 are in spec §10; the audit's rows and the first weights reach him at
gate 1/2, the fixture and the eighteen components at gate 2/2.
