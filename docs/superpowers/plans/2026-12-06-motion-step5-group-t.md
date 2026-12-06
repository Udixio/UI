# Motion step 5/8, group T, the tree-shakable main entry: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the main entry of `@udixio/motion` tree-shakable in rollup, rolldown, webpack and esbuild, with no change to "`attach` binds in its call": a page that imports one constant carries the floor of ruling 23 and nothing of the engine, and a page that calls `attach` carries the engine through the static imports of `attach`.

**Architecture:** Four parts, which are one change (spec §3.1.1). **A**: the registrations made when `attachment.ts` and `attach.ts` are evaluated become data: a literal table of the engine's four binders, a retry of the waiting triggers that subscribes at the first wait on a list the two stores tell before the public one, and the kinds refreshed through the attachment's record. **B**: no module that is not in the `sideEffects` list calls anything at its top level without a `/* @__PURE__ */` mark. **C**: `package.json` gets a `sideEffects` list. **D**: the build writes one file per module (`preserveModules`, rooted at `src`), and the export map follows the new file names. Ruling 23's listener stays in `index.ts` (E).

**Tech Stack:** TypeScript 5.9; Vite 8 library build (rolldown) with `vite-plugin-dts`; Vitest 4 (`unit` on Node, `browser` with Playwright in Chromium, Firefox, WebKit); `node --test` scripts; rollup 4, rolldown 1, webpack 5 and esbuild as the bundlers under test; size-limit.

**Spec:** `docs/superpowers/specs/2026-12-03-motion-step5-design.md` ("the spec"): §3.1.1 (parts A to E), §7.6 (T1 to T7, R2, S1 to S6, G1, G2, P1 to P3, M1), §7.5, §9 (the line of group T, and "How a gate runs"), §1.3 deviation 11. §7.6 carries one line amended with this plan on 2026-12-07 (how S1 to S3 are read in webpack: K9). The research is `.superpowers/sdd/2026-12-05-motion-step5b/treeshake-research.md` and the prototype `.claude/worktrees/ts-research/.ts-scratch/` (`proto.patch`, `measure.mjs`, `wp.mjs`); the prototype is 67 commits behind `feat/anime` and its `ensureFacade` guard is refused by the spec, so it is read, never applied. The report is `docs/superpowers/reports/2026-12-03-motion-step5.md` ("the report"). **Scope: group T only**, from the `feat/anime` that holds the spec's §3.1.1 (`42d8da0a`), after gate 2/3 and before group I.

## Open questions

**None.** The plan was reviewed on 2026-12-06 (`.superpowers/sdd/2026-12-05-motion-step5b/plan-t-review.md`) and the orchestrator, to whom the maintainer delegated the recommendations, ruled the two points it left open:

1. **Where the table lives: a deviation from the letter of the spec, to be listed in the gate's report.** The spec says `attachment.ts` holds the table of the engine's binders. Since group A (2) cut that file, the lookup of a name (`definitionOf`, `hasBuiltInDefinition`) lives in `trigger-definitions.ts`, which `attachment.ts` and `attach.ts` both import; the table lives beside the lookup that reads it. In `attachment.ts` it would be imported back by the module that file imports, a cycle where the sources have none today. Everything the spec fixes about the table holds (one literal, run-time registrations first, declared functions, no top-level call), and the six "engine" modules of §7.6 are still kept by `attach`.
2. **The four bundlers are declared**, as root `devDependencies` at the versions the lockfile already holds (Task 0, the orchestrator's): a bump of vite, Nx or Angular must not silently change what the tree-shaking tests run on.

## Global Constraints

- **CLAUDE.md of the repository is read first and followed.** SOLID; no hardcoded value; fix the cause. English in every file. Short TSDoc on every export added; no comment that narrates history. The maintainer is spoken to in French.
- **Behaviour does not change** (spec §3.1.1): every module the engine needs is reached by the static imports of `attach`; no module of the engine is evaluated for an effect of its own; there is no step to run before the first `attach`; nothing in the path of a binding is asynchronous. The prototype's first-call guard (`ensureFacade`) is not taken.
- **The order of the listeners does not change**: the engine's retry runs before every listener of `onMotionDefined` and `onTriggerDefined`.
- **The values are the same, and nothing is allocated per play that was not before** (part B): a function on the path of a play keeps its result.
- **`sideEffects` is a list, never `false`**; its patterns use `*` and `**` only.
- **No public specifier changes** (P2): `@udixio/motion` and each `@udixio/motion/<entry>` are what they were. No file of `packages/core`, `packages/ui-react`, `packages/ui-angular`, `packages/ui-svelte` is edited. `dist/index.js`, `dist/presets.js` and `dist/layout.js` keep their names; `plain-page.test.mjs` is not edited (P3).
- **Weight is a measure, never a gate** (spec §7.5): no test of this plan reads a byte count, no line gets a limit, and no behaviour is traded for bytes.
- **The spec is edited once, by this plan's own commit**: the dated line of §7.6 on webpack (K9). Nothing else of it changes; a point of design that this plan does not settle goes back to the designer (Fable, effort `medium`), not into the code.
- **Existing tests pass unedited** (R2), but the ones a task names. Tests call the real modules: nothing of the project is mocked.
- **Git.** Each implementer works in its own worktree under `.claude/worktrees/` (never `/tmp`), on a branch based on the local `feat/anime` and named by kind (`refactor/motion-t-<nn>-<slug>`, `test/…`, `chore/…`, `docs/…`). The orchestrator merges in the order of this plan and checks each commit. The maintainer's checkout: never switch its branch, never `git stash`, `git restore`, `git checkout -- <file>` or `git reset` there. Conventional Commits, `git add <explicit paths> && git commit -m "<message>" -- <explicit paths>` (the `git add` first: a new file is not known to `git commit -- <path>`), ending with the session's Co-Authored-By line. **No `pnpm install` but the one of Task 0, and no dependency but its four.** Before anything else in a worktree, the orchestrator or the implementer links the per-package modules, which a worktree does not have: `ln -s /home/joel/Documents/projets/udixio/ui/components/packages/motion/node_modules packages/motion/node_modules` (the path is git-ignored). A worktree is removed once merged.
- **Machine.** Heavy checks are the orchestrator's, serial: one build or one server at a time, one browser file and one engine at a time, `--parallel=1` for Nx. An implementer runs only the commands its task names.
- **Subagents.** Implementation: Haiku, effort `high` (`max` for Tasks 3, 7b and 8). Review: Sonnet, effort `high`, for Tasks 1 to 5, 7a, 7b, 7c and 8 (they carry logic or an interface); Task 6 is mechanical and is covered by G1 and the final review.

### Brief block (paste into every implementer brief)

> - You work in your own worktree (under `.claude/worktrees/`) on a branch based on the local `feat/anime`. Commit only your paths: `git add <paths> && git commit -m "…" -- <paths>`, Conventional Commits, English. The orchestrator merges. No `pnpm install`. The root `node_modules` is found in the main checkout, above the worktree; the modules of `packages/motion` are not: before your first command, run `ln -s /home/joel/Documents/projets/udixio/ui/components/packages/motion/node_modules packages/motion/node_modules` in your worktree (git-ignored; never commit it).
> - Read spec §3.1.1 and §7.6 first, then only the files your task names.
> - Tests first: write the test, run it, see it fail for the reason the task gives (or pass, where the task says it pins what already holds), then implement. Never mock a module of the project. Existing tests are edited only where your task names them.
> - Behaviour does not change: if a test that is not yours changes its result, stop and report.
> - Run only the commands your task names. Never `nx build`, `astro build`, a whole browser suite or a second engine; in `packages/motion` a build is `npx vite build && npx vite build --mode development`, and only where the task says so.
> - Weight is reported, never a limit. Short TSDoc on every export you add. Format with Prettier (`npx prettier --write <your files>` from the repository root).
> - A question of design is not yours to settle: stop and report it with the two options you see.

## Decisions of this plan

| #   | Point                                           | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K1  | The file of the table                           | `trigger-definitions.ts`: a deviation from the letter of the spec, ruled by the orchestrator (see above); the gate's report lists it. |
| K2  | The engine's list in the two stores             | On `globalThis`, as the public lists are, under `Symbol.for('udixio.motion.definition-engine-listeners.preview.1')` and `Symbol.for('udixio.motion.trigger-engine-listeners.preview.1')`: two copies of the package on a page share the definitions today, so a definition made through one copy must still wake a trigger that waits in the other. Subscribed through `onMotionDefinedFirst` and `onTriggerDefinedFirst`, exported by their modules and by no entry.                               |
| K3  | The record's function                           | `AttachmentRecord.refreshKinds: () => void`; `attach.ts` gives `() => refreshKindsOf(element, owner)`.                                                                                                                                                                                                                                                                                                                                                                                            |
| K4  | The reading of G1's "a literal"                 | A string, number, bigint, boolean, `null`, regular expression or template with no substitution; a unary `-`, `+` or `!` of one; arithmetic (`+ - * / % **`) whose operands are number literals (`1 / 30`). `as`, `satisfies`, `!` and parentheses are read through. A spread, a computed key, a property read (`CLAIM_LEVELS.state`) and arithmetic on a name are refused: bundlers do not all know them free of effects.                                                           |
| K5  | Which form of part B a value takes              | **P**: a call or a `new` that is already one expression gets the mark. **R**: a private value that is one property path read from the manifest becomes a declared function called where it is read (no allocation). **F**: a value that is built (a spread, a `map`, a table that reads another table), private or exported, keeps its name, its type and its value, and is made by a declared function called once with the mark: `export const X = /* @__PURE__ */ x();`. Never a function written in place. The inventory is the appendix.     |
| K6  | The `sideEffects` list                          | Twelve modules, each as four patterns (`./src/<m>.ts`, `./dist/<m>.js`, `./dist/<m>.cjs`, `./dist/development/<m>.*`), then `./dist/*.css` and `./public/*.css`. The modules: `index`, `presets`, `state-entry`, `driver-entry`, `attributes-entry`, `axis-split-entry`, `text-entry`, `continuous-entry`, `scope-entry`, `value-binding`, `gesture-binding`, `sequence`: the ones whose top level does something B cannot make data (G2 proves the list holds no other). |
| K7  | The four bundlers                               | Root `devDependencies`, declared by Task 0 at the versions of the lockfile: `rolldown`, `webpack`, `@rollup/plugin-node-resolve`, `esbuild` (`rollup` is one already). `scripts/bundlers.mjs` imports them plainly; nothing is resolved through the package that happens to install it, and `size-report.mjs` and `page-weight.mjs` take the declared `esbuild` too. |
| K8  | How a scenario finds the package                | In a temporary project whose `node_modules/@udixio/motion` holds a copy of `package.json` with `exports` replaced by `publishConfig.exports` (what npm publishes) and a link to `dist/`. The bundlers read `sideEffects` there themselves. The default build is asked with the conditions `import, default`, the development build with `development` before them.                                                                                                                 |
| K9  | "Kept", per bundler                             | rollup and rolldown: `chunk.modules[id].renderedLength > 0`. esbuild: `metafile.outputs[file].inputs[path].bytesInOutput > 0`. webpack: the module is in the stats (concatenated modules included) and is not an orphan. A module is named by its path under the build folder, without its extension (`attach`, `binders/change`). `kept` is read on every file of the bundle, `keptAtOnce` on the files the entry loads at once. **S1 to S3 are read on `keptAtOnce` in the four bundlers, and on `kept` too in rollup, rolldown and esbuild; never on `kept` in webpack** (C1 of the review, the designer's decision): webpack writes the chunk of every `import()` it finds in a module it keeps, called or not, so a bare import, which keeps `feature-loader` for ruling 23, makes webpack write the lazy chunks, the engine among them, though no page ever asks for them. Moving the loaders was weighed and not taken: the axis-split chunk reaches `layout-loader`, whose `layout` chunk reaches `define-motion` and `feature-loader` again, so webpack's lazy graph is clean only once three loaders are untangled, for files that are written and never requested. What a page loads is what the spec protects, and `keptAtOnce` reads it. Spec §7.6 says so in a line dated 2026-12-07. |
| K10 | M1's figure                                     | Per bundler and scenario: the files the entry loads at once, each minified by esbuild, concatenated, gzipped at level 9. The plain page: the files that `dist/index.js`, `dist/presets.js` and `dist/layout.js` load at once (`staticClosure`), as `requests`, `bytes` and `gzipBytes` (each file gzipped at level 9, summed).                                                                                                                              |
| K11 | The red test                                    | "public spring resolver import excludes animation providers and engines" (`package-exports.test.mjs`) fails today on `resolver.code.length > control.code.length`: rollup shakes nothing, so both bundles are the whole entry. **Task 6 makes it green** (parts A and B done, rollup can drop what the import does not use); its closing step runs it. Task 8's S2 then holds the same fact in four bundlers.                                                                           |

## Review Focus

Five conditions the spec implies and §7.6 does not exercise; each has its test in the task that owns the code.

1. **Two copies of the package on one page** (the default and the development build, or two bundles): a motion defined through one copy binds a trigger that waits in the other, before any public listener. Test RF1, Task 3.
2. **A lazy entry inside an application's bundle**: with a `sideEffects` list, a bundler must still keep the registrations that `state-entry` and `driver-entry` make when they load, or `hover` and `loop` never bind. Test RF2, Task 8 (the page of S5 hovers and loops).
3. **A bare `import '@udixio/motion/presets'`** in a bundled application: the presets are still defined. Test RF3, Task 8.
4. **A trigger named as a member of `Object.prototype`** (`triggers: { constructor: … }`): the table is an object literal, so a lookup by name must read its own keys only; the name waits for a definition as any other does. Test RF4, Task 2.
5. **A listener of `onMotionDefined` that attaches or defines** while it is told, and **an attachment detached while it waits**: the retry runs once per definition, binds what waits, and binds nothing that was detached. Tests RF5 and RF6, Task 3.

---

## Files

| File (under `packages/motion`)                | Task    | What changes                                                                                                                     |
| --------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Root `package.json`, `pnpm-lock.yaml`         | 0       | The four bundlers as `devDependencies`.                                                                                          |
| `scripts/bundlers.mjs` (new)                  | 1       | The four bundlers, imported plainly, in one place.                                                                               |
| `scripts/tree-shake-bundle.mjs` (new)         | 1       | The scenarios, one function that bundles a scenario with a bundler, the measure of M1.                                           |
| `scripts/tree-shake-bundle.test.mjs` (new)    | 1       | The harness bundles and reports with each bundler.                                                                               |
| `src/trigger-definitions.ts`                  | 2       | The table `ENGINE_BINDERS`; the lookups read the registered binders, then the table.                                         |
| `src/binders/in-view.ts`                      | 2       | `bindInView` becomes a declared function.                                                                                    |
| `src/attachment.ts`                           | 2, 3, 4 | No top-level call; `addWaiting`; the record's `refreshKinds`; `onBuiltInBound`, `onBuiltInReleased` and their sets go.         |
| `src/attach.ts`                               | 2, 4    | No top-level call; `AttachmentRecord.refreshKinds`.                                                                          |
| `src/definition-store.ts`, `src/trigger.ts`   | 3, 6    | The engine's list and its subscription; then part B.                                                                             |
| `src/attach.alone.browser.spec.ts` (new)      | 2, 3, 4 | T1 to T6, RF5, RF6.                                                                                                              |
| `src/connect.alone.browser.spec.ts` (new)     | 3       | T7.                                                                                                                              |
| `src/attach.browser.spec.ts`                  | 4       | The three tests of the built-in listener, rewritten against the record (R2).                                                     |
| `scripts/side-effects.mjs`, its test (new)    | 5, 7a   | G1's reader of a top level; then G1 over `src` and over the build, and G2.                                                                       |
| The 39 modules of the appendix                | 6       | Part B.                                                                                                                          |
| `package.json`, `vite.config.mts`             | 7a      | `sideEffects`; `preserveModules`; the export map's targets.                                                              |
| `.size-limit.mjs`, `scripts/package-exports.test.mjs` | 7a, 7b | P1; the new file names. |
| `size-report.json` | 7c, 9 | The weights measured again; then M1. |
| `scripts/tree-shake.test.mjs`, `scripts/tree-shake/page.js` (new) | 8 | S1 to S6, RF2, RF3.                                                                                             |
| `scripts/size-report.mjs`, its test | 9 | M1.                                                                                                                      |
| `apps/doc/src/pages/motion/loading-and-weight.astro`, `_getting-started.astro`, `packages/motion/README.md` | 9 | The sentences whose facts change. |

**Order:** 0 (the orchestrator, alone); 1; then 5; then 2, 3, 4 in series (one writer on `attachment.ts`, `attach.ts` and the two stores; 5 is merged before 4 starts, 2 and 3 may run beside it); then 6 (two lanes, disjoint files, after 4); then 7a, 7b, 7c in series; then 8; then 9; then the gate (10).

---

### Task 0: the four bundlers are declared — orchestrator, `chore/motion-t-00-bundlers`

**Files:** Modify: the root `package.json` (`devDependencies`), `pnpm-lock.yaml`.

- [ ] **Step 1: Read the versions the lockfile holds.** `pnpm why rolldown webpack @rollup/plugin-node-resolve esbuild --depth 0` in the main checkout. Expected today: `rolldown` 1.1.5 (the one `vite` 8 builds with, not the release candidate of `@angular/build`), `webpack` 5.105.2, `@rollup/plugin-node-resolve` 15.3.1; for `esbuild`, the version `@size-limit/esbuild` resolves (0.25.12 at the review), so that `size-report.mjs` measures as `size-limit` does.
- [ ] **Step 2: Declare them**, in a worktree on the branch: the four names in the root `devDependencies`, each at its exact version of Step 1, in alphabetical place. Then `pnpm install --lockfile-only --offline`.
- [ ] **Step 3: Read the diff of `pnpm-lock.yaml`.** Expected: four lines added under the root importer's `devDependencies`, and no package entry added, removed or changed elsewhere. Anything more (a new version resolved, a peer variation) stops the task: report it.
- [ ] **Step 4: Commit and merge.** `git add package.json pnpm-lock.yaml && git commit -m "chore: declare the bundlers the motion tree-shaking tests run on" -- package.json pnpm-lock.yaml`, merged into `feat/anime`.
- [ ] **Step 5: Install, in the main checkout.** Write `df -h .` and `df -i /tmp` first; then `pnpm install --offline` (links only: nothing is downloaded). Expected: `node -e "for (const n of ['rolldown','webpack','@rollup/plugin-node-resolve','esbuild']) console.log(n, require(n + '/package.json').version)"` from the repository root prints the four versions of Step 1; `git status --short` shows nothing new. If the install wants the network, stop and tell the maintainer.

---

### Task 1: the bundling harness, and M1's "before" — `test/motion-t-01-harness`

**Files:**

- Create: `packages/motion/scripts/bundlers.mjs`, `packages/motion/scripts/tree-shake-bundle.mjs`, `packages/motion/scripts/tree-shake-bundle.test.mjs`
- Read: `.claude/worktrees/ts-research/.ts-scratch/measure.mjs` and `wp.mjs` (the options each bundler took in the research), `scripts/dist-closure.mjs`
- Modify: `packages/motion/scripts/size-report.mjs`, `packages/motion/scripts/page-weight.mjs` (the `esbuild` they import)

**Interfaces:**

- Consumes: the root `devDependencies` of Task 0.
- Produces, `scripts/bundlers.mjs`: `export { rollup } from 'rollup'`, `nodeResolve` (the default export of `@rollup/plugin-node-resolve`), `rolldown`, `webpack` and `esbuild`, each a plain import of its package: the one module of the scripts that names a bundler. `size-report.mjs` and `page-weight.mjs` import `esbuild` from it, and lose their `createRequire` through `@size-limit/esbuild`; their figures do not move, the version being the same.
- Produces, `scripts/tree-shake-bundle.mjs`:
  - `export const BUNDLERS = ['rollup', 'rolldown', 'webpack', 'esbuild']`
  - `export const SCENARIOS`: an object of module sources, each ending by assigning what it imports to `globalThis.kept` so that the import is used: `bare` (`import '@udixio/motion';`), `RUNTIME_KEY`, `resolveCurve`, `isMotionDevelopment`, `defineMotion`, `attach`, `motion`, `connectMotion`, `presets` (`import '@udixio/motion/presets';`).
  - `export const MEASURED = ['bare', 'RUNTIME_KEY', 'resolveCurve', 'defineMotion', 'attach', 'motion', 'connectMotion']` (M1's seven).
  - `export async function bundleScenario(bundler, source, { development = false } = {})` → `{ files: { name: string, code: string, initial: boolean, modules: string[] }[], keptAtOnce: string[], kept: string[], gzip: number, dir: string, dispose(): Promise<void> }`. `files` are written under `dir` (ES modules, code splitting on, `animejs` and `animejs/*` external, not minified); `keptAtOnce` and `kept` are module names by K9, of the files the entry loads at once and of every file; `gzip` is K10's figure. The temporary project is K8's, made with `mkdtemp(join(tmpdir(), 'motion-shake-'))` and removed by `dispose`.
  - `export async function measureScenarios({ development = false } = {})` → `{ [bundler]: { [scenario of MEASURED]: number } }`.
  - `export function plainPageLoad(dist = <the package's dist>)` → `{ requests: number, bytes: number, gzipBytes: number }` (K10).
  - Run as a script, `node scripts/tree-shake-bundle.mjs --json` prints `{ treeShaking: measureScenarios(), plainPage: plainPageLoad() }`.

- [ ] **Step 1: Write the failing test** `scripts/tree-shake-bundle.test.mjs` (it needs a build: `npx vite build && npx vite build --mode development` in `packages/motion`, once):

  - `test('each bundler bundles the attach scenario and reports what it kept')`: for each of `BUNDLERS`, `bundleScenario(bundler, SCENARIOS.attach)` has `files.length > 0`, at least one file with `initial: true`, `keptAtOnce.length > 0`, every name of `keptAtOnce` is in `kept`, `gzip > 0`, and every name of `kept` is a path with no extension and no leading `./`; after `dispose()` the folder `dir` is gone. Every test of the file, and every caller of `bundleScenario` in the tasks after, calls `dispose()` in a `finally`: a failed run must not leave a folder in `/tmp`, which is a tmpfs.
  - `test('the development condition bundles the development build')`: with `{ development: true }`, the code of the initial files of the `defineMotion` scenario does not match `/typeof process/` (the development build reads no `process`), and without it, it does, in each bundler.
  - `test('the plain page loads the closure of its three mapped files')`: `plainPageLoad()` has `requests >= 3`, `bytes > gzipBytes`, `gzipBytes > 0`.

- [ ] **Step 2: Run it.** `cd packages/motion && node --test scripts/tree-shake-bundle.test.mjs`. Expected: FAIL, `Cannot find module … tree-shake-bundle.mjs`.
- [ ] **Step 3: Write `bundlers.mjs`, then `tree-shake-bundle.mjs`.** No flag about side effects is given to any bundler: no `moduleSideEffects`, no `treeshake` option beyond the default, no `sideEffects` in a plugin's answer (the research's scripts did give them: do not copy that part). rollup resolves the package with `nodeResolve({ exportConditions })`; rolldown with `resolve.conditionNames`; webpack with `mode: 'production'`, `optimization.minimize: false`, `resolve.conditionNames`, `experiments.outputModule` and `externalsType: 'module'`; esbuild with `bundle`, `splitting`, `format: 'esm'`, `metafile`, `conditions`.
- [ ] **Step 4: Run it.** Same command. Expected: PASS, 3 tests. Then `node scripts/size-report.mjs --check` → not stale, and `node --test scripts/page-weight.test.mjs` → PASS: the declared `esbuild` measures as before.
- [ ] **Step 5: Commit.** `test(motion): a harness that bundles the package with four bundlers`, the three new files and the two scripts.
- [ ] **Step 6 (orchestrator): M1's "before".** On the merged commit, before Task 2 is merged: `cd packages/motion && npx vite build && node scripts/tree-shake-bundle.mjs --json > ../../.superpowers/sdd/2026-12-06-motion-group-t/m1-before.json`, and copy `size-report.json` beside it as `size-report-before.json`. Commit both (`git add` first, they are new): `docs(superpowers): the measures of group T before it`.

---

### Task 2: the engine's four binders are a table (spec §3.1.1, A1; T1, T2, RF4) — `refactor/motion-t-02-binder-table`

**Files:**

- Modify: `packages/motion/src/trigger-definitions.ts`, `src/binders/in-view.ts:65`, `src/attachment.ts:57-60, 921-930`, `src/attach.ts:20-25, 39, 362-363`
- Create: `src/trigger-definitions.spec.ts`, `src/attach.alone.browser.spec.ts`

**Interfaces:**

- Produces, `trigger-definitions.ts`: a private `const ENGINE_BINDERS: Readonly<Record<string, BuiltInBinder>> = { presence: presenceTrigger, change: bindChange, 'in-view': bindInView, layout: bindLayout }`, the one place that imports the four for it. `definitionOf(name)` and `hasBuiltInDefinition(name)` keep their signatures and read the binders registered at run time first (`addBinder`), then the table's own keys (`Object.hasOwn`). `registerBuiltInBinder`, `registerBuiltInTrigger`, `addBinder`, `addBuiltIn` are unchanged.
- Produces, `binders/in-view.ts`: `export function bindInView(first: TriggerRuntime): TriggerBinding` (a declaration, where it was a `const`).

- [ ] **Step 1: Write the unit tests** in `src/trigger-definitions.spec.ts`. Each test starts with `vi.resetModules()` and imports `./trigger-definitions.js` dynamically, and nothing else of `src` before its first assertion:

  - `it('the engine\'s four triggers have their binder with no module evaluated for it')`: `hasBuiltInDefinition(name)` is `true` for `'presence'`, `'change'`, `'in-view'`, `'layout'`; `definitionOf('presence')` equals `{ binder: presenceTrigger }` (the function imported after, from `./triggers/presence.js`), and the same for the three others with their binders.
  - `it('a binder registered at run time is found first, and the last registration wins')`: after `addBinder('change', first)` then `addBinder('change', second)`, `definitionOf('change')` equals `{ binder: second }`.
  - `it('loop has no binder until the drivers entry registers it')`: `hasBuiltInDefinition('loop')` is `false`, then `true` after `await import('./driver-entry.js')`.
  - **RF4** `it('a name that Object.prototype has resolves to nothing')`: `hasBuiltInDefinition('constructor')` is `false` and `definitionOf('constructor')` is `undefined`.

- [ ] **Step 2: Run them.** `cd packages/motion && npx vitest run --project unit src/trigger-definitions.spec.ts`. Expected: the first test FAILS (`hasBuiltInDefinition('presence')` is `false`: nothing registered it yet); RF4 and the others pass.
- [ ] **Step 3: Write the browser tests T1 and T2** in `src/attach.alone.browser.spec.ts`. The file's only static import from `src` is `import { attach } from './attach.js';` (types with `import type`); it imports no file of `src/test-utils`; every other module is imported in a test with `await import()`, after the step it follows. Each test makes its element under `document.body` and detaches in `afterEach`.

  - `it('T1: presence, change, in-view and layout are bound in the statement after attach')`: `const attachment = attach(el, { presence: { keyframes: [{ opacity: 0 }, { opacity: 1 }] }, change: { motion: { keyframes: { scale: 1.1 } }, watch: 0 }, inView: { keyframes: { opacity: 1 } }, layout: true });` then, with no `await` between, `expect(attachment.binding(name)).toBeDefined()` for `'presence'`, `'change'`, `'in-view'`, `'layout'`.
  - `it('T2: a present element plays its entry in the task of the attach')`: `attach(el, { presence: { keyframes: [{ opacity: 0 }, { opacity: 1 }] } });` then `expect(el.getAnimations().length).toBeGreaterThan(0)`, with no `await` between.

- [ ] **Step 4: Run them.** `MOTION_BROWSERS=chromium npx vitest run --project browser src/attach.alone.browser.spec.ts`. Expected: PASS, 2 tests. They pin what holds today and must hold after Step 5.
- [ ] **Step 5: Implement.** Add the table and the two-step lookup in `trigger-definitions.ts` (update its header comment: the engine's four are a table here, the others are registered); declare `bindInView` as a function; delete the three `registerBuiltInBinder` calls at the foot of `attachment.ts` with their comments, and its imports of `bindInView`, `bindLayout` and `bindChange` if nothing else in the file reads them; delete `registerBuiltInBinder('presence', presenceTrigger)` in `attach.ts` with its comment, and the two imports it alone used. `onTriggerDefined(retryWaiting)`, `onMotionDefined(retryWaiting)`, `onBuiltInBound` and `onBuiltInReleased` are not touched here.
- [ ] **Step 6: Run.** `npx vitest run --project unit src/trigger-definitions.spec.ts src/trigger.spec.ts src/engine-entry.spec.ts` → PASS. `MOTION_BROWSERS=chromium npx vitest run --project browser src/attach.alone.browser.spec.ts` → PASS, 2 tests. `MOTION_BROWSERS=chromium npx vitest run --project browser src/attach.browser.spec.ts` → PASS, unedited. `npx tsc --noEmit -p tsconfig.spec.json` → no error.
- [ ] **Step 7: Commit.** `refactor(motion): the binders of the engine are a table, not registrations`.

---

### Task 3: the retry of the waiting triggers subscribes at the first wait, and still runs first (A2; T3, T4, T5, T7, RF1, RF5, RF6) — `refactor/motion-t-03-retry-first`, after Task 2

**Files:**

- Modify: `packages/motion/src/definition-store.ts` (`register`, and beside `onMotionDefined`), `src/trigger.ts` (`defineTrigger`, and beside `onTriggerDefined`), `src/index.ts:1` (the import of `onMotionDefined`), `src/attachment.ts` (`waitFor`, `reviseBound`, `retryWaiting` and the two calls under it)
- Create: `src/definition-store.spec.ts`, `src/connect.alone.browser.spec.ts`
- Test: `src/trigger.spec.ts`, `src/engine-entry.spec.ts`, `src/attach.alone.browser.spec.ts`

**Interfaces:**

- Produces, `definition-store.ts`: `export function onMotionDefinedFirst(listener: (ref: MotionRef) => void): () => void`. Its listeners are kept on `globalThis` under K2's symbol. `register` tells them, then the public ones, every listener of both lists inside the `try` and with the `console.error` report that `register` has today.
- Produces, `trigger.ts`: `export function onTriggerDefinedFirst(listener: (name: string) => void): () => void`, the same under K2's second symbol; `defineTrigger` tells them, then the public ones, **as it tells the public ones today: with no `try`**. A listener that throws propagates out of `defineTrigger` now, and still does; no `try` is added.
- Neither is exported by `index.ts`, by `engine-entry.ts` or by `define-motion.ts`. `attachment.ts` imports `onMotionDefinedFirst` from `./definition-store.js` and `onTriggerDefinedFirst` from `./trigger.js`.
- Produces, `index.ts`: its first line imports `onMotionDefined` from `./definition-store.js`, not through `./define-motion.js`: the floor of ruling 23 then reaches the store without the validator's module. The re-export of `onMotionDefined` further down is not touched.
- Produces, `attachment.ts`: a module-level `function addWaiting(slot: Slot): void`, the only place that writes `waiting.add`. On its first call it subscribes `retryWaiting` with `onTriggerDefinedFirst` and `onMotionDefinedFirst`, before it adds the slot, in the same synchronous call. `waitFor` and `reviseBound` call it. The two top-level calls go.

- [ ] **Step 1: Write the failing unit tests.**

  In `src/definition-store.spec.ts` (every subscription made by a test is undone in `afterEach`, by the function it returned: the lists are on `globalThis`, and a listener left there, the throwing one above all, is told by every later test of the run):

  - `it('a listener of the engine\'s list is told before the public listeners, whatever the order they subscribed in')`: `onMotionDefined(() => order.push('public'))`, then `onMotionDefinedFirst(() => order.push('first'))`, then `register('store-order', sharedCanonical({ keyframes: { opacity: 1 } }))`; `expect(order).toEqual(['first', 'public'])`.
  - `it('the function it returns unsubscribes')`: after calling it, a second `register` of another name pushes nothing for that listener.
  - `it('a listener of the engine\'s list that throws is reported, and the others are still told')`: with `console.error` spied, a throwing first listener leaves the public one called once and one report.
  - **RF1** `it('two copies of the store share the engine\'s list')`: `const a = await import('./definition-store.js'); vi.resetModules(); const b = await import('./definition-store.js');` `b.onMotionDefinedFirst(first); a.onMotionDefined(pub); a.register('store-copies', …)` → `['first', 'public']`.

  In `src/trigger.spec.ts`, a new `describe('the engine\'s list of defined triggers')` with the first two cases above written for `onTriggerDefinedFirst`, `onTriggerDefined` and `defineTrigger('<unique-name>', { contract: 'event', … })` (the shape of the event triggers already defined in that file).

  In `src/engine-entry.spec.ts`: `it('no entry exports the engine\'s lists')`: `'onMotionDefinedFirst' in main`, `'onTriggerDefinedFirst' in main` and the same two in `engineEntry` are all `false`.

- [ ] **Step 2: Run them.** `npx vitest run --project unit src/definition-store.spec.ts src/trigger.spec.ts src/engine-entry.spec.ts`. Expected: FAIL, `onMotionDefinedFirst is not a function` (and the trigger one); the entry test passes.
- [ ] **Step 3: Write the browser tests** (they pin today's behaviour; the file rules of Task 2, Step 3 apply; a listener given to `onMotionDefined` or `onTriggerDefined` by a test is unsubscribed in `afterEach`).

  In `src/attach.alone.browser.spec.ts`:

  - `it('T3: a change that names a motion defined later binds in the statement after its definition')`: `attach(el, { change: { motion: 'alone-late', watch: 0 } })`; `binding('change')` is `undefined`; `const { defineMotion } = await import('./define-motion.js'); defineMotion('alone-late', { keyframes: { scale: 1.1 } });` and, in the next statement, `binding('change')` is defined.
  - `it('T4: a trigger defined later binds in the statement after its definition')`: `attach(el, { triggers: { 'alone-late-trigger': { keyframes: { scale: 1.1 } } } })`; undefined; `const { defineTrigger } = await import('./trigger.js'); defineTrigger('alone-late-trigger', <an event trigger>)`; defined in the next statement.
  - `it('T5: the waiting trigger is bound before a listener of onMotionDefined is told')`: `onMotionDefined(listener)` is called **first** (imported with `await import`), where `listener` records `attachment?.binding('change') !== undefined` when `ref.name === 'alone-later'`; then the attach with `change: { motion: 'alone-later', watch: 0 }`; then the definition; the record is `[true]`. A second `it`, `'T5: the same before a listener of onTriggerDefined'`, with `onTriggerDefined`, a trigger name and `defineTrigger`.
  - **RF5** `it('a listener that attaches and defines while it is told leaves every waiting trigger bound')`: inside the listener of `'alone-nest'`, attach a second element with `change: { motion: 'alone-nest-2', watch: 0 }` and define `'alone-nest-2'`; after the outer definition returns, both bindings are defined and nothing threw.
  - **RF6** `it('an attachment detached while it waits binds nothing when its motion lands')`: attach with `change: { motion: 'alone-gone', watch: 0 }`, `detach()`, define `'alone-gone'`; `binding('change')` is `undefined`, `el.getAnimations()` is empty, and a spy of `console.error` has no call.

  In `src/connect.alone.browser.spec.ts` (only `import { connectMotion } from './connect.js';` is static; modelled on `connect-triggers.cold.browser.spec.ts` for the wait, with its own `until` helper written in the file):

  - `it('T7: markup with data-motion-presence is attached once the attributes entry lands, and a motion defined later binds in the statement after')`: the markup holds one element with `data-motion-presence="alone-markup-late"`; `connectMotion()`; `const { attachmentsOf, getBinding } = await import('./attach.js')`; wait until `attachmentsOf(el).length === 1`; `getBinding(el, 'presence')` is `undefined`; `defineMotion('alone-markup-late', { keyframes: [{ opacity: 0 }, { opacity: 1 }] })`; in the next statement it is defined.

- [ ] **Step 4: Run them.** `MOTION_BROWSERS=chromium npx vitest run --project browser src/attach.alone.browser.spec.ts` then `… src/connect.alone.browser.spec.ts`. Expected: PASS (8 tests, then 1): they hold before the change.
- [ ] **Step 5: Implement** the two lists and `addWaiting`. `retryWaiting` itself does not change; `registerBuiltInTrigger` and `registerBuiltInBinder` still call it directly.
- [ ] **Step 6: Prove the tests bite.** Temporarily make `addWaiting` subscribe with the public `onMotionDefined` and `onTriggerDefined`: both T5 tests must FAIL (`[false]`). Put the engine's lists back; write the two results in the task report.
- [ ] **Step 7: Run.** The unit command of Step 2 → PASS. The two browser files of Step 4 → PASS. Then, one file at a time in Chromium, unedited: `src/attach.browser.spec.ts`, `src/attach-play.browser.spec.ts`, `src/attachment-states.browser.spec.ts`, `src/connect-triggers.browser.spec.ts`, `src/named-motion.browser.spec.ts` → PASS. `npx tsc --noEmit -p tsconfig.spec.json` → no error.
- [ ] **Step 8: Commit.** `refactor(motion): the retry of the waiting triggers subscribes at the first wait, and is told first`.

---

### Task 4: the kinds follow the attachment through its record (A3; T6, R2) — `refactor/motion-t-04-record-kinds`, after Task 3

**Files:**

- Modify: `packages/motion/src/attach.ts` (`AttachmentRecord`, the call of `bindAttachment`, the two top-level calls and their imports), `src/attachment.ts:189-217, 387-397, 550-554`, `src/attach.browser.spec.ts:18, 1633-1644, 1704-1781`
- Test: `src/attach.alone.browser.spec.ts`

**Interfaces:**

- Produces, `attach.ts`: `AttachmentRecord` gains `readonly refreshKinds: () => void` ("Takes the attachment's kinds again from its description: the engine calls it when one of its built-in triggers binds, is released or fails."). `attach` passes `refreshKinds: () => refreshKindsOf(element, owner)`.
- Produces, `attachment.ts`: where a built-in trigger binds, `record.refreshKinds()` is called inside the `try` that fails the slot today; `releasedBuiltIn` calls it. `onBuiltInBound`, `onBuiltInReleased`, `builtInBoundListeners` and `builtInReleasedListeners` are deleted.

- [ ] **Step 1: Write T6** in `src/attach.alone.browser.spec.ts`: `it('T6: a loop attached before the drivers entry binds and takes its kind once the entry is imported')`. `attach` with a loop already asks for the drivers entry, so nothing is awaited between the attach and the "before" assertions: `const { takenKinds } = await import('./kind-bindings.js');` comes **first**; then `const attachment = attach(el, { loop: { motion: { keyframes: [{ rotate: 0 }, { rotate: 360 }] }, paused: false } });` and, in the next two statements, `binding('loop')` is `undefined` and `takenKinds.get(el)?.get('loop')` is `undefined`; then `await import('./driver-entry.js');` and `binding('loop')` is defined and `takenKinds.get(el)?.get('loop')?.owner` is `attachment`.
- [ ] **Step 2: Run it.** `MOTION_BROWSERS=chromium npx vitest run --project browser src/attach.alone.browser.spec.ts -t T6`. Expected: PASS (it holds today through `onBuiltInBound`).
- [ ] **Step 3: Rewrite the tests of `describe('a built-in listener that fails …')` in `attach.browser.spec.ts` against the record** (spec §7.6, R2). Remove the import of `onBuiltInBound`, `listenerFailure`'s module-level listener and `failingBinding`. Add a helper in the file: `boundWith(el, what, refreshKinds)`, which calls `bindAttachment({ element: el, owner, description: what, options: { development: true }, refreshKinds })` with a fresh `owner` (an object typed `Attachment` whose methods forward to the bound attachment), registers its `detach` for `afterEach`, and returns the bound attachment. A failing record is `refreshKinds` that throws `listenerFailure` on its first call and returns on the next ones. The titles and the describe stay; `getBinding(el, name)` becomes `bound.binding(name)`:

  - "an in-view that binds is observed until it is stopped": not edited (it calls `attach`).
  - "a listener that throws as an in-view binds …": `bound.binding('in-view')` is `undefined`; `isObserved(watched, el)` is `false`; `bound.binding('attach-ping')?.contract` is `'event'`; one report names `"in-view"` and its `cause` is `listenerFailure`; nothing is thrown by `bindAttachment`.
  - "a trigger that a listener fails on takes no kind …": the record's function records `failedNamesOf(el, owner)` (from `./attachment-failures.js`) at each call. Expected: it was called twice (the binding, which threw; the release), and its second record includes `'in-view'`: the failure is recorded before the release is told, which is what keeps `claimKinds` from taking the kind again. A comment above the test says that, with the record given by hand, no kind is claimed at all, so the order "the failure is recorded, then the release is told" is the one invariant this level tests; the kind itself is held by the facade's tests of a failed trigger. Then, as today, `motion(el, parallax)` binds (`getMotion(el, 'view')` is the scrub) and no report names `"parallax"`.
  - "a listener that throws when the motion of an in-view lands …": the record does not throw at the attach (`inView: 'attach-late-view'` waits) and is armed before `defineMotion('attach-late-view', …)`; the same four expectations as the second test.

- [ ] **Step 4: Run them.** `MOTION_BROWSERS=chromium npx vitest run --project browser src/attach.browser.spec.ts -t "a built-in listener that fails"`. Expected: FAIL to compile, `refreshKinds` is not a property of `AttachmentRecord`.
- [ ] **Step 5: Implement** the interfaces above; delete `onBuiltInBound(refreshKindsOf); onBuiltInReleased(refreshKindsOf);` in `attach.ts` with their comment. After this step `node scripts/side-effects.mjs src/attach.ts src/attachment.ts` exits 0 and prints nothing (Task 5 is merged): no top-level call is left in either.
- [ ] **Step 6: Run.** `MOTION_BROWSERS=chromium npx vitest run --project browser src/attach.browser.spec.ts` → PASS, every other test unedited. `… src/attach.alone.browser.spec.ts` → PASS, 9 tests. One file at a time in Chromium, unedited: `src/coexistence.browser.spec.ts`, `src/reserve.browser.spec.ts`, `src/triggers/loop.browser.spec.ts`, `src/triggers/presence.browser.spec.ts`, `src/driver-entry.cold.browser.spec.ts` → PASS. `npx vitest run --project unit` → PASS. `npx tsc --noEmit -p tsconfig.spec.json` → no error. `grep -rn "onBuiltInBound\|onBuiltInReleased" packages apps/doc/src docs/motion` → nothing.
- [ ] **Step 7: Commit.** `refactor(motion): the kinds of an attachment are refreshed through its record`. The task report lists the three rewritten tests, as R2 asks.

---

### Task 5: G1's reader of a top level — `test/motion-t-05-top-level-reader`, beside Tasks 2 and 3, merged before Task 4

**Files:**

- Create: `packages/motion/scripts/side-effects.mjs`, `packages/motion/scripts/side-effects.test.mjs`

**Interfaces:**

- Produces: `export function topLevelEffects(code: string, fileName: string): { line: number, text: string }[]`: the top-level statements of a TypeScript module that G1 refuses, by K4 and spec §7.6. Accepted statements: an import; an export list or re-export; a function, class, interface or type declaration, exported or not; a `declare`; a `const` or `let` of plain names (no destructuring) whose value, if any, is accepted; `export default` of an accepted value. Accepted values: a literal (K4); a function, an arrow or a class expression; a name; an array of accepted values with no spread; an object whose keys are names or literals and whose values are accepted, shorthand, methods or accessors, with no spread and no computed key; `new Map()`, `new Set()`, `new WeakMap()`, `new WeakSet()` with no argument; a call or a `new` whose leading comment holds `@__PURE__`, unless what it calls is a function or an arrow written in place. Anything else is refused, an `enum` included. Parsed with the `typescript` package (`ts.createSourceFile`), no program; a built `.js` file is read the same way. **The mark is looked for in the text between `node.getFullStart()` and `node.getStart(sourceFile)`** (the trivia before the call or the `new`), with `/\/\*\s*[@#]__PURE__\s*\*\//`: `ts.getLeadingCommentRanges` does not return a comment that follows `=` on the same line, and would refuse `const a = /* @__PURE__ */ f();`.
- Produces: `export function sourceModules(srcDir: string): string[]`: every `.ts` file under `src`, as a path relative to it, but `*.spec.ts`, `*.d.ts` and `test-utils/**` (the package does not ship them: `files` of `package.json`).
- Run as a script, `node scripts/side-effects.mjs [file …]` prints `<file>:<line>: <text>` for each refused statement of the files given (all of `sourceModules` with no argument) and exits 1 if there is one.

- [ ] **Step 1: Write the failing test** in `scripts/side-effects.test.mjs`, `test('the reader of a top level accepts data and refuses effects')`, as two tables of one-line modules run through `topLevelEffects`.

  Accepted (`[]`): `import { a } from './a.js';`; `export { a } from './a.js';`; `export function f() {}`; `class C {}`; `const a = 1 / 30;`; `const a = -1;`; `const a = 'x' as const;`; `const a = /x/i;`; `const a = [1, b, () => c()];`; `const a = { b, c: 1, d() { return e(); } };`; `const a = new WeakMap<object, string>();`; `let a: string | undefined;`; `const a = /* @__PURE__ */ Symbol.for('x');`; `const a = /* @__PURE__ */ new Set([1]);`; `export const a = /* @__PURE__ */ build();`.

  Refused (one entry, with its line): `f();`; `const a = f();`; `const a = Symbol.for('x');`; `const a = new Set([1]);`; `const a = new Map(b);`; `const a = [...b];`; `const a = { ...b };`; `const a = b.c;`; `const a = { [b.c]: 1 };`; `const a = b + 50;`; ``const a = `${b}`;``; `const { a } = b;`; `const a = /* @__PURE__ */ (() => 1)();`; `if (a) b();`; `enum E { A }`; `export default f();`.

  And `test('the modules read are the sources the package ships')`: `sourceModules(src)` includes `'index.ts'` and `'binders/change.ts'`, and no name matches `/\.spec\.ts$|\.d\.ts$|^test-utils\//`.

- [ ] **Step 2: Run it.** `cd packages/motion && node --test scripts/side-effects.test.mjs`. Expected: FAIL, the module is not found.
- [ ] **Step 3: Write `side-effects.mjs`.**
- [ ] **Step 4: Run it.** Expected: PASS, 2 tests. Then `node scripts/side-effects.mjs | wc -l`: about 120 lines on `feat/anime` before Task 2 (53 modules: the 39 of the appendix, the 12 of K6, `attach.ts` and `attachment.ts`); the number is written in the task report, not asserted.
- [ ] **Step 5: Commit.** `test(motion): a reader of what a module does at its top level`.

---

### Task 6: no call at the top level of a module that is not an entry (part B) — two lanes, after Tasks 4 and 5

- Lane a, `refactor/motion-t-06a-pure-core`: the 23 modules of the appendix's first table.
- Lane b, `refactor/motion-t-06b-pure-features`: the 16 modules of its second table.

**Files:** Modify: the modules of the lane's table, under `packages/motion/src`. No test file is edited.

**Interfaces:**

- Consumes: `node scripts/side-effects.mjs <files>` (Task 5); K5 and the appendix, which name the form each value takes and the name of each new function.
- Produces: no exported name, type or value changes. A new function is private to its module, declared (`function`), with a one-line TSDoc. For form **F**, the constant keeps its declared type; where it had none, the function's return carries the literal types the constant had (`as const` inside the function where the constant had it), and `tsc` proves it. For form **R**, every read of the old constant becomes a call.

- [ ] **Step 1: See the test fail.** `cd packages/motion && node scripts/side-effects.mjs $(printf "src/%s " <the files of the lane>)`. Expected: exit 1, one line per value of the lane's table (and none for a file not in it).
- [ ] **Step 2: Apply the table**, one module at a time. The mark goes directly before the call or the `new`, after any `=` and before a type assertion's operand: `const A = /* @__PURE__ */ new Set<Channel>(AXIS_CHANNELS);`. Prettier must not move it away from the expression: read the formatted line again.
- [ ] **Step 3: See it pass.** The command of Step 1 → exit 0, no line.
- [ ] **Step 4: Run.** `npx tsc --noEmit -p tsconfig.spec.json` → no error. `npx vitest run --project unit` → PASS, unedited (it holds the specs of every table touched: `trigger.spec`, `built-in-triggers.spec`, `define-motion.spec`, `manifest.spec`, `gesture.spec`, `html-attributes.spec`, `keyframes.spec`). `node scripts/generate-motion-manifest.mjs --check` → up to date (the manifest reads these tables).
- [ ] **Step 5: Commit.** `refactor(motion): no call at the top level of the modules of the core` (lane a), `… of the lazy features` (lane b).
- [ ] **Step 6 (orchestrator, once both lanes are merged): the red test turns green (K11).** `cd packages/motion && npx vite build && npx vite build --mode development && node --test --test-name-pattern="public spring resolver" scripts/package-exports.test.mjs`. Expected: PASS, 1 test, where it failed before on `resolver.code.length > control.code.length`. Also `node scripts/side-effects.mjs`: the only lines left are in the twelve modules of K6. If the test is still red, print `Object.entries(output[0].modules).filter(([, m]) => m.renderedLength > 0)` for the `defineTokens` bundle: each module there that the import does not need names a top-level statement to bring under part B, as a fix task of this lane's kind; the chunk layout is not the fix.

---

### Task 7a: the `sideEffects` list and one file per module (parts C and D; G1, G2, P1) — `chore/motion-t-07a-build`, after Task 6

**Files:**

- Modify: `packages/motion/package.json` (`sideEffects`, `exports`, `publishConfig.exports`, the `test` target's command), `packages/motion/vite.config.mts` (`build.lib.entry`, `build.rollupOptions.output`), `packages/motion/scripts/side-effects.test.mjs`, `packages/motion/scripts/package-exports.test.mjs` (two tests added, nothing else)
- Not edited: `scripts/plain-page.test.mjs` (P3)

**Interfaces:**

- Produces, `package.json`: `"sideEffects"`, K6's fifty patterns, the modules in K6's order.
- Produces, the export map, in `exports` and in `publishConfig.exports`: for `./value`, `./sequence`, `./gesture`, `./text`, `./svg`, `./animate`, `./continuous`, `./scope`, `./attributes`, `./axis-split` and `./engine`, every `import`, `require` and `default` target, under `dist/` and under `dist/development/`, takes the name `<name>-entry`; `./states` takes `state-entry` and `./drivers` takes `driver-entry`. No key of either map changes; `types` and the `development` source targets (`./src/…`) do not change; the eight other entries do not change.
- Produces, `vite.config.mts`: `rollupOptions.output: { preserveModules: true, preserveModulesRoot: 'src' }` beside `external`, for both formats and both modes; each key of `lib.entry` is the path of its module under `src` without its extension (`'engine-entry': 'src/engine-entry.ts'`, `'state-entry'`, `'driver-entry'`, `'value-entry'`, …, `'providers/waapi'`, `'testing/index'`), so that a file has one name whichever of the two the bundler takes.
- Leaves red, for Task 7b, which is merged with it: the tests of `package-exports.test.mjs` that name a renamed file, and the lines of `.size-limit.mjs`. The orchestrator merges 7a, 7b and 7c together.

- [ ] **Step 1: Write the failing tests.**

  In `scripts/side-effects.test.mjs`:

  - **G1** `test('G1: outside the sideEffects list, no module of src does anything at its top level')`: the modules of `sourceModules` whose `./src/<m>.ts` is not a pattern of `pkg.sideEffects`; `topLevelEffects` of each is `[]`, and a failure prints `<file>:<line>: <text>`.
  - **G1, on the build** `test('G1: the build keeps the marks: outside the list, no built module does anything at its top level')`: for the same modules, `topLevelEffects` of `dist/<m>.js` and of `dist/development/<m>.js` is `[]`, for each of those files that exists (a module of types alone writes none). It proves that the marks survive the build, through a cast such as `Object.keys(X) as T[]` too, and that the bundler adds no helper call to a module.
  - **G2** `test('G2: the sideEffects list holds nothing it need not, and names files that exist')`: the patterns that start with `./src/` are exactly twelve; for each module `m` of them, `topLevelEffects` of `src/<m>.ts` is not empty; `pkg.sideEffects` holds `./dist/<m>.js`, `./dist/<m>.cjs` and `./dist/development/<m>.*`; the files `dist/<m>.js`, `dist/<m>.cjs`, `dist/development/<m>.js` and `dist/development/<m>.cjs` exist; the two stylesheet patterns each match a file; every pattern matches `/^\.\/[\w./*-]+$/` (`*` and `**` only); `pkg.sideEffects` is an array.

  In `scripts/package-exports.test.mjs`:

  - **P1** `test('P1: every target of both export maps is a file of the build, and every file of the build is a module of src')`: every string under `pkg.exports` and `pkg.publishConfig.exports` that starts with `./dist/` exists; every `.js` and `.cjs` file under `dist/` and under `dist/development/`, read recursively, has its source `src/<the same path>.ts` (this is how "no hash in a name" is tested: a pattern on the name would refuse `built-in-triggers`, `kind-bindings` and six other modules; it is a subset, since a module of types alone writes no file); `pkg.exports['./animate'].import` is `'./dist/animate-entry.js'` and the published one too; `dist/index.js`, `dist/presets.js` and `dist/layout.js` exist.
  - `test('the build has one file per module of src')`: for each of `'attach'`, `'attachment'`, `'triggers/presence'`, `'binders/change'`, `'binders/in-view'`, `'binders/layout'`, `dist/<m>.js`, `dist/<m>.cjs` and `dist/development/<m>.js` exist.

- [ ] **Step 2: Run them.** `cd packages/motion && node --test scripts/side-effects.test.mjs` → G1 FAILS on the twelve modules of K6 (no list yet), G2 FAILS. `node --test --test-name-pattern="P1|one file per module" scripts/package-exports.test.mjs` → FAIL.
- [ ] **Step 3: Implement** `package.json` and `vite.config.mts`, then build: `npx vite build && npx vite build --mode development`. Expected: `dist/binders/`, `dist/triggers/`, `dist/claims/`, `dist/layout/` and `dist/providers/` hold `.js` and `.cjs` files, and `dist/attach.js` exists. If a file of the build is not under the name of a module (a helper of the bundler, a `_virtual` folder), P1 fails on it: report it, with the file, before going on; it is not excluded from the test by the implementer.
- [ ] **Step 4: Run the five tests of Step 1.** Expected: PASS. Then `MOTION_BROWSERS=chromium node --test scripts/plain-page.test.mjs` → PASS, **unedited** (`git diff --stat -- scripts/plain-page.test.mjs` is empty).
- [ ] **Step 5: Add `scripts/side-effects.test.mjs`** at the end of the `test` target's `node --test` list in `package.json`.
- [ ] **Step 6: Commit.** `build(motion): one file per module, a sideEffects list, and the export map on the new file names`; the body lists the thirteen renamed targets and says no specifier changes.

---

### Task 7b: everything that names a file of `dist/` (part D) — `test/motion-t-07b-names`, on the branch of Task 7a

**Files:**

- Modify: `packages/motion/.size-limit.mjs`, `packages/motion/scripts/package-exports.test.mjs`, `packages/motion/package.json` (the `size` script)
- Check, and edit only if it names an old file: `scripts/page-weight.mjs` and its test (it reads the export map), `scripts/dist-closure.test.mjs`, `scripts/size-report.mjs`'s header comment, `packages/motion/bench/`, `packages/motion/README.md`

**Interfaces:**

- Consumes: the build and the export map of Task 7a.
- Produces, `.size-limit.mjs`: `LAZY_ENTRIES` is `['./layout.js', './value-entry.js', './sequence-entry.js', './gesture-entry.js', './text-entry.js', './continuous-entry.js', './state-entry.js', './driver-entry.js', './attributes-entry.js', './axis-split-entry.js']`; each line's `path` and each argument of `closureOf` and `addedTo` names the new file; `leftOut` takes the file's name. **No line is added or removed and no `name` changes** (`apps/doc/src/lib/motion-facts.ts` lists them). The header comment loses "the chunk names carry a hash".

- [ ] **Step 1: See the tests fail.** After the build of Task 7a, `cd packages/motion && node --test scripts/package-exports.test.mjs 2>&1 | grep -c "^not ok\|✖"`: the count is written in the task report; each failure names a file that was renamed or a chunk that no longer exists.
- [ ] **Step 2: Bring `.size-limit.mjs` and `package-exports.test.mjs` to the new names**, by these rules; a test keeps its title unless the title names a file, and none is deleted or loosened:

  1. An export-map equality takes the targets of Task 7a's interface.
  2. A file of a renamed entry (`dist/states.js`, `dist/engine.cjs`, a dynamic import `import('./value.js')`, a `require`) takes its new name. `dist/animate.js`, `dist/sequence.js`, `dist/gesture.js`, `dist/value.js`, `dist/text.js`, `dist/continuous.js` and `dist/scope.js` now exist as **modules**, not entries, so a stale literal reads the wrong file without failing: every such literal is read again, one by one (`.size-limit.mjs` l. 115 to 150 and `package-exports.test.mjs` l. 673 to 915 among them).
  3. The file's local `staticClosure(entry)` follows `import` statements only; it is rebuilt on `staticClosure` of `dist-closure.mjs` (which follows re-exports too) and returns the sources of the files it names. With one file per module, `dist/index.js` re-exports: a closure that skips re-exports would see nothing.
  4. "The X entry imports only shared chunks, never the main entry" keeps its assertion as: `'index.js'` is not in the static closure of the entry's file.
  5. A test that looks for a marker in "the main entry" (the scroll code, the scope code, the split code, the validator) looks in the sources of the static closure of `dist/index.js`, as today.
  6. "The animate and the engine entries load the same chunk of the claims registry" becomes: both static closures hold `'claims/registry.js'`, the same file.
  7. The tests of the size lines (`core-new`, `engine`, `states`, `drivers`, `attributes`, the lazy-entry closure test) take the new names and keep their assertions.
  8. `ATTACHMENT_LINE_CAP` is not touched.

- [ ] **Step 3: Run the scripts**, in `packages/motion`: `node --test scripts/package-exports.test.mjs` → PASS, every test, "public spring resolver …" among them. `node --test scripts/side-effects.test.mjs scripts/dist-closure.test.mjs scripts/page-weight.test.mjs scripts/tree-shake-bundle.test.mjs` → PASS. `npx size-limit --json` → every line has a size, none fails. No stale name is left: `grep -rnIE "dist/(development/)?(value|sequence|gesture|text|svg|animate|continuous|scope|attributes|axis-split|engine|states|drivers)\.(js|cjs)" --exclude-dir=dist --exclude-dir=node_modules packages/motion apps/doc/src apps/doc/tests apps/doc/scripts docs/motion` prints only the seven module files of rule 2 where a line means the module, each read and named in the task report, and nothing for `svg`, `attributes`, `axis-split`, `engine`, `states` or `drivers`.
- [ ] **Step 4: Add `scripts/tree-shake-bundle.test.mjs`** to the `size` script.
- [ ] **Step 5: Commit.** `test(motion): the weight lines and the package tests name the files of the build with one file per module`.

---

### Task 7c: the weights, measured again — `chore/motion-t-07c-weights`, on the branch of Task 7b

**Files:** Modify: `packages/motion/size-report.json`.

- [ ] **Step 1: See it stale.** On the build of Task 7a: `cd packages/motion && node --test scripts/size-report.test.mjs` → FAIL, the committed sizes are not the measured ones.
- [ ] **Step 2: Measure.** `node scripts/size-report.mjs` rewrites `size-report.json`; the names and the order of its lines are those of before (`git diff` shows figures only).
- [ ] **Step 3: See it pass.** `node --test scripts/size-report.test.mjs` → PASS.
- [ ] **Step 4: Commit.** `chore(motion): the weights measured on the build with one file per module`, `size-report.json` alone. Its body explains the change of measure line by line, with the figure before and after: which lines moved because the measure changed (the lines that sum files of `dist/`: `engine`, `states`, `drivers`, `axis-split`, `continuous`, `scope`, each file now gzipped alone) and which moved because the code is shaken (`core-new`, the standalone bundles).

---

### Task 8: the built package, bundled by four bundlers (S1 to S6, RF2, RF3) — `test/motion-t-08-tree-shake`, after Task 7c

**Files:**

- Create: `packages/motion/scripts/tree-shake.test.mjs`, `packages/motion/scripts/tree-shake/page.js`
- Modify: `packages/motion/package.json` (the `size` script)
- Read: `scripts/plain-page.test.mjs` (the server and the Playwright run to model S5 on)

**Interfaces:**

- Consumes: `BUNDLERS`, `SCENARIOS`, `bundleScenario` (Task 1), whose result gives `keptAtOnce` and `kept` (K9). Each bundle is disposed in a `finally`.
- Produces, in the test file: `const ENGINE = ['attach', 'attachment', 'triggers/presence', 'binders/change', 'binders/in-view', 'binders/layout']` and `const LAZY = ['state-entry', 'driver-entry', 'attributes-entry', 'axis-split-entry', 'layout', 'text-entry']`. Every test is declared once per bundler and once per build (`default`, `development`: S6), its title ending with `(<bundler>, <build>)`. No assertion reads a byte count.
- Produces, `scripts/tree-shake/page.js`: a module that imports `{ attach, defineMotion, onMotionDefined, getBinding }` from `'@udixio/motion'`, runs the steps below and writes `window.result`, then sets `window.done = true`; a thrown error goes to `window.failure`.

- [ ] **Step 1: Write the tests.**

  - **S1** `'S1: a bare import keeps the floor of ruling 23 and nothing of the engine'`: `keptAtOnce` of `SCENARIOS.bare` holds `'axis-split-request'` and `'definition-store'`, and none of `ENGINE`, `'connect'`, `'bind'`, `'define-motion'`; in rollup, rolldown and esbuild, `kept` holds none of them either (K9: not in webpack, which writes lazy chunks that no page asks for).
  - **S2** `'S2: one constant or one resolver keeps what a bare import keeps'`: the same two readings for `RUNTIME_KEY`, `resolveCurve` and `isMotionDevelopment`.
  - **S3** `'S3: defineMotion keeps the definition and nothing of the engine'`: `keptAtOnce` holds `'define-motion'` and none of `ENGINE`, `'connect'`, `'bind'`; in rollup, rolldown and esbuild, `kept` holds none of `ENGINE`, `'connect'`, `'bind'` either.
  - **S4** `'S4: attach keeps the six modules of the engine, and loads no lazy entry at once'`: `keptAtOnce` holds every name of `ENGINE` and none of `LAZY`.
  - **RF3** `'a bare import of the presets entry keeps the presets'`: `kept` of `SCENARIOS.presets` holds `'presets'` and `'definition-store'`.
  - **S5 and RF2**, for rolldown, webpack and esbuild, and each engine of `MOTION_BROWSERS` (default: the three, as `plain-page.test.mjs`): `'S5: the bundle of a page that attaches and defines binds in the call, in order, and asks once for the axis-split chunk'`. The files of `bundleScenario(bundler, <the source of page.js>)` are served from `dir` by a local server that records each path asked; the page loads the entry file as a module. `page.js`, in order: (T1) attaches the four of Task 2's T1 and records which bindings are defined in the next statement; (T3) attaches `change: { motion: 'page-late', watch: 0 }`, records the binding before, defines the motion, records it after; (T5) subscribes a listener first, attaches `'page-later'`, defines it, records what the listener saw; (RF2) attaches `hover: { keyframes: { scale: 1.1 } }` and `loop: { motion: { keyframes: [{ rotate: 0 }, { rotate: 360 }] }, paused: false }` on two more elements; sets a mark `window.beforeAxis = true`; defines `'page-axes'` as `{ keyframes: { x: 10, y: 10 }, timingBy: { x: 'spring.fast.spatial' } }`. Expected, read by the node test: no page error; `result.t1` is the four names; `result.t3` is `{ before: false, after: true }`; `result.t5` is `true`; within 15 s `getBinding(hoverEl, 'hover')` and `getBinding(loopEl, 'loop')` are defined (the page exposes `getBinding` and the elements on `window`); among the files asked after the mark, exactly one is a file whose `modules` hold `'axis-split-entry'`, and it was asked once.

- [ ] **Step 2: Run them.** `cd packages/motion && node --test --test-concurrency=1 --test-name-pattern="S1|S2|S3|S4|presets entry" scripts/tree-shake.test.mjs`, then `MOTION_BROWSERS=chromium node --test --test-concurrency=1 --test-name-pattern="S5" scripts/tree-shake.test.mjs` (on the build of Task 7a). Expected: PASS: 5 tests × 4 bundlers × 2 builds, then 3 bundlers × 2 builds. **A failure is a finding, not a test to loosen**, and the reading of webpack on `keptAtOnce` is K9's, not a loosening to extend: a module kept that should not be names, through the bundler's own report, a top-level statement to bring under part B (fix in `src`, then `node scripts/side-effects.mjs` and the build again) or a pattern of the list one bundler reads differently (report it with the bundler and the pattern: the list is the designer's to change).
- [ ] **Step 3: Prove S1 bites.** With `"sideEffects": false` set by hand in `package.json`, S1 must FAIL in rolldown and in webpack (`axis-split-request` is dropped from `keptAtOnce`: spec §7.6). Put the list back; write the result in the task report.
- [ ] **Step 4: Add `scripts/tree-shake.test.mjs` to the `size` script**, after `package-exports.test.mjs`.
- [ ] **Step 5: Commit.** `test(motion): the built package is tree-shaken by rollup, rolldown, webpack and esbuild`.

---

### Task 9: M1 in the size report, and the doc's facts — `docs/motion-t-09-measures`, after Task 8

**Files:**

- Modify: `packages/motion/scripts/size-report.mjs`, `packages/motion/scripts/size-report.test.mjs`, `packages/motion/size-report.json`, `apps/doc/src/pages/motion/loading-and-weight.astro`, `apps/doc/src/pages/motion/_getting-started.astro`, `packages/motion/README.md` (only the sentences below)

**Interfaces:**

- Consumes: `measureScenarios`, `plainPageLoad`, `MEASURED` (Task 1).
- Produces, `size-report.json`: two keys after `adapters`: `"treeShaking": { "<bundler>": { "<scenario>": <bytes> } }` for the four bundlers and M1's seven scenarios, on the default build, and `"plainPage": { "requests": n, "bytes": n, "gzipBytes": n }`. `entries` and `adapters` keep their names and order.
- Produces, `size-report.mjs`: `measure()` returns them; `isStale` compares each bundler's seven figures and `plainPage.bytes` and `gzipBytes` with `sameSize` (the existing tolerance), and `plainPage.requests` exactly; the printed table gains their rows. `--check` and `size-report.test.mjs` now make 28 bundles (four bundlers, seven scenarios), webpack's among them: expect the test to go from seconds to about a minute. The implementer writes the measured time of `node --test scripts/size-report.test.mjs` in the task report and in the header comment of `size-report.mjs`; above two minutes, stop and report rather than cut a scenario.

- [ ] **Step 1: Write the failing test** in `scripts/size-report.test.mjs`: `test('the report holds the seven scenarios of each bundler and the plain page')`: the committed file's `treeShaking` has the four keys of `BUNDLERS`, each with exactly the keys of `MEASURED` and positive integers; `plainPage` has the three keys, positive integers. And `test('a report whose plain page asks for another number of files is stale')`: `isStale` of the committed text against a copy of its parse with `plainPage.requests + 1` is `true`.
- [ ] **Step 2: Run it.** `node --test scripts/size-report.test.mjs` → FAIL, `treeShaking` is undefined.
- [ ] **Step 3: Implement**, then `node scripts/size-report.mjs` (on the build of Task 7a). `grep -n "sizeReport\." apps/doc/src/lib/motion-facts.ts`: it reads `entries` and `adapters` only, so the two new keys change nothing there; if it enumerates the top-level keys, stop and report.
- [ ] **Step 4: Run it.** → PASS.
- [ ] **Step 5: The doc.** Facts only; the wording stays in the voice of each page, and a sentence that goes beyond these facts goes to the designer.

  - `loading-and-weight.astro`, the paragraph "The engine is part of the core …": it now says that the engine is reached by the static imports of `attach` (so `attach` binds in the calling task and no chunk is waited for), that a bundler drops it from a page that does not call `attach` or `connectMotion`, and that any import of the main entry carries the definition store and the request of the axis-split entry. No figure is typed by hand: a figure comes from `motion-facts.ts` or is not printed.
  - `_getting-started.astro`, the "No bundler?" paragraph: its three facts still hold (serve `dist/`, map `@udixio/motion`, the other files load relative to their own URL). Add that the build is one file per module, so the page asks for one file per module it reaches; the import map of the example is not edited.
  - `packages/motion/README.md` and `docs/motion/`: `grep -n "main entry\|chunk\|dist/\|tree-shak\|sideEffects" packages/motion/README.md docs/motion/*.md`; a sentence that says the main entry loads the engine for every import, or names a file of `dist/` that was renamed, is corrected; nothing else.

- [ ] **Step 6: Check the doc sources.** `cd apps/doc && node --test tests/motion-markdown.test.mjs tests/motion-examples.test.mjs` → PASS (the node tests that read the page sources; no build).
- [ ] **Step 7: Commit**, two commits. `feat(motion): the size report holds the tree-shaking scenarios and the plain page` (the script, its test and `size-report.json`; the body says the two keys are new measures, not a change of the others). `docs(motion): how the engine is reached, and what a page without a bundler loads` (the doc files).

---

### Task 10: the T gate — orchestrator

**The rules** are the seven of spec §9 ("How a gate runs"): one commit, nothing merged while it runs; in parts, never as one script; each figure written into the report as its part ends, with its command; a fix followed by a logged re-run of its file in the three engines; a test that fails under load gets a cause or a written retry rule, never a re-run until green; no `pnpm install`, one build or one server at a time, merged worktrees removed first; the gate ends with a look. Group T is verified on one commit, before group I starts and before group J removes anything (spec §9).

- [ ] **Step 1: Freeze.** Tasks 0 to 9 are merged; `git status` of the maintainer's checkout is recorded; the SHA is written. Remove the merged worktrees; write `df -h .`, `df -i /tmp` and `free -g`.
- [ ] **Step 2: Build**, `--parallel=1`: `npx nx build @udixio/motion --skip-sync`, then `@udixio/core`, `@udixio/theme`, `@udixio/tailwind`, `@udixio/ui-react`, `@udixio/ui-svelte`, `npx nx build ui-angular --skip-sync --exclude-task-dependencies`, `@udixio/mcp`. The adapters build against the new `dist/` through the export map: a failure here is P2's.
- [ ] **Step 3: Unit, types and scripts**, serially. In `packages/motion`: `npx vitest run --project unit`; `npx tsc --noEmit -p tsconfig.spec.json`; `node --test --test-concurrency=1 scripts/*.test.mjs` with `MOTION_BROWSERS` set to one engine at a time for `plain-page` (P3) and `tree-shake` (S5): G1 (on `src` and on the build), G2, P1, S1 to S6, RF2, RF3 and "public spring resolver …" are named in the report with their result. Then P2: `git diff <base>..HEAD --stat -- packages/core packages/ui-react packages/ui-angular packages/ui-svelte` is empty; `git diff <base>..HEAD -- apps/doc packages ':!packages/motion' | grep -E "^[+-].*from '@udixio/motion"` is empty; the unit suites of `packages/core`, `packages/ui-react` (`npx vitest run --project unit`), `packages/ui-angular` (`npx jest -c jest.config.cjs`) and `packages/ui-svelte` (`npx vitest run --config vite.config.ts`) pass.
- [ ] **Step 4: Browser, motion**, one file at a time, engines in series (`MOTION_BROWSERS=<engine> npx vitest run --project browser <file>`): first `attach.alone` and `connect.alone` (T1 to T7, RF5, RF6), then `attach`, `attach-play`, `attachment-states`, every file of `src/triggers/`, `coexistence`, `reserve` and the other kinds and legacy-claims specs (R2), then every other browser file of `packages/motion`, part B having touched 39 modules: they pass unedited, but the three tests Task 4 names. `compositor.browser.spec.ts` in Chromium.
- [ ] **Step 5: Browser, core and React**, one file at a time (`CORE_BROWSERS=<engine> npx vitest run --project browser <file>`; `packages/ui-react`'s `browser` project in Chromium): unedited, they pass.
- [ ] **Step 6: The doc.** Build once (`cd apps/doc && npm run docgen && npm run docgen:check && node scripts/motion-api.mjs --check && npx astro build`; wait for a load below 4), serve it once, then one file and one engine at a time with `MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/<file>`: every `tests/motion*.test.mjs`, then `animation`, `pages`, `recipes`, `sequences-hydration`, `built-site`; unedited, they pass (P2). Stop the server. `grep -rn "main entry\|engine is\|importmap\|dist/" apps/doc/src/pages/motion apps/doc/src/content 2>/dev/null` is read once more against Task 9, Step 5: no page says how the engine is loaded, or how a page without a bundler imports the package, with a fact group T changed. Then the same site in development, once, since Vite serves the linked package as it is built, about a hundred files of `dist/` where it served a dozen: `npx astro dev`, and with Playwright in Chromium `/motion/getting-started` and `/motion/fixtures/step5-triggers` load with no page error and no failed request, and a hover and a presence play; the number of requests under `/@fs/…/packages/motion/` and the time to `load` are written in the report. Stop the server.
- [ ] **Step 7: The measures** (M1; reported, not judged). `node scripts/size-report.mjs --check` (not stale), `npx size-limit --json`, `node scripts/page-weight.mjs`. Into the report: the seven scenarios per bundler and the plain page's requests and bytes, **before** (`m1-before.json`, Task 1) and **after** (`size-report.json`), beside the spec's expectation (`attach` about 42 to 44 kB, `defineMotion` about 10 to 11 kB, a bare import 1 to 3 kB), each difference with its cause; every line of `entries` before and after, marked "the measure changed" or "the code is shaken"; both reference pages. If the plain page's requests look high, the report says so and says a bundled build for such pages is the maintainer's to ask for (spec §3.1.1, D): it is not built.
- [ ] **Step 8: The look**, with Playwright, at 1280 and 375 px, in light, in dark and with reduced motion: `/motion/fixtures/step5-triggers`, `/motion/fixtures/step5-adapters`, `/motion/fixtures/components`, `/motion/loading-and-weight` and the HTML reading of `/motion/getting-started`. Nothing visual was meant to change: any difference from gate 2/3 is a finding.
- [ ] **Step 9: The final review** (Sonnet, effort `high`) of the group against spec §3.1.1 and §7.6 and this plan's Review Focus: `attachment.ts`, `attach.ts`, `trigger-definitions.ts` and the two stores line by line (is there a path where a slot waits and the retry is not subscribed; is anything in the path of a binding now asynchronous; is a value of part B allocated per play); the `sideEffects` list against G2; the diff of `package-exports.test.mjs` for an assertion that was loosened. Findings are fix tasks (Haiku) before the gate, each followed by rule 4.
- [ ] **Step 10: The report.** Append the section "Group T: the tree-shakable main entry" to `docs/superpowers/reports/2026-12-03-motion-step5.md`, after the note of 2026-12-06; nothing above it is changed. It holds: the SHA; the parts of Steps 2 to 7 with their figures and commands; the re-runs; the tests of rule 5; T1 to T7, R2 (with the three rewritten tests), S1 to S6, G1, G2, P1 to P3, M1 and RF1 to RF6, each met or not; the deviation K1 (the table is in `trigger-definitions.ts`, where the spec names `attachment.ts`) under its own heading; the amended line of spec §7.6 and K9, with what webpack writes for a bare import (the lazy files in `kept`, none in `keptAtOnce`); Task 0's lockfile diff; K1 to K11; the task that turned "public spring resolver …" green; what is left for group I. Commit `docs(superpowers): the gate of group T of motion step 5/8`.
- [ ] **Step 11: The gate.** It is green when §7.6 holds on the gate's commit (Steps 3 and 4), P2 holds (Steps 2, 3, 5 and 6) and Steps 8 and 9 leave no finding open. The maintainer is told in French, with the report, the measures before and after, the deviation K1 and the reading of webpack (K9). Group I starts from that `feat/anime`.

---

## Appendix: the inventory of part B (Task 6)

Read on `feat/anime` at `42d8da0a` with the rule of Task 5; line numbers are of that commit and move with Tasks 2 to 4 for `definition-store.ts` and `trigger.ts`. The forms are K5's: **P**, the mark before the call or the `new`; **R** `name()`, the constant becomes this declared function, called where it was read; **F** `name()`, the constant keeps its name and is made by this declared function, called once with the mark; **L**, as written. `node scripts/side-effects.mjs` is the authority: a statement it prints that is not below takes the form K5 gives it. `spring-number.ts` and `spring-step.ts` hold only arithmetic on literals (K4): nothing to do. The twelve modules of K6 are not part B's.

**Lane a, the core (23 modules)**

| Module | Values |
| ------ | ------ |
| `axis-names.ts` | `AXIS_CHANNEL_BY_NAME` (l. 47) P |
| `axis-split-request.ts` | `AXIS_KEYS` (l. 28) P |
| `box.ts` | `MOTION_BOX` (l. 114) P |
| `built-in-triggers.ts` | `MARKUP_TRIGGERS` (l. 54) P; `TRIGGER_FACTS` (l. 159) F `triggerFacts()`; `BUILT_IN_FACTS` (l. 268) F `builtInFacts()`; `APP_STATE_FACTS` (l. 280) F `appStateFacts()` |
| `claim-bridge.ts` | `LEVEL_OF_VERB` (l. 14) F `levelOfVerb()` |
| `connect.ts` | `STARTING_TRIGGERS` (l. 112) F `startingTriggers()` |
| `define-motion.ts` | `VERBLESS_KEYS` (l. 82) F `verblessKeys()`; `EASING_TOKENS` (l. 87) R `easingTokens()`; `VERBLESS_REDUCED` (l. 91) R `verblessReduced()`; `FRACTION_FRAME_FIELDS` (l. 94) R `fractionFrameFields()` |
| `definition-store.ts` | `DEFINITIONS` (l. 59) P; `LISTENERS` (l. 60) P; `SPEC_KEYS` (l. 61) F `specKeys()`; `reservedNames` (l. 65) R `reservedNames()`; `reservedMotionNames` (l. 66) R `reservedMotionNames()`; `reservedPrefixes` (l. 68) R `reservedPrefixes()` |
| `feature-loader.ts` | `axisSplitLoader` (l. 328) P |
| `layout-loader.ts` | `loadModule` (l. 15) P |
| `manifest-contract.ts` | `motionManifestBase` (l. 21) P |
| `manifest.ts` | `motionManifest` (l. 41) P |
| `player.ts` | `STATE_TWEEN` (l. 83) P |
| `policy.ts` | `motionPolicy` (l. 15) P |
| `presence-state.ts` | `OLD_PRESENCE_MARKS` (l. 22) P |
| `registries.ts` | `VALUE_DEFINITIONS` (l. 11) P; `VALUE_LISTENERS` (l. 12) P; `SEQUENCE_DEFINITIONS` (l. 13) P; `SEQUENCE_LISTENERS` (l. 14) P; `GESTURE_DEFINITIONS` (l. 15) P; `GESTURE_LISTENERS` (l. 16) P |
| `runtime-key.ts` | `RUNTIME_KEY` (l. 8) P |
| `runtime.ts` | `FRAME_RUNTIME_KEY` (l. 6) P |
| `slots.ts` | `settled` (l. 15) P |
| `spring-easing.ts` | `easings` (l. 25) P |
| `timing-plan.ts` | `NO_REPEAT` (l. 36) P; `waapiTimings` (l. 262) P |
| `tokens.ts` | `springRefs` (l. 126) P |
| `trigger.ts` | `DEFINED_TRIGGER_FACTS` (l. 74) F `definedTriggerFacts()`; `BUILT_IN_NAMES` (l. 83) F `builtInNames()`; `RESERVED_TRIGGER_WORDS` (l. 86) F `reservedTriggerWords()`; `RESERVED_TRIGGER_PREFIXES` (l. 109) F `reservedTriggerPrefixes()`; `TRIGGERS` (l. 121) P; `TRIGGER_LISTENERS` (l. 122) P |

**Lane b, the lazy features (16 modules)**

| Module | Values |
| ------ | ------ |
| `anchor.ts` | `SCROLLING` (l. 2) P |
| `claims/reports.ts` | `UNITLESS_CHANNELS` (l. 101) P |
| `claims/stacks.ts` | `AXIS` (l. 68) P |
| `ease.ts` | `cubic` (l. 6) P |
| `gesture.ts` | `TYPE_NAMES` (l. 40) P; `DEFAULT_AXIS` (l. 47) F `defaultAxis()` |
| `html-attributes.ts` | `TARGET_KEYS` (l. 57) P; `OPTION_ROWS` (l. 182) F `optionRows()` |
| `keyframes.ts` | `AUTO_SIZES` (l. 20) P; `CHANNELS_BY_KEY` (l. 31) P; `PROPERTY_BY_CHANNEL` (l. 43) P; `NOT_READ` (l. 51) P |
| `layout/flight.ts` | `DEFAULT_TIMING` (l. 38) R `defaultTiming()` |
| `layout/measure.ts` | `NO_RADIUS` (l. 35) P; `NO_CONTENT` (l. 106) P |
| `layout/types.ts` | `IGNORED_ATTRIBUTES` (l. 111) P |
| `play.ts` | `OPACITY_ONLY` (l. 23) P |
| `reduced-form.ts` | `WORDS` (l. 22) P |
| `shared-registry.ts` | `EXPIRY` (l. 11) L `const EXPIRY_MARGIN = 50;`, and `SHARED_WINDOW + EXPIRY_MARGIN` where `EXPIRY` was read |
| `spatial-properties.ts` | `SPATIAL_PROPERTIES` (l. 25) P |
| `state-tween.ts` | `SPRING_PROPERTIES` (l. 41) F `springProperties()`; `KEYS` (l. 54) F `springKeys()`; `AXES_OF` (l. 252) F `axesOf()` |
| `viewport.ts` | `NON_SCROLLING` (l. 214) P |

## Self-review

- **Spec coverage.** A1 → Task 2; A2 → Task 3; A3 → Task 4; B → Tasks 5 and 6; C and D → Tasks 7a to 7c; E → nothing to do, pinned by S1 (Task 8) and by G2 (`index` is in the list because of its listener). T1, T2 → Task 2; T3, T4, T5, T7 → Task 3; T6, R2 → Task 4; G1, G2, P1 → Task 7a; S1 to S6 → Task 8; M1 → Tasks 1 and 9; P2, P3 → Tasks 7a and 10. The weight lines that name files of `dist/` → Tasks 7b and 7c. The bundlers → Task 0. The doc → Task 9 and the gate's Step 6.
- **Names.** `onMotionDefinedFirst`, `onTriggerDefinedFirst`, `addWaiting`, `refreshKinds`, `ENGINE_BINDERS`, `topLevelEffects`, `sourceModules`, `bundleScenario` (`keptAtOnce`, `kept`), `measureScenarios`, `plainPageLoad`, `BUNDLERS`, `SCENARIOS`, `MEASURED` are written the same in every task that uses them.
- **Review Focus.** RF1 (Task 3), RF2 and RF3 (Task 8), RF4 (Task 2), RF5 and RF6 (Task 3) each have their test.
- **Review of 2026-12-06.** C1: K9, Tasks 1 and 8, and the dated line of spec §7.6. C2 and C3: the Git constraint and the Brief. C4: P1 (Task 7a). I1: Task 5. I2: Task 4, Step 5. I3: Task 7b, Step 3. I4: the gate's Step 3. I5: Task 0, K7. I6: Tasks 7a, 7b, 7c. I7: Tasks 1, 3 and 4. I8: G1 on the build (Task 7a). I9: Task 4, Step 3. I10: Task 3's interfaces. Minors: 53 modules (Task 5), `index.ts`'s import (Task 3), the run time of the size report (Task 9), `astro dev` (the gate's Step 6); `ATTACHMENT_LINE_CAP` is left alone.
