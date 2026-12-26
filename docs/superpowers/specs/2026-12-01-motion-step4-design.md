# @udixio/motion: the rest of the motion, then `disappear` out of sight (step 4/8)

Date: 2026-12-01. Branch: `feat/anime`. Status: design, nothing coded. It implements what the model spec
(`docs/superpowers/specs/2026-11-28-motion-model-design.md`, called "the model" below) and the step 3/8 spec
(`docs/superpowers/specs/2026-11-28-motion-step3-slice-design.md`, "the step 3/8 spec") assign to step 4/8, and settles
the four design questions of the step 3/8 report (`docs/superpowers/reports/2026-11-28-motion-step3-slice.md`, §11).

Tags: **[Doc]** read in the repository's code or in an official documentation (the source is named); **[Design]** a choice
of this spec; **[Hyp]** an assumption; **[Test]** to be measured before it is relied on.

Sources read. `AGENTS.md`; the model in its §2.5, §3.1, §3.5, §3.9 to §3.11, §4, §7.1, §7.7, §7.8, §8, §9 and §9.1; the
joint plan (`.superpowers/sdd/2026-11-17-animation-docs/plan-commun-motion-components-30-94.md`, in full); the step 3/8
report in full, and the spike report for S 2/10, S 4/10 and S 8/10; the step 3/8 spec in its §1.2, §2, §4, §6.6, §7 (form),
§8, §10 and §11; `docs/superpowers/reports/2026-11-29-motion-weight-comparison.md`. In `packages/motion/src`:
`animate.ts`, `keyframes.ts`, `timing-plan.ts`, `timing-routing.ts`, `read-motion.ts`, `presets.ts`, `spring.ts`,
`spring-samples.ts`, `press.ts`, `claim-bridge.ts`, `legacy-claims.ts`, `engine-entry.ts`, the interfaces and the
outline of `claims.ts` (its first 260 lines and the list of its functions), the head of `player.ts` and its `holdKeyframe`,
`stateTimingOf` in `triggers/states.browser.spec.ts`. In `packages/core/src/lib/dom`: every file that names
`animateStyle`, call by call, and `press.ts`. In `apps/doc`: `AGENTS.md`, `ProgressTrace.tsx`, the head of
`ElementTrace.tsx`, the list of the motion pages and of the tests. Not done: nothing was run in a browser; the bodies of
`claims.ts` and `attachment.ts`, the layout engine, `state-tween.ts` beyond its exports, and the three adapters were not
re-read; the shape of Chromium's trace events and Vitest's `cdp()` are quoted from memory and tagged [Hyp].

Positions: this is step 4/8. Inside it the gates of §9 are written gate n/2, the new engine facts F n/5, and the groups of
work A to G.

---

## 1. Scope

### 1.1 In the step

| Part                    | What the step builds                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The motion, complete    | `timingBy`, `iterations`, `alternate`, `offset` and `easing` per keyframe, a free spring (`SpringParams`), the shorthands `draw` and `along` in the one reader (§3.1 to §3.3). |
| The preset `trace`      | `[{ draw: 0 }, { draw: 1 }]`, without a verb (§3.3).                                                                                                                           |
| The split per axis      | Two claims on the two axes of `translate` or of `scale` run side by side; one play may give its two axes two timings. "Never meet" (the model, §3.5) becomes true (§4).        |
| `claims.ts`, split      | By responsibility, as a pure move, **before** the channel split is added (§2.1; the report's question 2).                                                                      |
| `animateStyle`          | It plays through the registry: it takes a motion, `atEnd`, `events` and `atOnce`; a kept frame is a held animation, not an inline write (§5).                                  |
| The core's callers      | The eighteen files of `packages/core/src/lib/dom` that call `animateStyle`, migrated (§6).                                                                                     |
| `press`, one owner      | `@udixio/motion` owns it; core's copy is deleted (§3.6; the report's question 1).                                                                                              |
| `disappear`             | Gone from the docs and refused by the new entry points; it stays in the type and in the old entry points until the end of step 5/8 (§3.7).                                     |
| The layout engine       | A percentage of `translate` is read as pixels; development warns when a motion writes `transform` on an element that has a layout (§3.8).                                      |
| Tests of a timing       | An oracle that owes nothing to the code under test, for every trigger (§3.9; the report's question 3).                                                                         |
| The compositor          | S 8/10 automated in Chromium, with its controls (§3.10; the report's question 4).                                                                                              |
| Measures                | The run-time cost of spring sampling; the weight of every entry; the two reference pages, measured by a script of the repository (§3.11).                                      |
| The budget audit        | The list the step 3/8 spec's §6.6 (e) asks for, for the maintainer (§3.12).                                                                                                    |
| Docs and a fixture page | §8.                                                                                                                                                                            |

### 1.2 Not in the step

| Left out                                                                                                                                                                                                     | Step                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- |
| `change`, `inView`, `focus`, app `states`, `pointer`, `loop` and the preset `spin`; the new writing of `layout`; `hold: false`; `stagger`, `split`, `shared`; `reserveMotion` by channel; Angular and Svelte | 5/8                    |
| Every removal of the old model: `verb` and `disappear` in the type, `kind`, the old presets, the `slots.ts` import of the registry, the engine loaded with the main entry                                    | the end of 5/8         |
| The snackbar rebuilt on a motion and the `presence` trigger (the plan's acceptance)                                                                                                                          | 5/8                    |
| The core's controllers moved from `transform` strings to the shorthands (the model, §3.1.1: "as they are touched"): `circular-progress`, `menu-motion`, `snackbar`                                           | 5/8, with the snackbar |
| The handle's `speed`, `progress`, `finish()`; sequences; the presence group; derived values                                                                                                                  | 6/8                    |
| The reduced-motion gap and the repeated captions of the step 3/8 demo (the report, §10, point 8)                                                                                                             | with the maintainer    |

### 1.3 Deviations from the model

Each is carried into the model spec when this one is accepted [Design].

1. **Eighteen files call `animateStyle`, not nineteen.** `progress-loop.ts` names it in a comment only; the eighteen
   others hold 36 calls [Doc: grep, 2026-12-01].
2. **"They compile and behave unchanged" (the model, §7.1) is not true of a kept frame that is held.** Every caller but
   the two loops writes, inline, a property it also animates: to set a state at once, or to give a property back to
   the stylesheet. A held frame hides such a write. The callers are migrated (§6), and `AnimateStyleOptions` gains
   `atOnce`, which the model does not have (§5.1).
3. **`animateStyle` takes the default timing of every motion** (§5.1), not today's `spring.default.spatial` for every
   property: the model's §3.1.3 is "one rule", and all the core's calls give a timing [Doc: 35 of the 36 calls show a
   `timing` within twelve lines; the migration reads the last one].
4. **`press` moves now**, not at step 5/8 (the model, §7.1): it is one definition owned twice, and nothing waits for
   the other triggers.
5. **In split mode nothing is written inline.** The step 3/8 spec's §4.2 writes `translate: var(…) var(…)` and the
   resting axis in the `style` attribute; its own gate 1/3 later ruled that the registry never writes it. The bridge and
   the resting axis are holds (§4.2), on fact F 3/5.
6. **`channel-split.ts` is part of the engine, not a module loaded on first need** (the step 3/8 spec, §4.2 and §6.2,
   written under the budget). A split must be entered in the task that needs it (S 4/10); a load would cover the first
   two-axis moment for some frames, and the weight policy keeps no behaviour behind a load for a figure (§6.6).
7. **The step 3/8 case C1 changes its expectation**: a hover on `x` during the entry of `rise` is no longer covered
   (§7.2, case A1).
8. **A backwards exit does not keep the `delay` of its entry**, where the model's §3.3 lists `delay` among what is
   kept. The step 3/8 spec ruled it (§3.5) and a browser test holds it; this spec's §3.1 first copied the model's
   sentence, and ruling 13 of §12 settles it. **`iterations` is a whole number**, where the model says a number.

---

## 2. Files

| Module (`packages/motion/src` unless said)                                                     | Holds                                                                                                                             | Entry              |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `claims/*.ts` (§2.1); `claims.ts` stays as their one door                                      | The registry, one responsibility per file                                                                                         | `engine`           |
| `channel-split.ts` (new)                                                                       | The four axis properties, their registration, the keyframes of an axis, the bridge (§4.3). It imports nothing of the registry     | `engine`           |
| `claims/split.ts` (new)                                                                        | When a property of an element splits and merges, and what the registry does then (§4.2)                                           | `engine`           |
| `claims/split-bridge.ts` (new)                                                                 | The bridge of a split property: made, made again when an axis changes, cancelled; the ticker of a window (§4.2, §4.6)             | `engine`           |
| `spring-easing.ts` (new)                                                                       | `springEasing`: the duration and the `linear()` easing of a free spring (§3.2)                                                    | `engine`           |
| `scripts/spring-settle.json` (new), `scripts/generate-springs.mjs`, `spring-data.generated.ts` | The settle epsilon: one datum of the generator, generated into the module the sources read (§3.2)                                 | with the tokens    |
| `keyframes.ts`, `svg-fields.ts`, `read-motion.ts`                                              | `easing` per keyframe, `draw` and `along`, the length of a shape (§3.1, §3.3)                                                     | `core` / `engine`  |
| `define-motion.ts`, `tokens.ts`, `timing-plan.ts`, `timing-routing.ts`, `player.ts`            | The complete spec and its validation; `Timing` with `SpringParams`; the groups of `timingBy`; `iterations` and `alternate` (§3.1) | `core` / `engine`  |
| `animate.ts`, `animate-entry.ts`, `claim-bridge.ts`                                            | `animateStyle` on the registry (§5)                                                                                               | `animate`          |
| `press.ts`, `index.ts`, `state-entry.ts`; core's `press.ts` and its spec deleted               | One `press` (§3.6)                                                                                                                | main               |
| `state-tween.ts`                                                                               | The four axis properties among the properties a spring tween moves (§4.4)                                                         | `states`           |
| `flip.ts`, `layout/measure.ts`, `layout/plan.ts`                                               | `%` (§3.8)                                                                                                                        | `layout`           |
| `claims/reports.ts`, `claims/registry.ts`; `layout.ts`                                         | The `transform` warning: the registry reports it, the layout says whether it follows the element (§3.8)                           | `engine`; `layout` |
| `presets.ts`                                                                                   | `trace`                                                                                                                           | `presets`          |
| `test-utils/oracle.ts`, `test-utils/compositor.ts` (new)                                       | The timing oracle (§3.9); the Chromium trace reader (§3.10)                                                                       | tests only         |
| `scripts/page-weight.mjs`, `bench/step4-run.mjs` (new)                                         | The two reference pages; the measures of §7.5                                                                                     | not shipped        |
| `packages/core/src/lib/dom`: the eighteen callers and their browser specs                      | §6                                                                                                                                | `@udixio/core`     |

### 2.1 `claims.ts`, split by responsibility, before anything else touches it

`claims.ts` is 2 499 lines [Doc]. It is cut into the sixteen files below, and `claims.ts` becomes the file that re-exports what
it exports today, so that no import changes anywhere [Design]. The table is the placement: each of the 135 top-level
declarations of the file has one row, under its name of today, and nothing is left to the implementer's choice
[Doc: the dependency graph of the file, read with the TypeScript parser on 2026-12-01; the table was checked against it:
135 names, each once, and no cycle between the sixteen files].

**The cycle the cut is drawn around** [Doc: the same graph]. Nineteen functions call one another in a ring
(`stopVisible` → `endEvent` → `endEventOn` → `replaceVisible` → `stopVisible`, and the same through `releaseOn`,
`returnOn`, `giveBack`, `lostOn` and `onTransitionEnd`): what ends on a property hands it back, and what is handed back
ends what showed it. A first table that cut them into `visible`, `hand-back`, `kept` and `play` gave twelve pairs of files
that import each other. The ring is one responsibility, the life of what a property shows, and it stays one file,
`claims/lifecycle.ts`, which holds these nineteen functions and nothing else [Design]. Breaking the ring in code (the
functions reached through a hook on `RegistryState`) is refused here: it is a change of code that needs tests of its
own, and this task is a move that the unedited tests prove. Everything the ring calls is below it, everything that calls
it above.

| File                   | Responsibility                                                                                                                             | Declarations of today                                                                                                                                                                                                                                                                               | Lines, about |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `claims/types.ts`      | The public types                                                                                                                           | `ClaimSource`, `ClaimView`, `ClaimOutcome`, `SettleListener`, `ClaimListeners`, `HeldClaim`, `PlayedClaim`, `DrivenClaim`, `SettledVelocities`, `ClaimRegistry`                                                                                                                                     | 140          |
| `claims/order.ts`      | Who is above whom, what a hand-back aims at and on which timing: pure                                                                      | `ClaimEntry`, `compareClaims`, `HandBackAim`, `handBackAim`, `returnPlan`                                                                                                                                                                                                                           | 80           |
| `claims/state.ts`      | The state of one registry, its records and its queue of notifications                                                                      | `Notifications`, `Outcome`, `pendingOutcome`, `AtEnd`, `Stop`, `DriverRun`, `ClaimRecord`, `Visible`, `RegistryState`, `working`, `drain`, `recordOf`, `leave`, `settleExit`                                                                                                                        | 260          |
| `claims/stacks.ts`     | What a claim writes and who is on top: the readers of the state                                                                            | `channelsOn`, `channelSetOf`, `stackOn`, `topOn`, `lastFrameOf`, `endChannelsOn`, `AXIS`, `channelsOfProperty`, `propertyChannelsOf`, `isStateClaim`, `shownPropertiesOn`, `heldBefore`                                                                                                             | 100          |
| `claims/frames.ts`     | What a channel shows and from which base; the stale axis                                                                                   | `baseFrame`, `keptFrameOf`, `frameUnder`, `shownFrameOn`, `holdKeyframeOn`, `completedFrames`, `staleOn`, `markStale`, `withAxis`, `baseAt`, `driverBase`, `rebaseOn`, `settleStale`                                                                                                                | 240          |
| `claims/reports.ts`    | The development reports and the listing of what the registry animates                                                                      | `sourceName`, `listOn`, `unlistOn`, `UNITLESS_CHANNELS`, `reportedAway`, `underValueOf`, `endsAwayFromRest`, `reportAway`, `reportedMotions`, `reportUnshown`, `reportedOutside`, `reportOutside`                                                                                                   | 160          |
| `claims/animations.ts` | The animations of a claim, read and ended one by one: counted, over, running, finished, cancelled                                          | `startDone`, `settleClaim`, `endedOn`, `runsOf`, `endedPlay`, `runningPlay`, `finishPlay`, `isRunning`, `reachedOn`, `runningOf`, `velocityOfPlay`, `cancelVisible`, `tweenUse`, `persistTransition`, `stopRunOn`                                                                                   | 180          |
| `claims/at-once.ts`    | The channels that change at once                                                                                                           | `allAtOnce`, `changesAtOnce`, `isHtmlElement`, `changeAtOnce`, `flyingOn`                                                                                                                                                                                                                           | 70           |
| `claims/kept.ts`       | Kept frames as data: kept, dropped, left by a covered event                                                                                | `dropKept`, `keepOn`, `coverEvent`, `dropKeptOn`                                                                                                                                                                                                                                                    | 100          |
| `claims/lifecycle.ts`  | The life of what a property shows, from its hold or transition to its hand-back: the one cycle of the registry (above)                     | `holdVisible`, `heldVisible`, `transitionVisible`, `returnedVisible`, `onTransitionEnd`, `stopVisible`, `settleReplaced`, `replaceVisible`, `lostOn`, `lostVisibleOn`, `giveBack`, `returnOn`, `endEvent`, `endEventOn`, `dropOwnOn`, `releaseOn`, `releaseClaimOn`, `releaseKept`, `releaseKeptOn` | 590          |
| `claims/start.ts`      | What the contracts share: the start of a claim on a property, its handle, the hold made again above an animation the registry does not own | `startOn`, `handleOf`, `holdAgainAbove`, `holdAgainAboveOn`                                                                                                                                                                                                                                         | 130          |
| `claims/hold.ts`       | The state contract                                                                                                                         | `holdOn`, `releaseHeldOn`                                                                                                                                                                                                                                                                           | 100          |
| `claims/play.ts`       | The event contract                                                                                                                         | `playOn`                                                                                                                                                                                                                                                                                            | 70           |
| `claims/drive.ts`      | The driver contract                                                                                                                        | `startRunOn`, `seekRunOn`, `lostRunOn`, `liftAboveDriver`, `driveOn`, `driveClaimOn`                                                                                                                                                                                                                | 170          |
| `claims/external.ts`   | Claims that something else animates (legacy bindings, layout)                                                                              | `NO_PLAN`, `externalRecordOf`, `swapFinishedOn`, `releaseExternalOn`, `releaseExternalClaimOn`, `externalOn`                                                                                                                                                                                        | 150          |
| `claims/registry.ts`   | The registry of an element, assembled from the others                                                                                      | `registries`, `registryOf`, `claimsOf`, `settleClaims`, `settleOn`, `forgetOn`, `viewsOf`                                                                                                                                                                                                           | 140          |

- **A pure move.** No behaviour, no name, no export of an entry changes. The proof is that `claims.spec.ts`,
  `claims.browser.spec.ts`, `claim-bridge.spec.ts`, `coexistence.browser.spec.ts`, `layout-held-state.browser.spec.ts` and
  the five browser specs of `triggers/` (`presence`, `scroll`, `scroll.cold`, `states`, `states-interruption`) pass
  **unedited**, in the three engines: eight browser specs in all [Doc: `ls`, 2026-12-01] (§7, cases R1 to R3). A
  declaration another file now reads gains `export` in its file and nothing else; `claims.ts` re-exports the seventeen
  names it exports today and no other, and keeps its `export { CLAIM_LEVELS }`.
- **Dependencies go one way**, each file importing only from files before it in this line: `types` and `order`; `state`;
  `stacks`; `frames`, `reports` and `at-once`; `animations` and `kept`; `lifecycle`; `start`; `hold`, `play`, `drive` and
  `external`; `registry`. `reports` imports `types`, `state` and `stacks` only. The build shows no circular-dependency
  warning. A move that the compiler shows to need an import against this line is not made: the implementer stops and
  reports it, since the table would then be wrong.
- **No file of the folder is above 400 lines, but `lifecycle.ts`**, which is about 600 and is capped at 650: a ring cannot
  be cut along a line without a cycle. Its bound is its content: a function is added to it only when it is called from
  the ring and calls into it; anything else goes below or above. Another file that would pass 400 is cut again along the
  same line, and the commit says how.
- It is the first task of the step, alone on these files; a review follows it (it carries the registry).
- **`channel-split.ts` is written after it, never inside `claims/`**: the mechanism (properties, keyframes) is one
  module, the registry's use of it (`claims/split.ts`) another.

---

## 3. The motion, complete, and the smaller decisions

### 3.1 The spec

```ts
// keyframes.ts
type StyleKeyframe = Record<string, string | number | null> & {
  offset?: number;
  /** The easing from this keyframe to the next: an easing token or a CSS easing. Curve timings only. */
  easing?: EasingToken | (string & {});
};

// tokens.ts
type Timing = SpringRef | SpringParams | CurveTiming;

// define-motion.ts: VerblessSpec gains three keys
interface VerblessSpec {
  keyframes: StyleKeyframe | readonly StyleKeyframe[];
  timing?: Timing;
  timingBy?: Readonly<Record<string, Timing>>;
  delay?: number;
  iterations?: number;
  alternate?: boolean;
  reduced?: ReducedForm;
}

// timing-plan.ts
interface TimingGroup {
  readonly channels: ReadonlySet<Channel>;
  readonly timing: Timing;
}
function planTiming(
  frames: readonly StyleKeyframe[],
  request: {
    contract: Contract;
    exit?: boolean;
    timing?: Timing;
    timingBy?: Readonly<Record<string, Timing>>;
    delay?: number;
    scale: number;
  },
): TimingPlan;
```

- **`timingBy`** [Design]. Its keys are keyframe keys: a CSS property in camelCase, a custom property, or a shorthand.
  `translate` names `x` and `y`, `scale` names `scaleX` and `scaleY`, `draw` names its two properties (§3.3); when
  `scale` and `scaleX` are both given, the narrower wins. A key that no keyframe writes is a validation error
  (`/timingBy/<key>: unknown-key`). A channel takes the timing of its `timingBy` key, else `timing`, else the default of
  the model's §3.1.3; **channels with the same timing are one group**, compared by content, so `rise` is still two
  animations and `{ opacity, y }` with one `timing` is one (the model, §3.9). An exit without a `timing` keeps its
  `timingBy` and takes `EXIT_SPRING` for the rest. **Two keys that name the same channels are a validation error**
  on each of them (`/timingBy/<key>: duplicate-key`): `borderRadius` beside `border-radius`, `along` beside
  `offsetDistance`. No order decides between them (§12, ruling 13).
- **`x` and `y` with two timings** are two groups on one property: the play asks for the split (§4.1, (b)).
- **`easing` per keyframe** is WAAPI's own and applies to every property of the keyframe. It is allowed only when the
  spec has a curve `timing` and every `timingBy` entry is a curve; otherwise validation fails
  (`/keyframes/<i>/easing: spring-timing`): the spring is the easing (the model, §3.1). A token is resolved by one new
  function of `tokens.ts`, `easingValue(easing: string): string` (an `easing.*` token gives its CSS value, anything else
  is returned as written). It is exported by its module for `keyframes.ts` and by no entry of the package (§12, ruling 27). `easing` joins `offset` among the keys that are not properties. Amended 2026-12-25: a spec with no `timing` validates, and the contract that plays it decides (the model, §3.1).
- **`offset`** is accepted by every trigger from this step (the development refusal of step 3/8 goes). The offsets of a
  list never go down: one that is lower than an offset written before it is a validation error on that keyframe
  (`/keyframes/<i>/offset: invalid_value`); two equal offsets are a cut and are valid (§12, ruling 14).
- **`iterations`** is a whole number above 0 in a spec, and any other number is a validation error
  (`/iterations: invalid_value`): a play ends on a keyframe, never between two (§12, ruling 13). `Infinity` is a
  validation error until the `loop` trigger exists (`/iterations: needs-loop`). `animateStyle`'s own option is a
  whole number above 0 or `Infinity` (§5.1). **`alternate`** is a boolean.
  They map to `iterations` and `direction: 'alternate'` of the effect; the scale multiplies the duration of one iteration
  and the delay, and `MotionHandle.duration` stays one iteration, as today [Doc: `animate.ts`]. **`MotionHandle.end`**
  is the time at which the whole play ends, its delay and every iteration included (`Infinity` for a play that never
  ends); a handle without one plays its duration once. Whatever seeks a motion to its end, or asks whether it has
  ended, reads `endOf(handle)`, never `delay + duration` (§12, ruling 14).
- **The end frame of a play** is the keyframe it ends on: the first one when `alternate` is true and `iterations` is
  even, the last one otherwise. `atEnd: 'keep'`, the "ends away from rest" report and the reduced form `end` all read
  this one function, `endFrameOf(frames, { iterations, alternate })`, exported from `keyframes.ts` and from the main
  entry. It returns the keyframe **as written**: a channel the keyframe leaves out ends on what is under the play, and
  a `null` clears what was kept, so neither is filled with an earlier value. A play of **one keyframe** that
  alternates back starts from the values shown and comes back to what is under it: its end frame writes nothing
  (§12, rulings 13 and 14).
- **The values read at the start belong to the first pass** [Design] (§12, ruling 14). A play that interrupts what
  shows a property starts from the values shown, and so does a channel its first keyframe leaves out. That is the rule
  of a play nobody told where to start, which is every play of a trigger: a manual play says it with `carry`, and
  `carry: false` starts from the first keyframe as written, over a value that is shown too (§5.1; §12, ruling 21). Those values
  are where the first iteration starts and nothing else: every later iteration plays the keyframes as written, each
  end of the list completed against what is under the play (a channel the keyframe leaves out is the frame under it,
  and over rest the underlying value, live). So a play that comes back to its first keyframe ends on that keyframe,
  as written, and on what is under it for what the keyframe leaves out; a release at the end then changes nothing on
  screen, and `keep` keeps the value already shown. A play with one iteration, or one whose first pass starts from
  its keyframes as written, is one animation per timing group, as before; otherwise the first pass is an animation
  of its own, followed in the same task by the animation of the other passes.
- **Under a state or a driver**, `iterations` and `alternate` are not read (a state holds its last keyframe, a driver is
  sought); development reports it once per motion.
- **Backwards** (an exit that replays its entry; the model, §3.3): the list is reversed, an `offset` becomes
  `1 - offset`, and the `easing` written on keyframe `i` is carried by keyframe `i + 1`, which starts the same interval
  in the reversed list; `1 - offset` is rounded to six decimals, so that 0.7 gives 0.3. `timingBy`, `iterations` and
  `alternate` are kept. **The `delay` is not**: the delay of an entry says when that entry starts, and its exit
  starts at once (the step 3/8 spec, §3.5; §1.3, deviation 8; §12, ruling 13). An exit written apart keeps its own.

### 3.2 A free spring, and what sampling it costs

```ts
// spring-easing.ts
/** The largest gap, in parts of the travel, between the easing and the spring it draws. */
export const SPRING_EASING_TOLERANCE = 0.002;
/** How many free springs keep their easing: the least recently used goes first. */
export const SPRING_EASING_CACHE = 32;
export function springEasing(params: SpringParams): {
  duration: number;
  easing: string;
};

// spring.ts
/** The longest a spring may take to settle, in seconds of its own time. */
export const MAX_SETTLE_TIME = 5;
/** The least damping of a free spring: under it a spring is a ringing, with a stop count that has no end. */
export const MIN_DAMPING_RATIO = 0.2;
/** The largest stiffness of a free spring: above it a spring settles in under two frames. */
export const MAX_STIFFNESS = 100_000;
/** Whether the params are a spring the model plays (the four conditions below). */
export function isValidSpringParams(params: SpringParams): boolean;
```

- **The duration** is `springSettleTime(params, 1, 0, epsilon)`, with the epsilon the generator of the tokens uses: 0.001
  [Doc: `scripts/generate-springs.mjs` writes it three times, twice in its envelope bound and once in its band].
- **Where the epsilon lives** [Design; §12, ruling 4]. It is a datum of the generator, as the token params are: one new
  file, `scripts/spring-settle.json` (`{ "epsilon": 0.001 }`), read by `generate-springs.mjs` in place of its three
  literals and written by it into `spring-data.generated.ts` as `export const springSettleEpsilon`, which
  `spring-easing.ts` imports. Not a `.ts` module the script imports: the repository allows Node 22.13 and its CI runs
  Node 22 [Doc: `package.json`, the workflows], where a `.mjs` cannot be relied on to import TypeScript. Not a key of
  `spring-source.json` either: its readers iterate its shape (a scheme, then tuples). `--check` then proves that the
  script and the sources agree; `springData` itself does not move.
- **A free spring with a token's params is not the token** [Doc]. The generator keeps the last millisecond outside the
  band; `springSettleTime` is the upper bound of the envelope. They agree for a critically damped spring (150 ms for a
  stiffness of 3 800) and differ under it: `{ dampingRatio: 0.6, stiffness: 800 }` lasts 360 ms as a token and 420 ms
  as a free spring [Doc: `spring-data.generated.ts`; arithmetic, ln(1.25 / 0.001) / (0.6 × √800)]. Accepted [Design]:
  the tail is under the epsilon. U3 therefore compares the two easings at instants of real time, not at fractions of
  their durations.
- **The easing** is `linear()` over evenly spaced values of `sampleSpring`, the one sampler [Doc: `spring-samples.ts`].
  Their number is not a constant: the gap between a chord and the curve is at most `stiffness × step² / 8` for a unit
  travel (the largest acceleration of a spring released at rest is its stiffness), so the step is
  `√(8 × SPRING_EASING_TOLERANCE / stiffness)` seconds and the count is `⌈duration / step⌉`, at least `MIN_SAMPLES`
  [Design]. 74 intervals for the stiffest token [Test: `chk-bounds.mts`, 2026-12-01].
- **Valid params: the spring the model plays** [Design; §12, ruling 12]. `isValidSpringParams` of `spring.ts` is the one
  predicate, and it holds four conditions, each with the defect it removes:
  1. `stiffness` and `dampingRatio` are finite numbers, `stiffness` above 0 and `dampingRatio` at most 1 (`spring.ts`
     throws above 1 [Doc]).
  2. **The spring settles within `MAX_SETTLE_TIME`**: the envelope of a unit travel released at rest is within
     `springSettleEpsilon` at 5 s, read from the bound `springSettleTime` uses, so the two cannot disagree. Until this
     ruling `springSettleTime` cut the duration at 5 s and the last stop was written at 1 while the spring was
     elsewhere: a jump of 0.04 to 0.85 of the travel at the end [Test: the Task 12/54 review, `chk.mts`;
     `{ stiffness: 10, dampingRatio: 0.2 }` 0.04, `{ 10, 0.01 }` 0.85]. The condition is on the settle time, not a floor
     on the stiffness, because the settle time is the cause: a floor would refuse a soft spring that settles (a
     stiffness of 20 at a damping of 1 settles in 2.1 s) and a floor low enough for it would let a ringing one
     through. The least stiffness that settles is 48 at a damping of 0.2, 21.5 at 0.3, 8 at 0.5 and 3.4 from 0.8 to 1
     [Test: `bounds.mts`]: **a stiffness of 50 or more settles at every accepted damping**, which is what the docs say.
  3. **`dampingRatio` is at least `MIN_DAMPING_RATIO`, 0.2.** Once a spring settles within the cap, its count does not
     depend on its stiffness: the duration is `ln(radius / epsilon) / (dampingRatio × √stiffness)` and the step is
     `√(8 × tolerance / stiffness)`, so the count is about `55 / dampingRatio` [Hyp: arithmetic] [Test: the same 275 stops
     from a stiffness of 50 to 100 000 000 at a damping of 0.2]. A floor on the damping is therefore the cap on the
     count, written in the unit the author writes: 275 stops and 5 122 characters at 0.2, where 0.001 gave 39 530 stops
     and 738 KB [Test]. 0.2 is about five overshoots before rest (`1.1 / dampingRatio` periods [Hyp: arithmetic]); the
     tokens go from 0.6 to 1 [Doc: `spring-source.json`], and 0.2 is the bounciest named spring of Jetpack Compose,
     `Spring.DampingRatioHighBouncy` [Doc: developer.android.com, `androidx.compose.animation.core.Spring`, read
     2026-12-01]. Under it a motion is a ringing, which is written as keyframes.
  4. **`stiffness` is at most `MAX_STIFFNESS`, 100 000.** At that stiffness a critically damped spring settles in 30 ms
     [Test: `grid.mts`], under two frames of a 60 Hz screen: above it a spring is a cut, written as a duration. It also
     keeps the count out of a second defect: the critically damped branch of `springSettleTime` measures in whole
     milliseconds, so above a stiffness of about 10⁸ the duration stops shrinking while the step still does, and the
     count grows with `√stiffness` again [Hyp: arithmetic]. The stiffest token is 3 800.
- **Nothing else bounds the count** [Design]. No floor on the step and no cap on the count: either would draw a valid
  spring outside its tolerance, and the four conditions already bound both. Over 3 049 valid springs (a damping from
  0.2 to 1, a stiffness from the least that settles to 100 000) the largest easing has 275 stops and 5 122 characters,
  an uncached call takes 0.1 to 0.3 ms, and the 4 decimals of a stop's position never write two stops at one position
  (the review saw that from 100 000 stops) [Test: `grid.mts`]. The cache, bounded in entries, is thereby bounded in
  size: 32 easings of at most 5 KB.
- **The tolerance holds from the first stop to the last** [Design; §12, ruling 12]. `SPRING_EASING_TOLERANCE` is the
  whole promise: not the tolerance plus the epsilon, and no second constant for the step. The two errors do not add.
  The chord error is proportional to the acceleration, which is the stiffness at the release only; in the last chord it
  is under a hundredth of the tolerance, since the envelope there is the epsilon [Hyp: arithmetic]. The last stop,
  written at 1 while the spring is within the epsilon of it, adds at most the epsilon, there only. The end is therefore
  within the tolerance as long as **the settle epsilon is at most half the tolerance**, an invariant
  `spring-easing.spec.ts` asserts on the two constants. Measured between the stops, at 24 instants per chord: the
  largest gap over the 3 049 springs is 0.001943, in the first chord of `{ stiffness: 56, dampingRatio: 0.2 }`, and the
  gap at the end is at most 0.001 [Test: `grid.mts`, `chk-bounds.mts`]. The 0.0024 to 0.0029 of the review were at a
  damping of 0.001, where a position rounded to 4 decimals moves a stop by more than the tolerance; no valid spring is
  that steep. U3 reads the easing between its stops, not at them.
- **No end treatment** [Design]. A spring that has not settled at the cap is refused, not played with a blend to its
  target: a blend is a curve this package would invent, which is what "no fallback curve" refuses below. Since a
  valid spring settles within the cap, `springEasing` never meets the cut of `springSettleTime`.
- **A refusal is the same in every build, and never a throw at run time** [Design; §12, rulings 8, 12 and 16]. Params
  that are not valid are a validation error of the spec (`/timing` or `/timingBy/<key>`: `invalid_value`);
  `define-motion.ts` imports `isSpringParams` and `isValidSpringParams` from `spring.ts` and keeps no copy of either.
  The error has two doors (ruling 16). A definition throws it, in every build: `defineMotion`, `validateMotionSpec`.
  An inline spec is read by the same validator at each read and never throws it: the spec is an unread motion, whole,
  with the reason `'invalid'`, so nothing of it is played and nothing is written, in every build, and development
  reports it. Where no spec is read (an option of `animateStyle`, a timing prop of a component, params computed at
  each render), such a timing cannot be played: it has no route, the end is written at once and development reports
  it, as today for a timing with no route [Doc: `animate.ts`]. Every door of a timing refuses alike:
  `routeTimingWithEvaluator` and `routeTiming` return `refused` (`routeTiming` takes a free spring from this ruling and
  reads `support.linear` only: one grammar must not have a door that sends a spring to `resolveCurve`);
  `springStateTween` declines, so the registry falls to the route, which refuses; the layout flight asks the route
  first [Doc: `layout/flight.ts`]; `startRoutedMotion` reads the two params as optional data, so `{ stiffness: 800 }`
  alone is refused as `{ stiffness: 0 }` is, and does not throw a `TypeError`: a missing param is an invalid param, and
  what a render computes must not break the page for one of the two and not the other. Only the two functions an
  author calls by name throw a `RangeError` that states the ranges from the constants: `springEasing` and `cssTiming`.
- **No fallback curve.** A token has a `cubic-bezier` for an engine without `linear()`; a free spring has none, and one
  invented at run time would be a second spring model. Where the probe refuses `linear()`, a free spring cannot be
  played (same path as above). `linear()` is Baseline widely available [Doc: MDN; the model, §3.1].
- `resolveWaapiTiming` routes a `SpringParams` through `springEasing`; the state tween and the layout flight sample the
  params directly, as they sample a token's [Doc: `state-tween.ts`, `spring-samples.ts`]. The cache is keyed by
  `stiffness|dampingRatio` and bounded, since an inline spec may compute its params at each render (the model, §3.1).
  The cache of routes of `resolveWaapiTiming` keys a free spring the same way, `scheme|stiffness|dampingRatio`, not by
  `JSON.stringify`: two objects with the same params in another key order are one spring and one entry [Design; §12,
  ruling 12].
- **In a CSS transition, the same easing** [Design; §12, ruling 7]. `cssTiming` takes a `Timing`: for a free spring it
  returns `springEasing(params)`, its duration in milliseconds rounded to 3 decimals and its `linear()` string, so a component whose
  `motion.timing` is a free spring moves on that spring whether the core plays it through the registry or through a CSS
  transition. Not a `RangeError`: the timing is valid, and a component would throw at render, on the server too. Not a
  narrower parameter: each caller in the core would have to refuse or replace a timing the model accepts. `cssTiming`
  stays pure (`springEasing` reads no document, and its cache is bounded), probes nothing and invents no curve: where
  the engine has no `linear()`, the declaration is invalid CSS and the browser drops it. Invalid params throw, as an
  unknown spring reference does. The rounding removes the noise of a float from the declaration (`420.1922432381472ms`
  [Test]) and moves no instant by more than half a microsecond; a whole millisecond would stretch a 27 ms spring by 2 %,
  which is outside the tolerance [Hyp: arithmetic] (§12, ruling 12).
- **Measured first** [Test], by `bench/step4-run.mjs` and `size-report.json` (§7.5): the bytes `spring-easing.ts` adds to
  `engine` and `animate`; the time of one uncached `springEasing` call, the length of its string and its number of
  stops, for the six token params and for three free springs, in the three engines. Reported, not judged: no figure
  changes this design (§3.11).

### 3.3 `draw`, `along` and `trace`

- **`along`** writes `offset-distance: <along × 100>%`; its channel is `offset-distance`, already spatial
  [Doc: `SPATIAL_PROPERTIES`].
- **`draw`** writes `stroke-dasharray: <L>` and `stroke-dashoffset: <L × (1 − draw)>`, and claims those two channels;
  it is an effect (the model, §3.1.3). `L` is the length of the shape, read once when the claim's first animation is
  created, as the axis base is: the element's `pathLength` attribute when it has one, else `getTotalLength()`
  [Design]. One new function of `svg-fields.ts`, `shapeLength(element): number | undefined` (undefined for an element
  that is no path or basic shape: `canDraw` [Doc]); `toWaapiKeyframes` takes it as a fourth argument,
  `shape?: { length: number }`. Without it a `draw` is skipped and development warns once per element, as today.
- **Why not today's `pathLength="1"`** [Design]: the old path writes an attribute on the element and counts its owners
  to give it back (`prepareDraw`, `releaseDraw` [Doc]). With a measured length nothing is written on the element and
  nothing is owned: when the channels are released, the author's stroke, dashed or not, is back by the ordinary rule
  of §3.5 of the model, and a kept `draw: 1` is an ordinary kept frame. Its cost: a shape whose geometry changes while
  it is drawn keeps the length it had, until the next play. `vector-effect: non-scaling-stroke` is a documented limit
  [Hyp: its dashes are in screen units; case M5 records what the three engines show].
- The old path keeps `prepareDraw` until the end of step 5/8. `read-motion.ts` no longer skips `draw` and `along`
  (`SKIPPED_FIELDS`, `withoutSkippedFields` and their report go); `NOT_READ` of `keyframes.ts` becomes `offset` and
  `easing`.
- **`trace`**: `defineMotion('trace', { keyframes: [{ draw: 0 }, { draw: 1 }] })`, beside the old `draw` preset, which
  goes at the end of step 5/8 (the model, §2.5).
- **A shape with no dash is drawn whole** (ruling 15) [Design] [Test]. Its dash reads as its length, so that a draw from
  rest, or one released half-way, starts and ends on a length and never on `none`: WAAPI interpolates `none` to a length
  at half-way, which shows the whole stroke for half of the transition and then jumps. A play starts on the dash the element
  shows, and `none` there is the length of the shape; a release that ends on what is under it ends the dash on the length,
  its offset staying live. A dash the author gives is played as it is.

### 3.4 The scale in a cascade and a sequence

The step 3/8 report (§6.3) measured that `stagger` and `sequence` multiply their delays, their offsets and their
durations by the scale, and left the answer to this step. It is the rule of the model's §3.1.2, already: **nothing
changes** [Test: the report]. The model's §7.8 row "to check in the code" is closed.

### 3.5 The `atOnce` of a hold, per channel

`ClaimRegistry.hold` and `HeldClaim.release` take `atOnce` per channel; "all or nothing per property" was the rule until
this step [Doc: `claims.ts`]. On a split property each named channel changes at once and the other animates; on a whole
property the rule of today stays, since one animation writes it.

### 3.6 `press` has one owner

- `@udixio/motion` owns it and exports it from the **main entry**, where the model's §4 lists it; `state-entry.ts` stops
  re-exporting it (one path), and `triggers/press.ts` keeps importing the module [Design].
- `packages/core/src/lib/dom/press.ts` and `press.browser.spec.ts` are deleted; `index.ts` of that folder loses the
  line; `state-layer.ts` imports `press` from `@udixio/motion`. The two files differ only by motion's `keyboard` option,
  its `MotionElement` parameter and formatting [Doc: diff, 2026-12-01]. A case of core's spec that motion's
  `press.browser.spec.ts` lacks is moved there first; none is dropped.
- `@udixio/core` no longer exports `press` or `PressStart`: a breaking change of an unpublished surface. `apps/doc` and
  the three adapters are grepped for both names.

### 3.7 `disappear`, out of sight

- **The presets**: none has the verb [Doc: `presets.ts`]; nothing to remove.
- **The new entry points refuse it** [Design]. Today `readMotion` reads a spec with a verb and ignores the verb, so
  `presence: someDisappearMotion` would play an exit forwards as an entry. `UnreadMotion.reason` gains `'disappear'`:
  `attach`, the new attributes of `connectMotion`, React's trigger props and `animateStyle` leave the element at rest and
  development reports once per motion: "a disappear motion is the old writing; define its keyframes without a verb and
  give them to presence as { exit }". The `exit` slot refuses it too: one rule.
- **Two tasks** [Design; §12, ruling 1]. The reason is a fact of the reader and is written with it, in group B (3):
  S5 of group D reads it. Group F keeps what the entry points do with it: the sentence above, case D1 and the docs.
  Between the two an entry point leaves the element at rest with the report it already has for an unread motion; the
  reader's task touches a consumer only to keep it compiling.
- **The old entry points** (`motion()`, `data-motion`, `name`, `udxMotion`, Svelte's `motion('…')`) play it as today,
  and the type keeps it, until the end of step 5/8 (the model, §7.7).
- **The docs** no longer name it (§8). The generated files that describe the type (`motion-api.json`,
  `motion-manifest.json`, the MCP's bundled copy) keep it: they are facts.

### 3.8 The layout engine: `%`, and the `transform` warning

- `flip.ts` reads a percentage of `translate` as 0 [Doc: `offset`, line 84]. `parseOwnTransform(translate, scale, borderBox)`
  resolves a percentage against its width (the first value) or its height (the second) of the border box (the model,
  §3.1.1). The box comes from a function that the caller passes, called only when a translate value is a percentage: a
  translate in pixels measures nothing. It is called three times, in two files: by `ownOf` and `measureWith` of
  `layout/measure.ts`, and by `layout/plan.ts`; `layout.ts` only re-exports it [Doc: grep, 2026-12-01]. Each call passes
  `borderBoxOf` of the computed style it holds: the content box with the padding and the border added under
  `box-sizing: content-box`, unrounded (`offsetWidth` rounds to whole pixels). A `calc()` of percentages and pixels is their
  sum; any other value reads as 0, with a development report.
- Development warns once per element when a play of the new model writes `transform` on an element that has a layout
  binding: "the layout corrects translate and scale, not transform: use the shorthands".
- **Where the warning lives** [Design; §12, ruling 3]. The play checks, not the layout. Every claim of the new model
  enters the registry by `hold`, `play` or `drive` (a legacy binding enters by `external` and is not checked), so the
  check is one report of `claims/reports.ts`, called from `claims/registry.ts` when the frames of such a claim write
  the channel `transform`. It asks the layout through the door the registry already uses for `isFlying`,
  `layoutEngine()` of `layout-loader.ts` [Doc: `claims.ts`], and one new export of `layout.ts`,
  `hasLayout(element: HTMLElement): boolean` (the element has a layout binding: `trackLayout` follows it). While the
  layout engine is not loaded nothing is corrected and nothing is reported; a binding that arrives after the claim is
  reported when the claim next starts. The layout modules do not read the claims.

### 3.9 Which test checks a timing

The twin tests of step 3/8 build their reference with `planTiming` and `resolveWaapiTiming` (`stateTimingOf` [Doc]): two
twins that share a wrong timing agree. They stay, for what they prove: no discontinuity. **A timing is proved by an
oracle** [Design]:

```ts
// test-utils/oracle.ts
/** The value a spring gives at `ms` of real time, from its params written in the test, at a scale. */
export function springOracle(
  params: SpringParams,
  span: { from: number; to: number },
  scale?: number,
): (ms: number) => number;
/** The value a curve gives at `ms`, from its duration and its cubic-bezier points written in the test. */
export function curveOracle(
  curve: {
    duration: number;
    points: readonly [number, number, number, number];
  },
  span: { from: number; to: number },
  scale?: number,
): (ms: number) => number;
/** Pauses the animation of `property` on the element, seeks it to each instant, and compares the computed value with the oracle. */
export function expectFollows(
  element: Element,
  property: string,
  oracle: (ms: number) => number,
  instants: readonly number[],
  tolerance: number,
): void;
```

- The oracle imports `springOffset` (the formula) and nothing that plans or routes a timing. **The params, the duration
  and the scale are literals in the test**: the params from `scripts/spring-source.json`, the duration from the settle
  time the generator computes (`spring-data.generated.ts`, pinned by `tokens.spec.ts`: 360, 435 and 231 ms, not the
  fallback column of `spring-source.json`), and for a held state the free spring the state tween sizes by its travel
  (230.518 ms for a hover of 0.04). A token that changes makes the test fail, which is intended (corrected 2026-12-01,
  `a8b19d12`).
- The animation is found with `element.getAnimations()` and its effect's keyframes, paused, and sought with
  `currentTime`: no real time. The tolerance of a spring case is `SPRING_EASING_TOLERANCE × span + 5e-4`: `NO_JUMP`'s base hides
  a spring's overshoot on a small travel (corrected 2026-12-01, `a8b19d12`).
- Every trigger has at least one oracle case (§7.2, O1 to O7); a new trigger of step 5/8 arrives with its own.

### 3.10 The compositor, automated

S 8/10 was a manual read in DevTools and was not done [Doc: the report, §3]. It becomes `compositor.browser.spec.ts`,
which runs in Chromium only (the other engines skip it by name) [Design]:

- **The reader**, `test-utils/compositor.ts`: a CDP session (`cdp()` of `vitest/browser` [Hyp: Vitest 4 with the
  Playwright provider]) records a trace with the animation categories, and returns, for each animation started during
  the record, whether it ran on the compositor and the failure reason when it did not [Hyp: the `Animation` trace events
  carry `compositeFailed` and `unsupportedProperties`, which is what DevTools shows].
- **It calibrates itself**: two controls run first, a plain `opacity` animation (expected composited) and a plain
  `width` animation (expected not). If the reader does not tell them apart, the second method is tried (`LayerTree`:
  the compositing reasons of the element's layer), with the same controls. If both fail, the file reports
  "no reading" instead of passing, the check stays manual, and the controller does it once by hand with the procedure
  of the step 3/8 spec's §4.4. No case below is judged without its controls.
- **The cases** are K1 to K6 of §7.2. They record; only the controls, K4 and K6 can fail.
- "Holds stay off the main thread" is K4: with one held element and nothing else moving, two seconds of trace show no
  more main-thread animation frames than the same page without the hold, within two.

### 3.11 Weight

The policy of the step 3/8 spec's §6.6 applies unchanged: measured, reported, never a limit.

- **A known move, said in advance** [Test]: `@udixio/motion/animate` imports the registry and the player statically
  (§5.3), so every page with a Udixio component that animates loads them, where today it loads 10.0 kB
  [Doc: the report, §5.1]. The figure is in `size-report.json` at the commit that moves `animateStyle`; its message
  names it.
- **The reference pages become a script of the repository**, `scripts/page-weight.mjs`: the React page "presence +
  hover" and the plain JavaScript page "attach + engine + states", bundled as
  `docs/superpowers/reports/2026-11-29-motion-weight-comparison.md` describes (esbuild, minified, tree-shaken, gzip,
  React external; the static load, and the sum of the chunks). The script of that report was kept outside the
  repository [Doc: its last line], so its 42.3 kB cannot be reproduced. Both pages are measured at the first commit of
  the step and at its last; the report gives both beside Motion's 34.3 kB and 28.1 kB.
- The step's report has the table of the step 3/8 spec's §6.6 (f).

### 3.12 The budget audit

A reading task, with no code [Design; the step 3/8 spec, §6.6 (e)]. It is advanced research: Opus, effort `medium`,
with a Sonnet review of the rows that claim nothing was given up; the restorations it proposes are implementation, for
Haiku [Doc: `AGENTS.md`, Subagents; §12, ruling 5]. Its output is
`docs/superpowers/reports/2026-12-01-motion-budget-audit.md`: one row per commit of `packages/motion` whose message or
diff cites a budget, a ceiling, a limit or a weight in kB (`git log -i --grep` on those words, and `-S` on `budget` and
`limit` in `.size-limit`; about sixty commits by a first grep [Doc: 2026-12-01]), with: what it changed; whether a
behaviour, a message or a clearer structure was given up; what restoring it would take. Rows that only moved a figure
are listed in one line. Known candidates: `045b79d9` (the deferred presence keeps its state in fewer values),
`aaf1be07` (definitions validated in development only), `ed122722` and `ef8941f1` (loaded on demand), `e1c18883` and
`6eec8163` (the engine entry; `defineTrigger` and `readMotion` out of the main entry). Nothing is undone without the
maintainer (§10, question 3). His answer is to restore every behaviour that was given up; the restorations cannot be
sized before the audit exists, so gate 1/2 turns each row to restore into a task of group F.

---

## 4. The split per axis

### 4.1 When a property splits, and when it merges

The decision of the step 3/8 spec's §4.2 stands: **a property is animated whole as long as one claim needs it, and
split per axis only while two need its two axes** [Design]. A property of an element (`translate` or `scale`) is split
when, in one task:

- (a) the top claim of one of its channels and the top claim of the other are two claims, unless both are kept frames
  (level 2): the kept frames of a property are data that one hold shows, so they count as one claim here and never
  split a property by themselves (§12, ruling 17); or
- (b) one play has its two channels in two timing groups (`timingBy`, §3.1); or
- (c) a claim must hold, keep or hand back one channel while another claim is the top of the other.

Case (b) is asked by a claim that animates an axis: it will be the top of one of the axes it writes, and it plays a
transition there. A claim that is covered on both axes makes no animation, and one whose channels all change at once
makes a hold: neither has two timings to play, so neither splits a property by (b), whatever its plan says (§12,
ruling 19). Such a claim still counts for (a) and (c), as any claim does.

**A claim that starts is counted before it shows** (§12, ruling 19). Before a hold or a play records its claim, the
registry reads the tops the two axes will have with it. When they ask for a split, by (a) or by (b), the split is
entered first, with the claims that are already there, and the claim is then recorded by axis and shown on its own
axis. The claim is never shown on the whole property for part of a task, so what the other axis shows is carried by
the split as it stands (a twin, or a state tween with its velocity, §4.4), its claim is not covered and its handle
does not settle, and the new claim starts on its axis as on any property of one channel: from its first keyframe when
that axis is idle. Whether a property splits does not change, only the instant: the question is the same, asked on the
tops as they will be. A split that no starting claim causes (a release, an end, a cancel, a settle) is decided after
the work of its call, as a merge is.

It merges, in one task, when one claim at most is left on the property, it has one timing group there, and nothing is
still being handed back on an axis: each animation of a transition that runs is replaced by its whole twin, with the
timing and the `startTime` of its original, as it was split (S 4/10, read the other way). A play that repeats and runs
as a pair (§12, ruling 14) merges while it runs, as two whole animations: the merge does not wait for it (§12, rulings
17 and 19). The transitions of the claim that is left merge when its axes can be twinned index by index: each axis
that plays a transition plays the same number of animations, and the animations of one index have the same keyframe
offsets, duration, delay, iterations, direction and easing [Doc: `claims/split-merge.ts`, `mergeable`]. Axes that
differ in any of these would move at the merge, so the property stays split until those transitions end. A return that
no claim owns any more, and a return to a kept frame, are case (c) until they end, so the merge waits for them (§12,
ruling 17). A handle whose end causes a split or a merge settles after it: when `finished` resolves, the property is
in the form it keeps.

- **A legacy claim holds both channels and is never split** (the step 3/8 spec, §5.1); a claim on the other axis of a
  property a legacy binding animates is covered, as today.
- **Without `CSS.registerProperty`** nothing splits: the covering of step 3/8 stays (the higher claim holds the
  property), and development reports it once per document.
- **The third value** of a `translate` or a `scale` (`base.z`, `base.scaleZ` [Doc: `axis-base.ts`]) is not a channel:
  the bridge carries it as it was read when the split began.
- **The split is loaded on demand** (§12, ruling 23; the maintainer agreed on 2026-12-02). Its code is an entry of its
  own, `@udixio/motion/axis-split`, which the engine asks for the first time an element may need it: when the motions
  noted on that element write one axis of a property without the other and another motion writes the other axis, or
  when a motion times the two axes of a property apart. That is known when a motion is defined, read or attached,
  before its first play. Until the entry has landed nothing splits, exactly as in a window without
  `CSS.registerProperty` below: the covering of step 3/8 applies, and a property whose claims ask for a split is
  split in the task the entry lands, as a split that no starting claim causes. Every rule of this section, the order
  of "a claim that starts is counted before it shows" included, is the rule of a page that has the entry; a page that
  imports the entry itself has it from its first frame. Known and not fixed: a single claim that times its two axes apart and is already running when the entry lands plays unsplit for its whole run.
- **Not "split always"**, whatever F 1/5 shows [Design]. Split everywhere would put a bridge on every animated element
  and make the costs below permanent, for no user-visible gain; so the compositor read confirms or corrects a
  sentence of the docs, and gates nothing.

**Costs, accepted** (those of the step 3/8 spec's §4.2, re-read):

- While it is split, a property is animated on the main thread [Hyp, fact 8; F 1/5 records it].
- Under its claims, each axis holds its underlying value as it was read before the split (§4.2), until the merge: a
  breakpoint that changes the rest `translate` of a split element is seen at the merge.
- A CSS transition of the author on a split property: none starts (F 4/5, §4.6).
- The bridge is made again in each frame while an axis moves, and holds a compositor layer in Chromium (§4.6).

### 4.2 The mechanism

The four registered custom properties of the step 3/8 spec's §4.2, unchanged: `--udx-motion-axis-x` and
`--udx-motion-axis-y` (`<length-percentage>`, `0px`), `--udx-motion-axis-scale-x` and `--udx-motion-axis-scale-y`
(`<number>`, `1`), `inherits: false`, registered the first time a property splits in a window; an
`InvalidModificationError` is another copy of the package and is ignored [Test: S 6/10].

- **The bridge is a hold, refreshed** [Design, on F 3/5; §4.6]: one zero-duration filling animation, persisted, whose
  keyframe is `translate: var(--udx-motion-axis-x) var(--udx-motion-axis-y)` (or the `scale` pair), made by
  `holdKeyframe`. It stays for as long as the property is split and is cancelled at the merge. Firefox and WebKit
  compute such a keyframe once [Test: F 3/5 (a)], so the registry **makes the bridge again** (the old one cancelled and
  a new one created, in one task) whenever an axis under it has changed, in every engine:
  - in the task of each registry operation that changes an axis of a split property (entering, a play, a hold, a
    release, a seek, a cancel), so that a read in that task is right;
  - in each frame while an axis of the property has a running animation or a driver whose time changed since the last
    refresh, and in one more frame after the last one ends, whatever the axes show: a browser may have computed the bridge of the last move against lagging style (A11). A bridge is never made while a layout flight runs above it, since it would cover the flight: it is made in the first frame or operation after the flight, and the frames of the window go on until then. One ticker per window serves every split property, and stops when none moves. The ticker is a target-less animation of one
    millisecond, started at the current time, not a frame callback: its finish comes in the step that updates the animations, before
    the frame callbacks of the page, so the bridge is refreshed before what a page reads in its own callbacks. A frame callback of
    the registry would run after the page's callbacks registered first, which in Firefox and WebKit, where a held bridge is frozen,
    read the bridge of the frame before [Test: F 3/5 (e); ruling 18]. A ticker that the page cancels is made again at the next frame.
    A registry whose element is no longer connected is left out of the frame: no bridge is made and no ticker is asked for, and the
    next call that refreshes its bridges serves it again.

  A refresh reads the axes of each bridge that is due before it makes that bridge again: the read flushes the style, and Firefox computes the new keyframe from the axes as they were at the last style flush [Test: F 3/5 (c)]. An axis at rest costs nothing.

- **What is under an axis is a hold too** (§12, ruling 17): the custom property of each axis holds the axis's
  underlying value, which is what the element shows on that axis with nothing of the registry on it. That is the base
  of the lowest claim that writes the axis, read before that claim's first animation; for an axis no claim writes, it
  is the value read from the computed style when the split began, which is the same thing. It is not the value the
  axis shows at the split: under a claim that value is the claim's, and a release that ends on what is under it would
  never come back to rest. This hold is made first, so that everything of the claims is above it. Nothing is written
  in the `style` attribute (§1.3, deviation 5).
- **What a split shows outside** (§12, ruling 17): the computed value of the property at every frame; nothing left
  when no claim is left (`getAnimations()` empty, the `style` attribute untouched: A3); and `claims()`, with `top`
  per axis. How many animations a split property carries, and in which order `getAnimations()` lists them, is the
  mechanism: it is five today and no test outside `channel-split.browser.spec.ts` reads it. A whole property is
  unchanged: one hold, or one transition, per property.
- **Entering**, in one task, in this order: read the axis base; register the properties; create the hold of each axis's
  underlying value, before any twin, since a hold made after a twin on its axis would hide it; key the claims by axis; for
  the transition or the hold of the property that is shown, create its twin on each axis that its top claim is on top of
  (same keyframes, same timing, same clock, so the same progress) and give the twin the claim's start; create the bridge;
  create the holds, or the transitions from the values shown, of the axes that were covered (they read their base through
  the bridge, which shows their rest: no twin is on such an axis); cancel the original last. The bridge comes before the
  arrivals, and the original after them, so that a failure of an animation before the cancel can still be undone: the holds
  at rest, the twins, the bridge and the arrivals are cancelled, the claims get their keys and fields back, and the property
  shows what it showed (`claims/split-undo.ts`). When a claim that starts causes the split, the split is entered before
  that claim is recorded (§4.1), so a failure leaves the claims as they were too: the claim that asked is not recorded,
  and its call throws (§12, ruling 19). [Test: S 4/10 passed in the three engines with an inline bridge; A2 repeats
  it with the refreshed hold; the throwing-animate cases of `channel-split.browser.spec.ts`.]
- **While split**, each axis is an ordinary one-channel property: every rule of the registry applies to its custom
  property, the live end keyframe and the driver included [Test: S 3/10 (b)]. `claims()` already lists a view per
  channel [Doc: `ClaimView`]; `top` is now true per axis.
- **In whole mode** nothing changes: the axis a motion does not name keeps the value read when the claim's first
  animation was created.

### 4.3 Interfaces

```ts
// channel-split.ts: the mechanism; it imports keyframes.ts and axis-base.ts only
export type AxisChannel = 'x' | 'y' | 'scaleX' | 'scaleY';
export type SplitProperty = 'translate' | 'scale';
export interface AxisProperty {
  readonly name: `--udx-motion-axis-${string}`;
  readonly property: SplitProperty;
  readonly syntax: '<length-percentage>' | '<number>';
  readonly initialValue: string;
}
export const AXIS_PROPERTIES: Readonly<Record<AxisChannel, AxisProperty>>;
/** Registers the four properties in a window, once. False when the window cannot register a property. */
export function registerAxisProperties(
  view: Window & typeof globalThis,
): boolean;
/** WAAPI keyframes that write a split property, rewritten to write its axis properties. Pure. */
export function axisKeyframes(
  keyframes: readonly Keyframe[],
  property: SplitProperty,
): Keyframe[];
/** The keyframe of the bridge of a property, with the third value of the base when it has one. Pure. */
export function bridgeKeyframe(
  property: SplitProperty,
  base: AxisBase,
): Keyframe;
/** What is on top of a channel: the claim, and its timing group there. */
export interface ChannelTop {
  readonly claim: object;
  readonly group: object;
}
/** Whether the two channels of a property need the split: both have a top, and the claims or the groups differ. Pure. */
export function splitNeeded(
  tops: readonly [ChannelTop | undefined, ChannelTop | undefined],
): boolean;
```

- `claims/split.ts` is the registry's side: it keeps, in `RegistryState`, the set of split properties of the element,
  calls `splitNeeded` whenever a claim starts, stops or is covered on a channel of `translate` or `scale`, and enters or
  merges. `claims/split-bridge.ts` owns the bridges: it makes one, makes it again (§4.2) and cancels it, and holds
  the ticker of the window; `split.ts` and the files that change an axis call it, and nothing else does. The other files of `claims/` ask it one question, "is this property split", and take the channel as their
  unit of covering when it is.
- `ClaimRegistry` keeps its seven methods (`hold`, `play`, `drive`, `external`, `settle`, `claims`, `forget`
  [Doc: `claims.ts`; this spec first wrote five]) and their signatures, in this group and in group D (§12, ruling 2); only the sentences "until step 4/8" leave their
  comments. The `engine` entry exports `springEasing`, the axis names (`AXIS_PROPERTIES`, from `axis-names.ts`) and the
  types of `channel-split.ts`; the functions of `channel-split.ts` are exported by the `axis-split` entry, which is the
  one that holds them (§12, ruling 23).
- **No file that the engine loads imports the split** (§12, ruling 23). `claims/split-port.ts` is the registry's one
  door to it: the other files of `claims/` call the port, the port calls the functions that the `axis-split` entry
  provided through `feature-loader.ts` (`provideAxisSplit`, `axisSplitModule`), and answers as a registry with
  nothing split while they are not there. `player.ts` rewrites its keyframes through `axisSplitModule()` in the same
  way. A static import of `claims/split*.ts` or of `channel-split.ts` from a file of the engine is a defect, which the
  closure test of the build catches.
- The reserved prefix `axis-` for trigger names is already in place [Doc: the step 3/8 spec, §4.2].

### 4.4 The spring of a held state on a split axis

The state tween moves the components of `translate`, `scale`, `rotate` and `opacity` and declines any other property
[Doc: `state-tween.ts`, `SPRING_PROPERTIES`]. On a split property its request carries an axis property, so it would
decline, and a hover on `y` beside a presence on `x` would lose its velocity. `SPRING_PROPERTIES` gains the four axis
properties, one component each, with the unit rule of their syntax [Design]. Their live end (an offset added to what
is under) is F 5/5: the three engines sum, for both syntaxes (§4.6), so the tween plays the live end of an axis
property everywhere and has no branch that declines it.

A state tween that runs when its property splits, or merges, is carried across with its position and its velocity:
the tween is started again on the axis property (or on the whole one) from the value and the velocity it has in that
task, as an interruption starts one. A twin cannot do it, since the tween's keyframes are sampled for one travel.
The tween that is carried is the one the property shows when the split is entered [Doc: `claims/split.ts`,
`carryOver`]. It is why a split that a starting claim causes is entered before that claim shows (§4.1; §12, ruling
19): shown first on the whole property, a higher claim on the other axis replaces the tween, its state is settled as
covered, and the split finds nothing to carry.

### 4.5 The facts to establish first (gate 1/2)

Added to `engine-facts.browser.spec.ts` (F 3/5 to F 5/5, the three engines; DOM and WAAPI only, no code of the
package) and to `compositor.browser.spec.ts` (F 1/5 and F 2/5, Chromium). Tolerances: those of the spike.

| Fact  | What is read                                                                                                                                                                                                                                                                                                                                              | What it decides                                                                                                                                                                                                                                                 |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F 1/5 | S 8/10 (a): a whole `translate` animation, then the same in split mode: composited or not, with the reason.                                                                                                                                                                                                                                               | Nothing in the code (§4.1). It turns fact 8 into [Test] and writes the docs' sentence on split mode. If a whole `translate` played by the registry is **not** composited, it is a defect of its own, reported to the designer with the reason.                  |
| F 2/5 | S 8/10 (b): one hundred elements, each held by a zero-duration filling hold of `scale`, at rest for two seconds: the number of compositor layers, against the same page without the holds. Then one other element animates for two seconds: its frame times (the median and the longest), against the same page without the holds, itself measured twice. | Nothing by itself: a hold is a finished animation and should promote no layer [Hyp]. The count has no threshold, and a count that grows does not reopen question 1 of §10: it is reported at gate 1/2, page against page, with the frame times (§12, ruling 6). |
| F 3/5 | A filling hold whose keyframe is `translate: var(--udx-motion-axis-x) var(--udx-motion-axis-y)`, above two animations of the axis properties sought to 25, 50 and 75 %; the same for `scale`, and with a percentage.                                                                                                                                      | Pass in the three engines: the bridge is a hold. Fail in one: the bridge is written inline in every engine (one behaviour), with the inline value removed at the merge; the registry's invariant "nothing inline" then has this one exception, said in §8.      |
| F 4/5 | The element has `transition: translate 200ms` (then Tailwind's `transition`, then `all`). In split mode an axis animates for 300 ms: the `transitionrun` events are counted, and the value is read at each frame.                                                                                                                                         | None counted and no frame off its reference: nothing. Otherwise: when a property splits on an element whose computed `transition-property` covers it with a duration above 0, development reports the element once, and the Troubleshooting page says why.      |
| F 5/5 | `composite: 'add'` on a registered `<length-percentage>` property (`10px` on an underlying `5px`, then on `50%`) and on a `<number>` one (`0.5` on `2`).                                                                                                                                                                                                  | The three sums are written down. Where the sum is the arithmetic one, the tween plays the live end of an axis (§4.4); elsewhere it declines it.                                                                                                                 |

S 2/10 and S 4/10, which waited for this step [Doc: the step 3/8 spec, §4.4], join the file as they were written.

The table is kept as it was written before the facts were read. §4.6 is what they decided; it overrules the row of
F 3/5 (its fallback, the inline bridge, fails a reading the row did not foresee) and corrects the hypothesis of F 2/5.

### 4.6 The verdict (gate 1/2, 2026-12-01)

Read in the three engines by Task 3/54 (`engine-facts.browser.spec.ts`), in Chromium by Task 4/54
(`compositor.browser.spec.ts`), and by the designer's own run of the candidates for the bridge (DOM and WAAPI only;
Task 3/54 carries those readings into the facts file before it is merged).

```ts
// The decision constants of the split, as every brief of group C quotes them.
const BRIDGE = 'refreshed-hold'; // every engine: one path
const TRANSITION_REPORT = false; // no report, no Troubleshooting sentence
const AXIS_LIVE_END = 'sum'; // the three engines, <length-percentage> and <number>
```

**What was read** [Test]:

| Reading                                                                                | Chromium                           | Firefox                                      | WebKit                    |
| -------------------------------------------------------------------------------------- | ---------------------------------- | -------------------------------------------- | ------------------------- |
| S 2/10; S 4/10 (largest deviation across the switch)                                   | pass; 0 px                         | pass; 0 px                                   | pass; 0.2 px              |
| F 3/5 (a): a `var()` hold made once, its axes sought                                   | follows                            | frozen at its first value                    | frozen at its first value |
| F 3/5 (b): the hold made again after a style read, in the task of the seek             | follows                            | follows                                      | follows                   |
| F 3/5 (c): the hold made again with no style read first                                | follows                            | one refresh late (3.4 px at 60 px in 300 ms) | follows                   |
| `setKeyframes` with the same keyframe, in place of a new hold                          | follows                            | frozen                                       | follows                   |
| A write of `currentTime`; a hold that runs (a long duration) in place of a filling one | follows                            | frozen                                       | frozen                    |
| F 3/5 (d): an inline bridge, under each of the three author transitions of F 4/5       | 1 `transitionrun`, up to 80 px off | 1, up to 42 px off                           | 1, up to 78 px off        |
| F 4/5 with the refreshed hold, an axis from 40 px to 100 px in 300 ms, each transition | 0 runs, 0 px off                   | 0 runs, 0.004 px off                         | 0 runs, 0 px off          |
| F 5/5: the three sums                                                                  | `15px`, `calc(50% + 10px)`, `2.5`  | the same                                     | the same                  |
| One hundred split elements that move: script time of the refresh per frame (median)    | 1.2 ms                             | 2 ms                                         | 2 ms                      |

1. **`BRIDGE`: a hold that the registry makes again, in every engine** [Design]. The row of F 3/5 said "fail in one:
   inline in every engine". It is overruled by a reading its author did not have: **an inline bridge starts the
   author's CSS transition in the three engines** (F 3/5 (d)), on the very declarations Tailwind's `transition` utility
   writes, and the element then runs up to 80 px off its path. That is the defect S 10/10 found for an inline hold,
   and the reason the registry writes nothing inline. The alternatives, and what each costs:
   - _Inline everywhere_: no ticker and no added layer, but broken under any author transition that covers
     the property, and the one exception to "nothing inline" (A3 could no longer read the `style` attribute). Refused.
   - _The hold made again only where it freezes_: saves about 1 ms per hundred moving split elements in Chromium, and
     costs a probe at the first split of a window (an element inserted in the page and two forced style reads) or a
     user-agent test, and two paths to test. Refused: one behaviour, as the row itself asked.
   - _`setKeyframes`, a write of `currentTime`, a running hold_: each fails in an engine (the table).
   - _A hold of literal values read from the axes at each refresh_: follows in the three engines too, at the same
     cost, but is wrong between two refreshes in every engine, where the `var()` hold stays right in Chromium.
     Refused.
   - **The `var()` hold made again after one style read** follows in the three engines, starts no transition, writes
     nothing inline, and keeps `bridgeKeyframe` and §4.3 as written.

   Its costs, accepted: one ticker per window while a split axis moves (§4.2, ruling 18); one forced style read per refresh
   (once for the document, before the bridges are made: not one per element, which measured 3 to 8 ms per hundred);
   one animation object per moving split property per frame (the script time of the table); a few tens of lines in
   `claims/`, whose weight is reported with group C. A split property is already animated on the main thread (F 1/5),
   so no compositor path is lost. In Chromium the bridge holds a compositor layer for as long as the property is split
   (F 2/5, below).

   **When the refresh can go**: F 3/5 (a) asserts the reading of each engine. The day Firefox and WebKit follow a
   `var()` hold, that fact fails, and the refresh is removed by a decision of the designer.

2. **`TRANSITION_REPORT`: false** [Test]. F 4/5 as first written measured nothing in Firefox and WebKit, where its
   bridge never moved. It is measured again with the refreshed hold, on an axis that starts away from rest (the case of
   a split entered at 40 %): no `transitionrun`, no `CSSTransition` in `getAnimations()`, every frame on its
   reference, in the three engines and under the three declarations. By its row: nothing. No report is written, the
   Troubleshooting page gains no sentence, and A11 expects no `transitionrun` and each frame on the axis.

3. **`AXIS_LIVE_END`: `'sum'`** [Test], for both syntaxes in the three engines; `calc(50% + 10px)` is the arithmetic
   sum of a percentage and a length. The tween plays the live end of an axis property everywhere (§4.4). The branch
   that declines it is not written: F 5/5 asserts the three sums, so an engine that changes one is seen there.

4. **How the facts are committed** [Design]: as recorded facts that assert the reading of each engine, the way the
   step 3/8 fact S 11/11 does, so that the file passes in the three engines and an engine that changes is seen.
   F 3/5 (a) expects "follows" in Chromium and "frozen at the first value" in Firefox and WebKit; (b) expects
   "follows" in the three, for pixels, a percentage and the scale pair; (c) expects "one refresh late" in Firefox and
   "follows" elsewhere; (d) expects at least one `transitionrun` in the three. F 4/5 uses the refreshed hold and
   expects none. F 5/5 expects the three sums. One more reading is recorded with no expectation: the script time of a
   refresh of one hundred split elements, made after one style read for the document.

5. **F 1/5** [Test, Chromium]: a whole `translate` played alone is composited. In split mode the axis property is not
   (`compositeFailed 8192`: a custom property), which turns fact 8 into a test. The docs' sentence stands as §8.1
   wrote it: "While two motions share `translate` or `scale`, that property is animated on the main thread." The
   bridge is a new animation in each frame, so nothing of a split property is left to the compositor.

6. **F 2/5** [Test, Chromium]: **the hypothesis "a hold promotes no layer" is refuted.** One hundred zero-duration
   `scale` holds give 106 compositor layers against 4 without them; each hold's layer carries the reason
   `ActiveScaleAnimation`. They run no main-thread animation frame (0 in a second, with and without; the `width`
   control gives 60). The frame times of one other animation: a median of 16.66 to 16.67 ms in every run; the longest
   frame 17.25 to 17.38 ms with the holds, 17.04 to 20.31 ms without. By ruling 6 a regression is a difference larger
   than the one between two runs without the holds: those differ by up to 3.27 ms, and the holds add at most 0.34 ms
   to the best of them. **It is noise; nothing goes back to the maintainer but the figures.**

   What the layers change: **no mechanism of §4 or §5.** A layer is not something a user sees (ruling 6), question 1 of
   §10 was answered knowing the cost was to be measured, and §6.1 keeps the reversal cheap. Three things are written
   differently:
   - The docs' sentences on the cost of a hold (§8.1, "kept frame") may not say or imply that a hold is free: in
     Chromium, an element that keeps a frame of `translate`, `scale`, `rotate` or `opacity` stays on a compositor layer
     of its own until the frame is removed. Removing it (`null`, `atEnd: 'release'`) gives the layer back.
   - K5 (gate 2/2) records the layer count per kind of property kept (one that the compositor animates, and a size),
     since F 2/5 read `scale` only, and a screenshot of the page with and without the kept frames: a difference a user
     can see (text rendering on a promoted layer) is the one figure that would go back to the maintainer.
   - In split mode the bridge is one such layer per split property, for the time of the split only; the holds of the
     axes are on custom properties and promote nothing.

7. **The two measures of the reader are confirmed** [Design]. `mainThreadAnimationFrames` counts the `AnimationFrame`
   events that begin in the trace: the frames in which the main thread served animations, calibrated both ways by K0
   (60 for `width`, 0 at rest). A frame callback of the page asks for such a frame too [Hyp], so a case that uses it
   runs none of its own while it records. `frameTimes` takes the intervals between `MainFrame.Draw` events: the cadence of the frames that
   reach the screen, which is what a user sees and what a layer count could slow. It does not see a late main thread
   (the compositor draws the last commit on time), so the cost of a main-thread animation (K2, the refreshed bridge)
   is read from the duration of its `AnimationFrame` events, not from those intervals.

---

## 5. `animateStyle` on the registry

### 5.1 The surface

```ts
// animate.ts, exported by @udixio/motion/animate
export function animateStyle(
  element: MotionElement,
  what: StyleKeyframe | readonly StyleKeyframe[] | MotionSource,
  options?: AnimateStyleOptions,
): MotionHandle;

export interface AnimateStyleOptions {
  timing?: Timing;
  timingBy?: Readonly<Record<string, Timing>>;
  delay?: number;
  /** Infinity is allowed here: the loop of a component. */
  iterations?: number;
  alternate?: boolean;
  /**
   * Where the play starts: true, from the values the element shows; false, from the first keyframe as written, even
   * when the property shows another value. True by default for a single keyframe, false for a list.
   */
  carry?: boolean;
  reduced?: ReducedForm;
  /** What the play leaves at its end; 'keep' by default. */
  atEnd?: 'release' | 'keep';
  /** Whether motion-start and motion-end are dispatched; false by default. */
  events?: boolean;
  /** Go to the end frame now, with no motion; false by default. */
  atOnce?: boolean;
}
```

- **A motion or keyframes.** A string is a motion name; an object with `name` and `spec` is a `MotionRef`; an object
  with a `keyframes` key is a spec (no CSS property has that name); anything else is keyframes. An option wins over the
  same key of the motion. A name that is not defined yet waits for its definition and touches nothing, as
  `Attachment.play` does [Doc: `attachment.ts`, `playWhenDefined`]. A motion the new model cannot play (§3.7, a layout)
  plays nothing and is reported once.
- **It is a manual play**: an event at level 8, named by the component that reserves the element (`ownerOf`), else
  `animateStyle`. Among events the last started holds a channel. So a call no longer cancels **the whole** of an
  earlier call that shares one property with it [Doc: `animate.ts`, `interrupt`]: the earlier one keeps its other
  channels. No core caller relies on the old rule: each of them replays the same set of properties [Doc: the calls].
- **The default timing** is the event default of the model's §3.1.3, per property (§1.3, deviation 3).
- **`reduced`** takes every reduced form (`ReducedForm`, one type); its default stays `end`, and `start` for an
  infinite play [Doc: `animate.ts`]. `--udx-motion-scale` multiplies the duration and the delay; 0, the policy and
  `--udx-motion: none` give the reduced form at once, kept as `atEnd` says.
- **`carry`** is where the play starts, and the caller's word is obeyed (§12, ruling 21). `true` is the player's
  `from: 'current'`: the play starts from the values the element shows, read before anything is replaced, and with
  several keyframes they take the place of the first one. `false` is `from: 'first'`: each channel the first keyframe
  writes starts on the value written, **whether the property is idle or shows something** (a kept frame, a state, a
  play that runs); when the two differ the element jumps there, on purpose, in the task of the call. It is the default
  for a list, as before this step: a call made again while it plays starts again from its first keyframe. A channel
  the first keyframe leaves out starts from the value shown, whatever `carry` is (§3.1). A single keyframe with
  `carry: false` has no start written: it starts from what is under the play (the frame kept or held under it, else
  rest), by the rule of §3.1 for a start that writes nothing. `animateStyle` gives the choice to
  `ClaimRegistry.play` as its option `from`; a play that gives none (every trigger) keeps the rule of §3.1, which
  the registry applies: `'current'` over a property that shows something, `'first'` over an idle one. `animate.ts`
  reads no value of the element for it and builds no keyframe.
- **`atOnce`** [Design]: the play is the end frame (§3.1), now, as a reduced `end` is, whatever `reduced` says. Its
  handle is settled, `'finished'`. It is `ClaimRegistry.play` with the plan that has no timing group, which ends inside
  the call that makes it: the way a reduced `end` is set today [Doc: `AT_ONCE_PLAN`, `attachment.ts`]. That constant
  moves to `timing-plan.ts`, so that `animate.ts` does not import the attachment for it (§12, ruling 2). It is what a component uses to set a state with no motion (§6); it is the word the
  registry already has for a channel that changes with no transition [Doc: `ClaimRegistry.hold`].
- **`atEnd`** is the model's (§3.5), and `animateStyle` adds nothing to it (§12, ruling 25). `'keep'`: the last
  keyframe becomes the kept frame of each channel it names, in place of the one the channel had. `'release'`:
  what the play wrote is removed and **what is under it shows, a kept frame included**, whoever kept it: an earlier
  call that kept, a value set with `atOnce`, or the end of a play that kept and that this play covered while it ran
  (the registry keeps that end as data when the play is covered [Doc: `claims/kept.ts`, `coverEvent`]). So a play
  that releases is one that ends on what is under it (a shake over a kept position). A `release` never removes a
  kept frame; a play that must end on rest over a kept frame keeps, and its caller gives the channel back with a
  `null` when it has ended.
- **A handle.** `cancel()` before the end stops the play and leaves nothing of it: what is under shows, a kept frame
  included. After the end it does nothing. `reverse()` plays the play backwards from where it is, on its own
  animations and on one clock for all its properties (§12, ruling 22; approved by the maintainer on 2026-12-02, question 5
  of §10): the play then ends on its first keyframe as written, which `keep` keeps; a single keyframe reversed to its
  start keeps nothing, and what is under it shows. Called again, it plays forward again. In the task of the call it
  ends at once, and on a play that has ended, or that was set at once, it does nothing.
- **`events: true`** dispatches `motion-start` and `motion-end` with the trigger `manual`, under reduced motion too.

### 5.2 What a kept frame is

- **A held animation at level 2**, one per property, made by the registry (`play` with `'keep'`): nothing is written in
  the `style` attribute [Doc: the model, §3.5; `holdKeyframe`]. Without `Element.prototype.animate` (jsdom) the hold is
  inline, as every hold is there [Doc: `player.ts`, `inlineHold`], so the adapters' unit suites read what they read
  today.
- **`null` and an `auto` size keep nothing, and remove the kept frame of their channel**: what is under shows (the
  stylesheet, or an inline value). An `auto` width, height, inline-size or block-size is measured to pixels for the
  play; the measure moves from `animate.ts` to `player.ts` (`measuredKeyframes(element, keyframes)`), so that
  any motion may end on `auto`.
- **What the measure reads** [§12, ruling 20]: the size the property has when it is `auto`, whatever animation is on
  the element. The measure writes `auto` inline as an important declaration, reads the computed size and restores the
  inline value and its priority; an important declaration is above every animation in the cascade, so a hold, a kept
  frame or a transition on that size, or on its logical or physical twin, does not change what is read. The values the
  play starts from are still the ones shown: only its `auto` end is read above the animations.
- **Who carries them** [§12, ruling 2]. No method is added to the registry. For a `null`, `play` with `'keep'` does it
  today: it releases the kept frames that the `null`s of its last keyframe clear, at its end and when it is covered
  [Doc: `endEventOn`, `coverEvent`, `clearedChannelsOf`]. For an `auto` size, the frames keep `auto` as written down
  to the player: `playPlan`, through which the registry plays, measures it with `measuredKeyframes`; and
  `clearedChannelsOf` of `keyframes.ts`, the one function the registry asks what a frame clears, counts an `auto` size
  with the `null`s. The four size names are one export of `keyframes.ts`, read by both. No file of `claims/` changes
  [Hyp: a channel kept and then released in the same call leaves nothing; case S4 proves it]. The registry creates the
  play before it cancels what the play replaces, so the measure is made under the animation it replaces: that is why
  the measure reads above the animations, and the order of the registry does not change (§12, ruling 20).
- **Two things remove a frame `animateStyle` kept**: a new `keep` on the channel, and a `null` (or an `auto` size). A
  `release` is not one of them: it shows the kept frame again (§5.1; §12, ruling 25). The model's third, the detach of the binding, does not exist here: `animateStyle` has no attachment, so a component
  clears what it kept when it is destroyed (§6.1, R-d).
- **What a caller must know** [Design]: a property it animates is the registry's. An inline write on it is not seen
  while a frame is kept, and `element.style` no longer holds the end of a motion. §6 is the migration. An inline value
  that somebody else wrote on that property (an adapter's first paint) is what is under: it shows again in every state
  that keeps nothing, so it must be the rest of those states or be removed (§6.1, R-g; §12, ruling 24).

### 5.3 How it reaches the registry

- `animate.ts` imports the registry, the reader, the timing plan and the player **statically**: `animateStyle` is
  synchronous and its handle is not deferred. The package is built with shared chunks, so `dist/animate.js` and
  `dist/engine.js` import one chunk of `claims/*` [Doc: `vite.config.mts`, the `entry` map]. It must be one: the
  registries of `claims.ts` are a `WeakMap` of the module, not a slot of `globalThis` [Doc]. A test reads the static
  imports of both built entries with `scripts/dist-closure.mjs` and asserts that they reach the same registry chunk
  (case S12).
- **The legacy claims.** The engine entry adopts the claims the core kept, as it lands
  [Doc: `engine-entry.ts`, `adoptLegacyClaims`]. `animateStyle` may now make a claim before that. One function of
  `claim-bridge.ts`, `ensureLegacyClaims(): void`, adopts them once and silently; the engine entry and the first
  `animateStyle` both call it, so the registry lists every legacy claim before any claim of the new model (the step 3/8
  spec, §5.1).
- `animate.ts` keeps `ownerOf` from `slots.ts` (the name of the reserving component) and loses `running`,
  `listRunning`, `checkSources` and `interrupt`: the registry lists and reports its claims. The reservation by channel is
  step 5/8.
- **The "two sources" report** (§12, ruling 21) is made once per element when a manual play that runs and a claim of a
  trigger meet on one property, **whichever starts first and whether the second is shown or covered**: one of the two
  is then not seen, which is what its author needs to hear. A claim that starts covered animates nothing and is not
  listed; it is checked against what runs on the property as one that shows is. A kept frame, a return to rest and
  another call of `animateStyle` are not a second source.
- `follow`, `writeFrame`, `carriedFrames`, `waapiKeyframe` and `reducedFrame` are removed: the one read path of the
  model's §3.1 is then true of `animateStyle` too.

---

## 6. The eighteen callers

Read call by call on 2026-12-01 [Doc]. **No caller reads `element.style` to learn where a motion ended** (the two that
read it, `fab-menu` and `split-button`, fall back to the computed style, and `tabs` reads the computed style): the
difference the model feared (§7.1) is in the **writes**.

### 6.1 The rules

| Rule | Today                                                                                                                                                                  | After                                                                                                                                                                                                                                                                                                                                     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-a  | A value set at once on a property the controller also animates (at creation, on a first apply, when `instant` or reduced): `el.style.p = value`                        | `animateStyle(el, { p: value }, { atOnce: true })`. No inline write of `p` is left in the controller.                                                                                                                                                                                                                                     |
| R-b  | A property given back to the stylesheet: `el.style.p = ''`                                                                                                             | `animateStyle(el, { p: null }, { atOnce: true })`, where the inline write was: in the branch, or in the `finished.then` of the motion that ends on rest, which stays. Only when the controller keeps nothing on `p` in any of its states (no R-a, no R-c, no play that keeps): `atEnd: 'release'` on that motion, and no `finished.then`. |
| R-c  | A size set to `auto` at once                                                                                                                                           | `animateStyle(el, { p: 'auto' }, { atOnce: true })`: it removes the kept frame, and the stylesheet's `auto` applies.                                                                                                                                                                                                                      |
| R-d  | `destroy()` restores the inline values it found                                                                                                                        | First R-b for every property the controller animated, then the same inline restore as today.                                                                                                                                                                                                                                              |
| R-e  | A read of `el.style.p` for an animated `p`                                                                                                                             | `getComputedStyle(el)`.                                                                                                                                                                                                                                                                                                                   |
| R-f  | An inline write of a property the controller never gives to `animateStyle`                                                                                             | Unchanged.                                                                                                                                                                                                                                                                                                                                |
| R-g  | A size that rests on `auto` in one state (R-c) is written inline by the controller in every state, over whatever inline value the adapter rendered for the first paint | At creation, before its first R-a or R-c, the controller removes an inline value of that size that is not `auto` (`el.style.removeProperty`), after it has recorded it when R-d restores it. It is the one inline write of an animated property a controller keeps.                                                                       |

- `motion?.cancel()` before an at-once write stays where it is: it settles the handle the controller tracks.
- The controllers keep their own checks of `motionPolicy.reduced` and `reducedMotion()`: they gate more than the
  write. Nothing else of a controller changes: no timing, no keyframe, no order of calls.
- **A release shows what is kept under it** (§5.1; §12, ruling 25), so R-b has two forms and the controller's states
  say which. A controller that keeps a frame on `p` in one state and rests in another (a menu closed at
  `scale(0.8)` and open at rest) plays the motion to rest with the default `keep` and gives `p` back in the
  `finished.then` it already has, guarded as it is today (the play finished, and it is still the tracked one): the
  kept end frame takes the place of whatever was kept under the play, and the `null` then removes it. It is the
  order the controller had with inline values. A give-back made **before** the motion is not the rule: it cannot
  reach the end of a running play that the motion covers, which is kept under it in the call that covers it. A
  controller that never keeps on `p` (`date-picker`, the panel of `tabs`) has nothing under its plays, covered
  ones included, since they release too: it takes `release`.
- **What an adapter renders inline on an animated property is what is under the kept frames** (§5.2; §12, ruling 24).
  It is rendered once and never rewritten, and it is sound in two cases: every state of the controller keeps a frame
  on that property, so the inline value is never seen after creation; or the inline value is the rest the property
  returns to. The third case is R-g's: a first-paint `0px` under a state that rests on `auto`. No adapter is edited
  for it: the three render the same value once, and the controller removes it once, for the three.
- **The mechanism does not show in a controller.** If the maintainer chooses inline kept frames for `animateStyle`
  (§10, question 1), the registry's keeper changes and these eighteen files do not.

### 6.2 File by file

| File                      | Calls | Animated                                                                 | What changes                                                                                                                                                                                                                                                                                                              |
| ------------------------- | ----- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `circular-progress.ts`    | 2     | `transform`; `strokeDasharray`, `transform` (loops)                      | The loops never end and a cancel leaves nothing. The give-back of their properties (R-b) runs in `staticFrame`, after every stop of the shared policy controller, and in `restore`. `staticFrame` keeps its inline writes through `progress-owned-styles.ts`, since nothing is held over them then.                       |
| `linear-indeterminate.ts` | 3     | `width`, `marginLeft`, `marginRight` (loops)                             | As above.                                                                                                                                                                                                                                                                                                                 |
| `date-picker.ts`          | 2     | `translate`, `opacity`                                                   | `settle`: R-b. Both calls take `atEnd: 'release'` (they end on rest) and the clearing `finished.then` goes.                                                                                                                                                                                                               |
| `fab.ts`                  | 2     | `width`, `opacity`                                                       | `applyRestingState`: R-a for `0px` and the opacity, R-c for `auto`. At creation, R-g for `width`: the adapters render `width: 0` on a label mounted compact.                                                                                                                                                              |
| `fab-menu.ts`             | 3     | trigger `width`, `height`, `borderRadius`; actions `clipPath`, `opacity` | Trigger: the instant branch and the `finished.then` use R-b for the size and R-a for the radius. Actions: `setActionStyles` uses R-a and R-b for `clipPath` and `opacity` and keeps `overflow` inline; the `clipPath = ''` at the end of an opening is R-b; `destroy`: R-d. `panel.style.opacity` is never animated: R-f. |
| `menu-motion.ts`          | 2     | `opacity`, `transform`                                                   | `writeFrame`: R-a. `settleOpen`: R-b, in the `finished.then` of an open and in the reduced branch; the opening calls keep, since the closed frame is kept under them (§12, ruling 25). `destroy`: R-d. `transformOrigin` and `pointerEvents`: R-f.                                                                        |
| `navigation-rail-item.ts` | 2     | `width` or `height`, `opacity`                                           | The reduced and first-apply branch: R-a, R-c. `flexShrink`: R-f. At creation, R-g for the size of its axis: the adapters render `width: 0` or `height: 0` on the label that is hidden at mount.                                                                                                                           |
| `navigation-rail.ts`      | 1     | `minWidth`, `maxWidth`                                                   | `writeRest`: R-a. The inline rest the adapters render stays under the kept frame.                                                                                                                                                                                                                                         |
| `search.ts`               | 2     | `height`, `opacity`                                                      | `applyInstantState`: R-a, R-c; the no-box branch: R-c alone, which removes the kept frame. `destroy`: R-d. `hidden`: unchanged. At creation, R-g for `height`, after `initialState` is read: the adapters render `height: 0` on the results, and `destroy` restores it.                                                   |
| `side-sheet.ts`           | 2     | container `width`; overlay `opacity`                                     | The instant branch: R-a (`0px`, the opacity) and R-b (`''`). `minWidth` and `visibility`: R-f.                                                                                                                                                                                                                            |
| `slider.ts`               | 1     | `scale`                                                                  | `settle`: R-a.                                                                                                                                                                                                                                                                                                            |
| `snackbar.ts`             | 2     | `opacity`, `transform`                                                   | Creation and the reduced branch: R-a. `destroy`: R-d. `height` and `transformOrigin`: R-f. Its rebuild on `presence` is step 5/8.                                                                                                                                                                                         |
| `split-button.ts`         | 2     | two corner radii per button; the chevron's `rotate`                      | `applyRadius`: R-a. `getInlineRadius`: R-e. The chevron at creation and when instant: R-a.                                                                                                                                                                                                                                |
| `state-layer.ts`          | 3     | `borderRadius`; the ripple's radius property and `opacity`               | The trigger's radius at once: R-a; its restore (no shape, `destroy`): R-d. The layer's radius: R-f. The ripples are created, animated and removed: no change. `press` comes from `@udixio/motion` (§3.6).                                                                                                                 |
| `switch.ts`               | 1     | `translate`                                                              | The two reduced writes: R-a.                                                                                                                                                                                                                                                                                              |
| `tabs.ts`                 | 3     | indicator `translate`, `width`; panel `translate`, `opacity`             | `freeze`: the computed values, read first, then R-a. The first-apply and reduced branch: R-a. The indicator's `opacity` and `transform`: R-f. The panel: R-b when reduced, and `atEnd: 'release'` on its two calls in place of the `finished.then`.                                                                       |
| `text-field.ts`           | 1     | `width`                                                                  | The reduced branch: R-a (`0px`), R-b (`''`).                                                                                                                                                                                                                                                                              |
| `tooltip.ts`              | 2     | `height`, `opacity`                                                      | The instant branch: R-a. `settleOpen`: R-c for the height. `overflow` and `pointerEvents`: R-f. The `height = 'auto'` of creation is R-c; R-g finds nothing, since no adapter renders a height.                                                                                                                           |

**The inline values the adapters render on a property of the "Animated" column** [Doc: grep of `ui-react`,
`ui-angular` and `ui-svelte`, 2026-12-02; the three adapters render the same values]:

| Controller                | Element                        | Inline value, rendered once                                                          | Under the new model                                                                                                   |
| ------------------------- | ------------------------------ | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `fab.ts`                  | the label                      | `width: 0; opacity: 0` when mounted compact, `width: auto; opacity: 1` when extended | `width`: **R-g** (an extended label rests on `auto`). `opacity`: a frame is kept in both states.                      |
| `navigation-rail-item.ts` | the label hidden at mount      | `width: 0; opacity: 0` (horizontal) or `height: 0; opacity: 0` (vertical)            | The size: **R-g**. `opacity`: kept in both states.                                                                    |
| `search.ts`               | the results                    | `height: 0; opacity: 0`                                                              | `height`: **R-g**. `opacity`: kept in both states. `destroy` restores both (R-d).                                     |
| `navigation-rail.ts`      | the rail                       | `min-width`, `max-width` of the state at mount                                       | Kept in both states: it stays under the kept frame.                                                                   |
| `tooltip.ts`              | the surface                    | `opacity: 0`                                                                         | Kept in both states.                                                                                                  |
| `slider.ts`               | the value indicator            | `scale: 0`                                                                           | Kept in both states.                                                                                                  |
| `switch.ts`               | the handle                     | `translate` of the current state, rewritten at each change                           | It is the value the slide ends on and keeps: under a kept frame it is not seen, and without one it is the same value. |
| `linear-indeterminate.ts` | the two bars and the gap track | `width: 20%`, `margin-left: 6px`                                                     | The rest of the loops: a cancel shows it again; the give-back (R-b) runs in `staticFrame` and `restore`.              |
| `circular-progress.ts`    | the spinner and its arc        | `transform: rotate(-90deg)`, `stroke-dasharray: 0.25 1`                              | As above.                                                                                                             |

The nine other controllers have no inline value under them. A `style` a user gives to a host is the user's and is
not listed.

### 6.3 Their tests

- The eighteen browser specs of that folder hold about 170 assertions on `element.style` [Doc: grep]. **An assertion on
  `el.style.p` for an animated `p` becomes the same assertion on `getComputedStyle(el)`**; "no inline value at rest"
  becomes "the computed value is the stylesheet's, and no animation of `el.getAnimations()` writes `p`". No assertion
  is dropped or loosened; an assertion on a property of R-f is not touched. A test that cannot be carried over this way
  stops its task, with the assertion.
- **What "the same assertion" is when the computed style cannot hold the value** (§12, ruling 24). An assertion says
  where the value lives, and it is carried over by what it means:

  | Asserted on `el.style.p`                                                     | It means                                      | Carried over                                                                                                                                                                                                                                                                                                                      |
  | ---------------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | A value a computed style holds (`0px`, `20px`, `0`, `1`, `180deg`, a radius) | The element shows it                          | The same value on `getComputedStyle(el)`, written as the engine serialises it.                                                                                                                                                                                                                                                    |
  | A value the engine resolves (`%`, `em`, `inherit`)                           | The element shows what it resolves to         | The computed value equals the one the fixture resolves it to (the percentage of the parent's size). When the row keeps that write inline (`staticFrame`), the assertion is of R-f's kind and is not touched.                                                                                                                      |
  | `''`                                                                         | The property is the stylesheet's              | No animation of `el.getAnimations()` writes `p`, a kept frame included; `el.style.p` is `''` (or the value the element had before the controller, where R-d restores it); the computed value is the stylesheet's.                                                                                                                 |
  | `'auto'`, for a size                                                         | The size rests on its content, and follows it | **At rest on `auto`**, three assertions: no animation of `el.getAnimations()` writes `p`, a kept frame included; `el.style.p` is `''` or `'auto'`, never a length; the computed size equals the size the element has with `p: auto`, read as the measure of §5.2 reads it. A pixel assertion beside it stays.                     |
  | `.not.toBe('auto')`, `.not.toBe('')`                                         | Something holds the property                  | An animation of `el.getAnimations()` writes `p`, and the computed value is the one the test expects.                                                                                                                                                                                                                              |
  | `el.getAnimations()` has length 0, in a state that keeps a frame             | No motion runs                                | `el.getAnimations()` holds the kept frames of that state and nothing else: each is `finished` and still fills the element (`fill` forwards or both), and together they write exactly the properties the state keeps. In a state that keeps nothing (after `destroy`, after a release, a rest on `auto` alone) the length stays 0. |
  | A count of running animations, `el.getAnimations()` above 0 during a play    | One slide: its motions, on one timing         | The motions (`motionsOf(el)`) write exactly the properties of the slide, each one through a motion (`writersOf`), and they share one timing: the same duration, delay and easing (`getComputedTiming`, `getTiming`). The count is mechanism: the registry claims per property (rulings 17, 24).                                   |

  The three `auto` assertions say all the old one said: with no animation and no inline length on `p`, nothing but
  the stylesheet sizes the element, so it follows its content; the third proves that the stylesheet's value is `auto`
  and not a length of the fixture. A helper of a spec that counts, finds or awaits `el.getAnimations()`
  (`finishMotions`, `animationOf`, `freezeAt`) reads the motions only, a kept frame left out: a kept frame is
  `finished` for ever, and a loop that waits for an empty list would never end. These readings are four functions of
  one file, `packages/core/src/lib/dom/testing/animated-style.ts`, tested by `animated-style.browser.spec.ts`, which the specs import and the
  package does not export: `keptFramesOf(el)`, `motionsOf(el)`, `writersOf(el, p)` and `autoSizeOf(el, p)`.

- **A controller of R-g is tested on the markup the adapters render**: its spec mounts the element with the inline
  value of the table of §6.2, in the state that keeps a frame, changes to the state that rests on `auto`, and asserts
  "at rest on `auto`" at the end of the motion and when the change is made at once.
- One sentence is added to each spec's last test: after the scenario, the element's `style` attribute holds none of
  the properties of the "Animated" column, but an inline value the table of §6.2 lists as staying under.
- The unit suites of the three adapters run in jsdom, where a hold is inline: they pass **unedited** (case C3). One
  that fails is a finding, not a test to rewrite.
- Other callers, read by the task that reaches them for an inline write on an animated property: the seven files of
  `apps/doc` that call `animateStyle` (`Collapsible.tsx`, `scenes/springs.ts`, `root/previews.ts`, the four
  `motion-animate-player` examples: HTML, React, Angular and Svelte) [Doc: grep, 2026-12-01]. The pages that quote the
  call in prose are not callers.

---

## 7. Acceptance

The conventions of the step 3/8 spec's §7 hold: real pointer and keyboard events; values read with `getComputedStyle`;
`expectNoJump` against a twin for a discontinuity; no test depends on real time (a transition is paused and sought, or
the scale is 4). Browser files run one at a time. "3" in the engine column is Chromium, Firefox and WebKit. A timing is
proved by the oracle of §3.9, never by a twin.

### 7.1 Unit (node)

| #   | Subject                      | Assertions                                                                                                                                                                                                                                                                                                                                                                                                                                               | Test file               |
| --- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| U1  | The complete spec            | `timingBy`, `iterations`, `alternate`, a keyframe `easing` and a free spring validate; each error of §3.1 and §3.2 is returned with its path and code; a canonical copy sorts and freezes the new keys.                                                                                                                                                                                                                                                  | `define-motion.spec.ts` |
| U2  | The timing plan              | A `timingBy` key overrides `timing` and the default; `translate` names two channels and `scaleX` wins over `scale`; equal timings are one group; `x` and `y` with two timings are two groups; an exit keeps its `timingBy`; the scale multiplies durations and delays.                                                                                                                                                                                   | `timing-plan.spec.ts`   |
| U3  | `springEasing`               | For the six token params and the corners of the valid params (§3.2): the easing read between its stops is within `SPRING_EASING_TOLERANCE` of `springOffset`, the end included, and the easing read at 20 instants is within 0.005 of the token's generated easing; the first stop is 0 and the last 1; no valid spring has more than 275 stops; invalid params throw, the three bounds included; the cache never holds more than `SPRING_EASING_CACHE`. | `spring-easing.spec.ts` |
| U4  | The reader                   | `draw` with a length of 200 gives `200` and `200 × (1 − draw)`; without a shape it is skipped; `along: 0.5` gives `50%`; `offset` and a resolved `easing` pass through; `channelsOf` lists the two dash channels and `offset-distance`.                                                                                                                                                                                                                  | `keyframes.spec.ts`     |
| U5  | Backwards, and the end frame | The reversed list of a motion with offsets and easings (§3.1); `endFrameOf` for the four pairs of `alternate` and an odd or even `iterations`, for one keyframe, and for a last keyframe that leaves a channel out (ruling 13).                                                                                                                                                                                                                          | `keyframes.spec.ts`     |
| U6  | The split, pure              | `axisKeyframes` for one axis, both, a percentage, a three-value base; `bridgeKeyframe` for both properties; `splitNeeded` for none, one, the same claim and group, two claims, one claim with two groups.                                                                                                                                                                                                                                                | `channel-split.spec.ts` |
| U7  | `readMotion`                 | A `disappear` spec, named or inline, is an `UnreadMotion` with the reason `'disappear'`; a legacy `draw` motion is read with its `draw`; an invalid inline spec, and any value that is not a motion, is an `UnreadMotion` with the reason `'invalid'` and its issues, in a production build as in development, and `readMotion` never throws (ruling 16).                                                                                                | `verbless.spec.ts`      |
| U8  | `parseOwnTransform`          | `50% 10px` on a box of 200 by 100 is 100 and 10; `0 -100%` is 0 and −100; pixels are unchanged.                                                                                                                                                                                                                                                                                                                                                          | `flip.spec.ts`          |
| R1  | The split of `claims.ts`     | `claims.spec.ts` and `claim-bridge.spec.ts` pass, unedited.                                                                                                                                                                                                                                                                                                                                                                                              | those files             |

### 7.2 Browser

| #     | Case                                                                                                                                                                                                                                                                                                                     | Expected                                                                                                                                                                                                                                                                                                                                                                                                                               | Test file                                                                                                                              | Engines     |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| R2    | The registry after its split                                                                                                                                                                                                                                                                                             | The eight browser specs named in §2.1 pass, unedited.                                                                                                                                                                                                                                                                                                                                                                                  | those files                                                                                                                            | 3           |
| R3    | The build after its split                                                                                                                                                                                                                                                                                                | No circular-dependency warning; no file of `claims/` above 400 lines, but `lifecycle.ts`, capped at 650 (§2.1).                                                                                                                                                                                                                                                                                                                        | `scripts/package-exports.test.mjs`                                                                                                     | node        |
| F1–F5 | The facts of §4.5                                                                                                                                                                                                                                                                                                        | As §4.5 says; F 1/5 and F 2/5 record.                                                                                                                                                                                                                                                                                                                                                                                                  | `engine-facts`, `compositor.browser.spec.ts`                                                                                           | 3; Chromium |
| K0    | The compositor reader's controls                                                                                                                                                                                                                                                                                         | `opacity` is read composited, `width` not.                                                                                                                                                                                                                                                                                                                                                                                             | `compositor.browser.spec.ts`                                                                                                           | Chromium    |
| K1    | An entry of `rise` played by the registry                                                                                                                                                                                                                                                                                | Recorded: composited or not, per animation.                                                                                                                                                                                                                                                                                                                                                                                            | same                                                                                                                                   | Chromium    |
| K2    | The same entry while a hover holds the other axis (split)                                                                                                                                                                                                                                                                | Recorded (F 1/5).                                                                                                                                                                                                                                                                                                                                                                                                                      | same                                                                                                                                   | Chromium    |
| K3    | A hover transition played by the state tween (sampled keyframes)                                                                                                                                                                                                                                                         | Recorded.                                                                                                                                                                                                                                                                                                                                                                                                                              | same                                                                                                                                   | Chromium    |
| K4    | One element held by `hover`, at rest for two seconds                                                                                                                                                                                                                                                                     | No more main-thread animation frames than the same page without the hold, within two.                                                                                                                                                                                                                                                                                                                                                  | same                                                                                                                                   | Chromium    |
| K5    | One hundred frames kept by `animateStyle`                                                                                                                                                                                                                                                                                | Recorded: the layer count per kind of property kept (one the compositor animates, and a size), the frame times of one other animation, and a screenshot, each against the page without them (F 2/5; §4.6; §12, ruling 6).                                                                                                                                                                                                              | same                                                                                                                                   | Chromium    |
| K6    | A state released to rest                                                                                                                                                                                                                                                                                                 | Once it has ended, `getAnimations()` is empty and the element has no layer of its own that it had not before.                                                                                                                                                                                                                                                                                                                          | same                                                                                                                                   | Chromium    |
| O1    | `hover` on `{ scale: 1.04 }`                                                                                                                                                                                                                                                                                             | Follows `springOracle` of `spring.fast.spatial`'s params at 25, 50, 75 and 100 %, at a scale of 1, 0.5 and 4.                                                                                                                                                                                                                                                                                                                          | `timing-oracle.browser.spec.ts`                                                                                                        | 3           |
| O2    | `press` on `dip`, started at rest                                                                                                                                                                                                                                                                                        | As O1.                                                                                                                                                                                                                                                                                                                                                                                                                                 | same                                                                                                                                   | 3           |
| O3    | The entry of `rise`                                                                                                                                                                                                                                                                                                      | `y` follows `spring.default.spatial`, `opacity` follows `spring.default.effects`.                                                                                                                                                                                                                                                                                                                                                      | same                                                                                                                                   | 3           |
| O4    | The exit of `presence: 'rise'`                                                                                                                                                                                                                                                                                           | Both properties follow `spring.default.effects`, backwards.                                                                                                                                                                                                                                                                                                                                                                            | same                                                                                                                                   | 3           |
| O5    | `scroll` on `parallax`, sought                                                                                                                                                                                                                                                                                           | `y` is linear in the progress: 48, 0, −48 at 0, 50 and 100 %.                                                                                                                                                                                                                                                                                                                                                                          | same                                                                                                                                   | 3           |
| O6    | `animateStyle(el, { x: 100 })` with a curve, then with no timing                                                                                                                                                                                                                                                         | Follows `curveOracle`; then `spring.default.spatial`.                                                                                                                                                                                                                                                                                                                                                                                  | same                                                                                                                                   | 3           |
| O7    | A delay of 100 ms at a scale of 2                                                                                                                                                                                                                                                                                        | The first keyframe is read until 200 ms, then the oracle shifted by 200 ms.                                                                                                                                                                                                                                                                                                                                                            | same                                                                                                                                   | 3           |
| M1    | `{ opacity, y }` with `timingBy: { opacity: <curve 100 ms> }`                                                                                                                                                                                                                                                            | Two animations; each property follows its own oracle.                                                                                                                                                                                                                                                                                                                                                                                  | `motion-complete.browser.spec.ts`                                                                                                      | 3           |
| M2    | Three keyframes with offsets 0, 0.2, 1 and an `easing` on the second, a curve timing                                                                                                                                                                                                                                     | The value at 10, 20, 60 and 100 % is the oracle's, interval by interval.                                                                                                                                                                                                                                                                                                                                                               | same                                                                                                                                   | 3           |
| M3    | `iterations: 3, alternate: true`, then `iterations: 2`                                                                                                                                                                                                                                                                   | Three passes, the second backwards; `keep` keeps the last keyframe after three and the first after two; `release` after two reports nothing when the first keyframe is rest.                                                                                                                                                                                                                                                           | same                                                                                                                                   | 3           |
| M4    | A free spring `{ stiffness: 300, dampingRatio: 0.6 }` on `x`                                                                                                                                                                                                                                                             | Follows `springOracle` of those params; it overshoots once before 100 %.                                                                                                                                                                                                                                                                                                                                                               | same                                                                                                                                   | 3           |
| M5    | `presence: 'trace'` on a `path`, a `circle` and a path with `pathLength="100"`; then on a `div`                                                                                                                                                                                                                          | The ratio of the dash offset to the dash length is `1 − draw` within 0.005 at 0, 50 and 100 %; at the end the computed dash is the author's (a dashed stroke comes back); no attribute of the shape changed. The `div` keeps its stroke and development warns once. With `non-scaling-stroke`: recorded.                                                                                                                               | same                                                                                                                                   | 3           |
| M6    | `along` from 0 to 1 on an element with an `offset-path`                                                                                                                                                                                                                                                                  | `offset-distance` goes from 0 % to 100 % on the spatial spring.                                                                                                                                                                                                                                                                                                                                                                        | same                                                                                                                                   | 3           |
| M7    | `scroll: 'trace'`                                                                                                                                                                                                                                                                                                        | The dash follows the scroll progress; S 3/10's rule for a hover above it holds.                                                                                                                                                                                                                                                                                                                                                        | same                                                                                                                                   | 3           |
| A1    | "Never meet": during the entry of `{ keyframes: [{ x: 40 }, { x: 0 }] }`, a hover on `{ y: -4 }` starts, then stops                                                                                                                                                                                                      | `x` stays within 1 px of a reference entry with no hover, at every frame; `y` follows the hover's oracle and its return; neither jumps. It replaces the step 3/8 case C1.                                                                                                                                                                                                                                                              | `channel-split.browser.spec.ts`                                                                                                        | 3           |
| A2    | The same, with the hover started when the entry is at 40 %                                                                                                                                                                                                                                                               | The value read just before and just after the split, in that task, differs by less than 0.5 px; the next ten frames are within 1 px of the reference.                                                                                                                                                                                                                                                                                  | same                                                                                                                                   | 3           |
| A3    | After A1 has ended                                                                                                                                                                                                                                                                                                       | `getAnimations()` is empty; the computed `translate` is the stylesheet's; the `style` attribute is what it was before the test, at every frame of the test.                                                                                                                                                                                                                                                                            | same                                                                                                                                   | 3           |
| A4    | `hover: { scaleX: 1.1 }` and `press: { scaleY: 0.9 }`; and a rest of `translate: -50% 0` with a hover on `y` beside an entry on `x`                                                                                                                                                                                      | Each axis has its own value at each read; the percentage is kept on its axis.                                                                                                                                                                                                                                                                                                                                                          | same                                                                                                                                   | 3           |
| A5    | One play, `{ x: 100, y: 50 }` with `timingBy: { x: <curve 100 ms>, y: <curve 400 ms> }`                                                                                                                                                                                                                                  | Each axis follows its own oracle; one bridge; merged at the end.                                                                                                                                                                                                                                                                                                                                                                       | same                                                                                                                                   | 3           |
| A6    | A1 with the hover left at 40 % of its transition                                                                                                                                                                                                                                                                         | `y` returns with its velocity: within `NO_JUMP` of a twin hover played alone and left at the same value (the step 3/8 measure, §6.1 of its report, on an axis).                                                                                                                                                                                                                                                                        | same                                                                                                                                   | 3           |
| A7    | `scroll` on `{ y }` and a hover on `{ x: 8 }`                                                                                                                                                                                                                                                                            | `y` follows the scroll while the hover holds and returns.                                                                                                                                                                                                                                                                                                                                                                              | same                                                                                                                                   | 3           |
| A8    | A legacy `appear` on `y` and a new hover on `x`                                                                                                                                                                                                                                                                          | No split: the hover is covered until the legacy play ends, as at step 3/8.                                                                                                                                                                                                                                                                                                                                                             | `coexistence.browser.spec.ts`                                                                                                          | 3           |
| A9    | A layout flight that starts on a split element, and a split that starts during a flight                                                                                                                                                                                                                                  | Neither jumps nor loses a state; the step 3/8 cases L1 to L4 pass unedited.                                                                                                                                                                                                                                                                                                                                                            | `layout-held-state.browser.spec.ts`                                                                                                    | 3           |
| A10   | `CSS.registerProperty` replaced by a function that throws (a browser API, not a module of the repository)                                                                                                                                                                                                                | Nothing splits; the higher claim holds the property; one report.                                                                                                                                                                                                                                                                                                                                                                       | `channel-split.browser.spec.ts`                                                                                                        | 3           |
| A11   | An element with `transition: translate 200ms`, split                                                                                                                                                                                                                                                                     | No `transitionrun`, no CSS transition listed, and each frame on the reference of its axis (F 4/5, §4.6); under Tailwind's `transition` and under `all` too.                                                                                                                                                                                                                                                                            | same                                                                                                                                   | 3           |
| A12   | A hold of `{ x: 8, y: 4 }` released with `atOnce: ['x']` on a split property                                                                                                                                                                                                                                             | `x` is at rest in the next frame; `y` animates back.                                                                                                                                                                                                                                                                                                                                                                                   | `claims.browser.spec.ts`                                                                                                               | 3           |
| S1    | The tests of `animate.browser.spec.ts`                                                                                                                                                                                                                                                                                   | Pass, with the reads of `element.style` carried to the computed style by the rule of §6.3.                                                                                                                                                                                                                                                                                                                                             | that file                                                                                                                              | 3           |
| S2    | `animateStyle(el, { scale: 1.04 })` on an element with `transition: scale 200ms`                                                                                                                                                                                                                                         | At its end and for twenty frames: the value is 1.04, no `transitionrun`, one finished persisted animation, an unchanged `style` attribute.                                                                                                                                                                                                                                                                                             | same                                                                                                                                   | 3           |
| S3    | `atEnd: 'release'` ending on rest; then ending away from it                                                                                                                                                                                                                                                              | Nothing is left; then the value jumps to rest and development reports the element once.                                                                                                                                                                                                                                                                                                                                                | same                                                                                                                                   | 3           |
| S4    | `atOnce`; `{ p: null }`; `{ height: 'auto' }` after a kept `0px`                                                                                                                                                                                                                                                         | The end frame is read in the same task and the handle is settled; a `null` and an `auto` remove the kept frame and what is under shows; the play to `auto` moves from 0 px to the measured height (ruling 20).                                                                                                                                                                                                                         | same                                                                                                                                   | 3           |
| S5    | A name, a `MotionRef`, an inline spec; a name defined 50 ms later; a `disappear` motion                                                                                                                                                                                                                                  | The first three play alike; the fourth plays when defined; the fifth plays nothing, with one report.                                                                                                                                                                                                                                                                                                                                   | same                                                                                                                                   | 3           |
| S6    | `events: true`, then the default                                                                                                                                                                                                                                                                                         | `motion-start` and `motion-end` with the trigger `manual`, under the reduced policy too; then none.                                                                                                                                                                                                                                                                                                                                    | same                                                                                                                                   | 3           |
| S7    | `animateStyle(el, { x: 100 })`, then a manual `shake` with `release`; and a hover on `scale` during an `animateStyle` on `scale`                                                                                                                                                                                         | The shake ends at 100 px (the model, §3.5); the hover is covered while the event runs and holds above the kept frame afterwards.                                                                                                                                                                                                                                                                                                       | same                                                                                                                                   | 3           |
| S8    | A call on `{ translate, width }`, then one on `{ width }`                                                                                                                                                                                                                                                                | The first keeps moving `translate`; its handle settles `'finished'` when `translate` ends.                                                                                                                                                                                                                                                                                                                                             | same                                                                                                                                   | 3           |
| S9    | The reduced policy, `--udx-motion: none` and a scale of 0, for `end`, `start`, `none` and a keyframe                                                                                                                                                                                                                     | The form is shown at once and kept or released as `atEnd` says; an infinite play shows `start`.                                                                                                                                                                                                                                                                                                                                        | same                                                                                                                                   | 3           |
| S10   | A legacy loop on `scale`, then `animateStyle` on `scale`, in a page where the engine entry never loads                                                                                                                                                                                                                   | `claims()` lists the legacy claim and the event above it.                                                                                                                                                                                                                                                                                                                                                                              | `coexistence.cold.browser.spec.ts`                                                                                                     | 3           |
| S11   | `iterations: Infinity` cancelled; a list and a single keyframe reversed (§12, ruling 22)                                                                                                                                                                                                                                 | Nothing is left on the element. The list ends on its first keyframe, which is kept; the single keyframe keeps nothing.                                                                                                                                                                                                                                                                                                                 | `animate.browser.spec.ts`                                                                                                              | 3           |
| S12   | The built `animate` and `engine` entries                                                                                                                                                                                                                                                                                 | Both reach the same registry chunk (§5.3).                                                                                                                                                                                                                                                                                                                                                                                             | `scripts/package-exports.test.mjs`                                                                                                     | node        |
| S13   | `carry: false`, the default of a list, over a kept frame and over a play that runs; `carry: true` with a list; a single keyframe with `carry: false`                                                                                                                                                                     | The first starts on its first keyframe as written, the second on the values shown; a channel the first keyframe leaves out starts from the value shown; the single keyframe starts from the kept frame that a covered play leaves under it, 0.4 (spec §5.1).                                                                                                                                                                           | `animate.browser.spec.ts`                                                                                                              | 3           |
| C1    | Each of the eighteen controllers                                                                                                                                                                                                                                                                                         | Its browser spec passes, migrated by §6.3, with the sentence on the `style` attribute.                                                                                                                                                                                                                                                                                                                                                 | `packages/core/src/lib/dom/*.browser.spec.ts`                                                                                          | 3           |
| C2    | Each controller, under a state set at once and then animated, and animated and then set at once                                                                                                                                                                                                                          | The second value is the one shown (the defect a hidden inline write would cause): one test added per controller that has an at-once branch.                                                                                                                                                                                                                                                                                            | same                                                                                                                                   | 3           |
| C3    | The unit suites of `ui-react`, `ui-angular` and `ui-svelte`                                                                                                                                                                                                                                                              | Pass, unedited.                                                                                                                                                                                                                                                                                                                                                                                                                        | those suites                                                                                                                           | jsdom       |
| C4    | The docs' browser tests that use a component                                                                                                                                                                                                                                                                             | Pass: `animation`, `components-box`, `pages`, `recipes`, `motion`, one file at a time.                                                                                                                                                                                                                                                                                                                                                 | `apps/doc/tests`                                                                                                                       | 3           |
| C5    | The eighteen components on `fixtures/components`, looked at in a browser                                                                                                                                                                                                                                                 | Light, dark and reduced motion; each one opened, closed, interrupted half-way and resized. Screenshots in the step's report.                                                                                                                                                                                                                                                                                                           | by hand, with Playwright                                                                                                               | Chromium    |
| P1    | `press`                                                                                                                                                                                                                                                                                                                  | One definition in the repository; motion's spec holds every case of core's; `state-layer.browser.spec.ts` passes.                                                                                                                                                                                                                                                                                                                      | `press.browser.spec.ts`                                                                                                                | 3           |
| D1    | A `disappear` motion given to `attach`, to `data-motion-presence` and to React's `presence`                                                                                                                                                                                                                              | The element stays at rest; one report; the same motion on `data-motion` still plays its exit. React's suite runs on jsdom, without WAAPI: there the element is unwritten and the report is made once across two renders.                                                                                                                                                                                                               | `attach.browser.spec.ts`, `connect-triggers.browser.spec.ts`, the React suite                                                          | 3; jsdom    |
| I1    | An invalid inline spec (`{ keyframes: [] }`, a spec with an unknown verb, a free spring outside its bounds) given to `attach` beside a valid trigger, to `update`, to `presence`, and to `play`; the same before the engine has landed; the same on a plain page, which has no `process`, and in React as a trigger prop | Nothing throws. The element stays at rest for that trigger (`getAnimations()` empty, computed style unchanged) and the valid trigger binds and plays; `play` returns a handle already cancelled; with the development checks on, one report per element, trigger and issues, which lists the issues; with them off, no console message at all. React's tree stays mounted, and the report is made once across two renders (ruling 16). | `attach.browser.spec.ts`, `attach-play.browser.spec.ts`, `attach.cold.browser.spec.ts`, `scripts/plain-page.test.mjs`, the React suite | 3; jsdom    |
| Y1    | A layout flight of an element whose rest is `translate: -50% 0`                                                                                                                                                                                                                                                          | The flight starts where the element is, within 1 px, and ends at its rest.                                                                                                                                                                                                                                                                                                                                                             | `layout.browser.spec.ts`                                                                                                               | 3           |
| Y2    | A new-model motion that writes `transform` on an element with a layout binding                                                                                                                                                                                                                                           | One warning per element.                                                                                                                                                                                                                                                                                                                                                                                                               | same                                                                                                                                   | 3           |

### 7.3 Types

| #   | Subject        | Check                                                                                                                                       | Test file                                                 |
| --- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| T1  | The spec       | `timingBy`, `iterations`, `alternate`, a keyframe `easing` and a `SpringParams` timing compile; a spec with a verb and `timingBy` does not. | `manifest-types.spec.ts`                                  |
| T2  | `animateStyle` | It takes keyframes, a name, a ref and a spec; `atEnd: 'hold'` and `reduced: 'instant'` do not compile.                                      | same                                                      |
| T3  | `press`        | `import { press } from '@udixio/motion'` compiles; from `@udixio/core` and from `@udixio/motion/states` it does not.                        | same; `packages/ui-react/src/tests/Motion.types.spec.tsx` |

### 7.4 Docs

| #   | Check                                                                                                                                                                                          | Test file                                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| D2  | No source that teaches names `disappear`: the pages and components of `apps/doc/src`, its examples, the glossary, `packages/motion/README.md`. The generated files of §3.7 are the allow-list. | `apps/doc/tests/motion-page-claims.browser.test.mjs` or a node test beside it |
| D3  | The fixture page of §8.2 shows its five figures, each with a curve after its replay, and a replacement sentence under reduced motion.                                                          | `apps/doc/tests/motion-step4.browser.test.mjs`                                |
| D4  | Every example added exists in the four frameworks or shows "Arrives with step 5/8" where §8 says so.                                                                                           | `apps/doc/tests/motion-examples.test.mjs`                                     |

### 7.5 The measures, reported and not judged

Run once, in series, by `node bench/step4-run.mjs` in the three engines, on an idle machine; the figures go in the step's
report. No threshold.

- **Spring sampling** (§3.2): for the six token params and three free springs, the time of one uncached `springEasing`
  call (the median of 1 000), the number of stops, the length of the string, and the largest gap to the analytic spring.
- **A page of kept frames**: the time of 200 `animateStyle(el, frame, { atOnce: true })` calls on 200 elements, on the
  registry and on the commit before §5; the number of animations `document.getAnimations()` then lists.
- **The split**: the script time of entering and of merging, on one element and on 100 in one task.
- **The weight** (§3.11): `size-report.json` at the first and the last commit; the two reference pages.

---

## 8. Doc impact

### 8.1 With the code: what is fact

The rows written by hand (the Glossary, the README, `MotionOptions.astro`, `docs/component-authoring.md`) are group F.
The rows generated from the exports (the API page, the manifest and the MCP's copy), with the Roadmap and the sentence of
Loading and weight, are group G: groups C and D add exports until then.

| Where                                                             | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The API page (`scripts/motion-api.groups.mjs`, `motion-api.json`) | The new exports in their groups: the spec's new keys, `springEasing`, `endFrameOf`, the exports of `channel-split.ts`, `AnimateStyleOptions`, `press` under the main entry. Regenerated. `easingValue` is not one: no entry exports it (§12, ruling 27).                                                                                                                                                                                                                     |
| The Glossary (`motion-glossary.ts`)                               | "channel" says that `translate` and `scale` have two, which run side by side; "kept frame" says that `animateStyle` leaves one, and how to remove it; new words: split, bridge, free spring, end frame. No entry names `disappear`: "verb" lists six and says that an exit is `presence: { exit }`.                                                                                                                                                                          |
| The Glossary and the README, at "kept frame"                      | The three sentences of the step 3/8 spec's §8 on the cost of a hold now cover `animateStyle`. One more: "While two motions share `translate` or `scale`, that property is animated on the main thread", confirmed by F 1/5. And the correction of F 2/5 (§4.6): no sentence says or implies that a hold is free; in Chromium an element that keeps a frame of `translate`, `scale`, `rotate` or `opacity` stays on a compositor layer of its own until the frame is removed. |
| Loading and weight                                                | The figures (the page reads `size-report.json`); one sentence: a page with a Udixio component loads the registry with `@udixio/motion/animate`.                                                                                                                                                                                                                                                                                                                              |
| `packages/motion/README.md`                                       | The section of the new model gains the complete spec, the two-axis rule and `animateStyle`'s options; the section on `animateStyle` says "kept", not "written inline"; no `disappear`.                                                                                                                                                                                                                                                                                       |
| `MotionOptions.astro`                                             | Its `disappear` block goes; the sentence on the timing of an exit stays under the presence options.                                                                                                                                                                                                                                                                                                                                                                          |
| The manifest and the MCP's bundled copy                           | Fields added only: `verbless` (the keys and the reduced forms of a spec without a verb, the lists its validator reads), `trace`, `axisProperties` (the four registered properties of the split, as information). `spec` and `reserved` do not change (§12, ruling 27). Version 1 stays. Both regenerated.                                                                                                                                                                    |
| Roadmap page                                                      | Step 4/8 done, and what it covers.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `docs/component-authoring.md`                                     | The rules R-a to R-f of §6.1, as the way a controller sets and clears what it animates.                                                                                                                                                                                                                                                                                                                                                                                      |

### 8.2 Pages that teach, and the fixture

Each example exists in HTML and React; Angular and Svelte show "Arrives with step 5/8" in its place where the example
needs a trigger of the new model, as the Hover and press page does [Doc: the step 3/8 spec, §8]. `animateStyle` is the
same call in the four frameworks, so its examples are complete.

| Page                                       | What                                                                                                                                                                                                                        |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How it works (`_how-it-works.astro`)       | A section "A motion, complete": `timingBy`, `iterations` and `alternate`, `offset` and `easing`, one example each. Its `disappear` sample and its three sentences that name the verb are rewritten on `presence: { exit }`. |
| Presence (`_presence.astro`)               | "An exit only" replaces the paragraph on `disappear`: `presence: { exit }`.                                                                                                                                                 |
| Tokens (`_tokens.astro`)                   | "A spring of your own": `{ stiffness, dampingRatio }`, beside `SpringTrace`, with one more curve for the free spring; the sentence on `linear()`.                                                                           |
| SVG (`_svg.astro`)                         | `trace` under `presence` and under `scroll`; `along`; the limit of §3.3.                                                                                                                                                    |
| Presets (`_presets.astro`)                 | `trace` joins `grow` and `dip`.                                                                                                                                                                                             |
| Hover and press (`_hover-press.astro`)     | "Two motions, two axes": the entry on `x` and the hover on `y`, with two `ElementTrace` figures.                                                                                                                            |
| Animate now (`_animate.astro`)             | A motion by name; `atEnd`; `atOnce`; `events`; what a kept frame is and how to clear it.                                                                                                                                    |
| Troubleshooting (`_troubleshooting.astro`) | "My inline style is ignored after `animateStyle`": the kept frame, `null`, `atEnd: 'release'`. No F 4/5 sentence: no transition starts (§4.6).                                                                              |

**The fixture**, `apps/doc/src/pages/motion/fixtures/step4.astro`, out of the navigation, the search index and the
sitemap as `step3-slice.astro` is, built from Udixio components and theme tokens (`apps/doc/AGENTS.md`). Wherever a
rate matters it shows a `ProgressTrace`, fed by `ElementTrace` [Doc: both exist; the maintainer asked for these
figures]:

1. **Two axes**: one card, its entry on `x` and a hover on `y`; two traces under it, one per axis, with a mark where
   the hover starts and stops. The `x` curve must not move at the marks.
2. **`timingBy`**: `{ opacity, y }`, the opacity on a 100 ms curve; two traces on one time axis.
3. **Keyframes**: three keyframes with offsets and one `easing`; one trace, with marks at the offsets.
4. **`iterations` and `alternate`**: one trace of three passes.
5. **A free spring** beside `spring.default.spatial`: two traces, and two sliders (`Slider`) for `stiffness` and
   `dampingRatio`.

Each has a `ReplayButton` and the replacement sentence under reduced motion. `ElementTrace` records from a pointer
enter, a focus or a press today [Doc: its comment]; it gains one prop, `start: 'interaction' | 'replay'`, so that a
figure can record from its replay [Design].

---

## 9. Order and gates

The planner sizes the tasks; this is the order the decisions impose. Tests are written with each task; the controller
runs the heavy suites in series after each group, one browser file at a time (`AGENTS.md`).

| Group | What                                                                                                                                                                                                                                                                                                                                                        | Depends on      | In parallel inside the group (disjoint files)                                                                                                                            |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A     | (1) `claims.ts` split (§2.1). (2) The facts F 1/5 to F 5/5 and the compositor reader with K0 (§3.10, §4.5). (3) The oracle and O1 to O5, O7 on today's code (§3.9). (4) `press` (§3.6). (5) The budget audit (§3.12). (6) `page-weight.mjs` and the first measures.                                                                                         | —               | All six: (1) `claims*`; (2) and (3) new files and `engine-facts`; (4) core and three files of motion; (5) and (6) no source.                                             |
| —     | **Gate 1/2**: R1 to R3 green; the verdict of the five facts written in the report with what each decided (§4.5); the audit and the first weights sent to the maintainer with the questions of §10. The work does not wait for his answers: each has a default, and §6.1 keeps question 1 cheap to reverse.                                                  | A               |                                                                                                                                                                          |
| B     | The motion: (1) the types and the validation (§3.1). (2) `spring-easing.ts` and the routing (§3.2). (3) The reader: `draw`, `along`, `easing`, `trace` (§3.3), and the reason `'disappear'` (§3.7). (4) `timingBy` in the plan, `iterations` and `alternate` in the player, `endFrameOf`, backwards.                                                        | A (3)           | (2) beside (3), after (1); (4) after both: (3) and (4) write `keyframes.ts`, (2) and (4) `timing-plan.ts`.                                                               |
| C     | The split: `channel-split.ts`, then `claims/split.ts`, `atOnce` per channel, the tween's axis properties (§4).                                                                                                                                                                                                                                              | A (1, 2), B (4) | Alone on `claims/`.                                                                                                                                                      |
| D     | `animateStyle` on the registry (§5), with S1 to S12 and O6.                                                                                                                                                                                                                                                                                                 | B               | Beside C: it touches `animate.ts`, `claim-bridge.ts` and `player.ts`'s measure, and `keyframes.ts` and `timing-plan.ts` once B is merged; not `claims/` (§12, ruling 2). |
| E     | The eighteen callers (§6), in four batches of files: the at-once ones (`fab`, `text-field`, `navigation-rail-item`, `navigation-rail`, `switch`, `slider`, `split-button`, `state-layer`); those that release (`date-picker`, `tabs`, `menu-motion`, `fab-menu`); the surfaces (`snackbar`, `search`, `side-sheet`, `tooltip`); the loops. Then C3, C4, C5. | D               | The four batches; one controller and its spec are one task.                                                                                                              |
| F     | `disappear` at the entry points (§3.7); the layout's `%` and, once C is merged, its warning (§3.8); the docs of §8.1 written by hand; what the audit restores (§3.12).                                                                                                                                                                                      | B (3)           | Beside C, D and E.                                                                                                                                                       |
| G     | The pages of §8.2 and the fixture; K1 to K6 (§3.10); the generated facts of §8.1; the measures of §7.5; the weight; the step's report. **Gate 2/2**: the maintainer looks at the fixture and at the eighteen components.                                                                                                                                    | C, E, F         |                                                                                                                                                                          |

- Reviews go to the tasks that carry logic or an interface: A (1), B (4), C, D, and one controller per batch of E. The
  others are covered by the final review.
- A fact that fails its expected reading (§4.5) is applied as its row says, and the task that depends on it starts from
  that row; only a registry `translate` that is not composited in whole mode goes back to the designer.
- The step 3/8 tests that change their expectation are named: case C1 (A1), the `atOnce` test "all or nothing per
  property" (A12), and the reader's "draw and along are skipped" test (U7). No other test of step 3/8 is edited.

---

## 10. Questions only the maintainer can settle

Each has a default, which is applied if he has not answered when the work reaches it.

**Answered on 2026-12-01**: "oui ca me convient" to the four recommendations below. Questions 1 to 3 apply as recommended. Question 4 was overturned by its own measure the same day [Test]: with `printWidth: 120` more files differ from Prettier than with the default 80 (motion 211 vs 147, core 146 vs 96, ui-react 93 vs 52, apps/doc 229 vs 134, theme 29 vs 4), so the width stays at its default and no chore commit is made.

A layer count that grows with the holds (F 2/5, K5) does not reopen question 1: what would is in §12, ruling 6.

1. **The end state of the library's own components becomes a held animation** (§5.2, §6). It is the model's rule, and
   `AGENTS.md` asks that he be consulted before the mechanism of an animation is replaced: eighteen controllers stop
   writing their end state in the `style` attribute, and each keeps finished animations on its element instead (one
   per property, for as long as the component lives). Gain: one rule for everything that holds a value, and a CSS
   transition of the page never replays under a component in Firefox and WebKit [Test: S 10/10]. Cost: `element.style`
   no longer shows a component's state, and F 2/5 and K5 say what a page of them costs. **Recommended: yes**, as
   written. If no: `animateStyle` alone keeps inline; the controllers do not change (§6.1).
2. **The Angular and Svelte reading of "An exit only"** shows "Arrives with step 5/8" for one step, since `disappear`
   leaves the docs before those adapters have `presence: { exit }` (§8.2). **Recommended: yes.** If no: the paragraph on
   `disappear` stays in those two readings until step 5/8, and case D2 allows it there.
3. **The budget audit** (§3.12): which of the choices made for a figure come back. It arrives at gate 1/2 with a
   proposal per row. **Recommended in advance**: restore every behaviour that was given up; leave a structure that
   also has a reason of design.
4. **Prettier's width** (the step 3/8 report, §10, point 9): `.prettierrc` sets no `printWidth`, and the motion files
   are written at 120 columns. **Recommended**: `printWidth: 120`, in a `chore` commit of its own, before group B.

5. **`reverse()` on a play of the registry** (§5.1; §12, ruling 22), asked on 2026-12-02 and approved by the maintainer on 2026-12-02.
   `AGENTS.md` asks that he be consulted before an animation is restored. `animateStyle` reversed its play before this
   step; on the registry the command does nothing, for every play of the model. The ruling restores it with no new
   animation: each WAAPI animation of the play takes the opposite playback rate, on one clock, and the play ends on
   its first keyframe. Nobody calls it today in core, the adapters or the docs, which teach it as a command of every
   handle. **Recommended: yes**, as ruled. If no: the command does nothing on a play of the model, and §5.1, case S11
   and the docs say so. **Answered yes on 2026-12-02**: the fix round of Task 24/54 was waiting for it, and nothing
   else waited for the fix round.

For his information, with no answer needed: every page with a Udixio component that animates will load the registry
(§3.11); the figure comes at gate 1/2.

Also for his information, since he agreed on 2026-12-02 that the split per axis is loaded on demand (§12, ruling 23):
two things can be seen on a page whose split entry has not landed yet, and only then. Two motions that meet on the two
axes of one property before the entry is there cover each other for the time of the load, as in step 3/8 (the lower
one stops where it is and goes on when the entry lands, with no jump); and a motion that times its two axes apart,
played by `animateStyle` from an inline spec before the entry is there, plays that first time on one timing. A page
or a component that must not show either imports `@udixio/motion/axis-split` itself.

---

## 11. Decisions of this spec, in one list

- **Scope**: the complete motion, the split per axis, `animateStyle` on the registry with its eighteen callers,
  `press` with one owner, `disappear` out of the docs and of the new entry points. No new trigger, no adapter, no
  removal of the old model.
- **`claims.ts`** is cut into sixteen files by responsibility, around the one cycle of its functions, as a pure move proved by unedited tests, before the
  split is written; the split's mechanism and the registry's use of it are two modules.
- **The motion**: `timingBy` by keyframe key, grouped by equal timing; a keyframe `easing` only with curve timings;
  `iterations` a whole number in a spec; one `endFrameOf`, which returns the keyframe as written; two `timingBy`
  keys never name the same channels; "backwards" moves each easing to the keyframe that starts its interval, and
  takes no `delay` of the entry. The values read when a play starts are the start of its first pass only, which is
  an animation of its own when the play has more; the offsets of a list never go down; a handle says where its play
  ends (`MotionHandle.end`).
- **A free spring** is a `linear()` easing sampled at run time by the one sampler, at a step derived from a tolerance
  and its stiffness, cached and bounded; it has no fallback curve. `cssTiming` writes that same easing for a CSS
  transition. Its cost is measured and reported. The spring the model plays settles within 5 s, has a damping from 0.2
  to 1 and a stiffness of at most 100 000: one predicate, read by every door, bounds the easing at 275 stops and keeps
  it within the tolerance to its last stop; anything else is refused, at the definition in every build and without a
  throw at run time.
- **`draw`** is a dash measured from the shape's length: nothing is written on the element, nothing is owned.
- **The split**: on demand, never always; four registered properties; the bridge and the resting axis are holds, so
  nothing is inline; the bridge is made again whenever an axis under it changes, in every engine, since two of them
  compute it once (§4.6); a legacy claim is never split; the state tween learns the axis properties; `atOnce` is per
  channel. Five facts come first, each with what it decides written in advance; the compositor read gates nothing.
  Its code is an entry loaded on demand, asked for when an element may need it and never waited for: until it lands,
  the covering of step 3/8 applies (§12, ruling 23).
- **`animateStyle`** is a manual play at level 8: it takes a motion, `atEnd` (`keep`), `events` (false) and `atOnce`;
  its default timing is the model's; a kept frame is a hold; it imports the registry statically and adopts the legacy
  claims itself. A play is reversed by the registry, on its own animations, and then ends on its first keyframe (§12,
  ruling 22, approved by the maintainer on 2026-12-02).
- **The callers** follow seven rules: a controller sets, clears and gives back what it animates through `animateStyle`,
  never through `element.style`. Their tests read the computed style. An adapter's first-paint value under a size
  that rests on `auto` is removed by the controller at creation; no adapter changes (§12, ruling 24). A release
  shows what is kept under it, as the model says: a controller that keeps a frame in one state gives the property
  back after the motion that ends on rest, and only one that never keeps takes `release` (§12, ruling 25).
- **`press`** is exported by the main entry of `@udixio/motion` only.
- **`disappear`**: an `UnreadMotion` for the new entry points; unnamed in the docs; untouched in the type and the old
  entry points.
- **An invalid motion**: a definition throws, in every build; a motion given to be played never does: an invalid
  inline spec is an `UnreadMotion`, whole, with the reason `'invalid'`, in every build, and development reports it
  (§12, ruling 16).
- **A timing is tested against an oracle** written from literals; twins prove continuity only.
- **The compositor check** is a Chromium test that calibrates itself on two controls, or says that it could not read.
- **Weight** is measured and reported; the reference pages become a script of the repository.

---

## 12. Rulings on the plan's questions (2026-12-01)

The plan (`docs/superpowers/plans/2026-12-01-motion-step4.md`) ended on six questions for the designer. Each ruling is
also written where it applies: in the sections named here, and in the plan's tasks.

1. **`UnreadMotion.reason: 'disappear'` is written with the reader, in group B (3)** [Design]. Confirmed: the reason is
   a fact of `read-motion.ts`, and S5 of group D reads it. Group F keeps what the entry points do with it (§3.7).
2. **Group D touches no file of `claims/`, and `play` carries both** [Doc] [Hyp]. `atOnce` is `play` with the plan
   that has no timing group, and `play` with `'keep'` already releases what a `null` clears; only an `auto` size is
   new, and `keyframes.ts` and `player.ts` carry it (§5.1, §5.2). If case S4 shows that the registry itself must
   change, that one step goes to the last task of group C that writes `claims/`, as a commit of its own, and only
   S4's reading of `auto` waits for it.
3. **The `transform` warning is a report of the registry** [Design]: the play checks for a layout binding, through
   `layoutEngine()` (§3.8). One point of entry sees every claim of the new model, where the layout would have to read
   the claims of each element it follows. Its step waits for group C, which is alone on `claims/`.
4. **The settle epsilon is a datum of the generator**, in `scripts/spring-settle.json`, generated into
   `spring-data.generated.ts` [Design] (§3.2). It takes the path every token datum takes, and asks nothing of Node's
   TypeScript loader.
5. **The audit is Opus's, effort `medium`; its restorations are Haiku's** [Doc: `AGENTS.md`] (§3.12). To judge from
   sixty diffs whether a behaviour was given up is research, and a row read wrong is a behaviour never restored.
6. **No threshold, and a layer count that grows does not reopen question 1 of §10** [Design]. The maintainer said yes
   knowing that the cost was still to be measured, and a layer count is not something a user sees. F 2/5 (gate 1/2)
   and K5 (gate 2/2) are reported page against page, with and without the holds. Two things go back to him, through
   the designer: a figure that changes what a user sees (a defect on screen that the holds cause), and a frame-time
   regression that is measured, which means larger than the difference between two runs of the page without the
   holds. §6.1 keeps the reversal cheap: the registry's keeper changes, and the controllers do not.
7. **`cssTiming` writes a free spring as its sampled `linear()`** [Design] (§3.2), asked while the types were written.
   It neither throws nor narrows its parameter: a CSS transition accepts `linear()`, the one sampler already gives the
   string, and a timing the model accepts must not break the components that move by a transition.

Three more were asked at gate 1/2 by the budget audit (§3.12) and are applied by the plan's Task 44/54.

8. **A definition is checked in every build, whole** [Design] [Doc: `aaf1be07`]. "Development only" was a `perf` commit
   for two size lines; case U6 of the step 3/8 spec recorded it afterwards, and this ruling supersedes its words "in development". The
   rule: a refusal is the same in every build, and development adds reports. Every other refusal of the package (a
   name, a reserved word, a second definition, a trigger's name) already throws in production, an invalid spec left
   unchecked fails later with an error that names nothing, and a plain page, which has no `process`, never had the
   check. No subset: one grammar has one validator. Values, gestures and sequences, written on the same rule, follow.
9. **The runtime manifest reads its facts from modules with no runtime import; `NAME_PATTERN` stays in `manifest.ts`**
   [Design] [Doc: `026c03c0`]. `BUILT_IN_FACTS` and `TriggerFacts` move to `built-in-triggers.ts`, `SPATIAL_PROPERTIES`
   to a leaf `spatial-properties.ts`, and `trigger.ts` and `keyframes.ts` re-export them. Moving `NAME_PATTERN` would
   break the cycle and still make the manifest, a contract of data, import the registry of defined triggers, which is
   the engine entry's until step 5/8.
10. **A lazy entry of the old bindings that does not load is reported in development, once per entry** [Design]. The
    text, the continuous and the layout loads of `bind.ts` are the three that swallow a failure every other loader
    reports. What the element does is unchanged, and an exit that plays whole while the text entry is still loading is
    the wait of a lazy entry, not a failure: it is not reported.

One more was asked after the step 3/8 final review, which found that a report made once per element hides a second,
different problem on the same element.

11. **A motion left out is reported once per element and reason** [Design]. `14f51ae5` keyed the report by element and
    message, and the README, `motion()`'s TSDoc and test 4 of the framework-urls plan said once per element: neither
    is the rule. A reason is a category of `reportIgnored`, named by its caller and not read from the text: a second
    name of a kind in a list, a name given under a key of another kind, a kind a component reserves, an element with no
    box to give, a legacy kind a trigger takes. Several motions left out of one element for the same reason make one
    report, which names the first: the fix is the same for each, and a list of five names must not print four lines.
    A motion left out for another reason makes its own report, because it is another fix, and the developer who reads
    one line must not conclude that the element has one problem. The message is not the key: it carries the names, so
    it would print one line per name, and a change of wording would change what is reported. `reportIgnored` takes
    the reason as a parameter and keeps the reasons reported for each element. The case of `bind.browser.spec.ts`
    (slide and shake left out of one list, one report naming slide) and test 4 of the framework-urls plan (two wrong
    sources on one element, one report) both hold as written, each being one reason; `ignored-report.spec.ts`
    asserts one report for two messages of one reason and two for two reasons. `7e6b19e9`, which restores once per
    element, is not merged.

One more was asked by the review of Task 12/54, which measured an easing with no bound on its size and an end outside
its tolerance (`chk.mts`, `chk2.mts`; the designer's own measures are `bounds.mts`, `chk-bounds.mts` and `grid.mts`, in
the session's scratchpad, and the fix round writes them as tests).

12. **A free spring is played only if it settles within 5 s, with a damping of at least 0.2 and a stiffness of at most
    100 000; anything else is refused** [Design] [Test] (§3.2). Three defects had one cause each, and the predicate
    removes the causes rather than treating the easing:
    - **(A) The count had no bound** (39 530 stops and 738 KB at a damping of 0.001). A settled spring's count is about
      `55 / dampingRatio` whatever its stiffness, so the floor on the damping, `MIN_DAMPING_RATIO`, is the cap on the
      count: 275 stops, 5 KB. No floor on the step and no cap on the count: both draw a valid spring outside its
      tolerance. The ceiling on the stiffness, `MAX_STIFFNESS`, is where a spring becomes a cut (30 ms critically
      damped), and keeps the millisecond resolution of the critically damped settle time out of the count.
    - **(B) The end jumped** (up to 0.85 of the travel) because the 5 s cut of `springSettleTime` ended a spring that
      was still moving. A spring that has not settled at `MAX_SETTLE_TIME` is refused; there is no end treatment, which
      would be an invented curve. The gap of 0.0024 to 0.0029 belonged to the same refused springs: inside the bounds
      the tolerance holds to the last stop with the step unchanged (largest gap 0.001943 over 3 049 springs), because
      the chord error and the epsilon of the last stop are spent at the two ends of the curve and do not add. The
      invariant is that the epsilon is at most half the tolerance.
    - **The ranges** are the ones of a UI spring, each with an engine's reason and not a taste: the tokens are inside
      (damping 0.6 to 1, stiffness 200 to 3 800), a soft spring that settles is accepted whatever its stiffness, and
      the three constants are data of `spring.ts` that one line moves.
    - **Refused where** (ruling 8): by `defineMotion` in every build, as `invalid_value`; at run time by having no
      route, the end written at once and reported, never by a throw. `springEasing` and `cssTiming`, called by name,
      throw a `RangeError`.
    - **Settled with it**: (C) `springStateTween` declines an invalid spring; (D) `define-motion.ts` imports the two
      predicates of `spring.ts`; (E) the route cache keys a free spring by `scheme|stiffness|dampingRatio`; (F)
      `routeTiming` routes a free spring, on `support.linear` alone; (G) `startRoutedMotion` refuses
      `{ stiffness }` alone as it refuses `{ stiffness: 0 }`; (H) `cssTiming` rounds its milliseconds to 3 decimals.
    - **Not changed**: `springSettleTime` keeps its cut at `MAX_SETTLE_TIME` for a travel that carries a velocity (the
      state tween, the layout flight), where the time depends on the gesture and not on the params alone.

One more was asked by the review of Task 14/54, which read §3.1 against the merged code and found four points that
§3.1 left open or stated against a rule already in force.

13. **A backwards exit takes no delay; a play ends on a keyframe, returned as written; two `timingBy` keys never name
    the same channels** [Design] [Doc] (§3.1).
    - **(1) The step 3/8 rule holds, and §3.1 is amended; the test is not** [Doc: the step 3/8 spec, §3.5;
      `presence.browser.spec.ts`, "a backwards exit takes no delay of the entry"]. §3.1 copied the model's sentence
      ("`timingBy`, `delay`, `iterations` and `alternate` are kept") without the ruling made since. A delay says
      when an entry starts after what caused it: the place of an element in an arrival. Its exit has another cause and
      another instant. From that instant the element is `inert`, so an exit that waited would leave on screen, for
      the length of the delay, something that looks present and answers to nothing; and an entry interrupted during
      its delay would hold its first keyframe, invisible, before it leaves. A removal is never made to wait (ruling
      10 says the same of a load). An arrival in a cascade is not a `delay`: it is the element's stagger (the model,
      §3.4), which this ruling does not touch. An exit that must wait is written apart, with its own `delay`, and
      keeps it. `iterations` and `alternate` stay kept: they say what the motion is, not when it starts.
    - **(2) `iterations` is a whole number, in a spec and for `animateStyle`; `endFrameOf` computes no frame**. A
      play of 2.5 iterations ends between two keyframes, on a value only the browser can interpolate (a colour, a
      length with a unit, `auto`, a custom property). To keep it, the registry would have to read it back from the
      computed style, and a reduced `end`, which creates no animation, could not know it at all. Nothing asks for
      it: a motion that must end half-way is written with the keyframe it ends on. So the validator refuses a number
      that is not whole (`/iterations: invalid_value`), in every build (ruling 8), `animateStyle` throws its
      `RangeError` for one as it does for 0, and `endFrameOf` is defined on whole numbers only. An infinite play has
      no end: its reduced form is `start` (§5.1) and `endFrameOf` is not asked.
    - **(3) `endFrameOf` returns the keyframe as written, not the last value written per channel** [Doc:
      `claims/frames.ts`, `completedFrames`; `claims/kept.ts`; `clearedChannelsOf`]. A channel the last keyframe
      leaves out does not end on its earlier value: WAAPI ends it on the underlying value, and the registry completes
      the frames it plays the same way ("a channel its last keyframe leaves out ends on the frame under it"), keeps
      "only what the last keyframe names", and reads the `null`s of that keyframe to remove what was kept. Filling
      the end frame with earlier values would keep `y: 24` after `[{ opacity: 0, y: 24 }, { opacity: 1 }]`, where
      the element has come back to its own `y`; it would report an end away from rest that is at rest; and it would
      lose the `null`s. The three readers of Tasks 15/54 and 16/54 need exactly what is written: `keep` the channels
      named, the report the numbers named, a reduced `end` the values named. **One case was wrong**: a play of one
      keyframe starts from the current values, so when it alternates over an even number of iterations it ends on
      them, not on its one keyframe (`{ scale: 1.1 }`, twice, alternate: a pulse). Its end frame is a frame that
      writes nothing: `keep` keeps nothing, the report says nothing, a reduced `end` sets nothing, as "a single
      keyframe reversed to its start keeps nothing" already says of a handle (§5.1). The frames an alternate play
      plays are completed against that same end frame, the first keyframe when it comes back (Task 15/54).
    - **(4) Two `timingBy` keys that name the same channels are refused, on each key**
      (`/timingBy/<key>: duplicate-key`). No order rule: the order of an object's keys is not something an author
      writes on purpose, and the canonical copy sorts them, so "the first wins" would give a definition and its copy
      two different timings. `timingByKeyOf` keeps its one rule, the narrower key wins (`x` over `translate`),
      which is between keys of different widths and is not a tie; with ruling 8 a tie never reaches it. `translate`
      beside `x`, and `scale` beside `scaleX`, are not duplicates.
    - **Settled with it**: `endFrameOf` is exported from the main entry, as §8.1 lists it; a reversed `offset` is
      rounded to six decimals (`OFFSET_DECIMALS`), a millionth of the play, so that `1 - 0.7` is 0.3 in a test, in
      the manifest and after two reversals, as `along` already rounds its percentage.

One more was asked by the review of Task 15/54, which found that a play which alternates back to its first keyframe
ends on the values read when it started, and by four smaller findings of the same review.

14. **The values read at the start are the first pass's only; a handle says where its play ends; offsets never go
    down** [Design] [Doc] (§3.1).
    - **(1) Ruling 13 is not amended: the mechanism is** [Doc: `claims/frames.ts`, `completedFrames`; `player.ts`,
      `keyframesToPlay`; `claims/play.ts`, `from`]. Ruling 13 and Task 15/54 say that a play which comes back ends
      each channel its first keyframe leaves out on what is under it. The code cannot: the first keyframe of the one
      WAAPI animation is given the values read now, and `direction: 'alternate'` ends an even play on that same
      keyframe. The review saw it for a channel the first keyframe leaves out. It is wider: a play that interrupts
      what shows a property (`from: 'current'`, which a held state under it is enough to cause) has every value of
      its first keyframe replaced by the value shown, so `[{ opacity: 1 }, { opacity: 0.4 }]`, twice and alternating,
      over an opacity shown at 0.6, ends at 0.6 where its end frame says 1; `keep` then cuts to 1 and a release cuts
      to what is under. An event started again while it plays (a second click on a shake) is that case, so it is not
      rare. The same root makes a third pass start from the values read now, and every iteration of a play that
      repeats without alternating.
    - **The rule**: the values read now are a fact of the instant the play starts, so they are the start of its first
      pass and of nothing else. Every later pass plays the keyframes as written, completed at both ends of the list
      against what is under the play, by the rule `completedFrames` already has for the end frame (the frame under
      it, and over rest or over what runs the underlying value, live; a `null` is never filled). A list of one
      keyframe has a start that writes nothing, and it is completed the same way: over a held state, a pulse comes
      back to the frame of that state, whose hold the play replaced, and not to the rest under it.
    - **The mechanism**: when a play has more than one iteration and its first pass does not start from its keyframes
      as written, each timing group plays **two animations, created in one task**: the first pass (the keyframes with
      the values read now as their start, one iteration, forward, `fill: 'backwards'`), then the other passes (the
      keyframes as written and completed, `iterations - 1`, `direction: 'alternate-reverse'` when the play
      alternates and `'normal'` otherwise, a delay longer by one iteration, `fill: 'forwards'`). They share one
      timeline and one start, so at any time exactly one of them is in effect and the pass changes with no frame of
      anything else; the first one does not fill forwards, because it would then be the underlying value of the
      second and a live end would end on it. One handle drives the pair as one animation: one clock, one `seek`, a
      `finished` that is the second's. Every other play is one animation per group, as before, so a play on an idle
      property with a whole first keyframe costs nothing more.
    - **What the release does: nothing new.** The play ends on its end frame as written and on what is under it for
      the rest, which is what a release shows and what `keep` keeps. The "ends away from rest" report keeps reading
      the end frame as written, and is right again: a first keyframe that is away from what is under it is the
      author's, and is reported.
    - **Refused: a carried start that is also the end** (ruling 13 amended). It costs no code and writes the defect
      into the rule: the end of a play would depend on what it happened to interrupt, `endFrameOf`, which the
      reduced `end` and `keep` read, would no longer say where the play ends, and the cut at the release stays on
      screen. **Refused: a transition at the release.** It hides the cut behind a motion nobody wrote, after the
      iterations the author counted; it needs a timing that no spec gives, a `finished` that waits for it or does
      not, and a second form for `keep`; and the return pass still heads for the wrong value before it is corrected.
      **Refused: the last iteration apart.** It is the same cost as the first pass apart (one more animation per
      group) and leaves the passes between them starting from the values read now. **Refused: one animation with
      the passes unrolled into its keyframes.** The timing of a pass is the easing of the effect, which WAAPI mirrors
      on a pass played backwards; unrolled, each interval needs the mirrored easing written by hand (a reversed
      `linear()`, a flipped curve), the list grows with the iterations, and an infinite play has no list.
    - **Not changed**: `endFrameOf`, the end frame of one keyframe that alternates back (it writes nothing: the
      play comes back to what is under it, which §3.1 now says in those words), `MotionHandle.duration`, the
      timing of a pass, and the axes in whole mode: the axis a keyframe does not name keeps the value read when the
      claim's first animation was created (§4.2), in every pass.
    - **(2) A handle says where its play ends: `MotionHandle.end`, read through `endOf`** [Doc: `compose.ts`,
      `composeHandles`; `player.ts`, `handleOf`]. `duration` is one iteration, so `delay + duration` is the end of
      the first pass: `composeHandles` cuts each `seek` there, and the callers that jump a play to its end under
      reduced motion (`triggers/presence.ts`, the reveal and the play of `bind.ts`, `sequence.ts`) land on the far
      keyframe of a play that alternates, which then plays its way back. The inspection calls a play idle from then
      on. A step of a sequence is not one of these plays: it does not repeat (ruling 19, which withdraws the sentence
      this one replaces, "a sequence also starts its next step after the first iteration of the one before");
      `sequence.ts` reads `endOf` and `seekToEnd` so that the package has one way to read an end. `end` is optional
      on the contract: a handle without one plays its duration once, which every handle of a provider does today.
      `endOf(handle)` is `handle.end ?? handle.delay + handle.duration`, and `seekToEnd(handle)` seeks there and
      does nothing for a play that never ends; a composition ends with the last of its children and clamps each
      child to its own end. Not `duration` made the whole play (§3.1 keeps it one iteration, and the oracle and the
      state tween read it so), and not an `iterations` field, which a composition of two plays cannot state.
    - **(3a) A list whose offsets go down is refused by the validator, on the keyframe that goes down**
      (`/keyframes/<i>/offset: invalid_value`), in every build (ruling 8). Confirmed as the review recommends:
      `element.animate` throws for it, so left unchecked it is a throw in the middle of a play, with an error that
      names no motion. Keyframes without an offset are not compared, and equal offsets are valid. No new code: the
      value is invalid where it stands, as an offset of 1.2 is. `backwardsOf` reverses the list and each offset
      together, so a valid list stays valid.
    - **(3b) Task 44/54, part 1/4, is enough, and `repeatOf` gains no fallback.** An inline spec is unchecked in a
      production build until that part removes the guard of `checkSpec`, and that is true of every field of it: an
      offset of 1.2 or a list that goes down throws from `element.animate` today exactly as `iterations: -1` does. A
      fallback for one field is the cheap subset that ruling 8 refused, and it would play an invalid motion once, in
      silence, in the one build where nothing else is checked. The no-throw rule of ruling 12 is about a value that
      reaches the player from more than one door (a timing comes from a spec, from a component's prop and from
      `animateStyle`); `iterations` has two doors and each has its refusal: the validator, and the `RangeError` of
      `animateStyle`. What changes is the order: part 1/4 is no longer free to wait behind groups C to E. It lands
      right after the fix round of Task 15/54, and nothing of the package is published before it (it is not
      published today).
    - **(3c) The report is silent for a live end only when the play ends on it**. A list whose last keyframe is at
      `offset: 0` has no end keyframe (the reduced `fade` of an entry is written so), and a play that ends forward
      on it ends on what is under. `endsAwayFromRest` read that marker on the end frame, which is the first keyframe
      when the play comes back: `[{ opacity: 0.5, offset: 0 }, { opacity: 1 }]`, twice and alternating, was never
      reported. The test is: the end frame is the last keyframe of the list, and that one is at `offset: 0`.

One more was asked by the review of Task 16/54, which measured a partial draw from rest on a shape with no dash: its dasharray
flipped from `none` to a length at half-way, so the stroke showed whole for half of the transition and then jumped, and the
return mirrored it.

15. **A shape with no dash is a shape drawn whole: its dasharray reads as its length and its dashoffset as 0** [Design]
    [Test] (§3.3).
    - **The start and the live end.** A play starts on the dash the element shows before it: when that is `none`, the start
      is the length of the shape, given as a keyframe of its own when the first keyframe does not set the dash at offset 0.
      A release that ends on what is under it ends the dasharray on the length; its dashoffset stays live, and ends on what
      is under it.
    - **A known limit, not fixed here** [Hyp]. Each property is played by an animation of its own, and the dashoffset's
      cannot see the dash: it starts on the offset the element shows, which is 0 unless the author sets one on a shape with
      no dash. Such an offset starts the draw off the whole stroke. The maintainer decides whether it is worth more code.
    - **Settled with it.** `shapeOf` keeps a length above zero only: a zero length is measured again at the next read of the
      claim, and is not kept.

One more was asked by the review of Task 44/54, part 1/4 (`f80da032`), which found that an invalid inline spec now
throws out of `attach` in a production build, where §3.2 says that a refusal at run time is never a throw.

16. **A definition throws; a motion given to be played never does: an invalid inline spec is an unread motion, in
    every build** [Design] [Doc: `read-motion.ts`, `attachment.ts`, `attach.ts`] (§3.2).
    - **Two texts disagreed, and the code followed one of them.** §3.2 and ruling 12 say that a refusal at run time
      is never a throw; part 1/4 of Task 44/54 says that the inline read of `readMotion` follows `checkSpec`, which
      throws. Neither build ever ran the first: before `f80da032` development threw and production played the spec
      unchecked, and since it both throw. One mistake also has three outcomes today [Doc]: an `attach` made when the
      engine is loaded detaches and throws to its caller (`bindAttachment`); the same `attach` made before the engine
      lands returns, and `bindPending` later catches the throw and writes a `console.error`, in every build, for an
      attachment that never binds; and a `play` asked before the engine lands is run by whichever call binds the
      attachment, so its throw has no caller of its own. In React the first case is a throw from an effect, which
      unmounts the tree.
    - **The rule has two doors, and each has one behaviour.**
      - **A definition**: `defineMotion` and `validateMotionSpec` (and `defineValue`, `defineGesture`,
        `defineSequence` and their validators, part 2/4). It throws a `TypeError` in every build and registers
        nothing: ruling 8, unchanged. A definition is written once, as a literal, and runs when its module loads: the
        throw lands in the author's own stack, before anything is mounted, and it is the same throw at every load.
      - **A motion given to be played**: `readMotion`, and so `attach`, `Attachment.update`, `Attachment.play`,
        `animateStyle` when it is given a motion, and every prop of an adapter that reaches them. It never throws
        for what the motion is. An inline spec is validated at each read, in every build, by the same validator,
        whole (ruling 8: one grammar, one validator, no subset). When it has issues the reading is an
        `UnreadMotion` with `reason: 'invalid'` and the `issues`, and what an entry point does with an unread motion
        is already written: the trigger attaches nothing and the others of the attachment bind, a presence is
        released as for a motion with no keyframes, `play` returns a handle already cancelled. Development reports
        it once per element, trigger and issues, with the issues in the message; a production build makes no
        report and does the same thing.
    - **Ruling 8 holds, as behaviour.** "A refusal is the same in every build, and development adds reports": the
      refusal of an inline spec is that nothing of it is played, in every build, and the report is development's.
      What ruling 8 refused is a build that runs a path the other never runs; a throw in development and a silent
      skip in production would be that again, so development does not throw either.
    - **Why not a throw to the caller** [Design]. A spec written inline is a value of the render: its keyframes and
      its spring are often computed from props or data, so it can be valid in every test and invalid for one user's
      input. "What a render computes must not break the page" (§3.2) was written for the params of a spring, and an
      offset or an `iterations` computed the same way is no different. The caller of `attach` is rarely the author:
      it is an adapter's effect, where a throw costs the whole tree and not one motion.
    - **`play(inline)` is unread too, not a throw** [Design] [Doc]. It is called by name, as `defineMotion` is, but
      three facts put it on the side of a use: it already returns a cancelled handle and reports for every other
      unread motion, so a throw would give one function two ways to refuse; its argument is as often a prop passed
      on as a literal; and a play asked before the engine lands runs later, outside its caller's stack, so a throw
      could not reach the caller in every case and the outcome would depend on what had loaded.
    - **Whole, not field by field** (§3.2, amended). An inline spec whose only fault is a free spring outside its
      bounds is unread like any other invalid spec: its end is **not** written at once. §3.2 gave that case the
      path of a timing with no route, which no development build ever ran for an inline spec, since the validator
      threw first. To play the valid part of an invalid spec is the subset ruling 8 refused, and it needs a second
      reading of the issues to tell which ones are harmless. The path "no route, the end written at once" stays
      for a timing that comes with no spec: an option of `animateStyle`, a timing prop of a component, a
      transition (ruling 12).
    - **The reader is total** [Design]. `readMotion` returns for any value: a value that is not a string or an
      object is unread with `/spec: type`. An invalid spec has no canonical copy, so its `key` is `invalid:`
      followed by its issues, and `canonicalOf` never sees it. Two invalid specs with the same issues compare
      equal, which is right: both attach nothing, and one report covers them (a spec computed at each render
      reports once, not at each render).
    - **`update` is no longer refused whole for one motion.** The step 3/8 test "update is atomic: a value that is
      not a motion throws before any trigger changes" recorded the throw, not a decision: with this ruling the
      invalid trigger attaches nothing and the other triggers of the same update change. An update still throws,
      and still leaves the earlier bindings, when a trigger's own `watch` throws: that is the application's code,
      not a motion.
    - **The error of a definition names its motion** [Design]: `defineMotion` throws
      `Invalid motion spec "<name>": <issues>`; `validateMotionSpec`, which has no name, keeps
      `Invalid motion spec: <issues>`. Ruling 8 refused "an error that names nothing", and a table of definitions
      made in a loop has one stack line for all of them. The name is asserted before the spec is read, so it is
      safe to print.
    - **Refused: a throw at every door** (part 1/4 as it landed). One sentence too, but it breaks a page for one
      motion, it cannot be kept before the engine lands, and it contradicts §3.2 for the same value depending on
      whether it stands in a spec. **Refused: a throw in development only.** Two builds, two refusals (ruling 8).
      **Refused: a `console.error` in production.** A report is development's (rulings 8 and 10), and
      `bindPending`'s error for an attachment that could not bind stays for what it was written for, a trigger
      that throws. **Refused: a fallback per field** (ruling 14, (3b), which stands: an invalid `iterations` of an
      inline spec still never reaches `element.animate`, as an unread motion and no longer as a throw).
    - **Not changed**: the `RangeError`s of `springEasing`, `cssTiming` and of `animateStyle`'s own options, which
      are arguments of a function called by name and not a motion (rulings 12 and 14, (3b)); a `MotionRef`, which
      is a definition's and is not validated again; values, gestures and sequences, which have no inline door
      (their bindings take a name or a reference) [Doc: `value-binding.ts`, `gesture-binding.ts`], so part 2/4
      stands as written; the old entry points (`motion()` and `bind.ts`), which throw as they do today until the
      end of step 5/8 (§3.7); the weight, which is measured and named.

One more was asked by the implementer of Task 18/54: the split changed what four tests of `claims.browser.spec.ts`
see, and its code left the text of §4 on four points.

17. **Two axes with two claims run side by side, kept frames alone never split, and the animations of a split
    property are not counted** [Design] [Doc] [Test] (§4.1, §4.2, §4.4). The designer ran the code changes of this
    ruling and the one test edit in Chromium before writing it: the 100 tests of `claims.browser.spec.ts` and the 7 of
    `channel-split.browser.spec.ts` pass. One test is edited; the three others pass as written.
    - **(1) A press on `y` and a hover on `x` both run: it is the step** [Doc: §4.1 (a)]. The test "a covered axis
      waits for its property until step 4/8" recorded the covering this step removes, in its own title. Its
      expectation changes as C1's did: the hover finishes, `x` reaches 8, `y` stays at 10 at every frame. It is the
      only one of the four that is edited now.
    - **(2) What a split shows outside is values, an empty element at rest, and `claims()`; not a count** (§4.2).
      A whole property is one hold or one transition, and the tests that count it stay as they are: nothing changed
      there. A split property carries the two underlying holds, what each claim shows, and the bridge, which is made
      again in each frame; their number and their order in `getAnimations()` follow the mechanism, and a test that
      read them would fail the day the two underlying holds become one animation. Fewer animations was considered
      and is not asked: each of the five has a reason, a persisted hold costs nothing at rest (K4), and what a user
      could see is measured by K2 and K5, not by a count. So a test of the registry that runs on a split
      property asserts values, and `getAnimations()` empty at the end. The cases of
      `channel-split.browser.spec.ts` that read the bridge are tests of the mechanism and keep reading it.
    - **(3) Two kept frames on the two axes do not split** (§4.1 (a), amended). Rule (a), read to the letter, splits
      them: one kept claim is made per channel [Doc: `claims/kept.ts`, `keepOn`]. But that is how they are stored.
      A kept frame is data, the registry shows the kept frames of a property with one hold, and cancelling that
      hold from outside drops both [Doc: `dropKeptOn`]: for the question "who needs this property", they are one
      holder. Split, they would show the same pixels as one hold of `translate: 100px 20px`, for ever, at the
      costs of §4.1 (the main thread, a layer, no author transition, a rest value that no longer follows a
      breakpoint), on any element that kept two axes in two plays. The costs were accepted for two claims that
      move; nothing moves here. A kept frame beside any other claim still splits, by (a) and (c): the other claim
      moves, or will. One more thing is needed, which the run showed: when a hover leaves a split and hands its
      axis back to a kept frame, that return belongs to the kept frame, and a merge in that task cancelled it
      (`finished` was `'cancelled'`). A return to a kept frame is a hand-back like a return to rest, so the merge
      waits for it as well. With both, the two tests on kept frames pass as written [Test], and their count of one
      is now also the check that the property merged.
    - **(4) A driver on `x` under a hold of `y` is a split, but Task 19/54's: until then a property a driver is on
      does not split** [Doc: §4.1 (a)] [Test]. The test's count was the smaller defect. The split of Task 18/54
      carries what a property shows (a hold, a transition); a driver's animation is neither, so it stayed written
      on the whole property, under the bridge: while the hover held `y`, the driver showed nothing on `x` (0 where
      50 was sought), and showed again at the merge. Task 19/54 owns "a driver on one axis beside a state on the
      other" (A7) and makes the driver's animation again on its axis. Until it lands, a driver holds its property
      whole, as a legacy claim does, the covering of step 3/8 applies, and the test passes as written. Task 19/54
      then edits it to read values: in the task of the seek, the driver shows `x` and the hold still shows `y`; the
      release ends `y` on a base read without the hold. The hold made again above a driver in whole mode keeps its
      own test ("a hold above a driver is created again, in the same task…").
    - **Under an axis, its underlying value: confirmed, and §4.2 is amended.** The text said "the value read from
      the computed style when the split began". That is right only for an axis no claim writes. Under a claim, the
      value read is the claim's own, and the underlying hold is what a live end, a release and a hand-back end on:
      A1 caught an axis that never came back to rest. The base of the lowest claim on the axis is the value with
      nothing of the registry in it, which is what the sentence meant. The cost stays the one §4.1 names: it is a
      value read earlier, and a breakpoint is seen at the merge.
    - **The merge waits for a return that no claim owns: confirmed, and it is (c)**. "Hand back one channel while
      another claim is the top of the other" lasts until the return has ended, whether or not its claim is still in
      the registry. A whole twin of it could not be made in any case: the property would have one transition with
      two owners. §4.1 now says so, and says that a handle settles after the split or the merge its end causes.
    - **The merge waits for a repeating play that runs as a pair: refused as a rule, and no longer the case** (amended
      by ruling 19). A play that repeats for ever would keep its property split, on the main thread, with one claim
      left: the cost of a split with none of its reasons. The wait stood until Task 19/54, as it was safe. Task 19/54
      landed the merge that twins each animation of the transition, the pair as two whole animations with the timing
      and the `startTime` of each (§4.1): a pair merges while it runs. What still holds a merge is a claim whose two
      axes cannot be twinned index by index, until those transitions end (§4.1).
    - **No split while a legacy claim holds the property: it is §4.1**, written one task early. Case A8 stays with
      Task 19/54, which also tests a legacy claim that arrives on a property already split.
    - **A state tween is not twinned at the split: it is carried with its velocity** (§4.4; amended by ruling 19). A
      twin cannot do it, since the tween's keyframes are sampled for one travel. Until Task 20/54 the tween went on
      from the value shown and its velocity was lost. Task 20/54 landed the carry, across the split and the merge, for
      the tween the property shows when the split is entered; ruling 19 makes that the case whenever a starting claim
      causes the split.
    - **Not ruled: an animation of the split cancelled from outside** [Hyp]. The bridge is made again by the next
      operation or frame; an underlying hold is not. No test asks for it, and the cancel of a claim's own hold or
      transition keeps its step 3/8 rule on an axis. It is looked at with Task 19/54 if a case shows it.

One more was asked by the review of the bridge's refresh, which F 3/5 (e) measured after §4.2 was written.

18. **The bridge is refreshed by a target-less WAAPI ticker; approved by the maintainer on 2026-12-02** [Design] [Test: F 3/5 (e)]
    (§4.2). A frame callback runs after the callbacks that the page registered before it, and in Firefox and WebKit, where the held
    bridge is frozen (F 3/5 (a)), a page's callback that reads its element there sees the bridge of the frame before: one frame late,
    for each callback that runs first. The registry refreshes the bridges from a ticker instead: a one-millisecond animation with no
    target, started at the current time, whose finish is sent in the step that updates the animations, before any frame callback.
    Its finish does what the frame callback did (the two-pass frame, the idle stop, the `isConnected` guard) and asks for the next
    ticker while one is due. The registry keeps the ticker it asked for until it finishes or is cancelled; a ticker the page cancels
    is made again at the next frame, so a cancel does not stop the bridges of the window for good. Chromium is unchanged: its bridge
    follows the axes (F 3/5 (a)). No engine lists a running target-less animation in `document.getAnimations()`, so the tests that
    count tickers record them as the window makes them. Tests: A1 and C1 in Firefox and WebKit; the mechanism test of
    `channel-split.browser.spec.ts`, no ticker at rest or after the merge.

One more was asked by the orchestrator after Task 20/54 (`e6a33ed9`, `4307fc8e`, `81b62487`): the plan's scenario "an
event on `x` started at 40 % of a hover on `y`" fails, and three sentences of this spec and of the plan no longer say
what Task 19/54 landed.

19. **A claim that starts is counted before it shows: the split it causes is entered first** [Design] [Doc] [Test]
    (§4.1, §4.2, §4.4). Option A of the question, for every split a starting claim causes; option B is refused.
    - **What was measured** [Test: Chromium, on `81b62487`, with a probe that is not committed]. A hover whose frame
      is `{ y: -40 }`, played by the state tween, and an event `[{ x: 20 }, { x: 0 }]` (level 8, above the hover's 5)
      started when `y` reads -21.1 px. In the task of the play: `y` reads 0, and it then starts again from rest (-3.7,
      -11.8 and -21.1 px at the next three frames); `x` reads 0, where the same event on an idle element reads 20; and
      the hover's `finished` resolves `'cancelled'`, after which the hover reaches its frame and holds it. When the
      property is already split (a state on `x` first), none of the three happens: `y` goes on from -21.1 px and the
      hover resolves `'finished'`. So the defect is wider than a velocity: a position, an outcome and the start of the
      event.
    - **One cause** [Doc: `claims/play.ts`, `claims/hold.ts`; `claims/lifecycle.ts`, `replaceVisible` and
      `settleReplaced`; `claims/split.ts`, `arrive`]. A hold or a play records its claim and shows it on the whole
      property, which is the covering of step 3/8, and the split is decided after. Shown whole, the event replaces the
      hover's transition, so the hover is settled as a claim that was covered; it starts from the values shown, since
      the property shows something, though its own axis is idle; and it leaves the split nothing to carry on `y`: the
      hover arrives there as a claim that had been covered, from what the bridge shows, which is rest, with no
      velocity. For part of a task the registry was in a state that the step exists to remove, and each symptom is a
      trace of it.
    - **The rule** (§4.1). Before a hold or a play records its claim, the registry reads the tops the two axes will
      have with it. When they ask for a split, by (a) or by (b), it enters the split first, with the claims that are
      there: the transition of the property is carried by `carryOver`, the one path that twins a transition and
      carries a state tween with its velocity (§4.4). The claim is then recorded by axis and shown on its axis, where
      every rule of a one-channel property applies (§4.2): it starts from its first keyframe when the axis is idle,
      and it covers nothing on the other axis. The question is the one `reconsider` asks (two tops that differ, no
      legacy claim, nothing that cannot split), asked on the tops as they will be: no property splits that did not
      split before, and none stops splitting. For (a) the claim's `atOnce` is not read: a press that changes `x` at
      once beside a hover that moves on `y` would replace the hover's tween just the same.
    - **The mechanism is already there for (b)** [Doc: `claims/split.ts`, `splitForPlan`]. Task 19/54 enters the split
      before the claim is recorded when one play has two timings, so that its animations are made per axis. The same
      call now serves (a): `splitForPlan` becomes `splitForClaim`, with the same parameters. `reconsiderSplits` stays
      after the work of each call: it merges, and it enters the splits that no starting claim causes (a release that
      uncovers two claims, an end, a cancel, a settle). Those are not changed: a press over a state on `x` and a hover
      on `y`, released, hands both axes back with no jump [Test: the same probe].
    - **Refused: option B**, to keep "show, then split" and hand the arrival the velocity of the tween that the
      showing replaced. It repairs one symptom of three, and not all of that one: the arrival would also need the
      value, since `y` starts again from rest. It needs a note passed from `replaceVisible` to `arrive` inside one
      task, which is a second way to carry a tween beside `carryOver`. And it leaves the hover resolved `'cancelled'`
      while it plays on, and the event started from the values shown on an axis where nothing is shown, each of which
      would then need a repair of its own. Its merit was that no test changes; the tests it keeps record the order of
      two steps, not something an element shows.
    - **The five cases of "a split that fails leaves the property as it was" are edited** (§4.2, amended). They expect
      the press to be recorded and shown before its split fails, and its call to throw. That is a claim nobody can
      release: `hold` throws, so its caller is given no `HeldClaim` [Doc: `claims/hold.ts`, `holdOn`;
      `claims/state.ts`, `working`]. With this ruling the split fails before the claim is recorded: the property and
      the claims are as they were before the call, the call throws, and nothing is left behind. It is what a split
      asked by (b) already did. The cases keep their title and what they read of the property (no axis written, the
      one animation it had, the values it showed); the top claim they read is the hover's, on `y`; and "the claims go
      on" is read on the hover, which still holds, and on a press started again once `animate` works, which splits the
      property and reaches its frame.
    - **Not ruled: an `animate` that throws when the claim is shown, after the split it asked for** [Hyp]. The claim
      is then recorded and shows nothing, as on a whole property today, and the end of the call keeps or merges the
      split by the claims that are recorded. No test asks for more. It is looked at if a case shows it.
    - **§4.1 (b), confirmed: a claim that animates no axis does not split by its two timings** [Doc:
      `claims/split.ts`, `animatesAxisOn`] [Test: "a claim that animates no axis makes no split"]. A split by (b)
      exists so that two transitions of one claim run on two timings. A claim that is covered on both axes makes no
      animation, and one whose channels all change at once makes a hold: there is nothing to give two timings to, and
      a split would cost a bridge and the main thread to show one value. §4.1 now says it.
    - **§4.1 and ruling 17: the merge does not wait for a repeating pair** [Doc: `claims/split-merge.ts`, `mergeable`,
      `mergeKeyOf`]. Both still said "until Task 19/54". Task 19/54 twins each animation of the pair, so the wait is
      gone, and what holds a merge is written as the code reads it: the axes of the claim that is left must play the
      same number of animations, and those of one index the same keyframe offsets, duration, delay, iterations,
      direction and easing; otherwise the property stays split until those transitions end.
    - **Ruling 14, (2), amended: a step of a sequence does not repeat** [Doc: `sequence.ts`, `SequenceStep`,
      `STEP_FIELDS`]. Ruling 14 said that a sequence starts its next step after the first iteration of the one before.
      A step has six fields (`keyframes`, `timing`, `reduced`, `stagger`, `origin`, `at`) and neither `iterations` nor
      `alternate`, so the case cannot be written, and the sentence is withdrawn. Not added in step 4/8: a step is an
      arrival in a choreography, the next step starts when the ones before have ended, and a step that repeats for
      ever would have no end to start after; a motion that loops is attached to its element, beside the sequence.
      `sequence.ts` keeps `endOf` and `seekToEnd`, so that an end is read in one way. One thing follows from ruling 8
      [Hyp, read and not run]: a step is validated as an appear motion, which accepts `iterations`, `alternate`,
      `delay` and `timingBy`, and its canonical copy then drops them, so a step written with one of them is accepted
      and plays without it. A field a step does not play is refused, on its key (`/steps/<name>/<key>:
unknown_field`), in every build.
    - **Not changed**: `splitNeeded` and `channel-split.ts`; the merge; a property that cannot split (a legacy claim,
      no `CSS.registerProperty`, a scale that names no number), where the higher claim covers the other as at step 3/8
      and `'cancelled'` is the right outcome of the claim it covers; the three cases of Task 20/54 on a state tween,
      which pass as written.

One more was asked by the implementer of Task 22/54 (`c61c3596`), who found that the measure of an `auto` size is made
under the animation its play replaces.

20. **An `auto` size is measured above the element's animations, by the measure itself; no file of `claims/` changes**
    [Design] [Doc] [Test] (§5.2). Ruling 2 holds. Refused: to cancel what the play replaces before the play is created,
    to suspend the element's animations for the measure, and to measure a copy of the element.
    - **What was measured** [Test: Chromium 156, Firefox 157 and WebKit 27.2, with a probe that is not committed]. An
      element whose content is 60 px high. With no animation, the measure of `measureAuto` (`auto` written inline,
      the computed height read, the inline value restored) reads 60 px. Under a finished hold of `height: 20px` it
      reads 20 px; under a running transition of height, the value that transition shows; under a hold of
      `block-size: 20px`, 20 px too. So `{ height: 'auto' }` after a kept `0px` (case S4) plays from 0 px to 0 px and
      then cuts to the content's height when its end removes the kept frame.
    - **One cause** [Doc: `player.ts`, `measureAuto`; `claims/lifecycle.ts`, `replaceVisible`; CSS Cascade 4, §6.1].
      The measure says it reads "the used size of a property set to `auto`", and it sets the property with a normal
      inline declaration, which every animation of the element is above in the cascade. `replaceVisible` creates the
      new animation before it cancels the one it replaces, so that the play starts from the values shown and a state
      tween is given the transition it replaces: the measure, made inside `playPlan`, always runs under the
      animation that is leaving. The order of the registry is right for what it was written for; the measure is what
      does not do what it says.
    - **The rule** (§5.2). The measure writes `auto` as an **important** inline declaration, reads the computed size,
      and restores the inline value and its priority, as it does today. An important author declaration is above the
      animations in the cascade, so the size read is the one `auto` gives, whatever is on the element. The same probe
      reads 60 px in the three engines under the finished hold, under the running transition, under the hold of the
      logical twin and over an inline `height: 45px`; after the measure the hold shows 20 px again, the inline value
      and its priority are as they were, and an element with `transition: height 1s` starts no transition. Played
      whole, S4 goes from 0 px to 60 px with no frame at another value, and shows 60 px after the kept frame is
      removed. It is one argument of one call in `measureAuto`.
    - **Why there, and not in the registry.** It is the cause. It also covers what the registry's order cannot: every
      `playPlan` measures, and four callers of `replaceVisible` create a play with the replaced animation still in
      place (`play.ts`, `hold.ts`, `start.ts`, `external.ts`), so a state whose frame is `{ height: 'auto' }` that
      arrives over a kept frame has the same defect as S4; a hold on the logical twin is another property of the
      registry, which a cancel of "the previous visible of the property" never reaches; and an animation the registry
      does not own (a legacy claim, a script of the page) is not its to cancel.
    - **Refused: (a) cancel the previous visible before `create()` when the new frames hold an `auto` size.** It is
      safe in itself: the return already does it, the values are read before the cancel and given as `carried`, and
      nothing is painted between two statements of one task (the probe reads the underlying 60 px in that task, which
      only a script can see, and 0 px again once the new animation exists). But it gives `replaceVisible` a fourth
      order and a fifth parameter, makes the registry ask its frames whether they hold an `auto`, which §5.2 gave to
      `keyframes.ts` and the player, has to be asked at each of the four callers, and leaves the logical twin and the
      animations of others unsolved. It would also be group D writing in `claims/` after group C has left it.
    - **Refused: (b) suspend the element's animations during the measure** (pause or cancel them, or take their effect
      off the element). The player would change animations it does not own, among them the registry's holds, whose
      cancel the registry listens to, and a running transition taken off the compositor and put back.
    - **Refused: a measuring copy.** A clone is not the element: it has no place among its siblings for a selector, a
      container query or a percentage to resolve the same, it costs a subtree, and it would be connected to the page
      for the time of the measure.
    - **What the measure still reads under** [Hyp, read and not run]. A CSS transition is above an important
      declaration: a size that a CSS transition is moving is measured where that transition shows it. The registry
      makes no CSS transition, and a component that animates a size with `animateStyle` does not also give it one
      (§6). A size the stylesheet sets with `!important` is measured as `auto`, though the element never shows it;
      that declaration is above the animations too, so no play on that size shows at all, and nothing is ruled for it.
      Without `Element.prototype.animate` nothing is measured, as before.
    - **Not changed**: `replaceVisible` and every file of `claims/`; the start of the play, which is the value shown
      when it starts (0 px in S4); the frames the registry holds, which keep `auto` as written; `clearedChannelsOf`;
      what the measure writes on the element, the same inline write and the same restore as before.
    - **Tests**, in the three engines: `player.browser.spec.ts`, an `auto` height measured under a hold of the same
      size, under a hold of its logical twin and under a running animation, with the inline value and its priority
      restored; S4 of `animate.browser.spec.ts`, `{ height: 'auto' }` after a kept `0px` read at a quarter of the play
      and at its end (Task 23/54).

One more was asked by the implementer of Task 23/54 (`d1599740`, and the rewrite of `animate.ts`), who found that the
"two sources" report depends on which of the two starts first, and that `carry: false` does nothing over a value that
is shown.

21. **The "two sources" report is made in both orders, a covered claim included; `carry` is where a manual play starts,
    and the registry obeys it** [Design] [Doc] (§5.1, §5.3, §3.1). Ruling 2 is amended on two points: Task 23/54 writes
    two steps in `claims/`, each a commit of its own. Group C is merged, so nobody else is on those files.
    - **(1) What the report is for** [Doc: the step 3/8 spec, §9, "Until `reserveMotion` works by channel (step 5/8), a
      state on a component that animates the same property itself is only reported by `checkSources`"]. The mistake
      it finds: an author binds a motion on an element, on a property that a component (or a call of `animateStyle`)
      animates itself, and part of what was written is then not seen. That mistake does not depend on which of the two
      started first, which is the pointer's doing and not the author's; `checkSources` said so before this step
      ("called when `entry` starts, whichever of the two starts first"). On the registry it had become true of one
      order only, and by accident: a claim that shows is listed while the animation it replaces is still listed.
    - **The rule.** In development, once per element: a **manual play that runs** (an event with no owner, which is
      `animateStyle`) and **a claim of a trigger** (a state, `hover`, `focus`, `press`, a driver, a presence, an
      event of an attachment, a legacy claim) on one property are reported, whichever starts first and whether the
      second one is shown or **covered**. Both orders are one case: one of the two hides the other while the play
      runs. A hover that arrives under a manual play animates nothing, and that is exactly the order in which its
      author sees a hover that does nothing; a report that stays silent there is silent where it is needed most.
    - **What is not a second source**: a kept frame (a hover over the frame a play kept holds above it and returns to
      it: nothing is hidden, case S7), a return to rest (the tail of a claim that is gone, which the message could
      only name "return to rest"), a play set at once (it ends in its call), and another manual play (the last
      started holds the channel, §5.1). So a component that plays twice, or sets a value at once and then plays, is
      never reported against itself [Hyp, read and not run: `heldVisible` lists the hold of a kept frame and
      `returnedVisible` a return; the negative case of Task 23/54 decides whether either is paired today, and the
      listing is where it is repaired].
    - **Refused: (a) the test's order swapped.** It keeps the accident and tests it: the report would be made for the
      author whose pointer was on the element first, and not for the other. "A covered hold animates nothing, so
      there is no second source" reads the name of the report and not its purpose: the author is told about two things
      written on one property, not about two animations. **Refused: (c) the report dropped.** Until step 5/8 it is the
      only word an author gets, and `claims()` shows the conflict only to someone who already suspects it.
    - **The mechanism, (b) in its smallest form** [Doc: `slots.ts`, `checkSources`; `claims/reports.ts`, `listOn`;
      `claims/hold.ts`, `claims/play.ts`]. `checkSources` pairs the entry it is given with what is listed, and does
      not need that entry listed. One function of `reports.ts`, `checkCoveredOn(element, property, source)`, gives it
      an entry that is not listed; `holdOn` and `playOn` call it once, when the claim starts, for each property the
      claim is not the top of (a manual play that starts under a presence is the same case, mirrored). A driver lists
      every property when it starts and needs nothing. Whether a source is a manual play is one predicate of
      `reports.ts`, which `transitionVisible` reads too, in place of the test `d1599740` wrote inline.
      `RunningStyle.cancel` is called by nothing since `interrupt` went and is read only as that mark: it becomes
      `manual?: true`, and no closure is made for a flag.
    - **The message** says what the registry does, since "the one that started last is seen" is false there:
      `<property> is animated by two sources: <manual> and <other>. One of them is seen at a time, the higher level
first: animate another property, or bind the motion on another element.` The manual play is named first in both
      orders, so the case of `claims.browser.spec.ts` holds as written.
    - **Step 5/8 does not change the answer; it shrinks the case** [Doc: the model, §3.5, "A component reserves
      channels"; "two claims of the same level on one channel"]. With the reservation by channel, a motion bound on a
      channel a component reserves is refused when it is bound, with the owner's name, whatever plays and in whatever
      order: the pair this report sees then never forms for a component that reserves. What is left to it is a
      manual play nobody reserved for (an app's own `animateStyle` beside its own motion), where both orders still
      matter. The meaning the model gives the report afterwards (two claims of one level on one channel) is step
      5/8's to rule and is not started here: nothing of this ruling has to be undone for it, since it adds one call on
      a branch and no state.
    - **(2) What `carry: false` means: the first keyframe as written, over a shown value too** (§5.1). The two texts
      answer two different plays. §3.1 and ruling 14 speak of a play nobody told where to start: a motion bound to a
      trigger is written without knowing what the element will show when it fires, so the registry decides, and
      starting from the values shown is the one start that never jumps. `animateStyle` has a caller, which knows:
      eight controllers of core compute `carry: interrupted` for exactly this [Doc: `date-picker.ts`, "an interrupted
      change continues from the position and opacity the grid shows; a fresh one starts from the offset of its
      direction"; `fab-menu.browser.spec.ts`, "a carry from the computed size would start at 56 px"]. Before this step
      `carry: false` started from the first keyframe whatever the element showed. With the kept frame as a held
      animation, a property a component has animated once shows something for good, so "`'current'` whenever the
      property is shown" would make the option mean nothing from the second play on: a month that slides in from its
      offset over a kept `translate`, or `[{ opacity: 0 }, { opacity: 1 }]` over a kept opacity of 1, would play
      from the end to the end, which is no motion at all.
    - **The rule.** `carry` is the play's `from`, in both situations: `true` is `'current'` (the values shown replace
      the first keyframe, on an idle property too, where they are the computed values), `false` is `'first'` (each
      channel the first keyframe writes starts as written; a jump when what is shown differs, made on purpose and in
      the task of the call, so no frame shows anything between). The defaults do not move: `true` for one keyframe,
      `false` for a list, as Motion's `animate` starts a list from its first value and a single value from where the
      element is. A channel the first keyframe leaves out starts from the value shown in both cases
      [Doc: `claims/frames.ts`, `completedFrames`, `start`], and a single keyframe with `carry: false` starts from
      what is under the play, as a start that writes nothing does (ruling 14) [Hyp, read and not run: the case of
      Task 23/54 reads it]. The first pass of a play that repeats is not concerned: from `'first'` it starts from its
      keyframes as written and is one animation per group (ruling 14).
    - **The mechanism** [Doc: `claims/play.ts`, `playOn`; `claims/types.ts`; `manual-play.ts`, `PlayPart`].
      `ClaimRegistry.play` takes `from?: 'first' | 'current'` in its options, beside the listeners, as `hold` takes
      `atOnce` there. `playOn` uses it when given, and its own rule otherwise, so no trigger changes. `PlayPart`
      carries it and `playParts` passes it. `animate.ts` gives `from` for the part that plays, and nothing for a part
      set at once or reduced. `carriedOf` and `shownValuesOf` of the rewrite are removed: they are `carriedFrames`
      under another name, which §5.3 removes, and a second reader of the element beside the player's.
    - **Refused: no effect over a shown value, documented as "only when nothing shows the property".** An option whose
      effect depends on whether an earlier call kept a frame is one its caller cannot reason about, and the eight
      controllers would each jump or not by the history of their element. **Refused: the option removed**, with the
      registry's rule for every manual play. It takes away the restart from the first keyframe, which is what a list
      meant until now, and with it the fresh start of the eight controllers; what it would leave them is to clear the
      kept frame first, in a call of its own, to get a start they can write in one word today. **Refused: a rename to
      `from`.** Nothing is published, so it could be done; it changes eight controllers and the docs for no behaviour.
    - **Not changed**: the rule of §3.1 for every play of a trigger; `hold`; the default of `carry`; a call of the
      eighteen controllers (§6); `replaceVisible`, which still creates the play before it cancels what the play
      replaces; ruling 20.
    - **Tests** (Task 23/54): `claims.browser.spec.ts`, the report in the two orders, the three things that are not a
      second source, and a play told where it starts; `animate.browser.spec.ts`, case S13 (§7.2).

One more was asked by the implementer of Task 24/54 (`c2d885ba`), who found that the two reverse cases of S11 cannot
pass: the handle of a claim does nothing on `reverse()` [Doc: `claims/start.ts`, `handleOf`], so a reversed
`[{ opacity: 0.2 }, { opacity: 0.8 }]` ends on 0.8 and keeps it, and a single keyframe `{ opacity: 0.6 }` reversed
keeps 0.6.

22. **A play is reversed on its own animations, by the registry, and ends on the keyframe it then heads for. Approved by the maintainer on 2026-12-02 (question 5 of §10).** [Design] [Doc] [Test] (§5.1). Option A of the question, with one
    clock for the whole claim; option B is refused. The facts marked [Test] were read by the designer in Chromium,
    Firefox and WebKit, with the same reading in the three, on bare WAAPI animations shaped as the player makes them
    (two probes of the session's scratchpad, not committed); no code of the package was run, so what is said of the
    registry is [Doc], read and not run.
    - **Whether `reverse()` should exist here at all** [Doc]. Nobody calls it today: no file of `packages/core`, of
      the three adapters or of `apps/doc` calls `reverse()` on a handle of `animateStyle`; the eighteen controllers go
      back by playing the other way. Three facts keep it. It is a member of `MotionHandle`, the one handle of the
      package, which the docs teach (`motion-glossary.ts`, "How it works", the TSDoc of `useMotionSequence`) and which
      the model keeps and builds on ("`play`, `pause`, `reverse`, `seek`, `cancel` … stay"; "on a reversed handle,
      `finish()` goes to the start"). `animateStyle` had it until `a2545eaa` (`Animation.reverse()`, and the end read
      from the playback rate), and §5.1 promises it. And the no-op is not `animateStyle`'s: it is `handleOf`'s, so it
      is true of every play of the registry, and each entry point that moves to the registry (a manual play of an
      attachment today, the old bindings at the end of step 5/8) would lose a documented command without a word. The
      no-op was ruled for a state and for nothing else: "`reverse` does nothing: a state goes back by `release()`"
      [Doc: the step 3/8 spec, §3.4, the commands of a `HeldClaim`'s handle]. `handleOf` serves both kinds of claim
      and gave it to a play with no decision.
    - **The rule.** `reverse()` on the handle of a play (an event of the registry: `ClaimRegistry.play`, and so
      `animateStyle`) plays it backwards from where it is. The whole claim turns: every transition it still shows, on
      every property, on one clock, so that a time means the same frame before and after (`seek(400)` shows what it
      showed). The play ends when its time is back to 0, `finished` settles `'finished'` and `motion-end` is
      dispatched once, and the play ends as its `atEnd` says on its **start frame**: the first keyframe as written for
      a list, and a frame that writes nothing for a single keyframe. So `keep` keeps the first keyframe, or nothing,
      and then what is under the play shows; a `null` of the first keyframe clears what was kept; `release` releases.
      It is the end frame of a play that alternates back (ruling 13, (3)), given by the same function, and every
      reader of the end frame follows with no change: the kept frame, the frame a covered event leaves (a play covered
      while it goes backwards keeps its first keyframe on that property: where it was heading), and the "ends away
      from rest" report, which is then right in both directions. Called again, `reverse()` plays forward again, to the
      end frame of ruling 13. It does nothing on a play that has ended, on one set at once or reduced (its handle is
      settled), and on the handle of a state, which is unchanged: `reverse does nothing to the running transition` of
      `claims.browser.spec.ts` holds as written.
    - **From where it is, and not WAAPI's rewind** [Test]. `Animation.reverse()` and `Animation.play()` rewind: called
      on a play at time 0 they jump to its end and play the whole of it backwards, and on an infinite play they throw
      an `InvalidStateError`; `play()` also sends a paused animation that goes backwards from beyond its end back to
      that end. The contract says "from where it is" [Doc: `contract.ts`], so the registry sets the playback rate and
      the time and never calls `Animation.reverse()`. A play reversed in the task that made it ends at once on its
      start frame. An infinite play reversed comes back to its first keyframe and ends: it is the one way a loop ends
      otherwise than by `cancel`. A reversed animation that was paused is resumed by its start time, which keeps its
      time.
    - **The mechanism: one clock for the claim, on the animations that exist** [Test] [Doc: `player.ts`, `handleOf`,
      `playPlan`; `claims/animations.ts`, `runningOf`; `claims/split-twin.ts`, `twinVisible`]. The time of the claim
      is the largest current time of its animations: they are created in one task and share a start, and the ones
      behind are only those that stopped at their own end. Each animation of each transition the claim shows takes the
      opposite playback rate and that time. Nothing is created and nothing is cancelled, so the easing of each pass is
      mirrored by the browser, a sampled spring included.
      - **A group that had ended** (two timings, `timingBy`, or the default spring of each kind of property: the
        common case) is finished and fills. Given the claim's time, which is beyond its own end, it runs again, still
        showing its last keyframe, and enters its keyframes when the clock comes back into them [Test].
        `Animation.reverse()` on the running transitions only, which is option A to the letter, would leave it on its
        last keyframe until the claim ends, then cut to the first. Its end was counted (`startDone`), so it is counted
        again as a transition of the claim that runs, by the path that adopts the twin of a split: a play made from
        the same animations (`playedAnimations`), `swapStarts`, `transitionVisible`.
      - **A pair** (ruling 14: the first pass apart) turns as one animation. Its first pass leaves its end when the
        time comes back into it; at the seam exactly one of the two is in effect, and the pair ends on the first
        keyframe of the first pass [Test: 0.4 on both sides of the seam, then 0.45 and 0.5, for a first pass from 0.5
        to 0.4]. The handle of a group reads its direction from its animations at each command: an animation is over
        at the end it heads for, `seek` clamps a forward animation to its own end and leaves a backward one beyond it,
        and `play` resumes a backward one by its start time. The sentence "`reverse` is not supported on a pair"
        leaves `player.ts`.
      - **Where the direction is kept**: on the claim (one flag of its record, read by `lastFrameOf`) and on the
        animations (their playback rate), never in the closure of a handle, because a split and a merge make the
        handles again.
    - **Splits (rulings 17 to 19): nothing to add** [Doc: `claims/split-twin.ts`, `copyClock`;
      `claims/split-merge.ts`, `mergeable`]. A twin and a merged animation copy the playback rate, the start time and
      the pause of their original, so a transition that goes backwards goes on backwards across a split and a merge, a
      pair as its two animations. The two axes of one claim always share one direction, since the claim turns whole,
      so `mergeable` has nothing more to compare. A split that a starting claim causes is still entered first (ruling
      19), with the reversed transition carried by `carryOver`. A state tween is not concerned: an event is never
      played by one.
    - **Known, and not changed** [Design]. (i) The delay is passed again at the end: `finished` and `motion-end`
      settle one delay after the first keyframe is reached. The element shows that keyframe during the wait and after
      it, so nothing is seen. It is not the case of ruling 13, (1): an exit is another play with its own cause; a
      reverse is a command on this one, and its clock is not edited. (ii) A play that started from the values shown
      (`carry: true`, the default of a single keyframe) comes back to those values, then ends on its start frame. For
      a single keyframe they are the same unless the play had interrupted something that moved. For a list with
      `carry: true` the first keyframe as written is kept, with a cut when the two differ, as before this step [Doc:
      `a2545eaa^`, `animate.ts`, "A reversed motion ends on its first frame"]. The values read at the start are the
      first pass's only (ruling 14): a reverse does not make them an end, and a caller that wants the element back
      where it was plays that. (iii) `MotionHandle.end` stays the end of the forward play, and `seekToEnd` is not
      asked of a reversed play; the model's `finish()`, which goes to the start of a reversed handle, is where that is
      written, with `speed` and `progress`.
    - **Refused: (B) a wrapper in `animate.ts`** that cancels the play and plays `backwardsOf(frames)` from the values
      shown over the time elapsed. It is `follow` again, which §5.3 removes, and a second mechanism beside the
      registry's. The first claim settles `'cancelled'` and dispatches its `motion-end`, so the wrapper must forge one
      handle and one pair of events over two claims; `pause`, `seek` and `currentTime` no longer speak of one clock,
      and a second `reverse()` stacks a third claim. The return is a new curve and not the same one mirrored:
      `backwardsOf` moves the easing of a keyframe, but a spring played over the time elapsed from a value in the
      middle is another motion. It repairs `animateStyle` and leaves every other play of the registry with a command
      that does nothing. **Refused: a flag kept by the handle.** The split makes handles again. **Refused: making
      `reverse()` do nothing by rule** as the designer's choice: it is the maintainer's alternative below, since it
      withdraws a documented command.
    - **For the maintainer** [Doc: `AGENTS.md`, "Before adding, restoring or replacing an animation, ask the
      maintainer about the engine and the mechanism"]. The engine is WAAPI and the mechanism is the playback rate and
      the time of animations that exist: no animation is added, and nothing here is a layout or a tween. It is still a
      behaviour restored, and it reaches every play of the registry, so it was asked (§10, question 5), and the maintainer approved it on 2026-12-02. Nothing else waited for it: no caller uses the command, and group E went on. The refusal of question 5 is not taken.
    - **Tests** (the fix round of Task 24/54), in the three engines: `player.browser.spec.ts`, a group that had ended
      and a pair sent back on a time, a paused reversed group resumed, a reverse at time 0 and on an infinite play;
      `animate.browser.spec.ts`, the two cases of S11 and four beside them (a property whose timing had ended, two
      reversals, a loop, a reverse that does nothing); `claims.browser.spec.ts` and `channel-split.browser.spec.ts`, a
      reversed event covered, and one that crosses a split and a merge.

One more was asked by the orchestrator after group D, on a measure: the split family (`claims/split*.ts` and
`channel-split.ts`) weighs about 3.9 kB gzipped in the engine entry, which every page of the new model loads, and it
serves only while two claims are on the two axes of one `translate` or `scale`. The maintainer agreed on 2026-12-02
that it is loaded on demand. Nothing of this ruling was run: what it says of the code is [Doc], read on `7ed53a27`.

23. **The split per axis is an entry loaded on demand: asked for when an element may need it, never waited for, and
    absent it is the covering of step 3/8** [Design] [Doc] (§4.1, §4.3). `AGENTS.md` says a weight is an alert and
    that no behaviour is given up for bytes without the maintainer: he agreed to this one, and the two things a user
    can then see are written for him in §10.
    - **The entry.** `src/axis-split-entry.ts`, built as `dist/axis-split.js` and published as
      `@udixio/motion/axis-split`, is a lazy entry like the others: `feature-loader.ts` gains `loadAxisSplit`,
      `provideAxisSplit`, `axisSplitModule` and `whenAxisSplit`, written as `loadEngine`, `provideEngine`,
      `engineModule` and `whenEngine` are, and the main entry exports `loadAxisSplit` and `axisSplitModule` beside
      them. The entry evaluates `claims/split.ts` and what it imports, provides seven functions (`splitForClaim`,
      `reconsiderSplits`, `reconcileSplits`, `refreshBridges`, `splitBaseOf`, `shownAxisBase`, `splitKeyframes`),
      and exports the functions of `channel-split.ts` that the engine entry exported. The name is `axis-split` and not
      `split`: `split` is already the option that cuts a text, with `split-play.ts` and two spec files of that name.
    - **How the split stays out of the engine** (§4.3). Three leaves stay in it, and nothing else of the family:
      - `axis-names.ts`: `AxisChannel`, `SplitProperty`, `AXIS_PROPERTIES` and `axisChannelOf`, which `claims/state.ts`
        (`keyOf`), `claims/stacks.ts`, `claims/frames.ts` and `state-tween.ts` read whether or not anything is split.
        `channel-split.ts` re-exports them.
      - `claims/split-port.ts`: the one door of the registry. It has the seven functions under their names; each calls
        the function provided, and without one answers for a registry in which nothing is split, which is true since
        only the entry can add to `state.split`: the first four do nothing, `splitBaseOf` is `undefined`,
        `shownAxisBase` is `readAxisBase(state.element)`, `splitKeyframes` returns its keyframes. `hold.ts`,
        `play.ts`, `registry.ts`, `at-once.ts`, `frames.ts`, `reports.ts` and `drive.ts` import the port where they
        imported `split.ts`, `split-bridge.ts` or `channel-split.ts`, with no other change; `player.ts` calls
        `axisSplitModule()?.splitKeyframes` when its `split` option is not empty. It also keeps what was noted on each
        element (below).
      - `axis-split-request.ts`, which the core can import: `requestAxisSplit()` and the predicate `timesAxesApart`.
        An interface the entry registers, and not a dynamic import inside `claims/`: the registry's calls stay
        synchronous, and the direction of the imports is the one of every lazy entry (the entry imports the engine's
        modules, the engine imports none of the entry's).
    - **When it is asked for: when a split becomes possible, not when it is needed.** A need cannot be served by a
      load, since ruling 19 wants the split entered in the call that starts the claim. But a split has a condition
      that is known earlier. By §4.1 (a) the tops of the two axes are two claims; two claims that each write both
      axes have one top; so one of them writes one axis of the property without the other. (c) follows from (a), and
      (b) is a plan that times the two axes apart. So the port notes, per element and per property, which sets of
      axes the motions on it write (the first axis alone, the second alone, both), and a split is possible there from
      the moment one of them is alone and another differs. What is noted, and when:
      - **an attachment** notes each motion it reads when it binds, and when it reads one again: its channels, and
        whether its `timingBy` times the axes apart (`expectAxes`, exported by `claims.ts`; no registry is made for
        it). A hover on `y` and a press on `x` attached to one element ask for the entry at the attach, long before a
        pointer can make them meet;
      - **the registry** notes each `hold`, `play` and `drive` before it records its claim, with the plan it is
        given (`asksForSplit`, which reads a plan only and moves to the port). It serves what no attachment
        announces: `animateStyle`, and so the controllers. What was noted is kept after the claim has ended: an
        element that had an entry on `x` and now gets a hover on `y` has asked before the two meet again;
      - **a definition** that times the axes of one property apart (`timesAxesApart`: a key of its `timingBy` names
        `x`, `y`, `scaleX` or `scaleY`) asks when it is defined, in `define-motion.ts`, whatever element plays it:
        case (b) is one play, and the first one must find the entry.
        One motion on one axis asks for nothing: a slide on `y` is most of what a page plays, and it never splits.
        `requestAxisSplit` does nothing where there is no `document` (a server render) or when the entry is there; it
        does not test `CSS.registerProperty`, which stays the entry's own check and report.
    - **Before the entry has landed: the covering of step 3/8, then the split in the task of the landing.** While
      `axisSplitModule()` is undefined the registry is the one of a window without `CSS.registerProperty`: the higher
      claim holds the property whole, the lower one is covered and its handle settles as a covered claim's does. That
      path exists, is tested (A10) and has no jump, since a claim that covers starts from the values shown. A
      registry call made on an element where a split is possible, while the entry is not there, registers that
      registry once with `whenAxisSplit`. When the entry evaluates, each registry that waited is reconciled in that
      task (`working(state, …)` with no work, whose end settles the splits): a property whose tops differ enters its
      split as one that no starting claim causes (§4.1), the transition shown is twinned on its axes, and the covered
      claim arrives on its own axis from the value shown there. Not at the next registry call: an element nobody
      touches again would stay covered for ever.
      - **What ruling 19 becomes**: its order is unchanged and holds whenever the entry is there, which is every
        call after the landing and every call of a page that imports the entry. Before the landing there is no split
        to enter first, and its three symptoms are those of the covering, for the time of a load, once per page: the
        covered state stops where the covering claim's base read it [Hyp: `claims/frames.ts`, `baseAt`], its handle
        resolves `'cancelled'`, and its tween's velocity is not carried. No value jumps, at the covering or at the
        landing [Hyp]; the cold test below asserts both with `expectNoJump`, and a jump it finds goes back to the
        designer.
      - **Case (b) before the landing**: a play that times its two axes apart, started before the entry is there,
        plays its property whole, as it does today where nothing can split [Doc: read what `playPlan` gives the
        second group and write it in the test]. A split entered later twins what plays and does not give it its
        second timing back. It is why a definition asks at once; what is left is an inline spec handed to
        `animateStyle` on a cold page, on its first play only. Known and not fixed: a single claim that times its two axes apart and is already running when the entry lands plays unsplit for its whole run.
      - **Refused: to hold the claim until the entry lands.** `hold` and `play` return a handle and show in their
        call; a press that waited for the network would answer late, and never if the load fails. A motion is not
        made to wait for a load (ruling 10; the step 3/8 spec, §6.6 (b)).
      - **Refused: to ask for the entry with the engine, or at the first motion on one axis.** Both load it for
        nearly every page, a little later, which is the measure this ruling answers.
      - **For a page or a component that must not see it**: a static `import '@udixio/motion/axis-split'`, which is
        what the tests of the split do. A controller of `@udixio/core` that plays the two axes of one property in
        two plays that can meet in its first frames imports it, so that its users load it and nobody else does; Task
        21b/54 lists which of the eighteen do.
    - **If the entry does not load** (ruling 10). `LazyEntry` gains `'axis-split'`, and development reports it once
      per page: `[@udixio/motion] The axis-split entry did not load: two motions on the two axes of translate or
scale cover each other, and the next motion on such an element tries again.` Production says nothing. The
      registries that waited are dropped with the failed load, so that nothing holds an element for a load that may
      never come; the next `hold`, `play` or `drive` on an element where a split is possible asks again and waits
      again, one load at a time, and not before `LOAD_RETRY_MS` (2000 ms) has passed since the failure: a call inside that window asks for nothing, so a lost network is asked once per window and not once per claim. The window is the loader's, so it holds for every lazy entry. The covering stays meanwhile: it is the behaviour of step 3/8,
      not an error state.
    - **A late landing is said too, in development**, once per page, by the entry: when a registry that waited
      enters a split in the task of the landing, two motions have covered each other on that element, and the report
      names the element and the static import that avoids it. A landing that splits nothing says nothing.
    - **What does not change**: the seven methods of `ClaimRegistry` (ruling 2); every rule of §4.1 and §4.2 once
      the entry is there; a window without `CSS.registerProperty`, which loads the entry when a split is possible
      and gets its report from it; the ticker of ruling 18, which lives in the entry with the bridges; a legacy
      claim; whole mode. The engine entry no longer exports `axisKeyframes`, `bridgeKeyframe`,
      `registerAxisProperties` and `splitNeeded`; the package is not published, and `apps/doc` names them only in
      `scripts/motion-api.groups.mjs` and the API data it generates, which follow the move.
    - **The size check.** `scripts/package-exports.test.mjs`, as it does for the manifest: no file of the static
      closure of `index.js`, `engine.js`, `states.js`, `drivers.js` or `animate.js` contains `registerProperty`, the
      one call only the mechanism makes, and a file of the closure of `axis-split.js` does. `.size-limit.mjs` and
      `size-report.mjs` gain the line `axis-split`, what the entry adds to a page that has the core and the engine;
      the commit names the figures of `engine`, `animate` and `core-new` before and after. They are reported, and the
      test above is the only one that fails.
    - **Tests** (Task 21b/54). `axis-split.cold.browser.spec.ts`, in the three engines: one motion on one axis
      requests nothing; an attachment with a hover on `y` and a press on `x` requests the entry at the attach, and
      their first meeting splits in its call; two claims that meet before the entry lands cover each other with no
      jump, and split in the task it lands with no jump; a play made after the landing follows ruling 19.
      `axis-split-load-failure.cold.browser.spec.ts`: a failed load is reported once in development and not in
      production, the claims cover each other, and the next claim loads the entry once the network is back. The files
      that test the split import the entry, and nothing else of them is edited.

24. **An `auto` asserted on `el.style` is carried over as "at rest on `auto`"; a first-paint value under a size that
    rests on `auto` is removed by its controller at creation, and no adapter is edited** [Design] [Doc] (§5.2, §6.1,
    §6.2, §6.3). Task 25/54 (`fab.ts`) stopped at its first step on two things that every batch of group E meets.
    Neither amends §5.2 or an earlier ruling: a `null` and an `auto` size keep nothing, and what is under shows.
    - **(1) The assertion** [Doc: `fab.browser.spec.ts`, `expect(label.style.width).toBe('auto')`, three times; the
      eighteen specs assert `'auto'` fifteen times and `''` about forty]. A computed width is the used width in
      pixels and is never `auto`, so "the same assertion on `getComputedStyle`" does not exist. What the assertion
      meant is that the label rests on its content size and follows its content afterwards. Under the model that is
      the state "nothing holds the size": no animation writes it (a kept frame is an animation), no inline length is
      on it, and the stylesheet's value is `auto`. Those are the three assertions of §6.3, the third read as the
      measure of ruling 20 reads it (`auto` written inline as an important declaration, the computed size read, the
      inline value restored), compared with the computed size. Nothing is loosened: the old assertion could not tell
      an `auto` that a later inline write would cover, and these can. **Refused: changing the content and reading
      the size again.** It proves the same thing through a fixture that each of the specs would have to build, and
      the three assertions already leave the stylesheet as the only source. **Refused: asserting on the registry**
      (`claims()`): a controller's spec tests what a user sees, through the DOM.
    - **(1b) The same rule for every value a computed style cannot hold, and for a count of animations**: the table
      of §6.3. `''` was already ruled there and gains the inline half. A resolved value (`%`, `inherit`) is asserted
      as what it resolves to. **An empty `getAnimations()` meant "no motion runs"** [Doc: about a hundred assertions
      in the eighteen specs; `player.ts`, `holdKeyframe`: a kept frame is a zero-duration animation that fills and is
      persisted, so the engine lists it, `finished`]: in a state that keeps a frame it becomes "the kept frames of
      the state and nothing else", which is stricter, and it stays an empty list where the state keeps nothing. The
      specs' own helpers that loop until the list is empty would never end; they read the motions only.
    - **(2) The inline rest** [Doc: `Fab.tsx`, `initialLabelStyle`; `fab.ts` of `ui-angular`; `Fab.svelte`]. The
      three adapters render `width: 0; opacity: 0` on a label mounted compact, once, so that the server's markup and
      the first paint are right; until now the controller wrote `width: auto` inline over it at each expansion. With
      R-c nothing is written, the kept `0px` is removed, and the adapter's `0` shows: the label stays collapsed. The
      table of §6.2 lists every such value in the three adapters. Six of its nine rows are sound as they are (a frame is
      kept in every state, or the value is the rest the property returns to); three sizes are not: the label of
      `fab`, the hidden label of `navigation-rail-item`, the results of `search`.
    - **Ruled: R-g.** The value was the adapter's word for the first paint, and the controller has always replaced
      it from its first call; it now does so by removing it, once, before its first R-a or R-c, when it is a size of
      R-c and is not `auto`. The state at creation then keeps `0px` (R-a) or nothing (R-c), over no inline value.
      One write, in the core, for the three adapters: parity by construction (`AGENTS.md`: the behaviour lives once
      in the core). `search` records the value first, since its `destroy` restores it (R-d). An inline `auto` (a
      label mounted extended) is left: it is the rest, and the adapters' unit suites read it. In jsdom a hold is
      inline and its removal already clears the property, so the two environments now agree, and the suites of the
      adapters stay unedited (C3) [Hyp, read and not run: `Fab.spec.tsx`, `fab.spec.ts` of the two others,
      `navigation-rail.spec.ts`, `Search.spec.tsx`; C3 runs them].
    - **What it asks of an adapter, and already has**: the value is rendered once and never rewritten (a frozen
      state in React, a field set in the constructor in Angular, a constant in Svelte, a literal for `search`)
      [Doc]. An adapter that rewrote it would put it back under the kept frames.
    - **Refused: the adapters stop rendering it.** A FAB rendered compact on the server would show its label until
      the controller exists. **Refused: the inline value follows the state** (or becomes a class by state). It is
      written by the render, before the controller is told: a label that leaves a state which keeps nothing would
      already be at `0` when the motion reads where it starts. `fab` and `search` write both keyframes and would
      survive it; `navigation-rail-item` plays one keyframe from the value shown and would snap; the rule would then
      depend on how each controller writes its keyframes, which §6.1 forbids a task to change. It is also three edits
      per component where one is enough. **Refused: the registry clears an inline value on a `null` or an `auto`.**
      It contradicts §5.2 and rulings 2 and 20 ("what is under shows"), it would erase an inline value a user wrote,
      and `circular-progress` and `linear-indeterminate` rely on their inline rest showing again after `stop`.
      **Refused: an edit of the three adapters to remove the value after the controller is created.** Nine files, a
      DOM write in each adapter, and the same removal written three times.
    - **Tasks.** 25/54 first, alone: it writes the helpers of §6.3 and R-g for `fab`, and its review's findings go
      to the others. R-g: 25/54, 27/54, 38/54; 40/54 (`tooltip`) applies R-c at creation and has nothing to remove.
      The carry-over table applies to the eighteen. No task of group E edits an adapter, and the template's rule
      stands: a need to touch one stops the task. C5 opens each of the three components mounted collapsed, in the
      three adapters.

One more was asked by the orchestrator after Task 35/54 (`menu-motion.ts`, `c5e56107`), whose implementer found that
the menu showed its closed frame again at the end of its first open.

25. **A release shows what is kept under it, for `animateStyle` as for every event; the registry does not change, and
    R-b is amended: `release` is for a property the controller never keeps** [Design] [Doc] (§5.1, §5.2, §6.1, §6.2).
    - **What happened** [Doc: `c5e56107`; `claims/lifecycle.ts`, `endEventOn`; `claims/kept.ts`, `keepOn`,
      `coverEvent`]. A value set with `atOnce` is a play that keeps: the closed frame of the menu (R-a) is a kept
      frame, at level 2. The open, played with `release` as the row of §6.2 said, ended and gave its channels back to
      what was under it: that kept frame, `scale(0.8)` and transparent. An open that covers a running close meets the
      same thing by another door: a play that keeps and is covered leaves its last keyframe as data under what covers
      it. The implementer gave the frame back before an open that starts at rest, and made an open that covers a close
      keep its end, which leaves two kept frames on an open menu until its next change.
    - **The registry did what the model says**, and the row of §6.2 was wrong, not the registry. The model, §3.5: "what
      is under it shows, **a kept frame included**", and "a kept frame survives a later event that ends with
      `release`: after `animateStyle(el, { x: 100 })`, a `shake` ends back at 100 px"; case S7 of §7.2 asserts it
      on two calls of `animateStyle`. R-b read `release` as "give the property back to the stylesheet". That is true
      only when nothing is kept under the play, and §6.1 did not say so.
    - **Refused: a release that drops what the same caller kept on its channels** ("the last word of a caller replaces
      its earlier words"). Three reasons. (1) It reverses the model's own example: the position kept and the shake that
      releases are two calls of one caller on one element, so S7 would end at rest. A rule of the model that the
      maintainer validated is not changed to spare a controller one line. (2) `animateStyle` has no caller to compare:
      it has no owner, the name of its claim is the component that reserves the element or `animateStyle`, and the
      registry keeps one frame per channel "whoever kept it". "The same caller" would be "every manual play of the
      element", which is the reversal of (1) under another name; an identity given by the caller would be a new option
      of a public function, for a need the `null` already covers. Step 5/8 reserves by channel and will know who holds
      a channel; it does not need this rule either, since a surface that is kept closed and rests open is a presence
      there, whose exit holds its last keyframe until the element is hidden (the model, §3.5). (3) Two words are needed
      and exist: "leave nothing of this play" is `release`, "nothing is kept here any more" is `null`. One word for
      both loses the first.
    - **Refused: the give-back before the motion, as the rule** (what `c5e56107` does). It is right for an open that
      starts at rest and cannot be for one that covers a running close: the close's end is kept under the open in the
      call that covers it, after any give-back, and a give-back made later would be a play that covers the open. The
      controller then needs a second rule for that path (keep, and leave the frames), and an open menu holds two kept
      frames or none depending on how it was opened: a `transform` held on a menu at rest, which the stylesheet is
      meant to show whole, and a test that must know the path. **Refused: a last keyframe of `null`s on the open**:
      it removes the kept frame at the end and when covered, but it changes the keyframes of a controller, which no
      task of group E does, and the open would aim at the stylesheet's value and no longer at the frame written.
    - **Ruled: the controller gives back after the motion, where it always did.** Before this step the open kept its
      end inline and its `finished.then` cleared it (`settleOpen`). The same two steps, in the same order, are the
      rule: the open plays with the default `keep`, so at its end its last keyframe takes the place of whatever was
      kept under it (the closed frame of creation, or the end of the close it covered); the `finished.then`, guarded
      as it is, then gives both properties back with `null`s (R-b), and nothing is held on an open menu, whichever
      way it was opened. Between the two the kept frame holds the value the last frame of the motion showed. An open
      that is interrupted settles `'cancelled'` and gives nothing back: the close that covers it starts from what the
      menu shows and keeps the closed frame at its end. No order of calls changes, and no file of `claims/`.
      [Test, Chromium, 2026-12-02: with that edit alone and the spec of `c5e56107` unedited, sixteen of its seventeen
      tests pass, and the seventeenth fails on the one assertion that expects two kept frames after an open that
      covers a close, where none is left. Firefox and WebKit are the fix round's.]
    - **R-b, amended** (§6.1): the `null` set at once goes where the inline write was, the `finished.then` included;
      `atEnd: 'release'` with no `finished.then` is for a controller that keeps nothing on the property in any of
      its states. Group E, controller by controller [Doc: the files, read on 2026-12-02]:

      | Controller                       | Keeps on the property                                                                         | Its motion that ends on rest                                                                     |
      | -------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
      | `date-picker.ts` (merged, 33/54) | Nothing: `settle` gives back, and both plays release                                          | `release`, as merged. A covered play releases too, so nothing is kept under the next one.        |
      | `tabs.ts`, the panel (34/54)     | Nothing                                                                                       | `release`, as its row says.                                                                      |
      | `menu-motion.ts` (35/54)         | The closed frame (R-a at creation, the end of a close)                                        | Keeps; R-b in its `finished.then`. The fix round of Task 35/54.                                  |
      | `fab-menu.ts` (36/54)            | The trigger's size during a morph and its radius; an action's closed `clipPath` and `opacity` | Keeps; R-b in the two `finished.then` that clear the size and the clip, as its row already says. |
      | `tooltip.ts` (40/54)             | The closed height and the opacity                                                             | Keeps a height in pixels; its `finished.then` gives the height back with R-c, as its row says.   |

      `text-field`, `search` and `side-sheet` open to an `auto` size written as their last keyframe, which keeps
      nothing and removes the kept `0px` by itself (§5.2): they need neither form. `snackbar` keeps a frame in both
      states. No other controller of the eighteen has a motion that ends on rest. A task that finds one, under which
      its controller keeps a frame, applies the same rule and never `release`.

    - **`c5e56107`'s two workarounds are removed**, by a fix round of Task 35/54 on `menu-motion.ts` and its spec
      alone: the give-back before an open, the `atEnd` chosen by the path, and the test that asserts two kept frames
      after an open that covers a close, which becomes "nothing is left". It touches no file of `@udixio/motion`, so
      it waits neither for Task 21b/54 nor for the fix round of Task 24/54, and nothing waits for it but Task 43/54.
    - **What does not change**: the model; the seven methods of `ClaimRegistry` and every file of `claims/`;
      `AnimateStyleOptions`; case S7 and case S3 (a release over nothing kept leaves nothing); `cancel()`, which
      leaves nothing of a play and shows what is under it; `date-picker.ts` as merged. §5.1 gains the sentence that
      was missing, for the reference page of `animateStyle` and the Troubleshooting page (§8.2): "after a
      `release` my element goes back to an old value" is answered by `null`.
    - **For the maintainer: nothing to decide.** No rule of the model, no public option and no mechanism of an
      animation changes: the give-back at the end of the open is the one the controller had. The refused registry
      rule is the one that would have needed him, since it reverses a sentence of the model he validated.

One more was asked by the maintainer on 2026-12-02, after the size report showed the presets entry at 5.96 kB gzipped: its
sixteen presets called `defineMotion` at import, so the entry bundled the whole validator.

26. **The presets are registered pre-validated; their validity is a test** [Design] [Test] (ruling 8). The presets are the
    package's own static data, so they register without the validator, through `registerPreset`: a canonical spec, the
    registration `defineMotion` makes, and no check at run time. The presets entry then holds no validator code and weighs
    2.64 kB gzipped, down from 5.96 kB. `registerPreset` lives in `definition-store.ts`, beside the registry, and not in
    `define-motion.ts`: that module holds `defineMotion` and so the validator, and the presets entry would reach it through a
    chunk shared with the main entry. Ruling 8 is unchanged: `defineMotion` and `validateMotionSpec` check a definition in every
    build, and only `presets.ts` calls `registerPreset`, which no public entry exports. The validity of each preset is a test:
    `presets.spec.ts` runs the full validator over each one, naming the preset when it fails, and checks that defining it again
    gives back the same reference; `package-exports.test.mjs` checks that the static closure of the presets entry holds no
    issue code of the validator. Approved by the maintainer on 2026-12-02.

One more was asked by the implementer of Task 53/54, who stopped on three facts that §8.1 lists and that have no place
to go as written.

27. **`easingValue` is not public; the manifest gains `verbless` and `axisProperties`; `spec` and `reserved` do not
    change** [Design] [Doc] (§3.1, §8.1).
    - **(1) `easingValue` stays a function of `tokens.ts`, and leaves the row of the API page** [Doc: `keyframes.ts`,
      `toWaapiKeyframes`; `tokens.ts`, `resolveCurve`; `index.ts`; `engine-entry.ts`]. Who needs it decides. Its
      one caller outside its module is `keyframes.ts`, which resolves the `easing` of a keyframe. No adapter and no
      file of `@udixio/core` reads an easing alone: they pass a timing whole, to `cssTiming` or to a play. An author
      who wants the CSS value of a timing has `resolveCurve` (the main entry) and `cssTiming` (the `animate` entry);
      one who wants the value of a token has `defineTokens().easing`, the `--udx-motion-easing-*` variables and the
      manifest's `tokens.easing`. A fourth way to read one table is a name to learn for nothing gained.
      `springEasing` is public for the opposite reason: it computes what no table holds. §3.1 said "one new export of
      `tokens.ts`", which is true of the module and was read in §8.1 as an export of the package; §3.1 now says so.
      The README names the function in its sentence on a keyframe's `easing`: the sentence keeps the fact and loses
      the name. **Refused**: the engine entry beside `springEasing` (the engine entry is what the adapters and the
      controllers call, and none calls it), and the main entry (it would be the only resolver of half a timing there).
    - **(2) The keys of a spec without a verb go in a section of their own, `verbless`, which its validator reads**
      [Doc: `manifest-contract.ts`, `spec`; `manifest-validation.ts`, line 244; `definition-store.ts`, `SPEC_KEYS`;
      `define-motion.ts`, `VERBLESS_KEYS`, `VERBLESS_REDUCED`]. `spec.optional` is the list of the keys a spec **with
      a verb** takes: `validateMotionDocument` and `SPEC_KEYS` read it, so a key added there is a key a verb accepts,
      and T1 (§7.3) refuses exactly that. The manifest has no place for a spec without a verb at all: `delay` and its
      reduced forms, which are of step 3/8, are not in it either. So the three keys are not added alone, and the
      section is whole:

      ```ts
      // manifest-contract.ts, in motionManifestBase
      verbless: {
        required: ['keyframes'],
        optional: ['timing', 'timingBy', 'delay', 'iterations', 'alternate', 'reduced'],
        reducedValues: ['fade', 'end', 'start', 'none'],
      },
      ```

      `define-motion.ts` reads its two lists from it, as it already reads the easing tokens and the fraction fields
      from the same base, and keeps no list of its own: one list is the fact and the refusal, as `spec` is for a
      verb. It is a field added, which the model allows until version 2 (the model, §7.4), and it is what version 2
      keeps when the lists per verb go (the model, §3.9): `spec` goes then and `verbless` stays. The grammar of a
      keyframe is not in it: a keyframe of the new model takes any CSS property, so there is no closed list to
      publish, and `keyframes.ts` does not import the manifest. **Refused**: `spec.optional` (above); nothing at all
      until version 2 (the MCP's copy is how an agent learns what a motion takes, and it would describe only the
      spec that is on its way out); a list copied into the manifest beside the validator's own (two lists, and a test
      to hold them together).

    - **(3) The axis properties are a fact of their own, `axisProperties`, and are in no reserved list** [Doc:
      `axis-names.ts`, `AXIS_PROPERTIES`; `definition-store.ts`, `assertName`, `assertMotionName`; `trigger.ts`,
      `RESERVED_TRIGGER_PREFIXES`]. The three lists of `reserved` are what `definition-store.ts` refuses for the name
      of a motion, of a shared identity and of a sequence. None of those names is written after `--udx-motion-`, so
      `axis-` there would refuse a motion called `axis-flip` for nothing. The name that does share the space of the
      CSS variables is a trigger's, and `trigger.ts` already refuses `axis-` [Doc: line 117]; its lists stay where
      they are, since the manifest does not import the registry of triggers (ruling 9). What is left to publish is
      the fact that the package registers four custom properties: `manifest.ts` copies them from `axis-names.ts`,
      which imports nothing, beside `spatialProperties`, as a list of `{ axis, name, property, syntax, initialValue }`
      in the order of `AXIS_PROPERTIES`. **It is information only**: nothing refuses a stylesheet that declares or
      registers `--udx-motion-axis-x`, and no code reads the list. The reader is an author, or an agent, who must
      know that these four names are the package's. `reserved` is untouched, `exhaustive: false` included.
    - **What does not change**: `spec`, `reserved`, `SPEC_KEYS`, `validateMotionDocument`, T1, the exports of every
      entry, `trigger.ts`, the version. The generator spreads the runtime manifest, so both fields reach
      `motion-manifest.json` with no edit of it. `MOTION_MANIFEST_SECTIONS` of the MCP, which already lacks the three
      fields of step 3/8, is updated with its tools at version 2 (the model, §7.4). The model's list of the prefixes a
      trigger name may not take (§3.2 there) gains `axis-` with the deviations of §1.3 (the plan's Task 54/54, Step
      9): the code has it, the model does not.
    - **For the maintainer: nothing to decide.** No behaviour, no export and no refusal changes; the manifest is
      experimental and unpublished, and it gains two fields.
28. **A Presence requests the engine when it mounts; the first element it shows later plays its entry** [Design] [Test] (§3.7;
    the model, §7.6). The engine loads at the first element that takes a presence, so that element was attached before the engine
    landed and was taken for content painted before attach: its entry was skipped. A `<Presence>` now asks for the engine on mount,
    in the browser only, through `preloadEngine()` of `@udixio/motion` (the one place that makes the request; `loadEngine` is its
    load). A `Motion` that a later render shows is attached once the engine has landed, and plays its entry. An element outside a
    Presence keeps the rule of §7.6: the first one attached before the engine lands plays no entry. The React examples that imported
    `@udixio/motion/engine` for this drop the import; the docs page says what happens now. Angular and Svelte have no `Presence`:
    their presence is the element's own (`udxMotion`, `transition:presence`), so nothing changes there. The engine's weight is
    loaded earlier on a page with a `Presence`, and no budget changes. Approved by the maintainer on 2026-12-02.
