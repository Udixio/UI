# Motion step 5c, the old model goes (groups I, J and K): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the old motion model from `@udixio/motion`, the three adapters, the docs and the MCP, so that only the new one exists: the docs and examples leave the old writing, every old test is carried over or accounted for, the old entry points, player and types go, a component reserves channels instead of kinds, the snackbar, the badge, the menu and the circular progress play through the registry, the manifest becomes version 2, and gate 3/3 finds the old names nowhere.

**Architecture:** Three groups in the order that keeps every commit green (spec §5.1). **I** changes no library code: it moves the docs and the examples to the new writing while the old entry points still exist, and writes, for each old spec file, a table that says where each of its tests went. **J** deletes: the adapters first, then, in `packages/motion`, the callers of the old model inside the repository (the badge, the presets, the sequences), the entry points, the player and the types. **K** replaces what the removal leaves standing: `reservations.ts` takes the place of `slots.ts` and of the kinds, four controllers move to the registry and the shorthands, and the manifest and the MCP lose the verbs. Two ratchets hold the removal: a list of old names that a doc test refuses outside a shrinking list of files, and a list of removed exports that a script test refuses in the built declarations.

**Tech Stack:** TypeScript 5.9; `@udixio/motion` on WAAPI with Vitest 4 (`unit` on Node, `browser` with Playwright in Chromium, Firefox, WebKit) and `node --test` scripts; React 19 with Vitest; Angular with Jest on jsdom; Svelte 5 with Vitest; Tailwind v4 plugin; Astro (`apps/doc`) with `node --test` and Playwright; size-limit and esbuild for the measures.

**Spec:** `docs/superpowers/specs/2026-12-03-motion-step5-design.md` ("the spec"): §5 whole, §6, §7 (U6 to U8, N1 to N3, X1, X2, D1, D2, D4 to D6, §7.5), §8, §9 (groups I, J, K, "How a gate runs", gate 3/3), §1.3 deviations 3 to 9, §10 answers 2, 3 and 5. It implements the model's §2.5, §3.9 to §3.11, §4, §7.1 to §7.5 (`docs/superpowers/specs/2026-11-28-motion-model-design.md`, "the model"). The loop's pause is ruled by `.superpowers/sdd/2026-12-07-pause-ruling.md` ("the pause ruling", in the maintainer's checkout, not versioned). What 5a, 5b and group T delivered is in `docs/superpowers/reports/2026-12-03-motion-step5.md` ("the report"); the previous plans are `docs/superpowers/plans/2026-12-05-motion-step5b.md` and `2026-12-06-motion-step5-group-t.md`. This plan's commit adds four dated lines: spec §5.2 (the pause), §7.5 (the measure), §9 (the order inside J and K), and §6.5 of `docs/superpowers/specs/2026-11-28-motion-step3-slice-design.md` (how a lazy line is measured). **Scope: sub-step 5c and gate 3/3 only**, from the `feat/anime` that holds group T and the pause ruling's branch. 5c adds no trigger and no feature.

## Questions for the maintainer

**None blocks the plan.** Three points are his, and none stops a task:

1. **Gate 3/3 needs his look** (his answer 5 of 2026-12-03): the snackbar, the badge, the menu and the two progress indicators on `/motion/fixtures/step5-components`, against the readings taken before any component changed (Task 9).
2. **The words of the roadmap after 5c**: what "Preview" means on rows 7 and 9 of `roadmap.astro` was left to him at gate 2/3 (the report, 5b, section 17). Task 35 writes "step 5 of 8 is done" and leaves those two cells as they are unless he says otherwise.
3. **A page with no bundler loads 118 files** since group T (40 before). A second, bundled build for such pages is his to ask for (spec §3.1.1 D); it is not built here. Task 1 prints the figure apart on the loading page.

For his information: with the pause field, `essential` and the rule "a loop needs `paused` or `essential`" went too (the pause ruling): `loop="spin"` just plays.

## Global Constraints

- **Repository rules**: `CLAUDE.md`, `apps/doc/AGENTS.md`, `packages/ui-angular/AGENTS.md`, `docs/component-authoring.md`, `docs/component-behavior.md`. SOLID; no hardcoded value; fix the cause. **English in every file.** Short TSDoc on every export added; no comment that narrates history ("no longer", "used to", "moved from"). The maintainer is spoken to in French.
- **5c removes and replaces; it adds no trigger, no option and no feature** (spec §2). A behaviour of the old model that the new model does not have is a finding that stops the deletion (spec §5.2, "The tests"), never a feature written in passing.
- **Nothing is aliased.** The package and the adapters are unpublished: a removed name gets no deprecated alias, no re-export and no warning shim. An old name met at run time (an attribute, a spec field) is unread and reported once in development, and never throws (ruling 16).
- **The loop's pause** (the pause ruling): the loop trigger carries `paused`, an optional live flag, and nothing else about pausing; its binding's handle has `pause()` and `play()`, reached by `getBinding(el, 'loop')?.handle`. There is no `pause`, `reason` or `essential` field anywhere, no `data-motion-loop-essential`, no `loop:unbound` report, and no pause button in a demo. No task of this plan writes one of them back.
- **Engine and mechanism** (spec §10, answer 3, given by the maintainer): everything this sub-step moves is on WAAPI through the registry of claims, as a plain tween; no anime.js; the layout engine is not touched. Anything else goes back to the designer, who asks the maintainer.
- **A behaviour that must look as before**: the snackbar, the badge, the menu and the circular progress keep their timings, their reduced forms and their computed transforms (N2, N3). Their adapters are not edited: `git diff --stat <base>..HEAD -- packages/ui-react/src/lib packages/ui-angular/src/lib packages/ui-svelte/src/lib` shows only the `motion/` folders and `hooks/useMotion*`.
- **Weight is an alert, never a constraint** (spec §7.5): no test reads a byte count, no line has a limit, no behaviour is traded for bytes. `size-report.json` is regenerated by the orchestrator only.
- **Docs.** Style with Tailwind classes and the theme's tokens. Each example exists in its four readings (`src/examples/{html,react,angular,svelte}`), with the same content. `motion-reduce:` and `motion-safe:` follow the policy since `8759c959` and may be used. A demo carries no pause button (the pause ruling). The presets a page names are among the ten of the model's §2.5.
- **Tests.** Every feature is tested: unit tests for its logic, a browser test for what a user sees. Through the public interface (`attach`, `getBinding`, `attachmentsOf`, `claimsOf`, the DOM, the `motion-start` and `motion-end` events, a component's controller interface). **Never mock a module of the project**; a spy only on `console`, the clock or the network. Conventions of spec §7: real pointer and keyboard input; values read with `getComputedStyle`; no test depends on real time (pause and seek, or a scale of 4); a timing is proved by the oracle. An old test is never deleted on sight: only by the task its table names (below).
- **Git.** Each implementer works in its own worktree under `.claude/worktrees/` (**never `/tmp`**: a tmpfs of one million inodes), on a branch based on the local `feat/anime` and named by kind: `docs/motion-5c-<nn>-<slug>`, `test/…`, `refactor/…`, `feat/…`, `chore/…`. The orchestrator merges in the order of this plan and checks each commit. The maintainer's checkout: never switch its branch, never `git stash`, `git restore`, `git checkout -- <file>` or `git reset` there. Conventional Commits, `git add <explicit paths> && git commit -m "<message>" -- <explicit paths>`, ending with the session's Co-Authored-By line. **No `pnpm install` anywhere**, the gate worktree included, and no new dependency. A worktree is removed as soon as it is merged.
- **Machine** (2026-12-07: the disk is 97 % full, 8.7 GB free). Heavy checks are the orchestrator's, **serial**: one build or one server at a time, one browser file and one engine at a time, `--parallel=1` for Nx. At most three implementer worktrees exist at a time, and at most two implementers run a browser at a time. Wait while `cut -d' ' -f1 /proc/loadavg` is above 6 (a doc build: below 4, and 3 GB of memory free). Before each group the orchestrator writes `df -h .` and `df -i /tmp` in the gate log and stops below 3 GB free.
- **Shared files.** A step marked **[shared]** edits a file another running task edits: rebase on `feat/anime` after the other is merged, then do the step. Shared: `apps/doc/tests/motion-old-names.allowed.json` (every doc task), `apps/doc/tests/motion-examples.test.mjs` and `pages.browser.test.mjs` (Tasks 3 to 7), `packages/motion/src/index.ts` and `packages/motion/scripts/removed-names.mjs` (Tasks 22 to 28, which therefore run in one lane), `packages/motion/size-report.json` and the MCP's bundled copy (the orchestrator only).
- **Subagents.** Implementation and fixes: Haiku, effort `high`; `max` for Tasks 10, 24 to 28 and 30. Reviews: Sonnet, effort `high`, for the tasks that carry logic or an interface: 1, 2, 9, the tables of 7 and of 10 to 17, 18 to 20, 24 to 28, 30, 31, 32. The others are covered by the final review (Task 35). A point of design this plan does not settle goes to the designer (Fable 5.2, effort `medium`), not into the code. A root cause that resists goes to Opus, effort `medium`.

### Brief block (paste into every implementer brief)

> - You work in your own worktree under `.claude/worktrees/` on a branch based on the local `feat/anime`. Commit only your paths: `git add <paths> && git commit -m "…" -- <paths>`, Conventional Commits, English. The orchestrator merges. No `pnpm install`. The root `node_modules` is found above the worktree; a package's own is not: before your first command, link it, `ln -s /home/joel/Documents/projets/udixio/ui/components/<package>/node_modules <package>/node_modules`, for each package you run a command in (git-ignored; never commit it). `npx` does not resolve inside a worktree: call the tools by their path, `/home/joel/Documents/projets/udixio/ui/components/node_modules/.bin/<tool>`.
> - Read the spec sections your task names, then only the files your task names.
> - Tests first: write the test, run it, see it fail for the reason the task gives (or pass, where the task says it pins what already holds), then implement. Never mock a module of the project.
> - An old test is deleted only when its table (`docs/superpowers/reports/2026-12-07-motion-step5c-tables/`) gives it a row. A behaviour with no row is a finding: stop and report it.
> - Run only the commands your task names. Never `nx build`, `astro build`, a whole browser suite or a second engine.
> - 5c adds nothing: no alias, no shim, no new option. Weight is reported, never a limit. Format with Prettier the files you changed, and only those.
> - Nothing type-checks `apps/doc`: after you rename or remove a public name, grep `apps/doc` for it.
> - A question of design is not yours to settle: stop and report it with the two options you see.

### The writing, old to new (for every task of group I)

The new writing is the model's §5 and the spec's §3.2 to §3.11 and §4.2, §4.3; `packages/motion/src/attach.ts` holds the types (`Triggers`, `PresenceOptions`, `ScrollOptions`, `ChangeOptions`, `InViewOptions`, `LoopOptions`, `LayoutOptions`, `Target`). The rows an implementer cannot guess:

| Old                                                                                                                  | New                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `defineMotion('x', { verb: 'appear', keyframes })` and `name="x"`, `udxMotion="x"`, `motion('x')`, `data-motion="x"` | The same motion with no `verb`, and the trigger that plays it: `presence="x"`, `[udxPresence]="'x'"`, `motion({ presence: 'x' })`, `data-motion-presence="x"` |
| `verb: 'emphasize'` replayed by `state`                                                                              | `change: { motion, watch }`; a replay from a control is `play({ trigger: 'change' })`                                                                         |
| `verb: 'reveal'`, with `repeat`                                                                                      | `inView: { motion, once }`                                                                                                                                    |
| `verb: 'scrub'`, with `range` and `axis`                                                                             | `scroll: { motion, range, axis }`, the range by its new name (`ViewRangeName`)                                                                                |
| `verb: 'loop'` (the band of logos included)                                                                          | `loop: 'x'` or `loop: { motion, paused }`; the band's keyframes keep `x: '-50%'`, which the loop trigger already takes                                        |
| `verb: 'layout'`, the preset `reflow`                                                                                | `layout` (`true` or `{ timing, watch, interrupt }`)                                                                                                           |
| `stagger`, `split`, `shared` written in a spec                                                                       | The same word on the element (`Target`)                                                                                                                       |
| `settled`                                                                                                            | `presence: { …, enterOnAttach: false }`                                                                                                                       |
| `paused` at the top, `udxMotionPaused`, `data-motion-paused`                                                         | `loop: { motion, paused }`, `data-motion-loop-paused`                                                                                                         |
| `getMotion(el, kind)`, `getMotions(el)`                                                                              | `getBinding(el, trigger)`, `attachmentsOf(el)`; a loop paused from script is `getBinding(el, 'loop')?.handle?.pause()` and `.play()`                          |
| `motionWhenDefined`, `motionsWhenDefined`, `motion(el, …)`                                                           | `attach(el, { … })`, which binds a name when it is defined                                                                                                    |
| `motion-[fade]`, `--udx-motion: fade`                                                                                | `motion-enter-[fade]` and the other utilities per trigger, `--udx-motion-<trigger>` (`--udx-motion: none` stays: it is the policy)                            |
| The presets `slide`, `cascade`, `scale`, `draw`, `press`, `rotate`                                                   | `rise` (a cascade is `rise` and the element's `stagger`), `grow`, `trace`, `dip`, `spin`                                                                      |
| `data-motion-presence="entering"` read by a page or a Tailwind variant                                               | `data-motion-phase`                                                                                                                                           |

## Decisions of this plan

Recorded on 2026-12-07. "Ruled" is a decision the maintainer delegated ("fais ce qui te semble recommandé") and the orchestrator made; the others are what the spec left open.

| #   | Point                                                                          | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | The loop's pause (ruled; the pause ruling)                                     | The removals of spec §5.2 agree with it: `data-motion-paused`, React's top `paused`, Angular's `udxMotionPaused` and `getMotion(el, 'loop')` go, replaced by the loop trigger's `paused` and by the handle of `getBinding(el, 'loop')`. No `pause`, `reason` or `essential` exists for 5c to remove: the ruling's branch (`refactor/motion-loop-pause-function`) removed them, and Task 0 checks it before group I. Spec §5.2 gets a dated line.                                                                                                                                                                    |
| D2  | The measure lines (ruled)                                                      | The lines `engine`, `states`, `drivers`, `axis-split`, `continuous` and `scope` are **bundled like the `core` line**: what a bundled page adds, never a sum of files gzipped one by one. The plain page's figure (requests, bytes, gzipped bytes) is given apart, as `size-report.json` already holds it (`plainPage`). The loading page then compares like with like. Task 1; §6.5 of the step 3/8 slice spec and §7.5 of the spec get a dated line.                                                                                                                                                               |
| D3  | The `engine` line after the removal                                            | It goes with the entry `@udixio/motion/engine` (Task 26). What the engine weighs is then read on the scenario `attach` of the tree-shaking measure (M1), which the loading page already prints. `continuous` goes the same way.                                                                                                                                                                                                                                                                                                                                                                                     |
| D4  | The order inside J and K                                                       | The spec's §9 puts the badge and the presets in K. They call the old model (`motion()`, a `verb`), so they would not compile after J: **the badge and the ten presets move in J**, before the entry points and the types go (Tasks 21 and 22). Conversely `slots.ts`, the kinds a component reserves and the "two sources" report stay through J, as the reservation's own private type, and go with the reservation (Task 28). Spec §9 gets a dated line.                                                                                                                                                          |
| D5  | Where the tables of the carried-over tests live                                | One file per old spec file under `docs/superpowers/reports/2026-12-07-motion-step5c-tables/`, so that parallel lanes do not edit one file; the report's section of gate 3/3 links them and gives the totals.                                                                                                                                                                                                                                                                                                                                                                                                        |
| D6  | D4 of the spec (the greps) as a ratchet                                        | A doc test refuses each old name outside a list of files, `pending`, that only shrinks: a task that cleans a file removes it from the list, and the test fails when a listed file no longer holds an old name. `pending` is empty at the gate. The lines allowed for ever are a second list, each with its reason (Task 2).                                                                                                                                                                                                                                                                                         |
| D7  | X1 as a ratchet                                                                | `packages/motion/scripts/removed-names.mjs` lists the removed exports; each task of J and K appends the names it removed; `old-names.test.mjs` refuses them in the built declarations of the main entry, of every entry and of the three adapters.                                                                                                                                                                                                                                                                                                                                                                  |
| D8  | `state=` and `data-motion-state` in the model's list of greps                  | Left out of the ratchet: since 5a they are the app states of the new model (spec §3.3). What is refused is the old sense, which Task 25 removes and tests.                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| D9  | A sequence's `verb`                                                            | `SequenceSpec.verb` keeps its name and its two values until step 6/8 (spec §5.2): the ratchet allows `verb:` in the sequence pages and examples, with that reason.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| D10 | The fixtures of steps 3 and 4                                                  | `step3-react`, `step3-slice` and their examples show the old writing beside the new one, which is their subject: they are deleted with their two browser tests, each test getting a row in a table ("removed with the coexistence", or the test of `step5-triggers` or `step5-adapters` that asserts the same). `step4` is kept and moved to the new writing where it uses the old (Task 7).                                                                                                                                                                                                                        |
| D11 | The "recording of the production build" of spec §8                             | Readings, not a video: for each component of the 5c fixture, the computed `opacity` and transform matrix at 0, 25, 50, 75 and 100 % of its open and close, in each engine, written into `apps/doc/tests/fixtures/step5-components-baseline.json` (versioned, small) by the orchestrator once Task 9 has given the fixture page and before Task 21 touches the first component, with screenshots for the look kept outside the repository. The fixture page is therefore written in group I, not in K. A video in the repository is weight on a disk that is full, and a test cannot read it.                        |
| D12 | The gate worktree                                                              | Gate 3/3 reuses `.claude/worktrees/gate-5a` (it holds its `node_modules` links and its builds), moved to the gate's commit with `git checkout --detach <sha>`. No install there: group T's install at its freeze is not repeated.                                                                                                                                                                                                                                                                                                                                                                                   |
| D13 | `packages/tailwind`'s browser specs                                            | They were in no gate (the report). Gate 3/3 runs each of them (Task 35, Step 5), since Task 23 edits the plugin and Tasks 29 to 31 the controllers they drive.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| D14 | The manifest's freshness                                                       | `generate-motion-manifest.mjs --check` is only in the Nx `test` target, which no gate ran as one: `motion-manifest.json` was found stale in group T. Task 32 adds `scripts/motion-manifest.test.mjs`, which the gate's `node --test scripts/*.test.mjs` runs.                                                                                                                                                                                                                                                                                                                                                       |
| D15 | Group T's deferred minors (its final review)                                   | **2** (RF6 has two guards): folded into Task 25, which edits `attach.alone.browser.spec.ts`. **6** (the narrowed "takes no kind" test): dissolved, the kinds of an attachment go in Task 25 and the test gets a row "removed with `kind-bindings.ts`". **5** (the `attributes` line's test): folded into Task 1. **7**: `slots.ts` is deleted; the six other unformatted files are out of scope (a `git blame` cost only). **1, 3, 4, 8**: out of scope, they test group T's own machinery (the trigger store's two copies, the S5 page) and no task of 5c edits those files; the gate's report lists them as open. |
| D16 | "`mcpBundled` reads only tracked paths"                                        | `motion-step5-sentences.test.mjs` walks `packages/mcp/dist/bundled`, a build output that may be stale. Task 2 gives the doc tests one helper that lists tracked files (`git ls-files`), and that test reads `packages/mcp/src/bundled` through it.                                                                                                                                                                                                                                                                                                                                                                  |
| D17 | 5b's deferred minors (the report, 5b, section 17)                              | Closed by the removal: the description rules and `KIND_WORDS` written three times (M2), Svelte's `settled` and `restoreFocus` keys (M3). Fixed: M1, Svelte's `transition:presence` keys on the attachments that carry a presence trigger (Task 20). Not in 5c, listed open in the gate's report: M5, M6, M7, M9, M12.                                                                                                                                                                                                                                                                                               |
| D18 | A static declaration of what a component reserves (the report, 5b, section 17) | Not built: 5c adds no feature. With the reservation, an author's `presence` on a Snackbar is refused whole (N1), so the Angular server mark has nothing to skip there; the mark keeps its rule.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| D19 | Docs that 5c may now write                                                     | A verb's `x` and `y` take a length string since `7afc904a`; in the one spec they keep doing so. In manifest version 2, `lengthUnits` is in `constraints` beside `lengthVisualFields`, and `refusedVerbs` goes with the verbs (spec §5.5, the line of 2026-12-07).                                                                                                                                                                                                                                                                                                                                                   |
| D20 | The snackbar's closed state                                                    | Spec §5.4 holds a [Hyp]: the exit's last keyframe is held as long as the attachment is absent. Task 30 reads `triggers/presence.ts` first; if the hold is tied to `hidden`, it stops and the question goes to the designer before any code.                                                                                                                                                                                                                                                                                                                                                                         |

## Review Focus

What the spec implies and no acceptance case of §7 exercises, most likely first. Each has its test in the task that owns the code.

1. **A page that still carries an old attribute after the removal** (`data-motion="fade"`, `data-motion-paused`): nothing throws in either build, the element is shown at rest (never left hidden or held on a first keyframe), and development reports once, naming the attribute. Task 25.
2. **A spec that still carries a removed field at run time** (`verb`, `repeat`, `range`, `pause` given to `defineMotion` or inline to `attach` from plain JavaScript): unread, with the path of the field as its reason, in development and in production; the other triggers of the element bind. Task 27.
3. **A component mounted twice on one element** (React's strict mode, an Angular or Svelte re-mount): the second `reserveMotion` and the second own `attach` pass, and releasing the first reservation frees nothing the second holds. Task 28.
4. **A reservation released under an author's refused trigger**: the trigger binds at its next `update`, and not before; a trigger bound before a reservation is detached and reported once. Task 28.
5. **A sequence replayed while its steps play, and under reduced motion**: no step is left held, `getAnimations()` is empty at the end, and the element is at rest. Task 24.

## Files

| File                                                                                                                                                                                                        | Change                                          | Task       |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ---------- |
| `packages/motion/.size-limit.mjs`, `scripts/size-report.mjs`, `scripts/package-exports.test.mjs`                                                                                                            | The summed lines become bundled lines           | 1          |
| `apps/doc/tests/tracked-files.mjs`, `old-names.mjs`, `motion-old-names.test.mjs`, `motion-old-names.allowed.json` (new)                                                                                     | The ratchet of D4                               | 2          |
| `apps/doc/src/pages/motion/**`, `src/examples/{html,react,angular,svelte}/motion-*`, `src/components/motion/**`, `src/lib/motion-*.ts`                                                                      | The new writing                                 | 3 to 7, 22 |
| `packages/motion/README.md`, `docs/motion/reduced-render.md`                                                                                                                                                | The new writing                                 | 8          |
| `docs/superpowers/reports/2026-12-07-motion-step5c-tables/*.md` (new)                                                                                                                                       | One table per old spec file                     | 10 to 17   |
| `packages/ui-react/src/lib/motion/Motion.tsx`, `lib/hooks/useMotion.ts`; `packages/ui-angular/src/lib/motion/motion.ts`; `packages/ui-svelte/src/lib/motion/motion.attachment.svelte.ts`, `motion.types.ts` | The old props, inputs and overloads go          | 18, 19, 20 |
| `packages/core/src/lib/dom/badge.ts`                                                                                                                                                                        | `attach` in place of `motion()`                 | 21         |
| `packages/motion/src/presets.ts`                                                                                                                                                                            | The ten                                         | 22         |
| `packages/tailwind/src/plugins-tailwind/motion-name.ts`                                                                                                                                                     | `motion-[name]` goes                            | 23         |
| `packages/motion/src/sequence.ts`                                                                                                                                                                           | Its steps are plays of the registry             | 24         |
| `packages/motion/src/bind.ts`, `named-motion.ts`, `kind-bindings.ts`, `legacy-claims.ts`, `claim-bridge.ts` (deleted); `connect.ts`, `presence-state.ts`, `box.ts`                                          | The old entry points, attributes and mark go    | 25         |
| `play.ts`, `amplitude.ts`, `split-play.ts`, `continuous.ts`, `continuous-entry.ts`, `engine-entry.ts` (deleted); `svg-fields.ts`, `motion-style.ts`, `feature-loader.ts`, `package.json`                    | The old player and two entries go               | 26         |
| `define-motion.ts`, `definition-store.ts`, `motion-spec.ts`, `read-motion.ts`, `scope-entry.ts`                                                                                                             | One spec; `inspect` per trigger and per channel | 27         |
| `scripts/removed-names.mjs`, `scripts/old-names.test.mjs` (new)                                                                                                                                             | X1                                              | 25 to 28   |
| `reservations.ts` (new); `slots.ts` (deleted); `attachment.ts`, `attach.ts`, `played-motion.ts`, `animate.ts`, `claims/{reports,lifecycle,state,drive}.ts`                                                  | The reservation by channel                      | 28         |
| `packages/core/src/lib/dom`: the ten reservers, and the eight controllers that reserve nothing                                                                                                              | What each reserves                              | 28, 29     |
| `packages/core/src/lib/dom/snackbar.ts`; `circular-progress.ts`, `menu-motion.ts`                                                                                                                           | The presence trigger; the shorthands            | 30, 31     |
| `manifest-contract.ts`, `manifest.ts`, `manifest-validation.ts`, `motion-manifest.json`, `scripts/motion-manifest.test.mjs` (new)                                                                           | Version 2, and its freshness                    | 32         |
| `packages/mcp/src/lib/loaders/motion.ts`, `mcp.ts`, `src/bundled/**`                                                                                                                                        | The sections and tools of version 2             | 33         |
| `apps/doc/src/pages/motion/fixtures/step5-components.astro`, its examples and `apps/doc/tests/motion-step5-components.browser.test.mjs` (new)                                                               | The 5c fixture, its readings before and after   | 9, 34      |
| The components' pages; `docs/component-authoring.md`                                                                                                                                                        | The reservation's rules                         | 34         |

## Groups, gate and order

| Group | Tasks                                                                                                                         | Runs                    | Why not more parallel                                                                                        |
| ----- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| —     | 0                                                                                                                             | orchestrator            | The preconditions and the measures "before".                                                                 |
| I     | 1; 2; then [3 ∥ 4 ∥ 5], then [6 ∥ 7 ∥ 8], then 9; beside them, as worktrees free up, [10 ∥ 11], [12 ∥ 13], 14, [15 ∥ 16 ∥ 17] | three worktrees at most | Disk. The doc lanes own disjoint pages and share three test files; the table lanes own disjoint spec files.  |
| J     | [18 ∥ 19 ∥ 20]; then one lane: 21 → 22 → 23 → 24 → 25 → 26 → 27                                                               | three lanes, then one   | One package per adapter. The core is one lane: its tasks edit `index.ts` and delete what the next one reads. |
| K     | 28; then [29 ∥ 30 ∥ 31] and, beside them, 32 → 33; then 34                                                                    | three lanes at most     | The components need the reservation merged (spec §9). 32 and 33 touch no controller.                         |
| —     | **Gate 3/3**: Task 35                                                                                                         | orchestrator            |                                                                                                              |

- **After group I** the orchestrator merges, regenerates the MCP's bundled copy (`cd packages/mcp && npx tsx scripts/snapshot.ts`) and commits it, builds the doc once and runs, one file and one engine at a time, `pages`, `motion`, `motion-loop-band`, `motion-step5`, `motion-step5-adapters`, `motion-step4`, `recipes` and the node tests of `apps/doc/tests`; then looks at each page that changed at 1280 and 375 px, light, dark and reduced (D6). Its findings are fix tasks before group J: after J nothing proves an old example any more. **Then it records the readings "before"** of the 5c fixture (Task 9, Step 5) and commits them.
- **After the adapters of J** (18 to 20): the three adapters' unit suites and types, serially. **After Task 27**: `npx nx build @udixio/motion --skip-sync`, the unit suite, `node --test scripts/*.test.mjs`, `tsc` on the spec projects of motion and of the three adapters, `svelte-check`, then every browser file of `packages/motion` in Chromium, one at a time (the three engines are the gate's).
- **After Task 28**: the build, the unit suites of motion and core, `reservation.browser.spec.ts` and `packages/core`'s browser files in Chromium, one at a time.
- Each figure and each command goes into the gate log (`.superpowers/sdd/2026-12-07-motion-step5c/gate3-log.md`) as its part ends (spec §9, rule 3).

---

## Before group I

### Task 0/35: the preconditions, and the measures "before" — orchestrator

- [ ] **Step 1: The pause ruling is in `feat/anime`.** `refactor/motion-loop-pause-function` is merged, and these return nothing: `grep -n "essential" packages/motion/src/built-in-triggers.ts packages/motion/src/triggers/loop.ts packages/motion/src/attach.ts`; `grep -n "pause" packages/motion/src/manifest-contract.ts packages/motion/src/presets.ts`; `grep -n "handle: null" packages/motion/src/triggers/loop.ts`; `ls apps/doc/tests/motion-loop-quiet-pause.browser.test.mjs`. A part of the ruling that is not there is implemented as the ruling's own section says (§1 "New model", §2, §3), by its own task, before Task 3: this plan does not start on half a ruling.
- [ ] **Step 2: The base.** Write the SHA of `feat/anime` ("the base of 5c") in the gate log, with `git status` of the maintainer's checkout, `df -h .`, `df -i /tmp` and `free -g`. Remove the merged worktrees of this work (`git worktree list`; never one that holds another session's branch).
- [ ] **Step 3: The measures "before"**, in `.claude/worktrees/gate-5a` moved to the base (`git checkout --detach <base>`): `npx nx build @udixio/motion --skip-sync`; `node scripts/size-report.mjs --check`; `npx size-limit --json`; `node scripts/page-weight.mjs` (the report of group T has no page-weight figure "before": this is it); `MOTION_BROWSERS=chromium npx vitest run --project browser src/compositor.browser.spec.ts` (K1 to K6). Copy the four outputs to `.superpowers/sdd/2026-12-07-motion-step5c/before/` and their figures to the gate log.

---

## Group I: the docs and the examples leave the old writing; the tests are carried over

No file under `packages/*/src` that is not a spec changes in group I, but Task 1's two scripts. The old entry points still exist: the doc suites still prove every page.

### Task 1/35: the summed lines become bundled lines (D2; spec §7.5) — `chore/motion-5c-01-bundled-lines`

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Modify: `packages/motion/.size-limit.mjs`, `packages/motion/scripts/size-report.mjs` (its header), `packages/motion/scripts/package-exports.test.mjs` (the tests of the lines), `apps/doc/src/pages/motion/loading-and-weight.astro`, `apps/doc/src/lib/motion-facts.ts`
- Not yours: `packages/motion/size-report.json` (the orchestrator regenerates it once the task is merged, and its commit says "the measure changed" for each line)

**Interfaces:**

- Produces, in `.size-limit.mjs`: `leavingOut(files: readonly string[]): (config) => config`, a `modifyEsbuildConfig` that adds one esbuild plugin whose `onResolve` resolves each relative import against its importer and marks it external when the resolved file is one of `files` (paths relative to `dist/`). `copiedAsIs`, `closureOf` and `addedTo` are deleted.
- The lines: `engine` is `{ path: 'dist/engine-entry.js', import: '*', gzip: true, ignore: LAZY_ENTRIES }`, as `core` is. `states`, `drivers`, `axis-split`, `continuous` and `scope` are `{ path: 'dist/<entry>.js', import: '*', gzip: true, ignore: leftOut('<entry>'), modifyEsbuildConfig: leavingOut(coreFiles) }`: the entry bundled once, with the files the core loads and the other lazy entries left out. No `limit` anywhere.

- [ ] **Step 1: Write the failing tests** in `package-exports.test.mjs`, replacing the tests that describe the summed lines: "no line gzips files one by one: every line but the stylesheet has `import` and a `path` that is one file, or the one file of `core-new`"; "the lines that add to the core leave out every file the core loads: bundled with a metafile, no file of `staticClosure(dist, 'index.js')` has bytes in the output, and the entry's own module has"; "the engine line is bundled as the core line is: same `ignore`"; and group T's minor 5: `assert.deepEqual(attributesLine.ignore, LAZY_ENTRIES.filter((entry) => entry !== './attributes-entry.js'))`.
- [ ] **Step 2: Run** `cd packages/motion && node --test scripts/package-exports.test.mjs` (it needs `dist/`: the orchestrator's worktree link, or `npx vite build && npx vite build --mode development` once): FAIL on the four.
- [ ] **Step 3: Implement** the lines and the comments at the head of `.size-limit.mjs` and `size-report.mjs` (each says what its figure is: a bundle, what a bundled page adds).
- [ ] **Step 4: Run** the same file: PASS; `npx size-limit --json` exits 0. Report the six figures before and after.
- [ ] **Step 5: The loading page.** `loading-and-weight.astro`: every figure of the table is a bundle, and the sentence that explained the engine line as a sum goes; the plain page gets a paragraph of its own under the entries, "A page with no bundler", with `plainPage.requests`, `bytes` and `gzipBytes` read from `size-report.json` through `motion-facts.ts`, and one sentence: these are the files the three mapped entries load at once, one per module, and they are not comparable with a bundle. `_getting-started.astro`'s "No bundler?" paragraph links to it.
- [ ] **Step 6: Commit** `chore(motion): the weight lines are bundles, and the plain page is given apart`.

### Task 2/35: the ratchet of the old names, on tracked files (spec §7.4, D4; D6, D8, D9, D16) — `test/motion-5c-02-old-names`

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:**

- Create: `apps/doc/tests/tracked-files.mjs`, `apps/doc/tests/old-names.mjs`, `apps/doc/tests/motion-old-names.test.mjs`, `apps/doc/tests/motion-old-names.allowed.json`
- Modify: `apps/doc/tests/motion-step5-sentences.test.mjs` (`mcpBundled`)

**Interfaces:**

- `trackedFiles(...dirs: string[]): string[]`: the files git tracks under each directory, as paths from the repository root (`git ls-files -- <dirs>`). `motion-step5-sentences.test.mjs` reads `packages/mcp/src/bundled` through it; `packages/mcp/dist/bundled` and `src/lib/bundled` are no longer walked.
- `OLD_NAMES: readonly { id: string; pattern: RegExp; replacedBy: string }[]`, the model's §7.3 list, one row per name. The ids and what each pattern matches:

| id                     | Matches                                                                                                                                                                                                                                                                                                               |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `verb`                 | `verb:` followed by a quote                                                                                                                                                                                                                                                                                           |
| `name-prop`            | `<Motion` … `name=` on one tag                                                                                                                                                                                                                                                                                        |
| `udx-motion`           | `udxMotion=`, `[udxMotion]=`, `udxMotionSettled`, `udxMotionPaused`, `udxMotionRestoreFocus`                                                                                                                                                                                                                          |
| `motion-string`        | `motion('` or `motion("` (Svelte's old overload and the core's `motion(el, 'x')`)                                                                                                                                                                                                                                     |
| `data-motion`          | `data-motion="`, `data-motion-paused`                                                                                                                                                                                                                                                                                 |
| `settled`, `step-prop` | `settled` as a word; `step=` on a `<Motion` tag                                                                                                                                                                                                                                                                       |
| `spec-field`           | `repeat:`, `range:` beside `verb` in one object literal, `exit: '`, `pause: '`, `source: 'time'`, `source: 'state'`                                                                                                                                                                                                   |
| `old-preset`           | `reflow`, `slide`, `cascade` as words; `press`, `scale`, `draw`, `rotate` only as a motion name: after `motion:`, `name=`, a trigger's prop or attribute (`presence`, `inView`, `hover`, `press`, `focus`, `change`, `scroll`, `pointer`, `loop`, and their `udx…` and `data-motion-…` forms), or inside `motion-[…]` |
| `old-api`              | `kindOf`, `getMotion(`, `getMotions(`, `motionWhenDefined`, `motionsWhenDefined`, `scrollTo`, `navigate(`, `connectAstroTransitions`, `amplitudeOf`, `distanceScaleOf`, `@udixio/motion/engine`, `@udixio/motion/continuous`                                                                                          |
| `old-css`              | `--udx-motion:` followed by anything but `none`; `motion-[`                                                                                                                                                                                                                                                           |
| `old-mark`             | `motion-presence` followed by `=entering`, `=present`, `=exiting` in an attribute or a Tailwind `data-[…]` variant                                                                                                                                                                                                    |

- `motion-old-names.allowed.json`: `{ "permanent": [{ "file", "id", "reason" }], "pending": { "<file>": ["<id>", …] } }`. `permanent` starts with: `roadmap.astro` (the history of the steps), the sequence pages and examples for `verb` (D9), and `tests/old-names.mjs` itself. `pending` is generated once, by running the patterns on the base: every file that holds an old name today, with the ids it holds.
- Files read: `trackedFiles('apps/doc/src', 'docs/motion', 'packages/mcp/src/bundled')` and each tracked `packages/*/README.md`; `apps/doc/src/data/motion-api.json` is generated and is not read.

- [ ] **Step 1: Write the tests** (`node --test`): "no file holds an old name outside the allowed lists" (the failure gives file, line, id and `replacedBy`); "every pending entry still holds each of its ids" (a cleaned file must leave the list); "every permanent entry still holds its id and has a reason"; "pending is empty", written with `{ todo: 'emptied by group K' }`; and for `tracked-files`: "an untracked file of a walked directory is not listed" (a file written under `apps/doc/src` in the test and removed after it).
- [ ] **Step 2: Run** `cd apps/doc && node --test tests/motion-old-names.test.mjs` with an empty `pending`: FAIL, listing today's files. Generate `pending` from that list.
- [ ] **Step 3: Run** again, and `node --test tests/motion-step5-sentences.test.mjs`: PASS (one to-do).
- [ ] **Step 4: Commit** `test(doc): a ratchet of the old motion names over tracked files`.

### Tasks 3/35 to 6/35: the pages and their examples in the new writing (spec §5.1, point 1; §8; D1) — group I, three at a time

Implementer: Haiku, effort `high`, one per lane. Review: none (the orchestrator's run and look after the group, and the final review).

Each lane owns the pages below, every example they import in its four readings, and the entries of those files in `pending`.

| Task | Branch                       | Pages (`apps/doc/src/pages/motion`) and the rest                                                                                                                                                                                                                                                                                                                                                                                         |
| ---- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3    | `docs/motion-5c-03-events`   | `_presence`, `_emphasis`, `_reveal`, `_lists`, `_text`; the examples `motion-presence*`, `motion-emphasis*`, `motion-reveal`, `motion-lists`, `motion-text`, `motion-choosing-presence`, `motion-choosing-replay`, `motion-troubleshooting-presence-child`                                                                                                                                                                               |
| 4    | `docs/motion-5c-04-drivers`  | `_scrub`, `_loop`, `_svg`, `_accessibility`, `_tokens`, `_per-breakpoint`; `scenes/Policy.astro`; the examples `motion-scrub`, `motion-loop*`, `motion-svg`, `motion-policy`, `motion-tokens`                                                                                                                                                                                                                                            |
| 5    | `docs/motion-5c-05-layout`   | `_layout`, `_shared-elements`, `_gestures`, `_values`, `_animate`, `recipes/*`; the examples `motion-layout*`, `motion-shared-elements`, `motion-gesture*`, `motion-recipe-*`, `motion-toast.ts`, `motion-troubleshooting-layout`, `motion-troubleshooting-stretched`, `motion-sequences-*` (their elements only: a sequence's `verb` stays, D9)                                                                                         |
| 6    | `docs/motion-5c-06-concepts` | `_how-it-works`, `_choosing-an-api`, `_getting-started`, `_troubleshooting`, `_inspect`, `glossary` and `src/lib/motion-glossary.ts`; `components/motion/MotionOptions.astro`, `api/ApiSpecFields.astro`, `root/*`, `scenes/Player*`, `scenes/Inspect.astro`; `src/data/pages/mcp.mdx`; the examples `motion-principle`, `motion-how-it-works-model`, `motion-getting-started`, `motion-choosing-component`, `motion-fixture-components` |

Not in these lanes: `_presets` and `scenes/Preset*` (Task 22, with the presets), the fixtures of steps 3 and 4 (Task 7).

**Interfaces:**

- Consumes: "The writing, old to new" above; the pages of 5a and 5b already hold the new writing of each trigger, in four readings, and are the model of tone and of markup.
- Task 4, the loop (D1): the page says nothing of a pause field; "Pause the loop" is the `paused` flag and `getBinding(el, 'loop')?.handle`, and WCAG 2.2.2 is stated once, on `_accessibility`, which `_loop` links to. The band of logos is `loop: { motion: { keyframes: [{ x: 0 }, { x: '-50%' }], timing } }` in each reading; `motion-loop-band.browser.test.mjs` keeps its expectations.
- Task 6: "one model, no verb, no kind" (spec §8). `_how-it-works` and `_choosing-an-api` lose their sections on the verbs and the kinds; `_choosing-an-api` gains the table "Coming from Motion", with the eight rows of the model's §5.2 (`initial` + `animate` + `exit` is `presence={{ enter, exit }}`, and the seven that follow it there); `_troubleshooting` keeps only the entries that can still happen; `_inspect` shows bindings per trigger and claims per channel (the output Task 27 gives: write the page from spec §5.2 and the model's §3.10, and Task 27 checks it against the code).

- [ ] **Step 1: Make the tests fail.** Remove your files from `pending` in `motion-old-names.allowed.json` **[shared]**, and, in `motion-examples.test.mjs` **[shared]**, change the expectations of your examples to the new writing (the trigger each uses, by example name). Run `cd apps/doc && node --test tests/motion-old-names.test.mjs tests/motion-examples.test.mjs`: FAIL on your files only.
- [ ] **Step 2: Write** the pages and the four readings of each example. Where 5a or 5b gave a page a second example for the new writing beside the old one, the page keeps the new one and the old one is deleted in its four readings.
- [ ] **Step 3: Update `pages.browser.test.mjs` [shared]** where it names an example of yours (by example name, never by position): each preview plays in each reading (D1). Do not run it.
- [ ] **Step 4: Run** the two node tests of Step 1, `tests/motion-nav.test.mjs` and `tests/motion-step5-sentences.test.mjs`: PASS.
- [ ] **Step 5: Commit** `docs(motion): <the lane's subject> in the new writing`.

### Task 7/35: the fixtures of steps 3 and 4 (D10) — `docs/motion-5c-07-fixtures`, beside Tasks 6 and 8

Implementer: Haiku, effort `high`. Review: Sonnet, of the table.

**Files:**

- Delete: `apps/doc/src/pages/motion/fixtures/step3-react.astro`, `step3-slice.astro`, the examples `motion-fixture-step3*` in the four readings, `apps/doc/tests/motion-step3-demo.browser.test.mjs`, `motion-step3-react.browser.test.mjs`, `motion-api-verbs.test.mjs`
- Modify: `apps/doc/src/pages/motion/fixtures/step4.astro` and what it imports; `apps/doc/tests/motion-step4.browser.test.mjs`, `motion-trace.browser.test.mjs`, `motion-page-claims.browser.test.mjs`, `built-site.test.mjs` where they name a deleted page
- Create: `docs/superpowers/reports/2026-12-07-motion-step5c-tables/doc-fixtures.md`

- [ ] **Step 1: Write the table** by the procedure of Tasks 10 to 17 below, for the three deleted test files: each test, and the test of `motion-step5.browser.test.mjs` or `motion-step5-adapters.browser.test.mjs` that asserts the same, or "removed with the coexistence of the two writings". A behaviour with neither is written as a new test of `motion-step5.browser.test.mjs` on `step5-triggers`. `motion-api-verbs` is "removed with `domains.verbs`" (Task 32).
- [ ] **Step 2:** Delete the files; move `step4` to the new writing; remove your files from `pending` **[shared]**. Run `node --test tests/motion-old-names.test.mjs tests/motion-examples.test.mjs tests/motion-nav.test.mjs`: PASS.
- [ ] **Step 3: Commit** `docs(motion): the fixtures of steps 3 and 4 leave the old writing`.

### Task 8/35: the README and `docs/motion` (spec §8) — `docs/motion-5c-08-readme`

Implementer: Haiku, effort `high`. Review: none.

**Files:** Modify `packages/motion/README.md`, `docs/motion/reduced-render.md`; `apps/doc/tests/motion-old-names.allowed.json` **[shared]**.

- [ ] **Step 1:** Remove the two files from `pending`; run `cd apps/doc && node --test tests/motion-old-names.test.mjs`: FAIL on them.
- [ ] **Step 2: Write.** The README describes one model: the motion (no `verb`), the triggers and `attach`, the target, the entries that exist after 5c (no `/engine`, no `/continuous`), `reserveMotion(element, { channels, presence, layout }, owner)` as spec §5.3 writes it, the ten presets. Every section on `motion()`, `getMotion`, the kinds and the verbs goes. The line on the loop (line 403) is the loop trigger.
- [ ] **Step 3: Run**: PASS. **Commit** `docs(motion): the README describes one model`.

### Task 9/35: the fixture `step5-components`, and its readings (spec §8; D2 of §7.4; D11) — `docs/motion-5c-09-components-fixture`, after Tasks 3 to 8

Implementer: Haiku, effort `high`. Review: Sonnet (the reader carries logic).

**Files:**

- Create: `apps/doc/src/pages/motion/fixtures/step5-components.astro`; `apps/doc/src/examples/{react,angular,svelte}/motion-fixture-step5-components.*`; `apps/doc/tests/components-readings.mjs`; `apps/doc/tests/motion-step5-components.browser.test.mjs`
- Created by the orchestrator in Step 5: `apps/doc/tests/fixtures/step5-components-baseline.json`

**Interfaces:**

- The page, as `fixtures/components.astro` is (not in the navigation, `noindex`): one column per adapter, and in each a Snackbar with a button that opens and closes it, a Badge with a button that shows and hides it, a Menu with its trigger, a circular progress and a linear progress, both indeterminate. Each figure carries `data-step5c="<component>"` and `data-step5c-reading="react|angular|svelte"`, and one sentence that says what it does under reduced motion. Only the components' public props are used: nothing of `@udixio/motion` is imported by the page.
- `readComponent(page, component, reading): Promise<Reading[]>` in `components-readings.mjs`: triggers the open (or show), pauses every animation of `element.getAnimations({ subtree: true })`, seeks each to 0, 25, 50, 75 and 100 % of its own end time, and returns at each point `{ at, opacity, matrix }` of the element the component animates, `matrix` being the six numbers of `new DOMMatrix(getComputedStyle(el).transform)` composed with the computed `translate`, `rotate` and `scale` (so that a `transform` and a shorthand of equal effect read the same), rounded to three decimals; then the same for the close (or hide). For the two progress indicators: the readings at five points of one period.
- `MOTION_COMPONENTS_BASELINE=write` makes the test write the baseline file, per engine; without it the test compares.

- [ ] **Step 1: Write the tests**: "each figure plays and replays in each reading" (D2: the element has an animation after its trigger, and again after a second one); "each figure says its reduced sentence, and under reduced motion its state changes with no animation that runs"; "each component reads as the baseline, at five points of its open and of its close, in this engine" (`assert.deepEqual` on the readings, with a tolerance of 0.01 on each number).
- [ ] **Step 2: Run** in Chromium against a dev server (`MOTION_DOC_URL`): the first two FAIL (no page), the third is skipped while the baseline file is absent, with a message that says so.
- [ ] **Step 3: Write** the page and its three examples. **Step 4: Run**: the first two PASS.
- [ ] **Step 5 (orchestrator, after group I is merged and before Task 21):** on the built site, `MOTION_COMPONENTS_BASELINE=write` in each engine, one at a time; commit `apps/doc/tests/fixtures/step5-components-baseline.json` as `test(doc): the readings of the components before 5c changes them`; capture each figure at 1280 px, light and dark, into `.superpowers/sdd/2026-12-07-motion-step5c/before/`. Run the comparison once: PASS (it compares the base with itself).
- [ ] **Step 6: Commit** (the implementer, at Step 4) `docs(motion): the fixture page of step 5c`.

### Tasks 10/35 to 17/35: the tests are carried over, with their tables (spec §5.2, "The tests"; X2) — group I

Implementer: Haiku, effort `high` (`max` for Task 10). Review: Sonnet, of each table: every "removed with" row is read against the old test, and one "carried" row in five is checked against the old assertions (`git show <base>:<file>`).

**The procedure, the same for each old spec file:**

1. List every test of the file, by its full title (the `describe` path and the `it`).
2. For each, read its assertions and every conditional branch of the code it drives (`CLAUDE.md`: read the old behaviour against the baseline), and give it one outcome:
   - **carried**: a test of the new model asserts the same behaviour; the row names its file and title. If none exists, write it now, in the file the lane names, against the new entry points, and run it in Chromium.
   - **removed with**: the behaviour is one that spec §5.2's table removes; the row quotes the row of that table (or D4, D10 of this plan).
   - **finding**: neither. Stop the file there, and report it: the behaviour, the old test, and the two options you see. The orchestrator takes it to the designer; nothing is deleted until it is ruled.
3. Write `docs/superpowers/reports/2026-12-07-motion-step5c-tables/<old-file-name>.md`: a line with the old file, the base SHA, the count of each outcome; then the table `| # | Old test | Outcome | New test (file › title), or the row it goes with |`.
4. **Delete nothing and edit no old test**: the old files still run until the task of group J that the table's "removed with" rows name deletes them.

A file that holds both writings (`connect`, `layout`, `svg`, `animate` and others) gets rows for its old tests only; its table says so in its first line.

| Task | Branch                       | Old spec files (`packages/motion/src` unless said)                                                                                                                                                                                                                                                                                        | New tests go to                                                                                                                                                     |
| ---- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 10   | `test/motion-5c-10-bind`     | `bind.browser` (87 tests), `named-motion.browser`, `bind-load-failure.cold.browser`, `bind-play-load-failure.cold.browser`                                                                                                                                                                                                                | `attach.browser.spec.ts`, `triggers/presence.browser.spec.ts`, `played-motion.browser.spec.ts`                                                                      |
| 11   | `test/motion-5c-11-presence` | `motion-box.browser`, `hidden-presence.browser`, `host-state.browser`, `presence-mark.browser`, `animate.browser` and `animate.cold.browser` (their old tests)                                                                                                                                                                            | `triggers/presence.browser.spec.ts`, `attach.browser.spec.ts`                                                                                                       |
| 12   | `test/motion-5c-12-player`   | `play`, `play.browser`, `reveal.browser`, `scrub.browser`, `loop.browser`, `loop-length.browser`, `continuous.cold.browser`, `timing-integration` (both), `fallbacks.browser`, `amplitude`                                                                                                                                                | `triggers/in-view.browser.spec.ts`, `triggers/scroll.browser.spec.ts`, `triggers/loop.browser.spec.ts`, `triggers/change.browser.spec.ts`, `player.browser.spec.ts` |
| 13   | `test/motion-5c-13-layout`   | `layout.browser` (its old half, 66 tests in the file), `shared.browser`, `layout-held-state.browser`, `layout-loader*.browser`, `stagger` and `stagger.browser`, `split-play` and `split-play.browser`, `split-cold.browser`, `split-load-failure.browser`, `text.browser`, `svg.browser`                                                 | `triggers/layout.browser.spec.ts`, `target.browser.spec.ts`, `motion-complete.browser.spec.ts`                                                                      |
| 14   | `test/motion-5c-14-connect`  | `connect.browser` (its old half), `connect-parity.browser`, `coexistence.browser`, `coexistence.cold.browser`, `legacy-claims`, `claim-bridge`, `engine-entry`, `scope.browser`, `scope.cold.browser`, `gesture-binding.browser` and `value` (their old tests); and the validation: `define-motion`, `verbless`, `motion-spec`, `presets` | `connect-triggers.browser.spec.ts`, `claims.browser.spec.ts`, `define-motion.spec.ts`                                                                               |
| 15   | `test/motion-5c-15-react`    | `packages/ui-react/src/tests`: `Motion.spec`, `useMotion.spec`, `useMotion.integration.spec`, `Motion.component.integration.spec`, the old tests of `Motion.triggers.spec` and `Presence.integration.spec`                                                                                                                                | `Motion.parity.integration.spec.tsx`, `Motion.triggers.spec.tsx`                                                                                                    |
| 16   | `test/motion-5c-16-angular`  | `packages/ui-angular/src/lib/motion`: `motion.spec`, `motion.integration.spec`, `motion.component.integration.spec`, `motion.shared.integration.spec`                                                                                                                                                                                     | `motion.parity.integration.spec.ts`                                                                                                                                 |
| 17   | `test/motion-5c-17-svelte`   | `packages/ui-svelte/src/lib/motion`: `motion.spec`, `motion.integration.spec`, `motion.components.integration.spec`                                                                                                                                                                                                                       | `motion.parity.integration.spec.ts`                                                                                                                                 |

Not carried here, because their subject is rewritten by its own task, which writes the table: `reserve.browser`, the three `*.reserved.integration` specs and `reserved-kinds.browser` (Task 28); `sequence` and `sequence.browser` (Task 24); `manifest*` (Task 32); `badge.spec` (Task 21).

**X2 (spec §7.2), written here:** Task 10 adds to `triggers/presence.browser.spec.ts` "reverse() on the handle of a presence ends on its first keyframe"; Task 12 the same in `triggers/change.browser.spec.ts` and `triggers/in-view.browser.spec.ts`. Each pauses the play at half of its duration, calls `getBinding(el, trigger).handle.reverse()`, seeks to the end and reads the first keyframe's values with `getComputedStyle`. The step of a sequence is Task 24's.

- [ ] **Step 1: Write the tables**, file by file, by the procedure. **Step 2: Write the missing tests** and run each new or edited file: `MOTION_BROWSERS=chromium npx vitest run --project browser <file>` in `packages/motion`; `npx vitest run <file>` in `packages/ui-react` and `packages/ui-svelte`; `npx jest -c jest.config.cjs <file>` in `packages/ui-angular`: PASS.
- [ ] **Step 3: Check the count**: the rows of each table equal `grep -cE "^\s*(it|test)(\.each)?\(" <old file>`, or the first line says why not (`it.each` rows, the new half of a mixed file).
- [ ] **Step 4: Commit** `test(motion): the tests of <subject> carried to the new model, with their tables` (one commit per old file's new tests is fine; the tables in the last).

---

## Group J: the adapters, then the core, lose the old model

A task of group J deletes an old spec file only when every row of its table is "carried" or "removed with"; it cites the table in its commit. It appends the names it removed to `packages/motion/scripts/removed-names.mjs` (from Task 25 on, which creates it).

### Tasks 18/35 to 20/35: the adapters lose the old props, inputs and overloads (spec §5.2, row 3; §3.11, §4.2, §4.3) — three lanes

Implementer: Haiku, effort `high`. Review: Sonnet, each against React's `useMotion.ts` as it is after Task 18.

| Task | Branch                          | Files                                                                                                                                                                              |
| ---- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 18   | `refactor/motion-5c-18-react`   | `packages/ui-react/src/lib/motion/Motion.tsx`, `index.ts`, `lib/hooks/useMotion.ts`; delete the old files of `src/tests` that Task 15's tables cover                               |
| 19   | `refactor/motion-5c-19-angular` | `packages/ui-angular/src/lib/motion/motion.ts`; delete what Task 16's tables cover                                                                                                 |
| 20   | `refactor/motion-5c-20-svelte`  | `packages/ui-svelte/src/lib/motion/motion.attachment.svelte.ts`, `motion.types.ts`, `motion.description.ts`, the fixtures of the deleted specs; delete what Task 17's tables cover |

**Interfaces (what is left; nothing is added):**

- **React.** `MotionOwnProps` loses `name`, `settled`, `paused` and the top `restoreFocus`; `state` is typed as the app states read it (a name, a list of names with falsy entries, or null) and no other value replays anything. `useMotion<T>(options: UseMotionTriggers): UseMotionReturn<T>` is the only signature: the overload `useMotion(source, options?)`, `isTriggersOptions`, `legacyKeyOf`, the legacy binding, its effects and the kind words of `play()` go; `play(what?: MotionSource | TriggerReplay)` and `binding(trigger: string)` stay, as `Attachment` has them.
- **Angular.** The selector loses `[udxMotion]` as a source; the inputs `udxMotion` (source), `udxMotionSettled`, `udxMotionPaused` and `udxMotionRestoreFocus` go, and `udxMotionState` keeps the app states only. `exportAs: 'udxMotion'` stays; `bindingOf(kind?)`, `KIND_WORDS` and `isKind` go; `play(what?: MotionSource | TriggerReplay)` and `binding(trigger)` stay. The server writes `data-motion-phase` only: the write of `data-motion-presence="present"` goes.
- **Svelte.** `motion(what: Triggers & Target, live?: () => MotionLive)` is the only signature; the overload with a source and `MotionAttachmentOptions` go. `presence` (the transition) finds its attachment by **the attachments of the node that carry a presence trigger** (`attachmentsOf(node)` and `triggerNamesOf`), not by `binding('presence') !== undefined` and not by `getMotion` (5b's M1): a presence whose motion is not defined yet still gets its exit.
- No file of `packages/ui-*/src/lib` outside the motion folders and `useMotion*` changes. A component of an adapter that used an old prop of `Motion` is a finding.

- [ ] **Step 1: Write the failing tests.** Type tests (React: `Motion.types.spec.tsx`; Angular and Svelte: their parity spec's type section): "`name`, `settled`, `paused` and a top `restoreFocus` are not props of `Motion`" (`// @ts-expect-error` on each); the same for the Angular inputs (a template with `udxMotion="fade"` binds no input: the directive is not instantiated by that attribute alone) and for `motion('fade')` in Svelte. Behaviour: "a `state` that is not a name of `states` plays nothing" (the three adapters, in their parity spec); Svelte only: "a `transition:presence` whose motion is defined after the element is shown plays its exit" (the node is removed after `defineMotion`; `motion-end` is dispatched with the phase of an exit).
- [ ] **Step 2: Run** the adapter's unit command on those files (`npx vitest run <file>`; Angular `npx jest -c jest.config.cjs <file>`): FAIL.
- [ ] **Step 3: Remove**, then delete the old spec files and fixtures that the tables cover. **Step 4: Run** the adapter's whole unit suite and its types (`npx tsc --noEmit -p tsconfig.spec.json`; Svelte: `npx svelte-check`): PASS, no new error. Grep `apps/doc/src` for each removed name: nothing (group I).
- [ ] **Step 5: Commit** `refactor(ui-<adapter>)!: the old motion writing goes`.

### Task 21/35: the badge is an attachment (spec §5.4, "The badge"; §1.3, deviation 8; D4) — `refactor/motion-5c-21-badge`

Implementer: Haiku, effort `high`. Review: none (its two spec files, N-readings of Task 9, and the final review).

**Files:** Modify `packages/core/src/lib/dom/badge.ts`, `badge.spec.ts`; Create `docs/superpowers/reports/2026-12-07-motion-step5c-tables/badge.spec.md`.

**Interfaces:** The controller's interface (`setVisible(visible, instant?)`, `destroy()`) and its adapters do not change. `motion(element, spec, { present, settled: true })` becomes one `attach(element, { presence: { enter: <the spec without its verb, with its timing and its reduced form>, enterOnAttach: false }, present })` made once, then `setPresent(visible)`; `instant` and reduced motion keep today's result (the state changes with no animation). `visibility: hidden` is still written by the controller when the exit has ended, and only if no newer change came (the `run` counter).

- [ ] **Step 1:** Write the table of `badge.spec.ts` (the procedure of Tasks 10 to 17), then rewrite its 14 tests against the DOM and `getBinding(element, 'presence')` instead of the legacy binding: same expectations. Add "a badge shown, hidden and shown again before the exit ends is visible at the end" if no row covers it.
- [ ] **Step 2: Run** `cd packages/core && npx vitest run src/lib/dom/badge.spec.ts`: FAIL. **Step 3: Implement. Step 4: Run**: PASS; `grep -n "motion(" src/lib/dom/badge.ts`: nothing.
- [ ] **Step 5: Commit** `refactor(core): the badge plays its presence through attach`. The orchestrator then runs Task 9's comparison for the badge in Chromium.

### Task 22/35: the ten presets (the model's §2.5; spec §5.2, §8; D4) — `refactor/motion-5c-22-presets`

Implementer: Haiku, effort `high`. Review: none.

**Files:** Modify `packages/motion/src/presets.ts`, `presets.spec.ts`; `apps/doc/src/pages/motion/_presets.astro`, `src/components/motion/scenes/Presets.astro`, `PresetSpecimen.astro`, `PresetTile.tsx`, `scenes/presets.ts`, the examples `motion-presets.*`; `motion-old-names.allowed.json` **[shared]**.

**Interfaces:** `presets.ts` exports exactly `fade`, `rise`, `grow`, `trace`, `dip`, `shake`, `parallax`, `spin`, `breathe`, `blink`, with the keyframes and timings of the model's §2.5, word for word, and no `verb`, `stagger`, `range` or `pause`. `slide`, `cascade`, `scale`, `draw`, `press`, `reflow` and `rotate` are deleted. Until Task 27 the type of each is `MotionRef<name, VerblessSpec>`.

- [ ] **Step 1: Write the failing tests** in `presets.spec.ts`: "the presets are the ten of the model, and no other" (`deepEqual` of the sorted exported names); one test per preset with its keyframes and timing as the model's table gives them; "no preset holds a verb, a stagger, a range or a pause". In the doc: remove the preset files from `pending`.
- [ ] **Step 2: Run** `cd packages/motion && npx vitest run --project unit src/presets.spec.ts` and the doc's `motion-old-names`: FAIL.
- [ ] **Step 3: Implement.** The page shows ten tiles, each played by the trigger it is written for (the model's column "Written for"): `fade`, `rise`, `grow` by a presence replayed from the tile, `trace` on an SVG shape, `dip` by a press held, `shake` by `change`, `parallax` by `scroll` in a scroll container of the tile, `spin`, `breathe`, `blink` by `loop`. The tiles of `grow`, `dip` and `trace` are new (spec §8). No tile has a pause button.
- [ ] **Step 4: Run** both: PASS. `grep -rnE "\b(slide|cascade|reflow)\b" packages/*/src --include=*.ts --include=*.tsx --include=*.svelte` outside specs that Task 25 deletes: nothing.
- [ ] **Step 5: Commit** `refactor(motion)!: the presets are the ten of the model`.

### Task 23/35: Tailwind's `motion-[name]` goes (spec §5.2, row 11) — `refactor/motion-5c-23-tailwind`

Implementer: Haiku, effort `high`. Review: none.

**Files:** Modify `packages/tailwind/src/plugins-tailwind/motion-name.ts` and its spec.

- [ ] **Step 1: Write the failing test**: "`motion-[fade]` generates no rule; `motion-none` still sets `--udx-motion: none`; `motion-enter-[fade]` and each utility per trigger still generate theirs".
- [ ] **Step 2: Run** the spec: FAIL. **Step 3: Remove** the `motion` matcher that takes a name, and its TSDoc lines. **Step 4: Run**: PASS; grep `apps/doc/src` and `packages/*/src` for `motion-\[`: nothing.
- [ ] **Step 5: Commit** `refactor(tailwind)!: motion-[name] goes; a motion is named per trigger`.

### Task 24/35: a sequence's steps are plays of the registry (spec §5.2, "Sequences"; §1.3, deviation 9; X2) — `refactor/motion-5c-24-sequences`

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:** Modify `packages/motion/src/sequence.ts`, `sequence.spec.ts`, `sequence.browser.spec.ts`; Create the tables `sequence.spec.md` and `sequence.browser.spec.md`.

**Interfaces:**

- `SequenceSpec`, `SequenceStep`, `SequenceBinding` and every export of the `sequence` entry keep their names and types; `SequenceSpec.verb` keeps its two values.
- `sequence.ts` imports nothing from `play.js`. A step is validated as a motion without a verb (`validateVerblessSpec`; the `{ ...fields, verb: 'appear' }` calls go) and is played as an **event of level 8 that releases**: from its first keyframe, with the delay the sequence computes, through the same function a manual play uses (`manual-play.ts`; read it and reuse its claim, do not write a second player). A step never repeats (ruling 19). `paintFrame` (the first keyframe held before a delayed step) becomes a hold of the registry, released when the step starts.

- [ ] **Step 1: Write the tables**, then the tests. The two files pass "edited only where they read `element.style` for an end that is now released" (spec): list each such edit in the table. Add: X2, "reverse() on the handle of a step ends on its first keyframe"; Review Focus 5, "a sequence replayed while its steps play leaves no step held: after the second play ends, `getAnimations()` is empty and each element is at rest", and the same under reduced motion (each step ends at rest, nothing animates); "a step's claim is at level 8: a hover on the same channel is covered while the step plays and holds again after it".
- [ ] **Step 2: Run** `npx vitest run --project unit src/sequence.spec.ts` and `MOTION_BROWSERS=chromium npx vitest run --project browser src/sequence.browser.spec.ts`: the new tests FAIL.
- [ ] **Step 3: Implement. Step 4: Run** both: PASS; `grep -n "play.js\|verb: 'appear'" src/sequence.ts`: only the default of `SequenceSpec.verb`.
- [ ] **Step 5: Commit** `refactor(motion): a sequence plays its steps through the registry`.

### Task 25/35: the old entry points, attributes and mark go (spec §5.2, rows 1, 2, 7, 10 and 11) — `refactor/motion-5c-25-entry-points`

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Delete: `packages/motion/src/bind.ts`, `named-motion.ts`, `kind-bindings.ts`, `legacy-claims.ts`, `claim-bridge.ts`, and the old spec files that the tables of Tasks 10, 11 and 14 cover (`bind.browser`, `named-motion.browser`, the two `bind-*-load-failure.cold`, `coexistence*`, `legacy-claims`, `claim-bridge`, `presence-mark.browser`, the old tests of `connect.browser`, `motion-box`, `hidden-presence`, `host-state`, `animate*`)
- Modify: `index.ts`, `animate-entry.ts`, `connect.ts`, `presence-state.ts`, `box.ts`, `attach.ts`, `attachment.ts`, `ignored-report.ts`, `slots.ts`, `scope-entry.ts` (its import of `bind.js` only), `played-motion.ts`, `attach.alone.browser.spec.ts`, `attach.browser.spec.ts`, `connect-triggers.browser.spec.ts`
- Create: `packages/motion/scripts/removed-names.mjs`, `packages/motion/scripts/old-names.test.mjs`

**Interfaces:**

- Gone from every entry: `motion`, `motionWhenDefined`, `motionsWhenDefined`, `getMotion`, `getMotions`, `playListed`, `listedTarget`, `orderMotions`, `MotionBinding`, `BindOptions`, `DeferredMotion`, `LEGACY_ATTRIBUTES`, `OLD_PRESENCE_MARKS`, `PHASE_OF_OLD_MARK`, `claimLegacy`, `adoptLegacyClaims`, `ClaimingVerb`, `LegacyClaimer`, `LegacyPlay`, `claimExternally`, `legacyClaimer`, `LEVEL_OF_VERB`.
- Kept, and where they live now: `motionBox`, `hasNoBox` and `MOTION_BOX` in `box.ts`; `presenceMarkTaking` and `PresenceMarkTaking` in `presence-state.ts`; `reserveMotion(element, kinds, owner)` in `slots.ts`, with its signature unchanged until Task 28. `slots.ts` keeps only that, `ownerOf` and the "two sources" functions the registry imports (`listRunning`, `unlistRunning`, `checkSources`, `RunningStyle`); `inertBinding`, `reportSameKind`, `nameOf` and its re-exports of `kind-bindings.js` go. How `attachment.ts` refuses a trigger on a reserved kind does not change here.
- `connect.ts` reads the attributes per trigger only: `data-motion="a b"`, `data-motion-paused` and the old sense of `data-motion-state` (an element with no `data-motion-state-*`) are not read. The mark is `data-motion-phase`; `data-motion-presence` is only the presence trigger's attribute, and the three reserved motion names (`entering`, `present`, `exiting`) leave the reserved list.
- `--udx-motion: <name>` is not read: `--udx-motion` takes `none` or nothing (`motion-style.ts` keeps that reading); a name is per trigger (`played-motion.ts`).
- `AttachmentRecord.refreshKinds` and `refreshKindsOf` go with the kinds of an attachment: an attachment no longer takes a kind from a legacy binding.
- `removed-names.mjs`: `export const REMOVED_NAMES: readonly string[]`, the names above. `old-names.test.mjs` (X1, run after the build): "no declaration file of `packages/motion/dist` that an entry of `exports` points to, and none of the three adapters' built `index.d.ts`, exports a name of the list" (it parses the `.d.ts` with TypeScript and follows `export *`; an adapter that is not built is reported as skipped, and the gate builds them).

- [ ] **Step 1: Write the failing tests.** `old-names.test.mjs` with the list. In `connect-triggers.browser.spec.ts`, Review Focus 1: "an element with `data-motion="fade"` is shown at rest: no animation, no inline style, not hidden; development reports once, naming `data-motion`; production reports nothing; nothing throws", and the same for `data-motion-paused` beside a `data-motion-loop` (the loop plays). "an element with `data-motion-state` and no `data-motion-state-*` plays nothing when the attribute changes". In `attach.alone.browser.spec.ts`: T6 no longer asserts a kind (its binding is defined once the `drivers` entry resolves), and group T's minor 2: in the RF6 test, a `console.error` spy stays silent when the waiting `change` names a motion whose definition, made after the `detach`, would be invalid.
- [ ] **Step 2: Run** the three browser files in Chromium and `node --test scripts/old-names.test.mjs` (after `npx vite build && npx vite build --mode development`): FAIL.
- [ ] **Step 3: Remove**, in this order, compiling after each: the exports of `index.ts` and `animate-entry.ts`; `connect.ts`'s legacy half; the mark; `bind.ts` and the four other files; the kinds of an attachment. Then delete the old spec files; the table of `attach.browser.spec.ts`'s "takes no kind" test (group T's minor 6) gets its row "removed with `kind-bindings.ts`" in `docs/…-tables/attach.browser.spec.md`.
- [ ] **Step 4: Run** `npx tsc --noEmit -p tsconfig.spec.json`, `npx vitest run --project unit`, the three browser files of Step 1 and `attach.browser.spec.ts`, `triggers/presence.browser.spec.ts` in Chromium, one at a time, the build, `node --test scripts/old-names.test.mjs scripts/side-effects.test.mjs scripts/package-exports.test.mjs`: PASS. Grep the three adapters and `packages/core/src` for each removed name: nothing but `reserveMotion`.
- [ ] **Step 5: Regenerate** `node scripts/generate-motion-manifest.mjs` (its export lists) and commit `refactor(motion)!: the old entry points, attributes and presence mark go`.

### Task 26/35: the old player and two entries go (spec §5.2, rows 5, 6, 8 and 12; D3) — `refactor/motion-5c-26-player`, after Task 25

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Delete: `play.ts`, `amplitude.ts`, `split-play.ts`, `continuous.ts`, `continuous-entry.ts`, `engine-entry.ts`, and the old spec files that the tables of Tasks 12, 13 and 14 cover (`play*`, `reveal.browser`, `scrub.browser`, `loop.browser`, `loop-length.browser`, `continuous.cold.browser`, `split-play*`, `amplitude`, `engine-entry`, the old tests of `layout.browser`, `shared.browser`, `stagger*`, `text.browser`, `svg.browser`, `fallbacks.browser`, `timing-integration*`)
- Modify: `index.ts`, `text-entry.ts`, `feature-loader.ts`, `svg-fields.ts`, `motion-style.ts`, `value-binding.ts`, `gesture-binding.ts`, `scroll.ts`, `layout/flight.ts`, `layout/flush.ts`, `claims/registry.ts`, `claims/frames.ts`, `hidden-presence.ts`, `providers/waapi.ts`; `package.json` (`exports`, `publishConfig.exports`, `sideEffects`), `vite.config.mts` (the entries), `.size-limit.mjs`, `scripts/side-effects.test.mjs`, `scripts/package-exports.test.mjs`, `scripts/tree-shake*.mjs`, `scripts/removed-names.mjs`; `apps/doc/src/lib/motion-facts.ts`, `apps/doc/src/pages/motion/loading-and-weight.astro`

**Interfaces:**

- Gone: `playMotion`, `playFrames`, `applyFrame`, `releaseFrame`, `paintFrame`, `applyRestingFrame`, `releaseOwned`, `restingFields`, `distanceScaleOf`, `amplitudeOf`, `prepareDraw`, `restoreDraw`, `DrawOwner`, `releaseDraw`, `loadContinuous`, `continuousModule`, `ContinuousApi`; the entries `./continuous` and `./engine` of the export map, and their lines `continuous` and `engine` of `.size-limit.mjs` (D3).
- `motionDisabled(element): boolean` moves to `motion-style.ts` unchanged; `value-binding.ts` and `gesture-binding.ts` import it from there.
- Each module that imported `play.js` for a function the registry now provides takes the registry's (`scroll.ts`, `layout/flight.ts`, `layout/flush.ts`, `claims/registry.ts`); a function it used that has no caller left is deleted with it. **A caller for which the registry has no equivalent is a finding**: stop and report it, with the function and its caller.
- The `sideEffects` list loses `continuous-entry` (eleven modules, four paths each); G2's count follows. `LAZY_ENTRIES` loses `./continuous-entry.js`. The text entry no longer loads `split-play`: the split of a text is the target's (`target.ts`).

- [ ] **Step 1: Write the failing tests.** Append the names to `REMOVED_NAMES`. In `package-exports.test.mjs`: "the export map has no `./continuous` and no `./engine` key, in `exports` and in `publishConfig.exports`"; G2's list is eleven modules. A unit test "`motionDisabled` is exported by `motion-style` and reads the policy" (moved from where it is tested today).
- [ ] **Step 2: Run** the build and `node --test scripts/old-names.test.mjs scripts/package-exports.test.mjs scripts/side-effects.test.mjs`: FAIL.
- [ ] **Step 3: Remove**, compiling after each file. **Step 4: Run** `tsc`, the unit suite, the build, `node --test scripts/*.test.mjs`, then in Chromium, one at a time: `triggers/scroll`, `triggers/loop`, `triggers/in-view`, `triggers/layout`, `target`, `motion-complete`, `value-binding`, `gesture-binding`, `sequence`, `svg`, `text`, `layout`: PASS.
- [ ] **Step 5: The loading page** loses the rows of the two entries and the sentence on `@udixio/motion/engine`; what the engine weighs is the `attach` scenario it already prints. **Commit** `refactor(motion)!: the old player and the engine and continuous entries go`.

### Task 27/35: one spec, and `inspect` per trigger and per channel (spec §5.2, row 4 and "inspect() and revert()") — `refactor/motion-5c-27-one-spec`, after Task 26

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Modify: `motion-spec.ts`, `define-motion.ts`, `definition-store.ts`, `read-motion.ts`, `presets.ts` (the type of each preset), `scope-entry.ts`, `index.ts`, `scripts/removed-names.mjs`; `define-motion.spec.ts`, `verbless.spec.ts` (renamed `motion-spec.spec.ts`, merged with the file of that name), `read-motion.spec.ts`, `scope.browser.spec.ts`, `scope.cold.browser.spec.ts`, `attach.types.spec.ts`; `apps/doc/src/components/motion/scenes/Inspect.astro` and `_inspect.astro` if the output differs from what Task 6 wrote
- Not here: `manifest-contract.ts` and `manifest-validation.ts` keep version 1's tables until Task 32; this task stops reading the per-verb ones.

**Interfaces:**

- `MotionSpec` is the spec of the model's §3.1 (today's `VerblessSpec`, renamed). Gone: `LegacySpec`, `VerblessSpec`, `Verb`, `MotionKind` (`slots.ts` declares for itself `type ReservedKind = 'presence' | 'layout' | 'emphasis'`, the three kinds its ten callers pass, until Task 28 deletes the file), `kindOf`, `isPresenceVerb`, `isVerbless`, `validateVerblessSpec` (it **is** `validateMotionSpec` now, one function, same signature as today's `validateVerblessSpec`), and the per-verb options of a spec (`repeat`, `range`, `axis`, `exit`, `stagger`, `split`, `shared`, `origin` as fields of a motion: read `manifest-contract.ts`'s `spec.optional` against the model's §3.1 and keep only what the model's spec has).
- A spec that carries `verb` or another removed field: `validateMotionSpec` gives the issue `{ path: '/spec/<field>', code: 'unknown_field' }` (amended 2026-12-10, Task 27 ruling: every validator path starts with `/spec`); `readMotion` gives an unread motion whose reason is that path; `defineMotion` throws in development as it does for any invalid spec, and `attach` with it inline never throws (ruling 16). `refusedVerbs` is no longer read: every verb is refused, by the one rule.
- `inspect(root?)` returns, per element, its attachments with **the bindings per trigger** (`trigger`, `contract`, `active`, the motion's name or "inline") and **the claims per channel** (`channel`, `level`, `source`), then the values, gestures and sequences as today. The fields `kind` and `verb` go from every row. A reservation is listed with its owner (Task 28 gives it its final shape: until then the row reads `slots.ts`). `revert(root?)` detaches the attachments; a reservation stays held, as today.

- [ ] **Step 1: Write the failing tests.** `motion-spec.spec.ts`: "a spec with a `verb` is refused with the path `/spec/verb`", and one row per removed field (`it.each`). Review Focus 2, in `attach.browser.spec.ts`: "an inline motion that carries `verb: 'appear'` binds nothing and throws nothing, in development and in production; development reports once with the path `/spec/verb`; a `hover` on the same element binds". `scope.browser.spec.ts`: "inspect lists the bindings of an element per trigger and its claims per channel, and no row has a `kind` or a `verb` key". `attach.types.spec.ts`: "`MotionSpec` has no `verb`" (`@ts-expect-error`). Append the names to `REMOVED_NAMES`.
- [ ] **Step 2: Run** the unit files and `scope.browser`, `attach.browser` in Chromium: FAIL.
- [ ] **Step 3: Implement**; delete the tests of `define-motion.spec.ts` and `verbless.spec.ts` that Task 14's tables give "removed with `verb`".
- [ ] **Step 4: Run** `tsc` on motion's spec project, the unit suite, the build, `node --test scripts/*.test.mjs`, and `node scripts/generate-motion-manifest.mjs`; `tsc` in the three adapters and `svelte-check` (they import `MotionSpec`): PASS, no new error. Grep `packages/*/src` for `LegacySpec|VerblessSpec|MotionKind|kindOf|isVerbless`: `slots.ts` only.
- [ ] **Step 5: Commit** `refactor(motion)!: a motion has one spec, and inspect lists triggers and channels`.

---

## Group K: the reservation, the components, the manifest

### Task 28/35: `reserveMotion` by channel (spec §5.3; §1.3, deviations 3 to 6; U6, N1) — `feat/motion-5c-28-reservation`

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:**

- Create: `packages/motion/src/reservations.ts`, `reservations.spec.ts`, `reservation.browser.spec.ts`; the tables `reserve.browser.spec.md`, `reserved-kinds.browser.spec.md` and one per adapter's `*.reserved.integration.spec`
- Delete: `packages/motion/src/slots.ts`, `reserve.browser.spec.ts`; `packages/core/src/lib/dom/reserved-kinds.browser.spec.ts` (rewritten as `reserved-channels.browser.spec.ts`)
- Modify: `attach.ts` (`AttachOptions`), `attachment.ts` and `binders/*` (the check before a bind and at each change of a motion), `played-motion.ts`, `animate.ts`, `animate-entry.ts`, `index.ts`, `ignored-report.ts`, `scope-entry.ts`, `claims/reports.ts`, `claims/lifecycle.ts`, `claims/state.ts`, `claims/drive.ts`, `scripts/removed-names.mjs`; the ten callers in `packages/core/src/lib/dom` (the mechanical change below, nothing more); the three adapters' `*.reserved.integration.spec` and their fixtures; `packages/ui-angular/src/lib/motion/motion.ts` and the two other adapters only where they name a reserved kind

**Interfaces:**

```ts
/** What a component reserves on an element: channels it animates, the presence, the layout. */
export interface ReservedParts {
  /** Channels or shorthands, as a motion writes them: `scale` is `scaleX` and `scaleY`. */
  readonly channels?: readonly string[];
  readonly presence?: boolean;
  readonly layout?: boolean;
}
/** A reservation: who holds it, and how it ends. */
export interface MotionReservation {
  readonly owner: string;
  release(): void;
}
export function reserveMotion(
  element: Element,
  parts: ReservedParts,
  owner: string,
): MotionReservation;
/** What a trigger asks of an element: the channels its motion writes, the presence, or the layout. */
export type ReservedAsk =
  | { readonly channels: ReadonlySet<Channel> }
  | { readonly presence: true }
  | { readonly layout: true };
/** The reservation that refuses `ask` on `element`, and the word it refuses it for; undefined when free, or when `own` is the holder. */
export function reservedAgainst(
  element: Element,
  ask: ReservedAsk,
  own?: MotionReservation,
): { readonly owner: string; readonly what: string } | undefined;
/** Tells `listener` each time a reservation is made on an element. Engine only: no entry exports it. */
export function onReserved(listener: (element: Element) => void): () => void;
/** The owner of the first reservation of `element`: the name `animateStyle` gives its source. */
export function ownerOf(element: Element): string | undefined;
```

- `reservations.ts` imports nothing of the registry and of `attachment.ts` (spec §5.3). It keeps, per element, the reservations **by reservation**: two reservations of one element are independent, and `release()` of one frees only what no other holds. `what` is the word the reservation was given (`scale`, not `scaleX`), `presence` or `layout`. Its top level is data only (G1).
- `AttachOptions` gains `reservation?: MotionReservation`: the attachment is its holder's own and is never refused by it.
- **The check**, in the binders: before a trigger binds and at each change of its motion, `reservedAgainst(element, ask, options.reservation)` with `channelsOf` of the motion's reading (a presence: `{ presence: true }` first, then the channels of its entry and exit; a layout: `{ layout: true }`). Refused: the trigger is **not bound, whole**, and development reports once per element and trigger, in the words of spec §5.3: `"<motion>" ignored: <Owner> animates <what> on this element`, or `… <Owner> already holds the presence of this element`, or `… the layout of this element`. Production reports nothing. `playedMotion` makes the same check on a motion that a CSS variable puts in place of the bound one: refused, the bound one plays.
- **A trigger bound before the reservation** is detached and reported the same way: the engine subscribes `onReserved` at the first attachment it makes (in the function that makes a record, never at a module's top level) and re-checks the bound triggers of that element.
- **A manual play is never refused** (`animateStyle`, `attachment.play` at level 8).
- **Gone** (spec §1.3, deviation 5): `checkSources`, `listRunning`, `unlistRunning`, `RunningStyle`, the `listed` field of the registry's records, `RESERVED_KINDS`, `ReservedKind`, the ignored reason `reserved-kind` (it is `reserved`), and every test of the "two sources" report (each gets its row "removed with the two-sources report" in the table of its file).
- **The ten callers, mechanically**: `reserveMotion(el, 'presence', Owner)` becomes `reserveMotion(el, { presence: true }, Owner)`, `'layout'` becomes `{ layout: true }`, the list becomes both, and the date picker's `'emphasis'` becomes `{ channels: ['translate', 'opacity'] }` (what its month change animates); each keeps the returned reservation and calls `release()` where it called the function. Their channels are Task 29's.
- `inspect` lists each reservation as `{ owner, channels, presence, layout }`.

- [ ] **Step 1: Write the failing tests.**
  - `reservations.spec.ts` (U6): "a motion that writes a reserved channel is refused, and the word is the one reserved" (`scale` reserved, a motion writing `scaleX`: `{ owner: 'Snackbar', what: 'scale' }`); "a motion on a free channel passes"; "the presence and the layout are refused apart from the channels"; "the holder's own attachment passes"; "`release` frees"; Review Focus 3: "two reservations of one element by one owner: releasing the first frees nothing the second holds"; "`onReserved` tells its listener once per reservation, and not after its stop".
  - `reservation.browser.spec.ts` (N1, three engines at the gate): "a `hover` whose motion scales a panel that reserves `scale` binds nothing, and the report names the owner and `scale`"; "a `hover` that writes `y` plays"; "a `presence` on a reserved presence is refused; a `layout` on a reserved layout is refused"; "the owner's own presence, attached with `{ reservation }`, plays"; "`--udx-motion-hover` naming a motion on a reserved channel: the bound motion plays"; "a manual play on a reserved channel plays"; Review Focus 4: "a trigger refused under a reservation binds at the `update` that follows the `release`, and not before; a trigger bound before a reservation is detached, and reported once"; "no refusal throws, in development and in production".
  - Rewrite `reserved-channels.browser.spec.ts` (core) and the three `*.reserved.integration.spec` for channels, each from its table: the same cases, with `<Motion as={Snackbar} hover="lift">` playing, `presence="rise"` refused and `hover="grow"` refused, as spec §5.3 writes them.
- [ ] **Step 2: Run** `npx vitest run --project unit src/reservations.spec.ts` and `MOTION_BROWSERS=chromium npx vitest run --project browser src/reservation.browser.spec.ts`: FAIL.
- [ ] **Step 3: Implement**, then the ten callers. **Step 4: Run** both, `tsc` in motion and in `packages/core`, motion's unit suite, the build, `node --test scripts/*.test.mjs` (G1 reads `reservations.ts`; X1 with `REMOVED_NAMES` extended), core's unit suite, and the three adapters' reserved specs: PASS. `grep -rn "slots\|RESERVED_KINDS\|checkSources\|MotionKind" packages/*/src`: nothing.
- [ ] **Step 5: Commit** `feat(motion)!: a component reserves channels, the presence and the layout`.

### Task 29/35: each controller reserves what it animates (spec §5.3, the table) — two lanes, after Task 28

Implementer: Haiku, effort `high`. Review: none (the browser specs of each controller, and the final review).

| Lane | Branch                         | Controllers (`packages/core/src/lib/dom`)                                                                                                                                                                                                                                                                                                                                        |
| ---- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a    | `feat/motion-5c-29a-reservers` | `tabs` (both calls), `fab-menu` (panel, each action, trigger), `search`, `side-sheet`, `tooltip`, `navigation-rail`, `date-picker`                                                                                                                                                                                                                                               |
| b    | `feat/motion-5c-29b-roots`     | The controllers that reserve nothing today (the spec counts eight; the files to read are these): `carousel`, `custom-scroll`, `fab`, `linear-indeterminate`, `navigation-rail-item`, `slider`, `split-button`, `state-layer`, `switch`, `tab-panels`, `text-field` and `text-field-autosize`, `component-motion` (`grep -L reserveMotion` at the task gives the list that holds) |

Not here: `snackbar` (Task 30), `menu-motion` and `circular-progress` (Task 31).

**Interfaces:** For each controller, read every `animateStyle` call and every animation it starts, and write in the commit message the list "element: channels". The rule (spec §5.3): **a controller reserves what it animates on an element an author can reach**, the component's root or its motion box (`motionBox`); an inner element that no `<Motion as>`, `udx…` input or `{@attach}` can target is not reserved. The channels are given as the controller writes them (`opacity`, `scale`, `translate`, `width`, `height`); the presence and the layout a controller reserved are kept. A controller of lane b that animates nothing reachable is left untouched and listed as such.

- [ ] **Step 1: Write the failing test** in each controller's browser spec (or its unit spec where it has no browser one): "an author's hover that writes <a channel the controller animates> on the root is refused and names <Owner>; one that writes <a channel it does not> plays", through the real `attach`.
- [ ] **Step 2: Run** each edited spec, one at a time: `CORE_BROWSERS=chromium npx vitest run --project browser <file>`: FAIL. **Step 3: Implement. Step 4: Run**: PASS, and the controller's existing tests pass unedited.
- [ ] **Step 5: Commit** `feat(core): <controllers> reserve the channels they animate`, the list in the body.

### Task 30/35: the snackbar on a motion and the presence trigger (spec §5.4; N2; D20) — `refactor/motion-5c-30-snackbar`, after Task 28

Implementer: Haiku, effort `max`. Review: Sonnet.

**Files:** Modify `packages/core/src/lib/dom/snackbar.ts`, `snackbar.spec.ts`, `snackbar.browser.spec.ts` (additions only).

**Interfaces:**

- `SnackbarTransitionController` (`setOpen`, `destroy`) and its options do not change; no adapter is edited.
- The motion, private to the file, exactly as spec §5.4 writes it: `SNACKBAR_PRESENCE = { enter: { keyframes: [{ opacity: 0, scale: CLOSED_SCALE }, { opacity: 1, scale: 1 }], timingBy: { opacity: 'spring.fast.effects', scale: timing }, reduced: 'end' } }`, with no `exit`: the exit is the entry backwards, on the same two springs.
- `const reserved = reserveMotion(panel, { presence: true, channels: ['opacity', 'scale'] }, 'Snackbar')`, then `attach(panel, { presence: SNACKBAR_PRESENCE, present: open }, { reservation: reserved })`; `setOpen(next)` is `setPresent(next)`; `destroy()` is `detach()` then `release()`. The two `animateStyle` calls and the hand-written reduced branch go.
- The height: `auto` at once when opening; `0px` when the promise of `setPresent(false)` resolves as finished **and no newer change came**, as today. `transform-origin` stays an inline style of the controller. The panel is not `hidden` by the controller.

- [ ] **Step 0: Read `packages/motion/src/triggers/presence.ts`** for what holds the exit's last keyframe once the exit has ended. If the hold lasts while the attachment is absent, go on. **If it is tied to the `hidden` attribute, stop**: report the lines, and the two options (the controller sets `hidden`; the presence takes an option to hold without it). The designer rules before any code (D20).
- [ ] **Step 1: Write the failing tests** (additions; the 17 existing browser tests keep their expectations, N2): "open, close, reopen at 40 % of the close: the opacity and the scale continue from what is shown, with no jump" (`expectNoJump` against a twin); "after `destroy()`, `panel.getAnimations()` is empty and the panel has no inline opacity, scale or transform"; "under reduced motion the state changes at once and nothing animates"; "open, close and open again in one task: the height is `auto` at the end, and no later promise sets it to `0px`"; "the animated property is `scale`, and the computed matrix at half-way equals the baseline's" (the reading of Task 9, in the unit of this spec).
- [ ] **Step 2: Run** `CORE_BROWSERS=chromium npx vitest run --project browser src/lib/dom/snackbar.browser.spec.ts`: the new tests FAIL. **Step 3: Implement. Step 4: Run** it and `snackbar.spec.ts`: PASS, the existing expectations unedited (`git diff` of the two spec files shows additions only; an existing expectation that must change is a finding).
- [ ] **Step 5: Commit** `refactor(core): the snackbar plays its presence through the registry`. The orchestrator runs Task 9's comparison for the snackbar in Chromium.

### Task 31/35: the circular progress and the menu on the shorthands (spec §5.4, "The shorthands"; N3) — `refactor/motion-5c-31-shorthands`, after Task 28

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:** Modify `packages/core/src/lib/dom/circular-progress.ts`, `circular-progress.browser.spec.ts`, `menu-motion.ts`, `menu-motion.spec.ts`, `menu-motion.browser.spec.ts`.

**Interfaces:**

- **Circular progress.** The SVG's static `transform: rotate(-90deg)` stays an inline style the controller owns. The two loops animate the `rotate` shorthand: the keyframes turn **from 0 to 360** (they compose with the static transform; they no longer replace it), the indeterminate frames give `rotate: frame.turn + 90` where they gave `rotate(<turn>deg)` so that the computed matrix is the same (amended 2026-12-10 at review: the circle carries no static transform, only the SVG does, so the frames give `rotate: frame.turn` with no offset; the matrices equal the base in Chromium, Firefox and WebKit), and the reduced forms give `rotate: 0` (or `null` where they gave `transform: null`). Read each of the lines 32 to 83 that names `transform`.
- **Menu.** `CLOSED_FRAME` is `{ opacity: 0, scale: CLOSED_SCALE }` and `OPEN_FRAME` `{ opacity: 1, scale: 1 }`; `writeFrame`, `release` and `frames(property)` name `scale` where they named `transform`; `transformOrigin` is written as today (it applies to `scale`: CSS Transforms 2). The menu reserves `{ presence: true, channels: ['opacity', 'scale'] }`.

- [ ] **Step 1: Write the failing tests** (N3): "the animated property of the spinner is `rotate`, and `transform` is not animated"; "the spinner starts at 12 o'clock: at the start of a period the matrix of the SVG, `transform` and `rotate` composed, is a rotation of −90°"; "at a quarter of a period the composed matrix equals today's" (the value read on the base, written in the test); "the menu's animated property is `scale`; its composed matrix at the closed frame, half-way and open equals today's; the origin is the anchor's corner, as before". Each reads the matrix as Task 9's reader composes it.
- [ ] **Step 2: Run** each browser file in Chromium: FAIL. **Step 3: Implement. Step 4: Run** the three spec files: PASS, existing expectations unedited but the ones that name the string `transform` as the animated property (listed in the commit).
- [ ] **Step 5: Commit** `refactor(core): the circular progress and the menu animate rotate and scale`. The orchestrator runs Task 9's comparison for both in Chromium, and at the gate in Firefox and WebKit (the [Hyp] of spec §5.4 on `transform-origin` is proved there).

### Task 32/35: the manifest, version 2, and its freshness (spec §5.5; U7; D14, D19) — `feat/motion-5c-32-manifest`, after Task 27, beside Tasks 29 to 31

Implementer: Haiku, effort `high`. Review: Sonnet.

**Files:** Modify `packages/motion/src/manifest-contract.ts`, `manifest.ts`, `manifest-validation.ts`, `manifest.spec.ts`, `manifest-types.spec.ts`, `manifest.browser.spec.ts`, `motion-manifest.json` (generated), `scripts/generate-motion-manifest.mjs` if a list it writes changes; Create `scripts/motion-manifest.test.mjs`, the table `manifest.spec.md`; Modify `apps/doc/src/components/motion/api/ApiSpecFields.astro` and `MotionOptions.astro` where they read a removed key.

**Interfaces:**

- `version: 2`. **Gone**: `domains.verbs`, `supportedVerbs`, `refusedVerbs`, `visualFields`, `deferredVisualFields`, `exit`, `repeat`, `range` (`pause` went with the ruling); `spec.required: ['verb', 'keyframes']` and every list per verb (`*Verbs`); `defaults` per verb; `verbs`.
- **Kept or added** (the model's §3.9): the tokens; the shorthands; `spatialProperties`; `triggers`, one row per built-in trigger with its contract, level, options, live options, default reduced form and module, **read from `BUILT_IN_FACTS`** (never written a second time); `claimLevels`; the reduced forms; `spec` (today's `verbless`, renamed: `required: ['keyframes']` and the optional fields of the one spec); `axisProperties`; `presets` (the ten); `entries` and their exports; `reserved`; `constraints.lengthVisualFields` and, beside it, `constraints.lengthUnits` (moved from `domains`).
- `manifest-validation.ts` validates the one spec; no message names a verb; a document of `version: 1` is refused with `{ path: '/version', code: 'invalid_value' }`.
- `motion-manifest.test.mjs`: "the committed `motion-manifest.json` is what the generator writes from the sources" (it runs `generate-motion-manifest.mjs --check` and asserts exit 0, printing the diff of keys on failure).

- [ ] **Step 1: Write the table of `manifest.spec.ts`** (39 tests), then the failing tests (U7): "version 2 validates each of the ten presets"; "it validates each motion example of the docs" (every `defineMotion` spec literal of `apps/doc/src/examples/html/motion-*.html`, read as the existing doc-examples test of this file reads them); "the manifest has none of the removed keys" (the list above, as paths); "a spec with a `verb` is refused with `/spec/verb`"; "each built-in trigger of `BUILT_IN_TRIGGERS` has a row in `triggers`, and no row names another"; "`lengthUnits` is in `constraints`"; and the freshness test.
- [ ] **Step 2: Run** `npx vitest run --project unit src/manifest.spec.ts` and `node --test scripts/motion-manifest.test.mjs`: FAIL.
- [ ] **Step 3: Implement**; regenerate (`node scripts/generate-motion-manifest.mjs`). **Step 4: Run** both, `tsc`, the unit suite, `node --test scripts/*.test.mjs`; `cd apps/doc && node scripts/motion-api.mjs` then `--check`: PASS.
- [ ] **Step 5: Commit** `feat(motion)!: the manifest is version 2, and a test holds it fresh`.

### Task 33/35: the MCP reads version 2 (spec §5.5; U8) — `feat/motion-5c-33-mcp`, after Task 32

Implementer: Haiku, effort `high`. Review: none.

**Files:** Modify `packages/mcp/src/lib/loaders/motion.ts`, `motion.spec.ts`, `mcp.ts`, `mcp.handlers.spec.ts`, `mcp.integration.spec.ts`, `apps/doc/src/data/pages/mcp.mdx`; `packages/mcp/src/bundled/**` is regenerated by `scripts/snapshot.ts`, never by hand.

**Interfaces:** `MOTION_MANIFEST_SECTIONS` is the top-level keys of the bundled manifest, in the manifest's order (`verbs` and `defaults` go; `triggers`, `claimLevels` and the others of version 2 come). Every tool or resource that reads `domains.verbs`, `spec.*Verbs` or `defaults.<verb>` (find them: `grep -rn "verbs\|Verbs\|defaults" packages/mcp/src/lib`) reads `triggers` and `spec` instead, and its description says "trigger" where it said "verb".

- [ ] **Step 1: Write the failing test** (U8) in `motion.spec.ts`: "the sections are the keys of the bundled manifest" (`expect([...MOTION_MANIFEST_SECTIONS]).toEqual(Object.keys(await loadMotionManifest()))`, replacing the literal list of today); in the handlers spec: "the motion tool's answer for a trigger gives its contract, level and options", and "no tool description holds the word verb".
- [ ] **Step 2: Run** `cd packages/mcp && npx tsx scripts/snapshot.ts && npx vitest run`: FAIL. **Step 3: Implement. Step 4: Run**: PASS; `cd apps/doc && node --test tests/motion-old-names.test.mjs`: PASS for the bundled copy (remove its files from `pending` **[shared]**).
- [ ] **Step 5: Commit** `feat(mcp)!: the motion sections and tools follow manifest version 2`, the regenerated `src/bundled` in the same commit.

### Task 34/35: the components' pages, the authoring rules, and the ratchets closed (spec §8; D4 of §7.4) — `docs/motion-5c-34-components`, after Tasks 29 to 33

Implementer: Haiku, effort `high`. Review: none.

**Files:** Modify the "motion" notes of the Snackbar, Badge, Menu and Progress pages of `apps/doc` where a sentence names the mechanism (find them: `grep -rln "animateStyle\|transform\|reserve" apps/doc/src/data/pages apps/doc/src/pages --include=*.mdx --include=*.astro` under those four components); `docs/component-authoring.md`; `apps/doc/src/pages/motion/_choosing-an-api.astro` (the section "Put the motion on an element, or on a component"); `apps/doc/src/pages/motion/limits.astro`; `apps/doc/tests/motion-old-names.test.mjs` and `motion-old-names.allowed.json`; `apps/doc/tests/motion-step5-components.browser.test.mjs`.

**Interfaces:**

- `docs/component-authoring.md` gains "Reserving motion", the rules of a controller: reserve, on each element an author can reach, the channels you animate, the presence if you show and hide it, the layout if you fly it; attach your own trigger with `{ reservation }`; `animateStyle` is never refused; release in `destroy`; an author's trigger on a reserved part is refused whole and reported with your owner name (the three example lines of spec §5.3).
- `_choosing-an-api` says what an author sees: the three lines of spec §5.3 ("plays", "refused", "refused"), in four readings.
- The fixture's test gains, per component: "an author's hover on a free channel plays on the component, and one on a reserved channel is refused" (the page gets one such pair per adapter for the Snackbar).

- [ ] **Step 1: Close the ratchets.** Remove `{ todo }` from "pending is empty"; run `cd apps/doc && node --test tests/motion-old-names.test.mjs`: it FAILS on whatever is left in `pending`; clean each file left (it is yours now), until `pending` is `{}`.
- [ ] **Step 2: Write** the pages and the rules. **Step 3: Run** `node --test tests/motion-old-names.test.mjs tests/motion-step5-sentences.test.mjs tests/motion-examples.test.mjs tests/motion-nav.test.mjs`: PASS.
- [ ] **Step 4: Commit** `docs(motion): what a component reserves, and the old names are gone`.

---

## Gate 3/3

### Task 35/35: verification, the measures, the report, gate 3/3 — orchestrator

**The rules of this gate** are the seven of spec §9 ("How a gate runs"): one commit, and nothing merged while it runs; in parts, never as one script; each figure written in the gate log as its part ends, with its command; a fix followed by a logged re-run of its file in the three engines; a test that fails under load gets a cause or a written retry rule, never a re-run until green; no `pnpm install`, one build or one server at a time, merged worktrees removed first; the gate ends with a look. **This gate needs the maintainer's look** (spec §10, answer 5).

- [ ] **Step 1: Freeze.** Every branch of Tasks 1 to 34 is merged; `git status` of the maintainer's checkout is recorded; the SHA is written. Remove the merged worktrees; write `df -h .`, `df -i /tmp` and `free -g`; stop below 3 GB free. Move `.claude/worktrees/gate-5a` to the SHA (`git checkout --detach <sha>`; no install, D12).
- [ ] **Step 2: Build**, `--parallel=1`: `npx nx build @udixio/motion --skip-sync`, then `@udixio/core`, `@udixio/theme`, `@udixio/tailwind`, `@udixio/ui-react`, `@udixio/ui-svelte`, `npx nx build ui-angular --skip-sync --exclude-task-dependencies`, `@udixio/mcp`.
- [ ] **Step 3: Unit, types and scripts**, serially: in `packages/motion` `npx vitest run --project unit`, `node --test scripts/*.test.mjs` (`old-names` (X1) with the three adapters built, `motion-manifest`, `side-effects`, `package-exports`, `tree-shake`, `parity-table` among them), `npx tsc --noEmit -p tsconfig.spec.json`, the three generators with `--check`; `packages/core`'s unit suite and `tsc`; `packages/ui-react` `npx vitest run --project unit` and `tsc`; `cd packages/ui-angular && npx jest -c jest.config.cjs` and `tsc`; `packages/ui-svelte` `npx vitest run --config vite.config.ts` and `svelte-check`; `packages/tailwind`'s unit suite; `packages/mcp`'s suite (U8).
- [ ] **Step 4: Browser, motion**, one file at a time, engines in series (`MOTION_BROWSERS=<engine> npx vitest run --project browser <file>`): first `reservation` (N1), `sequence`, `connect-triggers`, `attach`, `attach.alone`, `scope`, each trigger's file (X2); then every other browser file left in `packages/motion`. `compositor.browser.spec.ts` in Chromium: **K1 to K6 again**, beside the figures of Task 0 (spec §7.5: the loops and three controllers changed the property they animate).
- [ ] **Step 5: Browser, core, React and Tailwind**, one file and one engine at a time: `packages/core` (`CORE_BROWSERS=<engine> npx vitest run --project browser <file>`), with `snackbar` (N2), `circular-progress` and `menu-motion` (N3) and `reserved-channels` first; `packages/ui-react`'s `browser` project in Chromium; **every browser spec of `packages/tailwind`** (D13): the five of `src/*.browser.spec.ts` and the fifteen of `tests/*.browser.spec.ts(x)`, each through the config that includes it (`tests/vitest.config.ts`, `search-motion.config.mts`; `vite.config.ts` excludes them from the unit run). A file that no config includes is a finding, written in the report with the command that was tried.
- [ ] **Step 6: The doc.** Build once (`cd apps/doc && npm run docgen && npm run docgen:check && node scripts/motion-api.mjs --check && npx astro build`; wait for a load below 4 and 3 GB of memory free), serve it once, then one file and one engine at a time, with `MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/<file>`: `motion-step5-components` (D2, and the comparison with the baseline in the three engines), `motion-step5`, `motion-step5-adapters`, `motion-step4`, `motion-trace`, `motion`, `motion-loop-band`, `motion-page-claims`, `animation`, `pages` (D1), `framework-urls`, `framework-tabs`, `components-box`, `recipes`, `sequences-hydration`; the node tests `motion-old-names` (D4, `pending` empty), `motion-step5-sentences`, `motion-step5-followups`, `motion-examples`, `motion-no-disappear`, `motion-nav`, `motion-home`, `motion-markdown`, `motion-markdown-routes`, `built-site`. Stop the server.
- [ ] **Step 7: Sweeps.** The throwaway-tsconfig sweep of `apps/doc/AGENTS.md`: no new error in a file 5c touched. `grep -rnE "getMotions?\(|motionWhenDefined|kindOf|MotionKind|LegacySpec|VerblessSpec|playMotion|slots\.js|legacy-claims|claim-bridge|data-motion-paused|OLD_PRESENCE_MARKS" packages apps/doc/src docs/motion --include=*.ts --include=*.tsx --include=*.svelte --include=*.astro --include=*.mjs --include=*.md` outside `node_modules`, `dist`, `removed-names.mjs` and `old-names.mjs`: nothing. `git diff --stat <base>..HEAD -- packages/ui-react/src/lib packages/ui-angular/src/lib packages/ui-svelte/src/lib`: the motion folders and `useMotion*` only. Every table of `docs/superpowers/reports/2026-12-07-motion-step5c-tables/` has no "finding" row left, and each old file it names is deleted or holds only tests of the new model.
- [ ] **Step 8: The measures** (spec §7.5; reported, not judged): `node scripts/size-report.mjs`, `npx size-limit --json`, `node scripts/page-weight.mjs`; every entry, the seven scenarios per bundler, the plain page and both reference pages at the base of 5c and at the gate's commit, with the cause of each difference; **the main entry against the `core` of the base, with what left explained**; K1 to K6 before and after. Commit `size-report.json`.
- [ ] **Step 9: Look**, with Playwright, at 1280 and 375 px, in light, in dark and with reduced motion (D6): `/motion/fixtures/step5-components` beside the captures of Task 9; `/motion/presets` (ten tiles), `/motion/loop`, `/motion/accessibility`, `/motion/choosing-an-api`, `/motion/how-it-works`, `/motion/inspect`, `/motion/loading-and-weight`; the Snackbar, Badge, Menu and Progress pages in the three adapters. Criticise before calling it done; findings are fix tasks (Haiku), each followed by rule 4.
- [ ] **Step 10: The final review** (Sonnet, effort `high`) of the sub-step against spec §5, §6, §7 and the Review Focus: `reservations.ts` and its readers line by line; the diff of `index.ts` against `REMOVED_NAMES`; the four controllers against `git show <base>:<file>`, every conditional branch (`CLAUDE.md`); twenty rows of the tables drawn at random. Its findings are fix tasks before the gate, each followed by rule 4.
- [ ] **Step 11: The report.** Add "Sub-step 5c: gate 3/3" to `docs/superpowers/reports/2026-12-03-motion-step5.md`: the SHA; the parts of Steps 2 to 8 with their figures and commands; the table "Re-runs"; the tests of rule 5; U6 to U8, N1 to N3, X1, X2, D1, D2, D4 to D6, met or not; the totals of the tables (carried, removed with, findings and how each was ruled) with a link to each; D1 to D20 of this plan and how each ended; the measures; the open minors (D15, D17); what is left for step 6/8 (`SequenceSpec.verb`, `enterOnAttach: true` on server content). Commit `docs(superpowers): gate 3/3 of motion step 5/8`.
- [ ] **Step 12: The model.** Through the designer, `docs/superpowers/specs/2026-11-28-motion-model-design.md` §9.3 gains the rows 5c made: deviations 3 to 6, 8 and 9 of the spec's §1.3 (the reservation names the layout, returns a reservation, refuses whole; the "two sources" report is removed; the badge; the sequences), and the pause ruling (I08 and the "`pause` obligatoire" rows) if its branch has not written it.
- [ ] **Step 13: Gate 3/3.** The gate is green when X1 and D4 pass (the old names are found nowhere), the comparison of the components with their baseline passes in the three engines, and Steps 2 to 10 hold. The maintainer is told in French, with the report, the address of the fixture and the three questions of this plan; **his look closes the gate**. `roadmap.astro` then says step 5 of 8 is done.

---

## Self-review

- **Spec coverage.** §5.1: points 1 and 2 are group I (Tasks 3 to 17), 3 is Tasks 18 to 20, 4 is Tasks 24 to 27, 5 is Tasks 28 to 31, 6 is Tasks 32, 33 and 35. §5.2, row by row: 1, 2, 7 (but `slots.ts`), 10, and `named-motion.ts` of row 6 → Task 25; 3 → Tasks 18 to 20; 4 → Task 27; 5, 6, 8, 12 → Task 26; 9 → Task 22; 11 → Tasks 23 and 25; `slots.ts` → Task 28; sequences → Task 24; `inspect` → Task 27; "each old binding keeps `reverse()`" (X2) → Tasks 10, 12, 24; the tests → Tasks 7, 10 to 17, 21, 24, 28, 32; the greps → Tasks 2 and 34. §5.3 → Tasks 28, 29. §5.4 → Tasks 21, 30, 31. §5.5 → Tasks 32, 33. §7: U6 (28), U7 (32), U8 (33), N1 (28), N2 (30), N3 (31), X1 (25 to 28, gate), X2, D1 (3 to 6, gate), D2 (9, gate), D4 (2, 34), D5 and D6 (gate), §7.5 (0, 1, 35). §8: every row marked 5c has a task; the fixture is Task 9 (D11). §9: the gate's seven rules are Task 35's.
- **Where this plan leaves the letter of the spec**, each recorded: the order of the badge and the presets (D4, dated line in §9); the fixture written in group I and its "recording" as readings (D11); the measure lines (D2, dated lines); the tables in a folder of their own (D5).
- **Names used across tasks**: `trackedFiles`, `OLD_NAMES`, `pending` (2, then 3 to 8, 22, 33, 34); `REMOVED_NAMES` (25 to 28, 35); `readComponent` and the baseline file (9, then 21, 30, 31, 35); `MotionReservation`, `ReservedParts`, `reservedAgainst`, `onReserved`, `AttachOptions.reservation` (28, then 29 to 31, 34); `ReservedKind` (27 to 28 only); `leavingOut` (1, then 26).
- **What a task may find and must not settle**: a behaviour with no row (group I); a caller of the old player with no equivalent in the registry (Task 26); the hold of the snackbar's exit (Task 30); a Tailwind browser spec that no config includes (Task 35).
