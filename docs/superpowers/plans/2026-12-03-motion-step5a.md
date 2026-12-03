# Motion step 5a, every trigger (core, HTML, React): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the new model every trigger it still lacks, in the core of `@udixio/motion`, in HTML and in React: `focus`, the
app `states`, `hold: false`, `change` with `play({ trigger })`, `inView`, `pointer`, `loop` with the preset `spin`, the
`layout` rewritten as a trigger, and the target of an element (`stagger`, `split`, `shared`); load the engine with the main entry
before any of it is written; and end on gate 1/3, where the maintainer plays each new trigger on one fixture page, in React and in
HTML. Nothing the old model reads is removed (that is 5c), and Angular and Svelte get nothing (that is 5b).

**Architecture:** The first task makes `src/index.ts` import the engine statically: `attach` binds in its call, and the pending
attachments, the loader of the engine and React's request for it go. `attachment.ts` (1,506 lines) is then cut by binder, as a
pure move: it keeps `bindAttachment` and the slots, and `binders/event.ts`, `binders/state.ts` and `binders/driver.ts` take the
three contract binders. The facts of every built-in trigger become tables written once (`built-in-triggers.ts`), so that a new
trigger adds a row and no branch. Each new trigger is then one file: a `StateTrigger` (`triggers/focus.ts`), a pure function
(`binders/event-of.ts`), a binder of the engine (`binders/app-states.ts`, `change.ts`, `in-view.ts`, `layout.ts`), or a
trigger of the `drivers` entry (`triggers/pointer.ts`, `triggers/loop.ts`). The registry changes in one place only: `drive`
takes the plan of a period (`claims/drive.ts`). `target.ts` answers, for an event binder, on which elements a play goes and with
which delay. HTML (`html-attributes.ts`, `connect.ts`) and React (`Motion.tsx`, `useMotion.ts`) then read the same tables.

**Tech Stack:** TypeScript 5.9; WAAPI (`iterations: Infinity`, `:focus-visible`, `IntersectionObserver`); Vite library build with
shared chunks; Vitest 4 (`unit` on Node, `browser` with Playwright in Chromium, Firefox, WebKit); `size-limit` and
`size-report.json`; `node --test` (Node 24); React 19 on jsdom and its `*.integration.spec` files; Astro (`apps/doc`) with
`@udixio/ui-react` islands; Playwright for the doc's `*.browser.test.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-03-motion-step5-design.md` ("the spec"), §1 to §3, §6 to §9, with the maintainer's answers
of 2026-12-03 in its §10 ("ok" to the six recommendations). It implements a part of
`docs/superpowers/specs/2026-11-28-motion-model-design.md` ("the model") and follows
`docs/superpowers/specs/2026-12-01-motion-step4-design.md` ("the step 4/8 spec", whose §12 holds the "rulings"). Executors read the
spec section a task names; this plan does not repeat its rules, it fixes the files, names, signatures, tests and order. **Scope:
sub-step 5a and gate 1/3 only.** 5b and 5c get their own plans, written from the `feat/anime` that gate 1/3 accepted.

## Global Constraints

- **Repository rules**: `AGENTS.md` (`CLAUDE.md` holds the same text), `apps/doc/AGENTS.md`. SOLID: one responsibility per module,
  clear interfaces. No hardcoded value, no shortcut that leaves debt: fix the cause. **English in every file**: code, comments,
  commit messages, docs. Short TSDoc on every export, no comment that narrates history. The maintainer is spoken to in French.
- **Core owns the behaviour, the adapters stay thin.** Every rule of a trigger lives in `@udixio/motion`; `Motion.tsx` and
  `useMotion.ts` pass props to the one `attach` they already make and hold no rule. Angular and Svelte get no trigger in 5a: their
  unit suites pass **unedited**, and one that fails is a finding, not a test to rewrite. `packages/core` (the components) is not
  edited in 5a; its suites run at the gate because the main entry of `@udixio/motion` changes under it.
- **Git.** Each implementer works in its own Git worktree, on a branch based on the local `feat/anime` and named by kind
  (`feat/motion-step5a-<nn>-<slug>`, `refactor/…`, `test/…`, `docs/…`, `chore/…`), and may commit there. **The orchestrator
  merges** each finished and verified branch into `feat/anime`, in the order of this plan, and checks the contents of each
  commit. Uncommitted changes in the maintainer's checkout are preserved; if they prevent a safe merge, stop and ask. Never switch
  that checkout's branch, and never `git stash`, `git restore`, `git checkout -- <file>` or `git reset` there. Conventional
  Commits (they drive versioning and the changelog): `git commit -m "<message>" -- <explicit paths>`, new files staged first with
  `git add <path>`, moves with `git mv`, the message ending with the session's Co-Authored-By line. **No `pnpm install`** (the
  disk had 4.3 GB free on 2026-12-02), no new dependency; a worktree is removed once its branch is merged.
- **A task that depends on another starts from a `feat/anime` that holds the other's merge.** A step marked **[shared]** edits a
  file another task of the same group edits: its implementer rebases on `feat/anime` after the other task is merged, then does
  the step. Shared files: in `packages/motion` `src/index.ts`, `src/attach.ts`, `src/attachment.ts`,
  `src/built-in-triggers.ts`, `src/state-entry.ts`, `src/driver-entry.ts`, `src/binders/state.ts`, `src/binders/shared.ts`,
  `src/target.ts`, `size-report.json`, `motion-manifest.json`, `scripts/package-exports.test.mjs`, `README.md`; in
  `apps/doc` `scripts/motion-api.groups.mjs`, `src/data/motion-api.json`, `src/lib/motion-nav.ts`, `src/lib/motion-glossary.ts`,
  `tests/pages.browser.test.mjs`, `tests/motion-nav.test.mjs`.
- **The engine is WAAPI, through the registry** (spec §10, question 3, answered yes). Everything this sub-step replaces (the
  loop, "in view", "on change") is a plain tween made by the registry of claims; no anime.js, no other engine, no new
  mechanism: the mechanisms are the spec's (a hold is `holdKeyframe`; a loop is the driver's animation with a period). **The
  layout engine (the flight, FLIP) is not touched**: only what `trackLayout` takes changes. Anything beyond the spec goes back to
  the designer.
- **A motion on a page never throws** (ruling 16; spec §10, question 4): a loop with neither `paused` nor `essential` is not
  attached and is reported once in development, in every build.
- **Nothing old is removed.** `name`, `settled`, `paused`, the old `state`, `data-motion="a b"`, `LEGACY_ATTRIBUTES`,
  `createLoopBinding`, `createRevealBinding`, the verbs and the kinds stay as they are until 5c. `state` has two senses until
  5c: the new one where the element has `states` (spec §3.3). `enterOnAttach: true` on server-rendered content is not in this
  step (question 6: step 6/8).
- **Tests.** Every feature is tested: unit tests for its logic, a browser test for what a user sees or does. Test behaviour
  through the public interface (`attach`, `Attachment`, `claimsOf`, `defineMotion`, `defineTrigger`, the DOM, the events, the
  props of `Motion`). Mock or spy only what is outside the repository (the clock, the network, a browser API such as
  `IntersectionObserver` in case V4), **never a module of the project**. Whoever writes the code writes its tests. Existing tests
  are edited only where this plan names them (the table of Task 1/22; cases added to an existing file are additions, not edits).
- **Test conventions** (spec §7): real pointer and keyboard input through `userEvent` of `vitest/browser`; values read with
  `getComputedStyle`; `expectNoJump` (`src/test-utils/no-jump.ts`) against a twin for a discontinuity, never a threshold of the
  test's own; no test depends on real time (an animation is paused and sought with `currentTime`, or the scale is 4). **A timing
  is proved by the oracle** (`src/test-utils/oracle.ts`), with literals; never by a twin built with `planTiming`.
- **Who runs what.** Implementers run only light, targeted checks: the unit files of their task,
  `npx tsc --noEmit -p tsconfig.spec.json` in the package they touched, and at most one browser file in one engine
  (`MOTION_BROWSERS=chromium`). **The orchestrator** runs the heavy checks, **serially**, after each group: builds, the
  three-engine browser runs (**one file at a time**, engines in series), `size-limit`, the doc build and the doc suites (one
  browser test file at a time), Nx with `--parallel=1` (2 at most). At most two implementers that run a browser file work at the
  same time. Check `cut -d' ' -f1 /proc/loadavg` first: wait while above 6 (a doc build: below 4, and 3 GB of memory free).
- **Weight is an alert, never a constraint** (spec §7.5; the model, §3.9). No line of `.size-limit.mjs` has a `limit`. The alert is
  `size-report.json`, committed: its test fails when it is stale, and the repair is `node scripts/size-report.mjs`, never a
  change of code. The commit that regenerates it names the entries that moved and what moved them. **Nobody changes a design,
  moves code to another entry, shortens a message, drops or postpones a behaviour, or stops a task for a figure**, and no brief
  asks for it. The known move of this sub-step is the one of Task 1/22: the main entry carries the registry and the player.
- **Styles and docs controls.** Style with Tailwind classes and the theme's tokens: no `.css` file, no `<style>` block, no
  hardcoded colour, radius, spacing or duration; only what has no utility goes in a Tailwind v4 `@utility` that reads the theme's
  variables. Every control in `apps/doc` (pages, examples, fixtures) is a Udixio component; a native element only in the HTML
  example and for the element that is itself the animation.
- **Docs are part of the task.** The pages of `apps/doc` that describe a behaviour are written in the sub-step that changes it
  (spec §8). Each example exists in `src/examples/{html,react,angular,svelte}/`; in 5a the Angular and Svelte readings of a new
  trigger show "Arrives with step 5/8" (M11), which 5b removes.
- **Finished** means: tests pass, type checks add no error, files are formatted (`pnpm exec prettier --write <files>`, default
  width; from a worktree without `node_modules`, the `node_modules/.bin/prettier` of the maintainer's checkout), the docs in
  `apps/doc` are up to date, and anything visual has been looked at in a browser, in light and dark, and with reduced motion.
  Never claim "no regression" from tests and an HTTP 200 alone. Nothing type-checks `apps/doc`: after renaming or retyping a
  public name, grep `apps/doc` for the old one.
- **Subagents.** Implementation and review fixes: Haiku, effort `high` by default, `max` where marked. Reviews: Sonnet, effort
  `high`, for the tasks marked "Review: Sonnet" (logic or an interface); the others are covered by the final review (Task
  22/22). A design question found by anyone (architecture, a public interface, a mechanism, visual or motion direction, wording)
  goes back to the designer (Fable, `model: fable`, effort `medium`) through the orchestrator; difficult root-cause debugging goes
  to Opus, effort `medium`. `model` and `effort` are set explicitly for every subagent.
- **The spec changes only when a decision it records changes.**

### Brief block (paste into every implementer brief)

> - You work in your own worktree on a branch based on the local `feat/anime`. Commit only your paths:
>   `git commit -m "…" -- <paths>`, Conventional Commits, English. The orchestrator merges; you never touch another checkout.
>   No `pnpm install`.
> - Tests first: write the failing test, run it, see it fail for the right reason, then implement. Test behaviour through the
>   public interface; mock only what is outside the repository. Never mock a module of the project. Existing tests are edited
>   only where your task names them.
> - A timing is asserted with the oracle of `src/test-utils/oracle.ts` and literals; a discontinuity with `expectNoJump`. No
>   test waits on a timer: pause and seek, or set the scale to 4.
> - Animation: `@udixio/motion` on WAAPI, through the registry of claims, by the mechanism the spec names. No other engine, no
>   new mechanism, nothing of the layout engine: ask.
> - A motion on a page never throws: report once in development, and bind nothing.
> - Remove nothing the old model reads (`name`, the verbs, the kinds, `data-motion`); that is 5c.
> - Style with Tailwind classes and theme tokens; every control in `apps/doc` is a Udixio component. Before reporting a doc
>   task, grep `<button|<input|<select|role="tab"` in the files you touched and justify each native one.
> - Weight is reported, never a limit: change nothing for a figure.
> - Short TSDoc on every export you add. Format the files you changed with Prettier.
> - Run only the checks your task names. Never `nx build`, `astro build`, a whole suite or a second engine.
> - A question of design is not yours to settle: stop and report it with the two options you see.

## Review Focus

1. **A case "before the engine" that survives Task 1/22.** A queue, a `whenEngine`, an `arrivedLate` or an
   `engineModule()?.` left anywhere makes a path that no test reaches any more. The reviewer greps the eleven names of spec §3.1
   in `packages/*/src` and `apps/doc/src`, and reads the table of deleted tests of Task 1/22 row by row.
2. **A pure move stays pure** (Task 3/22). No test file, no export and no message changes; the diff of every moved function is
   its imports. The reviewer reads `git diff -M --stat` and the build's warnings, not the implementer's summary.
3. **A branch on a trigger's name.** After Task 4/22 no binder and no reader names a trigger in an `if` or a `switch`: a level,
   a module, an option, a kind or a live option is read from a table. The reviewer greps `=== 'hover'`, `=== 'press'` and the
   new names in `src/attachment.ts`, `src/attach.ts` and `src/binders/`.
4. **A live option that attaches again.** `watch`, `paused` and `state` change alone: a held hover must survive each (cases
   C3, L1, S1). A key that still holds a live option shows only as a hover that drops, in a browser.
5. **Something written inline.** `inView` waits in its first keyframe by a hold, and the loop runs through the registry:
   `element.style` stays empty (V1), and `getAnimations()` is empty after `detach` in every new browser file.
6. **The first `set` of a state.** `eventOf` must not fire for what is true already (H1: hovered at attach), and `focus`
   must say what is true already (an element focused at attach).
7. **The loop's guards carried, not rewritten.** Out of view, tab hidden, `paused`, reduced, `--udx-motion: none`, a scale of
   0, and the flash report: each is a case of L2 or L4, and `continuous.ts` is read against `triggers/loop.ts` guard by guard.
8. **Two senses of `state`.** With `states`, a change of `state` replays nothing; without, it replays as today (S4 and the
   React case of Task 17/22).

## Mismatches between the spec and the code, and gaps (2026-12-03)

Each is resolved here where the code leaves one reasonable choice. Those marked **designer** are put to the designer by the
orchestrator before the task that needs them starts; the default written here applies if the ruling does not change it. None is
a question for the maintainer.

| #   | Spec says                                                                                                                                          | Code or plan finds                                                                                                                                                                                                                                                                                                                                                                                                                                           | Plan                                                                                                                                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1  | §9: no test of step 3/8 or 4/8 changes its expectation in 5a; `attach.cold`, `coexistence.cold` and the loader's tests "go with the loader" in 5c. | With question 1 answered yes, the loader goes in the first task of 5a (§3.1): `attach.cold.browser.spec.ts`, `coexistence.cold.browser.spec.ts`, `preload-engine.spec.ts`, `engine-entry.spec.ts`, `feature-loader.spec.ts`, `legacy-claims.spec.ts`, `state-entry.cold`, `driver-entry.cold`, `feature-loader.cold-states*`, `feature-loader.cold-drivers` and React's `Presence.preload.spec.tsx` and `Motion.manualPlay.spec.tsx` assert the lazy engine. | They change in Task 1/22 and Task 2/22, against a table that maps each case to a new case or to a removed behaviour (the rule the spec writes for 5c, applied early).                                                                                 |
| M2  | §9, group A: "(3) the tables, beside".                                                                                                             | The tables' readers (`stateLevelOf`, `entriesOf`, `keyOf`, `definitionOf`) are in `attachment.ts`, which the cut moves.                                                                                                                                                                                                                                                                                                                                      | Task 4/22 runs after Task 3/22.                                                                                                                                                                                                                       |
| M3  | §9, group F: "HTML and React for each trigger (with its group)".                                                                                   | `html-attributes.ts`, `connect.ts`, `Motion.tsx` and `useMotion.ts` are one file each, and groups B, C and D run side by side.                                                                                                                                                                                                                                                                                                                               | Task 4/22 writes the types and the tables of every trigger; each trigger task proves itself through `attach`; HTML is one task and React one task of group F.                                                                                         |
| M4  | §6: `binders/event.ts`, `state.ts`, `driver.ts`; "a line cap per file is a script test".                                                           | The three binders share `eventsOf`, `showOf`, `startWatch`, `once`, `reportOnce` and `onReducedChange` with `bindAttachment`, and no cap is given. `bindAttachment` alone is about 500 lines.                                                                                                                                                                                                                                                                | The shared helpers go to `binders/shared.ts`. Caps: 400 lines per file of `src/binders/` and of `src/triggers/`; `attachment.ts` is capped at its size after the move, rounded up to the next 50.                                                     |
| M5  | §3.3 [Hyp]: a state whose index changes is "released and held again in one call of the registry", as `changeAtOnce` serves a driver.               | `ClaimRegistry` has no public door to `changeAtOnce`: it is internal to `claims/`.                                                                                                                                                                                                                                                                                                                                                                           | Task 7/22 writes S1 first, with a release then a hold made in one synchronous call. If S1 shows a jump, the task stops: a new method of the registry is the **designer**'s, and it is then written after Task 11/22 (alone on `claims/`).             |
| M6  | §3.9: the layout is "apart", it claims no channel.                                                                                                 | `TriggerFacts.contract` and `Binding.contract` are `'event' \| 'state' \| 'driver'`, and `TriggerFacts.level` is required.                                                                                                                                                                                                                                                                                                                                   | **Designer.** Default: the row of `layout` has `contract: 'event'` (a flight is one play, and `Binding.handle` is the flight's), and `TriggerFacts` gains `apart?: true`, with which `level` is not read.                                             |
| M7  | §3.5, §3.6: `play({ trigger: 'change' })` "replays the motion of a `change` or of an `inView`".                                                    | The reserved name is `in-view` (`trigger.ts`, `BUILT_IN_NAMES`); the key of `attach` is `inView`.                                                                                                                                                                                                                                                                                                                                                            | The name of a trigger is the kebab one everywhere it is a string: `binding('in-view')`, `play({ trigger: 'in-view' })`, `detail.trigger`, `data-motion-in-view`. `TriggerFacts` gains `key`, the property of `Triggers` (`inView`).                   |
| M8  | §3: the examples name `lift`, `wiggle`, `tilt`, `dim`, `half-turn`.                                                                                | None is a preset (`presets.ts`).                                                                                                                                                                                                                                                                                                                                                                                                                             | They are names the page defines, prefixed `step5-`: `step5-lift`, `step5-pulse`, `step5-dim`, `step5-glide` and `step5-breathe`. The docs and fixture define them with `defineMotion` or write the keyframes inline. No preset is added but `spin`.   |
| M9  | §3.8: `registerPresenceTrigger` becomes `registerBuiltInBinder(name, binder)`.                                                                     | `engine-entry.ts` exports `registerPresenceTrigger`.                                                                                                                                                                                                                                                                                                                                                                                                         | Renamed in Task 4/22, with no alias (the package is not published).                                                                                                                                                                                   |
| M10 | §3.8: `drive` takes "the plan of a period".                                                                                                        | No type is named.                                                                                                                                                                                                                                                                                                                                                                                                                                            | `period?: TimingPlan`, planned from the loop's timing on the driver contract; Task 10/22 fixes the exact call with its reviewer.                                                                                                                      |
| M11 | §7.4, D1: "each page of §8 has its four readings" in each sub-step.                                                                                | Angular and Svelte have no trigger of the new model before 5b.                                                                                                                                                                                                                                                                                                                                                                                               | In 5a, D1 is checked for HTML and React; the Angular and Svelte readings of a new trigger show "Arrives with step 5/8", which D3 removes in 5b.                                                                                                       |
| M12 | §3.6, §3.7: the HTML examples show `once`, `margin`, `area`, `axis`.                                                                               | The HTML forms of `amount`, `root`, `playWhenVisible`, `atEnd`, `interrupt`, `essential` and of the layout's `watch`, `timing` and `interrupt` are not written; neither are the default of the pointer's `axis` nor the values of the `axis` of `inView`.                                                                                                                                                                                                    | Each option is its kebab name after `data-motion-<trigger>-` (the rule of §3.11); the pointer's `axis` is `'x' \| 'y'`, `'x'` by default; the one of `inView` is `ViewAxis` (`'block'` by default). `data-motion-focus-within` with no value is true. |
| M13 | §3.10: `stagger="normal"` and `stagger={{ step: 'tight', origin: 'center' }}`.                                                                     | `StaggerOptions` holds `stagger`, `origin`, `reduced`, `phase`; no type of the element's `stagger` exists.                                                                                                                                                                                                                                                                                                                                                   | `Target.stagger` is `StaggerStep \| { step: StaggerStep; origin?: 'first' \| 'last' \| 'center' }`, with `StaggerStep = 'tight' \| 'normal' \| 'loose'`.                                                                                              |
| M14 | §3.5: `play({ trigger })` replays "now".                                                                                                           | For an `inView` that waits out of view, what the replay does to its hold is not said.                                                                                                                                                                                                                                                                                                                                                                        | It plays with `from: 'first'` and replaces the hold, as entering the view does; with `once: false` the hold is made again when the element next leaves.                                                                                               |
| M15 | §7.1: U5 in `attach.types.spec.ts`, U2 in `binders/event-of.spec.ts`; §7.2: `target.browser.spec.ts` and seven files of `triggers/`.               | None exists.                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Created by the task that owns the case. `split-load-failure.browser.spec.ts`, `coexistence.browser.spec.ts`, `connect-triggers.browser.spec.ts`, `triggers/states.browser.spec.ts` and `attach.browser.spec.ts` exist: cases are added.               |
| M16 | §8: the fixture is "under `fixtures/`, as `step4.astro` is", played "in React and in HTML" (§2).                                                   | `step4.astro` is React islands only.                                                                                                                                                                                                                                                                                                                                                                                                                         | `step5-triggers.astro` holds, for each figure, the React island and the same element written with `data-motion-*` attributes, side by side.                                                                                                           |
| M17 | The step's title: "core, HTML, React".                                                                                                             | `packages/core/src/lib/dom` imports nothing that Task 1/22 removes (a grep of `loadEngine`, `preloadEngine`, `engineModule` finds nothing there).                                                                                                                                                                                                                                                                                                            | "Core" is the core of `@udixio/motion`. `packages/core` is not edited; its three-engine suites run at the gate.                                                                                                                                       |
| M18 | §3.9: "a layout on an SVG element is reported, as today".                                                                                          | Today the legacy binding throws: `throw new TypeError(LAYOUT_ON_SVG)` (`bind.ts`, lines 353 and 685).                                                                                                                                                                                                                                                                                                                                                        | Ruling 16 holds for the new trigger: `layout` on an SVG element binds nothing and is reported once in development, with the sentence of `LAYOUT_ON_SVG`. The legacy binding keeps its throw until 5c.                                                 |

## Groups, gate and order

| Group | Tasks                                                            | Runs                    | Why not more parallel                                                                                                                        |
| ----- | ---------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| A     | 1/22 → [2/22 ∥ 3/22] → 4/22                                      | one lane, two wide once | 1 changes what every file imports. 2 is React and the docs; 3 moves `attachment.ts`; 4 edits what 3 moved.                                   |
| B     | 5/22 ∥ 6/22, then 7/22 (after 4/22)                              | two lanes, then one     | 5 owns a new trigger file, 6 a new pure function and a **[shared]** step in `attachment.ts`. 7 reads `Live.state` in `attachment.ts`.        |
| C     | 8/22 ∥ 9/22 (after 4/22), beside B and D                         | two lanes               | Each owns a new binder; the `play` overload of `attach.ts` is written by 8, and 9 gives its binder a `replay` once 8 is merged **[shared]**. |
| D     | 10/22 → 11/22; 12/22 beside (after 4/22), beside B and C         | two lanes               | 10 and 11 are alone on `claims/`. 12 owns `triggers/pointer.ts`; `driver-entry.ts` is **[shared]** with 11.                                  |
| E     | 13/22 ∥ [14/22 → 15/22] (after 8/22 and 9/22)                    | two lanes               | 13 is the layout; 14 and 15 both write `target.ts` and the event binders.                                                                    |
| F     | 16/22 ∥ 17/22 (after B to E), then 18/22 ∥ 19/22 ∥ 20/22 ∥ 21/22 | two lanes, then four    | 16 is HTML, 17 is React. The fixture and the pages need both; the three page tasks own disjoint pages.                                       |
| —     | **Gate 1/3**: Task 22/22, the maintainer plays the fixture page  | orchestrator            |                                                                                                                                              |

- B, C and D start together once Task 4/22 is merged: six implementers at most, **two at a time** on a browser file.
- Task reviews (Sonnet, effort `high`): 1, 3 to 17. The others (2, 18 to 21) are covered by the final review (Task 22/22).
- **After each group the orchestrator** merges the group's branches, then runs, serially: the builds
  (`npx nx build @udixio/motion --skip-sync`, then `@udixio/core`, `@udixio/ui-react`, `ui-svelte`,
  `npx nx build ui-angular --skip-sync --exclude-task-dependencies`, `@udixio/mcp`; `--parallel=1`); in `packages/motion`
  `npx vitest run --project unit`, `node --test scripts/*.test.mjs`, `npx tsc --noEmit -p tsconfig.spec.json`, and the group's
  new or changed browser files in the three engines (`MOTION_BROWSERS=<engine> npx vitest run --project browser <file>`, one
  file at a time, engines in series); then `node scripts/size-report.mjs` and `npx size-limit --json`, and writes every entry
  that moved, with its cause, in the ledger of the report. Each figure is written in the report **as the part ends**, with its
  command (rule 3 of the gate).

---

## Group A: the ground

### Task 1/22: the engine is loaded with the main entry (spec §3.1; question 1) — group A

Implementer: Haiku, effort `max`. Review: Sonnet (a public surface and a loading model move).

**Files:**

- Modify: `packages/motion/src/index.ts`, `attach.ts`, `feature-loader.ts`, `engine-entry.ts`, `legacy-claims.ts`,
  `claim-bridge.ts`, `animate.ts`, `state-entry.ts`, `driver-entry.ts`, `connect.ts`, `scope-entry.ts`, `layout/flush.ts`,
  `attachment.ts` (the one read of `record.arrivedLate`), `presence-state.ts` only if `holdAbsent` loses its last caller
- Modify: `packages/motion/.size-limit.mjs` (the lines `core`, `engine`, `core-new`), `size-report.json`,
  `scripts/package-exports.test.mjs`, `scripts/dist-closure.test.mjs`, `scripts/size-report.test.mjs`
- Modify (tests, by the table of Step 1): `src/attach.browser.spec.ts` (E1), `engine-entry.spec.ts`, `feature-loader.spec.ts`,
  `legacy-claims.spec.ts`, `scope.browser.spec.ts`, `layout.browser.spec.ts`, `shared-registry.browser.spec.ts`,
  `animate.cold.browser.spec.ts`, `scope.cold.browser.spec.ts`, `state-entry.cold.browser.spec.ts`,
  `driver-entry.cold.browser.spec.ts`, `feature-loader.cold-states*.browser.spec.ts`, `feature-loader.cold-drivers.browser.spec.ts`
- Delete (by the table of Step 1): `src/attach.cold.browser.spec.ts`, `src/coexistence.cold.browser.spec.ts`,
  `src/preload-engine.spec.ts`

**Interfaces:**

- Consumes: `bindAttachment`, `attachedViewsOf`, `registerBuiltInTrigger`, `registerPresenceTrigger` (`attachment.ts`);
  `claimsOf`, `settleClaims` (`claims.ts`); `presenceTrigger` (`triggers/presence.ts`).
- Produces: `attach(element, what, options?): Attachment` binds in its call; `Attachment.play` and `setPresent` act in their
  call; `Attachment.binding(trigger)` is defined at once for a trigger of the main entry.
- Produces: the main entry exports again `defineTrigger`, `resolveTrigger`, `definedTriggers`, `onTriggerDefined`,
  `BUILT_IN_FACTS`, `DEFINED_TRIGGER_FACTS`, `RESERVED_TRIGGER_WORDS`, `RESERVED_TRIGGER_PREFIXES`, `readMotion`,
  `claimsOf`, `settleClaims`, `attachedViewsOf`, `registerBuiltInTrigger`, `setStateTween`, `stateTween`.
  `@udixio/motion/engine` stays an entry of `package.json` and of `vite.config.mts`, and re-exports what it exports today.
- Removes (no alias): `loadEngine`, `preloadEngine`, `engineModule`, `whenEngine`, `provideEngine`, `EngineApi`;
  `AttachmentRecord.arrivedLate` and `AttachmentRecord.absent`; in `attach.ts` `Made.playsWaiting`, `Made.presenceWaiting`,
  `Made.absent`, `pending`, `bindPending`, `awaitEngine`; in `legacy-claims.ts` the `live` set and the loop of
  `adoptLegacyClaims` (a legacy claim is made in the registry at once); `ensureLegacyClaims` loses its reason, and goes if
  nothing calls it.
- Keeps lazy: `loadStates`, `loadDrivers`, `loadAttributes`, `loadAxisSplit`, `loadLayoutEngine`, `loadText` and their
  `*Module()` readers. `state-entry.ts` and `driver-entry.ts` import `registerBuiltInTrigger` and `defaultStateTween`
  statically (they land in a chunk the main entry shares) and register as they evaluate.

- [ ] **Step 1: Write the table of the tests that assert the lazy engine**, in the task's report and in the commit body: one row
      per `it(` of the files listed above, with "kept as it is", "rewritten as (new case)" or "the behaviour is removed: (which)".
      A case whose behaviour survives (a legacy play listed in the registry, a manual play covered by a legacy entry, a failed
      load of the `states` entry that the next attach retries) is rewritten, never dropped. The reviewer reads this table first.
- [ ] **Step 2: Write the failing tests.** In `src/attach.browser.spec.ts`, case E1: "an element attached in a click handler
      plays its entry in that task, and no engine chunk is requested" (a page that imported the main entry only; the requests
      are counted with `watchLoads` of `src/test-utils/module-loads.ts`); "binding('presence') is defined in the call of
      attach"; "play() made in the call of attach returns a handle that is not deferred". In `engine-entry.spec.ts`: "the main
      entry exports defineTrigger, resolveTrigger, onTriggerDefined, the trigger tables and readMotion", and "the engine entry
      re-exports the same objects". In `scripts/package-exports.test.mjs`: "dist/index.js reaches the claims and the player by
      static imports only" and "dist/states.js, dist/drivers.js and dist/attributes.js are reached by a dynamic import only".
- [ ] **Step 3: Run** `npx vitest run --project unit src/engine-entry.spec.ts` and
      `MOTION_BROWSERS=chromium npx vitest run --project browser src/attach.browser.spec.ts`: FAIL (E1: a chunk is requested).
- [ ] **Step 4: Implement**, in this order: the static imports of `index.ts`; `attach.ts` (bind in the call; delete the
      queues); `feature-loader.ts`; the two entries; `connect.ts`, `scope-entry.ts`, `layout/flush.ts`, `animate.ts` (each
      `engineModule()?.x` becomes a direct call); `legacy-claims.ts` and `claim-bridge.ts`. Then apply the table of Step 1.
- [ ] **Step 5: Grep** the eleven names of spec §3.1 (`pending`, `playsWaiting`, `presenceWaiting`, `arrivedLate`,
      `holdAbsent`, `loadEngine`, `whenEngine`, `preloadEngine`, `engineModule`, `EngineApi`, `provideEngine`) in
      `packages/motion/src`: only the `holdAbsent` of `presence-state.ts`, if the engine still calls it, is left. Report the list.
- [ ] **Step 6: Run** `npx vitest run --project unit` (the package's unit files), `npx tsc --noEmit -p tsconfig.spec.json`,
      then, in Chromium, one at a time: `src/attach.browser.spec.ts`, `src/attach-play.browser.spec.ts`,
      `src/coexistence.browser.spec.ts`: PASS.
- [ ] **Step 7 (orchestrator): build** `@udixio/motion`; `node --test scripts/*.test.mjs`; `node scripts/size-report.mjs`,
      `npx size-limit --json`, `node scripts/page-weight.mjs`: the main entry before and after, written in the ledger. Not judged.
- [ ] **Step 8: Commit** `feat(motion)!: the engine is loaded with the main entry, and attach binds in its call` (the body
      holds the table of Step 1, the removed exports, and the entries of `size-report.json` that moved with their cause).

### Task 2/22: React's `Presence` asks for nothing, and the docs say how the package loads (spec §3.1, §8) — group A, after 1/22, ∥ 3/22

Implementer: Haiku, effort `high`. Review: none (final review).

**Files:**

- Modify: `packages/ui-react/src/lib/motion/Presence.tsx` (the effect that calls `preloadEngine`, and its import)
- Modify: `packages/ui-react/src/tests/Motion.triggers.spec.tsx` (its `await loadEngine()`), `Motion.manualPlay.spec.tsx`
  (the case "loads no engine"), `Presence.integration.spec.tsx` (one case added)
- Delete: `packages/ui-react/src/tests/Presence.preload.spec.tsx`
- Modify: `apps/doc/src/pages/motion/loading-and-weight.astro`, `apps/doc/src/components/motion/WeightTable.astro` if it names
  the engine as a lazy entry, `apps/doc/scripts/motion-api.groups.mjs` **[shared]**, `apps/doc/src/data/motion-api.json`
  **[shared]** (regenerated), `packages/motion/README.md` **[shared]** (its loading section)

- [ ] **Step 1: Write the failing test** in `Presence.integration.spec.tsx`: "the first element a click shows inside a Presence
      plays its entry" (ruling 28 kept with no effect of `Presence`; the parity scenario A6 of spec §7.2). The case of
      `Motion.manualPlay.spec.tsx` becomes "an element that never calls play(source) attaches nothing"
      (`attachmentsOf(element)` is empty).
- [ ] **Step 2: Run** `cd packages/ui-react && npx vitest run src/tests/Presence.integration.spec.tsx src/tests/Motion.manualPlay.spec.tsx`:
      FAIL (the import of a removed export).
- [ ] **Step 3: Implement**; `git rm` the preload spec. **Step 4: Run** the two files and `src/tests/Motion.triggers.spec.tsx`,
      then `npx tsc --noEmit -p tsconfig.spec.json`: PASS.
- [ ] **Step 5: Docs.** `loading-and-weight`: the engine is part of the main entry; `states`, `drivers`, `attributes`,
      `axis-split`, `layout` and `text` load on first use; the sentence on "the first thing shown after a click" goes. Grep
      `apps/doc/src` for `loadEngine|preloadEngine|engineModule` and fix each sentence. Run
      `cd apps/doc && node scripts/motion-api.mjs && node scripts/motion-api.mjs --check` and `node --test tests/motion-examples.test.mjs`.
- [ ] **Step 6: Commit** `refactor(ui-react): Presence no longer asks for the engine`, then
      `docs(motion): the engine is part of the main entry`.

### Task 3/22: `attachment.ts` is cut by binder, as a pure move (spec §6; R1) — group A, after 1/22, ∥ 2/22

Implementer: Haiku, effort `high`. Review: Sonnet (Review Focus 2).

**Files:**

- Create: `packages/motion/src/binders/event.ts` (`bindEvent`), `binders/state.ts` (`bindState`, `stateLevelOf`),
  `binders/driver.ts` (`bindDriver`, `inertDriver`), `binders/shared.ts` (`eventsOf`, `Shown`, `showOf`, `once`,
  `startWatch`, `reportOnce`, `reportUnread`, `onReducedChange`; M4)
- Modify: `packages/motion/src/attachment.ts` (keeps `bindAttachment`, the slots, `bindDefined`, the keys, the registrations
  and `attachedViewsOf`), `scripts/package-exports.test.mjs` **[shared]**

**Interfaces:**

- Produces, each with the signature it has today in `attachment.ts`:
  `bindEvent(name, trigger: EventTrigger, first: TriggerRuntime, options: object, owner: object): TriggerBinding`,
  `bindState(name, trigger: StateTrigger, first, options, owner, rank: number): TriggerBinding`,
  `bindDriver(name, trigger: DriverTrigger, first, options, owner): TriggerBinding`.
- Produces (`package-exports.test.mjs`, case R1): "no file of src/binders or src/triggers is above 400 lines, and attachment.ts
  is at or below its cap"; "no file of src/binders imports attachment.ts" (the binders are below it).
- No export of `attachment.ts`, of the main entry or of `engine-entry.ts` changes.

- [ ] **Step 1: Write the failing test** R1 in `scripts/package-exports.test.mjs`. **Run**
      `node --test scripts/package-exports.test.mjs`: FAIL (`attachment.ts` is above its cap; `src/binders` does not exist).
- [ ] **Step 2: Move**, function by function, with no edit of a body. Set the cap of `attachment.ts` to its size after the
      move, rounded up to the next 50, and write the figure in the commit body.
- [ ] **Step 3: Run** R1, `npx tsc --noEmit -p tsconfig.spec.json`, the unit files `src/trigger.spec.ts` and
      `src/engine-entry.spec.ts`, and in Chromium, one at a time and **unedited**: `src/attach.browser.spec.ts`,
      `src/attach-play.browser.spec.ts`, `src/attachment-states.browser.spec.ts`, `src/triggers/states.browser.spec.ts`: PASS.
      `git diff --stat feat/anime -- 'packages/motion/src/**/*.spec.ts'` is empty.
- [ ] **Step 4: Commit** `refactor(motion): attachment.ts is cut by binder`.

### Task 4/22: the facts, the types and the registrations of every trigger of 5a, written once (spec §3.2, §3.8, §3.9, §3.10; U1, U5) — group A, after 3/22

Implementer: Haiku, effort `max`. Review: Sonnet (the public types of the sub-step).

**Files:**

- Modify: `packages/motion/src/built-in-triggers.ts`, `trigger.ts`, `attach.ts`, `attachment.ts`, `binders/state.ts`,
  `kind-bindings.ts`, `engine-entry.ts`, `index.ts`, `stagger.ts` (it uses the exported `StaggerStep`), `trigger.spec.ts`
- Create: `packages/motion/src/attach.types.spec.ts`

**Interfaces:**

- Produces (`built-in-triggers.ts`): `BUILT_IN_TRIGGERS` gains `'focus'`, `'change'`, `'in-view'`, `'pointer'`,
  `'loop'`, `'layout'`; `BUILT_IN_NAMES` of `trigger.ts` becomes `[...BUILT_IN_TRIGGERS, 'manual']`.
  `TriggerFacts` gains `readonly key: string` (the property of `Triggers`; M7), `readonly live?: readonly string[]` (the
  options left out of the comparison key), `readonly kind?: MotionKind` (the legacy kind it takes) and `apart?: true` (M6).
  Rows, as the spec gives them (`presence` and `scroll` keep today's row and gain `kind`: `presence` and `view`):

  | name             | key       | contract       | level | options                                                                | live     | reduced | module    | kind       |
  | ---------------- | --------- | -------------- | ----- | ---------------------------------------------------------------------- | -------- | ------- | --------- | ---------- |
  | `hover`, `press` | same      | state          | 5, 7  | `hold`                                                                 | —        | `end`   | `states`  | —          |
  | `focus`          | `focus`   | state          | 6     | `within`, `hold`                                                       | —        | `end`   | `states`  | —          |
  | `change`         | `change`  | event          | 8     | `watch`, `interrupt`, `atEnd`                                          | `watch`  | `none`  | `core`    | `emphasis` |
  | `in-view`        | `inView`  | event          | 8     | `once`, `root`, `margin`, `amount`, `axis`, `playWhenVisible`, `atEnd` | —        | `end`   | `core`    | `view`     |
  | `pointer`        | `pointer` | driver         | 3     | `area`, `axis`                                                         | —        | `none`  | `drivers` | —          |
  | `loop`           | `loop`    | driver         | 3     | `paused`, `essential`                                                  | `paused` | `none`  | `drivers` | `loop`     |
  | `layout`         | `layout`  | event, `apart` | —     | `timing`, `watch`, `interrupt`                                         | `watch`  | `none`  | `core`    | `layout`   |

  `APP_STATE_FACTS: { level: number; reduced: ReducedForm; module: 'states' }` (level `CLAIM_LEVELS.state`, `'end'`), and
  `APP_STATE_PREFIX = 'state-'`.

- Produces (`attach.ts`), exported by the main entry:

```ts
export interface StateOptions {
  hold?: boolean;
}
export interface FocusOptions extends StateOptions {
  within?: boolean;
}
export interface ChangeOptions {
  watch?: unknown;
  interrupt?: 'restart' | 'carry';
  atEnd?: 'release' | 'keep';
}
export interface InViewOptions {
  once?: boolean;
  root?: Element;
  margin?: string;
  amount?: number;
  axis?: ViewAxis;
  playWhenVisible?: boolean;
  atEnd?: 'release' | 'keep';
}
export interface PointerOptions {
  area?: Element | 'window';
  axis?: 'x' | 'y';
}
export type LoopOptions = { motion: MotionSource } & (
  { paused: boolean } | { essential: string }
);
export interface LayoutOptions {
  timing?: Timing;
  watch?: unknown;
  interrupt?: 'carry' | 'restart';
}
export type StaggerStep = 'tight' | 'normal' | 'loose';
export interface Target {
  stagger?:
    StaggerStep | { step: StaggerStep; origin?: 'first' | 'last' | 'center' };
  split?: SplitBy;
  shared?: string;
}
// Triggers gains: hover?: Of<StateOptions>; press?: Of<StateOptions>; focus?: Of<FocusOptions>;
//   states?: Readonly<Record<string, MotionSource>>; change?: Of<ChangeOptions>; inView?: Of<InViewOptions>;
//   pointer?: Of<PointerOptions>; loop?: LoopOptions; layout?: true | LayoutOptions;
// Live gains: state?: string | readonly (string | false | null | undefined)[] | null;
export type Attached = Triggers & Target & Live;
```

- Produces (`attachment.ts`): `type BuiltInBinder = (first: TriggerRuntime) => TriggerBinding` and
  `registerBuiltInBinder(name: string, binder: BuiltInBinder): void`, which replaces `registerPresenceTrigger` (M9; the
  presence binder narrows its runtime to `PresenceRuntime` itself). `Definition` becomes
  `{ builtIn } | { binder: BuiltInBinder } | { defined }`.
- Changes, with no behaviour change for the four triggers of today: `stateLevelOf(name)` reads the level of the row, else
  `CLAIM_LEVELS.state`; `entriesOf` walks `BUILT_IN_TRIGGERS` by the `key` of each row; `keyOf` leaves out the options the
  row lists as `live`; `usesStates` and `usesDrivers` of `attach.ts` become one
  `modulesOf(what: Attached): ReadonlySet<'states' | 'drivers'>` read from `module` (an attachment with `states` asks for
  `states`); `TakenKind.trigger` is `BuiltInTrigger`, and `syncKinds` reads `kind` from the row; `RESERVED_KINDS` of
  `attachment.ts` is derived from the same column.
- A built-in trigger whose binder is not registered yet is waited for, as today (`definitionOf`): between this task and the
  task of its trigger, an attachment that names it binds nothing. Task 16/22 adds the case that every row has its binder.

- [ ] **Step 1: Write the failing tests.** `trigger.spec.ts`, U1: "each built-in trigger has its facts and its reserved name";
      "no name is in BUILT_IN_TRIGGERS and not in BUILT_IN_FACTS, or the reverse"; "the key of each row is a key of Triggers" (a
      type test, with `satisfies`); "a live option is one of the options of its row"; "the levels of hover, focus and press are
      5, 6 and 7". `attach.types.spec.ts`, U5: `loop: 'spin'` and `loop: { motion: 'spin' }` carry `// @ts-expect-error`;
      `{ motion, paused: false }` and `{ motion, essential: '…' }` compile; `Attached` refuses an unknown key at the top
      (spec §7.3); `state: [open && 'open']` compiles.
- [ ] **Step 2: Run** `npx vitest run --project unit src/trigger.spec.ts` and `npx tsc --noEmit -p tsconfig.spec.json`: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Grep** `=== 'hover'|=== 'press'|=== 'scroll'|=== 'presence'` in `src/attachment.ts`,
      `src/attach.ts` and `src/binders/`: each hit left is justified in the report (Review Focus 3).
- [ ] **Step 5: Run** the two unit files, `tsc`, and in Chromium, one at a time, unedited: `src/attach.browser.spec.ts`,
      `src/coexistence.browser.spec.ts`, `src/triggers/states.browser.spec.ts`: PASS.
- [ ] **Step 6: Commit** `refactor(motion): the facts and the types of the built-in triggers are tables written once`.

---

## Group B: the states (after 4/22)

### Task 5/22: `focus` (spec §3.2; F1 to F3) — group B, ∥ 6/22

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/triggers/focus.ts`, `src/triggers/focus.browser.spec.ts`
- Modify: `packages/motion/src/state-entry.ts` **[shared]** (registers and exports `focusTrigger`)

**Interfaces:**

- Produces: `export const focusTrigger: StateTrigger<FocusOptions>`: `focusin` and `focusout` on the element; `set` is
  `element.matches(':focus-visible')`, or with `within` whether `document.activeElement` is inside the element and matches
  `:focus-visible`; the first `set` says what is true already. Registered with
  `registerBuiltInTrigger('focus', focusTrigger)` and bound by `bindState`, unedited, at the level of its row (6).

- [ ] **Step 1: Write the failing tests** (`focus.browser.spec.ts`, real `userEvent.tab()` and `userEvent.click()`).
      F1: "Tab to a link holds the frame" and "a mouse click on it holds nothing". F2: "with within, focus moving between two
      children holds the frame throughout" (no `motion-end` between the two, and `expectNoJump`). F3: "hover, focus and press on
      scale: the top is press, then focus, then hover, in each of the six orders", and "each release returns to the next with no
      jump". Also "an element focused at attach holds at once", "reduced motion shows the end frame at once",
      "getAnimations() is empty after detach".
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/triggers/focus.browser.spec.ts`: FAIL
      (nothing binds `focus`).
- [ ] **Step 3: Implement.** **Step 4: Run**: PASS; `npx tsc --noEmit -p tsconfig.spec.json`.
- [ ] **Step 5: Commit** `feat(motion): the focus trigger, on :focus-visible`.

### Task 6/22: `hold: false`, the event form of a state (spec §3.4; U2, H1) — group B, ∥ 5/22

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/binders/event-of.ts`, `src/binders/event-of.spec.ts`
- Modify: `packages/motion/src/attachment.ts` **[shared]** (`bindDefined` and the built-in state path),
  `src/triggers/states.browser.spec.ts` (cases added)

**Interfaces:**

- Produces: `eventOf<O>(trigger: StateTrigger<O>): EventTrigger<O>`, pure: its `watch` fires each time the `set` of the state
  goes from false to true; the first `set` fires nothing; the stop it returns is the state's.
- A state trigger (`hover`, `focus`, `press`, or one defined with `defineTrigger` under `triggers`) whose option `hold`
  is `false` is bound with `bindEvent(name, eventOf(trigger), …)`: level 8, `atEnd: 'release'`, reduced form `none`.
  `Binding.contract` is then `'event'`. `hold` is part of the comparison key: changing it attaches the trigger again.

- [ ] **Step 1: Write the failing unit tests** (U2): "fires on false to true only"; "the first set fires nothing, true or
      false"; "true then true fires once"; "stopping stops the watch of the state"; "the options reach the watch of the state".
      **Run** `npx vitest run --project unit src/binders/event-of.spec.ts`: FAIL.
- [ ] **Step 2: Write the failing browser cases** (H1, in `triggers/states.browser.spec.ts`): "hover with hold false plays
      once per enter and ends at rest"; "leaving half-way plays nothing and stops nothing"; "an element hovered at attach plays
      nothing"; "a defined state with hold false plays at level 8"; "reduced motion plays nothing"; "a motion that ends away
      from rest is reported" (`reportAway`). **Run** in Chromium: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** both: PASS; `tsc`. **Step 5: Commit**
      `feat(motion): hold false plays a state trigger as an event`.

### Task 7/22: the app states (spec §3.3; S1 to S3) — group B, after 5/22 and 6/22

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/binders/app-states.ts`, `src/triggers/app-states.browser.spec.ts`
- Modify: `packages/motion/src/attachment.ts` **[shared]** (`bindAttachment` gives `states` and the live `state` to the binder)

**Interfaces:**

- Produces (`binders/app-states.ts`):

```ts
export interface AppStatesRuntime {
  readonly element: MotionElement;
  readonly box: MotionElement;
  readonly owner: Attachment;
  readonly claims: ClaimRegistry;
  readonly states: Readonly<Record<string, MotionReading>>;
  reducedCause(): ReducedCause | null;
  onReducedChange(listener: () => void): () => void;
  readonly development: boolean;
}
export interface AppStatesBinding {
  set(state: Live['state']): void;
  update(runtime: AppStatesRuntime): void;
  binding(name: string): Binding | undefined;
  release(): void;
  detach(): void;
}
export function bindAppStates(first: AppStatesRuntime): AppStatesBinding;
```

- Each active name is a `claims.hold` whose source is `{ level: APP_STATE_FACTS.level, name: 'state-<name>', order, owner }`,
  `order` being its index in `state`. A defined state trigger keeps its `Slot.rank`, offset above the orders of the app
  states. `Attachment.binding('state-open')` gives the binding of the name; `motion-start` and `motion-end` carry
  `detail.trigger: 'state-open'`.
- `Attachment.update` with a new `state` and the same `states` attaches nothing again: the `set` of the binder is called.

- [ ] **Step 1: Write the failing tests.** S1: "state ['a', 'b'] then ['b', 'a'], both writing x: the later name shows, and
      the swap animates from the value shown with no jump" (`expectNoJump`; **this is the test of M5**). S2: "a state on x and a
      hover on y run side by side, and releasing the state leaves the hover untouched". S3: "a state removed while an entry
      plays: the entry ends at rest and nothing of the state is left". Also: "false, null and undefined items are skipped";
      "a name absent from states is reported once and holds nothing"; "a defined state stays above the app states";
      "binding('state-open').active follows state"; "a change of state keeps a held hover" (Review Focus 4); "reduced motion
      shows the end frame at once"; "getAnimations() is empty after detach".
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/triggers/app-states.browser.spec.ts`: FAIL.
- [ ] **Step 3: Implement**, the swap as one synchronous release and hold.
- [ ] **Step 4: Run.** If S1 fails on a jump only, **stop and report** (M5): the designer rules whether the registry gets a
      public door; do not add one.
- [ ] **Step 5: Commit** `feat(motion): app states, held at level 4 in the order of state`.

---

## Group C: the events (after 4/22, beside B and D)

### Task 8/22: `change`, and `play({ trigger })` (spec §3.5; C1 to C3) — group C, ∥ 9/22

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/binders/change.ts`, `src/triggers/change.browser.spec.ts`
- Modify: `packages/motion/src/attach.ts` **[shared]** (`Attachment.play`, `BoundAttachment.play`, `TriggerBinding`),
  `src/attachment.ts` **[shared]** (the registration, and the dispatch of `play({ trigger })`),
  `src/attach-play.browser.spec.ts` (cases added)

**Interfaces:**

- Produces: `export const bindChange: BuiltInBinder`, registered by `attachment.ts` with
  `registerBuiltInBinder('change', bindChange)` as it evaluates. Its `update(runtime)` compares
  `runtime.option('watch')` with the last one by `Object.is` and plays; the first value plays nothing.
  `interrupt: 'restart'` (default) plays `claims.play(…, { from: 'first' })`, `'carry'` `{ from: 'current' }`; `atEnd` is
  `'release'` by default.
- Produces: `TriggerBinding.replay?(): MotionHandle` (a binder that can be replayed gives it), and the overload
  `Attachment.play(what: { readonly trigger: string }): MotionHandle`: it calls the `replay` of the binding of the trigger;
  any name without one gives `cancelledHandle()` and one report in development. The handle is the registry's (`reverse()`
  works).

- [ ] **Step 1: Write the failing tests.** C1: "the first value plays nothing"; "a change plays once"; "a change during the
      play restarts from the first keyframe"; "with interrupt carry it continues from the value shown, with no jump". C2:
      "play({ trigger: 'change' }) replays"; "reversed at half-way, it ends on its first keyframe" (ruling 22). C3: "an
      update with the same watch and a new inline spec of equal content plays nothing and attaches nothing again" (a hover held
      on the element survives; `binding('change')` is the same object). In `attach-play.browser.spec.ts`: "play({ trigger })
      of a hover gives a cancelled handle and one report"; "of a name the attachment does not hold, the same". Also
      "reduced motion plays nothing and sends its events"; "change takes the kind emphasis: a legacy emphasis on the element is
      refused and reported".
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/triggers/change.browser.spec.ts`: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** both files, `tsc`: PASS.
- [ ] **Step 5: Commit** `feat(motion): the change trigger, and play({ trigger }) replays it`.

### Task 9/22: `inView` (spec §3.6; V1 to V4) — group C, ∥ 8/22

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/binders/in-view.ts`, `src/triggers/in-view.browser.spec.ts`
- Modify: `packages/motion/src/viewport.ts`, `src/attachment.ts` **[shared]** (the registration)

**Interfaces:**

- Produces (`viewport.ts`): `interface ViewOptions { root?: Element | null; margin?: string; amount?: number }` and
  `watchView(element: Element, axis: ViewAxis, onChange: (inView: boolean) => void, options?: ViewOptions): () => void`. One
  observer is shared per set of (axis, root, margin, amount); with no options the margin is the `ROOT_MARGIN[axis]` of today,
  and the three callers of today (`value-binding.ts`, `continuous.ts`, `sequence.ts`) are unchanged.
- Produces: `export const bindInView: BuiltInBinder`, registered under `'in-view'`. Out of view it holds the first keyframe
  (`claims.hold` by the trigger's own source, level 8, set at once); entering plays
  `claims.play(…, 'release', { from: 'first' })`; `once` is true by default; in view at attach it holds and plays nothing
  unless `playWhenVisible`; it gives `replay` (M14; **[shared]** with Task 8/22, which adds the field). Nothing is written in
  `element.style`.

- [ ] **Step 1: Write the failing tests.** V1: "below the fold the first keyframe is held unseen, and element.style is empty";
      "scrolled in, it plays once"; "with once false it plays at each entry, and holds again when it leaves". V2: "in view at
      attach it is at rest and nothing is held"; "with playWhenVisible it plays once". V3: "with root, margin and amount 0.5
      it plays when half of the box is inside the margin of the root, and not before". V4: "under reduced motion it is at rest
      and nothing is held"; "without IntersectionObserver the same" (the global is removed for the case: a browser API, outside
      the repository). Also "two elements with the same options share one observer, and two with another margin do not"
      (counted on a spied `IntersectionObserver` constructor); "play({ trigger: 'in-view' }) replays"; "inView takes the kind
      view"; "getAnimations() is empty after detach".
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/triggers/in-view.browser.spec.ts`: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** the file, then unedited `src/reveal.browser.spec.ts` and
      `src/loop.browser.spec.ts` (the callers of `watchView`): PASS; `tsc`.
- [ ] **Step 5: Commit** `feat(motion): the inView trigger, which waits in its first keyframe by a hold`.

---

## Group D: the drivers (after 4/22, beside B and C)

### Task 10/22: the `drive` of the registry takes a period (spec §3.8) — group D, alone on `claims/`

Implementer: Haiku, effort `max`. Review: Sonnet (the one change of the registry in 5a).

**Files:**

- Modify: `packages/motion/src/claims/types.ts`, `claims/drive.ts`, `claims/registry.ts`, `src/claims.browser.spec.ts`
  (cases added)

**Interfaces:**

- Produces:
  `ClaimRegistry.drive(source: ClaimSource, frames: readonly StyleKeyframe[], timeline: AnimationTimeline | null, range?: readonly [start: string, end: string], period?: TimingPlan): DrivenClaim`.
  With `period`, the animation of the driver runs on the document timeline over the period with `iterations: Infinity`;
  `timeline` and `range` are then not read, and `seek` does nothing.
- Produces: `DrivenClaim` gains `pause(): void` and `resume(): void` (no-ops without a period).
- Unchanged: level 3; the holds above are lifted and made again above the animation; a return above it follows it live
  (`driveClaimOn`, `liftAboveDriver`, `renewRunOn`). `claims/lifecycle.ts` stays at or below its cap of 650 lines (R3 of
  step 4/8).

- [ ] **Step 1: Write the failing tests** (`claims.browser.spec.ts`): "a driver with a period of 1000 ms shows 90 degrees at
      250 ms", by the oracle; "pause stops it where it is and resume goes on from there"; "a hold above a periodic driver
      covers it, and its release returns to the live value with no jump"; "stop removes its animation"; the existing cases of
      a driver without a period pass unedited.
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/claims.browser.spec.ts`: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** the file, `src/triggers/scroll.browser.spec.ts` (unedited),
      `node --test scripts/package-exports.test.mjs`, `tsc`: PASS.
- [ ] **Step 5: Commit** `feat(motion): a driver can run over a period, paused and resumed`.

### Task 11/22: `loop`, and the preset `spin` (spec §3.8; L1, L2, L4, and L3 from `attach`) — group D, after 10/22

Implementer: Haiku, effort `max`. Review: Sonnet (Review Focus 7).

**Files:**

- Create: `packages/motion/src/triggers/loop.ts`, `src/triggers/loop.browser.spec.ts`, `src/loop-flashes.ts` (`opacityCycles`
  moved out of `continuous.ts`, body unchanged, so that both loops import it)
- Modify: `packages/motion/src/continuous.ts` (the import only), `src/driver-entry.ts` **[shared]**, `src/presets.ts`,
  `src/presets.spec.ts`, `packages/motion/motion-manifest.json` **[shared]** (regenerated:
  `node scripts/generate-motion-manifest.mjs`)

**Interfaces:**

- Produces: `export const loopBinder: BuiltInBinder`, registered by `driver-entry.ts` with
  `registerBuiltInBinder('loop', loopBinder)`. It drives `claims.drive(source, frames, null, undefined, period)`; the period
  is the timing of the motion, else `{ duration: 'duration.extraLong4', easing: 'easing.linear' }`, multiplied by the scale.
- It carries the guards of `createLoopBinding` (`continuous.ts`) as they are: it rests while `viewedBox(element)` is out of
  view (`watchView`), while `document.visibilityState` is `hidden`, and while `paused` is true; it does not start under the
  reduced policy, `--udx-motion: none` or a scale of 0; development reports more than three flashes a second.
- `paused` is live: `update` pauses or resumes, and attaches nothing again. A value with neither `paused` nor `essential`
  binds nothing and is reported once in development; it never throws, in development or not.
- Produces (`presets.ts`): `export const spin: MotionRef<'spin', VerblessSpec>`, `[{ rotate: 0 }, { rotate: 360 }]` with the
  linear timing above, beside `rotate`. The legacy loop of `continuous.ts` keeps its behaviour.

- [ ] **Step 1: Write the failing tests.** L1: "a loop of spin shows 90 degrees at a quarter of its period" (the oracle;
      1000 ms); "paused set stops it where it is, and unset it goes on from there"; "a change of paused keeps a held hover".
      L2: "it rests out of view"; "it rests while the tab is hidden" (the visibility is changed by a command of the test
      browser, not by a mock of the project); "under reduced motion it shows nothing"; "with a scale of 0 it shows nothing";
      "with a scale of 4 its period is four times longer". L3: "a loop with neither paused nor essential is not attached, is
      reported once with development true, and does not throw with development false" (the value cast past the type). L4: "a
      loop whose opacity flashes four times a second is reported once". Also "a hover on rotate covers the loop and returns to
      it live"; "an essential loop runs without paused"; "loop takes the kind loop"; "getAnimations() is empty after detach".
      `presets.spec.ts`: "spin is verbless, rotates from 0 to 360 and has a linear timing".
- [ ] **Step 2: Run** `npx vitest run --project unit src/presets.spec.ts` and
      `MOTION_BROWSERS=chromium npx vitest run --project browser src/triggers/loop.browser.spec.ts`: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** both, then unedited `src/loop.browser.spec.ts` (the legacy loop),
      `node --test scripts/package-exports.test.mjs` (the caps of R1), `tsc`: PASS.
- [ ] **Step 5: Commit** `feat(motion): the loop trigger on the registry, and the preset spin`.

### Task 12/22: `pointer` (spec §3.7; P1, P2) — group D, beside 10/22 and 11/22

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/triggers/pointer.ts`, `src/triggers/pointer.browser.spec.ts`
- Modify: `packages/motion/src/driver-entry.ts` **[shared]** (registers and exports `pointerTrigger`)

**Interfaces:**

- Produces: `export const pointerTrigger: DriverTrigger<PointerOptions>`, with no `timeline`: `watch` listens to
  `pointermove` on the area (the element by default, another element, or `window`) and sets the place of the pointer along
  the axis, from 0 to 1 of the box of the area (the viewport for `'window'`), clamped. A pointer that leaves the area sets
  nothing. Registered with `registerBuiltInTrigger('pointer', pointerTrigger)`; bound by `bindDriver`, unedited.

- [ ] **Step 1: Write the failing tests** (a real pointer, moved to a position). P1: "at 0 %, 50 % and 100 % of the area the
      motion is at that progress", for the axis `x` and `y`, and for the element, another element and `window`; "outside the
      area the progress stays". P2: "a hover on the same channel covers the driver, and its release returns to the driver live
      with no jump". Also "reduced motion shows nothing"; "detach removes the listener and the animation".
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/triggers/pointer.browser.spec.ts`: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run**: PASS; `tsc`.
- [ ] **Step 5: Commit** `feat(motion): the pointer trigger, a driver with no timeline`.

---

## Group E: the layout and the target (after 8/22 and 9/22)

### Task 13/22: `layout` as a trigger, with the `shared` of the element (spec §3.9; Y1 to Y3) — group E

Implementer: Haiku, effort `max`. Review: Sonnet. **The flight engine is not edited** (Global Constraints).

**Files:**

- Create: `packages/motion/src/binders/layout.ts`, `src/triggers/layout.browser.spec.ts`
- Modify: `packages/motion/src/layout.ts` (the signature of `trackLayout`) and `src/layout/types.ts` (the type of
  `Item.spec`), `src/bind.ts` (its two calls of `trackLayout` build the object from the spec), `src/attachment.ts`
  **[shared]** (the registration; the `shared` of the description reaches the binder), `src/coexistence.browser.spec.ts`
  (Y3 added)

**Interfaces:**

- Produces: `interface LayoutFlight { readonly timing?: Timing; readonly interrupt?: 'carry' | 'restart' }` and
  `trackLayout(target: HTMLElement, flight: Readonly<LayoutFlight>, options: { runtime: MotionRuntime; development?: boolean; shared?: string }): LayoutTracking`.
  The flight reads only these two fields of the `LegacySpec` of today; nothing else of `layout/` changes.
- Produces: `export const bindLayout: BuiltInBinder`, registered under `'layout'`. It asks for the layout entry
  (`loadLayoutEngine`), calls `trackLayout` with the `shared` of the element, and on a change of the live option `watch`
  calls `LayoutTracking.flush()` after the update. `Binding.handle` is the flight's. `--udx-motion-layout: none` turns it
  off; a layout on an SVG element binds nothing and is reported once in development, with the sentence of `LAYOUT_ON_SVG`
  (`bind.ts`, exported), and does not throw (M18).
- `layout` takes the kind `layout`: with the old `name="reflow"` on the element, the legacy binding is refused and reported.

- [ ] **Step 1: Write the failing tests.** Y1: "three items with layout, one removed with presence: the neighbours fly";
      "layout with watch and a width that changes: the element flies when watch changes and not before". Y2: "two elements
      with one shared, one leaving and one entering: the entering one starts from the box of the other". Y3 (in
      `coexistence.browser.spec.ts`): "layout with the old reflow on one element: one flight, the legacy one refused and
      reported". Also "a timing and interrupt restart reach the flight"; "--udx-motion-layout: none flies nothing";
      "a layout on an SVG element binds nothing, is reported once, and does not throw"; "a held hover composes with the flight" (one case of the kind of
      `layout-held-state.browser.spec.ts`, on the new trigger).
- [ ] **Step 2: Run** `MOTION_BROWSERS=chromium npx vitest run --project browser src/triggers/layout.browser.spec.ts`: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** the new file and Y3, then unedited `src/layout.browser.spec.ts`,
      `src/layout-held-state.browser.spec.ts`, `src/shared.browser.spec.ts`: PASS; `tsc`.
- [ ] **Step 5: Commit** `feat(motion): layout is a trigger, and shared is the element's`.

### Task 14/22: the target, and `stagger` on the element (spec §3.10; U4, T1) — group E, ∥ 13/22

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/target.ts`, `src/target.browser.spec.ts`
- Modify: `packages/motion/src/stagger.ts`, `src/stagger.spec.ts` (cases added), `src/attach.ts` **[shared]**
  (`TriggerRuntime.target`), `src/attachment.ts` **[shared]**, `src/triggers/presence.ts`, `src/binders/in-view.ts`

**Interfaces:**

- Produces (`target.ts`):

```ts
export interface TargetPlay {
  readonly element: MotionElement;
  readonly claims: ClaimRegistry;
  readonly delay: number;
}
export function playOnTarget(
  runtime: TriggerRuntime,
  phase: 'enter' | 'exit' | undefined,
  play: (to: TargetPlay) => MotionHandle,
): MotionHandle;
```

It answers on which elements the play goes and with which delay each, and returns the composition of the plays
(`composeHandles`). Without `stagger` and `split` it calls `play` once, in its call, with a delay of 0. The registry knows
nothing of it.

- Produces: `TriggerRuntime.target: Readonly<Target>`, read as it is now.
- Changes (`stagger.ts`): the `group` of `staggered(target, group, options, play)` is `object | string`, and
  `staggerGroupOf(trigger: string): string` gives the group of a trigger; the partition is then by (scope, trigger, phase).
  The legacy callers of `bind.ts` pass a definition, as today.
- A cascade delays `presence` (enter and exit apart) and `in-view`; never a state, a driver, a `change` or a manual play.
  The delay is the play's: an exit played backwards takes the delay of the cascade and none of its entry's own (ruling 13).
  `motion-start` and `motion-end` are sent once, on the element.

- [ ] **Step 1: Write the failing unit tests** (U4, `stagger.spec.ts`): "same scope, trigger and phase in one task are one
      group"; "a different trigger is another group"; "a different phase is another"; "a different scope is another";
      "the delay is rank times the own step of the element, capped". **Run**
      `npx vitest run --project unit src/stagger.spec.ts`: FAIL.
- [ ] **Step 2: Write the failing browser tests** (T1): "five items with stagger entering in one task, two of them with another
      motion: one cascade by visual rank, each on its own step"; "leaving, the exit is another cascade"; "an exit played
      backwards takes the delay of the cascade only"; "a hover on a staggered element has no delay"; "inView with stagger
      cascades the elements that enter the view in one task"; "reverse() of a staggered play reverses it" (the [Hyp] of
      §3.10); "motion-start is sent once per element"; "the stagger that the legacy preset rise carries is not read: without a stagger on the element, inView has no delay" (spec §3.6). **Run**
      `MOTION_BROWSERS=chromium npx vitest run --project browser src/target.browser.spec.ts`: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** both, then unedited `src/stagger.browser.spec.ts`,
      `src/triggers/presence.browser.spec.ts`, `src/triggers/in-view.browser.spec.ts`: PASS; `tsc`.
- [ ] **Step 5: Commit** `feat(motion): stagger is the element's, and one module says where a play goes`.

### Task 15/22: `split` on the element (spec §3.10; T2, T3) — group E, after 14/22

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/target.ts`, `src/target.browser.spec.ts` (T2 added), `src/split-load-failure.browser.spec.ts`
  (T3 added), `src/attach.ts` **[shared]** (an attachment with `split` asks for the `text` entry: `loadText`),
  `src/binders/change.ts`, `src/attachment.ts` **[shared]** (the manual play of the attachment goes through `playOnTarget`)

**Interfaces:**

- With `split`, `playOnTarget` gives one `TargetPlay` per piece: `textModule().splitText(element, { by })` cuts the element
  once (`getSplit` after), each piece plays through `claimsOf(piece)`, at `tight`, or at the `stagger` of the element,
  which then orders the pieces and not the element among its siblings.
- It serves the plays of `presence`, `in-view`, `change` and the manual plays of the attachment; a state or a driver moves the
  element whole. While the `text` entry loads, the first keyframe is held on the whole element; if the load fails the element
  plays whole and development says so once (ruling 10). `detach` forgets the claims of every piece.

- [ ] **Step 1: Write the failing tests.** T2: "split words with inView: the words play in cascade at tight"; "a hover on the
      same element moves the element whole"; "with stagger normal the pieces are ordered at normal, and the element has no delay
      among its siblings"; "change replays on the pieces"; "a manual play goes to the pieces"; "detach leaves no animation
      on any piece"; "while the text entry loads, the whole element is held in the first keyframe". T3
      (`split-load-failure.browser.spec.ts`, with `watchLoads`): "the text entry failing to load: the element plays whole, and
      one report".
- [ ] **Step 2: Run** in Chromium, one file at a time: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run** both, then unedited `src/text.browser.spec.ts` and `src/split-play.browser.spec.ts`: PASS; `tsc`.
- [ ] **Step 5: Commit** `feat(motion): split is the element's, and event plays go to its pieces`.

---

## Group F: HTML, React, the fixture and the pages (after B to E)

### Task 16/22: the HTML reading of every trigger and of the target (spec §3.11, §3.3; U3, S4, L3) — group F, ∥ 17/22

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/src/html-attributes.ts`, `src/html-attributes.spec.ts`, `src/connect.ts`,
  `src/connect-triggers.browser.spec.ts` (cases added), `src/triggers/loop.browser.spec.ts` (L3 from HTML added),
  `src/trigger.spec.ts` (the last case of U1), `packages/motion/README.md` **[shared]**

**Interfaces:**

- Produces: `BUILT_IN_OPTIONS` has a row per `BuiltInTrigger`, each the kebab form of the `options` of the row in
  `BUILT_IN_FACTS` (a unit case proves the two agree): `focus: ['within', 'hold']`, `hover` and `press: ['hold']`,
  `change: ['watch', 'interrupt', 'at-end']`,
  `'in-view': ['once', 'root', 'margin', 'amount', 'axis', 'play-when-visible', 'at-end']`, `pointer: ['area', 'axis']`,
  `loop: ['paused', 'essential']`, `layout: ['watch', 'timing', 'interrupt']`.
- `readTriggerAttributes` returns, beside what it returns today: each new trigger; `states` from every
  `data-motion-state-<name>` and `state` from the words of `data-motion-state` (only where at least one
  `data-motion-state-<name>` is present: without one, `data-motion-state` keeps its old replay); `stagger`
  (`data-motion-stagger`), `split` (`data-motion-split`), `shared` (`data-motion-shared`); `layout: true` for a bare
  `data-motion-layout`. An option that is an element (`in-view-root`, `pointer-area`) is a selector read as
  `scroll-container` is: one `elementOf(element: Element, suffix: string, report: Report): Element | undefined` replaces
  `containerOf`; `data-motion-pointer-area="window"` is the word. A boolean with no value is true (M12).
- `STARTING_TRIGGERS` (`connect.ts`) stays `[...BUILT_IN_TRIGGERS, 'presence-exit']`, which now holds every new name, and
  an attribute that starts with `data-motion-state-` starts an attachment. The observer watches the live attributes
  (`data-motion-state`, `data-motion-change-watch`, `data-motion-loop-paused`, `data-motion-layout-watch`): their change is
  an `Attachment.update`, never a new attachment. `data-motion="a b"` and `LEGACY_ATTRIBUTES` are untouched.

- [ ] **Step 1: Write the failing unit tests** (U3, `html-attributes.spec.ts`): one case per attribute of spec §3.2 to §3.10,
      each asserting the exact description (`data-motion-focus="lift" data-motion-focus-within` gives
      `{ focus: { motion: 'lift', within: true } }`; `data-motion-loop="spin"` alone gives `{ loop: { motion: 'spin' } }`,
      which the binder refuses); "a boolean that is neither true nor false is reported"; "a selector that matches nothing is
      reported and the default applies"; "an undeclared option is reported"; "data-motion-state without a
      data-motion-state-(name) is not read"; "BUILT_IN_OPTIONS agrees with BUILT_IN_FACTS". In `trigger.spec.ts`: "every row
      of BUILT_IN_FACTS resolves to a binder once its module has evaluated". **Run**
      `npx vitest run --project unit src/html-attributes.spec.ts src/trigger.spec.ts`: FAIL.
- [ ] **Step 2: Write the failing browser cases** (`connect-triggers.browser.spec.ts`). S4: "data-motion-state changed by the
      page holds and releases the named states"; "an element with no data-motion-state-* keeps the old replay". One case per
      trigger: "an element with data-motion-(trigger) inserted after connect is attached, and detached when it is removed".
      "a change of data-motion-change-watch plays, and attaches nothing again"; "data-motion-loop-paused pauses and resumes".
      L3 (`loop.browser.spec.ts`): "data-motion-loop=spin alone is not attached, is reported once, and does not throw".
      **Run** in Chromium, one file at a time: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** the four files, then unedited `src/connect.browser.spec.ts`: PASS; `tsc`.
- [ ] **Step 5: README**: the table of the trigger attributes, one row per attribute. **Commit**
      `feat(motion): every trigger and the target are read from the markup`.

### Task 17/22: React, one prop per trigger and option (spec §3.11; the type test of the model's §5.2) — group F, ∥ 16/22

Implementer: Haiku, effort `high`. Review: Sonnet (public props).

**Files:**

- Modify: `packages/ui-react/src/lib/motion/Motion.tsx`, `packages/ui-react/src/lib/hooks/useMotion.ts`,
  `packages/ui-react/src/tests/Motion.triggers.spec.tsx`, `Motion.types.spec.tsx`, `useMotion.integration.spec.tsx` (cases
  added in each)

**Interfaces:**

- Produces: `MotionOwnProps` gains `change?: Triggers['change']`, `inView?: Triggers['inView']`,
  `focus?: Triggers['focus']`, `pointer?: Triggers['pointer']`, `looping?: Triggers['loop']` (not `loop`, a native
  attribute of media elements), `layout?: Triggers['layout']`, `states?: Triggers['states']`, `stagger?: Target['stagger']`,
  `split?: Target['split']`. `state` and `shared` exist: they are passed to `attach` too. `UseMotionTriggers` gains the
  same keys.
- `triggersOf` of `useMotion.ts` passes them to the one `attach` it makes; a change of `state`, of `change.watch`, of
  `looping.paused` or of `layout.watch` is an `Attachment.update`. **Where `states` is given, a change of `state` calls
  no `play()`**; without `states` it replays as today.
- `MotionControls.play` takes `{ trigger: string }` and forwards it to `Attachment.play`.
- `name`, `settled`, `paused` and the top `restoreFocus` are untouched.

- [ ] **Step 1: Write the failing tests.** `Motion.triggers.spec.tsx`: one case per new prop, "(prop) reaches attach, and the
      element is detached on unmount" (read through `attachmentsOf` and `triggerNamesOf`, no mock of `@udixio/motion`);
      "a change of state with states updates in place: the attachment is the same object"; "a change of state without states
      replays the listed motion"; "motionRef.play({ trigger: 'change' }) returns the handle of the attachment".
      `useMotion.integration.spec.tsx`: "a held hover survives a change of watch, of paused and of state" (the parity
      scenario A7). `Motion.types.spec.tsx`: `looping="spin"` carries `// @ts-expect-error`; **for each Udixio component
      exported by `@udixio/ui-react`, one case** "no own prop of Motion hides a prop of (Component) given through as"
      (`keyof MotionOwnProps & keyof ComponentProps<typeof Component>` is `never`, or the listed, justified exceptions).
- [ ] **Step 2: Run** `cd packages/ui-react && npx vitest run src/tests/Motion.triggers.spec.tsx src/tests/useMotion.integration.spec.tsx`
      and `npx tsc --noEmit -p tsconfig.spec.json`: FAIL.
- [ ] **Step 3: Implement.** A new prop that hides the prop of a component is a finding for the designer (a rename is a public
      interface), not a fix of the implementer's.
- [ ] **Step 4: Run** the files of Step 2 and `src/tests/Motion.spec.tsx`, `src/tests/useMotion.spec.tsx` (unedited): PASS.
      Grep `apps/doc/src` for a `<Motion` or a `useMotion` that passes `state` together with `states`: none before Task 18/22.
- [ ] **Step 5: Commit** `feat(ui-react): Motion and useMotion take every trigger and the target`.

### Task 18/22: the fixture page `step5-triggers` (spec §8; D2) — group F, after 16/22 and 17/22

Implementer: Haiku, effort `max`. Review: none; **the look is the orchestrator's** (Step 6), and a question of visual
direction goes to the designer.

**Files:**

- Create: `apps/doc/src/pages/motion/fixtures/step5-triggers.astro`, `apps/doc/src/components/motion/Step5Figures.tsx`,
  `apps/doc/tests/motion-step5.browser.test.mjs`
- Consumes, unedited: `ElementTrace.tsx` (`start="replay"`), `ProgressTrace.tsx`, `ReplayButton.tsx`,
  `useReducedMotion.ts`, `MotionPage.astro` with `docSidebar={false}` and `noindex`. The filter of `/motion/fixtures/` in
  `astro.config.ts` already keeps the page out of the sitemap.

**Interfaces:**

- Produces: ten figures, in the order of spec §3, each with `data-figure="(id)"`: `focus`, `states`, `hold-false`,
  `change`, `in-view`, `pointer`, `loop`, `layout`, `stagger`, `split`. Each figure holds **the React element and the
  same element written in HTML** (`data-motion-*` attributes, connected by `connectMotion`), side by side and labelled (M16); a
  `ReplayButton` or the control the trigger needs (a `Switch` for `paused` and for a state, a `Button` that changes
  `watch`); a `ProgressTrace` fed by `ElementTrace` after a replay; and one sentence shown under reduced motion that says what
  the trigger does then. Udixio components and theme tokens only; the motions it names (`step5-lift`, `step5-pulse`, `step5-dim`, `step5-glide`, `step5-breathe`) are
  defined by the page (M8).

- [ ] **Step 1: Write the failing test** (`motion-step5.browser.test.mjs`, `node --test`, Playwright; modelled on
      `motion-step4.browser.test.mjs`, with its `hydratedAt` and `curvesOf`): "the page shows ten figures, each in React and in
      HTML"; per figure and per reading, "it plays" (the trigger is caused with a real input: `keyboard.press('Tab')`,
      `mouse.move`, a click on its control, a scroll) and "it has a curve after its replay"; "the loop pauses with its switch";
      "under reduced motion each figure shows its sentence" (`emulateMedia`); "the page is in neither the navigation nor the
      sitemap".
- [ ] **Step 2: Run** against `astro dev`
      (`cd apps/doc && MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/motion-step5.browser.test.mjs`):
      FAIL (404).
- [ ] **Step 3: Implement.** **Step 4: Run** the file in Chromium: PASS. Grep the native controls of the files touched.
- [ ] **Step 5: Commit** `feat(doc): the step 5a fixture page, every new trigger in React and in HTML`.
- [ ] **Step 6 (orchestrator): Look**, with Playwright: 1280 and 375 px, light and dark, reduced motion; criticise (the two
      readings side by side at 375 px, the traces, the controls, the sentences); findings go back to the implementer.

### Task 19/22: the pages (a): hover, focus, press, and app states (spec §8) — group F, after 16/22 and 17/22

Implementer: Haiku, effort `high`. Review: none (final review; wording questions to the designer).

**Files:**

- Modify: `apps/doc/src/pages/motion/_hover-press.astro` (titled "Hover, focus, press"; its address does not change)
- Create: `apps/doc/src/pages/motion/_app-states.astro` (titled "App states"); the examples `motion-focus`,
  `motion-hold-false` and `motion-app-states` in `apps/doc/src/examples/{html,react,angular,svelte}/`
- Modify: `apps/doc/src/lib/motion-nav.ts` **[shared]** (the new page and the new title), `apps/doc/src/lib/framework-url.ts` if
  it lists the pages, `apps/doc/tests/motion-nav.test.mjs` **[shared]**, `apps/doc/tests/pages.browser.test.mjs` **[shared]**
  (cases added, by example name), `apps/doc/src/lib/motion-glossary.ts` **[shared]**

- [ ] **Step 1: Write the failing tests**: `motion-nav.test.mjs`: "the navigation lists App states, and Hover, focus, press";
      `pages.browser.test.mjs` (D1, HTML and React; M11): "the preview of motion-focus plays on Tab", "of motion-hold-false on
      hover", "of motion-app-states on its switch"; `tests/motion-examples.test.mjs` finds each example in the four folders.
      **Run** `cd apps/doc && node --test tests/motion-nav.test.mjs tests/motion-examples.test.mjs`: FAIL.
- [ ] **Step 2: Write** "Hover, focus, press": `focus`, `within`, `hold: false`, the order of the three (press, focus,
      hover). "App states": `states` and `state`, the order, a computed frame, when CSS is enough, and the sentence that
      `state` has two senses until the old writing goes. Angular and Svelte: "Arrives with step 5/8".
- [ ] **Step 3: Run** the two node tests and, against `astro dev`, the cases added to `pages.browser.test.mjs`
      (`MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/pages.browser.test.mjs`): PASS. Grep the
      native controls.
- [ ] **Step 4: Commit** `docs(motion): hover, focus, press; app states`.

### Task 20/22: the pages (b): on change, in view, scroll and pointer, the loop (spec §8) — group F, ∥ 19/22

Implementer: Haiku, effort `high`. Review: none (final review).

**Files:**

- Modify: `apps/doc/src/pages/motion/_emphasis.astro` (titled "On change"), `_reveal.astro` ("In view"), `_scrub.astro`
  ("Scroll and pointer"), `_loop.astro`; `apps/doc/src/lib/motion-nav.ts` **[shared]** (three titles);
  `apps/doc/tests/pages.browser.test.mjs` **[shared]** (cases added), `apps/doc/tests/motion-nav.test.mjs` **[shared]**
- Create: the examples `motion-change`, `motion-change-replay`, `motion-in-view`, `motion-pointer`, `motion-loop-paused`,
  `motion-loop-essential` in the four folders

- [ ] **Step 1: Write the failing tests** (the three titles; one D1 case per example, HTML and React). **Run**
      `cd apps/doc && node --test tests/motion-nav.test.mjs tests/motion-examples.test.mjs`: FAIL.
- [ ] **Step 2: Write**: "On change" (`change`, `watch`, `interrupt`, the replay from a control with
      `play({ trigger: 'change' })`, "to leave it there, use a state"); "In view" (`inView` and its options, content above
      the fold, that nothing is written inline); "Scroll and pointer" (`pointer` beside `scroll`, the area, the axis, that
      leaving the area leaves the progress); the loop (the object form, `paused` or `essential`, `spin`, what is reported).
      The old writing of each page stays documented where the page teaches it, until 5c.
- [ ] **Step 3: Run** the node tests and the added browser cases: PASS. **Commit**
      `docs(motion): on change, in view, scroll and pointer, the loop`.

### Task 21/22: the pages (c): layout, shared, lists, text; the generated facts (spec §8) — group F, ∥ 19/22 and 20/22

Implementer: Haiku, effort `high`. Review: none (final review).

**Files:**

- Modify: `apps/doc/src/pages/motion/_layout.astro`, `_shared-elements.astro`, `_lists.astro`, `_text.astro`,
  `roadmap.astro`, `_presets.astro` (the tile of `spin` only); `apps/doc/tests/pages.browser.test.mjs` **[shared]** (cases
  added)
- Create: the examples `motion-layout-trigger`, `motion-layout-watch`, `motion-shared-element`, `motion-stagger`,
  `motion-split` in the four folders
- Modify: `apps/doc/scripts/motion-api.groups.mjs` **[shared]**, `apps/doc/src/data/motion-api.json` **[shared]**
  (regenerated), `packages/motion/README.md` **[shared]**, `docs/motion/reduced-render.md` (one row per new trigger: its
  reduced form), the bundled copy of the MCP (written by `packages/mcp/scripts/snapshot.ts` at the build of `@udixio/mcp`, which
  the orchestrator runs)

- [ ] **Step 1: Write the failing tests** (one D1 case per example, HTML and React; `node scripts/motion-api.mjs --check`
      fails while a new export has no group). **Run**: FAIL.
- [ ] **Step 2: Write**: `layout` and `watch`; `shared` on the element; `stagger` on the element and the group of a
      cascade (scope, trigger, phase); `split` on the element, and what a state does to a split element. Every new export of
      the main entry gets its group. The line of the roadmap that says 5a is done is written by Task 22/22, after the gate.
- [ ] **Step 3: Run** `cd apps/doc && node scripts/motion-api.mjs && node scripts/motion-api.mjs --check`,
      `node --test tests/motion-examples.test.mjs`, the added browser cases: PASS. **Commit**
      `docs(motion): layout, shared, stagger and split on the element`.

---

## Gate 1/3

### Task 22/22: verification, the measures, the report, gate 1/3 — orchestrator

**The rules of this gate** (spec §9, from what broke at step 4/8). They are not optional and not reordered:

1. **One commit.** The gate runs on one commit of `feat/anime`; its SHA heads the report section; **nothing is merged while
   the gate runs**. A fix restarts the parts it touches (rule 4), on a new SHA that the report names beside the first.
2. **In parts, never as one script**, serially: builds; then the unit suite of each package; then each browser file, one engine
   at a time; then the doc suites, one file and one engine at a time, on a site built once.
3. **Each figure is written in the report as its part ends**, with its command. Nothing is kept for the end of the session.
4. **A fix made during the gate is followed by a logged re-run of the file it fixes, in the three engines**, before the gate
   is called green. The report has a table "Re-runs": the SHA of the fix, the file, the engine, the result.
5. **A test that fails under load and passes alone is not re-run until green**: it gets a cause, or a written retry rule in
   its file, before the gate. It is listed in the report with which of the two it got.
6. **Disk and memory.** No `pnpm install`; one dev server or one build at a time; merged worktrees removed first
   (`git worktree list`, `df -h .` written in the report); `docgen` only where the packages are built.
7. **The gate ends with a look**, by the orchestrator first and then by the maintainer.

- [ ] **Step 1: Freeze.** Every branch of Tasks 1 to 21 is merged; `git status` of the maintainer's checkout is recorded;
      the SHA is written. Remove the merged worktrees; write `df -h .` and `free -g`.
- [ ] **Step 2: Build**, `--parallel=1`: `npx nx build @udixio/motion --skip-sync`, then `@udixio/core`,
      `@udixio/ui-react`, `ui-svelte`, `npx nx build ui-angular --skip-sync --exclude-task-dependencies`, `@udixio/mcp`.
- [ ] **Step 3: Unit and types**, serially: in `packages/motion` `npx vitest run --project unit`,
      `node --test scripts/*.test.mjs` (R1 among them), `npx tsc --noEmit -p tsconfig.spec.json`; in `packages/ui-react`
      `npx vitest run` and `tsc`; `cd packages/ui-angular && npx jest -c jest.config.cjs`; the Svelte suite and
      `svelte-check`; the unit suite of `packages/core`. Angular, Svelte and core are **unedited** since the base
      (`git diff --stat <base>..HEAD -- packages/ui-angular packages/ui-svelte packages/core` is empty, or each line is
      explained).
- [ ] **Step 4: Browser, motion**, one file at a time, engines in series
      (`MOTION_BROWSERS=<engine> npx vitest run --project browser <file>`): first the files of this sub-step
      (`attach`, `attach-play`, `claims`, `coexistence`, `connect-triggers`, `target`, `split-load-failure`, and in
      `triggers/` `focus`, `app-states`, `states`, `change`, `in-view`, `pointer`, `loop`, `layout`), with the cases
      E1, F1 to F3, S1 to S4, H1, C1 to C3, V1 to V4, P1 and P2, L1 to L4, Y1 to Y3 and T1 to T3 each written met or not; then
      every other browser file of `packages/motion`, one at a time. `compositor.browser.spec.ts` in Chromium.
- [ ] **Step 5: Browser, core**, one file at a time (`CORE_BROWSERS=<engine> npx vitest run --project browser <file>`): the
      components run on a main entry that now holds the engine; their specs pass unedited.
- [ ] **Step 6: The doc.** Build once
      (`cd apps/doc && npm run docgen && npm run docgen:check && node scripts/motion-api.mjs --check && npx astro build`; wait
      for a load below 4), serve it once (`npx astro preview --port 4322`), then one file and one engine at a time, with
      `MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/<file>`: `motion-step5`, `motion-step4`,
      `motion-trace`, `motion-step3-demo`, `motion-step3-react`, `motion`, `motion-page-claims`, `animation`, `pages`,
      `framework-urls`, `framework-tabs`, `components-box`, `recipes`, `sequences-hydration`; the node tests
      `motion-examples`, `motion-no-disappear`, `motion-nav`, `motion-home`, `built-site`. Stop the server.
- [ ] **Step 7: Sweeps.** The throwaway-tsconfig sweep of `apps/doc/AGENTS.md`; grep `apps/doc` and the adapters for the
      eleven names of spec §3.1 and for `registerPresenceTrigger`;
      `git diff --stat <base>..HEAD -- '**/*.spec.ts' '**/*.spec.tsx'` read against the table of Task 1/22: no other existing
      expectation changed.
- [ ] **Step 8: The measures** (spec §7.5; reported, not judged): `node scripts/size-report.mjs`, `npx size-limit --json`,
      `node scripts/page-weight.mjs`; every entry and both reference pages at the first commit of 5a and at the commit of the
      gate, with the cause of each difference (the main entry: the registry and the player; `states`: `focus`; `drivers`:
      `pointer` and `loop`).
- [ ] **Step 9: Look**, with Playwright, at 1280 and 375 px, in light, in dark and with reduced motion (D6):
      `/motion/fixtures/step5-triggers`, the pages of Tasks 2, 19, 20 and 21 in their HTML and React readings, and
      `/motion/fixtures/components` (the components on the new main entry). Criticise before showing; findings are fix tasks
      (Haiku), each followed by rule 4.
- [ ] **Step 10: The final review** (Sonnet, effort `high`) of the sub-step against spec §3, §6, §7 and the Review Focus; its
      findings are fix tasks before the gate, each followed by rule 4.
- [ ] **Step 11: The report.** Create `docs/superpowers/reports/2026-12-03-motion-step5.md` with the section "Sub-step 5a:
      gate 1/3": the SHA; the parts of Steps 2 to 8 with their figures and commands; the table "Re-runs"; the tests of rule 5;
      every acceptance case of spec §7 that belongs to 5a, met or not; M1 to M18 and how each ended, with the rulings of the
      designer; the measures; the screenshots of the fixture; what is left for 5b. Commit
      `docs(superpowers): gate 1/3 of motion step 5/8`.
- [ ] **Step 12: The model.** The deviations of spec §1.3 that 5a makes (1, 2 and 7) are carried into
      `docs/superpowers/specs/2026-11-28-motion-model-design.md`, as its §9.3, through the designer.
- [ ] **Step 13: Gate 1/3.** The maintainer (in French) plays each new trigger on `/motion/fixtures/step5-triggers`, in React
      and in HTML (about fifteen minutes), with the report. His findings are fix tasks, each followed by rule 4. **The sub-step
      ends when he accepts it**; `roadmap.astro` then says 5a is done, and the plan of 5b is written from that `feat/anime`.
