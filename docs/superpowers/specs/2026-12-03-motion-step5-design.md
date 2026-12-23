# @udixio/motion: every trigger, the three adapters, then the old model goes (step 5/8)

Date: 2026-12-03. Branch: `feat/anime` (this spec: `docs/motion-step5-spec`, based on `feat/anime` at
`30a39c99`). Status: design, nothing coded; the maintainer answered the six questions of §10 on 2026-12-03 ("ok" to every
recommendation), and §10 and §11 record it. It implements what the model spec
(`docs/superpowers/specs/2026-11-28-motion-model-design.md`, "the model" below), the step 3/8 spec and the step 4/8 spec
(`docs/superpowers/specs/2026-12-01-motion-step4-design.md`) assign to step 5/8, and what the step 4/8 report
(`docs/superpowers/reports/2026-12-01-motion-step4.md`, "What is left for step 5/8 and after") lists. A "ruling" is one of
the step 4/8 spec's §12.

Tags: **[Doc]** read in the repository's code or in a document of the repository (the source is named); **[Design]** a
choice of this spec; **[Hyp]** an assumption; **[Test]** to be measured or run before it is relied on. Nothing in this spec
is tagged as run: **no test, build or browser was run to write it**.

Sources read. `AGENTS.md`; the model in its header, §2.5, §3.1.3, §3.1.4, §3.3 to §3.5, §3.9 to §3.11, §4, §5, §7, §8, §9,
§9.1 and §9.2; the step 4/8 spec in its header, §1, §2, §7 (form), §9, §10, §11 and the rulings 17 to 19 of §12; the step
4/8 report in its gate 1/2, groups B to G, gate 2/2, the rulings line by line, "What is left" and the maintainer's look;
the budget audit's rows 9 and 10. In `packages/motion/src`: `trigger.ts`, `built-in-triggers.ts`, `attach.ts` (to line
420), `attachment.ts` (its outline, `bindAttachment`, `bindEvent`, `bindDriver`, the registration of the built-in
triggers), `claims/types.ts`, `claims/order.ts`, `claims/drive.ts`, `claims/reports.ts`, `slots.ts`, `kind-bindings.ts`,
`legacy-claims.ts`, `claim-bridge.ts`, `engine-entry.ts`, `state-entry.ts`, `driver-entry.ts`, `index.ts`, `presets.ts`,
`viewport.ts`, `focus.ts`, `layout.ts`, `named-motion.ts`, `html-attributes.ts` (to line 140), `connect.ts` (its two
lists), the loop of `continuous.ts`, the head of `createRevealBinding` in `bind.ts` and its outline, the outlines of
`stagger.ts`, `text.ts`, `shared-registry.ts` and `feature-loader.ts`, the head of `manifest-contract.ts`,
`size-report.json`. The adapters: React `Motion.tsx`, `Presence.tsx` and the attach part of `useMotion.ts`; Angular
`motion.ts`; Svelte `motion.attachment.svelte.ts` and `motion.types.ts`. In `packages/core/src/lib/dom`: `snackbar.ts`,
the month transition of `date-picker.ts`, and by search every call of `reserveMotion`, every `transform` of
`circular-progress.ts` and `menu-motion.ts`, and `badge.ts`'s import. `packages/mcp/src/lib/loaders/motion.ts` and
`packages/tailwind/src/plugins-tailwind/motion-name.ts`. Not done: the bodies of `claims/` beyond the three files named,
`bindState`, `triggers/presence.ts`, `triggers/scroll.ts`, `sequence.ts` beyond a search, the layout engine beyond its
entry, the eighteen controllers beyond the three named, the Angular and Svelte gesture, value and sequence adapters, and the
pages of `apps/doc` were not read; the joint plan is not in this checkout (`.superpowers/` is not versioned), so "the plan"
is quoted through the model.

Positions: this is step 5/8. It is cut into three sub-steps, 5a, 5b and 5c (§2); their gates are written gate n/3, their
groups of work A to K.

---

## 1. Scope

### 1.1 In the step

| Part                              | What the step builds                                                                                                         | Sub-step |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------- |
| The triggers                      | `focus`, the app `states`, `hold: false`, `change`, `inView`, `pointer`, `loop` and the preset `spin` (§3.2 to §3.8)         | 5a       |
| The layout, rewritten             | `layout: true` or `{ timing, watch, interrupt }`, with the element's `shared` (§3.9)                                         | 5a       |
| The target                        | `stagger`, `split`, `shared` as options of the element (§3.10)                                                               | 5a       |
| HTML and React                    | One attribute and one prop per new trigger and option (§3.11)                                                                | 5a       |
| The Angular and Svelte adapters   | The whole new model: every trigger of steps 3/8 to 5/8, the target, `present`, the events, the controls (§4)                 | 5b       |
| Per breakpoint                    | `--udx-motion-<trigger>` and the Tailwind utilities (§4.6)                                                                   | 5b       |
| The removals                      | The old entry points, `verb`, `kind`, the old presets, the old mark, the old path's player, `slots.ts`, `prepareDraw` (§5.2) | 5c       |
| `reserveMotion` by channel        | A component reserves channels, a presence and a layout; the "two sources" report goes (§5.3)                                 | 5c       |
| The components                    | The snackbar on a motion and the `presence` trigger; the badge off `motion()`; three controllers on the shorthands (§5.4)    | 5c       |
| The engine with the main entry    | The audit rows `e1c18883` and `6eec8163` restored (§3.1; at the start of 5a: question 1, answered yes)                       | 5a       |
| The manifest, version 2           | The closed lists per verb go; the MCP's sections and tools follow (§5.5)                                                     | 5c       |
| Docs, three fixture pages, report | §8                                                                                                                           | each     |

### 1.2 Not in the step

| Left out                                                                                                                                                       | Step                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| The handle's `speed`, `progress`, `finish()`; the new surface of sequences (a free `at`); the presence group and `<Presence mode>`; derived values             | 6/8                 |
| `SequenceSpec.verb` (`appear` or `reveal`): the one field named `verb` that survives 5c, since it is the sequence's own "when" and step 6/8 rewrites it (§5.2) | 6/8                 |
| `enterOnAttach: true` on server content, with the first keyframe rendered by the server (the model, §7.6)                                                      | 6/8 (question 6)    |
| `drag` complete, `swipe` and `reorder` rebuilt                                                                                                                 | 7/8                 |
| The slugs of the pages, the Examples tabs, the Recipes and Presets pages moved                                                                                 | 8/8                 |
| The components' `motion` prop renamed `timing`                                                                                                                 | a change of its own |

### 1.3 Deviations from the model

Each is carried into the model spec, as its §9.3, when the sub-step that makes it is accepted [Design].

1. **The engine joins the main entry at the start of the step, not at its end** (the model, §3.9 and §7.6; question 1).
   The engine was kept lazy "while the old model exists" for a figure. Three sub-steps of new triggers and two new
   adapters would otherwise be written against a loading state that the last task deletes.
2. **A loop with neither `paused` nor `essential` never throws.** The model's §3.3 and §3.10 say that development
   throws. Ruling 16 came after: a motion given to be played never throws, in any build. The loop is not attached, and
   development reports it once per element (§3.8).

   Dated 2026-12-07 (the pause ruling): the case no longer exists. `essential` is removed, so a loop attaches and plays with `paused` or without it; nothing is reported for it and nothing throws.

3. **A reservation also names the layout**: `reserveMotion(element, { channels, presence, layout }, owner)`, where the
   model has `{ channels, presence }` (§4). Five controllers reserve the kind `layout` today [Doc: grep of
   `reserveMotion(`], and the layout is "apart": it claims no channel, so no list of channels can refuse it (§5.3).
4. **`reserveMotion` returns a reservation, not a function**: a component's own trigger has to be told apart from an
   author's, and the reservation is what tells it (§5.3).
5. **The "two sources" report is removed, not given a new meaning** (the model, §3.5: "the new meaning is step 5/8's
   to rule"). Two claims of one level on one channel is the written order, not a mistake; the mistake the report found
   becomes a refusal that names the owner (§5.3).
6. **A trigger that an author gives on a reserved channel is refused whole**, where the model says that "a claim on a
   reserved channel is ignored": half a motion is harder to understand than none (§5.3; question 2).
7. **`state` keeps its old sense where there is no `states`, until 5c.** The model renames nothing for the
   coexistence; the one word has two senses for two sub-steps, and the rule is written (§3.3).
8. **`badge.ts` is a nineteenth caller of the old model in the core**: it calls `motion(element, spec, …)` [Doc:
   `badge.ts`, lines 1 and 155]. The model's §7.1 lists the callers of `animateStyle` only. It moves to `attach` in 5c
   (§5.4).
9. **`sequence.ts` plays its steps through the old player** (`playMotion`, with `verb: 'appear'` written on each step)
   [Doc: `sequence.ts`, lines 9, 141, 202 and 272]. The removal of the old player therefore moves the inside of a
   sequence to the registry in 5c, one step early, with its surface and its tests unchanged (§5.2).
10. **An `inView` element that is in view when it is attached plays** (added 2026-12-05, a follow-up of gate 1/3 that
    the maintainer accepted; made by 5b). The model's §3.3 and §7.6 (point 3) leave it at rest, "what keeps content
    above the fold from flashing". At gate 1/3 that rule lost the play of every card whose island hydrates once the
    card is in view. `playWhenVisible` keeps its name and its default becomes true; `playWhenVisible: false` is the
    rule of the model, for content above the fold that must not move (§3.6).
11. **The engine is reached by `attach`, not loaded by the main entry** (added 2026-12-06, on the maintainer's request
    of that day; made by group T, §3.1.1). Deviation 1 and §3.1 say "the main entry imports the engine statically"; what
    they decide is that `attach` binds in its call, and that stays word for word. What changes is how the engine's own
    triggers reach `attach`: as data that `attach` imports, not as registrations made when a module is evaluated, so
    that a page that imports one name of the main entry carries what that name needs and no more.

---

## 2. Three sub-steps, each with its gate

**Decision [Design]: step 5/8 is three ordered sub-steps. Each ends on a gate, a report section and a merge into
`feat/anime`; the next one starts from the accepted one.**

| Sub-step | Name               | Holds                                                                                  | Ends when                                                                                          |
| -------- | ------------------ | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 5a       | Every trigger      | The core, HTML and React: §3                                                           | Gate 1/3: the maintainer plays each new trigger on one fixture page, in React and in HTML          |
| 5b       | The three adapters | Angular and Svelte, the whole new model; per breakpoint: §4                            | Gate 2/3: the parity table is green, and no page says "Arrives with step 5/8"                      |
| 5c       | The old model goes | The removals, the reservation by channel, the components, the manifest's version 2: §5 | Gate 3/3: the old names are found nowhere, and the maintainer looks at the components that changed |

Why three, and why in this order:

- **The order is imposed.** The model removes the old model "once the three adapters have every trigger" (§7.7): the
  adapters need the triggers, and the removal needs the adapters. Nothing can be swapped.
- **A removal cannot be undone piece by piece.** 5c deletes about a third of the package's sources and rewrites or
  deletes about sixty spec files [Doc: a search for `verb:`, `motionWhenDefined`, `motionsWhenDefined` and `getMotion(`
  lists 59 spec files in the five packages]. It must start from a base that a gate has accepted, so that a regression
  found after it is the removal's and not a trigger's.
- **Step 4/8 was 54 tasks under one final gate, and the gate broke** [Doc: the report, "Gate 2/2"]: the full run was
  killed by the system for lack of memory during the doc suites; merges landed while it ran, so some of its figures
  were of older code; three fixes made during the gate have no logged re-run. A gate over a third of the work is a
  third of the files to run, and the disk of the machine is nearly full (4.3 GB free on 2026-12-02 [Doc: `df`]).
- **The maintainer's eye is needed on different things.** 5a is new motion on screen (seven triggers he has not seen);
  5b is writing (two syntaxes) and nothing new to see; 5c is the library's own components, which must look as before.
  One gate would mix the three (question 5).
- **Each sub-step is shippable inside the branch**: after 5a React and HTML are complete and the three adapters are in
  parity on the old writing, as between steps 3/8 and 5/8 today (the model, §7.7); after 5b the two writings are
  complete in every adapter; after 5c only the new one exists.

What a sub-step may not do: 5a and 5b remove nothing that an old entry point reads, and 5c adds no trigger.

**Why not four** (the components apart): the reservation by channel changes the type that the removal changes
(`MotionKind`), and the snackbar's own trigger needs the reservation; cut apart, the reservation would need a bridge to
the kinds for one sub-step, written to be deleted.

---

## 3. Step 5a: every trigger

Group names are in §9. What an author writes is shown in the four syntaxes for each part; the Angular and Svelte
writings shown here are built in 5b (§4), from the model's §5.3 and §5.4.

### 3.1 Where the engine is loaded (question 1)

Today `attach` is a facade: it records what was asked, loads `engine-entry.ts`, and binds when it lands; an attachment
made before plays no entry (`arrivedLate`), a `play` and a `setPresent` made before wait in a queue, and an element
attached absent is held by the facade until the engine takes it [Doc: `attach.ts`, `Made`, `pending`, `holdAbsent`].
React's `Presence` asks for the engine when it mounts, so that the first element a click shows plays its entry
[Doc: `Presence.tsx`, `preloadEngine`; ruling 28].

**Recommended [Design]: the first task of 5a makes the main entry import the engine statically**, which is the
restoration of the audit rows `e1c18883` and `6eec8163` [Doc: the budget audit, rows 9 and 10]:

- `attach` binds in its call. `pending`, `playsWaiting`, `presenceWaiting`, `arrivedLate`, the facade's `holdAbsent`,
  `loadEngine`, `whenEngine`, `preloadEngine`, `engineModule` and `EngineApi` go; `Presence.tsx` loses its effect.
- `defineTrigger`, `resolveTrigger`, `onTriggerDefined`, the trigger tables and `readMotion` are exported by the main
  entry again. `@udixio/motion/engine` stays as an entry that re-exports them, until 5c removes it from `exports`.
- `states`, `drivers`, `attributes`, `axis-split`, `layout` and `text` stay loaded on use: they serve only the pages
  that use them (the model, §3.9).
- The legacy claims are made in the registry at once: `legacy-claims.ts` loses its `live` set, and `ensureLegacyClaims`
  its reason. Both files go whole in 5c.
- What it costs: the main entry carries the registry and the player for a page that uses the old writing only, about
  22.6 kB gzipped more on 30.6 [Doc: `size-report.json`, `engine` 22,582 B and `core` 30,637 B; the sum is not the
  result, which is measured [Test]]. The package is not published, so no page pays it but ours, for the time of the step.

If the answer is no, the engine stays lazy until 5c, each new trigger is written with a "before the engine" case, and
§4.4 gives the two adapters a temporary request for the engine.

#### 3.1.1 The main entry can be tree-shaken (added 2026-12-06)

The maintainer asked on 2026-12-06 that the main entry be tree-shakable, with no risk to "`attach` binds in its
call", and left the choice to the designer. A research task measured the built package with rollup, rolldown, webpack
and esbuild and wrote a prototype [Test: `chore/motion-treeshake-research`, its `.ts-scratch/`]: today `attach` alone
bundles to 42 to 49 kB gzipped, `defineMotion` alone to 35 to 42 kB, and a bare import or one constant to 32 to 42 kB.
The causes are four: registrations made when `attachment.ts` and `attach.ts` are evaluated; about fourteen modules
whose top level calls a function or reads the manifest with no mark that the call is pure; no `sideEffects` field in
`package.json`; and built chunks that mix modules of the main entry with modules of the lazy entries.

**What "the engine is in the main entry" means from now on**: every module the engine needs is reached by the static
imports of `attach` (and of `connectMotion`, which attaches), so it is in the bundle of any page that calls `attach`,
before the call. No module of the engine is evaluated for an effect of its own, there is no step to run before the
first `attach`, and nothing in the path of a binding is asynchronous. The four parts below are one change [Design]:

**A. The registrations become data, with three rules.**

1. _The engine's four binders are a table._ `attachment.ts` holds one literal table of the binders the engine binds
   itself, `presence`, `change`, `in-view` and `layout`, and imports `triggers/presence.ts` for it. A name is
   looked up in the binders registered at run time first, then in the table, so that `registerBuiltInBinder` keeps its
   meaning for the lazy entries (`loop`, from the `drivers` entry) and the last registration still wins;
   `hasBuiltInDefinition` reads both. The four top-level `registerBuiltInBinder` calls go, and `attach.ts` no longer
   registers the presence. The table names functions that are declared (`function`), so that an import cycle cannot
   leave one of its cells unset when the table is made. **Amended 2026-12-07 (plan of group T, decision K1):** the table lives
   in `trigger-definitions.ts`, beside the lookup that reads it; in `attachment.ts` it would form an import cycle. The location
   named above is superseded.
2. _The retry of the waiting triggers subscribes on the first wait, and still runs first._ `retryWaiting` is
   subscribed to the definitions of motions and of triggers by the one function that adds a slot to `waiting`, in the
   same synchronous call, before the slot is added; that function is the only writer of `waiting`. A definition made
   before that call is read by the slot itself, as today, so no definition can fall between the two. **The order of the
   listeners does not change**: today `retryWaiting` is the first listener of every definition, because it is
   subscribed when the module is evaluated, and a page's own `onMotionDefined` listener, the scanner's and the old
   bindings' therefore run with the waiting attachments already bound. Subscribing late would put it after them. The
   two stores (`definition-store.ts`, `trigger.ts`) therefore keep a second list, told before the public one, which
   only the engine subscribes to; no entry exports it.
3. _The kinds follow the attachment through its record._ `AttachmentRecord` gains the function the engine calls when
   a built-in trigger of that attachment binds, is released or fails (`refreshKindsOf` today). `onBuiltInBound`,
   `onBuiltInReleased` and their two sets go. The prototype's first-call guard in `attach` (`ensureFacade`) is not
   taken: it is a step run before the first attach, which is what the maintainer excluded.

**B. No call at the top level of a module that is not an entry.** A value a module holds is a literal; or a function
called where the value is used, when it is read from the manifest or from another module's table; or a call marked
`/* @__PURE__ */`, of a named function or a constructor, never of a function written in place (the library build drops
the mark there [Test]). The values are the same, and nothing is allocated per play that was not before: a function on
the path of a play keeps its result. `presets.ts` does not change: registering its motions is what the entry is for.

**C. `package.json` gets a `sideEffects` list, not `false`.** The list names the modules that are imported for what
they do: the main entry (ruling 23's listener, below), the lazy entries and the three modules that provide a lazy
feature at their top level (`value-binding.ts`, `gesture-binding.ts`, `sequence.ts`), `presets.ts`, and the
stylesheets; each under `src/`, `dist/` (both formats) and `dist/development/`. `false` is refused on a measure: it
drops the main entry's listener in rolldown and in webpack. The patterns use `*` and `**` only, which the four
bundlers read alike. The list and the code are held together by a test (§7.6, G1).

**D. The build keeps one file per module** (`preserveModules`, rooted at `src`), in both formats and both builds, so
that a bundler's `sideEffects` rule applies to the module it names and no chunk mixes the main entry with a lazy one.
What it changes:

- The files of `dist/` take the names of their modules, so the targets of the export map change where an entry's name
  is not its module's: `./value`, `./sequence`, `./gesture`, `./text`, `./svg`, `./animate`, `./continuous`,
  `./scope`, `./attributes`, `./axis-split` and `./engine` point to `dist/<name>-entry.js`, `./states` to
  `dist/state-entry.js` and `./drivers` to `dist/driver-entry.js`: the names their declarations already have. The
  collision of the entry `animate` with the module `animate.ts` goes with it.
- **No public specifier changes**: `@udixio/motion` and each `@udixio/motion/<entry>` are what they were, so no
  import of the core, of an adapter or of `apps/doc` is edited [Doc: grep of `from '@udixio/motion`, sixteen
  specifiers, all through the export map]. `dist/index.js`, `dist/presets.js` and `dist/layout.js` keep their names,
  which are the three a page without a bundler maps [Doc: `_getting-started.astro`, `plain-page.test.mjs`].
- The weight lines that name files of `dist/` (`.size-limit.mjs`, `size-report.mjs`, `page-weight.mjs`,
  `package-exports.test.mjs`) follow the new names: a change of the measure, said as such in the report.
- **A page without a bundler loads more files**: one request per module the main entry reaches, where it loaded a
  dozen chunks. The requests and the bytes of the plain page are measured before and after and reported (§7.6, M1);
  they gate nothing. If the maintainer finds the figure too high, a second, bundled build for those pages is his to
  ask for: it is not built here.

**E. Ruling 23's listener stays in the main entry** (`onMotionDefined(requestForDefinition)`, `index.ts`). Moving it
would help esbuild alone and would change when the axis-split entry is asked for. It is the reason the main entry is in
the list of C, and the floor of what any import of the main entry carries: the definition store, the request and the
loader (about 1 to 3 kB gzipped [Test]).

**Amended 2026-12-07, after the tree-shaking tests of group T measured the four bundlers** (plan of group T, Task 8b).
The floor is three modules and reaches one loader: `definition-store.ts`, `axis-split-request.ts` and
`axis-split-loader.ts`, which holds the axis-split entry's provider, reader, waiters and loader (with the loader
factory, `loader.ts`). The loaders of the eight other lazy entries stay in `feature-loader.ts`, which the floor no
longer imports: with them in the floor's module, webpack wrote the lazy entries and the engine for a bare import, and
every file rolldown wrote could be reached from the entry. No function changes and the main entry exports the same
names. "Moving it would help esbuild alone" is narrower than written [Test]: it would help esbuild for a bare import
only. With code splitting, esbuild makes an entry point of every `import()` it scans and makes the page's entry load,
for their effects, the shared files that the entry's static imports reach; the main entry re-exports `attach`,
`motion` and `connectMotion`, so a page that imports anything from it, one constant included, loads at once the
modules the lazy entries share with it (about 34 kB gzipped, where the three other bundlers load 1 to 3 kB). No move of
the sources changes it while the main entry re-exports the engine and the lazy entries are loaded by `import()`, and
both stand. It is a known limit, measured and reported (§7.6), not a goal given up for the three other bundlers.

Expected, to be measured again and reported, never a limit (§7.5): `attach` alone about 42 to 44 kB gzipped,
`defineMotion` alone about 10 to 11 kB, a bare import 1 to 3 kB (in esbuild with code splitting, about 34 kB for a
bare import and for `defineMotion`, and about 49 kB for `attach`: the amendment of E).

### 3.2 `focus`

```tsx
<Motion as="a" href="/docs" focus={{ keyframes: { scale: 1.04 } }} />
<Motion as="fieldset" focus={{ motion: 'lift', within: true }} />
```

```html
<!-- Angular -->
<a href="/docs" [udxFocus]="{ keyframes: { scale: 1.04 } }">Docs</a>
<fieldset [udxFocus]="{ motion: 'lift', within: true }"></fieldset>
<!-- HTML -->
<a href="/docs" data-motion-focus="lift">Docs</a>
<fieldset data-motion-focus="lift" data-motion-focus-within></fieldset>
```

```svelte
<a href="/docs" {@attach motion({ focus: { keyframes: { scale: 1.04 } } })}>Docs</a>
```

- **Mechanism.** A `StateTrigger` in `triggers/focus.ts`, registered by the `states` entry beside `hover` and `press`
  [Doc: `state-entry.ts`, `registerTriggers`]. It listens to `focusin` and `focusout` on the element and sets
  `element.matches(':focus-visible')`; with `within`, whether `document.activeElement` is inside the element and matches
  `:focus-visible` [Design]. Its first `set` says what is true already, as `hover`'s does [Doc: `triggers/hover.ts`].
- **Level 6**, which `CLAIM_LEVELS.focus` already holds [Doc: `built-in-triggers.ts`]. `stateLevelOf` names `hover` and
  `press` in its body today [Doc: `attachment.ts`, line 1104]: it reads the level from `BUILT_IN_FACTS` instead, so that
  a new built-in state adds a row and no branch.
- `BUILT_IN_TRIGGERS`, `BUILT_IN_FACTS` and `BUILT_IN_OPTIONS` gain `focus` (option `within`), and every other trigger
  of this section the same way: the markup list, the facts and the HTML options are three tables, each written once
  [Doc: `built-in-triggers.ts`, `html-attributes.ts`].
- Reduced form `end`. A press or a hover on a leaving element is remembered by the state binder; `focus` needs no such
  thing, since a leaving element is `inert` [Doc: the model, §3.5].

### 3.3 App states

```tsx
<Motion
  as="svg"
  states={{ open: { keyframes: { rotate: 180 } }, busy: 'dim' }}
  state={[open && 'open', busy && 'busy']}
/>
```

```html
<!-- Angular -->
<svg
  [udxMotionStates]="{ open: openFrame, busy: 'dim' }"
  [udxMotionState]="active()"
></svg>
<!-- HTML: the page changes data-motion-state -->
<svg
  data-motion-state-open="half-turn"
  data-motion-state-busy="dim"
  data-motion-state="open busy"
></svg>
```

```svelte
<svg {@attach motion({ states: { open: openFrame, busy: 'dim' } }, () => ({ state: open ? 'open' : null }))}></svg>
```

- `Triggers` gains `states`, and `Live` gains `state`: a name, a list of names (a `false`, `null` or `undefined` item
  is skipped, so that `[open && 'open']` is written as it is thought [Design]), or `null`.
- **Mechanism.** One binder in the engine, `bindAppStates`. Each active name is a `hold` at level 4 whose
  `ClaimSource.order` is its index in `state`, which is what that field was written for [Doc: `claims/types.ts`, "an
  app state: its index in `state`"]. A name that leaves `state` is released with its return; a name whose index changes
  is released and held again in one call of the registry, so that nothing shows between the two [Hyp: `changeAtOnce`
  serves it as it serves a driver; Test]. A name absent from `states` is reported once in development and holds nothing.
- A state defined with `defineTrigger` stays at level 4 after the app states, in the order of attachment (the model,
  §3.5); the binder gives the app states the orders 0 to n − 1 and the defined ones a rank above [Doc: `Slot.rank`].
- The trigger is named `state-<name>` in the events' `detail.trigger` and in `binding('state-open')`: the prefix
  `state-` is reserved for it already [Doc: `trigger.ts`, `RESERVED_TRIGGER_PREFIXES`].
- An attachment that has `states` asks for the `states` entry, as one with a hover does, for the spring that keeps its
  velocity [Doc: `attach.ts`, `usesStates`].
- **`state`, between 5a and 5c** [Design]. The word has an old sense in every syntax (a value whose change replays).
  Until 5c, `state` is read in the new sense **where the element has `states`** (in HTML: at least one
  `data-motion-state-<name>`), and in the old sense otherwise. An element with both `states` and an old replay is not
  written: the docs of 5a say so, and 5c removes the old sense.

### 3.4 `hold: false`

```tsx
<Motion as="button" hover={{ motion: 'wiggle', hold: false }} />
```

```html
<button [udxHover]="{ motion: 'wiggle', hold: false }">Angular</button>
<button data-motion-hover="wiggle" data-motion-hover-hold="false">HTML</button>
```

```svelte
<button {@attach motion({ hover: { motion: 'wiggle', hold: false } })}>Svelte</button>
```

- `hover`, `focus` and `press` take `hold`; so does a state defined with `defineTrigger`, in `triggers`.
- **Mechanism.** A pure function, `eventOf(stateTrigger)`, gives the event form of a state trigger: an `EventTrigger`
  whose `watch` fires each time the state's `set` goes from false to true. The first `set`, which says what is true
  already, fires nothing. `bindDefined` binds that event with `bindEvent`: level 8, `atEnd: 'release'` [Doc:
  `attachment.ts`, `bindEvent`]. No new path in the registry.
- Reduced form: the event default, `none`. The state default (`end`) would show the end of a motion that ends where it
  starts, which is nothing, by another road.
- The "ends away from rest" report already covers the mistake (a `hold: false` on `dip`) [Doc: `claims/reports.ts`,
  `reportAway`].

### 3.5 `change`

```tsx
<Motion as="p" change={{ motion: 'shake', watch: errors }} />
```

```html
<p udxChange="shake" [udxChangeWatch]="errors()">Angular</p>
<p data-motion-change="shake" data-motion-change-watch="3">HTML</p>
```

```svelte
<p {@attach motion({ change: 'shake' }, () => ({ change: { watch: errors } }))}>Svelte</p>
```

- `change?: Of<{ watch?: unknown; interrupt?: 'restart' | 'carry'; atEnd?: 'release' | 'keep' }>` (the model, §4).
- **Mechanism.** An event with no watcher of the page: `bindChange`, in the engine. `watch` is a **live option**: it
  is left out of the comparison key of the trigger, as a function option is [Doc: `attachment.ts`, `keyOf` and
  `optionKeyOf`], so its change attaches nothing again; the binder's `update` compares it with `Object.is` and plays.
  The first value plays nothing. In HTML the scanner observes `data-motion-change-watch` and its change is an update.
- `interrupt: 'restart'` (default) plays with `from: 'first'`, `'carry'` with `from: 'current'`: both exist in
  `ClaimRegistry.play` [Doc: `claims/types.ts`].
- `Attachment.play` gains the form `{ trigger: 'change' }` (the model, §4), which replays the motion of a `change` or
  of an `inView` now; any other name gives a cancelled handle and a report. Its handle is the registry's, so
  `reverse()` works on it (ruling 22). This is how "replay from a control" is written once `play(kind)` is gone.
- Reduced form `none`. Level 8; among events the last started holds the channel.

### 3.6 `inView`

```tsx
<Motion as="section" inView="rise" />
<Motion as="li" inView={{ motion: 'rise', once: false, margin: '-20%', amount: 0.5 }} stagger="normal" />
```

```html
<section udxInView="rise">Angular</section>
<li
  [udxInView]="{ motion: 'rise', once: false }"
  udxMotionStagger="normal"
></li>
<section
  data-motion-in-view="rise"
  data-motion-in-view-once="false"
  data-motion-in-view-margin="-20%"
>
  HTML
</section>
```

```svelte
<section {@attach motion({ inView: { motion: 'rise', once: false } })}>Svelte</section>
```

- Options: `once` (true), `root`, `margin`, `amount`, `axis`, `playWhenVisible` (true; amended 2026-12-05, §1.3,
  deviation 10), `atEnd` (the model, §3.3).
- **Mechanism.** `bindInView`, in the engine, on `watchView` and `viewedBox`, which the main entry already holds
  [Doc: `viewport.ts`, `index.ts`]. `watchView` shares one observer per axis with a fixed margin today; it takes the
  options and shares one observer per set of options (root, margin, amount), the default margin staying the one of
  today per axis [Doc: `ROOT_MARGIN`].
- **Out of view, the element waits in the first keyframe**: a `hold` of that keyframe, set at once, by the trigger's
  own source at level 8. Entering the view plays the motion with `from: 'first'` and `atEnd: 'release'`, which replaces
  the hold. Nothing is written inline, where the old binding wrote the frame in the `style` attribute [Doc: `bind.ts`,
  `createRevealBinding`, `hide`].
- **In view when it is attached, it plays** (amended 2026-12-05; §1.3, deviation 10; it played nothing and held
  nothing, unless `playWhenVisible`). The first keyframe is held in the call of `attach`, as it is out of view, and
  the first report of the observer, a few frames later [Doc: `in-view.browser.spec.ts`, "The first report of the
  observer comes a few frames after the attach"], plays from it or leaves it held: an element inserted in view is
  never painted at rest before its play. With `once` that play is the one play.
  - **A report that leaves the element out of view is decided by its box at rest** (ruled 2026-12-05): the hold is
    taken away and the box read in the same task, so that nothing is painted between; a box at rest in view by the
    observer's rule plays from the first keyframe, any other is held again, and where the held box alone is in view
    the hold is lifted and the element rests without a play, since the observer would otherwise report the hold as an
    entry and a `once: false` motion would replay without end [Design].
  - **`playWhenVisible: false` means "only on a scroll into view"** (`data-motion-in-view-play-when-visible="false"`,
    read as `data-motion-in-view-once` is): in view at attach, the element plays nothing and holds nothing, and with
    `once` it never plays, as before the amendment. The name is kept, and only its default changes: no word is
    added, and `once` is already an option that is true by default [Design].
  - **Content painted before it was attached** (server HTML, a hydration, HTML present at connect) is seen at rest,
    then goes to the first keyframe and plays: the play the maintainer asked for at gate 1/3. It is not
    `enterOnAttach`'s to decide: an in-view motion is not an entry of the presence (§4.5). Content above the fold that
    must stay still takes `playWhenVisible: false`, and the page "In view" says so beside the option.
  - `once: false` holds the first keyframe again when the element leaves the view. Without an `IntersectionObserver`
    the view cannot be read: nothing is held and nothing plays, whatever `playWhenVisible` says, so nothing is ever
    left hidden [Doc: `watchView`]. Under a reduced policy nothing is held and nothing plays, at attach too.
- Reduced form `end`: nothing waits and nothing plays; the element is at rest.
- **The cascade** is the element's `stagger` (§3.10), no longer the motion's: `rise` carries `stagger: 'normal'` today
  [Doc: `presets.ts`], which the new entry points ignore (the model, §7.7, C3).

### 3.7 `pointer`

```tsx
<Motion as="img" pointer={{ motion: 'tilt', area: stage, axis: 'x' }} />
```

```html
<img [udxPointer]="{ motion: 'tilt', area: stage }" alt="" />
<img
  data-motion-pointer="tilt"
  data-motion-pointer-area="#stage"
  data-motion-pointer-axis="y"
  alt=""
/>
```

```svelte
<img alt="" {@attach motion({ pointer: { motion: 'tilt', area: 'window' } })} />
```

- **Mechanism.** A `DriverTrigger` with no timeline, in `triggers/pointer.ts`, registered by the `drivers` entry
  beside `scroll` [Doc: `driver-entry.ts`]. `watch` listens to `pointermove` on the area (the element by default,
  another element, or `'window'`) and sets the place of the pointer along the axis, from 0 to 1 of the area's box; the
  registry seeks a paused animation, as it does for a scroll without a timeline [Doc: `claims/drive.ts`, `seekRunOn`].
- A pointer that leaves the area leaves the progress where it is [Design]: a return to the middle is a motion of the
  page's own (a state, or a value with a spring, the model's §3.6).
- **Before the first move, the element keeps its own style** (added 2026-12-05, a follow-up of gate 1/3 that the
  maintainer accepted; made by 5b). The binder of a driver sought progress 0 when it bound, so a card of `sway` sat
  tilted −8° until the pointer came [Doc: the report, section 14, question 1]. The rule is the driver's, not the
  pointer's: **a driver with no timeline drives nothing until its trigger sets a first progress**, which is what the
  model's §7.6 says ("a driver writes its frame at its first progress"). The scroll that is measured sets its progress
  in its `watch`, so it is driven from its attach as today [Doc: `triggers/scroll.ts`, `set(read())`]; a native
  timeline gives its own progress; the loop is a binder of its own. A defined driver that must show a frame from the
  start sets one in its `watch`. The first move takes the element from its style to the progress of the pointer at
  once: easing that step is the page's, as the return is.
- Level 3, reduced form `none`, no timing, as `scroll`.

### 3.8 `loop`, and the preset `spin`

```tsx
<Motion as="span" looping={{ motion: 'spin', paused: !loading }} />
<Motion as="span" looping={{ motion: 'breathe', essential: 'shows that the recording runs' }} />
```

Dated 2026-12-07 (the pause ruling): the second line no longer compiles, since `essential` is removed. A loop takes a bare motion or `{ motion, paused }`.

```html
<span [udxLoop]="{ motion: 'spin', paused: !loading() }">Angular</span>
<span data-motion-loop="spin" data-motion-loop-paused="false">HTML</span>
```

```svelte
<span {@attach motion({ loop: { motion: 'spin', paused: false } }, () => ({ loop: { paused: !loading } }))}></span>
```

- `loop?: { motion: MotionSource } & ({ paused: boolean } | { essential: string })`. A bare `loop: 'spin'` is a type
  error in the three adapters; at run time, in any syntax, it is **not attached and reported once in development**,
  and never throws (§1.3, deviation 2).
- Dated 2026-12-07 (the pause ruling): the type above and the 'not attached' rule are reversed. A loop takes a bare motion or `{ motion, paused? }`, with no `essential`; a bare `loop: 'spin'` compiles, attaches and plays, in any syntax.
- **Mechanism.** The loop is the time driver, "the one driver that reads a timing" (the model, §3.2). It does not fit
  `DriverTrigger.watch`, which gives a progress. So:
  - `ClaimRegistry.drive` takes one more optional argument, the plan of a period. With it the driver's animation runs
    on the document timeline, over the period, with `iterations: Infinity`, instead of being paused and sought.
    `DrivenClaim` gains `pause()` and `resume()`. Everything else of a driver holds: level 3, holds lifted and made
    again above it, a return that follows it live [Doc: `claims/drive.ts`, `driveClaimOn`].
  - `triggers/loop.ts`, in the `drivers` entry, is a binder of its own, registered as the presence's is
    (`registerPresenceTrigger` becomes one `registerBuiltInBinder(name, binder)` for both) [Doc: `attachment.ts`,
    `PresenceBinder`]. It carries the guards of today's loop as they are: it rests while the box that decides its view
    is out of view, while the tab is hidden and while `paused` is true; it does not start under the reduced policy,
    `--udx-motion: none` or a scale of 0; development reports more than three flashes a second [Doc: `continuous.ts`,
    `createLoopBinding` and `opacityCycles`].
  - `paused` is a live option, as `watch` is (§3.5): its change pauses or resumes, and attaches nothing again.
- Timing: the motion's, else `{ duration: 'duration.extraLong4', easing: 'easing.linear' }` (the model, §3.1.3). The
  scale multiplies the period, never a distance.
- **`spin`** is `[{ rotate: 0 }, { rotate: 360 }]` with that linear timing, without a verb, added beside `rotate`
  (the model, §2.5). `breathe` and `blink` are registered a second time without their verb, under the same names, when
  5c removes the verbs; until then the new entry points read them as they read every legacy keyframe (the model, §7.7).
- **Engine and mechanism** (`AGENTS.md`): WAAPI, a plain tween of infinite iterations made by the registry; the old loop
  called the WAAPI provider itself [Doc: `continuous.ts`, `waapiProvider.animate`]. Question 3.

### 3.9 The layout, rewritten, and `shared`

```tsx
<Motion as="li" presence="rise" layout />
<Motion layout={{ watch: wide, timing: 'spring.slow.spatial' }} shared="cover" style={{ width }} />
```

```html
<li udxPresence="rise" udxLayout>Angular</li>
<aside udxLayout [udxLayoutWatch]="wide()" udxMotionShared="cover"></aside>
<li data-motion-presence="rise" data-motion-layout>HTML</li>
```

```svelte
<aside {@attach motion({ layout: true, shared: 'cover' }, () => ({ layout: { watch: wide } }))}></aside>
```

- `layout?: true | { timing?: Timing; watch?: unknown; interrupt?: 'carry' | 'restart' }`; `shared` is the element's.
- **Mechanism.** `bindLayout`, in the engine, asks for the layout entry (`loadLayoutEngine`) and calls `trackLayout`
  with the element's `shared`. `trackLayout` takes a `LegacySpec` today, of which the flight reads the timing and the
  interrupt [Doc: `layout.ts`, `Item.spec`]: it takes `{ timing, interrupt }`, and the old binding builds that object
  from its spec until 5c. A change of `watch` (a live option) calls `LayoutTracking.flush()` after the update.
- **The flight engine does not move.** It is "apart" (the model, §3.5): it claims no channel, plays its own
  animations and composes with the element's `translate` and `scale`, which step 3/8 proved with a held state
  [Doc: `layout-held-state.browser.spec.ts`, 18 cases]. Its handle is the flight's own and keeps what it has today.
- `--udx-motion-layout: none` turns it off; a layout on an SVG element is reported, as today [Doc: `bind.ts`,
  `LAYOUT_ON_SVG`].
- **The layout entry is asked for in the call of `attach`** of the first element with a `layout` trigger, before any
  change of its box (recorded 2026-12-05, a follow-up of gate 1/3 that the maintainer accepted). It is what `bindLayout`
  does since 5a [Doc: `binders/layout.ts`, `follow`]; the decision makes it a rule, with a test in each way to
  attach (`attach`, an element present at `connectMotion`, an element inserted later). A change made while the entry
  downloads is still not flown: the page that cannot accept that window calls `loadLayoutEngine()` earlier, and the
  layout page says so. The entry does not join the main entry (the model, §3.9).
- **Known limit, WebKit** (recorded 2026-12-05; the maintainer's decision: documented, the layout engine not
  touched). When a flight takes over as a neighbour is removed, its start value is read live in the flush of the
  removal while its timing starts at the frame's time: in WebKit the flight is a few milliseconds ahead of the place
  the element had (about 1 ms in the tests, up to a frame of the move in an event handler) [Doc: the report, section
  14, question 3]. It is written on the Limits page and in the limits of the layout page.
- An element with `layout` and the old `name="reflow"`: the new one is kept and the legacy binding of the kind is
  refused, by the rule that already serves `presence` and `scroll` [Doc: `kind-bindings.ts`, `TakenKind`]. The table of
  the kinds a trigger takes gains its rows: `change` takes `emphasis`, `inView` and `scroll` take `view`, `loop` takes
  `loop`, `layout` takes `layout`. It goes with the kinds in 5c.
- **Events.** A layout flight sends `motion-start` when it begins and `motion-end` when it ends, on the element, with the
  trigger `layout` and the phase `enter`; `motion-end` carries its outcome, `finished` or `cancelled`. A flight that a newer
  one replaces ends `cancelled` before the newer one starts. The children that a flight carries as its content send no
  event of their own.

### 3.10 The target: `stagger` and `split`

```tsx
<Motion as="li" presence="rise" stagger={{ step: 'tight', origin: 'center' }} />
<Motion as="h1" inView="rise" split="words" />
```

```html
<li udxPresence="rise" udxMotionStagger="normal">Angular</li>
<h1 udxInView="rise" udxMotionSplit="words">Angular</h1>
<h1
  data-motion-in-view="rise"
  data-motion-split="words"
  data-motion-stagger="tight"
>
  HTML
</h1>
```

```svelte
<h1 {@attach motion({ inView: 'rise', split: 'words' })}>Svelte</h1>
```

- `Attached` becomes `Triggers & Target & Live`, with `Target = { stagger?, split?, shared? }` (the model, §4).
- **One module, `target.ts`**, answers one question for a binder: on which elements does this play go, and with which
  delay each. The binders of the event triggers call it; the registry knows nothing of it.
- **`stagger`.** The group of a cascade is the elements that carry a `stagger`, whose same trigger and phase start in
  the same task, in the same scope (the model, §3.4). `staggered(target, group, options, play)` already gathers a group
  in a task and gives each play its delay by visual rank [Doc: `stagger.ts`, line 89]; the group key becomes the triple
  (scope, trigger, phase) instead of the definition. It delays `presence` (enter and exit apart) and `inView`; never a
  state, a driver, a `change` or a manual play. The delay is the play's, so a backwards exit takes the cascade's delay
  and none of its entry's own (ruling 13).
- **`split`.** The plays of the event triggers (`presence`, `inView`, `change`, manual plays of the attachment) go to
  the pieces; a state or a driver moves the element whole. The attachment asks for the `text` entry; `splitText` cuts
  the element once [Doc: `text.ts`, `splitText` and `getSplit`], and each piece is played through its own registry
  (`claimsOf(piece)`), at `tight`, or at the element's `stagger`, which then orders the pieces and not the element
  among its siblings (the model, §3.4). While the entry loads, the first keyframe is held on the whole element; if the
  load fails the element plays whole and development says so (ruling 10).
- The handle of a split or staggered play is the composition of its plays [Doc: `compose.ts`, `composeHandles`;
  Hyp: `reverse()` of the composition reverses each]. The events `motion-start` and `motion-end` are sent once, on the
  element, not per piece [Design].

### 3.11 HTML and React

- **HTML.** `BUILT_IN_OPTIONS` gains the rows of §3.2 to §3.9, and the reading its target attributes
  (`data-motion-stagger`, `data-motion-split`; `data-motion-shared` exists). An option that is an element (`root`,
  `area`) is a selector, read as `scroll-container` is [Doc: `html-attributes.ts`, `containerOf`]. `STARTING_TRIGGERS`
  gains every new name. The app states of an element are anchored on `data-motion-state`: an element whose app states are in the HTML carries it, even empty, and the scanner finds the element by that attribute, not by a `data-motion-state-` prefix that no attribute filter can name; the `data-motion-state-<name>` attributes it holds give the states [Doc: `connect.ts`, `startSelector`]. `data-motion="a b"` and `LEGACY_ATTRIBUTES` are
  untouched until 5c.
- **React.** `MotionOwnProps` gains `change`, `inView`, `focus`, `pointer`, `looping`, `layout`, `states`,
  `stagger`, `split`; `state` and `shared` exist and are passed to both sides [Doc: `Motion.tsx`]. `useMotion` passes
  them to the one `attach` it already makes [Doc: `useMotion.ts`, `attachTo` and `triggersOf`]. `motionRef`'s `play`
  takes `{ trigger }`. `name`, `settled`, `paused` and the top `restoreFocus` stay until 5c.
- **The type test** of the model's §5.2 lands here: no own prop of `Motion` hides a prop of a Udixio component given
  through `as`, one case per component [Test: `tsc`].

---

## 4. Step 5b: the Angular and Svelte adapters

### 4.1 The rules for both

- **Thin** (`AGENTS.md`): an adapter makes one `attach` per element, calls `update` with the whole description when an
  input changes, `setPresent` when the presence changes, and `detach` when the element goes. It owns no rule of
  arbitration, no timing and no default: a behaviour missing in an adapter is a missing line of wiring, never a
  second implementation. React is the reference: `useMotion.ts` is read first [Doc: `attachTo`, the layout effect that
  updates at each commit, the presence takers].
- **Both writings live in one place until 5c**, as in React, whose hook binds the legacy motions and the attachment of
  one element [Doc: `useMotion.ts`, `bindLegacy` beside `attachTo`]. A trigger given both ways is the new one (the
  model, §7.7).
- **The same content, the same key**: `update` receives a new object at each change, and the core compares by content
  [Doc: `attach.ts`, `update`], so an adapter memoises nothing.
- **A trigger that fails is the core's to contain** (ruling 16; ruled on 2026-12-05, at the final review of 5b). No call
  on an attachment throws for what a trigger does: neither `attach`, `update`, `setPresent`, `play` nor `detach`.
  - A trigger whose binder or `watch` throws while it starts **is not bound**: its binding is `undefined`, and it keeps
    no name, no listener and no claim. The other triggers of the description bind and play as if it were not written,
    and the attachment stays, so the element keeps its own style where the failed trigger would have written. It is the
    rule that a trigger bound when its definition lands has already [Doc: `attachment.ts`, `slotOf`, `attempt`].
  - It is not tried again at each `update`: only when its value changes (a new key), or when it is given again after
    having been taken away.
  - A `set` that a trigger makes later, from its own listener, and a stop that throws at a release or a detach are
    contained the same way: the rest of the release or of the detach runs.
  - Development reports it once per element and trigger, through one function of the core, with the error thrown as
    its cause; production is silent. The late path takes the same report.
  - What still throws is what is not a motion on a page: `defineTrigger` and `defineMotion` given a wrong definition.
  - An adapter wraps nothing and reports nothing: a `try` around `attach` or `update` in an adapter is a second
    implementation. Svelte's own containment, written before this ruling, goes (K1 and A11, §7.2).
- **Content painted before it was attached plays no entry**: each adapter gives `enterOnAttach: false` for it, and
  leaves it unset otherwise (§4.5).

### 4.2 Angular

```html
<li udxPresence="rise" udxLayout udxMotionStagger="normal">…</li>
<div
  [udxPresence]="{ enter: 'rise', exit: 'fade' }"
  [udxMotionPresent]="open()"
  (udxMotionEnd)="done($event)"
></div>
<udx-button udxPress="dip" [udxHover]="{ keyframes: { y: -2 } }" />
<p #m="udxMotion" udxChange="shake" [udxChangeWatch]="errors()"></p>
<button (click)="m.play({ trigger: 'change' })">Replay</button>
```

- **One directive, the class `Motion`** (the model, §5.3). Its selector is the old attribute and every trigger input:
  `[udxMotion], [udxPresence], [udxChange], [udxInView], [udxHover], [udxFocus], [udxPress], [udxScroll], [udxPointer],
[udxLoop], [udxLayout], [udxMotionStates], [udxMotionTriggers]`. `udxMotion` stops being required [Doc: `motion.ts`,
  `input.required`]. One class and not two, so that an element has one `(animate.leave)` listener and one `exportAs`:
  two directives on one element would each answer the leave [Hyp: Angular waits for neither once one has called
  `animationComplete()`; not tested, and the one class makes the question moot].
- **Inputs**, by the model's naming rule: a trigger bears its name (`udxHover`); an option of one trigger that changes
  alone is prefixed by it (`udxChangeWatch`, `udxLayoutWatch`); what is the element's is `udxMotion…`
  (`udxMotionStates`, `udxMotionState`, `udxMotionPresent`, `udxMotionStagger`, `udxMotionSplit`, `udxMotionShared`).
  Outputs `udxMotionStart` and `udxMotionEnd`, from the element's own `motion-start` and `motion-end` events. They do
  not relay the exit of an element that an `@if` removes: Angular destroys the directive first, and an output cannot
  emit after that. The element's DOM events carry that exit, read with `addEventListener` (a recorded mismatch, §7.2,
  A8).
  `udxLayout` and the flags take `booleanAttribute`, so the bare attribute is true.
- **Wiring.** One `afterRenderEffect` reads every input and calls `attach` the first time and `update` after: it runs
  in the browser only and after the render, so a layout measures the new style [Doc: `motion.ts`, the three effects of
  today]. `leave(event)` calls the attachment's `setPresent(false)` and then `animationComplete()`; the promise never
  rejects [Doc: `attach.ts`, `Attachment.setPresent`]. `udxMotionPresent` follows `hidden` through
  `setPresentByHidden`, whose takers already accept an attachment [Doc: `useMotion.ts`, `PresenceTaker`].
- **`exportAs: 'udxMotion'`**: `play(what)` and `binding(trigger)`, as `Attachment`. The old `play(kind?)` and
  `bindingOf(kind)` stay until 5c under the same names: `play` tells a kind from a source by its type [Design].
- **The server** writes `data-motion-phase="rest"` on a present element and `hidden` on an absent one; the browser reads
  the mark at the first attach and gives `enterOnAttach: false`. The old `data-motion-presence="present"` is still
  written for a legacy binding until 5c [Doc: `motion.ts`, `ngOnInit`].

### 4.3 Svelte

```svelte
{#if open}<li {@attach motion({ presence: 'rise', layout: true, stagger: 'normal' })} transition:presence>…</li>{/if}
<p {@attach motion({ change: 'shake' }, () => ({ change: { watch: errors }, onEnd: done }))}>…</p>
<ul hidden={!open} {@attach motion({ presence: 'fade' }, () => ({ present: open }))}>…</ul>
```

- **`motion(what, live?)`** (the model, §5.4). The first argument is `Triggers & Target` as the core types it; the
  getter carries what changes, under the name of the trigger it belongs to (`present` and `state` at the top,
  `change: { watch }`, `layout: { watch }`, `loop: { paused }`), and `onStart`, `onEnd`. Until 5c the first argument is
  also the old source: an object that is neither a list, nor a spec (`keyframes`, `verb`), nor a reference is the new
  writing, by the test React already uses [Doc: `useMotion.ts`, line 325].
- **Wiring.** The attachment calls `attach` once; one `$effect` reads the getter and calls `update` with the first
  argument merged with it, which runs once the DOM is updated [Doc: `motion.attachment.svelte.ts`, the three effects
  of today]. `present` follows `hidden` through `setPresentByHidden`.
- **`transition:presence`** keeps its place and its trick: it asks the element's presence for the exit and gives Svelte
  a duration read by a getter (1 ms until the handle has one) [Doc: `motion.attachment.svelte.ts`, `presence`]. It
  reads the new binding first (`getBinding(node, 'presence')`, whose `handle` is the exit's [Doc: `attach.ts`,
  `Binding.handle`]) and the legacy one otherwise, until 5c. [Test: the duration of a staggered exit read a frame late
  still holds with the registry's handle.]
- **Controls**: `getBinding(element, trigger)` and `attachmentsOf(element)` from `@udixio/motion`, with `bind:this`,
  as `getMotion` is used today; no wrapper is added [Design].
- **Hydration**: the attachment gives `enterOnAttach: false` for content the page had before it, by the test of today
  (`insertedByScript`) [Doc: `motion.attachment.svelte.ts`, `settled`]. The server runs no attachment: `hidden={!open}`
  stays the author's line, and the docs keep saying it.

### 4.4 The presence, and the engine (ruling 28)

What "parity with `Presence`" means, case by case:

| What React's `Presence` gives                         | Angular                                  | Svelte                                         |
| ----------------------------------------------------- | ---------------------------------------- | ---------------------------------------------- |
| A removed element plays its exit before it leaves     | `@if` / `@for` with `animate.leave`      | `{#if}` / `{#each}` with `transition:presence` |
| An element that comes back during its exit cancels it | `setPresent(true)` on re-creation [Test] | the transition's `in` direction [Doc]          |
| The first element shown after a click plays its entry | the engine is there (below)              | the engine is there (below)                    |
| An exit only (`presence={{ exit }}`)                  | `[udxPresence]="{ exit: 'fade' }"`       | `motion({ presence: { exit: 'fade' } })`       |
| A child with no motion leaves at once                 | Angular's own rule                       | Svelte's own rule                              |

- **With question 1 answered yes**, the engine is in the main entry: an attachment binds in its call in every adapter,
  ruling 28's case cannot occur, and `Presence.tsx` has lost its request in 5a. Nothing is added here. (Since
  2026-12-06 "in the main entry" reads as §3.1.1 says: reached by the imports of `attach`. The adapters import
  `attach`, so nothing changes for them.)
- **Otherwise** the two adapters ask for the engine as their motion module is evaluated in a browser
  (`preloadEngine()`, guarded by `typeof document`): neither has a component that mounts before the element, so the
  module is the earliest place both have. It is written to be deleted in 5c.
- The six doc pages that say "Arrives with step 5/8" in their Angular and Svelte readings lose the sentence in 5b, each
  with the task that builds its trigger [Doc: grep: `_presence`, `_hover-press`, `_scrub`, `_svg`, `_tokens`,
  `_how-it-works`].

### 4.5 The first frame

- React: hydrated content attaches with `enterOnAttach: false` [Doc: `useMotion.ts`, `hydratedAtFirstRender`]. Angular:
  the server's mark (§4.2). Svelte: `insertedByScript` (§4.3). HTML: an element present at connect [Doc:
  `html-attributes.ts`, `ReadOptions.enterOnAttach`]. The four give the same answer to "was it painted before?".
- `inView` needs none of it: content in view when it is attached plays, painted before or not, unless
  `playWhenVisible: false` (§3.6, amended 2026-12-05). A `scroll` or `pointer` driver writes its frame at its
  first progress (§3.7); the `drivers` entry is asked for at attach, and the layout entry too (§3.9).
- `enterOnAttach: true` on server content stays reported and plays no entry (the model, §7.6), until question 6.

### 4.6 Per breakpoint

```html
<li
  class="md:motion-enter-[fade] md:motion-in-view-none"
  data-motion-presence="rise"
  data-motion-in-view="rise"
></li>
```

- One variable per trigger names the motion that trigger plays in place of its own, read at each play:
  `--udx-motion-enter`, `-exit`, `-change`, `-in-view`, `-hover`, `-focus`, `-press`, `-scroll`, `-pointer`, `-loop`,
  `--udx-motion-state-<name>`, `--udx-motion-<defined>`; `none` turns the trigger off; `--udx-motion-layout` takes
  `none` only; `--udx-motion: none` stays the switch of the element (the model, §5.6).
- **Mechanism.** One function of the engine, `playedMotion(element, trigger, bound)`, replaces `playedSpec`, which
  reads `--udx-motion` and refuses a motion of another kind [Doc: `named-motion.ts`]. Any defined motion fits; an
  undefined name is reported once per element and value and the bound motion plays. A state reads it when it becomes
  active, a driver when it starts, so a breakpoint crossed while a hover is held is seen at the next hover [Design].
  The old variable keeps its old reading for the legacy bindings until 5c.
- **Tailwind**: `motion-<trigger>-[name]` and `motion-<trigger>-none` for the built-in triggers, generated from the
  one list of their names; `motion-none` stays; `motion-[name]` stays until 5c [Doc: `motion-name.ts`]. An app state
  or a defined trigger is written with the arbitrary property (`md:[--udx-motion-state-open:fade]`).

---

## 5. Step 5c: the old model goes

### 5.1 The order inside

The removal is several tasks in one sub-step, in the order that keeps every commit green [Design]:

1. **The docs and the examples leave the old writing** in the four frameworks: nothing type-checks `apps/doc`
   (`AGENTS.md`), so they move while the old entry points still exist and the doc suites still prove them.
2. **The tests are carried over** (§5.2, "The tests").
3. **The adapters** lose the old props, inputs and overloads.
4. **The core** loses the old entry points, then the old player, then the types.
5. **`reserveMotion` by channel** (§5.3), then **the components** (§5.4).
6. **The manifest's version 2, the MCP** (§5.5), the generated facts, the weights.

### 5.2 What is removed

| Removed                                                                                                                                                                                                     | Replaced by                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `motion()`, `motionWhenDefined`, `motionsWhenDefined`, `getMotion`, `getMotions`, `playListed`, `listedTarget`, `orderMotions`, `MotionBinding`, `BindOptions`, `DeferredMotion` (`bind.ts`)                | `attach`, `getBinding`, `attachmentsOf`                                                                                                               |
| `data-motion="a b"`, `LEGACY_ATTRIBUTES`, `data-motion-paused`, the old sense of `data-motion-state`                                                                                                        | The attributes per trigger                                                                                                                            |
| React `name`, `settled`, `paused`, top `restoreFocus`, `state` as a replay; Angular `udxMotion="…"` and its four old inputs; Svelte `motion('…')` and `MotionAttachmentOptions`                             | §3.11, §4.2, §4.3                                                                                                                                     |
| `verb`, `LegacySpec`, `VerblessSpec` (it becomes `MotionSpec`), `MotionKind`, `kindOf`, `isPresenceVerb`, `isVerbless`, `validateMotionSpec` for a verb, the per-verb options of a spec                     | The spec of the model's §3.1                                                                                                                          |
| `play.ts` (`playMotion`, `playFrames`, `applyFrame`, `releaseFrame`, `paintFrame`, `applyRestingFrame`, `releaseOwned`, `restingFields`, `distanceScaleOf`), `amplitude.ts`, `split-play.ts`                | The registry's player; `motionDisabled`, which values and gestures import, moves to `motion-style.ts` [Doc: `value-binding.ts`, `gesture-binding.ts`] |
| `continuous.ts` and the entry `@udixio/motion/continuous`; `named-motion.ts`                                                                                                                                | `triggers/loop.ts`, `triggers/scroll.ts`; `playedMotion`                                                                                              |
| `legacy-claims.ts`, the legacy half of `claim-bridge.ts`, `kind-bindings.ts`, `slots.ts` and with it the registry's import of `slots.js` [Doc: `claims/reports.ts`, `lifecycle.ts`, `drive.ts`, `state.ts`] | §5.3                                                                                                                                                  |
| `prepareDraw`, `restoreDraw`, `DrawOwner`, `releaseDraw` of `svg-fields.ts`: the old path's draw, which writes `pathLength` on the shape [Doc: `svg-fields.ts`, `play.ts` line 41]                          | The `draw` shorthand, which writes nothing on the element (the step 4/8 spec, §3.3)                                                                   |
| The presets `slide`, `cascade`, `scale`, `draw`, `press`, `reflow`, `rotate`; the verb of the six others                                                                                                    | The ten of the model's §2.5                                                                                                                           |
| The old mark: `data-motion-presence` holding `entering`, `present`, `exiting`; `OLD_PRESENCE_MARKS`, `PHASE_OF_OLD_MARK`; the three reserved motion names                                                   | `data-motion-phase`                                                                                                                                   |
| `--udx-motion: <name>` and Tailwind's `motion-[name]`                                                                                                                                                       | §4.6                                                                                                                                                  |
| The entry `@udixio/motion/engine` in `exports`, with `loadEngine` and what §3.1 lists, if question 1 was answered no                                                                                        | The main entry                                                                                                                                        |

- **Sequences** (§1.3, deviation 9). `sequence.ts` stops importing `play.js`: a step is played by the registry as an
  event of level 8 that releases, from its first keyframe, with the delay the sequence computes; a step never repeats
  (ruling 19). Each step is validated as a motion without a verb. `SequenceSpec.verb` keeps its name and its two values
  for step 6/8; `sequence.spec.ts` and `sequence.browser.spec.ts` pass, edited only where they read `element.style`
  for an end that is now released [Test].
- **`inspect()` and `revert()`** list the bindings per trigger and the claims per channel (the model, §3.10):
  `scope-entry.ts` loses `kind` and `verb` [Doc: `scope-entry.ts`, lines 44 to 137].
- **Each old binding has moved to the registry by then, and keeps `reverse()`** (ruling 22): an `inView`, a `change`,
  a `presence` and a step of a sequence are plays of the registry, whose handle reverses on its own animations. The
  layout's handle is the flight's and a driver has none, as before. One test per trigger asserts it (§7.2, X2).
- **The tests.** A spec file of an old entry point is not deleted on sight. For each of the old files (`bind`, `play`,
  `reveal`, `scrub`, `loop`, `stagger`, `split-play`, `shared`, `named-motion`, `coexistence`, `legacy-claims`,
  `claim-bridge`, the old halves of `connect`, `layout` and `svg`, and the adapters' `motion.spec` files) the task
  writes a table in the report: each test, and either the test of the new model that asserts the same behaviour, or
  "removed with" and the row of the table above. A behaviour with neither is a finding, and stops the deletion
  (`AGENTS.md`: read every conditional branch of the old behaviour against the baseline).
- **The greps of the model's §7.3** are run over `apps/doc`, the READMEs, `docs/motion` and the MCP's bundled copy,
  and return nothing but the lines allowed in a committed list (the roadmap's history, this spec).

- Dated 2026-12-07 (the pause ruling of that day; the plan of 5c, D1): the loop trigger carries `paused`, an optional live flag, and nothing else about pausing, and the handle of its binding has `pause()` and `play()`. No `pause`, `reason` or `essential` field exists, so 5c removes none. In the table above, `data-motion-paused`, React's top `paused`, Angular's `udxMotionPaused` and `getMotion(el, 'loop')` are replaced by the loop trigger's `paused` and by `getBinding(el, 'loop')?.handle`.

### 5.3 `reserveMotion` by channel

What a component author writes (the core is the only place; it has no syntax per framework):

```ts
const reserved = reserveMotion(
  panel,
  { presence: true, channels: ['opacity', 'scale'] },
  'Snackbar',
);
const own = attach(
  panel,
  { presence: SNACKBAR_PRESENCE, present: open },
  { reservation: reserved },
);
// … when the component is destroyed:
own.detach();
reserved.release();
```

What an app author sees:

```tsx
<Motion as={Snackbar} hover="lift" />   {/* plays: "lift" writes y, which the snackbar does not animate */}
<Motion as={Snackbar} presence="rise" /> {/* refused: "rise" ignored: Snackbar already holds the presence of this element */}
<Motion as={Snackbar} hover="grow" />   {/* refused: "grow" ignored: Snackbar animates scale on this element */}
```

- `reserveMotion(element, { channels?, presence?, layout? }, owner): MotionReservation`, with `release()`
  (§1.3, deviations 3 and 4). It is exported by the main entry and by `@udixio/motion/animate`, as today.
- **Mechanism.** `reservations.ts`, a module of the engine with no import of the registry: the reservations of each
  element, by reservation. Two readers:
  - the binders of `attachment.ts`, before a trigger binds and at each change of its motion: a trigger whose motion
    writes a reserved channel (`channelsOf` of its reading, a shorthand naming its channels: `scale` is `scaleX` and
    `scaleY`), a `presence` on a reserved presence, a `layout` on a reserved layout, is **not bound, whole**, and
    development reports it once per element and trigger with the owner's name. It replaces `RESERVED_KINDS` [Doc:
    `attachment.ts`, line 185];
  - `playedMotion` (§4.6): a motion that a CSS variable puts in place of the bound one is checked when it is read, and
    refused the same way, the bound one playing.
- **Who passes.** An attachment made with `{ reservation }` in `AttachOptions` is the component's own. **A manual play
  is never refused**: `animateStyle` is how a component animates what it reserves, in thirty-six calls [Doc: the step
  4/8 spec, §1.3], and an author who calls `animateStyle` on a component's element writes over it knowingly, at level
  8, where the last started holds the channel. `animateStyle` keeps naming its source after the reservation's owner
  [Doc: `animate.ts`, `ownerOf`].
- **A trigger bound before the reservation** is detached and reported, as a motion bound before a reservation is
  destroyed today [Doc: `slots.ts`, `reserveMotion`].
- **The "two sources" report goes** (§1.3, deviation 5): `checkSources`, `listRunning`, `RunningStyle` and the
  `listed` field of the registry's records, with `slots.ts`. What tells an author that two things write one property is
  the refusal above, for a component, and `inspect()`, which lists the claims per channel, for his own code.
- **Each controller reserves what it animates on an element an author can reach** (the component's root, or its motion
  box) [Design]. The ten calls of today are rewritten from what each file animates, read call by call in its task:

| Controller                        | Today [Doc: grep]       | After (the channels are read in the file at the task [Hyp])      |
| --------------------------------- | ----------------------- | ---------------------------------------------------------------- |
| `snackbar` (panel)                | `presence`              | `presence`, `opacity`, `scale`                                   |
| `menu-motion` (menu)              | `presence`              | `presence`, `opacity`, `scale`                                   |
| `tabs` (panel)                    | `presence`              | `presence`, and what the panel animates                          |
| `fab-menu` (panel, each action)   | `presence`              | `presence`, and what each animates                               |
| `fab-menu` (trigger)              | `layout`                | `layout`, and the sizes it animates                              |
| `search`, `side-sheet`, `tooltip` | `presence` and `layout` | `presence`, `layout`, and what each animates                     |
| `navigation-rail` (rail)          | `layout`                | `layout`, `width`                                                |
| `date-picker` (grid)              | `emphasis`              | `translate`, `opacity` [Doc: `date-picker.ts`, the month change] |

The eight controllers that reserve nothing today are read too: one that animates its root reserves it.

### 5.4 The components

**The snackbar** (the model, §7.1, "Acceptance of step 5/8"). No adapter changes: the controller keeps its interface
[Doc: `SnackbarTransitionController`, `setOpen`, `destroy`].

- One motion, private to the file, and the presence trigger in place of the two `animateStyle` calls and of the
  hand-written reduced branch [Doc: `snackbar.ts`, `setOpen`]:

```ts
const SNACKBAR_PRESENCE = {
  enter: {
    keyframes: [
      { opacity: 0, scale: CLOSED_SCALE },
      { opacity: 1, scale: 1 },
    ],
    timingBy: { opacity: 'spring.fast.effects', scale: timing },
    reduced: 'end',
  },
  // Amended 2026-12-10 (Task 30): the panel created open shows its rest without playing, as Badge does.
  enterOnAttach: false,
} as const;
```

- `presence: { enter }` with no `exit` plays the entry backwards, with the same `timingBy` (the model, §3.3): today the
  exit uses the same two springs as the entry, so it is not the default exit on effects springs [Doc: `snackbar.ts`,
  one `timing` for both directions]. `reduced: 'end'` keeps today's instant change instead of the presence default
  `fade`. `setOpen` is `setPresent`; an interrupted change continues from what is shown, by the registry's rule.
- **The closed state** is the last keyframe of the exit, which the presence holds until the element is hidden (the
  model, §3.5). The panel is not hidden by the controller: its height goes to 0 when the exit has finished, as today,
  from the promise of `setPresent`. So the presence is told that the element stays: [Hyp] the hold of the exit lasts as
  long as the attachment is absent, since nothing sets `hidden`; the task confirms it in `triggers/presence.ts`, and if
  the hold is tied to `hidden` the question goes to the designer before any code.
- `transform: scale()` becomes the `scale` shorthand; `transform-origin` stays an inline style of the controller, as it
  is no motion.
- **Engine and mechanism** (`AGENTS.md`): WAAPI through the registry, a plain tween on two springs, no layout.
  Question 3.

**The badge** (§1.3, deviation 8): `motion(element, spec, { present, settled: true })` becomes `attach(element,
{ presence: …, present }, …)` with `enterOnAttach: false`, its spec without its verb, its timing and its reduced form
kept [Doc: `badge.ts`, line 155]. Its interface and its adapters do not change; its two spec files are carried over.

**The shorthands.** `circular-progress.ts` writes `transform: rotate(…)` in two loops, and `menu-motion.ts`
`transform: scale(…)` in its open and closed frames [Doc: grep]. They become `rotate` and `scale`, so that the CSS
property animated changes from `transform` to `rotate` or `scale`. What to check, per file [Test]: the SVG's static
`rotate(-90deg)` of the circular progress is an inline `transform` that the controller owns and that now composes with
an animated `rotate` instead of being replaced by it, so the keyframes turn from 0 to 360, not from −90 to 270; the
menu's `transformOrigin` applies to `scale` as to `transform` [Hyp: CSS Transforms 2; Test in the three engines].

### 5.5 The manifest, version 2, and the MCP

- `motionManifestBase.version` becomes 2 [Doc: `manifest-contract.ts`, `version: 1`]. **Gone**: `domains.verbs`,
  `supportedVerbs`, `visualFields`, `deferredVisualFields`, `exit`, `repeat`, `range` and `pause`; `spec.required:
['verb', 'keyframes']` and the options per verb; `defaults` per verb; `verbs`. **Kept or added** (the model, §3.9):
  the tokens, the shorthands, `spatialProperties`, `triggers` (each with its contract, level, options, default reduced
  form and module, read from `BUILT_IN_FACTS`), `claimLevels`, the reduced forms, `verbless` renamed `spec`,
  `axisProperties`, the ten presets, the entries and their exports, `reserved`.
- `manifest-validation.ts` validates the one spec; its messages name no verb.
- **The MCP**: `MOTION_MANIFEST_SECTIONS` lists the sections of version 2 (it lacks the fields of steps 3/8 and 4/8
  today, and names `verbs` and `defaults` [Doc: `packages/mcp/src/lib/loaders/motion.ts`]); a test reads the keys of
  the bundled manifest and fails when the list and the file differ, so that it cannot lag again. The tools that read
  `domains.verbs` or `spec.*Verbs` are found by search at the task and updated; `bundled/doc-src` and
  `bundled/motion-manifest.json` are regenerated last.
- Dated 2026-12-07: `domains.refusedVerbs`, `domains.lengthUnits` and `constraints.lengthVisualFields` are transitional, kept by step 5 until version 2 replaces them; `lengthUnits` goes to `constraints` in version 2, beside `lengthVisualFields`, which it qualifies.

---

## 6. Files

| Module (`packages/motion/src` unless said)                                                                                                                           | Change                                             | Sub-step |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | -------- |
| `index.ts`, `attach.ts`, `feature-loader.ts`, `engine-entry.ts`, `legacy-claims.ts`                                                                                  | The engine in the main entry (§3.1)                | 5a (A)   |
| `built-in-triggers.ts`, `trigger.ts`, `html-attributes.ts`, `connect.ts`                                                                                             | The tables gain each trigger, with its task        | 5a       |
| `triggers/focus.ts` (new), `state-entry.ts`                                                                                                                          | §3.2                                               | 5a       |
| `attachment.ts`, cut first (below)                                                                                                                                   | The binders                                        | 5a       |
| `triggers/pointer.ts`, `triggers/loop.ts` (new), `driver-entry.ts`, `claims/drive.ts`, `claims/types.ts`                                                             | §3.7, §3.8                                         | 5a       |
| `viewport.ts`                                                                                                                                                        | Observers per set of options (§3.6)                | 5a       |
| `target.ts` (new), `stagger.ts`                                                                                                                                      | §3.10                                              | 5a       |
| `layout.ts`, `layout/types.ts`                                                                                                                                       | `trackLayout` takes `{ timing, interrupt }` (§3.9) | 5a       |
| `presets.ts`                                                                                                                                                         | `spin` (5a); the ten (5c)                          | 5a, 5c   |
| `packages/ui-react`: `Motion.tsx`, `useMotion.ts`, `Presence.tsx`                                                                                                    | §3.11, §3.1                                        | 5a       |
| `packages/ui-angular/src/lib/motion/motion.ts`; `packages/ui-svelte/src/lib/motion/motion.*`                                                                         | §4.2, §4.3                                         | 5b       |
| `played-motion.ts` (new); `packages/tailwind/.../motion-name.ts`                                                                                                     | §4.6                                               | 5b       |
| `reservations.ts` (new)                                                                                                                                              | §5.3                                               | 5c       |
| `sequence.ts`, `scope-entry.ts`, `manifest*.ts`; `packages/mcp`                                                                                                      | §5.2, §5.5                                         | 5c       |
| `packages/core/src/lib/dom`: `snackbar`, `badge`, `circular-progress`, `menu-motion`, the ten reservers                                                              | §5.3, §5.4                                         | 5c       |
| `attachment.ts`, `attach.ts`, `definition-store.ts`, `trigger.ts`; the modules with a call at their top level; `package.json`, `vite.config.mts`, the weight scripts | §3.1.1                                             | T        |

**`attachment.ts` is cut before the binders are added**, as `claims.ts` was before the split per axis (the step 4/8
spec, §2.1): it is 1,506 lines today and would take seven binders more [Doc: `wc`]. As a pure move, proved by unedited
tests: `attachment.ts` keeps `bindAttachment` and the slots; `binders/event.ts`, `binders/state.ts`, `binders/driver.ts`
take the three contract binders; the new ones are files of `binders/` (`change`, `in-view`, `app-states`, `layout`,
`loop`). A line cap per file is a script test, as R3 was.

---

## 7. Acceptance

The conventions of the step 3/8 and 4/8 specs hold: real pointer and keyboard events; values read with
`getComputedStyle`; `expectNoJump` against a twin for a discontinuity; no test depends on real time (a play is paused
and sought, or the scale is 4); a timing is proved by the oracle, never by a twin; browser files run one at a time. "3"
is Chromium, Firefox and WebKit. A test replaces with a double only what is outside the repository (`AGENTS.md`).

### 7.1 Unit (node)

| #   | Subject                 | Assertions                                                                                                                                                          | File                              | Sub-step |
| --- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | -------- |
| U1  | The tables              | Each built-in trigger has its facts, its HTML options and its reserved name; no name is in one table and not the others.                                            | `trigger.spec.ts`                 | 5a       |
| U2  | `eventOf`               | Fires on false to true only; the first `set` fires nothing; stopping stops the state's watch.                                                                       | `binders/event-of.spec.ts`        | 5a       |
| U3  | The HTML reading        | Each attribute of §3.2 to §3.10 gives the description of the model's §5.5; a boolean, a selector that matches nothing and an undeclared option are reported.        | `html-attributes.spec.ts`         | 5a       |
| U4  | The cascade's group     | Same scope, trigger and phase in one task are one group; a different trigger, phase or scope is another; the delay is rank times the element's own step, capped.    | `stagger.spec.ts`                 | 5a       |
| U5  | The loop's type         | `loop: 'spin'` and `{ motion }` alone do not compile; `paused` and `essential` do (type tests).                                                                     | `attach.types.spec.ts`            | 5a       |
| U6  | The reservation         | A motion that writes a reserved channel is refused, a shorthand naming its channels; `presence` and `layout` apart; the owner's attachment passes; `release` frees. | `reservations.spec.ts`            | 5c       |
| U7  | The manifest            | Version 2 validates the ten presets and each example of the docs; it has none of the removed keys; a spec with a `verb` is refused with its path.                   | `manifest.spec.ts`                | 5c       |
| U8  | The MCP's sections      | The list equals the keys of the bundled manifest.                                                                                                                   | `packages/mcp`, its loader's spec | 5c       |
| R1  | The cut of `attachment` | `attach.browser.spec.ts`, `attach-play`, `attachment-states` and `triggers/*` pass, unedited; the line caps hold.                                                   | those files; a script test        | 5a       |

Dated 2026-12-07 (the pause ruling): U5 is reversed. `loop: 'spin'` and `{ motion }` compile and attach; `{ motion, paused }` is the object form, and `essential` is not typed.

### 7.2 Browser, three engines

| #   | Case                                                                                                                                                                                                    | Expected                                                                                                        | File                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| E1  | (If question 1 is yes) an element attached in a click handler, on a page that imported the main entry only                                                                                              | Its entry plays in that task; no request for an engine chunk is made.                                           | `attach.browser.spec.ts`                  |
| F1  | Tab to a link with `focus`; click it with a mouse                                                                                                                                                       | The keyboard holds the frame; the mouse click does not (`:focus-visible`).                                      | `triggers/focus.browser.spec.ts`          |
| F2  | `within`, focus moving between two children                                                                                                                                                             | The frame is held throughout: no return starts between the two.                                                 | same                                      |
| F3  | `hover`, `focus` and `press` on `scale`, started in each order                                                                                                                                          | The top is always press, then focus, then hover; each release returns to the next, with no jump.                | same                                      |
| S1  | `state={['a', 'b']}` then `['b', 'a']`, both writing `x`                                                                                                                                                | The later name shows; the swap animates from the value shown, with no jump.                                     | `triggers/app-states.browser.spec.ts`     |
| S2  | A state on `x` and a hover on `y`                                                                                                                                                                       | Side by side (the split); releasing the state leaves the hover untouched.                                       | same                                      |
| S3  | A state removed while an entry plays                                                                                                                                                                    | The entry ends at rest; nothing of the state is left.                                                           | same                                      |
| S4  | HTML: `data-motion-state` changed by the page; an element with no `data-motion-state-*`                                                                                                                 | The first follows the new sense; the second keeps the old replay (until 5c).                                    | `connect-triggers.browser.spec.ts`        |
| H1  | `hover: { hold: false }` with `shake`: enter, leave half-way, enter again                                                                                                                               | Plays once per enter, ends at rest, nothing plays at leave; an element hovered at attach plays nothing.         | `triggers/states.browser.spec.ts`         |
| C1  | `change`: the first value; a change; a change during the play, for each `interrupt`                                                                                                                     | Nothing; one play; a restart from the first keyframe, or a continuation from the value shown, with no jump.     | `triggers/change.browser.spec.ts`         |
| C2  | `play({ trigger: 'change' })`, then `reverse()` at half-way                                                                                                                                             | Replays; reversed, it ends on its first keyframe (ruling 22).                                                   | same                                      |
| C3  | An update with the same `watch` and a new inline spec of equal content                                                                                                                                  | Nothing plays and nothing is attached again.                                                                    | same                                      |
| V1  | `inView` below the fold; scrolled in; out; in again, for `once` true and false                                                                                                                          | The first keyframe is held unseen, and `element.style` is empty; it plays once, or at each entry.               | `triggers/in-view.browser.spec.ts`        |
| V2  | In view at attach, by default and with `playWhenVisible: false` (amended 2026-12-05)                                                                                                                    | Held in the call of `attach`, then one play; or at rest and nothing held.                                       | same                                      |
| V3  | `root`, `margin`, `amount: 0.5`                                                                                                                                                                         | Plays when half of the box is inside the root's margin, and not before.                                         | same                                      |
| V4  | Reduced motion; no `IntersectionObserver`                                                                                                                                                               | At rest, nothing held, in both.                                                                                 | same                                      |
| P1  | The pointer at 0 %, 50 % and 100 % of the area, for each axis and each kind of area                                                                                                                     | The motion is at that progress; outside the area it stays.                                                      | `triggers/pointer.browser.spec.ts`        |
| P2  | A hover on the same channel as a pointer driver, then released                                                                                                                                          | The hover covers; the return follows the driver live, with no jump.                                             | same                                      |
| P3  | A pointer driver before the first move, and after the pointer has left (added 2026-12-05)                                                                                                               | The element has its own style and no animation; after the leave the progress stays.                             | same (5b)                                 |
| L1  | A loop of `spin`: at a quarter of its period; `paused` set and unset                                                                                                                                    | 90°, by the oracle; it stops where it is and goes on from there.                                                | `triggers/loop.browser.spec.ts`           |
| L2  | Out of view; the tab hidden; reduced motion; a scale of 0; a scale of 4                                                                                                                                 | It rests in the first two; it shows nothing in the next two; its period is four times longer.                   | same                                      |
| L3  | A loop with neither `paused` nor `essential`, from HTML                                                                                                                                                 | Not attached; one report in development; no throw in either build.                                              | same                                      |
| L4  | A loop whose opacity flashes four times a second                                                                                                                                                        | One report.                                                                                                     | same                                      |
| Y1  | `layout` on three items, one removed with `presence`; `layout: { watch }` with a width that changes                                                                                                     | The neighbours fly; the element flies when `watch` changes and not before.                                      | `triggers/layout.browser.spec.ts`         |
| Y2  | Two elements with one `shared`, one leaving and one entering                                                                                                                                            | The entering one starts from the other's box.                                                                   | same                                      |
| Y3  | `layout` with the old `reflow` on one element                                                                                                                                                           | One flight; the legacy one is refused and reported.                                                             | `coexistence.browser.spec.ts`             |
| Y4  | On a cold page, an element with `layout` attached, and nothing else (added 2026-12-05)                                                                                                                  | The layout entry loads with no change of a box and no other call; a change made once it has flies.              | `layout-loader.cold.browser.spec.ts` (5b) |
| T1  | Five items with `stagger` entering in one task, two of them with another motion; then leaving                                                                                                           | One cascade by visual rank, each on its own step; the exit is another cascade.                                  | `target.browser.spec.ts`                  |
| T2  | `split: 'words'` with `inView`, and a `hover` on the same element                                                                                                                                       | The words play in cascade at `tight`; the hover moves the element whole.                                        | same                                      |
| T3  | The `text` entry failing to load                                                                                                                                                                        | The element plays whole; one report.                                                                            | `split-load-failure.browser.spec.ts`      |
| B1  | `md:motion-enter-[fade]` on an element with `presence="rise"`, at each side of the breakpoint; `motion-hover-none`                                                                                      | `rise` below, `fade` above; the hover holds nothing.                                                            | `played-motion.browser.spec.ts` (5b)      |
| N1  | A trigger on a reserved channel, on a free channel, a presence on a reserved presence, a layout on a reserved layout; the owner's own trigger; a CSS variable that names a motion on a reserved channel | Refused whole with the owner named; plays; refused; refused; plays; the bound motion plays.                     | `reservation.browser.spec.ts` (5c)        |
| N2  | The snackbar: open, close, reopen at 40 % of the close, reduced, destroyed                                                                                                                              | Its browser spec passes with its expectations unchanged; `getAnimations()` is empty after `destroy`.            | `core`: `snackbar.browser.spec.ts` (5c)   |
| N3  | The circular progress and the menu on the shorthands                                                                                                                                                    | Their browser specs pass with the same computed transforms, read as a matrix; the spinner starts at 12 o'clock. | `core`: their browser specs (5c)          |
| X1  | The old names, after 5c                                                                                                                                                                                 | No export of the main entry or of an adapter has a name of §5.2's table (a script test over the built `.d.ts`). | `scripts/*.test.mjs` (5c)                 |
| K1  | A trigger whose `watch` throws at its start, beside a `hover`: at `attach`, at an `update`, with a stop that throws at `detach`; then twenty updates of equal content (added 2026-12-05)                | No call throws; the `hover` holds; one report in development, none in production; `watch` ran once.             | `attach.browser.spec.ts` (5b)             |
| X2  | `reverse()` on the handle of each of `presence`, `change`, `inView` and a sequence's step                                                                                                               | Each ends on its first keyframe.                                                                                | each trigger's file (5c)                  |

Dated 2026-12-07 (the pause ruling): L3 is reversed. A loop with no `paused`, from HTML, is attached and plays, and reports nothing; `data-motion-loop-paused` holds it as before.

Dated 2026-12-08: a step releases (§5.2), so its reversed play reaches its first keyframe and is then released to rest; only `keep` holds a first keyframe (the model, §3.6).

**The parity table** (gate 2/3). One scenario per row, written once in words, and one test per adapter that carries
its id in its name; a script test fails when a cell has no test.

| Id  | Scenario                                                                   | React | Angular | Svelte | HTML |
| --- | -------------------------------------------------------------------------- | ----- | ------- | ------ | ---- |
| A1  | Each of the eleven triggers attaches, and detaches with the element        | ✓     | ✓       | ✓      | ✓    |
| A2  | An input that changes updates in place: a held hover survives it           | ✓     | ✓       | ✓      | ✓    |
| A3  | An element removed plays its exit before it leaves; coming back cancels it | ✓     | ✓       | ✓      | ✓    |
| A4  | `present` with `hidden`: hidden on the server, shown with its entry        | ✓     | ✓       | ✓      | ✓    |
| A5  | Hydrated content plays no entry; an element inserted later plays it        | ✓     | ✓       | ✓      | ✓    |
| A6  | The first element shown by a click plays its entry                         | ✓     | ✓       | ✓      | ✓    |
| A7  | `watch`, `paused` and `state` change alone, with no new attachment         | ✓     | ✓       | ✓      | ✓    |
| A8  | The start and end events reach the adapter's own listener, once            | ✓     | ✓ ¹     | ✓      | ✓    |
| A9  | The controls: `play({ trigger })` and `binding(trigger)`                   | ✓     | ✓       | ✓      | ✓    |
| A10 | On a Udixio component: the host carries the state, the root the pixels     | ✓     | ✓       | ✓      | —    |
| A11 | A trigger that fails to start throws nothing; the others play (§4.1)       | ✓     | ✓       | ✓      | ✓    |

¹ Angular: `(udxMotionStart)` and `(udxMotionEnd)` are called for every transition of an element that stays, and not for
the exit of an element that an `@if` removes: Angular destroys the directive before that exit plays, and an output
cannot emit after it. The element's own `motion-start` and `motion-end`, read with `addEventListener`, carry that exit
(A3 reads them there). This is a recorded mismatch between the syntaxes (§4.2).

A10 has no difference between the syntaxes (ruled on 2026-12-05): in the three adapters the host of a component that
leaves through `present` has `hidden` from the start of its exit, stays displayed and `inert` while the exit plays on
its root, and is `display: none` once it has ended. In Svelte the root is the host, and the same three facts are read
on it.

The unit tests of an adapter run in its own runner (Vitest for React and Svelte, Jest for Angular [Doc: the step 4/8
report, "The adapters"]); the scenarios that need a real engine are its `*.integration.spec` files, which exist in the
three [Doc: `ls`].

### 7.3 Types

`tsc` on the spec projects of motion and of the three adapters, and `svelte-check`, add no error. The type tests: U5;
no own prop of `Motion` hides a component's prop (§3.11); `Attached` refuses an unknown key at the top.

### 7.4 Docs

| #   | Check                                                                                                                                  | Sub-step |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| D1  | Each page of §8 has its four readings, and its preview plays in each (`pages.browser.test.mjs`, by example name, never by position).   | each     |
| D2  | The fixture page of the sub-step: every figure plays, replays, and says its reduced sentence (`motion-step5.browser.test.mjs`).        | each     |
| D3  | No page holds "Arrives with step 5/8" or "React and HTML for now" (a node test).                                                       | 5b       |
| D4  | The greps of the model's §7.3 return only the allowed lines (a node test over `apps/doc/src`, the READMEs and the MCP's bundled copy). | 5c       |
| D5  | `motion-api.mjs --check`, `docgen:check` and the built-site test pass.                                                                 | each     |
| D6  | Each page changed is looked at in a browser at 1280 px and 375 px, light and dark, and with reduced motion (`AGENTS.md`).              | each     |

### 7.5 The measures, reported and not judged

The weight of every entry and of the two reference pages (`scripts/page-weight.mjs`), before and after each sub-step;
after 5c, the main entry against the sum of `core` and `engine` of today, with what left explained. The compositor
cases K1 to K6 are run again after 5c, since the loops and three controllers change the property they animate. No
figure gates anything (the model, §3.9).

Dated 2026-12-07 (the plan of 5c, D2 and D3; the maintainer delegated the choice): every line of an entry is a bundle. `engine` is bundled as `core` is, and `states`, `drivers`, `axis-split`, `continuous` and `scope` are their entry bundled with the files the core loads left out, what a bundled page adds; none is a sum of files gzipped one by one, which grew with the number of files when the build began to write one file per module (§3.1.1 D). The plain page's requests and bytes are given apart, not beside a bundle. The `engine` and `continuous` lines go with their entries; the engine is then read on the `attach` scenario of §7.6's M1, and "the main entry against the sum of `core` and `engine` of today" is read as the main entry against the `core` of the base of 5c, which has held the engine since 5a.

### 7.6 Tree-shaking (added 2026-12-06; §3.1.1, group T)

"Engine" below is these six modules: `attach`, `attachment`, `triggers/presence`, `binders/change`,
`binders/in-view`, `binders/layout`. A module is "kept" by a bundle when some of its code is in the output, as the
bundler itself reports it; no test of this section reads a byte count.

**Browser, three engines.** Each file is its own page, and its static imports from `src` are the one module named;
anything else is imported in the test, after the step it follows. The setup files import nothing from `src`.

| #   | Case                                                                                                                                                          | Expected                                                                                                                                        | File                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| T1  | Only `./attach.js` is imported. An element is attached with `presence`, `change`, `inView` and `layout`, each with an inline motion                           | In the statement after `attach`, with no `await` before it, `binding(name)` is defined for `presence`, `change`, `in-view` and `layout`.        | `attach.alone.browser.spec.ts`  |
| T2  | Same page. An element attached present with an entry (E1's element)                                                                                           | Its entry animation exists in the task of the `attach`, as E1 expects it.                                                                       | same                            |
| T3  | An element is attached with `change: 'late'`, then `./define-motion.js` is imported and `defineMotion('late', …)` is called                                   | `binding('change')` is undefined before the definition and defined in the statement after it.                                                   | same                            |
| T4  | An element is attached with `triggers: { late: … }`, then `defineTrigger('late', …)` is called                                                                | Its binding is defined in the statement after the definition.                                                                                   | same                            |
| T5  | `onMotionDefined(listener)` is called first; then an element is attached with `change: 'later'`; then `later` is defined. The same with `onTriggerDefined`    | Inside the listener, the binding of the waiting trigger is already defined: the engine's retry ran before the page's listener.                  | same                            |
| T6  | An element is attached with `loop` (pausable) before the `drivers` entry; then `./driver-entry.js` is imported                                                | Its binding is defined once the import resolves, and the attachment has taken its kind (the record's function was called).                      | same                            |
| T7  | Only `./connect.js` is imported. `connectMotion()` on markup that carries `data-motion-presence`, then a starting attribute that names a motion defined after | The element has its attachment once the `attributes` entry has landed; the late motion binds in the statement after its definition.             | `connect.alone.browser.spec.ts` |
| R2  | The existing suites                                                                                                                                           | `attach.browser.spec.ts`, `attach-play`, `attachment-states`, `triggers/*`, the kinds and legacy-claims specs and the unit suite pass unedited. | those files                     |

In R2, a test that calls `onBuiltInBound` or `onBuiltInReleased` itself [Doc: `attach.browser.spec.ts`] is rewritten
against the record, with the same expectation, and the report lists it.

**The built package, in node** (`scripts/tree-shake.test.mjs`, run after the build, with the other tests of `dist/`).
Each scenario is one module that imports from `@udixio/motion`, bundled from `dist/` by rollup, rolldown, webpack and
esbuild. The bundlers read `sideEffects` from `packages/motion/package.json` themselves: the test gives them no flag.

| #   | Scenario                                                                            | Expected, in each of the four bundlers                                                                                                                                       |
| --- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | `import '@udixio/motion'`                                                           | No engine module, `connect`, `bind` or `define-motion` is kept. `axis-split-request` and `definition-store` are kept (ruling 23; with `sideEffects: false` this line fails). |
| S2  | `import { RUNTIME_KEY }`, `{ resolveCurve }`, `{ isMotionDevelopment }`, each       | As S1.                                                                                                                                                                       |
| S3  | `import { defineMotion }`                                                           | `define-motion` is kept; no engine module, `connect` or `bind` is.                                                                                                           |
| S4  | `import { attach }`                                                                 | The six engine modules are kept. No lazy entry (`state-entry`, `driver-entry`, `attributes-entry`, `axis-split-entry`, `layout`, `text-entry`) is in the first chunk.        |
| S5  | `import { attach, defineMotion }`, served to a browser (rolldown, webpack, esbuild) | The page of T1, T3 and T5 passes on the bundle; defining a motion whose `timingBy` names `x` makes one request for the axis-split chunk.                                     |
| S6  | The same five, from `dist/development/`                                             | The same.                                                                                                                                                                    |

**Amended 2026-12-07, with the plan of group T (its review, C1); replaced the same day by the paragraph after it.** In webpack, S1 to S3 are read on the files the entry loads at once, not on every file of the bundle. Webpack writes the chunk of every `import()` it finds in a module it keeps, called or not: a bare import keeps `feature-loader` for ruling 23, so webpack writes the lazy entries, and the engine that `state-entry` and `driver-entry` reach, as files that no page asks for. What §3.1.1 protects is what a page loads, and that reading holds in the four bundlers; rollup, rolldown and esbuild drop the unused loaders and are read on every file as well. S4 already reads the first chunk. Untangling the loaders so that webpack writes none of those files (the axis-split chunk reaches `layout-loader`, whose chunk reaches `define-motion` and `feature-loader` again) was weighed and not taken: three loaders moved for files that are never requested.

**Amended 2026-12-07, with the ruling on the findings of the tests (plan of group T, Task 8b); it replaces the paragraph above.** The axis-split entry's loader has a module of its own (§3.1.1 E), so the floor reaches no other loader, and S1 to S3 are read as follows. What must be kept (`axis-split-loader`, `axis-split-request`, `definition-store`; `define-motion` in S3) is read on the files the entry loads at once, in the four bundlers. What must not be kept, to which `feature-loader` is added, is read on every file of the bundle in rollup and in webpack: webpack no longer writes a file that holds the engine. In rolldown it is read on the files a page can come to load, those the entry reaches through static and dynamic imports: rolldown writes, for an `import()` found in a module it dropped, files that no file of the bundle imports, and a page cannot ask for them. In esbuild it does not hold (§3.1.1 E): the test asserts what must be kept, and keeps the other assertions in a test marked as a to-do, which is run and reported and does not fail the run, so that the limit is seen at each run and its end is seen the day it comes. For a bare import, webpack and rolldown still write the `layout` chunk, which the axis-split chunk's `layout-loader` names; it holds no engine module and nothing asks for it. S4 and S5 are read as written, in the four bundlers. In S5 the page lets its clock move between its mark and the definition, since an engine whose clock moves in steps gives a request made in the step of the mark the time of the mark; the comparison stays strict.

**The source and the package, in node.**

| #   | Subject                 | Assertions                                                                                                                                                                                                                                                                                                                                                                               | File                               |
| --- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| G1  | The top level of `src`  | Each module that is not a spec is parsed. Outside the list of `sideEffects`, a top-level statement is an import, an export, a declaration, or a variable whose value is a literal, a function, a class, an object or array of those, a name, `new Map`, `Set`, `WeakMap` or `WeakSet` with no argument, or a call marked `/* @__PURE__ */`. Anything else fails, with its file and line. | `scripts/side-effects.test.mjs`    |
| G2  | The list                | Each module of the list has a top-level statement that G1 would refuse (the list holds nothing it need not); each has its four paths (`src`, `dist` in both formats, `dist/development`), and each path exists after the build.                                                                                                                                                          | same                               |
| P1  | The export map          | Each target of `exports` and of `publishConfig.exports` exists after the build; no file of `dist/` has a hash in its name; `./animate` resolves to `animate-entry`.                                                                                                                                                                                                                      | `scripts/package-exports.test.mjs` |
| P2  | The other packages      | No import specifier of `@udixio/motion` changes in `packages/*` or `apps/doc` (the diff shows none); the unit suites of the core and of the three adapters pass; the doc site builds and its motion specs pass, unedited.                                                                                                                                                                | the gate's run                     |
| P3  | A page with no bundler  | `plain-page.test.mjs` passes with its import map unedited.                                                                                                                                                                                                                                                                                                                               | `scripts/plain-page.test.mjs`      |
| M1  | The measures, not gates | The seven scenarios of the research (bare, `RUNTIME_KEY`, `resolveCurve`, `defineMotion`, `attach`, `motion`, `connectMotion`) in gzip per bundler, before and after, and the plain page's requests and bytes, before and after, go into the report and `size-report.json`.                                                                                                              | `scripts/size-report.mjs`          |

---

## 8. Doc impact

Written with the code, in the task that changes the behaviour (`AGENTS.md`). Titles change here; slugs wait for 8/8.

| Page (`apps/doc/src/pages/motion`)                                                                               | Change                                                                                                                        | Sub-step |
| ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------- |
| `_emphasis` → titled "On change"                                                                                 | `change`, `watch`, `interrupt`, the replay from a control; "to leave it there, use a state"                                   | 5a, 5b   |
| `_reveal` → titled "In view"                                                                                     | `inView` and its options; content above the fold                                                                              | 5a, 5b   |
| `_hover-press` → "Hover, focus, press"                                                                           | `focus`, `within`, `hold: false`, the order of the three                                                                      | 5a, 5b   |
| A new page, "App states"                                                                                         | `states` and `state`, the order, a computed frame; when CSS is enough                                                         | 5a, 5b   |
| `_scrub` → titled "Scroll and pointer"                                                                           | `pointer` beside `scroll`                                                                                                     | 5a, 5b   |
| `_loop`                                                                                                          | The object form, `paused` or `essential`, `spin`                                                                              | 5a, 5b   |
| `_layout`, `_shared-elements`, `_lists`                                                                          | `layout` and `watch`; `shared` on the element; `stagger` on the element, the group of a cascade                               | 5a, 5b   |
| `_text`                                                                                                          | `split` on the element                                                                                                        | 5a, 5b   |
| `_per-breakpoint`                                                                                                | The variable per trigger, the utilities                                                                                       | 5b       |
| `_presence`, `_how-it-works`, `_choosing-an-api`, `_troubleshooting`, `_getting-started`, `_inspect`, `glossary` | The four readings complete (5b); one model, no verb, no kind; "Coming from Motion" (5c)                                       | 5b, 5c   |
| `_presets`                                                                                                       | Ten presets, each tile played by the trigger it is written for; the tiles of `grow`, `dip` and `trace` that are missing today | 5c       |
| `loading-and-weight`, `api`, `roadmap`                                                                           | The entries after the removal; the generated API; step 5/8 done                                                               | each, 5c |
| The components' pages (Snackbar, Badge, Menu, Progress)                                                          | Their "motion" notes, if a sentence names the mechanism                                                                       | 5c       |

Dated 2026-12-07 (the pause ruling): the `_loop` row no longer lists `essential`: the page shows the object form with `paused`, a bare motion, and `spin`.

- **Three fixture pages** under `fixtures/`, as `step4.astro` is [Doc: `ls`]: `step5-triggers` (5a: one figure per
  trigger of §3, each with its progress trace after a replay, which the maintainer liked, and one reduced-motion
  sentence per figure), `step5-adapters` (5b: one scenario of the parity table, the same card in the four readings side
  by side), `step5-components` (5c: the snackbar, the badge, the menu and the two progress indicators, in the three
  adapters, beside a recording of the production build to compare with).
- `limits` and the limits of `_layout` gain the WebKit handover offset of §3.9 (5b); `_reveal`, `_scrub` and `_layout`
  follow the amendments of §3.6, §3.7 and §3.9 (5b).
- `packages/motion/README.md`, `docs/motion/reduced-render.md`, `docs/component-authoring.md` (the reservation: R-rules
  for a controller) and the MCP's bundled copy follow each sub-step.
- The model is amended at each gate (§9.3), and the step's report is one file with a section per sub-step.

---

## 9. Order and gates

Tests are written with each task. Subagents run light checks and targeted tests; the orchestrator runs the heavy
suites in series after each group (`AGENTS.md`).

| Group | What                                                                                                                                               | Depends on | In parallel inside (disjoint files)                        |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------- |
| A     | (1) The engine in the main entry, if question 1 is yes (§3.1). (2) `attachment.ts` cut (§6). (3) The tables as one source (U1).                    | —          | (1) then (2); (3) beside                                   |
| B     | The states: `focus`, app `states`, `hold: false` (§3.2 to §3.4)                                                                                    | A          | Three tasks; `binders/state.ts` is edited by one at a time |
| C     | The events: `change` with `play({ trigger })`, `inView` (§3.5, §3.6)                                                                               | A          | Beside B and D                                             |
| D     | The drivers: the registry's period, `loop` and `spin`, `pointer` (§3.7, §3.8)                                                                      | A          | `claims/drive.ts` alone on `claims/`                       |
| E     | The layout and `shared`; the target (`stagger`, `split`) (§3.9, §3.10)                                                                             | C          | Two tasks                                                  |
| F     | HTML and React for each trigger (with its group); the pages of 5a; `step5-triggers`                                                                | B to E     |                                                            |
| —     | **Gate 1/3**                                                                                                                                       | F          |                                                            |
| G     | Angular (§4.2); Svelte (§4.3); per breakpoint and Tailwind (§4.6)                                                                                  | gate 1/3   | Three tasks, three packages                                |
| H     | The parity table and its script; the pages of 5b; `step5-adapters`                                                                                 | G          |                                                            |
| —     | **Gate 2/3**                                                                                                                                       | H          |                                                            |
| T     | The main entry can be tree-shaken (§3.1.1; added 2026-12-06): A, then B, then C and D together, each with its tests of §7.6                        | gate 2/3   | A alone on `attachment.ts` and the two stores; B by module |
| I     | The docs and examples off the old writing; the tests carried over, with their tables (§5.1, 1 and 2)                                               | gate 2/3   | By page and by spec file                                   |
| J     | The adapters, then the core, lose the old model; sequences on the registry; `inspect` (§5.2)                                                       | I          | The three adapters in parallel; the core alone             |
| K     | The reservation (§5.3); the snackbar, the badge, the shorthands (§5.4); the manifest and the MCP (§5.5); the presets; `step5-components`; K1 to K6 | J          | The components in parallel once the reservation is merged  |
| —     | **Gate 3/3**                                                                                                                                       | K          |                                                            |

- **Group T has no gate of its own**: it is verified by §7.6 on one commit, before group J removes anything, so that
  what 5c measures is measured on the build 5c ships. Its part A is reviewed (it carries logic).
- **Reviews** go to what carries logic or an interface: A (1), each binder, `claims/drive.ts`, `target.ts`, the two
  adapters, the reservation, the snackbar, and J's core removal. The mechanical tasks are covered by the final review
  of each sub-step.
- **The step 3/8 and 4/8 tests that change their expectation are named**: none in 5a and 5b (R1); in 5c, the tests of
  the "two sources" report are deleted with it, `reserve.browser.spec.ts` and `reserved-kinds.browser.spec.ts` are
  rewritten for channels, and `attach.cold`, `coexistence.cold` and the engine's loader tests go with the loader.

Dated 2026-12-07 (the plan of 5c, D4 and D11): inside J and K the order follows what compiles. The badge and the ten presets move in group J, before the old entry points and the types go, since they call them; `slots.ts`, the kinds a component reserves and the "two sources" report stay through J and go in K with the reservation. The fixture `step5-components` is written in group I, so that the components are read before any of them changes.

**How a gate runs**, from what broke at step 4/8 [Doc: the report, "Gate 2/2" and groups C to E]:

1. **A gate runs on one commit, and nothing is merged while it runs.** Its SHA heads the report section.
2. **In parts, never as one script**: builds; then each package's unit suite; then each browser file, one engine at a
   time; then the doc suites, one file and one engine at a time, on a site built once. The full run of step 4/8 was
   killed for lack of memory in the doc suites.
3. **The figures are written into the report as each part ends**, with the command. The logs of groups C and D of step
   4/8 were lost with their session.
4. **A fix made during a gate is followed by a logged re-run of the file it fixes, in the three engines**, before the
   gate is called green. Three fixes of gate 2/2 have no such run.
5. **A test that fails under load and passes alone is not re-run until green**: it gets a cause, or a written retry
   rule in its file, before the gate (the cases of step 4/8: `attach.cold`, which was a real race; K4; the "Interrupt
   at 40 %" thresholds; the root page's "plays by itself"; the mini-player in WebKit).
6. **Disk and memory**: no `pnpm install` in a worktree; one dev server or one build at a time; worktrees removed when
   merged; `docgen` only where the packages are built (a fresh worktree drops props [Doc: the report, group G]).
7. **Each gate ends with a look** in a browser, by the orchestrator first and then by the maintainer, at the fixture
   page of the sub-step (D6).

---

## 10. Questions for the maintainer

**Answered by the maintainer on 2026-12-03: "ok" to the six recommendations.** Each question keeps its text, and its
answer follows it. No default is left open.

1. **Load the engine with the main entry now, at the start of the step, instead of at its end?** (§3.1.) Today the
   engine is a second file loaded on first use, and that is why "the first thing shown after a click had no entry"
   needed a fix at step 4/8. If it is loaded with the main entry from the first task, that whole family of cases
   disappears before the seven triggers and the two adapters are written. **Recommended: yes.** Cost: the main entry
   weighs about 22 kB gzipped more during the step, for pages that only use the old writing; nothing is published, so
   nobody pays it but our own docs. If no: it happens at the end as planned, and Angular and Svelte get a temporary
   request for the engine.
   **Answer (2026-12-03): yes.** The engine is loaded with the main entry by the first task of 5a; the "if no" branches
   of §3.1 and §4.4 are not built.
2. **When someone puts their own motion on one of our components and it touches something the component animates
   itself, what happens?** (§5.3.) Example: a hover that scales a Snackbar, which already scales when it opens.
   **Recommended: their motion is ignored whole**, with a console message that names the component and the property;
   a motion that touches something else (a hover that lifts it) plays. The other choice plays the half that does not
   collide, which is more permissive and harder to understand. Cost of the recommendation: none in code; some motions
   that "half worked" by luck stop.
   **Answer (2026-12-03): as recommended.** An author's motion that touches a property the component owns is ignored
   whole, with a message that names the component and the property.
3. **Engine and mechanism of what this step replaces** (`AGENTS.md` asks). All on WAAPI through the registry, all
   plain tweens, no anime.js, no layout/FLIP: the loop (infinite iterations, paused out of view as today); "in view"
   and "on change" (were the old player); the snackbar and the badge (the presence trigger, same springs, reduced
   motion still instant); the circular progress and the menu (same motion, written with `rotate` and `scale` instead
   of a `transform` string). The layout engine is not touched. **Recommended: yes to all five.** Cost: each is
   compared with production at gate 3/3. If no for one: it keeps its mechanism of today and its row leaves the step.
   **Answer (2026-12-03): yes to all five.** Every replaced mechanism is on WAAPI through the registry, as a plain
   tween; no anime.js; the layout engine is not touched.
4. **A loop written without "paused" or "essential" is ignored and reported, instead of throwing in development?**
   (§3.8.) The model said "throws"; since then the rule everywhere is that a motion on a page never throws.
   **Recommended: ignored and reported.** Cost: a forgotten `paused` is a console line, not a red screen.
   **Answer (2026-12-03): as recommended.** Such a loop is not attached and is reported once in development; it never
   throws.

   Dated 2026-12-07 (the pause ruling): the case no longer exists. `essential` is removed, and a loop with no `paused` attaches and plays, so nothing is reported and nothing is ignored.

5. **Three gates, so three looks from you?** (§2.) Gate 1/3 is the one with new things to see (seven triggers, about
   fifteen minutes on one page). Gate 2/3 is syntax: it can be accepted on the parity table without you. Gate 3/3 is
   your components against production. **Recommended: you look at 1/3 and 3/3; 2/3 is accepted on its tests, with the
   page ready if you want it.** Cost of looking at all three: one more session; of one look at the end: what step 4/8
   showed.
   **Answer (2026-12-03): as recommended.** The maintainer looks at gates 1/3 and 3/3; gate 2/3 is accepted on its
   tests, with its page ready.
6. **An entry replayed on server-rendered content (`enterOnAttach: true` with the first frame rendered by the
   server): in this step or later?** It needs each adapter to render a style on the server. **Recommended: later, with
   step 6/8.** Cost: until then such an entry is not played and development says so; nothing of today regresses.
   **Answer (2026-12-03): later.** It is deferred to step 6/8.

**Accepted by the maintainer on 2026-12-05, after gate 1/3** (the four questions of the report's section 14):

1. The pointer before its first move: the element keeps its own style (§3.7).
2. The layout engine: asked for as soon as an element with a `layout` trigger is attached (§3.9).
3. The WebKit handover offset of a layout flight: a known limit, documented; the layout engine is not touched (§3.9).
4. `inView`: an element in view when it is attached plays, with an option to opt out, `playWhenVisible: false` (§3.6;
   §1.3, deviation 10).

For his information, with no answer needed:

- `state` has two senses until 5c (§3.3): the new one where the element has `states`.
- The docs gain one page, "App states", and three pages change title, not address.
- `SequenceSpec.verb` is the last "verb" after this step; it is step 6/8's.
- A component's own `animateStyle` is never refused by a reservation, and neither is an author's (§5.3).

---

## 11. Decisions of this spec, in one list

- **Three sub-steps, three gates**: every trigger (core, HTML, React); the Angular and Svelte adapters; the old model
  goes. Nothing old is removed before 5c, and 5c adds no trigger.
- **The engine** joins the main entry at the first task of 5a, at the start of the step (question 1, answered yes on
  2026-12-03), and the pending attachments, the loader and React's request go.
- **The main entry can be tree-shaken** (2026-12-06; §3.1.1): the engine is reached by the imports of `attach`, never
  loaded for an effect. Its four binders are a table; the retry of the waiting triggers subscribes on the first wait
  and still runs before every other listener; the kinds follow the record. No call at a top level outside an entry;
  `sideEffects` is a list; the build keeps one file per module, with every public specifier unchanged. Ruling 23's
  listener stays in the main entry. `attach` binds in its call, with no step before it.
- **`attachment.ts`** is cut by binder, as a pure move, before a binder is added; the facts of the built-in triggers
  are tables, and no binder names a trigger in a branch.
- **`focus`** is a state on `:focus-visible`, level 6, in the `states` entry. **App states** are holds at level 4
  ordered by their index in `state`, named `state-<name>`. **`hold: false`** is the event form of a state, made by one
  pure function.
- **`change`** fires on a live `watch` that attaches nothing again; `Attachment.play({ trigger })` replays.
  **`inView`** holds the first keyframe out of view by a hold, never inline, and plays content that is in view when it
  is attached, unless `playWhenVisible: false` (amended 2026-12-05; it left that content at rest).
- **`pointer`** is a driver with no timeline, which drives nothing before its first progress (2026-12-05). **`loop`** is the time driver: the registry's `drive` takes a period,
  and the loop is a binder of its own that keeps today's guards; a loop that is neither pausable nor essential is
  ignored (not attached), reported once in development, and never throws (question 4, answered). **`spin`** arrives with it.
  Dated 2026-12-07 (the pause ruling): this is reversed. A loop with no `paused` is attached and plays; `essential` is removed, so no loop is ignored or reported for it.
- **The layout** keeps its engine and takes `{ timing, interrupt }`; `watch` flushes it; its entry is asked for at the
  first attach of a `layout` trigger, and its WebKit handover offset is a documented limit (2026-12-05). **`stagger`, `split` and
  `shared`** are the element's; one module says where a play goes.
- **Angular** is one directive whose selector is the trigger inputs; **Svelte** is `motion(what, live?)` and
  `transition:presence`; both make one `attach` and hold no rule. Parity is a table with a test per cell.
- **Per breakpoint**: one variable per trigger, read at each play by one function.
- **A reservation** names channels, a presence and a layout, and is an object; an author's trigger that touches it is
  refused whole, with a message that names the component and the property (question 2, answered); a manual play is
  never refused; the "two sources" report goes.
- **The snackbar** is a motion and the presence trigger, with its two springs in `timingBy` and `reduced: 'end'`; the
  **badge** leaves `motion()`; three controllers write the shorthands.
- **Sequences** play their steps through the registry in 5c, surface unchanged; their `verb` waits for step 6/8.
- **The old tests** are deleted only against a table that maps each to a new test or to a removed behaviour.
- **The manifest** is version 2, and the MCP's sections are tested against it.
- **Engine and mechanism of what is replaced** (question 3, answered yes to all five): everything this step replaces
  plays on WAAPI through the registry, as a plain tween, with no anime.js; the layout engine is untouched.
- **A gate** runs on one commit, in parts, with its figures written as it goes and a logged re-run after each fix.
  **The maintainer looks at gates 1/3 and 3/3**; gate 2/3 is accepted on its tests, with its page ready (question 5,
  answered).
- **`enterOnAttach: true` on server-rendered content** is not in this step: it is deferred to step 6/8 (question 6,
  answered).
