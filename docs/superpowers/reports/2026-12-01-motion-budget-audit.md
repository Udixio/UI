# Motion: the audit of what the weight budget took (step 4/8, spec §3.12)

Date: 2026-12-01. Branch: `feat/anime` at `3111125a`. Read-only: nothing is undone here (spec §10,
question 3). Spec: `docs/superpowers/specs/2026-12-01-motion-step4-design.md`, §3.12; the policy it follows is the step 3/8
spec, §6.6 (`docs/superpowers/specs/2026-11-28-motion-step3-slice-design.md`).

## Method

- **The list.** `git log -i --grep` on `budget`, `ceiling`, `limit`, `weight` and `kB` under `packages/motion`, and
  `git log -S` on `budget` and `limit` in `.size-limit.json` and `.size-limit.mjs`: 71 commits. A wider grep (`gzip`,
  `size`, `bytes`, `lot`, `main entry`) and the `perf(motion)` commits found three more that a budget moved without
  naming it in a way the first grep reads: `805f2e20`, `d3bbb84b` and `00802347`. They have a row too.
- **Each diff was read** for what it removed or reshaped in `src/`, not only its size lines. A row says what the commit
  changed, whether a behaviour, a message or a clearer structure was given up, whether it still stands at HEAD, what
  restoring it would take, and a proposal. The proposal follows the maintainer's answer to question 3: restore every
  behaviour that was given up; leave a structure that also has a reason of design.
- **What is already ruled.** The step 3/8 spec, §6.6 (b) to (d), already ruled on the lazy entries, on the engine entry and
  on three restorations (Task 28b/35, commit `ca83e9d9`). A row that falls under one of those rulings cites it and adds
  nothing to it.

## Summary

| Proposal                                                                         | Commits                                                                                                                |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Restore** (a behaviour or a structure given up for a figure, standing at HEAD) | `aaf1be07` (definitions unchecked in production), `026c03c0` (the runtime manifest without the facts of the new model) |
| **Leave, with a reason of design**                                               | `045b79d9`, `ef8941f1`, `ed122722`, `e0fe1e2f`, `1f4ca582`, `00802347`                                                 |
| **Leave until step 5/8, as already ruled**                                       | `e1c18883`, `6eec8163`                                                                                                 |
| **Already restored**                                                             | `805f2e20` → `5011be9b`; `b8a769f0` → `d3bbb84b`; the three of §6.6 (c) → `ca83e9d9`                                   |
| **Moot** (the code is removed)                                                   | `adb519e3` (removed by `a659dccf`)                                                                                     |
| **Only a figure moved**                                                          | The 58 other commits of the grep, in the last section                                                                  |

Two rows go to the designer at gate 1/2 with a question the audit does not settle (rows 2 and 3 below).

## Rows

### 1. `045b79d9` refactor(motion): the deferred presence keeps its state in fewer values, to fit the core budget

- **Changed.** `motionWhenDefined` in `bind.ts` (now `deferMotion`, `bind.ts` lines 443 to 481). The presence asked
  while a name is undefined was `wanted: boolean | undefined`, and the exit owed at definition was a named condition,
  `leaving = wanted === false && options.present !== false`; it becomes `wanted` initialised to `initial`, with
  `present: wanted || initial` and `!wanted && initial` inline. The `'finished'` promise of `setPresent` became one
  shared `settled` promise; `unsubscribe = undefined` after the unsubscribe went (in two places). Core 19.41 → 19.398 kB,
  under a 19.4 kB limit.
- **Given up.** No behaviour: the four cases (initial present or absent, a `setPresent` of the other value or none) give
  the same `present` and the same exit before and after, and the unsubscribe that `destroy()` may now call twice is a
  `Set.delete` (`onMotionDefined`, `define-motion.ts`), so it is idempotent. A clearer structure, slightly: the named
  `leaving` condition said what the inline `!wanted && initial` now leaves to the comment beside it.
- **At HEAD.** The compact form stands in `deferMotion`, which `5011be9b` extended (`pending`, `playListed`).
- **Restoring.** One local rename in `deferMotion` (a `leaving` constant used twice); no test changes, the browser specs of
  `bind.browser.spec.ts` on a presence asked before its definition already pin the behaviour.
- **Proposal: leave.** No behaviour was given up, the comment states the rule, and `bind.ts` is the old model, which is
  removed at the end of step 5/8 (step 3/8 spec, §6.6 (b)).

### 2. `aaf1be07` perf(motion): validate definitions in development only

- **Changed.** `validateMotionSpec` ran the manifest's validator in production too; it now runs it only when
  `process.env.NODE_ENV !== 'production'`, so a bundler drops the validator (core 15.57 → 14.59 kB, presets 2.90 →
  1.86 kB). A test pins that production accepts an invalid spec and returns its canonical copy.
- **Given up.** A behaviour: in a production build an invalid definition (an unknown field, a bad timing, a keyframe that
  is not one) no longer throws a `TypeError` at `defineMotion`; it is accepted and fails, or plays wrong, later.
- **At HEAD.** It stands, generalised: `checkSpec` (`define-motion.ts`, line 270) returns at once when
  `__MOTION_CHECKS__` is false, the build flag of `96c9f714` that every development check of the package reads. The step
  3/8 spec wrote the rule for the new model as a decision (U6: "an invalid one throws in development").
- **Restoring.** `checkSpec` without its guard, so `validateVerblessSpec` and `validateMotionDocument` (with the manifest
  tables) ship in production in the core, the presets and every entry that defines; `define-motion.spec.ts` "does not
  validate in production" is inverted, and U6's wording changes from "in development" to "always". The reports of the
  other `__MOTION_CHECKS__` sites (`console.error` for a misspelt name, a reserved kind…) are not concerned: they report,
  they do not refuse.
- **Proposal: restore**, as a behaviour given up for a figure, unless the designer rules that a definition is checked
  in development only as a matter of design, as the other development checks are. That is a question for gate 1/2:
  the reason recorded in U6 came after the commit and may only have followed it.

### 3. `026c03c0` docs(motion): the facts of the new model in the API, glossary, weight, README and manifest

- **Changed.** `motion-manifest.json` gains `triggers`, `claimLevels` and `spatialProperties`, written by
  `scripts/generate-motion-manifest.mjs` from `BUILT_IN_TRIGGERS`, `BUILT_IN_FACTS`, `CLAIM_LEVELS` and
  `SPATIAL_PROPERTIES`. The message: "manifest.ts is unchanged: its chunk is shared by layout and continuous, whose size
  limits it would break."
- **Given up.** A clearer structure: the manifest has two shapes. The JSON holds three facts that the runtime export
  `motionManifest` (`manifest.ts`), the object that `@udixio/motion/manifest` and the validator read, does not, and the
  generator reads them from three other modules instead of from `motionManifest`. No behaviour: nothing reads those
  fields at run time today (only `manifest.spec.ts` reads the JSON).
- **At HEAD.** It stands. The reason given is gone: the limits were retired (step 3/8 spec, §6.6 (a)).
- **Restoring.** `motionManifest` gains the three fields, and the generator writes them from it; `manifest.spec.ts` checks
  `motionManifest` against the JSON. One point to settle first: `trigger.ts` imports `NAME_PATTERN` from `manifest.ts`,
  so `manifest.ts` importing `BUILT_IN_FACTS` makes an import cycle; `built-in-triggers.ts` (no import) and
  `keyframes.ts` (imports `axis-base.ts` only) do not. Either the facts table moves to a module without imports, or
  `NAME_PATTERN` does. The `manifest`, `layout` and `continuous` lines grow; that is reported, not refused.
- **Proposal: restore**, with the place of `BUILT_IN_FACTS` (or of `NAME_PATTERN`) for the designer at gate 1/2.

### 4. `ef8941f1` perf(motion): load the layout engine on demand

- **Changed.** The layout engine became `@udixio/motion/layout`, loaded by a dynamic import at the first layout bind;
  sixteen exports moved from the main entry to it (breaking, unpublished).
- **Given up.** Until the engine has loaded, a layout motion does not follow: a change of layout in that window is not
  animated, and the element follows from its place once loaded. A failed load leaves it unfollowed (`435147d8` added the
  retry).
- **Proposal: leave.** The step 3/8 spec, §6.6 (b), keeps `layout` lazy: a feature a page may never use, loaded when it is.
  The wait is the one every entry loaded on use has.

### 5. `ed122722` perf(motion): scrub and loop load on demand from @udixio/motion/continuous

- **Changed.** Scrub and loop moved to `@udixio/motion/continuous`, loaded at their first bind; a pause or a destroy asked
  meanwhile is applied once the binding exists (`bind.ts`, `createContinuousBinding`).
- **Given up.** The first frame of a scrub or a loop waits for the load; the element keeps its stylesheet state until then.
  No request is lost.
- **Proposal: leave**, by §6.6 (b) (`continuous` stays lazy).

### 6. `e0fe1e2f` perf(motion): load values and sequences on demand (found by `-S limit`)

- **Changed.** Values and sequences moved to `@udixio/motion/value` and `@udixio/motion/sequence`; the scanner loads them
  when a page meets one, the shared registries stay in the main entry so names resolve without a load.
- **Given up.** Only the wait of a lazy entry: a sequence or a value binds once its entry has loaded, with `entering` kept.
- **Proposal: leave**, by §6.6 (b) (`value` and `sequence` stay lazy).

### 7. `1f4ca582` feat(motion): play a definition on the letters, words or lines of a text

- **Changed.** The split play lives in the text entry, loaded on demand; an entry waits in its first frame while it loads.
  The once-only loaders share one pure helper. Core budget 18.2 kB.
- **Given up.** Nothing beyond the wait of a lazy entry; the shared loader helper is a clearer structure, not a lesser one.
- **Proposal: leave**, by §6.6 (b) (`text` stays lazy).

### 8. `00802347` perf(motion): the shared identity registry is made by the layout engine, not by the page runtime (outside the grep)

- **Changed.** The registry of shared identities is created by the layout engine on the first shared element it follows,
  on the runtime every copy of the package shares; the main entry no longer carries it. Its `.size-limit.json` lines moved.
- **Given up.** Nothing: copies still agree, and a page without a shared element holds no registry.
- **Proposal: leave.** It has its own reason of design: the registry belongs to the only module that uses it.

### 9. `e1c18883` feat(motion)!: the engine is an entry of its own, loaded on first use

- **Changed.** The registry, the player, the axis reads, the timing plan, the reduced forms, the keyframe channels and the
  events moved to `@udixio/motion/engine`, loaded through `loadEngine`; the main entry keeps the reader, the bridge and the
  types. Its message weighs the entries against their ceilings.
- **Given up.** An attachment made before the engine has landed binds without an entry (step 3/8 spec, §3.7).
- **Proposal: leave until step 5/8, as ruled.** §6.6 (b) keeps the engine lazy only while the old model exists, and the
  maintainer approved the entry-less bind until then (step 3/8 report, 2026-11-30); at the end of step 5/8 the main entry
  imports the engine statically and `loadEngine`, the pending attachments and `whenEngine` go.

### 10. `6eec8163` feat(motion)!: defineTrigger and readMotion are imported from @udixio/motion/engine

- **Changed.** `defineTrigger`, `resolveTrigger`, `onTriggerDefined`, the trigger tables and `readMotion` left the main
  entry for the engine entry; `read-motion.ts` was split from `define-motion.ts`. Core 24.98 → 24.09 kB.
- **Given up.** A structure: an author imports the trigger API from a second path. No behaviour.
- **Proposal: leave until step 5/8, as ruled** (§6.6 (b) and (d)): they return to the main entry when the engine does.
  The split of `read-motion.ts` is one responsibility per module and stays.

### 11. `805f2e20` and `5011be9b`: a `play()` asked before its motion is defined (already restored)

- `805f2e20` (outside the grep, "lot 2" of 2026-11-22) dropped it: "A play asked before a name is defined plays nothing."
  The design spec of 2026-11-03 (history row of 2026-11-22) records that the main entry measured 19.99 kB after lot 2.
- `5011be9b` restored it once the maintainer raised the budget to 25 kB (`46447e41`): "Lot 2 dropped it to keep the main
  entry under 20 kB". `playListed` waits, plays once, and drops the wait on a match or `destroy()`; the three adapters
  follow. **Nothing left to restore.**

### 12. `b8a769f0` and `d3bbb84b`: the `play()` reports (already restored)

- `b8a769f0` (a swipe moves focus to its neighbour) shortened the two development reports of `reportPlay` "to keep the
  main entry in its budget", and wrote `!kind` for `kind === undefined` in `playListed` and `DeferredMotion.play`.
- `d3bbb84b` gave the reports their full wording back, with exact-string assertions in `bind.browser.spec.ts`; they stand
  at HEAD (`bind.ts`, lines 161 and 162). The `!kind` forms remain; `MotionKind` has no empty string, so they read the
  same. **Nothing left to restore.**

### 13. `ca83e9d9` feat(motion)!: legacy claims are kept from the start of a play, inspect lists unbound attachments, and the weight is measured, not limited

- The restorations of the step 3/8 spec, §6.6 (c): a legacy play claimed from its start with or without the engine,
  `inspect` listing unbound attachments, and the legacy presence writing `data-motion-phase`. Every `limit` left
  `.size-limit.mjs`. **Nothing left to restore.**

### 14. `adb519e3` perf(motion): page transitions are the on-demand entry @udixio/motion/page

- Moved `navigate` out of the main entry. **Moot**: `a659dccf` removed page transitions, `scrollTo`, the Astro adapter and
  the time value by the model's decision (model spec, removal list), not for a figure.

## Only a figure moved

Each of these moved a size line or the report with its measure, or added a line for a new entry; the code it carried (if
any) was written for its feature, and its diff removes no behaviour, message or structure for the figure.

- **Budgets set, raised or kept** (step 1 and 2, `.size-limit.json`): `348c3679`, `87759af9`, `c28bcf26`, `9a981749`,
  `0777e3e5`, `9582b53b`, `c95ceb02`, `0dd864e7`, `56e3fa7f`, `46447e41`, `5c773d30`, `5fefb43d`.
- **A feature or a fix, with its entry's line following its measure**: `9f2612d8`, `822e2886`, `409ba604`, `f5948fc4`,
  `7f5052d1`, `c87a35e0` (its "to be brought down in step 8b" led to `045b79d9`, `ed122722`, `adb519e3` and `00802347`,
  rows above), `ececc6f6`, `edc11f99`, `a48dd2be`, `2a92e4d4`, `fb7a670f`, `d3cbbe2f`, `499b76d9`, `3cf55b22`,
  `7b4c5be2`, `8869ea5f`, `ae9c55d0`.
- **A new lazy entry with its first line**, each kept by §6.6 (b) or since removed: `34728b7d` (text), `2ba43f82`
  (gesture), `980c6385` (page, removed), `e8aa0c0f` (animate), `7d2de067` (states), `1f6b82b8` (drivers), `5093a027`
  (attributes).
- **Step 3/8, each line following its measure after a feature or a fix** (`.size-limit.mjs`): `9dddc029`, `1e335d61`,
  `8604b180`, `d132e489`, `24622d4f` (its removals, `containerProgress` and a local `clamp01` in `scroll-geometry.ts`
  and `recheckStates`, are one `clamp01` and a state that watches the phase, by design), `60ada956`, `bdf40e3b`,
  `abf092f1`, `5839244b`, `8c195556`, `9fa96dfc`, `a999dade`, `c221e227`, `b89439a0`.
- **Measures and reports regenerated**: `79f6b16e`, `ca50c87e`, `b63666c9` (the lines move to `.size-limit.mjs` and the
  engine line measures what it adds), `34691fd2`, `f9c4a378`, `ff01750c`, `5f560567` (the css provider removed, by the
  maintainer's approval of 2026-11-30), `a659dccf` (removals by the model's decision).

## For gate 1/2

- **To turn into tasks** (spec §3.12, plan Task 10/54): row 2 (`aaf1be07`) and row 3 (`026c03c0`), each after the designer's
  answer to its question.
- **Restorations already planned elsewhere**: rows 9 and 10, at the end of step 5/8.
- **No other row proposes a change.**

## Notes from the review of this audit (2026-12-01)

The Sonnet review re-read every row that claims nothing was given up and found none to reverse. It adds two details:

- **`1f4ca582` (row 7) and `ed122722` (row 5)**: beyond the wait of a lazy entry, the load-failure path is silent. While the text entry is loading, an exit plays the element whole, not split (on purpose, so a removal is never delayed); a failed text load also plays it whole, and a failed continuous load leaves the element in its stylesheet state with no development report. Kept under §6.6 (b); a development report on a failed lazy load is proposed for the restorations of group F.
- **`24622d4f`**: it removed the exported `containerProgress` (`driver-entry.ts`, `scroll-geometry.ts`), unmentioned in its message. No caller existed and `documentScrollPosition` with a shared `clamp01` took over its job: a public export dropped by de-duplication, not by the budget, although the engine stood at 15.53 kB under a 15.55 kB cap in that commit.
