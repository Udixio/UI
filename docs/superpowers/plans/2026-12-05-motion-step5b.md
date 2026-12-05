# Motion step 5b, the Angular and Svelte adapters, and per breakpoint: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Angular and Svelte the whole new model that React and HTML have since gate 1/3 (the eleven triggers, the target,
`present`, the events and the controls), give every trigger its own CSS variable and Tailwind utility, write the Angular and
Svelte reading of every doc example that says "Arrives with step 5/8.", and end on gate 2/3: the parity table is green and no page
holds that sentence. Nothing the old model reads is removed (that is 5c), and no trigger is added.

**Architecture:** Each adapter stays thin: it makes one `attach` per element, calls `update` with the whole description when an
input changes, `setPresent` when the presence changes and `detach` when the element goes; React's `useMotion.ts` is the
reference, read first. Angular keeps one directive, the class `Motion`, whose selector gains one attribute per trigger; Svelte
keeps one attachment, `motion(what, live?)`, and its `transition:presence`. Both keep the old writing beside the new one until
5c. In the core, one new function, `playedMotion`, reads `--udx-motion-<word>` where a binder plays, holds or drives; the
Tailwind plugin gains one utility per word. The parity table is a JSON file and a script test that fails when a cell has no test.

**Tech Stack:** TypeScript 5.9; Angular (signals inputs, `afterRenderEffect`, `animate.leave`) with Jest on jsdom; Svelte 5
(runes, `{@attach}`, transitions) with Vitest and `@testing-library/svelte`; React 19 with Vitest; `@udixio/motion` on WAAPI with
Vitest (`unit` on Node, `browser` with Playwright in Chromium, Firefox, WebKit); Tailwind v4 plugin; Astro (`apps/doc`) with
`node --test` and Playwright.

**Spec:** `docs/superpowers/specs/2026-12-03-motion-step5-design.md` ("the spec"): §4 (5b), §2, §6, §7 (the parity table, B1, D1 to
D6, §7.5), §8, §9 (group G, group H, how a gate runs), §10 (answers 1, 5 and 6). It implements the model's §5.3, §5.4 and §5.6
(`docs/superpowers/specs/2026-11-28-motion-model-design.md`, "the model"). What 5a delivered and its known limits are in
`docs/superpowers/reports/2026-12-03-motion-step5.md` ("the report"); the 5a plan is
`docs/superpowers/plans/2026-12-03-motion-step5a.md`. Executors read the spec section a task names; this plan fixes the files,
names, signatures, tests and order. **Scope: sub-step 5b and gate 2/3 only**, from the `feat/anime` that gate 1/3 accepted
(`2143d5fe`).

## Questions for the maintainer

**None blocks the plan.** Every open point of §4 is either answered in the spec's §10 or routine (React parity and the adapters'
conventions settle it); they are decided in the table "Mismatches and decisions" below. For his information only:

- Gate 2/3 is accepted on its tests, without his look (his answer 5 of 2026-12-03); the fixture page
  `/motion/fixtures/step5-adapters` is ready if he wants it.
- Angular's exported `binding` changes from a property to the method `binding(trigger)` (N1): a rupture of an unpublished API.
- One point may come back to him during the work, and only then: if Angular cannot bring back an element whose `@if` exit is
  running (N10), parity row A3 has no honest Angular cell for "coming back cancels it", and the wording of the row is his.

## Global Constraints

- **Repository rules**: `CLAUDE.md` (`AGENTS.md` holds the same rules), `apps/doc/AGENTS.md`, `packages/ui-angular/AGENTS.md`,
  `docs/component-authoring.md`. SOLID; no hardcoded value; fix the cause. **English in every file.** Short TSDoc on every
  export; no comment that narrates history. The maintainer is spoken to in French.
- **Thin adapters** (spec §4.1). An adapter owns no rule of arbitration, no timing and no default: a behaviour missing in an adapter
  is a missing line of wiring, never a second implementation. `update` receives a new object at each change and the core
  compares by content: an adapter memoises nothing. A behaviour that needs a rule goes to the designer, not into the adapter.
- **Nothing old is removed, and no trigger is added.** `udxMotion`, `udxMotionSettled`, `udxMotionPaused`, the old sense of
  `udxMotionState`, Svelte's `motion(source, options)`, `getMotion`, `playedSpec`, `motion-[name]` and `--udx-motion` naming a
  motion stay as they are until 5c. A trigger given both ways is the new one (the model, §7.7). `state` has two senses until 5c:
  the new one where the element has `states`. `enterOnAttach: true` on server content is step 6/8.
- **The engine and the mechanism do not change.** 5b adds no animation: every motion is the core's, on WAAPI through the registry of
  claims. `transition:presence` keeps its mechanism (a duration read by a getter). The layout engine is not touched. Anything
  else goes back to the designer, who asks the maintainer.
- **A motion on a page never throws** (ruling 16): report once in development, and bind nothing.
- **Git.** Each implementer works in its own worktree under `.claude/worktrees/` (never `/tmp`), on a branch based on the local
  `feat/anime` and named by kind (`feat/motion-step5b-<nn>-<slug>`, `docs/…`, `test/…`). The orchestrator merges, in the order
  of this plan, and checks each commit. The maintainer's checkout: never switch its branch, never `git stash`, `git restore`,
  `git checkout -- <file>` or `git reset` there; its uncommitted changes are preserved. Conventional Commits,
  `git commit -m "<message>" -- <explicit paths>`, ending with the session's Co-Authored-By line. **No `pnpm install`**, no new
  dependency; a worktree is removed once merged (2.7 GB of disk were free at gate 1/3).
- **Shared files.** A step marked **[shared]** edits a file another running task edits: rebase on `feat/anime` after the other
  is merged, then do the step. Shared: `packages/ui-angular/src/lib/motion/motion.ts` and its parity spec (Tasks 3, 4),
  Svelte's `motion.attachment.svelte.ts`, `motion.types.ts` and parity spec (Tasks 5, 6), `apps/doc/tests/motion-examples.test.mjs`
  and `apps/doc/tests/pages.browser.test.mjs` (Tasks 9 to 13), `packages/motion/size-report.json` (the orchestrator only).
- **Tests.** Every feature is tested: unit tests for its logic, a browser test for what a user sees. Through the public interface
  (the directive's inputs, outputs and export; `motion` and `presence`; `attachmentsOf`, `triggerNamesOf`, `getBinding`, `claimsOf`,
  the DOM, the `motion-start` and `motion-end` events). **Never mock a module of the project**: the new specs call the real
  `@udixio/motion` (the old `motion.spec.ts` of each adapter mocks the legacy binding; it is not a model and is not rewritten).
  Existing tests are edited only where this plan names them. Whoever writes the code writes its tests.
- **Where an adapter is tested.** Angular and Svelte have no browser project, and none is added: their `*.integration.spec` files
  run the real core on jsdom (spec §7.2), and what a user sees is proved in three engines by the doc's tests (the fixture of Task 15
  and D1). The core's per-breakpoint work has its own browser spec.
- **Test conventions** (spec §7): real pointer and keyboard input in a browser spec; values read with `getComputedStyle`; no test
  depends on real time (pause and seek, or a scale of 4); a timing is proved by the oracle, never by a twin.
- **Who runs what.** Implementers run only the files of their task, `tsc --noEmit -p tsconfig.spec.json` (or `svelte-check`) in
  the package they touched, and at most one browser file in one engine. **The orchestrator** runs the heavy checks **serially**
  after each group: builds (`--parallel=1`), the three-engine runs (one file and one engine at a time), `docgen`, the doc build
  and the doc suites. At most two implementers that run a browser or a dev server at a time. Check `cut -d' ' -f1 /proc/loadavg`:
  wait while above 6 (a doc build: below 4, and 3 GB of memory free).
- **Weight is an alert, never a constraint.** `size-report.json` is regenerated by the orchestrator
  (`node scripts/size-report.mjs`); the commit names the entries that moved (expected: the Angular and Svelte adapters, `core`,
  `states`, `drivers`) and their cause. Nobody changes a design or drops a behaviour for a figure.
- **Styles and docs controls.** Tailwind classes and theme tokens only; no `.css` file, no `<style>` block. Every control in
  `apps/doc` is a Udixio component (`udx-button`, `udx-switch`, `Button`, `Switch`…); a native element only in the HTML reading
  and for the element that is itself the animation. Each example exists in `src/examples/{html,react,angular,svelte}/` and the
  four show the same thing, with the same motion names as the React file.
- **Docs are part of the task**: the TSDoc of the directive and of `motion.types.ts` (docgen reads them), the pages, the READMEs.
  Nothing type-checks `apps/doc`: after renaming a public name, grep `apps/doc` for the old one.
- **Finished** means: tests pass, type checks add no error, files are formatted with Prettier (from a worktree without
  `node_modules`, the `node_modules/.bin/prettier` of the maintainer's checkout), the docs are up to date, and anything visual
  has been looked at in a browser in light, in dark and with reduced motion. Never claim "no regression" from tests and an HTTP
  200 alone.
- **Subagents.** Implementation and review fixes: Haiku, effort `high` by default, `max` where marked. Reviews: Sonnet, effort
  `high`, for the tasks marked "Review: Sonnet"; the others are covered by the final review (Task 16/16). A design question
  goes back to the designer (`model: fable`, effort `medium`) through the orchestrator; hard root-cause debugging to Opus,
  effort `medium`. `model` and `effort` are set explicitly for every subagent.
- **The spec changes only when a decision it records changes.**

### Brief block (paste into every implementer brief)

> - You work in your own worktree (under `.claude/worktrees/`) on a branch based on the local `feat/anime`. Commit only your
>   paths: `git commit -m "…" -- <paths>`, Conventional Commits, English. The orchestrator merges. No `pnpm install`.
> - Read `packages/ui-react/src/lib/hooks/useMotion.ts` first (`triggersOf`, `presenceOf`, `attachTo`, `appStatesOf`, `hasTriggers`,
>   the presence takers): your adapter does the same wiring in its own idiom, and holds no rule.
> - Tests first: write the failing test, run it, see it fail for the right reason, then implement. Call the real
>   `@udixio/motion`; never mock a module of the project. Existing tests are edited only where your task names them.
> - Remove nothing the old writing reads. Add no animation, no timing, no default: if the core lacks something, stop and report.
> - A motion on a page never throws: report once in development, and bind nothing.
> - Style with Tailwind classes and theme tokens; every control in `apps/doc` is a Udixio component. Before reporting a doc
>   task, grep `<button|<input|<select|role="tab"` in the files you touched and justify each native one.
> - Weight is reported, never a limit. Short TSDoc on every export you add. Format with Prettier.
> - Run only the checks your task names. Never `nx build`, `astro build`, a whole suite or a second engine.
> - A question of design is not yours to settle: stop and report it with the two options you see.

### The parity table (spec §7.2), and the titles of its tests

Each cell is one test (`it`) or one group (`describe`) whose title is **exactly** the id, a colon, a space and the scenario below.

| Id  | Scenario (the title, after "A<n>: ")                                       | React | Angular | Svelte | HTML |
| --- | -------------------------------------------------------------------------- | ----- | ------- | ------ | ---- |
| A1  | each of the eleven triggers attaches, and detaches with the element        | ✓     | ✓       | ✓      | ✓    |
| A2  | an input that changes updates in place: a held hover survives it           | ✓     | ✓       | ✓      | ✓    |
| A3  | an element removed plays its exit before it leaves; coming back cancels it | ✓     | ✓       | ✓      | ✓    |
| A4  | present with hidden: hidden on the server, shown with its entry            | ✓     | ✓       | ✓      | ✓    |
| A5  | hydrated content plays no entry; an element inserted later plays it        | ✓     | ✓       | ✓      | ✓    |
| A6  | the first element shown by a click plays its entry                         | ✓     | ✓       | ✓      | ✓    |
| A7  | watch, paused and state change alone, with no new attachment               | ✓     | ✓       | ✓      | ✓    |
| A8  | the start and end events reach the adapter's own listener, once            | ✓     | ✓       | ✓      | ✓    |
| A9  | the controls: play({ trigger }) and binding(trigger)                       | ✓     | ✓       | ✓      | ✓    |
| A10 | on a Udixio component: the host carries the state, the root the pixels     | ✓     | ✓       | ✓      | —    |

The files: React `packages/ui-react/src/tests/Motion.parity.integration.spec.tsx`; Angular
`packages/ui-angular/src/lib/motion/motion.parity.integration.spec.ts`; Svelte
`packages/ui-svelte/src/lib/motion/motion.parity.integration.spec.ts` with `motion.parity.fixture.svelte`; HTML
`packages/motion/src/connect-parity.browser.spec.ts`. What each cell asserts, in every adapter:

- **A1**: for each of `presence`, `change`, `inView`, `hover`, `focus`, `press`, `scroll`, `pointer`, `loop`, `layout` and the app
  `states`, the element has one attachment (`attachmentsOf`) whose `triggerNamesOf` is that trigger's name (`in-view`,
  `state-open`), and none once the element is gone.
- **A2**: with a hover held (`binding('hover').active`), another trigger's value changes: the attachment is the same object,
  the hover binding is the same object and still active.
- **A3**: removed, the element stays in the DOM and `motion-start` says `phase: 'exit'`; it leaves after `motion-end`. Brought
  back during the exit, one element is left at the end, not `inert`, with `data-motion-phase="rest"`.
- **A4**: absent at the first render the element is `hidden` (on the server render too, where the adapter has one); shown, it
  loses `hidden` and `motion-start` says `phase: 'enter'`; absent again, it is `hidden` once the exit has ended.
- **A5**: content painted before the attachment dispatches no `motion-start`; an element inserted later dispatches one, `enter`.
- **A6**: an element shown by a real click has its presence binding and its `motion-start` in the task of the click.
- **A7**: `change.watch`, `loop.paused`, `layout.watch` and `state` each change alone: same attachment, same hover binding still
  active; `watch` replays the change, `paused` stops and resumes the loop's binding, `state` moves the app state.
- **A8**: the adapter's own listener (`onMotionStart`/`onMotionEnd`, `(udxMotionStart)`/`(udxMotionEnd)`, `onStart`/`onEnd`,
  `addEventListener`) is called once per transition with the core's event, and never for a child's motion.
- **A9**: `play({ trigger: 'change' })` returns a handle and replays; `binding('change')` is the core's `getBinding(element, 'change')`.
- **A10**: on a Udixio Card with a presence and `present`: `hidden`, `data-motion-phase` and `inert` are on the host (in Svelte,
  the root is the host: say so in the test), the claims (`claimsOf`) on the root.

## Review Focus

1. **A value rebuilt with equal content.** An Angular binding that makes a new object at each change detection
   (`[udxHover]="hoverOf()"`), or a Svelte getter that returns a new object at each run, must not attach again nor drop a held
   hover. Tests: Task 3 Step 1 and Task 5 Step 1 ("a value rebuilt with equal content keeps the attachment and a held hover").
2. **Both writings on one element.** `udxMotion="fade"` with `udxHover`, or two `{@attach motion(…)}`: both live, a leave waits
   for both, and a presence given both ways is the new one. Tests: Task 4 Step 1 and Task 6 Step 1 ("the old and the new writing on
   one element").
3. **A destroy around a leave.** Angular destroys the directive before or after it calls `leave`; Svelte tears the attachment
   down around the outro. The attachment must not be detached before the exit ends, and must be after it: `attachmentsOf` is
   empty and nothing is left running. Tests: Task 4 and Task 6 ("after the exit the element has no attachment").
4. **The first and the last trigger.** A trigger that arrives after the first render attaches with no entry; the last trigger
   removed leaves no binding; an element with only `stagger`, `split` or `shared` attaches nothing. Tests: Task 3 and Task 5.
5. **A variable that is inherited, or that changes at the wrong moment.** `--udx-motion-hover` set on an ancestor; changed while
   the hover is held; `--udx-motion-exit` changed while the entry plays; a name that is not defined. Tests: Task 1 Step 1.

## Mismatches and decisions (2026-12-05)

Each is resolved here. Those marked **designer** are put to the designer by the orchestrator before the task that needs them; the
default written here applies if the ruling does not change it.

| #   | The spec says                                                                                                     | The code or the plan finds                                                                                                                                                                            | Plan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| N1  | §4.2: the export has `play(what)` and `binding(trigger)`; "the old `play(kind?)` and `bindingOf(kind)` stay".     | `Motion` has a getter named `binding` (the legacy binding that `play()` plays). A getter and a method cannot share a name.                                                                            | `binding(trigger)` is the method; `bindingOf(kind?)` takes an optional kind and gives what the getter gave. The four reads of the getter in `motion.integration.spec.ts` (2) and `motion.component.integration.spec.ts` (2) become `bindingOf()` (Task 4).                                                                                                                                                                                                                                                                                                                                                                     |
| N2  | §9: no test of an earlier step changes its expectation in 5b.                                                     | The doc's node tests written in 5a assert the sentence and the absence of the Angular and Svelte files (`motion-examples.test.mjs`, eight assertions).                                                | Each is rewritten by the page task that owns its page (Tasks 9 to 12), to assert the four files and their writing. With N1, these are the only expectations that change.                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| N3  | §4.4: six pages hold the sentence.                                                                                | Fourteen pages hold it (50 lines); three titles and `loading-and-weight.astro` say "(HTML and React for now)"; `packages/motion/README.md` says it once. 22 examples have no Angular nor Svelte file. | All are in Tasks 9 to 14; D3 (Task 14) greps `apps/doc/src`, the READMEs and the MCP's bundled copy.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| N4  | §4.6: `playedMotion(element, trigger, bound)`.                                                                    | The presence has two variables (`enter`, `exit`), an app state's is `state-<name>`, and a report needs the build.                                                                                     | `playedMotion(element, word, bound, development)`: the word is the trigger's name, or the phase for the presence (Task 1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| N5  | §4.6: "a state reads it when it becomes active, a driver when it starts".                                         | `inView` holds its first keyframe before it plays; the rule does not say which motion's.                                                                                                              | **Ruled 2026-12-05 (designer): the default, made simpler.** The hold reads the variable when it is made (at attach, at each leave with `once: false`, when a reduced policy ends); the play reads it again when it starts and plays that motion from its own first keyframe, which replaces the hold in the same task: no second hold is made. `none` when the hold is made holds nothing; `none` when the play starts lifts the hold and plays nothing, and the entry still counts for `once`. A breakpoint crossed while the element waits keeps the hold it has until the play. Tasks 0d and 1.                             |
| N6  | §4.6: the utilities are "generated from the one list of their names".                                             | `@udixio/tailwind` does not depend on `@udixio/motion`, and no dependency is added.                                                                                                                   | Each package holds the list (`MOTION_VARIABLE_WORDS`); a script test of `packages/motion` reads both sources and fails when they differ (Task 2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| N7  | §4.3: "the attachment calls `attach` once".                                                                       | A first argument that reads state (`motion({ hover: big ? 'a' : 'b' })`) makes Svelte run the attachment again on the same element: a detach and an attach, where React updates in place.             | **Ruled 2026-12-05 (designer): the default is confirmed.** In the new writing only, a teardown detaches in a microtask, unless a `motion` attachment of the new writing took the same element meanwhile; that one keeps the core attachment and calls `update` with its whole description, so a held hover survives (A2). Attachments kept for one element are taken first in, first out (two `{@attach}` on one element). `update` plays no entry (the model, §7.6); an element attached again after the microtask is content painted before it was attached, and plays none either. The legacy writing is untouched. Task 5. |
| N8  | §7.2: "one test per adapter that carries its id in its name".                                                     | React and HTML have the behaviours since 5a, in tests without ids.                                                                                                                                    | Existing tests are not renamed: each adapter gets one parity file (Task 7 writes React's and HTML's). A cell that fails there is a finding of 5a, reported and not patched in the test.                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| N9  | §7.4, D2: `motion-step5.browser.test.mjs`.                                                                        | That file is 548 lines and drives `step5-triggers`.                                                                                                                                                   | The fixture of 5b has its own file, `motion-step5-adapters.browser.test.mjs` (Task 15).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| N10 | §4.4 [Test], §4.2 [Hyp]: an Angular element that comes back during its exit: "`setPresent(true)` on re-creation". | Not tested: Angular may create a second element while the first one leaves.                                                                                                                           | Task 4 writes A3 first. If two elements coexist, the leaving one finishes its exit and the new one enters: the task stops and reports, and the row's wording goes to the designer, then to the maintainer.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| N11 | §4.2: the inputs of an option "that changes alone": `udxChangeWatch`, `udxLayoutWatch`.                           | `loop.paused` changes alone too; the model writes it whole (`[udxLoop]="{ motion: 'spin', paused: paused() }"`).                                                                                      | No `udxLoopPaused`: the object is bound, and the core updates `paused` in place (A7). `udxMotionPaused` stays the legacy loop's.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| N12 | §8: `step5-adapters`, "one scenario of the parity table, the same card in the four readings".                     | One figure, or one per row.                                                                                                                                                                           | One figure per row, A1 to A10, each with the same card in its readings side by side (A10 has three).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| N13 | §4.3 [Test]: the duration of a staggered exit read a frame late.                                                  | jsdom has no real timing.                                                                                                                                                                             | Proved in three engines by the fixture's test (Task 15, figure A3 in Svelte with `stagger`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Groups, gate and order

| Group | Tasks                                                          | Runs               | Why not more parallel                                                                                    |
| ----- | -------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------- |
| G     | [1/16 → 2/16] ∥ [3/16 → 4/16] ∥ [5/16 → 6/16] ∥ 7/16           | four lanes         | One lane per package. 3 and 4 both write `motion.ts`; 5 and 6 both write the attachment.                 |
| H     | 8/16; [9/16 ∥ 10/16 ∥ 11/16 ∥ 12/16]; 13/16; 15/16; then 14/16 | four lanes at most | The page tasks own disjoint pages and examples and share two test files. 14 greps what the others wrote. |
| —     | **Gate 2/3**: Task 16/16, accepted on its tests                | orchestrator       |                                                                                                          |

- Task reviews (Sonnet, effort `high`): 1 to 6, and 8. The others are covered by the final review (Task 16/16).
- **After group G the orchestrator** merges, then runs serially: the builds (`npx nx build @udixio/motion --skip-sync`, then
  `@udixio/core`, `@udixio/theme`, `@udixio/tailwind`, `@udixio/ui-react`, `@udixio/ui-svelte`,
  `npx nx build ui-angular --skip-sync --exclude-task-dependencies`, `@udixio/mcp`; `--parallel=1`); the unit suites of
  `packages/motion`, the three adapters and `packages/tailwind`; `tsc` on their spec projects and `svelte-check`;
  `played-motion.browser.spec.ts` and `connect-parity.browser.spec.ts` in the three engines, one at a time; then
  `cd apps/doc && npm run docgen && npm run docgen:check` (the packages are built there) and commits the generated API data;
  then `node scripts/size-report.mjs` and `npx size-limit --json`. Each figure is written in the report as its part ends.
- **Group H starts from that `feat/anime`**: the doc examples import the adapters' sources.

---

## Group G: the adapters, and per breakpoint

### Task 1/16: `playedMotion`, one variable per trigger (spec §4.6; B1) — group G, motion lane

Implementer: Haiku, effort `max`. Review: Sonnet (a new reading in every binder).

**Files:**

- Create: `packages/motion/src/played-motion.ts`, `played-motion.spec.ts`, `played-motion.browser.spec.ts`
- Modify: `packages/motion/src/binders/event.ts`, `state.ts`, `driver.ts`, `change.ts`, `in-view.ts`, `app-states.ts`, `defined.ts`
  (one call each, where the binder takes the motion it plays, holds or drives); `src/ignored-report.ts` (one reason);
  `packages/motion/README.md` (the section on motion per breakpoint)
- Untouched: `named-motion.ts` (`playedSpec` keeps reading `--udx-motion` for the legacy bindings), `motion-style.ts`,
  `binders/layout.ts` (`--udx-motion-layout: none` exists)

**Interfaces:**

- Produces, in `played-motion.ts`:

```ts
/** The words of the per-trigger variables of the built-in triggers: the two phases of the presence, then each trigger's name. */
export const MOTION_VARIABLE_WORDS = [
  'enter',
  'exit',
  'change',
  'in-view',
  'hover',
  'focus',
  'press',
  'scroll',
  'pointer',
  'loop',
] as const;
/** `--udx-motion-<word>`. */
export function motionVariableOf(word: string): string;
/** The motion a trigger plays on the element: the bound one, the one its variable names, or 'none' when the variable turns it off. */
export function playedMotion(
  element: Element,
  word: string,
  bound: MotionReading | undefined,
  development: boolean,
): MotionReading | 'none' | undefined;
```

- The word: the trigger's name as `Binding.trigger` gives it (`in-view`, `state-open`, a defined trigger's name), except the
  presence, whose words are `enter` and `exit`. The value is read from the computed style of the element (an ancestor's value
  counts). Empty: `bound`. `none`: `'none'`. A defined name: its reading, by the reader `attachment.ts` already uses for a
  named motion. A name that is not defined: `bound`, reported once per element and value in development (`reportIgnored`, new
  reason `'variable-names-no-motion'`). `bound` undefined (an exit only has no entry): undefined, whatever the variable says.
- When it is read (spec §4.6): an event binder at each play; a state when it becomes active (its return is that same motion's); a
  driver when its drive is made; the hold of `inView` by N5, as ruled. `'none'`: an event plays nothing and the element is at rest (an
  exit ends at once), a state holds nothing, a driver drives nothing. `--udx-motion: none` stays the switch of the element.

- [ ] **Step 1: Write the failing tests.** `played-motion.spec.ts` (node): "motionVariableOf gives --udx-motion-<word>";
      "the words are the built-in triggers, the presence as enter and exit, and no layout" (against `BUILT_IN_TRIGGERS`).
      `played-motion.browser.spec.ts` (through `attach`; the motions are told apart by the channels they claim, read with
      `claimsOf`; a breakpoint is a `@media (min-width: 768px)` rule in a stylesheet the test adds, crossed with
      `page.viewport`): "B1: a presence of rise plays rise below the breakpoint and fade above it"; "B1: with
      --udx-motion-hover: none the hover holds nothing"; "--udx-motion-exit names the exit alone, and the entry stays";
      "a variable set on an ancestor is read"; "a hover held while its variable changes keeps its motion, and the next hover
      plays the new one"; "--udx-motion-exit changed while the entry plays is read when the exit starts"; "a name that is not
      defined is reported once per element and value, and the bound motion plays"; "--udx-motion-state-open and the variable of
      a defined trigger name their motion"; "a scroll, a pointer and a loop read their variable when they start, and none
      drives nothing"; "in view: the hold and the play follow the variable (N5)"; "--udx-motion: none still turns every
      trigger off"; "a legacy binding still reads --udx-motion"; and in each case `getAnimations()` is empty after `detach`.
- [ ] **Step 2: Run** `cd packages/motion && npx vitest run --project unit src/played-motion.spec.ts` and
      `MOTION_BROWSERS=chromium npx vitest run --project browser src/played-motion.browser.spec.ts`: FAIL (no module).
- [ ] **Step 3: Implement** `played-motion.ts`, then the one call in each binder. No binder names a trigger in a branch: the word
      comes from the binding's trigger name and, for the presence, from the phase it plays.
- [ ] **Step 4: Run** the two files of Step 2, then `src/triggers/states.browser.spec.ts` and `src/attach.browser.spec.ts` in
      Chromium (unedited), and `npx tsc --noEmit -p tsconfig.spec.json`: PASS. `node --test scripts/*.test.mjs`: the line caps of
      `src/binders/` hold (400).
- [ ] **Step 5: Commit** `feat(motion): each trigger reads its own variable, --udx-motion-<trigger>`.

### Task 2/16: the Tailwind utilities per trigger (spec §4.6) — group G, after 1/16

Implementer: Haiku, effort `high`. Review: Sonnet (public class names).

**Files:**

- Modify: `packages/tailwind/src/plugins-tailwind/motion-name.ts`, `motion-name.spec.ts` (cases added)
- Create: `packages/motion/scripts/motion-variables.test.mjs`

**Interfaces:**

- Consumes: `MOTION_VARIABLE_WORDS` of Task 1 (its source text, not an import).
- Produces: `motion-name.ts` exports `MOTION_VARIABLE_WORDS` (the same ten words, same order). For each word,
  `motion-<word>-[name]` and `motion-<word>-none` set `--udx-motion-<word>`; `motion-layout-none` sets
  `--udx-motion-layout: none` and `motion-layout-[name]` is not a utility. `motion-none` and `motion-[name]` are unchanged.
  An app state or a defined trigger is written with the arbitrary property (`md:[--udx-motion-state-open:fade]`): no utility.

- [ ] **Step 1: Write the failing tests.** `motion-name.spec.ts`, with the file's own helper: "motion-enter-[fade] sets
      --udx-motion-enter to fade" and the same for each of the ten words (`it.each`); "motion-<word>-none sets none";
      "md:motion-in-view-none applies under the breakpoint"; "motion-layout-none sets --udx-motion-layout, and
      motion-layout-[fade] is not a utility"; "motion-enter with a bare name is not a utility"; "motion-[fade] and motion-none
      are unchanged"; "motion-reduce and motion-safe stay Tailwind's variants". `motion-variables.test.mjs` (`node --test`): "the
      Tailwind plugin and the core hold the same words, in the same order" (both arrays read from their source text).
- [ ] **Step 2: Run** `cd packages/tailwind && npx vitest run src/plugins-tailwind/motion-name.spec.ts` and
      `cd packages/motion && node --test scripts/motion-variables.test.mjs`: FAIL.
- [ ] **Step 3: Implement**, with `matchUtilities` over the list. **Step 4: Run** both: PASS.
- [ ] **Step 5: Commit** `feat(tailwind): motion-<trigger>-[name] and motion-<trigger>-none`.

### Task 3/16: Angular (a), one input per trigger, the target, the live options, the events (spec §4.1, §4.2; A1, A2, A7, A8) — group G, Angular lane

Implementer: Haiku, effort `max`. Review: Sonnet (public inputs and outputs).

**Files:**

- Modify: `packages/ui-angular/src/lib/motion/motion.ts`
- Create: `packages/ui-angular/src/lib/motion/motion.parity.integration.spec.ts`

**Interfaces:**

- Produces, on the class `Motion` (one directive; `exportAs: 'udxMotion'` unchanged):
  - selector `[udxMotion], [udxPresence], [udxChange], [udxInView], [udxHover], [udxFocus], [udxPress], [udxScroll], [udxPointer], [udxLoop], [udxLayout], [udxMotionStates], [udxMotionTriggers]`;
  - `udxMotion` is no longer required (`input<MotionSource | readonly MotionSource[] | undefined>(undefined, …)`);
  - trigger inputs, each `input<Triggers[K]>(undefined, { alias })`: `udxPresence` (`presence`), `udxChange` (`change`), `udxInView` (`inView`), `udxHover` (`hover`), `udxFocus` (`focus`), `udxPress` (`press`), `udxScroll` (`scroll`), `udxPointer` (`pointer`), `udxLoop` (`loop`, the object only), `udxMotionStates` (`states`), `udxMotionTriggers` (`triggers`)`;
  - `udxLayout`: `input<Triggers['layout'] | undefined, Triggers['layout'] | boolean | '' | undefined>`, whose transform reads the bare
    attribute and `true` as `true` and `false` as undefined;
  - options that change alone: `udxChangeWatch` and `udxLayoutWatch` (`input<unknown>`), merged into `change` and `layout` in
    their object form (a source alone becomes `{ motion, watch }`; `true` becomes `{ watch }`); no `udxLoopPaused` (N11);
  - the element's: `udxMotionStagger` (`Target['stagger']`), `udxMotionSplit` (`Target['split']`)`; `udxMotionShared`and`udxMotionState`exist and are passed to both writings.`udxMotionState`is read as the app states when it is a name, a
list or null (React's`appStatesOf`); **where `udxMotionStates`is given, its change calls no`play()`**; without, it
    replays as today;
  - outputs `udxMotionStart: output<MotionStartEvent>()` and `udxMotionEnd: output<MotionEndEvent>()`, emitted from the host's
    own `motion-start` and `motion-end` events (host listeners).
- Wiring: one `afterRenderEffect` reads every new input, calls `attach(host, description)` the first time a trigger is given
  and `update(description)` after; the description has every key at each call. No trigger: no attachment (React's
  `hasTriggers`); a first trigger that arrives after the first render attaches with `enterOnAttach: false`. `udxMotionPresent` is
  given as `present` at attach. The legacy effects are untouched, and bind nothing when `udxMotion` is not given.
- Task 4 adds: the leave, `present` after attach, the server mark, `restoreFocus`, `play` and `binding`.

- [ ] **Step 1: Write the failing tests** in `motion.parity.integration.spec.ts` (TestBed, real `@udixio/motion`, modelled on
      `motion.integration.spec.ts` for the setup; titles from "The parity table"): **A1** (a group, one case per trigger),
      **A2**, **A7**, **A8**. Beside them: "a value rebuilt with equal content keeps the attachment and a held hover" (Review
      Focus 1); "a trigger given after the first render attaches with no entry, and the last one removed leaves no binding";
      "udxMotionStagger alone attaches nothing"; "udxLayout as a bare attribute is the layout trigger"; "udxChange="shake"
      with [udxChangeWatch] replays when the value changes, and not at the first render"; "with udxMotionStates a change of
      udxMotionState replays nothing; without, it replays the listed motion"; "udxMotion alone binds as before and attaches
      nothing".
- [ ] **Step 2: Run** `cd packages/ui-angular && npx jest -c jest.config.cjs src/lib/motion/motion.parity.integration.spec.ts`:
      FAIL (unknown inputs).
- [ ] **Step 3: Implement.** Rewrite the directive's TSDoc for the new writing (`@devx`, `@a11y`, `@limitations`; docgen reads
      it), keeping one paragraph that says the old attribute stays until the old model goes.
- [ ] **Step 4: Run** the file of Step 2, then `src/lib/motion/motion.spec.ts` and `motion.integration.spec.ts` (unedited),
      and `npx tsc --noEmit -p tsconfig.spec.json`: PASS.
- [ ] **Step 5: Commit** `feat(ui-angular): one input per trigger on the Motion directive`.

### Task 4/16: Angular (b), the leave, `present`, the server, the controls, a component (spec §4.2, §4.4, §4.5; A3 to A6, A9, A10) — group G, after 3/16

Implementer: Haiku, effort `max`. Review: Sonnet (lifecycle, and a public method that changes).

**Files:**

- Modify: `packages/ui-angular/src/lib/motion/motion.ts`, `motion.parity.integration.spec.ts` **[shared]**;
  `motion.integration.spec.ts` (lines 159 and 188) and `motion.component.integration.spec.ts` (lines 110 and 131): the
  getter `binding` becomes `bindingOf()`, nothing else (N1); `packages/ui-angular/README.md` (its motion section)

**Interfaces:**

- Consumes: the attachment and the description of Task 3.
- Produces:
  - `play(what?: MotionKind | MotionSource | TriggerReplay, options?: ManualPlayOptions): MotionHandle | undefined`: nothing or
    a kind word plays the legacy binding as today; `{ trigger }` is `Attachment.play`; a motion is the manual play, which
    attaches an element with no trigger, with no entry (React's `play`);
  - `binding(trigger: string): Binding | undefined` (replaces the getter); `bindingOf(kind?: MotionKind): MotionBinding | undefined`;
  - `leave(event)`: the takers are the legacy presence binding and the attachment; it awaits every `setPresent(false)`, then
    releases both and calls `animationComplete()`; no taker: it completes at once. It never rejects;
  - `udxMotionPresent` changing follows `hidden` through `setPresentByHidden(host, present, takers)`, the attachment among them;
  - the presence is given in its object form with `udxMotionRestoreFocus` (unless it sets its own) and `enterOnAttach` (React's
    `presenceOf`); `enterOnAttach` is `false` when the host carries `data-motion-phase="rest"` at the first attach or
    `udxMotionSettled` is true, and unset otherwise;
  - on the server (`ngOnInit`): a present host with `udxPresence` gets `data-motion-phase="rest"`, an absent one `hidden`; the
    old `data-motion-presence="present"` is still written where `udxMotion` is given. No `attach` runs on the server.

- [ ] **Step 1: Write the failing tests** in the parity file: **A3** first (N10: if Angular shows two elements while one leaves,
      stop and report before writing more), then **A4** (with a `PLATFORM_ID` of `'server'` for the server render, as
      `motion.spec.ts` line 461 does), **A5** (a host rendered with the mark; an `@if` opened later), **A6** (a real click on a
      `udx-button`), **A9**, **A10** (`udx-card`). Beside them: "the old and the new writing on one element: the leave waits
      for both, and a presence given both ways is the new one" (Review Focus 2); "after the exit the element has no attachment,
      whether the directive is destroyed before or after the leave" (Review Focus 3); "a leave with no presence completes at
      once"; "on the server nothing is attached and nothing throws"; "udxMotionRestoreFocus is the presence's restoreFocus";
      "play() and play('layout') still play the legacy binding".
- [ ] **Step 2: Run** the parity file: the new cases FAIL.
- [ ] **Step 3: Implement**, and make the four named edits. Update the TSDoc of `play`, `binding` and `bindingOf`.
- [ ] **Step 4: Run** every `src/lib/motion/motion*.spec.ts` (`npx jest -c jest.config.cjs src/lib/motion`) and `tsc`: PASS.
      Grep `apps/doc/src` for `.binding` read as a property on a `#m="udxMotion"` reference: none, or fixed and named.
- [ ] **Step 5: Commit** `feat(ui-angular)!: the Motion directive leaves, hides and replays through its attachment`.

### Task 5/16: Svelte (a), `motion(what, live?)` (spec §4.1, §4.3; A1, A2, A7, A8) — group G, Svelte lane

Implementer: Haiku, effort `max`. Review: Sonnet (public signature and types).

**Files:**

- Modify: `packages/ui-svelte/src/lib/motion/motion.attachment.svelte.ts`, `motion.types.ts`
- Create: `packages/ui-svelte/src/lib/motion/motion.parity.integration.spec.ts`, `motion.parity.fixture.svelte`

**Interfaces:**

- Produces, in `motion.types.ts` (with its TSDoc and one `@example` per key, as the file does):

```ts
/** What changes on an element of the `motion` attachment, read through its getter: each key is under the name of its trigger. */
export interface MotionLive extends Live {
  change?: { watch?: unknown };
  layout?: { watch?: unknown };
  loop?: { paused?: boolean };
  onStart?: (event: MotionStartEvent) => void;
  onEnd?: (event: MotionEndEvent) => void;
}
```

- and two overloads of `motion`:

```ts
export function motion(
  what: Triggers & Target,
  live?: () => MotionLive,
): Attachment<MotionElement>;
export function motion(
  source: MotionSource | readonly MotionSource[],
  options?: () => MotionAttachmentOptions,
): Attachment<MotionElement>;
```

- The new writing is told by React's test (`isTriggersOptions`: an object that is not a list and has none of `keyframes`, `verb`,
  `spec`); the legacy body is untouched. The new one calls `attach` once with `what` merged with the getter's first value, and
  one `$effect` reads the getter and calls `update` with the merge (`live.change.watch` into `change` in its object form,
  `live.layout.watch` into `layout`, `live.loop.paused` into `loop`, `present` and `state` at the top). `onStart` and `onEnd`
  are two listeners added once, which read the getter when an event arrives. No trigger in `what`: nothing is attached.
- A run again on the same element: N7, as ruled (the kept attachment, first in first out, the new writing only).
- Task 6 adds: `present` with `hidden`, `enterOnAttach`, and `transition:presence`.

- [ ] **Step 1: Write the failing tests** (modelled on `motion.integration.spec.ts`; `expect` and `vi` imported from `vitest`;
      the fixture reads its props through `$derived` or the getter, never by spreading): **A1** (a group, one case per trigger),
      **A2**, **A7**, **A8**. Beside them: "a value rebuilt with equal content keeps the attachment and a held hover" (Review
      Focus 1); "a first argument that changes updates in place (N7)"; "stagger alone attaches nothing"; "the getter's
      change.watch and layout.watch are set apart on one element"; "motion('fade') is still the old writing, and a spec with
      keyframes too"; a type test in the same file: `motion({ loop: 'spin' })` carries `// @ts-expect-error`.
- [ ] **Step 2: Run** `cd packages/ui-svelte && npx vitest run --config vite.config.ts src/lib/motion/motion.parity.integration.spec.ts`:
      FAIL.
- [ ] **Step 3: Implement.** Rewrite the TSDoc of `motion` for the new writing, with the model's five lines of §5.4 as examples.
- [ ] **Step 4: Run** the file of Step 2, `src/lib/motion/motion.spec.ts` and `motion.integration.spec.ts` (unedited), and
      `npx svelte-check --tsconfig ./tsconfig.lib.json --fail-on-warnings`: PASS.
- [ ] **Step 5: Commit** `feat(ui-svelte): motion(what, live) takes every trigger and the target`.

### Task 6/16: Svelte (b), `transition:presence`, `present`, hydration, the controls, a component (spec §4.3 to §4.5; A3 to A6, A9, A10) — group G, after 5/16

Implementer: Haiku, effort `max`. Review: Sonnet (lifecycle).

**Files:**

- Modify: `motion.attachment.svelte.ts`, `motion.parity.integration.spec.ts`, `motion.parity.fixture.svelte` **[shared]**;
  `packages/ui-svelte/README.md` (its motion section)

**Interfaces:**

- Consumes: the attachment of Task 5.
- Produces:
  - `presence(node)` keeps its signature. It looks first for the attachment of the node that has a presence binding
    (`attachmentsOf(node)`, `binding('presence')`): `out` calls its `setPresent(false)` and gives the duration by the same
    getter (`binding('presence')?.handle?.duration || 1`); `in` calls `setPresent(true)`. Otherwise the legacy binding, as today;
  - `live.present` follows `hidden` through `setPresentByHidden(target, present, [attachment])`; an element absent when it
    attaches is `hidden` at once;
  - the presence is given in its object form with `enterOnAttach: false` when the element was in the page before the attachment
    (`!insertedByScript(target)`) or is attached again, unless `what.presence` sets `enterOnAttach` itself; unset otherwise;
  - controls: none is added. `getBinding(element, trigger)` and `attachmentsOf(element)` of `@udixio/motion` with `bind:this`.

- [ ] **Step 1: Write the failing tests**: **A3** (`{#if}` with `transition:presence`), **A4** (the fixture writes
      `hidden={!open}`; its server render, with `render` of `svelte/server`, is hidden and throws nothing), **A5** (content in the
      page before `hydrate`; an `{#if}` opened later), **A6**, **A9** (through `getBinding` and
      `attachmentsOf(element)[0].play({ trigger: 'change' })`), **A10** (a `Card`: its root carries the state and the pixels).
      Beside them: "the old and the new writing on one element: transition:presence waits for the new presence, and the old
      one is refused" (Review Focus 2); "after the exit the element has no attachment" (Review Focus 3); "an exit only
      (`presence: { exit }`) appears at once and leaves with its exit"; "transition:presence on an element with no presence
      has no duration"; "presence.enterOnAttach given by the author wins".
- [ ] **Step 2: Run** the parity file: the new cases FAIL. **Step 3: Implement**, and update the TSDoc of `presence`.
- [ ] **Step 4: Run** every spec of `src/lib/motion` (`npx vitest run --config vite.config.ts src/lib/motion`) and `svelte-check`:
      PASS.
- [ ] **Step 5: Commit** `feat(ui-svelte): transition:presence and present follow the attachment`.

### Task 7/16: the React and HTML cells of the parity table (spec §7.2; A1 to A10) — group G, beside the others

Implementer: Haiku, effort `high`. Review: none (tests of behaviour 5a delivered; the final review reads them).

**Files:**

- Create: `packages/ui-react/src/tests/Motion.parity.integration.spec.tsx` (A1 to A10),
  `packages/motion/src/connect-parity.browser.spec.ts` (A1 to A9)

**Interfaces:**

- Consumes: `Motion`, `useMotion`, `Presence` as they are; `connectMotion` and the `data-motion-*` attributes as they are.
- React: through `<Motion>` props, `motionRef` (`play`, `binding`), `onMotionStart`/`onMotionEnd`; A3 with `<Presence>`; A4
  and A5 with `renderToString` and `hydrateRoot` (as `Motion.triggers.spec.tsx` line 195 does); A10 with `as={Card}`.
- HTML: A2 and A7 change an attribute (`data-motion-change-watch`, `data-motion-loop-paused`, `data-motion-state`); A3 and A4
  set and remove `hidden`; A5 is an element present at `connectMotion()` against one inserted after; A6 inserts in a click
  handler; A8 is `addEventListener`; A9 is `attachmentsOf(element)[0].play(…)` and `getBinding`. Real pointer input
  (`userEvent`) for the held hover.

- [ ] **Step 1: Write the tests**, with the titles of "The parity table".
- [ ] **Step 2: Run** `cd packages/ui-react && npx vitest run --project unit src/tests/Motion.parity.integration.spec.tsx` and
      `cd packages/motion && MOTION_BROWSERS=chromium npx vitest run --project browser src/connect-parity.browser.spec.ts`:
      **PASS is expected** (5a delivered the behaviour). A cell that fails is a finding of 5a: report it with the failing
      assertion; do not weaken the test and do not patch the source here (N8).
- [ ] **Step 3: Commit** `test(motion): the React and HTML cells of the parity table`.

---

## Group H: the table, the pages, the fixture

### Task 8/16: the parity table and its script (spec §7.2) — group H, after 3/16 to 7/16

Implementer: Haiku, effort `high`. Review: Sonnet (the gate's criterion).

**Files:**

- Create: `packages/motion/scripts/parity-table.json`, `packages/motion/scripts/parity-table.test.mjs`

**Interfaces:**

- `parity-table.json`: `{ "files": { "react": …, "angular": …, "svelte": …, "html": … }, "rows": [{ "id": "A1", "scenario": …, "cells": ["react", "angular", "svelte", "html"] }, …] }`,
  with the four paths (from the repository root), the ten scenarios and the cells of "The parity table" (A10 has no `html`).
- A cell has its test when its file holds an `it(`, `test(` or `describe(` whose first argument is the string
  `<id>: <scenario>`, exactly, and not under `.skip` or `.todo`.

- [ ] **Step 1: Write the test** (`node --test`): "every cell of the parity table has its test" (the failure names each missing
      cell as `A3 angular`); "no parity file holds an id the table does not have, or a scenario worded differently"; "no cell is
      skipped"; "a cell that is not in the table has no test (A10 html)"; and, on a copy of the table with one more row, "a
      missing cell fails" (the check is a function the test calls twice).
- [ ] **Step 2: Run** `cd packages/motion && node --test scripts/parity-table.test.mjs`: PASS on the merged group G; a missing cell
      goes back to the task that owns it.
- [ ] **Step 3: Commit** `test(motion): the parity table of the four syntaxes, and the script that reads it`.

### Tasks 9/16 to 12/16: the Angular and Svelte readings of the pages (spec §4.4, §8; D1) — group H, side by side

Implementer: Haiku, effort `high`, one per task. Review: none; the look of each page is the orchestrator's (Step 6).

The four tasks have the same shape and differ by their pages:

| Task  | Pages (`apps/doc/src/pages/motion/`)             | Examples to write in `src/examples/angular/<name>.ts` and `src/examples/svelte/<name>.svelte`                                                                                                             | Tests of `motion-examples.test.mjs` to rewrite (by title)                                                                                                                                                                                |
| ----- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 9/16  | `_hover-press`, `_app-states`                    | `motion-hover-press`, `motion-focus`, `motion-hold-false`, `motion-two-axes`, `motion-app-states`                                                                                                         | "Hover and press: one attribute per trigger…" (its count of the sentence), "Focus, hold, App states: each example is in HTML and React, and Angular and Svelte show the sentence"                                                        |
| 10/16 | `_emphasis`, `_reveal`, `_scrub`, `_loop`        | `motion-change`, `motion-change-replay`, `motion-in-view`, `motion-pointer`, `motion-loop-paused`, `motion-loop-essential`; the inline scroll and pointer snippets of `_scrub`                            | "On change, In view, Scroll and pointer, Loop: each new example is in HTML and React, and Angular and Svelte have none", "The four pages name their new examples, each in its own block, with the Angular and Svelte sentence"           |
| 11/16 | `_layout`, `_shared-elements`, `_lists`, `_text` | `motion-layout-trigger`, `motion-layout-watch`, `motion-shared-element`, `motion-stagger`, `motion-split`                                                                                                 | "Layout trigger, layout watch, shared element, stagger and split: each is in HTML and React, and Angular and Svelte show the sentence", "The four pages show each new example, and Angular and Svelte read the sentence beside each one" |
| 12/16 | `_presence`, `_how-it-works`, `_tokens`, `_svg`  | `motion-presence-exit`, `motion-complete-timing`, `motion-complete-repeat`, `motion-complete-keyframes`, `motion-spring-own`, `motion-svg-trace`; the inline "exit written apart" snippets of `_presence` | none asserts the sentence there: add "Presence, How it works, Tokens, SVG: each example of the new model is in the four readings"                                                                                                        |

**Files (each task):**

- Create: the Angular and Svelte file of each example of its row. Angular: a standalone component
  `Motion<PascalName>Angular`, selector `docs-motion-<name>-angular`, importing `Motion` and the Udixio controls from
  `@udixio/ui-angular`. Svelte: the default export, importing `motion` (and `presence`) from `@udixio/ui-svelte`. Both as
  `motion-presence.ts` and `motion-presence.svelte` are written today.
- Modify: its pages: each `<ForFramework>` block that only holds the two "Arrives with step 5/8." fragments is deleted; each
  `MotionUsage` gains its `slot="angular"` and `slot="svelte"` islands (`client:visible`, or `client:load` where the React one is);
  an inline `<p slot="angular">` or `slot="svelte"` sentence becomes a `Code` block with the snippet in that syntax, and the prose
  beside it (`<p slot="react">…`) gains its Angular and Svelte paragraph; a title loses "(HTML and React for now)".
- Modify **[shared]**: `apps/doc/tests/motion-examples.test.mjs` (the tests of its row), `apps/doc/tests/pages.browser.test.mjs`
  (D1: each test "the preview of <example> plays …, in React and in HTML" of its pages runs in the four readings and says so in its
  title; an example of its row with no such test gets one, by example name through `previewOf`, never by position).

**Interfaces:**

- Consumes: the Angular inputs of Tasks 3 and 4 and Svelte's `motion(what, live)` of Tasks 5 and 6, as the model's §5.3 and §5.4
  write them. Each example shows the same thing as its React file, with the same motion names (`defineMotion` in the file),
  the same controls (Udixio components) and the same classes.
- An example that cannot be written with the public inputs (a missing input, a control the adapter lacks) is a finding: stop and
  report, do not work around it in the example.

- [ ] **Step 1: Rewrite the node tests** of the row: for each example, "its four files exist, and each names its trigger in its
      own syntax" (HTML `data-motion-<trigger>`, React the prop, Angular the `udx…` input, Svelte the key of `motion({ … })`),
      and "its page holds no 'Arrives with step 5/8.' and no '(HTML and React for now)'". Extend the browser tests (D1).
- [ ] **Step 2: Run** `cd apps/doc && node --test tests/motion-examples.test.mjs`: the row's tests FAIL.
- [ ] **Step 3: Write** the examples and edit the pages.
- [ ] **Step 4: Run** the node test: PASS. Against `astro dev`
      (`MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 --test-name-pattern="<the row's examples>" tests/pages.browser.test.mjs`,
      Chromium): PASS. Grep the native controls of the files touched.
- [ ] **Step 5: Commit** `docs(doc): the Angular and Svelte readings of <the pages>`.
- [ ] **Step 6 (orchestrator): Look** at each page in its Angular and Svelte readings, at 1280 and 375 px, in light, in dark and
      with reduced motion, beside the React one: the same thing must show. Findings go back to the implementer.

### Task 13/16: the page "Per breakpoint" (spec §4.6, §8) — group H, after 2/16, 4/16 and 6/16

Implementer: Haiku, effort `high`. Review: none; the look is the orchestrator's.

**Files:**

- Modify: `apps/doc/src/pages/motion/_per-breakpoint.astro`, `apps/doc/src/components/motion/scenes/Scopes.astro` (and
  `ScopesControls` if it names a class), `apps/doc/src/examples/{html,react,angular,svelte}/motion-scopes-breakpoints.*`,
  `apps/doc/tests/motion-examples.test.mjs` **[shared]** (one test added), `apps/doc/tests/pages.browser.test.mjs` **[shared]**
  (one test added)

**Interfaces:**

- Consumes: the variables of Task 1 and the utilities of Task 2.
- The page says: one variable per trigger (the ten words, `--udx-motion-state-<name>`, `--udx-motion-<defined>`), read at each
  play; `none` turns that trigger off; `--udx-motion-layout` takes `none` only; `--udx-motion: none` is the switch of the
  element; any defined motion fits (no "same kind"); a state reads it when it becomes active; the options of a trigger are not CSS.
  Its options table lists the variables and the utilities. The scene and the example keep their three cards ("Plain", "Fades from
  md", "Off") on `inView` with `md:motion-in-view-[fade-on-view]` and `motion-in-view-none`, in the four readings;
  `fade-on-view` is defined with no verb. One sentence says that `motion-[name]` still serves the old writing until it goes.

- [ ] **Step 1: Write the failing tests**: node, "Per breakpoint: the four readings name inView and the two utilities, and no
      verb"; browser, "per breakpoint: above md the second card fades and below it rises; the third card plays nothing" (the
      viewport is resized; the two are told apart by the computed `translate` at half of the play, sought).
- [ ] **Step 2: Run** them: FAIL. **Step 3: Implement.** **Step 4: Run**: PASS; grep the native controls.
- [ ] **Step 5: Commit** `docs(doc): per breakpoint, one variable and one utility per trigger`.

### Task 14/16: the four readings complete, and D3 (spec §8; D3) — group H, after 9/16 to 13/16

Implementer: Haiku, effort `high`. Review: none (the final review).

**Files:**

- Create: `apps/doc/tests/motion-step5-sentences.test.mjs`
- Modify: `apps/doc/src/pages/motion/_getting-started.astro`, `_choosing-an-api.astro`, `_troubleshooting.astro`, `_inspect.astro`, `_how-it-works.astro`, `_presence.astro`, `glossary.astro`, `loading-and-weight.astro`
  (line 27), `apps/doc/src/lib/motion-glossary.ts`; `packages/motion/README.md` (line 1104 and the adapters' sections);
  the MCP's bundled copy of the docs, by its own generation script (`packages/mcp`), not by hand

**Interfaces:**

- Each page that describes the new model in two readings gains its Angular and Svelte paragraphs and snippets (the syntax of the
  model's §5.3 and §5.4; the controls: `#m="udxMotion"` with `m.play({ trigger })` and `m.binding(trigger)` in Angular;
  `getBinding` and `attachmentsOf` with `bind:this` in Svelte; hydration: the server's mark in Angular,
  `hidden={!open}` written by the author in Svelte). The old writing's sections are left as they are: they go in 5c.
- `roadmap.astro` is not edited here: the gate does it.

- [ ] **Step 1: Write the failing test** (`node --test`): "no file of apps/doc/src, no README of a package and no file of the
      MCP's bundled copy holds 'Arrives with step 5/8' or 'React and HTML for now'" (D3; the failure lists file and line; the
      fixtures of earlier steps and `docs/superpowers` are not read); "each motion example of the new model has its four files"
      (every `examples/react/motion-*.tsx` that is not a `motion-fixture-*` has its `html`, `angular` and `svelte` file).
- [ ] **Step 2: Run** `cd apps/doc && node --test tests/motion-step5-sentences.test.mjs`: FAIL on what is left.
- [ ] **Step 3: Write** the pages and the README; regenerate the MCP's copy. **Step 4: Run**: PASS, and
      `node --test tests/motion-examples.test.mjs tests/motion-nav.test.mjs`: PASS.
- [ ] **Step 5: Commit** `docs(motion): the four readings of the new model, complete`.

### Task 15/16: the fixture page `step5-adapters` (spec §8; D2, N12, N13) — group H, after 4/16 and 6/16

Implementer: Haiku, effort `max`. Review: none; **the look is the orchestrator's** (Step 6).

**Files:**

- Create: `apps/doc/src/pages/motion/fixtures/step5-adapters.astro`,
  `apps/doc/src/examples/react/motion-fixture-step5-adapters.tsx`, `angular/motion-fixture-step5-adapters.ts`, `svelte/motion-fixture-step5-adapters.svelte`,
  `apps/doc/tests/motion-step5-adapters.browser.test.mjs`
- Consumes, unedited: `MotionPage.astro` with `docSidebar={false}` and `noindex`, `GateFeedback`, and the layout of
  `fixtures/components.astro` (one file per framework, the HTML reading written in the page and connected by `connectMotion`).

**Interfaces:**

- Produces: ten figures, `data-figure="A1"` to `"A10"`, each titled with its scenario, each holding the same card in its
  readings side by side, `data-reading="react|angular|svelte|html"` (A10: three), the card being `data-card`. Each reading has
  the control its scenario needs, a Udixio component with the same accessible name in the four (a `Switch` "Shown" for A3, A4
  and A6; a `Button` "Change" for A2 and A7; "Replay" for A9), and a line of text `data-readout` that says what the test
  reads: the trigger names of the attachment (A1), the count of start and end events (A8), "same attachment" (A2, A7). A3 holds
  three cards with `stagger` (N13). A5's cards are in the server HTML. The motions are defined by the page, prefixed `step5-`.

- [ ] **Step 1: Write the failing test** (`node --test`, Playwright, modelled on `motion-step5.browser.test.mjs` with its
      `hydratedAt`; per engine): "the page shows ten figures, each with its readings"; then per figure and per reading, one
      test named `<id> in <reading>: <scenario>`, which causes the scenario with real input and reads the DOM (A3: the three
      cards are still in the DOM at half of the longest exit and gone after it; brought back, one set is left, not `inert`; A5:
      no `motion-start` is recorded for the server cards, by a listener the page installs before hydration); "under reduced
      motion each figure still reaches its end state"; "the page is in neither the navigation nor the sitemap".
- [ ] **Step 2: Run** against `astro dev`
      (`cd apps/doc && MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/motion-step5-adapters.browser.test.mjs`):
      FAIL (404).
- [ ] **Step 3: Implement.** **Step 4: Run** the file in Chromium: PASS. Grep the native controls of the files touched.
- [ ] **Step 5: Commit** `feat(doc): the step 5b fixture page, each parity scenario in the four readings`.
- [ ] **Step 6 (orchestrator): Look**, with Playwright: 1280 and 375 px, light and dark, reduced motion; the four readings of a
      figure must behave alike to the eye. Findings go back to the implementer.

---

## Gate 2/3

### Task 16/16: verification, the measures, the report, gate 2/3 — orchestrator

**The rules of this gate** are the seven of spec §9 ("How a gate runs"), as Task 22/22 of the 5a plan wrote them: one commit, and
nothing merged while it runs; in parts, never as one script; each figure written in the report as its part ends, with its
command; a fix followed by a logged re-run of its file in the three engines; a test that fails under load gets a cause or a
written retry rule, never a re-run until green; no `pnpm install`, one build or one server at a time, merged worktrees removed
first; the gate ends with a look. **This gate is accepted on its tests** (spec §10, answer 5): the look is the orchestrator's.

- [ ] **Step 1: Freeze.** Every branch of Tasks 1 to 15 is merged; `git status` of the maintainer's checkout is recorded; the
      SHA is written. Remove the merged worktrees; write `df -h .` and `free -g`.
- [ ] **Step 2: Build**, `--parallel=1`: `npx nx build @udixio/motion --skip-sync`, then `@udixio/core`, `@udixio/theme`,
      `@udixio/tailwind`, `@udixio/ui-react`, `@udixio/ui-svelte`, `npx nx build ui-angular --skip-sync --exclude-task-dependencies`,
      `@udixio/mcp`.
- [ ] **Step 3: Unit and types**, serially: in `packages/motion` `npx vitest run --project unit`,
      `node --test scripts/*.test.mjs` (**`parity-table`**, `motion-variables` and the line caps among them),
      `npx tsc --noEmit -p tsconfig.spec.json`; in `packages/ui-react` `npx vitest run --project unit` and `tsc`;
      `cd packages/ui-angular && npx jest -c jest.config.cjs` and `tsc`; in `packages/ui-svelte`
      `npx vitest run --config vite.config.ts` and `svelte-check`; `packages/tailwind`'s suite; the unit suite of
      `packages/core` (unedited: `git diff --stat <base>..HEAD -- packages/core` is empty, or each line is explained).
- [ ] **Step 4: Browser, motion**, one file at a time, engines in series
      (`MOTION_BROWSERS=<engine> npx vitest run --project browser <file>`): first `played-motion` (B1) and
      `connect-parity` (the HTML column), then every other browser file of `packages/motion`, since Task 1 edits every
      binder: they pass unedited. `compositor.browser.spec.ts` in Chromium.
- [ ] **Step 5: Browser, core and React**, one file at a time (`CORE_BROWSERS=<engine> npx vitest run --project browser <file>`;
      `packages/ui-react`'s `browser` project in Chromium): unedited, they pass.
- [ ] **Step 6: The doc.** Build once
      (`cd apps/doc && npm run docgen && npm run docgen:check && node scripts/motion-api.mjs --check && npx astro build`; wait
      for a load below 4), serve it once, then one file and one engine at a time, with
      `MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/<file>`: `motion-step5-adapters`,
      `motion-step5`, `motion-step4`, `motion-trace`, `motion-step3-demo`, `motion-step3-react`, `motion`, `motion-page-claims`,
      `animation`, `pages`, `framework-urls`, `framework-tabs`, `components-box`, `recipes`, `sequences-hydration`; the node tests
      `motion-step5-sentences` (D3), `motion-examples`, `motion-no-disappear`, `motion-nav`, `motion-home`, `motion-markdown`,
      `motion-markdown-routes`, `built-site`. Stop the server.
- [ ] **Step 7: Sweeps.** The throwaway-tsconfig sweep of `apps/doc/AGENTS.md`, with `src/examples/angular/**` excluded as it
      says: no new error in a file 5b touched. `grep -rn "Arrives with step 5/8\|React and HTML for now" apps/doc/src packages/*/README.md packages/mcp/src`:
      nothing. `git diff --stat <base>..HEAD -- '**/*.spec.ts' '**/*.spec.tsx' 'apps/doc/tests'` read against N1 and N2: no other
      existing expectation changed. Nothing the old writing reads was removed: `git diff <base>..HEAD` of
      `packages/motion/src/index.ts` and of the two adapters' public files shows no export gone but the getter of N1.
- [ ] **Step 8: The measures** (spec §7.5; reported, not judged): `node scripts/size-report.mjs`, `npx size-limit --json`,
      `node scripts/page-weight.mjs`; every entry and both reference pages at the base of 5b and at the gate's commit, with the
      cause of each difference (the adapters: the attach wiring beside the legacy one; `core`, `states`, `drivers`: `playedMotion`).
- [ ] **Step 9: Look**, with Playwright, at 1280 and 375 px, in light, in dark and with reduced motion (D6):
      `/motion/fixtures/step5-adapters`; the pages of Tasks 9 to 14 in their Angular and Svelte readings beside the React one;
      `/motion/fixtures/components`. Criticise before calling it done; findings are fix tasks (Haiku), each followed by rule 4.
- [ ] **Step 10: The final review** (Sonnet, effort `high`) of the sub-step against spec §4, §6, §7 and the Review Focus, with
      both adapters read against `useMotion.ts` line by line for a rule that an adapter holds; its findings are fix tasks
      before the gate, each followed by rule 4.
- [ ] **Step 11: The report.** Add the section "Sub-step 5b: gate 2/3" to
      `docs/superpowers/reports/2026-12-03-motion-step5.md`: the SHA; the parts of Steps 2 to 8 with their figures and commands;
      the table "Re-runs"; the tests of rule 5; **the parity table, cell by cell, green or not**; B1, D1 to D3, D5 and D6, met or
      not; N1 to N13 and how each ended, with the designer's rulings; the measures; what is left for 5c. Commit
      `docs(superpowers): gate 2/3 of motion step 5/8`.
- [ ] **Step 12: The model.** What 5b decided beyond the model (N1, the export's `binding`; N4 and N5, the reading of a variable;
      N7, a Svelte attachment that runs again; N10 if it changed row A3) is carried into
      `docs/superpowers/specs/2026-11-28-motion-model-design.md` §9.3, through the designer.
- [ ] **Step 13: Gate 2/3.** The gate is green when the parity table is green (`parity-table.test.mjs` and every file it names,
      in its runner; the HTML column in three engines), D3 passes, and Steps 2 to 10 hold. The maintainer is told in French, with
      the report and the address of the fixture; he need not look. `roadmap.astro` then says 5b is done, and the plan of 5c is
      written from that `feat/anime`.
